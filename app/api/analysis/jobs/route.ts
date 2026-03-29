import { NextResponse } from "next/server"

import type { AnalysisFilters, NormalizedBuildingType } from "@/types"
import { ALL_BUILDING_TYPES, DEFAULT_COUNTRY, DEFAULT_MIN_AREA_SQFT } from "@/lib/constants"
import { runAnalysisJob } from "@/server/jobs/orchestrator"
import { createAnalysisJob } from "@/server/jobs/store"

export const runtime = "nodejs"

function normalizeBuildingTypes(value: unknown): NormalizedBuildingType[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter((item): item is NormalizedBuildingType =>
    ALL_BUILDING_TYPES.includes(item as NormalizedBuildingType)
  )
}

function normalizeFilters(body: Record<string, unknown>): AnalysisFilters {
  const minArea = Number(body.minAreaSqft)

  return {
    city: String(body.city ?? "").trim(),
    region: String(body.region ?? "").trim(),
    country: String(body.country ?? DEFAULT_COUNTRY).trim(),
    minAreaSqft: Number.isFinite(minArea) && minArea > 0 ? minArea : DEFAULT_MIN_AREA_SQFT,
    buildingTypes: normalizeBuildingTypes(body.buildingTypes),
    enableEnrichment: Boolean(body.enableEnrichment),
    confidenceMode: Boolean(body.confidenceMode),
  }
}

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, unknown>
  const filters = normalizeFilters(body)

  if (!filters.city) {
    return NextResponse.json(
      {
        error: "City is required.",
      },
      { status: 400 }
    )
  }

  const state = createAnalysisJob(filters)
  void runAnalysisJob(state.job.id)

  return NextResponse.json(
    {
      jobId: state.job.id,
      status: state.job.status,
    },
    { status: 202 }
  )
}
