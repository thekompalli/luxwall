"use client"

import { Building2, Compass, Layers2, Ruler, ShieldCheck, Sparkles } from "lucide-react"

import { TypeBadge } from "@/components/shared/type-badge"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  formatAddress,
  formatArea,
  formatConfidence,
  formatHeight,
  formatNumber,
  formatScore,
} from "@/lib/formatting/numbers"
import type { EnrichedBuilding } from "@/types"

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 py-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium text-foreground">{value}</span>
    </div>
  )
}

export function BuildingDetailDrawer({
  building,
  open,
  onOpenChange,
}: {
  building: EnrichedBuilding | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full border-l border-border/80 bg-background/98 sm:max-w-xl">
        {building ? (
          <>
            <SheetHeader className="space-y-4 border-b border-border/70 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <SheetTitle className="text-xl">
                    {building.name ?? `Building ${building.id.slice(-6)}`}
                  </SheetTitle>
                  <SheetDescription className="mt-2 leading-6">
                    Detailed estimate, provenance, and opportunity rationale for the selected building.
                  </SheetDescription>
                </div>
                <TypeBadge type={building.normalizedType} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="border-border/80 bg-background/80">
                  Rank #{building.ranking?.rank ?? "N/A"}
                </Badge>
                <Badge variant="outline" className="border-border/80 bg-background/80">
                  Score {formatScore(building.ranking?.score ?? 0)}
                </Badge>
                <Badge variant="outline" className="border-border/80 bg-background/80">
                  Confidence {formatConfidence(building.estimates.confidenceScore)}
                </Badge>
              </div>
            </SheetHeader>

            <ScrollArea className="h-[calc(100vh-120px)] px-4 pb-10">
              <section className="space-y-6 py-6">
                <div className="rounded-3xl border border-border/70 bg-white/75 p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary">
                      <Sparkles className="size-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">Ranking rationale</p>
                      <p className="text-sm leading-6 text-muted-foreground">
                        {building.ranking?.explanationText ?? "No ranking rationale available."}
                      </p>
                    </div>
                  </div>
                </div>

                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <Building2 className="size-4 text-muted-foreground" />
                    <h3 className="font-medium text-foreground">Core metrics</h3>
                  </div>
                  <div className="rounded-3xl border border-border/70 bg-white/75 px-5">
                    <MetricRow label="Footprint area" value={formatArea(building.footprintAreaSqft)} />
                    <MetricRow label="Estimated gross area" value={formatArea(building.estimates.estimatedGrossAreaSqft)} />
                    <MetricRow label="Estimated facade area" value={formatArea(building.estimates.estimatedFacadeAreaSqft)} />
                    <MetricRow label="Estimated total window area" value={formatArea(building.estimates.estimatedWindowAreaSqft)} />
                    <MetricRow label="Low estimate" value={formatArea(building.estimates.lowWindowAreaSqft)} />
                    <MetricRow label="High estimate" value={formatArea(building.estimates.highWindowAreaSqft)} />
                  </div>
                </section>

                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <Ruler className="size-4 text-muted-foreground" />
                    <h3 className="font-medium text-foreground">Physical record</h3>
                  </div>
                  <div className="rounded-3xl border border-border/70 bg-white/75 px-5">
                    <MetricRow label="Height" value={building.heightM ? formatHeight(building.heightM) : "Not available"} />
                    <MetricRow label="Floors" value={building.numFloors ? formatNumber(building.numFloors) : "Not available"} />
                    <MetricRow label="Glazing ratio" value={building.estimates.glazingRatio.toFixed(2)} />
                    <MetricRow label="Source quality" value={building.sourceQuality} />
                  </div>
                </section>

                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <Compass className="size-4 text-muted-foreground" />
                    <h3 className="font-medium text-foreground">Metadata enrichment</h3>
                  </div>
                  <div className="rounded-3xl border border-border/70 bg-white/75 px-5">
                    <MetricRow label="Owner" value={building.enrichment?.ownerName ?? "Not available"} />
                    <MetricRow label="Year built" value={building.enrichment?.yearBuilt ? formatNumber(building.enrichment.yearBuilt) : "Not available"} />
                    <MetricRow label="Property type" value={building.enrichment?.propertyType ?? "Not available"} />
                    <MetricRow label="Address" value={formatAddress(building.enrichment?.address ?? null)} />
                  </div>
                </section>

                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <ShieldCheck className="size-4 text-muted-foreground" />
                    <h3 className="font-medium text-foreground">Assumptions and confidence</h3>
                  </div>
                  <div className="rounded-3xl border border-border/70 bg-white/75 p-5">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="border-border/80 bg-background/80">
                        Height source: {building.estimates.assumptions.heightSource}
                      </Badge>
                      <Badge variant="outline" className="border-border/80 bg-background/80">
                        Floors source: {building.estimates.assumptions.floorsSource}
                      </Badge>
                      <Badge variant="outline" className="border-border/80 bg-background/80">
                        Confidence: {formatConfidence(building.estimates.confidenceScore)}
                      </Badge>
                    </div>
                    <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
                      {building.estimates.assumptions.notes.map((note) => (
                        <li key={note}>• {note}</li>
                      ))}
                    </ul>
                  </div>
                </section>

                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <Layers2 className="size-4 text-muted-foreground" />
                    <h3 className="font-medium text-foreground">Source provenance</h3>
                  </div>
                  <div className="rounded-3xl border border-border/70 bg-white/75 p-5">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="border-border/80 bg-background/80">
                        Building source: {building.source}
                      </Badge>
                      {building.enrichment?.providers.map((provider) => (
                        <Badge key={provider} variant="outline" className="border-border/80 bg-background/80">
                          {provider}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">
                      All computed areas and glazing opportunity metrics are whole-building estimates intended for directional opportunity prioritization.
                    </p>
                  </div>
                </section>
              </section>
            </ScrollArea>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
