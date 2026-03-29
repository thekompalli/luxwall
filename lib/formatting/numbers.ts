const numberFormatter = new Intl.NumberFormat("en-US")
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
})
const percentFormatter = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 0,
})
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
})

export function formatNumber(value: number): string {
  return numberFormatter.format(Math.round(value))
}

export function formatArea(sqft: number): string {
  return `${formatNumber(sqft)} sq ft`
}

export function formatAreaCompact(sqft: number): string {
  return `${compactFormatter.format(Math.round(sqft))} sq ft`
}

export function formatConfidence(score: number): string {
  return percentFormatter.format(score)
}

export function formatScore(score: number): string {
  return score.toFixed(2)
}

export function formatHeight(meters: number): string {
  const feet = meters * 3.28084
  return `${meters.toFixed(1)} m (${Math.round(feet)} ft)`
}

export function formatDateTime(value: string | null): string {
  if (!value) {
    return "Not available"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return dateTimeFormatter.format(date)
}

export function formatAddress(value: string | null): string {
  return value ?? "Not available"
}
