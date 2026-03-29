import { Badge } from "@/components/ui/badge"
import { getBuildingTypeColor, getBuildingTypeLabel } from "@/lib/estimators/building-type-normalizer"
import type { NormalizedBuildingType } from "@/types"

export function TypeBadge({ type }: { type: NormalizedBuildingType }) {
  const color = getBuildingTypeColor(type)

  return (
    <Badge
      variant="outline"
      className="border-transparent"
      style={{
        color,
        backgroundColor: `${color}12`,
        borderColor: `${color}30`,
      }}
    >
      {getBuildingTypeLabel(type)}
    </Badge>
  )
}
