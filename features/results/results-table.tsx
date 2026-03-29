"use client"

import { ArrowUpDown } from "lucide-react"

import { TypeBadge } from "@/components/shared/type-badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatArea, formatConfidence, formatNumber, formatScore } from "@/lib/formatting/numbers"
import type { EnrichedBuilding, SortField } from "@/types"
import { cn } from "@/lib/utils"

const HEADERS: Array<{ label: string; field?: SortField }> = [
  { label: "Rank", field: "rank" },
  { label: "Building" },
  { label: "Type" },
  { label: "Gross area", field: "estimatedGrossAreaSqft" },
  { label: "Total window area", field: "estimatedWindowAreaSqft" },
  { label: "Owner" },
  { label: "Year built", field: "yearBuilt" },
  { label: "Confidence", field: "confidenceScore" },
  { label: "Score", field: "score" },
]

export function ResultsTable({
  buildings,
  onSortChange,
  selectedBuildingId,
  onSelectBuilding,
}: {
  buildings: EnrichedBuilding[]
  onSortChange: (field: SortField) => void
  selectedBuildingId: string | null
  onSelectBuilding: (buildingId: string) => void
}) {
  return (
    <ScrollArea className="h-[560px]">
      <Table>
        <TableHeader className="sticky top-0 z-10 bg-white/96 backdrop-blur-sm">
          <TableRow>
            {HEADERS.map((header) => (
              <TableHead key={header.label} className="px-3 py-3">
                {header.field ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="-ml-2 h-auto px-2 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground"
                    onClick={() => onSortChange(header.field!)}
                  >
                    {header.label}
                    <ArrowUpDown className="size-3.5" />
                  </Button>
                ) : (
                  <span className="px-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    {header.label}
                  </span>
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {buildings.map((building) => (
            <TableRow
              key={building.id}
              data-state={selectedBuildingId === building.id ? "selected" : undefined}
              className={cn(
                "cursor-pointer border-b border-border/70",
                selectedBuildingId === building.id ? "bg-secondary/60" : "bg-transparent"
              )}
              onClick={() => onSelectBuilding(building.id)}
            >
              <TableCell className="px-3 py-3 font-medium">{building.ranking?.rank ?? "—"}</TableCell>
              <TableCell className="px-3 py-3">
                <div className="space-y-1">
                  <p className="font-medium text-foreground">{building.name ?? `Building ${building.id.slice(-6)}`}</p>
                  <p className="text-xs text-muted-foreground">{building.enrichment?.address ?? building.cityName}</p>
                </div>
              </TableCell>
              <TableCell className="px-3 py-3">
                <TypeBadge type={building.normalizedType} />
              </TableCell>
              <TableCell className="px-3 py-3">{formatArea(building.estimates.estimatedGrossAreaSqft)}</TableCell>
              <TableCell className="px-3 py-3">{formatArea(building.estimates.estimatedWindowAreaSqft)}</TableCell>
              <TableCell className="px-3 py-3">{building.enrichment?.ownerName ?? "Not available"}</TableCell>
              <TableCell className="px-3 py-3">
                {building.enrichment?.yearBuilt ? formatNumber(building.enrichment.yearBuilt) : "—"}
              </TableCell>
              <TableCell className="px-3 py-3">{formatConfidence(building.estimates.confidenceScore)}</TableCell>
              <TableCell className="px-3 py-3 font-medium">{formatScore(building.ranking?.score ?? 0)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ScrollArea>
  )
}
