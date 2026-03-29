import { appEnv, appUserAgent } from "@/lib/env"
import { fetchJson } from "@/lib/http"

interface ReverseResult {
  display_name?: string
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(lat),
    lon: String(lng),
    zoom: "18",
    addressdetails: "1",
  })

  const result = await fetchJson<ReverseResult>(
    `${appEnv.nominatimBaseUrl}/reverse?${params.toString()}`,
    {
      headers: {
        "User-Agent": appUserAgent,
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
      timeoutMs: 20000,
    }
  )

  return result.display_name ?? null
}
