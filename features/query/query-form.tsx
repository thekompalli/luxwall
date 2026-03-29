"use client"

import { useState } from "react"
import { Building2, Check, Compass, Landmark, ScanSearch, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { ALL_BUILDING_TYPES, DEFAULT_COUNTRY, DEFAULT_MIN_AREA_SQFT } from "@/lib/constants"
import { getBuildingTypeLabel } from "@/lib/estimators/building-type-normalizer"
import type { AnalysisFilters, NormalizedBuildingType } from "@/types"
import { cn } from "@/lib/utils"

const DEFAULT_FILTERS: AnalysisFilters = {
  city: "",
  region: "",
  country: DEFAULT_COUNTRY,
  minAreaSqft: DEFAULT_MIN_AREA_SQFT,
  buildingTypes: [],
  enableEnrichment: true,
  confidenceMode: false,
}

const SAMPLE_PROMPTS: Array<{
  title: string
  description: string
  filters: AnalysisFilters
}> = [
  {
    title: "Detroit healthcare + commercial",
    description: "Commercial and hospital buildings above 30,000 sq ft.",
    filters: {
      ...DEFAULT_FILTERS,
      city: "Detroit",
      region: "Michigan",
      minAreaSqft: 30000,
      buildingTypes: ["commercial", "hospital"],
    },
  },
  {
    title: "Chicago offices",
    description: "Estimate total window area for large office buildings.",
    filters: {
      ...DEFAULT_FILTERS,
      city: "Chicago",
      region: "Illinois",
      minAreaSqft: 50000,
      buildingTypes: ["office"],
    },
  },
  {
    title: "Boston top opportunities",
    description: "Rank buildings by facade and window opportunity.",
    filters: {
      ...DEFAULT_FILTERS,
      city: "Boston",
      region: "Massachusetts",
      minAreaSqft: 40000,
      buildingTypes: ["office", "commercial", "mixed-use", "hospital"],
      confidenceMode: true,
    },
  },
]

const CAPABILITIES = [
  {
    icon: Compass,
    title: "City boundary resolution",
    description: "Uses live geocoding to resolve the search area before analysis begins.",
  },
  {
    icon: Building2,
    title: "Large-building opportunity modeling",
    description: "Estimates gross area, facade area, glazing opportunity, and confidence bands.",
  },
  {
    icon: ScanSearch,
    title: "Explainable ranking",
    description: "Combines structured scoring with Ollama-generated rationales and executive narrative.",
  },
]

export function QueryForm() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function toggleType(type: NormalizedBuildingType) {
    setFilters((current) => ({
      ...current,
      buildingTypes: current.buildingTypes.includes(type)
        ? current.buildingTypes.filter((item) => item !== type)
        : [...current.buildingTypes, type],
    }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/analysis/jobs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(filters),
      })

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string }
        throw new Error(payload.error ?? "Unable to start analysis.")
      }

      const payload = (await response.json()) as { jobId: string }
      window.location.assign(`/jobs/${payload.jobId}`)
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to start analysis.")
      setIsSubmitting(false)
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
      <section className="space-y-6 pt-4">
        <Badge variant="outline" className="border-border/80 bg-white/85 px-3 py-1">
          Enterprise geospatial targeting for LuxWall
        </Badge>
        <div className="space-y-5">
          <h2 className="max-w-4xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Find large-building window opportunities in a city with live footprints, explainable estimates, and ranked targets.
          </h2>
          <p className="max-w-3xl text-lg leading-8 text-muted-foreground">
            This agent resolves the city, retrieves large buildings, estimates gross and facade area, applies glazing assumptions, enriches the strongest targets, and produces an executive-ready ranked output.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, description }) => (
            <Card key={title} className="border border-border/80 bg-white/86 shadow-[0_18px_60px_rgba(15,23,42,0.05)]">
              <CardHeader className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-foreground">
                  <Icon className="size-5" />
                </div>
                <CardTitle className="text-base">{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-6 text-muted-foreground">{description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border border-border/80 bg-white/84">
          <CardHeader>
            <CardTitle>Sample analyses</CardTitle>
            <CardDescription>Use one of these as a starting point or enter your own city and filters.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {SAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt.title}
                type="button"
                onClick={() => setFilters(prompt.filters)}
                className="rounded-2xl border border-border/70 bg-background/70 p-4 text-left transition hover:border-foreground/20 hover:bg-white"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-foreground">{prompt.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{prompt.description}</p>
                  </div>
                  <Sparkles className="mt-0.5 size-4 text-muted-foreground" />
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
      </section>

      <section>
        <Card className="border border-border/80 bg-white/92 shadow-[0_28px_80px_rgba(15,23,42,0.08)]">
          <CardHeader className="space-y-2">
            <CardTitle className="text-2xl">Run city analysis</CardTitle>
            <CardDescription>
              Window area is estimated using public geometry, building-type assumptions, and optional enrichment.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-6" onSubmit={handleSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-sm font-medium text-foreground">City</span>
                  <Input
                    value={filters.city}
                    onChange={(event) => setFilters((current) => ({ ...current, city: event.target.value }))}
                    placeholder="Detroit"
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-sm font-medium text-foreground">Region / State</span>
                  <Input
                    value={filters.region}
                    onChange={(event) => setFilters((current) => ({ ...current, region: event.target.value }))}
                    placeholder="Michigan"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-sm font-medium text-foreground">Country</span>
                  <Input
                    value={filters.country}
                    onChange={(event) => setFilters((current) => ({ ...current, country: event.target.value }))}
                    placeholder="United States"
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-sm font-medium text-foreground">Minimum area (sq ft)</span>
                  <Input
                    type="number"
                    min={1000}
                    step={1000}
                    value={filters.minAreaSqft}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        minAreaSqft: Number(event.target.value) || DEFAULT_MIN_AREA_SQFT,
                      }))
                    }
                  />
                </label>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">Building types</p>
                    <p className="text-sm text-muted-foreground">Leave empty to search across all normalized categories.</p>
                  </div>
                  {filters.buildingTypes.length > 0 ? (
                    <Badge variant="outline" className="border-border/80 bg-background/80">
                      {filters.buildingTypes.length} selected
                    </Badge>
                  ) : null}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ALL_BUILDING_TYPES.map((type) => {
                    const active = filters.buildingTypes.includes(type)
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => toggleType(type)}
                        className={cn(
                          "flex items-center justify-between rounded-2xl border px-3 py-2.5 text-sm transition",
                          active
                            ? "border-foreground/15 bg-foreground text-background"
                            : "border-border/80 bg-background/70 text-foreground hover:border-foreground/15"
                        )}
                      >
                        <span>{getBuildingTypeLabel(type)}</span>
                        {active ? <Check className="size-4" /> : null}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid gap-4 rounded-2xl border border-border/80 bg-secondary/55 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-foreground">Property enrichment</p>
                    <p className="text-sm text-muted-foreground">
                      Add addresses and any available provider metadata for the strongest targets.
                    </p>
                  </div>
                  <Switch
                    checked={filters.enableEnrichment}
                    onCheckedChange={(checked) =>
                      setFilters((current) => ({ ...current, enableEnrichment: Boolean(checked) }))
                    }
                  />
                </div>

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-foreground">Confidence mode</p>
                    <p className="text-sm text-muted-foreground">
                      Prioritize buildings with corroborated physical and metadata signals in the ranking.
                    </p>
                  </div>
                  <Switch
                    checked={filters.confidenceMode}
                    onCheckedChange={(checked) =>
                      setFilters((current) => ({ ...current, confidenceMode: Boolean(checked) }))
                    }
                  />
                </div>
              </div>

              {error ? (
                <div className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" size="lg" disabled={isSubmitting}>
                  <Landmark className="size-4" />
                  {isSubmitting ? "Starting analysis..." : "Run analysis"}
                </Button>
                <p className="text-sm text-muted-foreground">
                  Estimated facade and window opportunity is directional and not authoritative.
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
