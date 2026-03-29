import type { Building, ResolvedCity } from "@/types"
import { appEnv, isOvertureConfigured } from "@/lib/env"
import { fetchJson } from "@/lib/http"

export async function fetchOvertureBuildingsForBoundary(city: ResolvedCity): Promise<Building[]> {
  if (!isOvertureConfigured()) {
    return []
  }

  const payload = await fetchJson<{ buildings?: Building[] } | Building[]>(appEnv.overtureBuildingsApiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      city,
    }),
    cache: "no-store",
    timeoutMs: 30000,
  })

  if (Array.isArray(payload)) {
    return payload
  }

  return payload.buildings ?? []
}
