"use client"

import { useEffect, useMemo, useRef } from "react"
import mapboxgl from "mapbox-gl"
import "mapbox-gl/dist/mapbox-gl.css"

import { EmptyState } from "@/components/shared/empty-state"
import { appEnv } from "@/lib/env"
import { formatAreaCompact, formatConfidence, formatScore } from "@/lib/formatting/numbers"
import { getBBoxFromBuildings } from "@/lib/geometry/calculations"
import { getBuildingTypeColor, getBuildingTypeLabel } from "@/lib/estimators/building-type-normalizer"
import { cn } from "@/lib/utils"
import type { EnrichedBuilding, NormalizedBuildingType } from "@/types"

type MapFeatureProperties = {
  id: string
  name: string
  type: NormalizedBuildingType
  typeLabel: string
  color: string
  score: number
  rank: number
  rankLabel: string
  windowAreaSqft: number
  grossAreaSqft: number
  confidence: number
}

type MapFeatureCollection = GeoJSON.FeatureCollection<GeoJSON.Geometry, MapFeatureProperties>

function buildPolygonFeatureCollection(buildings: EnrichedBuilding[]): MapFeatureCollection {
  return {
    type: "FeatureCollection",
    features: buildings.map((building) => ({
      type: "Feature",
      geometry: building.geometry as GeoJSON.Geometry,
      properties: {
        id: building.id,
        name: building.name ?? `Building ${building.id.slice(-6)}`,
        type: building.normalizedType,
        typeLabel: getBuildingTypeLabel(building.normalizedType),
        color: getBuildingTypeColor(building.normalizedType),
        score: building.ranking?.score ?? 0,
        rank: building.ranking?.rank ?? 999,
        rankLabel: String(building.ranking?.rank ?? ""),
        windowAreaSqft: Math.round(building.estimates.estimatedWindowAreaSqft),
        grossAreaSqft: Math.round(building.estimates.estimatedGrossAreaSqft),
        confidence: building.estimates.confidenceScore,
      },
    })),
  }
}

function buildPointFeatureCollection(buildings: EnrichedBuilding[]): MapFeatureCollection {
  return {
    type: "FeatureCollection",
    features: buildings.map((building) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [building.centroid.lng, building.centroid.lat],
      },
      properties: {
        id: building.id,
        name: building.name ?? `Building ${building.id.slice(-6)}`,
        type: building.normalizedType,
        typeLabel: getBuildingTypeLabel(building.normalizedType),
        color: getBuildingTypeColor(building.normalizedType),
        score: building.ranking?.score ?? 0,
        rank: building.ranking?.rank ?? 999,
        rankLabel: String(building.ranking?.rank ?? ""),
        windowAreaSqft: Math.round(building.estimates.estimatedWindowAreaSqft),
        grossAreaSqft: Math.round(building.estimates.estimatedGrossAreaSqft),
        confidence: building.estimates.confidenceScore,
      },
    })),
  }
}

function getTopVisibleBuildings(buildings: EnrichedBuilding[]) {
  return [...buildings]
    .sort((left, right) => (left.ranking?.rank ?? 999) - (right.ranking?.rank ?? 999))
    .slice(0, 4)
}

function buildPopupNode(properties: MapFeatureProperties) {
  const popupNode = document.createElement("div")
  popupNode.className = "max-w-[240px]"

  const eyebrow = document.createElement("p")
  eyebrow.className = "text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500"
  eyebrow.textContent = `Rank ${properties.rank} / ${properties.typeLabel}`

  const title = document.createElement("p")
  title.className = "mt-1 font-semibold text-sm text-slate-950"
  title.textContent = properties.name

  const metrics = document.createElement("p")
  metrics.className = "mt-2 text-xs leading-5 text-slate-600"
  metrics.textContent = `${formatAreaCompact(properties.windowAreaSqft)} glazing / ${formatAreaCompact(
    properties.grossAreaSqft
  )} gross`

  const confidence = document.createElement("p")
  confidence.className = "mt-1 text-xs leading-5 text-slate-600"
  confidence.textContent = `${formatConfidence(properties.confidence)} confidence / score ${formatScore(properties.score)}`

  popupNode.append(eyebrow, title, metrics, confidence)
  return popupNode
}

export function ResultsMap({
  buildings,
  selectedBuildingId,
  onSelectBuilding,
}: {
  buildings: EnrichedBuilding[]
  selectedBuildingId: string | null
  onSelectBuilding: (buildingId: string) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const popupRef = useRef<mapboxgl.Popup | null>(null)
  const fittedSignatureRef = useRef("")
  const initialFitCompleteRef = useRef(false)
  const fitVisibleBuildingsRef = useRef<() => void>(() => {})
  const polygonCollection = useMemo(() => buildPolygonFeatureCollection(buildings), [buildings])
  const pointCollection = useMemo(() => buildPointFeatureCollection(buildings), [buildings])
  const topVisibleBuildings = useMemo(() => getTopVisibleBuildings(buildings), [buildings])
  const selectedBuilding = useMemo(
    () => buildings.find((building) => building.id === selectedBuildingId) ?? null,
    [buildings, selectedBuildingId]
  )

  fitVisibleBuildingsRef.current = () => {
    const map = mapRef.current
    if (!map || buildings.length === 0) {
      return
    }

    const [west, south, east, north] = getBBoxFromBuildings(buildings.map((building) => building.geometry))
    map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      {
        padding: { top: 64, right: 64, bottom: 64, left: 64 },
        duration: 700,
      }
    )
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current || !appEnv.nextPublicMapboxToken) {
      return
    }

    mapboxgl.accessToken = appEnv.nextPublicMapboxToken
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/light-v11",
      center: [-83.0458, 42.3314],
      zoom: 11,
      attributionControl: false,
      renderWorldCopies: false,
    })

    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right")
    popupRef.current = new mapboxgl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      className: "luxwall-map-popup",
    })

    const showPopup = (feature: mapboxgl.MapboxGeoJSONFeature, lngLat: mapboxgl.LngLatLike) => {
      const properties = feature.properties as unknown as MapFeatureProperties | undefined
      if (!properties) {
        return
      }

      popupRef.current?.setDOMContent(buildPopupNode(properties)).setLngLat(lngLat).addTo(map)
    }

    const clearHoverState = () => {
      map.getCanvas().style.cursor = ""
      popupRef.current?.remove()
      if (map.getLayer("luxwall-hover")) {
        map.setFilter("luxwall-hover", ["==", ["get", "id"], ""])
      }
    }

    map.on("load", () => {
      map.addSource("luxwall-buildings", {
        type: "geojson",
        data: polygonCollection,
      })

      map.addSource("luxwall-centroids", {
        type: "geojson",
        data: pointCollection,
      })

      map.addLayer({
        id: "luxwall-fill",
        type: "fill",
        source: "luxwall-buildings",
        paint: {
          "fill-color": ["get", "color"],
          "fill-opacity": [
            "case",
            ["<=", ["get", "rank"], 5],
            0.44,
            ["<=", ["get", "rank"], 15],
            0.3,
            0.18,
          ],
        },
      })

      map.addLayer({
        id: "luxwall-outline",
        type: "line",
        source: "luxwall-buildings",
        paint: {
          "line-color": ["get", "color"],
          "line-width": [
            "case",
            ["<=", ["get", "rank"], 5],
            2.25,
            ["<=", ["get", "rank"], 15],
            1.5,
            0.9,
          ],
          "line-opacity": 0.95,
        },
      })

      map.addLayer({
        id: "luxwall-hover",
        type: "line",
        source: "luxwall-buildings",
        filter: ["==", ["get", "id"], ""],
        paint: {
          "line-color": "#0f172a",
          "line-width": 3,
          "line-opacity": 1,
        },
      })

      map.addLayer({
        id: "luxwall-selected-halo",
        type: "line",
        source: "luxwall-buildings",
        filter: ["==", ["get", "id"], ""],
        paint: {
          "line-color": "#ffffff",
          "line-width": 8,
          "line-opacity": 0.96,
        },
      })

      map.addLayer({
        id: "luxwall-selected",
        type: "line",
        source: "luxwall-buildings",
        filter: ["==", ["get", "id"], ""],
        paint: {
          "line-color": "#0f172a",
          "line-width": 4,
          "line-opacity": 1,
        },
      })

      map.addLayer({
        id: "luxwall-top-markers",
        type: "circle",
        source: "luxwall-centroids",
        filter: ["<=", ["get", "rank"], 10],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": [
            "case",
            ["<=", ["get", "rank"], 3],
            12,
            ["<=", ["get", "rank"], 5],
            10,
            8,
          ],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2.5,
          "circle-opacity": 0.97,
        },
      })

      map.addLayer({
        id: "luxwall-top-marker-labels",
        type: "symbol",
        source: "luxwall-centroids",
        filter: ["<=", ["get", "rank"], 10],
        layout: {
          "text-field": ["get", "rankLabel"],
          "text-size": 11,
          "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Bold"],
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        },
        paint: {
          "text-color": "#ffffff",
        },
      })

      map.addLayer({
        id: "luxwall-selected-marker-halo",
        type: "circle",
        source: "luxwall-centroids",
        filter: ["==", ["get", "id"], ""],
        paint: {
          "circle-color": "#ffffff",
          "circle-radius": 17,
          "circle-opacity": 0.95,
        },
      })

      map.addLayer({
        id: "luxwall-selected-marker",
        type: "circle",
        source: "luxwall-centroids",
        filter: ["==", ["get", "id"], ""],
        paint: {
          "circle-color": "#0f172a",
          "circle-radius": 11,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
          "circle-opacity": 1,
        },
      })

      for (const layerId of ["luxwall-fill", "luxwall-top-markers"] as const) {
        map.on("mouseenter", layerId, (event) => {
          map.getCanvas().style.cursor = "pointer"
          const feature = event.features?.[0]
          if (!feature) {
            return
          }

          const buildingId = feature.properties?.id
          if (typeof buildingId === "string" && map.getLayer("luxwall-hover")) {
            map.setFilter("luxwall-hover", ["==", ["get", "id"], buildingId])
          }

          showPopup(feature, event.lngLat)
        })

        map.on("mousemove", layerId, (event) => {
          const feature = event.features?.[0]
          if (!feature) {
            return
          }

          showPopup(feature, event.lngLat)
        })

        map.on("mouseleave", layerId, clearHoverState)

        map.on("click", layerId, (event) => {
          const feature = event.features?.[0]
          const buildingId = feature?.properties?.id
          if (typeof buildingId === "string") {
            onSelectBuilding(buildingId)
          }
        })
      }
    })

    mapRef.current = map

    return () => {
      popupRef.current?.remove()
      map.remove()
      mapRef.current = null
    }
  }, [onSelectBuilding, pointCollection, polygonCollection])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.isStyleLoaded()) {
      return
    }

    const polygonSource = map.getSource("luxwall-buildings") as mapboxgl.GeoJSONSource | undefined
    const pointSource = map.getSource("luxwall-centroids") as mapboxgl.GeoJSONSource | undefined
    if (!polygonSource || !pointSource) {
      return
    }

    polygonSource.setData(polygonCollection)
    pointSource.setData(pointCollection)

    const signature = buildings.map((building) => building.id).join("|")
    if (signature && signature !== fittedSignatureRef.current) {
      fitVisibleBuildingsRef.current()
      fittedSignatureRef.current = signature
      initialFitCompleteRef.current = true
    }
  }, [buildings, pointCollection, polygonCollection])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.isStyleLoaded()) {
      return
    }

    const selectedId = selectedBuildingId ?? ""
    if (map.getLayer("luxwall-selected")) {
      map.setFilter("luxwall-selected-halo", ["==", ["get", "id"], selectedId])
      map.setFilter("luxwall-selected", ["==", ["get", "id"], selectedId])
      map.setFilter("luxwall-selected-marker-halo", ["==", ["get", "id"], selectedId])
      map.setFilter("luxwall-selected-marker", ["==", ["get", "id"], selectedId])
    }

    if (!selectedBuilding || !initialFitCompleteRef.current) {
      return
    }

    const [west, south, east, north] = getBBoxFromBuildings([selectedBuilding.geometry])
    map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      {
        padding: { top: 96, right: 112, bottom: 96, left: 112 },
        duration: 650,
        maxZoom: 16,
      }
    )
  }, [selectedBuilding, selectedBuildingId])

  if (!appEnv.nextPublicMapboxToken) {
    return (
      <EmptyState
        title="Mapbox token required"
        description="Add NEXT_PUBLIC_MAPBOX_TOKEN to render the interactive building map."
      />
    )
  }

  if (buildings.length === 0) {
    return (
      <EmptyState
        title="No buildings to map"
        description="Adjust the current filters to bring candidate buildings back into the visible set."
      />
    )
  }

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-border/60">
      <div ref={containerRef} className="h-[520px] w-full" />

      <div className="pointer-events-none absolute left-4 top-4 bottom-4 z-10 flex w-[min(320px,calc(100%-5rem))] flex-col gap-3">
        <div className="rounded-2xl border border-border/70 bg-white/92 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.10)] backdrop-blur">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Spatial readout</p>
          <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Visible</p>
              <p className="mt-1 font-semibold text-foreground">{buildings.length}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Pinned</p>
              <p className="mt-1 font-semibold text-foreground">{Math.min(topVisibleBuildings.length, 10)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Selected</p>
              <p className="mt-1 truncate font-semibold text-foreground">
                {selectedBuilding?.ranking?.rank ? `#${selectedBuilding.ranking.rank}` : "--"}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Colored footprints show building type. Numbered markers pin the highest-ranked visible targets. Selecting a
            row or marker zooms the map to the exact footprint.
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-border/70 bg-white/92 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.10)] backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Top visible targets</p>
            <button
              type="button"
              onClick={() => fitVisibleBuildingsRef.current()}
              className="pointer-events-auto rounded-full border border-border/80 bg-background/85 px-3 py-1 text-xs font-medium text-foreground transition hover:border-foreground/25"
            >
              Reset view
            </button>
          </div>
          <div className="pointer-events-auto mt-3 min-h-0 space-y-2 overflow-y-auto pr-1">
            {topVisibleBuildings.map((building) => {
              const active = building.id === selectedBuildingId
              return (
                <button
                  key={building.id}
                  type="button"
                  onClick={() => onSelectBuilding(building.id)}
                  className={cn(
                    "pointer-events-auto flex w-full items-start gap-3 rounded-2xl border px-3 py-3 text-left transition",
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border/70 bg-background/85 text-foreground hover:border-foreground/20"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      active ? "bg-background text-foreground" : "bg-foreground text-background"
                    )}
                  >
                    {building.ranking?.rank ?? "--"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {building.name ?? `Building ${building.id.slice(-6)}`}
                    </span>
                    <span className={cn("mt-1 block text-xs", active ? "text-background/80" : "text-muted-foreground")}>
                      {getBuildingTypeLabel(building.normalizedType)} /{" "}
                      {formatAreaCompact(building.estimates.estimatedWindowAreaSqft)} glazing
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 right-4 z-10 max-w-[280px] rounded-2xl border border-border/70 bg-white/92 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.10)] backdrop-blur">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Map legend</p>
        <div className="mt-3 space-y-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap gap-2">
            {(["office", "commercial", "hospital", "industrial"] as const).map((type) => (
              <span
                key={type}
                className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-2.5 py-1"
              >
                <span className="size-2.5 rounded-full" style={{ backgroundColor: getBuildingTypeColor(type) }} />
                {getBuildingTypeLabel(type)}
              </span>
            ))}
          </div>
          <div className="space-y-1.5">
            <p>Numbered markers show the best-ranked visible targets.</p>
            <p>Bold white-and-black outlines indicate the building selected from the table.</p>
            <p>Stronger fill and line weight indicate higher-ranked footprints inside the current view.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
