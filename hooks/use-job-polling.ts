"use client"

import { useEffect, useState } from "react"

import type { AnalysisJobState } from "@/types"

export function useJobPolling(jobId: string) {
  const [state, setState] = useState<AnalysisJobState | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null

    async function load() {
      try {
        const response = await fetch(`/api/analysis/jobs/${jobId}`, {
          cache: "no-store",
        })
        if (!response.ok) {
          throw new Error("Unable to retrieve analysis job.")
        }

        const payload = (await response.json()) as AnalysisJobState
        if (cancelled) {
          return
        }

        setState(payload)
        setError(null)
        setIsLoading(false)

        if (payload.job.status === "running" || payload.job.status === "pending") {
          timer = setTimeout(load, 1500)
        }
      } catch (caughtError) {
        if (cancelled) {
          return
        }

        setIsLoading(false)
        setError(caughtError instanceof Error ? caughtError.message : "Unexpected polling failure.")
      }
    }

    void load()

    return () => {
      cancelled = true
      if (timer) {
        clearTimeout(timer)
      }
    }
  }, [jobId])

  return {
    state,
    isLoading,
    error,
  }
}
