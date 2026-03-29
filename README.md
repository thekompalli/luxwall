# LuxWall Building Intelligence Agent

Production-style Next.js POC for finding large-building window opportunities in a city using live public geospatial data, optional property enrichment, and Ollama-based reasoning.

## What it does

- Resolves a city into a live geographic boundary using Nominatim
- Retrieves building candidates from live OpenStreetMap / Overpass data
- Supports a live-ready Overture adapter when `OVERTURE_BUILDINGS_API_URL` is configured
- Normalizes building types into an enterprise taxonomy
- Estimates gross area, facade area, window area, and low/base/high confidence bands
- Optionally enriches top buildings with reverse geocoding, Google Places, and ATTOM data
- Ranks opportunities using a modular score
- Generates executive summary and ranking rationale with Ollama `minimax-m2.7:cloud`
- Presents the workflow in a polished dashboard with map, KPIs, table, detail drawer, and exports

## Stack

- Next.js 15 App Router
- TypeScript
- Tailwind CSS v4
- shadcn/ui primitives
- Mapbox GL JS
- Server-side route handlers
- PostgreSQL + PostGIS schema design in [`db/schema.sql`](./db/schema.sql)

## Live data behavior

The app is not backed by canned building fixtures.

- Core city resolution: live Nominatim
- Core building retrieval: live Overpass footprint queries
- Map rendering: live Mapbox GL JS once `NEXT_PUBLIC_MAPBOX_TOKEN` is set
- Reasoning: Ollama

Optional provider adapters are included for:

- Overture
- ATTOM
- Google Places

Those adapters activate when their environment variables are configured. Without them, the core workflow still runs end to end using public data and open enrichment.

## Quick start

1. Install dependencies

```bash
npm install
```

2. Copy environment variables

```bash
copy .env.example .env.local
```

3. Set at minimum:

- `NEXT_PUBLIC_MAPBOX_TOKEN`
- `OLLAMA_HOST`
- `OLLAMA_MODEL`

4. Start Ollama so the configured model is available.

5. Run the app

```bash
npm run dev
```

6. Open `http://localhost:3000`

## Environment variables

See [`.env.example`](./.env.example).

Important values:

- `NEXT_PUBLIC_MAPBOX_TOKEN`: required for the interactive map
- `NOMINATIM_BASE_URL`: defaults to public Nominatim
- `OVERPASS_API_URL`: defaults to public Overpass
- `OVERTURE_BUILDINGS_API_URL`: optional live Overture endpoint
- `GOOGLE_PLACES_API_KEY`: optional enrichment
- `ATTOM_API_KEY`: optional enrichment
- `ATTOM_PROPERTY_API_URL`: optional enrichment endpoint
- `OLLAMA_HOST`: Ollama host, for example `http://127.0.0.1:11434`
- `OLLAMA_MODEL`: defaults to `minimax-m2.7:cloud`

## Scripts

```bash
npm run dev
npm run lint
npm run build
```

## Architecture

High-level architecture is documented in [`docs/architecture.md`](./docs/architecture.md).

Detailed build methodology, formulas, algorithms, and LLM orchestration notes are documented in [`docs/implementation-guide.md`](./docs/implementation-guide.md).

## Notes for live provider wiring

- `services/overture/client.ts` expects a JSON POST endpoint that returns `Building[]` or `{ buildings: Building[] }`.
- `services/attom/client.ts` expects `ATTOM_PROPERTY_API_URL` to accept `lat` and `lon` query params.
- `services/google-places/client.ts` uses the Places v1 `places:searchText` endpoint.

## Caveats

- Overpass coverage and response time vary by city.
- Window area is estimated and clearly labeled as such.
- If Ollama is unavailable, the app falls back to deterministic summary/rationale text rather than failing the entire analysis.
