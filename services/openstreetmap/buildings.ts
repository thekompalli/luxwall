import type { BBox, Building, GeoJSONPolygon, GeoJSONSurface, ResolvedCity } from "@/types"
import { ANALYSIS_LIMITS } from "@/lib/constants"
import { normalizeBuildingType } from "@/lib/estimators/building-type-normalizer"
import {
  calculatePerimeterFt,
  calculateSurfaceAreaSqft,
  extractCentroid,
  isCentroidInsideBoundary,
} from "@/lib/geometry/calculations"
import { appEnv, appUserAgent } from "@/lib/env"

interface OverpassElement {
  type: "way"
  id: number
  geometry?: Array<{ lat: number; lon: number }>
  tags?: Record<string, string>
}

const BUILDING_CLAUSES = [
  'way["building"]["building"!~"^(no|roof)$"]',
] as const

function createTiles(bbox: BBox): BBox[] {
  const lonSpan = bbox.east - bbox.west
  const latSpan = bbox.north - bbox.south
  const cols = Math.max(1, Math.ceil(lonSpan / ANALYSIS_LIMITS.tileSizeDegrees))
  const rows = Math.max(1, Math.ceil(latSpan / ANALYSIS_LIMITS.tileSizeDegrees))
  const lonStep = lonSpan / cols
  const latStep = latSpan / rows
  const tiles: BBox[] = []

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const west = bbox.west + col * lonStep
      const east = col === cols - 1 ? bbox.east : west + lonStep
      const south = bbox.south + row * latStep
      const north = row === rows - 1 ? bbox.north : south + latStep
      tiles.push({ west, south, east, north })
    }
  }

  return tiles
}

function toPolygon(element: OverpassElement): GeoJSONSurface | null {
  if (!element.geometry || element.geometry.length < 4) {
    return null
  }

  const coordinates = element.geometry.map((point) => [point.lon, point.lat] as [number, number])
  return {
    type: "Polygon",
    coordinates: [coordinates],
  } satisfies GeoJSONPolygon
}

function parseFloors(value?: string): number | null {
  if (!value) {
    return null
  }

  const number = Number.parseFloat(value)
  if (!Number.isFinite(number) || number <= 0) {
    return null
  }

  return Math.round(number)
}

function parseHeightMeters(value?: string): number | null {
  if (!value) {
    return null
  }

  const normalized = value.toLowerCase().trim()
  const number = Number.parseFloat(normalized.replace(/[^0-9.]/g, ""))
  if (!Number.isFinite(number) || number <= 0) {
    return null
  }

  if (normalized.includes("ft")) {
    return number / 3.28084
  }

  return number
}

function buildAddress(tags: Record<string, string>): string | null {
  const parts = [
    [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ").trim(),
    tags["addr:city"],
    tags["addr:state"],
    tags["addr:postcode"],
  ].filter(Boolean)

  return parts.length > 0 ? parts.join(", ") : null
}

function sourceQualityFor(tags: Record<string, string>, heightM: number | null, floors: number | null): "high" | "medium" | "low" {
  const signals = [
    Boolean(tags.name),
    Boolean(buildAddress(tags)),
    Boolean(heightM),
    Boolean(floors),
    Boolean(tags.office || tags.amenity || tags.shop || tags.tourism),
  ].filter(Boolean).length

  if (signals >= 4) {
    return "high"
  }

  if (signals >= 2) {
    return "medium"
  }

  return "low"
}

function isBuildingFootprint(tags: Record<string, string>): boolean {
  const buildingTag = tags.building?.trim().toLowerCase()
  if (!buildingTag) {
    return false
  }

  return buildingTag !== "no" && buildingTag !== "roof"
}

function toBuilding(element: OverpassElement, city: ResolvedCity): Building | null {
  const geometry = toPolygon(element)
  const tags = element.tags ?? {}
  if (!geometry) {
    return null
  }

  if (!isBuildingFootprint(tags)) {
    return null
  }

  if (!isCentroidInsideBoundary(geometry, city.polygon, city.bbox)) {
    return null
  }

  const rawSubtype =
    tags.office ??
    tags.amenity ??
    tags.shop ??
    tags.tourism ??
    tags["building:use"] ??
    tags.building ??
    null

  const rawClass = tags.landuse ?? tags["building:class"] ?? tags.building ?? null
  const normalized = normalizeBuildingType({
    rawSubtype,
    rawClass,
    sourceValues: [tags.name, tags["building:use"]],
  })
  const heightM = parseHeightMeters(tags.height)
  const numFloors = parseFloors(tags["building:levels"] ?? tags.levels)

  return {
    id: `osm-way-${element.id}`,
    externalId: `way/${element.id}`,
    source: "openstreetmap",
    cityName: city.name,
    name: tags.name ?? null,
    geometry,
    centroid: extractCentroid(geometry),
    footprintAreaSqft: calculateSurfaceAreaSqft(geometry),
    perimeterFt: calculatePerimeterFt(geometry),
    heightM,
    numFloors,
    rawSubtype,
    rawClass,
    normalizedType: normalized.type,
    normalizedTypeConfidence: normalized.confidence,
    sourceQuality: sourceQualityFor(tags, heightM, numFloors),
    tags,
  }
}

async function fetchTile(tile: BBox): Promise<OverpassElement[]> {
  const query =
    `[out:json][timeout:25];(` +
    BUILDING_CLAUSES.map(
      (clause) => `${clause}(${tile.south},${tile.west},${tile.north},${tile.east});`
    ).join("") +
    ");out geom qt;"

  const response = await fetch(appEnv.overpassApiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=UTF-8",
      "User-Agent": appUserAgent,
    },
    body: query,
    cache: "no-store",
  })

  if (!response.ok) {
    throw new Error(`Overpass returned ${response.status}`)
  }

  const payload = (await response.json()) as { elements?: OverpassElement[] }
  return payload.elements ?? []
}

export async function fetchBuildingsForBoundary(city: ResolvedCity): Promise<Building[]> {
  const tiles = createTiles(city.bbox)
  const deduped = new Map<string, Building>()

  for (const tile of tiles) {
    try {
      const elements = await fetchTile(tile)
      for (const element of elements) {
        const building = toBuilding(element, city)
        if (!building) {
          continue
        }

        deduped.set(building.id, building)
      }
    } catch {
      continue
    }
  }

  const buildings = [...deduped.values()]
    .sort((left, right) => right.footprintAreaSqft - left.footprintAreaSqft)
    .slice(0, ANALYSIS_LIMITS.maxBuildingsReturned)

  if (buildings.length === 0) {
    throw new Error(`No building candidates were returned for ${city.name}.`)
  }

  return buildings
}
