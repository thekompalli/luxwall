"use client"

import { AppFrame } from "@/components/layout/app-frame"
import { Skeleton } from "@/components/ui/skeleton"
import { AnalysisProgress } from "@/features/agent-trace/analysis-progress"
import { ResultsDashboard } from "@/features/results/results-dashboard"
import { useJobPolling } from "@/hooks/use-job-polling"

export function JobScreen({ jobId }: { jobId: string }) {
  const { state, isLoading, error } = useJobPolling(jobId)

  if (isLoading && !state) {
    return (
      <AppFrame>
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <div className="grid gap-4 md:grid-cols-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
          <div className="grid gap-6 lg:grid-cols-[1fr_0.95fr]">
            <Skeleton className="h-[520px]" />
            <Skeleton className="h-[520px]" />
          </div>
        </div>
      </AppFrame>
    )
  }

  if (!state) {
    return (
      <AppFrame>
        <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-6 text-destructive">
          {error ?? "Analysis state is unavailable."}
        </div>
      </AppFrame>
    )
  }

  return (
    <AppFrame>
      {state.job.status === "completed" && state.result ? (
        <ResultsDashboard result={state.result} />
      ) : (
        <AnalysisProgress state={state} error={error} />
      )}
    </AppFrame>
  )
}
