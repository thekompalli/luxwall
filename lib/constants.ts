import type { NormalizedBuildingType, WorkflowStep } from "@/types"

export const FLOOR_HEIGHT_M: Record<NormalizedBuildingType, number> = {
  office: 3.6,
  hospital: 3.5,
  commercial: 3.8,
  "residential-large": 3.0,
  "mixed-use": 3.4,
  industrial: 4.5,
  educational: 3.5,
  unknown: 3.2,
}

export const GLAZING_RATIO: Record<NormalizedBuildingType, number> = {
  office: 0.55,
  hospital: 0.35,
  commercial: 0.45,
  "residential-large": 0.3,
  "mixed-use": 0.4,
  industrial: 0.15,
  educational: 0.35,
  unknown: 0.25,
}

export const MAX_WINDOW_TO_GROSS_RATIO: Record<NormalizedBuildingType, number> = {
  office: 0.24,
  hospital: 0.14,
  commercial: 0.18,
  "residential-large": 0.12,
  "mixed-use": 0.18,
  industrial: 0.08,
  educational: 0.16,
  unknown: 0.12,
}

export const WINDOW_HEIGHT_SOURCE_FACTOR = {
  measured: 1,
  inferred: 0.92,
  default: 0.78,
} as const

export const CONFIDENCE_BAND = {
  low: 0.8,
  high: 1.2,
} as const

export const CONFIDENCE_WEIGHTS = {
  heightAvailable: 0.25,
  floorsAvailable: 0.25,
  buildingTypeHigh: 0.2,
  metadataAvailable: 0.15,
  multiSourceCorroboration: 0.15,
} as const

export const RANKING_WEIGHTS = {
  grossArea: 0.3,
  windowArea: 0.35,
  buildingTypeFit: 0.1,
  metadataCompleteness: 0.1,
  confidence: 0.15,
} as const

export const BUILDING_TYPE_FIT: Record<NormalizedBuildingType, number> = {
  office: 1,
  hospital: 0.95,
  commercial: 0.85,
  "mixed-use": 0.75,
  educational: 0.7,
  "residential-large": 0.6,
  industrial: 0.45,
  unknown: 0.3,
}

export const TYPE_LABELS: Record<NormalizedBuildingType, string> = {
  office: "Office",
  hospital: "Hospital",
  commercial: "Commercial",
  "residential-large": "Residential Large",
  "mixed-use": "Mixed Use",
  industrial: "Industrial",
  educational: "Educational",
  unknown: "Unknown",
}

export const TYPE_COLORS: Record<NormalizedBuildingType, string> = {
  office: "#155e75",
  hospital: "#991b1b",
  commercial: "#a16207",
  "residential-large": "#1d4ed8",
  "mixed-use": "#374151",
  industrial: "#57534e",
  educational: "#166534",
  unknown: "#64748b",
}

export const ALL_BUILDING_TYPES: NormalizedBuildingType[] = [
  "office",
  "hospital",
  "commercial",
  "residential-large",
  "mixed-use",
  "industrial",
  "educational",
  "unknown",
]

export const SQ_M_TO_SQ_FT = 10.7639
export const M_TO_FT = 3.28084
export const FT_TO_M = 0.3048
export const DEFAULT_HEIGHT_M = 12
export const DEFAULT_COUNTRY = "United States"
export const DEFAULT_COUNTRY_CODE = "us"
export const DEFAULT_MIN_AREA_SQFT = 30000

export const ANALYSIS_LIMITS = {
  maxBuildingsReturned: 350,
  enrichmentTopCount: 20,
  reasoningTopCount: 10,
  reasoningBatchSize: 5,
  tileSizeDegrees: 0.12,
} as const

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: "resolve",
    label: "Resolving City Boundary",
    description: "Geocoding the requested city and establishing a search boundary.",
    status: "pending",
    startedAt: null,
    completedAt: null,
    metrics: null,
  },
  {
    id: "fetch",
    label: "Retrieving Buildings",
    description: "Collecting large-footprint candidate buildings from live geospatial sources.",
    status: "pending",
    startedAt: null,
    completedAt: null,
    metrics: null,
  },
  {
    id: "filter",
    label: "Filtering by Threshold",
    description: "Applying building-type and minimum area rules to remove weak candidates.",
    status: "pending",
    startedAt: null,
    completedAt: null,
    metrics: null,
  },
  {
    id: "classify",
    label: "Classifying Building Types",
    description: "Normalizing source labels into a usable opportunity taxonomy.",
    status: "pending",
    startedAt: null,
    completedAt: null,
    metrics: null,
  },
  {
    id: "estimate",
    label: "Estimating Window Opportunity",
    description: "Computing gross area, facade area, glazing assumptions, and confidence bands.",
    status: "pending",
    startedAt: null,
    completedAt: null,
    metrics: null,
  },
  {
    id: "enrich",
    label: "Enriching Metadata",
    description: "Resolving addresses and optional property metadata for the strongest targets.",
    status: "pending",
    startedAt: null,
    completedAt: null,
    metrics: null,
  },
  {
    id: "rank",
    label: "Ranking Opportunities",
    description: "Scoring each building for LuxWall fit, size, completeness, and confidence.",
    status: "pending",
    startedAt: null,
    completedAt: null,
    metrics: null,
  },
  {
    id: "summarize",
    label: "Generating Summary",
    description: "Producing executive narrative, rationale, and caveats from structured results.",
    status: "pending",
    startedAt: null,
    completedAt: null,
    metrics: null,
  },
]
