"use client"

import { useDeferredValue, useMemo, useState } from "react"
import { Copy, Download, FileJson, FileText, Funnel, MapPinned } from "lucide-react"

import { EmptyState } from "@/components/shared/empty-state"
import { KpiCard } from "@/components/shared/kpi-card"
import { TypeBadge } from "@/components/shared/type-badge"
import { buttonVariants } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { BuildingDetailDrawer } from "@/features/building-detail/building-detail-drawer"
import { ResultsMap } from "@/features/results/results-map"
import { ResultsTable } from "@/features/results/results-table"
import { ALL_BUILDING_TYPES } from "@/lib/constants"
import { formatAreaCompact, formatConfidence, formatNumber, formatScore } from "@/lib/formatting/numbers"
import type { EnrichedBuilding, JobResult, SortConfig, SortField } from "@/types"
import { cn } from "@/lib/utils"

function sortBuildings(buildings: EnrichedBuilding[], sortConfig: SortConfig): EnrichedBuilding[] {
  const sorted = [...buildings]
  sorted.sort((left, right) => {
    const leftValue =
      sortConfig.field === "rank"
        ? left.ranking?.rank ?? 999
        : sortConfig.field === "score"
          ? left.ranking?.score ?? 0
          : sortConfig.field === "estimatedGrossAreaSqft"
            ? left.estimates.estimatedGrossAreaSqft
            : sortConfig.field === "estimatedWindowAreaSqft"
              ? left.estimates.estimatedWindowAreaSqft
              : sortConfig.field === "confidenceScore"
                ? left.estimates.confidenceScore
                : left.enrichment?.yearBuilt ?? 0

    const rightValue =
      sortConfig.field === "rank"
        ? right.ranking?.rank ?? 999
        : sortConfig.field === "score"
          ? right.ranking?.score ?? 0
          : sortConfig.field === "estimatedGrossAreaSqft"
            ? right.estimates.estimatedGrossAreaSqft
            : sortConfig.field === "estimatedWindowAreaSqft"
              ? right.estimates.estimatedWindowAreaSqft
              : sortConfig.field === "confidenceScore"
                ? right.estimates.confidenceScore
                : right.enrichment?.yearBuilt ?? 0

    return sortConfig.direction === "asc"
      ? Number(leftValue) - Number(rightValue)
      : Number(rightValue) - Number(leftValue)
  })
  return sorted
}

export function ResultsDashboard({ result }: { result: JobResult }) {
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(result.buildings[0]?.id ?? null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [selectedTypes, setSelectedTypes] = useState(result.job.filters.buildingTypes)
  const [search, setSearch] = useState("")
  const [minConfidence, setMinConfidence] = useState(0)
  const [sortConfig, setSortConfig] = useState<SortConfig>({ field: "score", direction: "desc" })
  const [copied, setCopied] = useState(false)
  const deferredSearch = useDeferredValue(search)

  const visibleBuildings = useMemo(() => {
    const filtered = result.buildings.filter((building) => {
      const typeMatch = selectedTypes.length === 0 || selectedTypes.includes(building.normalizedType)
      const searchMatch =
        !deferredSearch ||
        [building.name, building.enrichment?.ownerName, building.enrichment?.address]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(deferredSearch.toLowerCase())

      return typeMatch && searchMatch && building.estimates.confidenceScore >= minConfidence
    })

    return sortBuildings(filtered, sortConfig)
  }, [deferredSearch, minConfidence, result.buildings, selectedTypes, sortConfig])

  const selectedBuilding =
    visibleBuildings.find((building) => building.id === selectedBuildingId) ?? visibleBuildings[0] ?? null

  function toggleType(type: (typeof ALL_BUILDING_TYPES)[number]) {
    setSelectedTypes((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type]
    )
  }

  function handleSort(field: SortField) {
    setSortConfig((current) =>
      current.field === field
        ? { field, direction: current.direction === "desc" ? "asc" : "desc" }
        : { field, direction: field === "rank" ? "asc" : "desc" }
    )
  }

  function focusBuilding(buildingId: string) {
    setSelectedBuildingId(buildingId)
    setDrawerOpen(true)
  }

  async function copySummary() {
    await navigator.clipboard.writeText(result.executiveSummary.summary)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="space-y-3">
          <Badge variant="outline" className="border-border/80 bg-white/80 px-3 py-1">
            {result.city.displayName}
          </Badge>
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Ranked building opportunity dashboard
            </h2>
            <p className="mt-2 max-w-3xl text-muted-foreground">{result.summaryText}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/analysis/jobs/${result.job.id}/export?format=csv`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Download className="size-4" />
            Export CSV
          </a>
          <a
            href={`/api/analysis/jobs/${result.job.id}/export?format=json`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <FileJson className="size-4" />
            Export JSON
          </a>
          <button
            type="button"
            onClick={() => void copySummary()}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Copy className="size-4" />
            {copied ? "Copied summary" : "Copy summary"}
          </button>
          <button
            type="button"
            disabled
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-not-allowed opacity-50")}
          >
            <FileText className="size-4" />
            PDF export soon
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Buildings retrieved"
          value={formatNumber(result.kpis.buildingsRetrieved)}
          detail="Live candidate footprints pulled from source coverage."
        />
        <KpiCard
          label="Matching buildings"
          value={formatNumber(result.kpis.matchingBuildings)}
          detail="Buildings currently meeting the selected scope."
        />
        <KpiCard
          label="Total building area"
          value={formatAreaCompact(result.kpis.totalBuildingAreaSqft)}
          detail="Estimated gross building area in the matching set."
        />
        <KpiCard
          label="Total glazing area"
          value={formatAreaCompact(result.kpis.totalEstimatedWindowAreaSqft)}
          detail="Estimated total window area across the visible buildings."
        />
        <KpiCard
          label="High-confidence targets"
          value={formatNumber(result.kpis.highConfidenceTargets)}
          detail="Records with strong physical and metadata confidence."
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_420px]">
        <Card className="border border-border/80 bg-white/92 shadow-[0_22px_80px_rgba(15,23,42,0.07)]">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Opportunity map</CardTitle>
              <CardDescription>
                Building footprints are colored by type, numbered markers pin the top visible targets, and row
                selection zooms to the chosen footprint.
              </CardDescription>
            </div>
            <Badge variant="outline" className="border-border/80 bg-background/80">
              <MapPinned className="mr-1 size-3.5" />
              {visibleBuildings.length} visible
            </Badge>
          </CardHeader>
          <CardContent>
            <ResultsMap
              buildings={visibleBuildings}
              selectedBuildingId={selectedBuilding?.id ?? null}
              onSelectBuilding={focusBuilding}
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border border-border/80 bg-white/92">
            <CardHeader>
              <CardTitle>Executive summary</CardTitle>
              <CardDescription>Generated from structured building results and provider coverage.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm leading-7 text-foreground">{result.executiveSummary.summary}</p>
              <div className="space-y-3">
                {result.executiveSummary.observations.map((observation) => (
                  <div key={observation.title} className="rounded-2xl border border-border/70 bg-background/75 p-4">
                    <p className="font-medium text-foreground">{observation.title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{observation.detail}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-dashed border-border/80 bg-background/65 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Caveats</p>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
                  {result.executiveSummary.caveats.map((caveat) => (
                    <li key={caveat}>• {caveat}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 bg-white/92">
            <CardHeader>
              <CardTitle>Current view filters</CardTitle>
              <CardDescription>Filter the ranked result set without rerunning the analysis.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <label className="space-y-2">
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Funnel className="size-4 text-muted-foreground" />
                  Search by building, owner, or address
                </span>
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search current result set"
                />
              </label>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground">Minimum confidence</span>
                  <span className="text-muted-foreground">{formatConfidence(minConfidence)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={minConfidence}
                  onChange={(event) => setMinConfidence(Number(event.target.value))}
                  className="w-full accent-foreground"
                />
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">Visible building types</p>
                <div className="flex flex-wrap gap-2">
                  {ALL_BUILDING_TYPES.map((type) => {
                    const active = selectedTypes.length === 0 || selectedTypes.includes(type)
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => toggleType(type)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-sm transition",
                          active
                            ? "border-foreground bg-foreground text-background"
                            : "border-border/80 bg-background/75 text-foreground hover:border-foreground/20"
                        )}
                      >
                        {type}
                      </button>
                    )
                  })}
                </div>
              </div>

              {selectedBuilding ? (
                <div className="rounded-2xl border border-border/70 bg-background/75 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{selectedBuilding.name ?? selectedBuilding.id}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {selectedBuilding.enrichment?.address ?? result.city.name}
                      </p>
                    </div>
                    <TypeBadge type={selectedBuilding.normalizedType} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-sm text-muted-foreground">
                    <Badge variant="outline" className="border-border/80 bg-background/80">
                      Rank #{selectedBuilding.ranking?.rank ?? "N/A"}
                    </Badge>
                    <Badge variant="outline" className="border-border/80 bg-background/80">
                      Score {formatScore(selectedBuilding.ranking?.score ?? 0)}
                    </Badge>
                    <Badge variant="outline" className="border-border/80 bg-background/80">
                      Confidence {formatConfidence(selectedBuilding.estimates.confidenceScore)}
                    </Badge>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="border border-border/80 bg-white/92 shadow-[0_20px_70px_rgba(15,23,42,0.06)]">
        <CardHeader>
          <CardTitle>Ranked building table</CardTitle>
          <CardDescription>
            Sortable, filterable list of all buildings currently visible in the dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {visibleBuildings.length > 0 ? (
            <ResultsTable
              buildings={visibleBuildings}
              onSortChange={handleSort}
              selectedBuildingId={selectedBuilding?.id ?? null}
              onSelectBuilding={focusBuilding}
            />
          ) : (
            <EmptyState
              title="No buildings match the current filters"
              description="Relax the confidence threshold or re-enable more building types to bring candidates back into view."
            />
          )}
        </CardContent>
      </Card>

      <BuildingDetailDrawer
        building={selectedBuilding}
        open={drawerOpen && Boolean(selectedBuilding)}
        onOpenChange={(open) => {
          setDrawerOpen(open)
        }}
      />
    </div>
  )
}
