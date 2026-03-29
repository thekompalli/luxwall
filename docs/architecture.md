# Architecture Overview

## Product flow

1. User submits a city-level analysis request from `/`
2. `POST /api/analysis/jobs` creates an in-memory job and starts orchestration
3. `server/jobs/orchestrator.ts` runs the workflow:
   - resolve city boundary
   - fetch building candidates
   - classify types
   - filter by area and type
   - estimate building and glazing metrics
   - enrich top buildings
   - rank opportunities
   - generate executive summary and rationales
4. `/jobs/[jobId]` polls `GET /api/analysis/jobs/[jobId]`
5. The UI shows progress until the job completes, then renders the results dashboard

## Data providers

### Core live path

- `services/nominatim/resolve-city-boundary.ts`
- `services/openstreetmap/buildings.ts`
- `services/nominatim/reverse-geocode.ts`

### Optional enrichers

- `services/google-places/client.ts`
- `services/attom/client.ts`
- `services/overture/client.ts`

## Key folders

- `app/`: App Router pages and route handlers
- `features/query/`: analysis query screen
- `features/agent-trace/`: progress and trace UI
- `features/results/`: map, dashboard, ranked table
- `features/building-detail/`: detail drawer
- `lib/estimators/`: type normalization and metric estimation
- `lib/ranking/`: scoring logic
- `lib/ollama/`: prompt templates and Ollama client
- `server/jobs/`: in-memory job store and orchestration
- `services/`: provider adapters
- `db/`: PostgreSQL + PostGIS schema design

## State model

- Server job state is held in a process-local `Map` in `server/jobs/store.ts`
- Client pages poll the job endpoint until status becomes `completed` or `error`
- Result view filtering and selection are local client state

## Swap points for productionization

- Replace in-memory job storage with PostgreSQL-backed jobs and results
- Replace Overpass fallback with a dedicated Overture ingestion service for higher coverage and performance
- Add background worker execution instead of process-local async orchestration
- Persist export artifacts and generated summaries
- Add auth and tenancy around analysis job ownership
