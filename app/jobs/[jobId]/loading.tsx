import { AppFrame } from "@/components/layout/app-frame"
import { Skeleton } from "@/components/ui/skeleton"

export default function JobLoading() {
  return (
    <AppFrame>
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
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
