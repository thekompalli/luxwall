import * as turf from "@turf/turf"

import type { BBox, GeoJSONPolygon, GeoJSONSurface, LatLng } from "@/types"
import { M_TO_FT, SQ_M_TO_SQ_FT } from "@/lib/constants"

function closeRing(ring: GeoJSONPolygon["coordinates"][number]): GeoJSONPolygon["coordinates"][number] {
  if (ring.length < 3) {
    return ring
  }

  const [firstLng, firstLat] = ring[0]
  const [lastLng, lastLat] = ring[ring.length - 1]
  if (firstLng === lastLng && firstLat === lastLat) {
    return ring
  }

  return [...ring, ring[0]]
}

export function normalizeSurface(surface: GeoJSONSurface): GeoJSONSurface {
  if (surface.type === "Polygon") {
    return {
      type: "Polygon",
      coordinates: surface.coordinates.map(closeRing),
    }
  }

  return {
    type: "MultiPolygon",
    coordinates: surface.coordinates.map((polygon) => polygon.map(closeRing)),
  }
}

export function surfaceToFeature(surface: GeoJSONSurface) {
  const normalized = normalizeSurface(surface)
  if (normalized.type === "Polygon") {
    return turf.polygon(normalized.coordinates)
  }

  return turf.multiPolygon(normalized.coordinates)
}

export function bboxToPolygon(bbox: BBox): GeoJSONPolygon {
  return {
    type: "Polygon",
    coordinates: [[
      [bbox.west, bbox.south],
      [bbox.east, bbox.south],
      [bbox.east, bbox.north],
      [bbox.west, bbox.north],
      [bbox.west, bbox.south],
    ]],
  }
}

export function calculateSurfaceAreaSqft(surface: GeoJSONSurface): number {
  return turf.area(surfaceToFeature(surface)) * SQ_M_TO_SQ_FT
}

export function calculatePerimeterFt(surface: GeoJSONSurface): number {
  const normalized = normalizeSurface(surface)
  const perimeterKm =
    normalized.type === "Polygon"
      ? turf.length(turf.polygonToLine(turf.polygon(normalized.coordinates)), {
          units: "kilometers",
        })
      : normalized.coordinates.reduce((total, polygonCoordinates) => {
          return (
            total +
            turf.length(turf.polygonToLine(turf.polygon(polygonCoordinates)), {
              units: "kilometers",
            })
          )
        }, 0)

  return perimeterKm * 1000 * M_TO_FT
}

export function extractCentroid(surface: GeoJSONSurface): LatLng {
  const centroid = turf.centroid(surfaceToFeature(surface))
  const [lng, lat] = centroid.geometry.coordinates
  return { lat, lng }
}

export function isCentroidInsideBoundary(
  surface: GeoJSONSurface,
  boundary: GeoJSONSurface | null,
  bbox: BBox
): boolean {
  const centroid = extractCentroid(surface)
  const point = turf.point([centroid.lng, centroid.lat])

  if (boundary) {
    const normalizedBoundary = normalizeSurface(boundary)
    const boundaryFeature =
      normalizedBoundary.type === "Polygon"
        ? turf.polygon(normalizedBoundary.coordinates)
        : turf.multiPolygon(normalizedBoundary.coordinates)

    return turf.booleanPointInPolygon(
      point,
      boundaryFeature as unknown as Parameters<typeof turf.booleanPointInPolygon>[1]
    )
  }

  return (
    centroid.lng >= bbox.west &&
    centroid.lng <= bbox.east &&
    centroid.lat >= bbox.south &&
    centroid.lat <= bbox.north
  )
}

export function getBBoxFromBuildings(geometries: GeoJSONSurface[]): [number, number, number, number] {
  if (geometries.length === 0) {
    return [-83.1, 42.3, -82.9, 42.4]
  }

  let west = Number.POSITIVE_INFINITY
  let south = Number.POSITIVE_INFINITY
  let east = Number.NEGATIVE_INFINITY
  let north = Number.NEGATIVE_INFINITY

  for (const geometry of geometries) {
    if (geometry.type === "Polygon") {
      for (const ring of geometry.coordinates) {
        for (const [lng, lat] of ring) {
          west = Math.min(west, lng)
          south = Math.min(south, lat)
          east = Math.max(east, lng)
          north = Math.max(north, lat)
        }
      }
    } else {
      for (const polygon of geometry.coordinates) {
        for (const ring of polygon) {
          for (const [lng, lat] of ring) {
            west = Math.min(west, lng)
            south = Math.min(south, lat)
            east = Math.max(east, lng)
            north = Math.max(north, lat)
          }
        }
      }
    }
  }

  return [west, south, east, north]
}
