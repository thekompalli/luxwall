import type { ExecutiveSummaryPayload, ReasoningObservation } from "@/types"

export interface RankingRationalePayload {
  rationales: Array<{
    buildingId: string
    explanation: string
  }>
}

export const executiveSummarySchema = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "observations", "caveats"],
  properties: {
    summary: {
      type: "string",
    },
    observations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "detail"],
        properties: {
          title: { type: "string" },
          detail: { type: "string" },
        },
      },
    },
    caveats: {
      type: "array",
      items: {
        type: "string",
      },
    },
  },
} as const

export const rankingRationaleSchema = {
  type: "object",
  additionalProperties: false,
  required: ["rationales"],
  properties: {
    rationales: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["buildingId", "explanation"],
        properties: {
          buildingId: { type: "string" },
          explanation: { type: "string" },
        },
      },
    },
  },
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function trimString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null
}

function normalizeObservation(value: unknown, index: number): ReasoningObservation | null {
  const stringObservation = trimString(value)
  if (stringObservation) {
    return {
      title: `Observation ${index + 1}`,
      detail: stringObservation,
    }
  }

  if (!isRecord(value)) {
    return null
  }

  const title = trimString(value.title)
  const detail = trimString(value.detail)
  if (!title || !detail) {
    return null
  }

  return { title, detail }
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.flatMap((item) => {
    const text = trimString(item)
    return text ? [text] : []
  })
}

export function normalizeExecutiveSummaryPayload(value: unknown): ExecutiveSummaryPayload | null {
  if (!isRecord(value)) {
    return null
  }

  const summary = trimString(value.summary)
  if (!summary) {
    return null
  }

  const observations = Array.isArray(value.observations)
    ? value.observations.flatMap((item, index) => {
        const observation = normalizeObservation(item, index)
        return observation ? [observation] : []
      })
    : []

  if (observations.length === 0) {
    return null
  }

  return {
    summary,
    observations,
    caveats: normalizeStringArray(value.caveats),
  }
}

export function normalizeRankingRationalePayload(value: unknown): RankingRationalePayload | null {
  if (!isRecord(value) || !Array.isArray(value.rationales)) {
    return null
  }

  const rationales = value.rationales.flatMap((item) => {
    if (!isRecord(item)) {
      return []
    }

    const buildingId = trimString(item.buildingId)
    const explanation = trimString(item.explanation)
    if (!buildingId || !explanation) {
      return []
    }

    return [{ buildingId, explanation }]
  })

  return rationales.length > 0 ? { rationales } : null
}
