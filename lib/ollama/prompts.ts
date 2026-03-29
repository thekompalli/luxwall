import type { EnrichedBuilding, ExecutiveSummaryPayload } from "@/types"

export function executiveSummaryPrompt(payload: {
  city: string
  filters: unknown
  kpis: unknown
  topBuildings: Array<{
    id: string
    name: string | null
    type: string
    score: number
    estimatedWindowAreaSqft: number
    confidenceScore: number
  }>
}): Array<{ role: "system" | "user"; content: string }> {
  return [
    {
      role: "system",
      content:
        "You write concise enterprise intelligence summaries. Use only the JSON provided. Do not invent ownership, age, or market facts. Respond with JSON only. observations must be an array of objects shaped as { title, detail }. caveats must be an array of strings.",
    },
    {
      role: "user",
      content: `Create an executive summary for the LuxWall Building Intelligence Agent results.\nJSON context:\n${JSON.stringify(payload, null, 2)}`,
    },
  ]
}

export function rankingRationalePrompt(
  buildings: EnrichedBuilding[]
): Array<{ role: "system" | "user"; content: string }> {
  const context = buildings.map((building) => ({
    buildingId: building.id,
    name: building.name,
    type: building.normalizedType,
    score: building.ranking?.score ?? 0,
    rank: building.ranking?.rank ?? 0,
    grossAreaSqft: building.estimates.estimatedGrossAreaSqft,
    windowAreaSqft: building.estimates.estimatedWindowAreaSqft,
    confidenceScore: building.estimates.confidenceScore,
    metadata: {
      owner: building.enrichment?.ownerName,
      yearBuilt: building.enrichment?.yearBuilt,
      address: building.enrichment?.address,
    },
    assumptions: building.estimates.assumptions,
  }))

  return [
    {
      role: "system",
      content:
        "You explain building ranking decisions for enterprise users. Use only the supplied JSON. Return JSON only, shaped as { rationales: [{ buildingId: string, explanation: string }] }. Keep each explanation to one concise sentence.",
    },
    {
      role: "user",
      content: `Generate concise rationales for these ranked buildings.\nJSON context:\n${JSON.stringify(context, null, 2)}`,
    },
  ]
}

export function fallbackExecutiveSummary(payload: {
  city: string
  kpis: {
    matchingBuildings: number
    totalEstimatedWindowAreaSqft: number
    highConfidenceTargets: number
  }
  topBuildings: EnrichedBuilding[]
}): ExecutiveSummaryPayload {
  const top = payload.topBuildings[0]
  const observations = payload.topBuildings.slice(0, 3).map((building) => ({
    title: building.name ?? "Unnamed opportunity",
    detail: `${building.normalizedType} building with ${Math.round(
      building.estimates.estimatedWindowAreaSqft
    ).toLocaleString()} sq ft estimated window area and ${Math.round(
      building.estimates.confidenceScore * 100
    )}% confidence.`,
  }))

  return {
    summary: `The analysis found ${payload.kpis.matchingBuildings.toLocaleString()} matching buildings in ${payload.city} with a combined estimated window opportunity of ${Math.round(
      payload.kpis.totalEstimatedWindowAreaSqft
    ).toLocaleString()} sq ft. ${payload.kpis.highConfidenceTargets.toLocaleString()} targets are currently high-confidence, and ${
      top?.name ?? "the highest-ranked building"
    } leads the ranked list.`,
    observations,
    caveats: [
      "Window area is estimated from footprint geometry, height or floor proxies, and type-based glazing ratios.",
      "Property enrichment is best-effort and depends on source coverage and configured provider credentials.",
      "Results are directional for sales prioritization and should not be treated as authoritative building audits.",
    ],
  }
}
