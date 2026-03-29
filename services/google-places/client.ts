import type { Building, ProviderEnrichment } from "@/types"
import { appEnv, isGooglePlacesConfigured } from "@/lib/env"
import { fetchJson } from "@/lib/http"

interface GooglePlacesResponse {
  places?: Array<{
    id?: string
    displayName?: { text?: string }
    formattedAddress?: string
    primaryType?: string
  }>
}

export async function enrichWithGooglePlaces(building: Building): Promise<ProviderEnrichment | null> {
  if (!isGooglePlacesConfigured() || !building.name) {
    return null
  }

  const payload = await fetchJson<GooglePlacesResponse>(
    `${appEnv.googlePlacesBaseUrl}/v1/places:searchText`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": appEnv.googlePlacesApiKey,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.primaryType",
      },
      body: JSON.stringify({
        textQuery: `${building.name}, ${building.cityName}`,
        maxResultCount: 1,
        locationBias: {
          circle: {
            center: {
              latitude: building.centroid.lat,
              longitude: building.centroid.lng,
            },
            radius: 500,
          },
        },
      }),
      cache: "no-store",
      timeoutMs: 20000,
    }
  )

  const place = payload.places?.[0]
  if (!place) {
    return null
  }

  return {
    source: "google-places",
    ownerName: null,
    yearBuilt: null,
    propertyType: place.primaryType ?? null,
    address: place.formattedAddress ?? null,
    confidence: 0.72,
    sourceJson: { place },
  }
}
