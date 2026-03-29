import type { Building, BuildingEnrichment, EnrichedBuilding, ProviderEnrichment } from "@/types"
import { ANALYSIS_LIMITS } from "@/lib/constants"
import { reverseGeocode } from "@/services/nominatim/reverse-geocode"
import { enrichWithGooglePlaces } from "@/services/google-places/client"
import { enrichWithAttom } from "@/services/attom/client"

function parseYearBuilt(value?: string): number | null {
  if (!value) {
    return null
  }

  const match = value.match(/(18|19|20)\d{2}/)
  if (!match) {
    return null
  }

  return Number.parseInt(match[0], 10)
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

function baseEnrichment(building: Building): ProviderEnrichment {
  return {
    source: "openstreetmap",
    ownerName: building.tags.owner ?? building.tags.operator ?? null,
    yearBuilt: parseYearBuilt(building.tags.start_date ?? building.tags["building:year_built"]),
    propertyType: building.rawSubtype ?? building.rawClass ?? null,
    address: buildAddress(building.tags),
    confidence: 0.38,
    sourceJson: {
      tags: building.tags,
    },
  }
}

function mergeProviders(buildingId: string, providers: ProviderEnrichment[]): BuildingEnrichment | null {
  if (providers.length === 0) {
    return null
  }

  const validProviders = providers.filter(
    (provider) =>
      provider.ownerName || provider.yearBuilt || provider.propertyType || provider.address
  )

  if (validProviders.length === 0) {
    return null
  }

  const byConfidence = [...validProviders].sort((left, right) => right.confidence - left.confidence)
  const best = byConfidence[0]
  const addresses = validProviders.map((provider) => provider.address).filter(Boolean)
  const propertyTypes = validProviders.map((provider) => provider.propertyType).filter(Boolean)
  const uniqueAddresses = new Set(addresses)
  const uniqueTypes = new Set(propertyTypes)
  let sourceAgreement = Math.min(1, 0.35 + validProviders.length * 0.15)

  if (uniqueAddresses.size === 1 && uniqueAddresses.size > 0) {
    sourceAgreement += 0.2
  }

  if (uniqueTypes.size === 1 && uniqueTypes.size > 0) {
    sourceAgreement += 0.1
  }

  return {
    buildingId,
    ownerName: byConfidence.find((item) => item.ownerName)?.ownerName ?? null,
    yearBuilt: byConfidence.find((item) => item.yearBuilt)?.yearBuilt ?? null,
    propertyType: byConfidence.find((item) => item.propertyType)?.propertyType ?? best.propertyType ?? null,
    address: byConfidence.find((item) => item.address)?.address ?? null,
    sourceJson: {
      providers: validProviders.map((provider) => ({
        source: provider.source,
        payload: provider.sourceJson,
      })),
    },
    enrichmentConfidence:
      validProviders.reduce((sum, provider) => sum + provider.confidence, 0) / validProviders.length,
    sourceAgreement: Math.min(1, sourceAgreement),
    providers: validProviders.map((provider) => provider.source),
  }
}

async function enrichOne(building: Building, enableExternalEnrichment: boolean): Promise<BuildingEnrichment | null> {
  const providers: ProviderEnrichment[] = [baseEnrichment(building)]

  if (enableExternalEnrichment) {
    const reverseAddress = await reverseGeocode(building.centroid.lat, building.centroid.lng).catch(() => null)
    if (reverseAddress) {
      providers.push({
        source: "nominatim",
        ownerName: null,
        yearBuilt: null,
        propertyType: null,
        address: reverseAddress,
        confidence: 0.55,
        sourceJson: { address: reverseAddress },
      })
    }

    const google = await enrichWithGooglePlaces(building).catch(() => null)
    if (google) {
      providers.push(google)
    }

    const attom = await enrichWithAttom(building).catch(() => null)
    if (attom) {
      providers.push(attom)
    }
  }

  return mergeProviders(building.id, providers)
}

export async function enrichBuildings(
  buildings: Building[],
  enableExternalEnrichment: boolean
): Promise<Map<string, BuildingEnrichment | null>> {
  const enrichableIds = new Set(
    [...buildings]
      .sort((left, right) => right.footprintAreaSqft - left.footprintAreaSqft)
      .slice(0, ANALYSIS_LIMITS.enrichmentTopCount)
      .map((item) => item.id)
  )

  const output = new Map<string, BuildingEnrichment | null>()
  for (const building of buildings) {
    if (!enableExternalEnrichment && !enrichableIds.has(building.id)) {
      output.set(building.id, mergeProviders(building.id, [baseEnrichment(building)]))
      continue
    }

    if (!enrichableIds.has(building.id)) {
      output.set(building.id, mergeProviders(building.id, [baseEnrichment(building)]))
      continue
    }

    output.set(building.id, await enrichOne(building, enableExternalEnrichment))
  }

  return output
}

export function attachEnrichment(
  buildings: Array<Omit<EnrichedBuilding, "enrichment">>,
  enrichmentMap: Map<string, BuildingEnrichment | null>
): EnrichedBuilding[] {
  return buildings.map((building) => ({
    ...building,
    enrichment: enrichmentMap.get(building.id) ?? null,
  }))
}
