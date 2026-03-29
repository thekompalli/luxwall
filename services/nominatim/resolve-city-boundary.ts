import type { GeoJSONSurface, ResolvedCity } from "@/types"
import { DEFAULT_COUNTRY, DEFAULT_COUNTRY_CODE } from "@/lib/constants"
import { appEnv, appUserAgent } from "@/lib/env"
import { fetchJson } from "@/lib/http"

interface NominatimSearchResult {
  osm_type: string
  osm_id: number
  lat: string
  lon: string
  display_name: string
  boundingbox: [string, string, string, string]
  geojson?: GeoJSONSurface
  address?: {
    city?: string
    town?: string
    municipality?: string
    village?: string
    state?: string
    country?: string
    country_code?: string
  }
}

export async function resolveCityBoundary(input: {
  city: string
  region?: string
  country?: string
}): Promise<ResolvedCity> {
  const params = new URLSearchParams({
    format: "jsonv2",
    polygon_geojson: "1",
    addressdetails: "1",
    limit: "1",
    city: input.city,
    state: input.region ?? "",
    country: input.country || DEFAULT_COUNTRY,
  })

  const results = await fetchJson<NominatimSearchResult[]>(
    `${appEnv.nominatimBaseUrl}/search?${params.toString()}`,
    {
      headers: {
        "User-Agent": appUserAgent,
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
      timeoutMs: 25000,
    }
  )

  const match = results[0]
  if (!match) {
    throw new Error(`Could not resolve ${input.city}.`)
  }

  return {
    name:
      match.address?.city ??
      match.address?.town ??
      match.address?.municipality ??
      match.address?.village ??
      input.city,
    region: match.address?.state ?? input.region ?? "",
    country: match.address?.country ?? input.country ?? DEFAULT_COUNTRY,
    countryCode: match.address?.country_code ?? DEFAULT_COUNTRY_CODE,
    displayName: match.display_name,
    bbox: {
      south: Number(match.boundingbox[0]),
      north: Number(match.boundingbox[1]),
      west: Number(match.boundingbox[2]),
      east: Number(match.boundingbox[3]),
    },
    center: {
      lat: Number(match.lat),
      lng: Number(match.lon),
    },
    polygon: match.geojson ?? null,
    source: "nominatim",
    sourceId: `${match.osm_type}:${match.osm_id}`,
  }
}
