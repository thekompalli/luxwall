export type GeoJSONPosition = [number, number]

export interface GeoJSONPolygon {
  type: "Polygon"
  coordinates: GeoJSONPosition[][]
}

export interface GeoJSONMultiPolygon {
  type: "MultiPolygon"
  coordinates: GeoJSONPosition[][][]
}

export type GeoJSONSurface = GeoJSONPolygon | GeoJSONMultiPolygon

export interface BBox {
  west: number
  south: number
  east: number
  north: number
}

export interface LatLng {
  lat: number
  lng: number
}

export type NormalizedBuildingType =
  | "office"
  | "hospital"
  | "commercial"
  | "residential-large"
  | "mixed-use"
  | "industrial"
  | "educational"
  | "unknown"

export type SourceSystem =
  | "openstreetmap"
  | "nominatim"
  | "overture"
  | "attom"
  | "google-places"
  | "ollama"
  | "internal"

export type SourceQuality = "high" | "medium" | "low"

export interface AnalysisFilters {
  city: string
  region: string
  country: string
  minAreaSqft: number
  buildingTypes: NormalizedBuildingType[]
  enableEnrichment: boolean
  confidenceMode: boolean
}

export interface Building {
  id: string
  externalId: string
  source: SourceSystem
  cityName: string
  name: string | null
  geometry: GeoJSONSurface
  centroid: LatLng
  footprintAreaSqft: number
  perimeterFt: number
  heightM: number | null
  numFloors: number | null
  rawSubtype: string | null
  rawClass: string | null
  normalizedType: NormalizedBuildingType
  normalizedTypeConfidence: number
  sourceQuality: SourceQuality
  tags: Record<string, string>
}

export interface ProviderEnrichment {
  source: SourceSystem
  ownerName: string | null
  yearBuilt: number | null
  propertyType: string | null
  address: string | null
  confidence: number
  sourceJson: Record<string, unknown>
}

export interface BuildingEnrichment {
  buildingId: string
  ownerName: string | null
  yearBuilt: number | null
  propertyType: string | null
  address: string | null
  sourceJson: Record<string, unknown>
  enrichmentConfidence: number
  sourceAgreement: number
  providers: SourceSystem[]
}

export interface EstimationAssumptions {
  floorHeightM: number
  floorsUsed: number
  inferredFloors: number | null
  heightUsedM: number
  glazingRatioUsed: number
  heightSource: "measured" | "inferred" | "default"
  floorsSource: "known" | "inferred" | "fallback"
  notes: string[]
}

export interface BuildingEstimates {
  buildingId: string
  estimatedGrossAreaSqft: number
  estimatedFacadeAreaSqft: number
  estimatedWindowAreaSqft: number
  lowWindowAreaSqft: number
  highWindowAreaSqft: number
  glazingRatio: number
  confidenceScore: number
  assumptions: EstimationAssumptions
  rationaleJson: Record<string, unknown> | null
}

export interface RankingBreakdown {
  grossArea: number
  windowArea: number
  buildingTypeFit: number
  metadataCompleteness: number
  confidence: number
}

export interface RankedResult {
  jobId: string
  buildingId: string
  rank: number
  score: number
  explanationText: string
  breakdown: RankingBreakdown
}

export interface EnrichedBuilding extends Building {
  enrichment: BuildingEnrichment | null
  estimates: BuildingEstimates
  ranking: RankedResult | null
}

export type JobStatus = "pending" | "running" | "completed" | "error"

export interface Job {
  id: string
  cityName: string
  region: string
  country: string
  status: JobStatus
  createdAt: string
  completedAt: string | null
  filters: AnalysisFilters
  summaryText: string | null
  errorMessage: string | null
}

export interface ResultKPIs {
  buildingsRetrieved: number
  matchingBuildings: number
  totalBuildingAreaSqft: number
  totalEstimatedWindowAreaSqft: number
  highConfidenceTargets: number
}

export type WorkflowStepStatus = "pending" | "running" | "completed" | "error"

export type WorkflowStepId =
  | "resolve"
  | "fetch"
  | "filter"
  | "classify"
  | "estimate"
  | "enrich"
  | "rank"
  | "summarize"

export interface WorkflowStep {
  id: WorkflowStepId
  label: string
  description: string
  status: WorkflowStepStatus
  startedAt: string | null
  completedAt: string | null
  metrics: Record<string, number | string> | null
}

export interface AgentTraceEntry {
  timestamp: string
  step: WorkflowStepId | "system"
  level: "info" | "warning" | "error"
  message: string
  data?: Record<string, unknown> | null
}

export interface ResolvedCity {
  name: string
  region: string
  country: string
  countryCode: string
  displayName: string
  bbox: BBox
  center: LatLng
  polygon: GeoJSONSurface | null
  source: SourceSystem
  sourceId: string
}

export interface JobResult {
  job: Job
  city: ResolvedCity
  buildings: EnrichedBuilding[]
  kpis: ResultKPIs
  summaryText: string
  executiveSummary: ExecutiveSummaryPayload
  traceLog: AgentTraceEntry[]
  workflow: WorkflowStep[]
}

export interface AnalysisJobState {
  job: Job
  city: ResolvedCity | null
  workflow: WorkflowStep[]
  traceLog: AgentTraceEntry[]
  previewKpis: Partial<ResultKPIs>
  result: JobResult | null
}

export type SortField =
  | "rank"
  | "score"
  | "estimatedGrossAreaSqft"
  | "estimatedWindowAreaSqft"
  | "confidenceScore"
  | "yearBuilt"

export type SortDirection = "asc" | "desc"

export interface SortConfig {
  field: SortField
  direction: SortDirection
}

export interface FilterConfig {
  buildingTypes: NormalizedBuildingType[]
  minConfidence: number
  search: string
}

export interface ReasoningObservation {
  title: string
  detail: string
}

export interface ExecutiveSummaryPayload {
  summary: string
  observations: ReasoningObservation[]
  caveats: string[]
}
