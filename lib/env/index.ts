const fallbackHost = "http://127.0.0.1:11434"

export const appEnv = {
  appBaseUrl: process.env.APP_BASE_URL ?? "http://localhost:3000",
  nextPublicMapboxToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "",
  nominatimBaseUrl: process.env.NOMINATIM_BASE_URL ?? "https://nominatim.openstreetmap.org",
  overpassApiUrl: process.env.OVERPASS_API_URL ?? "https://overpass-api.de/api/interpreter",
  overtureBuildingsApiUrl: process.env.OVERTURE_BUILDINGS_API_URL ?? "",
  attomApiKey: process.env.ATTOM_API_KEY ?? "",
  attomPropertyApiUrl: process.env.ATTOM_PROPERTY_API_URL ?? "",
  googlePlacesApiKey: process.env.GOOGLE_PLACES_API_KEY ?? "",
  googlePlacesBaseUrl: process.env.GOOGLE_PLACES_BASE_URL ?? "https://places.googleapis.com",
  ollamaHost: process.env.OLLAMA_HOST ?? fallbackHost,
  ollamaModel: process.env.OLLAMA_MODEL ?? "minimax-m2.7:cloud",
  contactEmail: process.env.LUXWALL_CONTACT_EMAIL ?? "demo@luxwall.local",
}

export const appUserAgent = `LuxWall Building Intelligence Agent/1.0 (${appEnv.contactEmail})`

export function isMapboxConfigured(): boolean {
  return Boolean(appEnv.nextPublicMapboxToken)
}

export function isAttomConfigured(): boolean {
  return Boolean(appEnv.attomApiKey && appEnv.attomPropertyApiUrl)
}

export function isGooglePlacesConfigured(): boolean {
  return Boolean(appEnv.googlePlacesApiKey)
}

export function isOvertureConfigured(): boolean {
  return Boolean(appEnv.overtureBuildingsApiUrl)
}
