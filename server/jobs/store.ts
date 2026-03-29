import { randomUUID } from "node:crypto"

import type {
  AgentTraceEntry,
  AnalysisFilters,
  AnalysisJobState,
  Job,
  JobResult,
  ResultKPIs,
  ResolvedCity,
  WorkflowStep,
  WorkflowStepId,
} from "@/types"
import { WORKFLOW_STEPS } from "@/lib/constants"

declare global {
  var __luxwallJobStore: Map<string, AnalysisJobState> | undefined
}

const store = globalThis.__luxwallJobStore ?? new Map<string, AnalysisJobState>()
globalThis.__luxwallJobStore = store

function now(): string {
  return new Date().toISOString()
}

function cloneWorkflow(): WorkflowStep[] {
  return WORKFLOW_STEPS.map((step) => ({ ...step }))
}

export function createAnalysisJob(filters: AnalysisFilters): AnalysisJobState {
  const job: Job = {
    id: randomUUID(),
    cityName: filters.city,
    region: filters.region,
    country: filters.country,
    status: "pending",
    createdAt: now(),
    completedAt: null,
    filters,
    summaryText: null,
    errorMessage: null,
  }

  const state: AnalysisJobState = {
    job,
    city: null,
    workflow: cloneWorkflow(),
    traceLog: [],
    previewKpis: {},
    result: null,
  }

  store.set(job.id, state)
  return state
}

export function getAnalysisJob(jobId: string): AnalysisJobState | null {
  return store.get(jobId) ?? null
}

export function setJobStatus(jobId: string, status: Job["status"], errorMessage?: string | null): void {
  const state = store.get(jobId)
  if (!state) {
    return
  }

  state.job.status = status
  state.job.errorMessage = errorMessage ?? null
  if (status === "completed" || status === "error") {
    state.job.completedAt = now()
  }
}

export function setJobCity(jobId: string, city: ResolvedCity): void {
  const state = store.get(jobId)
  if (!state) {
    return
  }

  state.city = city
}

export function startWorkflowStep(jobId: string, stepId: WorkflowStepId): void {
  const state = store.get(jobId)
  if (!state) {
    return
  }

  const step = state.workflow.find((item) => item.id === stepId)
  if (!step) {
    return
  }

  step.status = "running"
  step.startedAt = now()
}

export function completeWorkflowStep(
  jobId: string,
  stepId: WorkflowStepId,
  metrics?: Record<string, number | string>
): void {
  const state = store.get(jobId)
  if (!state) {
    return
  }

  const step = state.workflow.find((item) => item.id === stepId)
  if (!step) {
    return
  }

  step.status = "completed"
  step.completedAt = now()
  step.metrics = metrics ?? null
}

export function failWorkflowStep(jobId: string, stepId: WorkflowStepId, message: string): void {
  const state = store.get(jobId)
  if (!state) {
    return
  }

  const step = state.workflow.find((item) => item.id === stepId)
  if (!step) {
    return
  }

  step.status = "error"
  step.completedAt = now()
  step.metrics = { error: message }
}

export function appendTrace(jobId: string, entry: Omit<AgentTraceEntry, "timestamp">): void {
  const state = store.get(jobId)
  if (!state) {
    return
  }

  state.traceLog.push({
    ...entry,
    timestamp: now(),
  })
}

export function setPreviewKpis(jobId: string, partial: Partial<ResultKPIs>): void {
  const state = store.get(jobId)
  if (!state) {
    return
  }

  state.previewKpis = {
    ...state.previewKpis,
    ...partial,
  }
}

export function completeAnalysisJob(jobId: string, result: JobResult): void {
  const state = store.get(jobId)
  if (!state) {
    return
  }

  state.job.status = "completed"
  state.job.completedAt = now()
  state.job.summaryText = result.summaryText
  state.result = result
  state.previewKpis = result.kpis
}
