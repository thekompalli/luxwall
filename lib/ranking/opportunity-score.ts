import type { AnalysisFilters, EnrichedBuilding, RankedResult } from "@/types"
import { BUILDING_TYPE_FIT, RANKING_WEIGHTS } from "@/lib/constants"
import { getBuildingTypeLabel } from "@/lib/estimators/building-type-normalizer"

function normalizeValue(value: number, min: number, max: number): number {
  if (max === min) {
    return 0.5
  }

  return Math.max(0, Math.min(1, (value - min) / (max - min)))
}

function metadataCompleteness(building: EnrichedBuilding): number {
  const checks = [
    Boolean(building.enrichment?.ownerName),
    Boolean(building.enrichment?.yearBuilt),
    Boolean(building.enrichment?.address),
    Boolean(building.heightM),
    Boolean(building.numFloors),
  ]

  return checks.filter(Boolean).length / checks.length
}

function buildingTypeFit(building: EnrichedBuilding, filters: AnalysisFilters): number {
  if (filters.buildingTypes.length === 0) {
    return BUILDING_TYPE_FIT[building.normalizedType]
  }

  if (filters.buildingTypes.includes(building.normalizedType)) {
    return 1
  }

  if (building.normalizedType === "unknown") {
    return 0.25
  }

  return 0.1
}

function quickRationale(building: EnrichedBuilding, score: number, rank: number): string {
  const name = building.name ?? "Unnamed building"
  const typeLabel = getBuildingTypeLabel(building.normalizedType)
  const parts = [`Ranked #${rank} with a composite opportunity score of ${score.toFixed(2)}.`]

  if (building.estimates.estimatedWindowAreaSqft > 50000) {
    parts.push("Its estimated glazing opportunity is materially above the cohort.")
  }

  if (building.estimates.estimatedGrossAreaSqft > 250000) {
    parts.push("The structure is large enough to create meaningful replacement volume.")
  }

  if (building.estimates.confidenceScore >= 0.7) {
    parts.push("Confidence is strong because the record includes corroborating physical metadata.")
  } else if (building.estimates.confidenceScore < 0.4) {
    parts.push("Confidence is lower because the estimate relies on fallback height or floor assumptions.")
  }

  parts.push(`${name} is normalized as ${typeLabel}.`)
  return parts.join(" ")
}

export function rankBuildings(
  buildings: EnrichedBuilding[],
  jobId: string,
  filters: AnalysisFilters
): EnrichedBuilding[] {
  if (buildings.length === 0) {
    return []
  }

  const grossAreas = buildings.map((item) => item.estimates.estimatedGrossAreaSqft)
  const windowAreas = buildings.map((item) => item.estimates.estimatedWindowAreaSqft)
  const minGross = Math.min(...grossAreas)
  const maxGross = Math.max(...grossAreas)
  const minWindow = Math.min(...windowAreas)
  const maxWindow = Math.max(...windowAreas)

  const scored = buildings.map((building) => {
    const normGross = normalizeValue(building.estimates.estimatedGrossAreaSqft, minGross, maxGross)
    const normWindow = normalizeValue(building.estimates.estimatedWindowAreaSqft, minWindow, maxWindow)
    const typeFit = buildingTypeFit(building, filters)
    const metadata = metadataCompleteness(building)
    const confidence = building.estimates.confidenceScore
    let score =
      RANKING_WEIGHTS.grossArea * normGross +
      RANKING_WEIGHTS.windowArea * normWindow +
      RANKING_WEIGHTS.buildingTypeFit * typeFit +
      RANKING_WEIGHTS.metadataCompleteness * metadata +
      RANKING_WEIGHTS.confidence * confidence

    if (filters.confidenceMode) {
      score = score * 0.85 + confidence * 0.15
    }

    return {
      building,
      score,
      breakdown: {
        grossArea: normGross,
        windowArea: normWindow,
        buildingTypeFit: typeFit,
        metadataCompleteness: metadata,
        confidence,
      },
    }
  })

  scored.sort((left, right) => right.score - left.score)

  return scored.map(({ building, score, breakdown }, index) => {
    const ranking: RankedResult = {
      jobId,
      buildingId: building.id,
      rank: index + 1,
      score,
      explanationText: quickRationale(building, score, index + 1),
      breakdown,
    }

    return {
      ...building,
      ranking,
    }
  })
}
