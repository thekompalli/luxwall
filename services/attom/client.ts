import type { Building, ProviderEnrichment } from "@/types"
import { appEnv, isAttomConfigured } from "@/lib/env"
import { fetchJson } from "@/lib/http"

function readPath(payload: unknown, path: string[]): unknown {
  let current: unknown = payload
  for (const key of path) {
    if (!current || typeof current !== "object" || !(key in current)) {
      return null
    }
    current = (current as Record<string, unknown>)[key]
  }
  return current
}

function firstString(payload: unknown, paths: string[][]): string | null {
  for (const path of paths) {
    const value = readPath(payload, path)
    if (typeof value === "string" && value.trim()) {
      return value.trim()
    }
  }
  return null
}

function firstNumber(payload: unknown, paths: string[][]): number | null {
  for (const path of paths) {
    const value = readPath(payload, path)
    if (typeof value === "number" && Number.isFinite(value)) {
      return value
    }
    if (typeof value === "string") {
      const parsed = Number.parseInt(value, 10)
      if (Number.isFinite(parsed)) {
        return parsed
      }
    }
  }
  return null
}

export async function enrichWithAttom(building: Building): Promise<ProviderEnrichment | null> {
  if (!isAttomConfigured()) {
    return null
  }

  const url = new URL(appEnv.attomPropertyApiUrl)
  url.searchParams.set("lat", String(building.centroid.lat))
  url.searchParams.set("lon", String(building.centroid.lng))

  const payload = await fetchJson<unknown>(url, {
    headers: {
      apikey: appEnv.attomApiKey,
      Accept: "application/json",
    },
    cache: "no-store",
    timeoutMs: 20000,
  })

  return {
    source: "attom",
    ownerName: firstString(payload, [
      ["property", "owner", "name"],
      ["owner", "name"],
      ["owner1", "fullName"],
    ]),
    yearBuilt: firstNumber(payload, [
      ["property", "summary", "yearBuilt"],
      ["summary", "yearBuilt"],
      ["yearBuilt"],
    ]),
    propertyType: firstString(payload, [
      ["property", "summary", "propType"],
      ["summary", "propertyType"],
      ["propertyType"],
    ]),
    address: firstString(payload, [
      ["property", "address", "oneLine"],
      ["address", "oneLine"],
      ["address"],
    ]),
    confidence: 0.82,
    sourceJson: { payload },
  }
}
