import type { NormalizedBuildingType } from "@/types"
import { TYPE_COLORS, TYPE_LABELS } from "@/lib/constants"

interface TypeRule {
  type: NormalizedBuildingType
  patterns: string[]
}

const TYPE_RULES: TypeRule[] = [
  {
    type: "hospital",
    patterns: ["hospital", "medical", "clinic", "health", "healthcare"],
  },
  {
    type: "office",
    patterns: ["office", "government", "civic", "corporate", "business", "professional"],
  },
  {
    type: "commercial",
    patterns: ["commercial", "retail", "shopping", "hotel", "hospitality", "store", "mall", "casino", "market"],
  },
  {
    type: "residential-large",
    patterns: ["apartment", "apartments", "residential", "multifamily", "multi-family", "condo", "condominium"],
  },
  {
    type: "mixed-use",
    patterns: ["mixed", "mixed-use", "mixed use"],
  },
  {
    type: "industrial",
    patterns: ["industrial", "warehouse", "factory", "manufacturing", "logistics"],
  },
  {
    type: "educational",
    patterns: ["school", "university", "college", "education", "educational", "academic"],
  },
]

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .trim()
}

export function normalizeBuildingType({
  rawSubtype,
  rawClass,
  sourceValues = [],
}: {
  rawSubtype?: string | null
  rawClass?: string | null
  sourceValues?: Array<string | null | undefined>
}): { type: NormalizedBuildingType; confidence: number; matchedSignal: string | null } {
  const candidates = [rawSubtype, rawClass, ...sourceValues]
    .filter((value): value is string => Boolean(value))
    .map(normalizeToken)

  for (const candidate of candidates) {
    for (const rule of TYPE_RULES) {
      for (const pattern of rule.patterns) {
        if (candidate === pattern) {
          return {
            type: rule.type,
            confidence: 0.88,
            matchedSignal: candidate,
          }
        }

        if (candidate.includes(pattern) || pattern.includes(candidate)) {
          return {
            type: rule.type,
            confidence: 0.68,
            matchedSignal: candidate,
          }
        }
      }
    }
  }

  return {
    type: "unknown",
    confidence: 0.32,
    matchedSignal: null,
  }
}

export function getBuildingTypeLabel(type: NormalizedBuildingType): string {
  return TYPE_LABELS[type]
}

export function getBuildingTypeColor(type: NormalizedBuildingType): string {
  return TYPE_COLORS[type]
}
