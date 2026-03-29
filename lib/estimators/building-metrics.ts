import type { Building, BuildingEnrichment, BuildingEstimates, NormalizedBuildingType } from "@/types"
import {
  CONFIDENCE_BAND,
  CONFIDENCE_WEIGHTS,
  DEFAULT_HEIGHT_M,
  FLOOR_HEIGHT_M,
  GLAZING_RATIO,
  MAX_WINDOW_TO_GROSS_RATIO,
  M_TO_FT,
  WINDOW_HEIGHT_SOURCE_FACTOR,
} from "@/lib/constants"

export function inferFloors(heightM: number, buildingType: NormalizedBuildingType): number {
  return Math.max(1, Math.round(heightM / FLOOR_HEIGHT_M[buildingType]))
}

export function inferHeightFromFloors(numFloors: number, buildingType: NormalizedBuildingType): number {
  return Math.max(FLOOR_HEIGHT_M[buildingType], numFloors * FLOOR_HEIGHT_M[buildingType])
}

function resolveGrossArea(
  footprintSqft: number,
  numFloors: number | null,
  heightM: number | null,
  buildingType: NormalizedBuildingType
) {
  if (numFloors && numFloors > 0) {
    return {
      grossAreaSqft: footprintSqft * numFloors,
      floorsUsed: numFloors,
      inferredFloors: null,
      floorsSource: "known" as const,
    }
  }

  if (heightM && heightM > 0) {
    const inferredFloors = inferFloors(heightM, buildingType)
    return {
      grossAreaSqft: footprintSqft * inferredFloors,
      floorsUsed: inferredFloors,
      inferredFloors,
      floorsSource: "inferred" as const,
    }
  }

  return {
    grossAreaSqft: footprintSqft,
    floorsUsed: 1,
    inferredFloors: null,
    floorsSource: "fallback" as const,
  }
}

function resolveHeight(
  heightM: number | null,
  numFloors: number | null,
  buildingType: NormalizedBuildingType
) {
  if (heightM && heightM > 0) {
    return {
      heightUsedM: heightM,
      heightSource: "measured" as const,
    }
  }

  if (numFloors && numFloors > 0) {
    return {
      heightUsedM: inferHeightFromFloors(numFloors, buildingType),
      heightSource: "inferred" as const,
    }
  }

  return {
    heightUsedM: DEFAULT_HEIGHT_M,
    heightSource: "default" as const,
  }
}

function estimateWindowArea(
  facadeAreaSqft: number,
  glazingRatio: number,
  grossAreaSqft: number,
  buildingType: NormalizedBuildingType,
  heightSource: "measured" | "inferred" | "default"
) {
  const raw = facadeAreaSqft * glazingRatio
  const heightAdjusted = raw * WINDOW_HEIGHT_SOURCE_FACTOR[heightSource]
  const cap = grossAreaSqft * MAX_WINDOW_TO_GROSS_RATIO[buildingType]
  const base = Math.min(heightAdjusted, cap)

  return {
    base,
    low: base * CONFIDENCE_BAND.low,
    high: base * CONFIDENCE_BAND.high,
    raw,
    heightAdjusted,
    cap,
  }
}

export function computeConfidenceScore(building: Building, enrichment: BuildingEnrichment | null): number {
  let score = 0

  if (building.heightM && building.heightM > 0) {
    score += CONFIDENCE_WEIGHTS.heightAvailable
  }

  if (building.numFloors && building.numFloors > 0) {
    score += CONFIDENCE_WEIGHTS.floorsAvailable
  }

  if (building.normalizedType !== "unknown" && building.normalizedTypeConfidence >= 0.65) {
    score += CONFIDENCE_WEIGHTS.buildingTypeHigh
  }

  if (enrichment && (enrichment.ownerName || enrichment.yearBuilt || enrichment.address)) {
    score += CONFIDENCE_WEIGHTS.metadataAvailable
  }

  if (
    (building.heightM && building.numFloors) ||
    (enrichment && enrichment.providers.length >= 2 && enrichment.sourceAgreement >= 0.6)
  ) {
    score += CONFIDENCE_WEIGHTS.multiSourceCorroboration
  }

  return Math.min(1, score)
}

export function estimateBuildingMetrics(building: Building, enrichment: BuildingEnrichment | null): BuildingEstimates {
  const glazingRatio = GLAZING_RATIO[building.normalizedType]
  const gross = resolveGrossArea(
    building.footprintAreaSqft,
    building.numFloors,
    building.heightM,
    building.normalizedType
  )
  const height = resolveHeight(building.heightM, building.numFloors, building.normalizedType)
  const heightFt = height.heightUsedM * M_TO_FT
  const facadeAreaSqft = building.perimeterFt * heightFt
  const windowEstimate = estimateWindowArea(
    facadeAreaSqft,
    glazingRatio,
    gross.grossAreaSqft,
    building.normalizedType,
    height.heightSource
  )
  const confidenceScore = computeConfidenceScore(building, enrichment)

  const notes: string[] = []
  if (gross.floorsSource === "inferred") {
    notes.push("Gross area used floors inferred from observed height.")
  } else if (gross.floorsSource === "fallback") {
    notes.push("Gross area fell back to footprint because floors and height were unavailable.")
  }

  if (height.heightSource === "inferred") {
    notes.push("Facade area used height inferred from floor count and type-specific floor heights.")
  } else if (height.heightSource === "default") {
    notes.push("Facade area used a default height because no explicit height or floor count was available.")
  }

  if (WINDOW_HEIGHT_SOURCE_FACTOR[height.heightSource] < 1) {
    notes.push("Window area was reduced because the height input was inferred or defaulted rather than measured.")
  }

  if (windowEstimate.heightAdjusted > windowEstimate.cap) {
    notes.push("Window area was capped against a maximum window-to-gross-area ratio for this building type.")
  }

  notes.push("Window area is estimated from facade area, type-based glazing assumptions, and conservative guardrails.")

  return {
    buildingId: building.id,
    estimatedGrossAreaSqft: gross.grossAreaSqft,
    estimatedFacadeAreaSqft: facadeAreaSqft,
    estimatedWindowAreaSqft: windowEstimate.base,
    lowWindowAreaSqft: windowEstimate.low,
    highWindowAreaSqft: windowEstimate.high,
    glazingRatio,
    confidenceScore,
    assumptions: {
      floorHeightM: FLOOR_HEIGHT_M[building.normalizedType],
      floorsUsed: gross.floorsUsed,
      inferredFloors: gross.inferredFloors,
      heightUsedM: height.heightUsedM,
      glazingRatioUsed: glazingRatio,
      heightSource: height.heightSource,
      floorsSource: gross.floorsSource,
      notes,
    },
    rationaleJson: {
      formulas: {
        grossArea: `${Math.round(building.footprintAreaSqft)} * ${gross.floorsUsed}`,
        facadeArea: `${Math.round(building.perimeterFt)}ft * ${Math.round(heightFt)}ft`,
        windowAreaRaw: `${Math.round(facadeAreaSqft)} * ${glazingRatio}`,
        windowAreaAdjusted: `${Math.round(windowEstimate.heightAdjusted)} capped at ${Math.round(windowEstimate.cap)}`,
      },
      notes,
    },
  }
}
