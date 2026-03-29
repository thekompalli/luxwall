import Link from "next/link"

import { Badge } from "@/components/ui/badge"

export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(20,28,44,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(20,28,44,0.04)_1px,transparent_1px)] bg-[size:56px_56px] opacity-20" />
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/88 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-border bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
                <span className="font-mono text-sm font-medium tracking-[0.18em] text-foreground">LW</span>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                  LuxWall
                </p>
                <h1 className="text-sm font-semibold text-foreground sm:text-base">
                  Building Intelligence Agent
                </h1>
              </div>
            </Link>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <Badge variant="outline" className="border-border/80 bg-background/70">
              US-first live geospatial workflow
            </Badge>
            <Badge variant="outline" className="border-border/80 bg-background/70">
              Estimated, not authoritative
            </Badge>
          </div>
        </div>
      </header>
      <main className="relative mx-auto max-w-[1440px] px-6 py-8 sm:py-10">{children}</main>
    </div>
  )
}
