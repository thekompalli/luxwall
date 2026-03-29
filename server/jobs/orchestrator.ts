import type { AnalysisJobState, Building, EnrichedBuilding, ExecutiveSummaryPayload, ResultKPIs } from "@/types"
import { ANALYSIS_LIMITS } from "@/lib/constants"
import { estimateBuildingMetrics } from "@/lib/estimators/building-metrics"
import { normalizeBuildingType } from "@/lib/estimators/building-type-normalizer"
import { ollamaJson } from "@/lib/ollama/client"
import {
  executiveSummarySchema,
  normalizeExecutiveSummaryPayload,
  normalizeRankingRationalePayload,
  rankingRationaleSchema,
} from "@/lib/ollama/contracts"
import {
  executiveSummaryPrompt,
  fallbackExecutiveSummary,
  rankingRationalePrompt,
} from "@/lib/ollama/prompts"
import { rankBuildings } from "@/lib/ranking/opportunity-score"
import { enrichBuildings } from "@/services/enrichment"
import { resolveCityBoundary } from "@/services/nominatim/resolve-city-boundary"
import { fetchBuildingsForBoundary } from "@/services/openstreetmap/buildings"
import { fetchOvertureBuildingsForBoundary } from "@/services/overture/client"
import {
  appendTrace,
  completeAnalysisJob,
  completeWorkflowStep,
  failWorkflowStep,
  getAnalysisJob,
  setJobCity,
  setJobStatus,
  setPreviewKpis,
  startWorkflowStep,
} from "@/server/jobs/store"

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

function chunkItems<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size))
  }

  return chunks
}

function classifyBuildings(buildings: Building[]): Building[] {
  return buildings.map((building) => {
    const normalized = normalizeBuildingType({
      rawSubtype: building.rawSubtype,
      rawClass: building.rawClass,
      sourceValues: [building.tags.office, building.tags.amenity, building.tags.shop, building.tags.tourism],
    })

    return {
      ...building,
      normalizedType: normalized.type,
      normalizedTypeConfidence: normalized.confidence,
    }
  })
}

function projectGrossAreaSqft(building: Building): number {
  return estimateBuildingMetrics(building, null).estimatedGrossAreaSqft
}

function buildKpis(retrievedCount: number, buildings: EnrichedBuilding[]): ResultKPIs {
  return {
    buildingsRetrieved: retrievedCount,
    matchingBuildings: buildings.length,
    totalBuildingAreaSqft: sum(buildings.map((item) => item.estimates.estimatedGrossAreaSqft)),
    totalEstimatedWindowAreaSqft: sum(buildings.map((item) => item.estimates.estimatedWindowAreaSqft)),
    highConfidenceTargets: buildings.filter((item) => item.estimates.confidenceScore >= 0.7).length,
  }
}

async function applyRankingRationales(jobId: string, buildings: EnrichedBuilding[]): Promise<EnrichedBuilding[]> {
  const topBuildings = buildings.slice(0, ANALYSIS_LIMITS.reasoningTopCount)
  if (topBuildings.length === 0) {
    return buildings
  }

  const rationaleMap = new Map<string, string>()

  for (const chunk of chunkItems(topBuildings, ANALYSIS_LIMITS.reasoningBatchSize)) {
    try {
      const response = await ollamaJson<{ rationales: Array<{ buildingId: string; explanation: string }> }>(
        rankingRationalePrompt(chunk),
        {
          format: rankingRationaleSchema,
          normalize: normalizeRankingRationalePayload,
        }
      )

      if (!response.content?.rationales) {
        appendTrace(jobId, {
          step: "summarize",
          level: "warning",
          message: "Ollama rationale generation returned unparsable output; using deterministic fallbacks.",
        })
        continue
      }

      for (const item of response.content.rationales) {
        rationaleMap.set(item.buildingId, item.explanation)
      }
    } catch {
      appendTrace(jobId, {
        step: "summarize",
        level: "warning",
        message: "Ollama rationale generation failed; using deterministic rationales.",
      })
    }
  }

  return buildings.map((building) => {
    const explanation = rationaleMap.get(building.id)
    if (!explanation || !building.ranking) {
      return building
    }

    return {
      ...building,
      ranking: {
        ...building.ranking,
        explanationText: explanation,
      },
    }
  })
}

async function buildExecutiveSummary(
  jobId: string,
  state: AnalysisJobState,
  buildings: EnrichedBuilding[],
  kpis: ResultKPIs
): Promise<ExecutiveSummaryPayload> {
  const fallback = fallbackExecutiveSummary({
    city: state.city?.name ?? state.job.cityName,
    kpis: {
      matchingBuildings: kpis.matchingBuildings,
      totalEstimatedWindowAreaSqft: kpis.totalEstimatedWindowAreaSqft,
      highConfidenceTargets: kpis.highConfidenceTargets,
    },
    topBuildings: buildings.slice(0, 3),
  })

  try {
    const response = await ollamaJson<ExecutiveSummaryPayload>(
      executiveSummaryPrompt({
        city: state.city?.name ?? state.job.cityName,
        filters: state.job.filters,
        kpis,
        topBuildings: buildings.slice(0, 5).map((building) => ({
          id: building.id,
          name: building.name,
          type: building.normalizedType,
          score: building.ranking?.score ?? 0,
          estimatedWindowAreaSqft: building.estimates.estimatedWindowAreaSqft,
          confidenceScore: building.estimates.confidenceScore,
        })),
      }),
      {
        format: executiveSummarySchema,
        normalize: normalizeExecutiveSummaryPayload,
      }
    )

    if (!response.content?.summary || !response.content.observations || !response.content.caveats) {
      appendTrace(jobId, {
        step: "summarize",
        level: "warning",
        message: "Ollama executive summary returned unparsable output; using deterministic summary.",
      })
      return fallback
    }

    return response.content
  } catch {
    appendTrace(jobId, {
      step: "summarize",
      level: "warning",
      message: "Ollama executive summary failed; using deterministic summary.",
    })
    return fallback
  }
}

export async function runAnalysisJob(jobId: string): Promise<void> {
  const state = getAnalysisJob(jobId)
  if (!state) {
    return
  }

  setJobStatus(jobId, "running")
  appendTrace(jobId, {
    step: "system",
    level: "info",
    message: `Analysis started for ${state.job.cityName}.`,
  })

  try {
    startWorkflowStep(jobId, "resolve")
    appendTrace(jobId, {
      step: "resolve",
      level: "info",
      message: "Resolving city boundary with Nominatim.",
    })
    const city = await resolveCityBoundary({
      city: state.job.filters.city,
      region: state.job.filters.region,
      country: state.job.filters.country,
    })
    setJobCity(jobId, city)
    completeWorkflowStep(jobId, "resolve", {
      city: city.name,
      region: city.region || "N/A",
    })

    startWorkflowStep(jobId, "fetch")
    appendTrace(jobId, {
      step: "fetch",
      level: "info",
      message: "Retrieving building candidates from live geospatial sources.",
    })
    const overtureBuildings = await fetchOvertureBuildingsForBoundary(city).catch(() => [])
    const rawBuildings =
      overtureBuildings.length > 0 ? overtureBuildings : await fetchBuildingsForBoundary(city)
    setPreviewKpis(jobId, { buildingsRetrieved: rawBuildings.length })
    completeWorkflowStep(jobId, "fetch", {
      retrieved: rawBuildings.length,
      provider: overtureBuildings.length > 0 ? "overture" : "openstreetmap",
    })

    startWorkflowStep(jobId, "classify")
    const classifiedBuildings = classifyBuildings(rawBuildings)
    const typeDistribution = classifiedBuildings.reduce<Record<string, number>>((acc, building) => {
      acc[building.normalizedType] = (acc[building.normalizedType] ?? 0) + 1
      return acc
    }, {})
    completeWorkflowStep(jobId, "classify", {
      office: typeDistribution.office ?? 0,
      hospital: typeDistribution.hospital ?? 0,
      commercial: typeDistribution.commercial ?? 0,
    })

    startWorkflowStep(jobId, "filter")
    const filteredBuildings = classifiedBuildings.filter((building) => {
      const typeMatch =
        state.job.filters.buildingTypes.length === 0 ||
        state.job.filters.buildingTypes.includes(building.normalizedType)
      const grossArea = projectGrossAreaSqft(building)
      return typeMatch && grossArea >= state.job.filters.minAreaSqft
    })
    setPreviewKpis(jobId, { matchingBuildings: filteredBuildings.length })
    completeWorkflowStep(jobId, "filter", {
      matches: filteredBuildings.length,
      minAreaSqft: state.job.filters.minAreaSqft,
    })

    startWorkflowStep(jobId, "estimate")
    let estimatedBuildings: EnrichedBuilding[] = filteredBuildings.map((building) => ({
      ...building,
      enrichment: null,
      estimates: estimateBuildingMetrics(building, null),
      ranking: null,
    }))
    setPreviewKpis(jobId, {
      totalBuildingAreaSqft: sum(
        estimatedBuildings.map((item) => item.estimates.estimatedGrossAreaSqft)
      ),
      totalEstimatedWindowAreaSqft: sum(
        estimatedBuildings.map((item) => item.estimates.estimatedWindowAreaSqft)
      ),
    })
    completeWorkflowStep(jobId, "estimate", {
      estimated: estimatedBuildings.length,
      totalWindowSqft: Math.round(
        sum(estimatedBuildings.map((item) => item.estimates.estimatedWindowAreaSqft))
      ),
    })

    startWorkflowStep(jobId, "enrich")
    const enrichmentMap = await enrichBuildings(
      filteredBuildings,
      state.job.filters.enableEnrichment
    )
    estimatedBuildings = filteredBuildings.map((building) => {
      const enrichment = enrichmentMap.get(building.id) ?? null
      return {
        ...building,
        enrichment,
        estimates: estimateBuildingMetrics(building, enrichment),
        ranking: null,
      }
    })
    completeWorkflowStep(jobId, "enrich", {
      enriched: [...enrichmentMap.values()].filter(Boolean).length,
      external: state.job.filters.enableEnrichment ? "enabled" : "disabled",
    })

    startWorkflowStep(jobId, "rank")
    let rankedBuildings = rankBuildings(estimatedBuildings, jobId, state.job.filters)
    rankedBuildings = await applyRankingRationales(jobId, rankedBuildings)
    completeWorkflowStep(jobId, "rank", {
      ranked: rankedBuildings.length,
      topScore: rankedBuildings[0]?.ranking?.score.toFixed(2) ?? "0.00",
    })

    startWorkflowStep(jobId, "summarize")
    const latestState = getAnalysisJob(jobId)
    if (!latestState || !latestState.city) {
      throw new Error("Resolved city data was lost before summary generation.")
    }

    const kpis = buildKpis(rawBuildings.length, rankedBuildings)
    const summaryPayload = await buildExecutiveSummary(jobId, latestState, rankedBuildings, kpis)
    completeWorkflowStep(jobId, "summarize", {
      observations: summaryPayload.observations.length,
      caveats: summaryPayload.caveats.length,
    })

    const result = {
      job: {
        ...latestState.job,
        status: "completed" as const,
        completedAt: new Date().toISOString(),
        summaryText: summaryPayload.summary,
      },
      city: latestState.city,
      buildings: rankedBuildings,
      kpis,
      summaryText: summaryPayload.summary,
      executiveSummary: summaryPayload,
      traceLog: getAnalysisJob(jobId)?.traceLog ?? [],
      workflow: getAnalysisJob(jobId)?.workflow ?? [],
    }

    completeAnalysisJob(jobId, result)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected analysis failure."
    appendTrace(jobId, {
      step: "system",
      level: "error",
      message,
    })

    const activeState = getAnalysisJob(jobId)
    const runningStep = activeState?.workflow.find((item) => item.status === "running")
    if (runningStep) {
      failWorkflowStep(jobId, runningStep.id, message)
    }

    setJobStatus(jobId, "error", message)
  }
}
