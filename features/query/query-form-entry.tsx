"use client"

import dynamic from "next/dynamic"

import { Skeleton } from "@/components/ui/skeleton"

export const QueryFormEntry = dynamic(
  () => import("@/features/query/query-form").then((mod) => mod.QueryForm),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
        <section className="space-y-6 pt-4">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-28 max-w-4xl" />
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
          <Skeleton className="h-72" />
        </section>
        <section>
          <Skeleton className="h-[760px]" />
        </section>
      </div>
    ),
  }
)
