"use client"

import { AlertTriangle, LoaderCircle, LocateFixed, ScanLine, Sparkles } from "lucide-react"

import { KpiCard } from "@/components/shared/kpi-card"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import { formatAreaCompact, formatDateTime, formatNumber } from "@/lib/formatting/numbers"
import type { AnalysisJobState } from "@/types"
import { cn } from "@/lib/utils"

export function AnalysisProgress({
  state,
  error,
}: {
  state: AnalysisJobState
  error?: string | null
}) {
  const completed = state.workflow.filter((step) => step.status === "completed").length
  const progress = Math.round((completed / state.workflow.length) * 100)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-3">
          <Badge variant="outline" className="border-border/80 bg-white/80 px-3 py-1">
            Analysis job {state.job.id.slice(0, 8)}
          </Badge>
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground">
              Building intelligence run for {state.job.cityName}
            </h2>
            <p className="mt-2 text-muted-foreground">
              The agent is resolving live city data, building footprints, enrichment, and ranking output.
            </p>
          </div>
        </div>
        <Card className="w-full max-w-sm border border-border/80 bg-white/90">
          <CardContent className="space-y-3 pt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-medium text-foreground">{progress}%</span>
            </div>
            <Progress value={progress} />
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LocateFixed className="size-4" />
              Started {formatDateTime(state.job.createdAt)}
            </div>
          </CardContent>
        </Card>
      </div>

      {(error || state.job.errorMessage) ? (
        <Card className="border border-destructive/30 bg-destructive/5">
          <CardContent className="flex items-start gap-3 pt-4 text-destructive">
            <AlertTriangle className="mt-0.5 size-5" />
            <div>
              <p className="font-medium">Analysis failed</p>
              <p className="text-sm">{error ?? state.job.errorMessage}</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Buildings retrieved"
          value={formatNumber(state.previewKpis.buildingsRetrieved ?? 0)}
          detail="Live candidate footprints collected so far."
        />
        <KpiCard
          label="Matching buildings"
          value={formatNumber(state.previewKpis.matchingBuildings ?? 0)}
          detail="Candidates still meeting current filters."
        />
        <KpiCard
          label="Total building area"
          value={formatAreaCompact(state.previewKpis.totalBuildingAreaSqft ?? 0)}
          detail="Estimated gross area currently in scope."
        />
        <KpiCard
          label="Window opportunity"
          value={formatAreaCompact(state.previewKpis.totalEstimatedWindowAreaSqft ?? 0)}
          detail="Estimated glazing opportunity accumulated so far."
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_0.95fr]">
        <Card className="border border-border/80 bg-white/92">
          <CardHeader>
            <CardTitle>Workflow trace</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {state.workflow.map((step, index) => {
              const active = step.status === "running"
              const done = step.status === "completed"
              return (
                <div key={step.id} className="flex gap-4">
                  <div className="flex w-6 flex-col items-center">
                    <div
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold",
                        done
                          ? "border-foreground bg-foreground text-background"
                          : active
                            ? "border-foreground/20 bg-secondary text-foreground"
                            : "border-border bg-background text-muted-foreground"
                      )}
                    >
                      {done ? "✓" : index + 1}
                    </div>
                    {index < state.workflow.length - 1 ? (
                      <div className="mt-2 h-full w-px bg-border" />
                    ) : null}
                  </div>
                  <div className="flex-1 pb-6">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-foreground">{step.label}</p>
                      <Badge variant="outline" className="border-border/80 bg-background/80">
                        {step.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{step.description}</p>
                    {step.metrics ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {Object.entries(step.metrics).map(([key, value]) => (
                          <Badge key={key} variant="outline" className="border-border/80 bg-secondary/60">
                            {key}: {value}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                    {active ? (
                      <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                        <LoaderCircle className="size-4 animate-spin" />
                        Running
                      </div>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>

        <Card className="border border-border/80 bg-white/92">
          <CardHeader>
            <CardTitle>Agent trace</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[560px] pr-2">
              <div className="space-y-3">
                {state.traceLog.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border/80 p-4 text-sm text-muted-foreground">
                    Waiting for trace events.
                  </div>
                ) : null}
                {state.traceLog.map((entry, index) => (
                  <div key={`${entry.timestamp}-${index}`} className="rounded-2xl border border-border/70 bg-background/75 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {entry.level === "warning" ? (
                          <AlertTriangle className="size-4 text-amber-600" />
                        ) : entry.step === "summarize" ? (
                          <Sparkles className="size-4 text-foreground" />
                        ) : (
                          <ScanLine className="size-4 text-muted-foreground" />
                        )}
                        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                          {entry.step}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">{formatDateTime(entry.timestamp)}</span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-foreground">{entry.message}</p>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
