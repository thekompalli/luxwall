import { NextResponse } from "next/server"

import { buildCsvExport, buildJsonExport } from "@/server/actions/exports"
import { getAnalysisJob } from "@/server/jobs/store"

export const runtime = "nodejs"

export async function GET(request: Request, context: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await context.params
  const state = getAnalysisJob(jobId)
  if (!state?.result) {
    return NextResponse.json(
      {
        error: "Completed job not found.",
      },
      { status: 404 }
    )
  }

  const { searchParams } = new URL(request.url)
  const format = searchParams.get("format") ?? "csv"

  if (format === "json") {
    return new NextResponse(buildJsonExport(state.result), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${jobId}.json"`,
      },
    })
  }

  return new NextResponse(buildCsvExport(state.result), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${jobId}.csv"`,
    },
  })
}
