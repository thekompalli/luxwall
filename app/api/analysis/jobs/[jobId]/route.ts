import { NextResponse } from "next/server"

import { getAnalysisJob } from "@/server/jobs/store"

export const runtime = "nodejs"

export async function GET(_request: Request, context: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await context.params
  const state = getAnalysisJob(jobId)

  if (!state) {
    return NextResponse.json(
      {
        error: "Job not found.",
      },
      { status: 404 }
    )
  }

  return NextResponse.json(state)
}
