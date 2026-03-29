import type { JobResult } from "@/types"

function escapeCsv(value: string | number | null): string {
  if (value === null) {
    return ""
  }

  const text = String(value)
  if (/[,"\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`
  }

  return text
}

export function buildCsvExport(result: JobResult): string {
  const header = [
    "rank",
    "building_name",
    "type",
    "estimated_gross_area_sqft",
    "estimated_window_area_sqft",
    "owner",
    "year_built",
    "confidence",
    "score",
    "address",
  ]

  const rows = result.buildings.map((building) => [
    building.ranking?.rank ?? null,
    building.name ?? null,
    building.normalizedType,
    Math.round(building.estimates.estimatedGrossAreaSqft),
    Math.round(building.estimates.estimatedWindowAreaSqft),
    building.enrichment?.ownerName ?? null,
    building.enrichment?.yearBuilt ?? null,
    building.estimates.confidenceScore.toFixed(2),
    building.ranking?.score.toFixed(2) ?? null,
    building.enrichment?.address ?? null,
  ])

  return [header, ...rows]
    .map((row) => row.map((value) => escapeCsv(value as string | number | null)).join(","))
    .join("\n")
}

export function buildJsonExport(result: JobResult): string {
  return JSON.stringify(result, null, 2)
}
