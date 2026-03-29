# LuxWall Building Intelligence Agent

## Detailed Build and Implementation Guide

This document explains how the LuxWall Building Intelligence Agent was built, how the core algorithms work, how the LLM is used, and what reliability fixes were added while turning the project into a demo-ready enterprise analytics application.

It is intentionally detailed. The goal is not only to describe the final architecture, but to document the step-by-step approach used to build the system so another engineer can understand, extend, or productionize it.

---

## 1. Product Framing

The product was built as an internal enterprise intelligence tool, not as a chatbot.

The design target was:

- city-level building search
- live geospatial retrieval
- explainable physical estimation
- optional metadata enrichment
- ranked opportunity scoring
- narrative executive output
- clean dashboard UX for sales and strategy teams

The core user question the system answers is:

`Given a city and a target building profile, which large buildings are most likely to represent meaningful window retrofit opportunity for LuxWall?`

That question immediately drives five technical needs:

1. Resolve a city to a usable geographic search area
2. Retrieve building footprints inside that area
3. Convert raw geospatial features into normalized building records
4. Estimate gross/facade/window metrics with explicit assumptions
5. Rank, narrate, and present the results in a trustworthy workflow

---

## 2. Build Sequence

The app was built in layers so each layer solved a specific class of problem.

### Step 1: Establish the application shell

We first built the product shell in Next.js 15 App Router with:

- a query screen
- a job/progress screen
- a results dashboard
- a detail drawer
- route handlers for job creation, polling, and export

This gave us a clean end-to-end UX path before deeper provider logic was added.

### Step 2: Define the domain model

Before wiring providers, we defined a typed domain model in `types/index.ts`:

- `AnalysisFilters`
- `Building`
- `BuildingEnrichment`
- `BuildingEstimates`
- `RankedResult`
- `Job`
- `JobResult`
- `AnalysisJobState`
- `ResolvedCity`

This was critical because the app combines:

- geospatial records
- inferred metrics
- third-party metadata
- LLM-generated text

Without a strong typed contract, the orchestration layer becomes brittle very quickly.

### Step 3: Add live geographic boundary resolution

We implemented city resolution using Nominatim in:

- `services/nominatim/resolve-city-boundary.ts`

This turns:

- city
- region/state
- country

into:

- normalized display name
- center point
- bounding box
- polygon when available

This is the first live step in the workflow and is the boundary for every downstream operation.

### Step 4: Add live building retrieval

We implemented building retrieval via Overpass / OpenStreetMap in:

- `services/openstreetmap/buildings.ts`

The initial objective was to return enough real footprints to support city-level opportunity scans without relying on canned fixtures.

We also left an Overture adapter in place for future production replacement:

- `services/overture/client.ts`

### Step 5: Add geometry utilities

We implemented core geometry helpers in:

- `lib/geometry/calculations.ts`

These utilities are responsible for:

- ring normalization
- area calculation
- perimeter calculation
- centroid extraction
- boundary inclusion checks
- bounding box generation for map fit

This layer converts raw GeoJSON polygons into numeric inputs the estimator can use.

### Step 6: Add building type normalization

We created a normalization layer in:

- `lib/estimators/building-type-normalizer.ts`

This maps raw source values into the product taxonomy:

- `office`
- `hospital`
- `commercial`
- `residential-large`
- `mixed-use`
- `industrial`
- `educational`
- `unknown`

This matters because the estimator and ranking engine depend on building type.

### Step 7: Add the estimation engine

We then implemented the physical estimation layer in:

- `lib/estimators/building-metrics.ts`
- `lib/constants.ts`

This is the part of the product that converts raw geometry and sparse metadata into:

- estimated gross area
- estimated facade area
- estimated total window area
- low/base/high range
- confidence score
- estimation notes

This layer is the quantitative heart of the application.

### Step 8: Add enrichment

We implemented provider merging in:

- `services/enrichment.ts`
- `services/nominatim/reverse-geocode.ts`
- `services/google-places/client.ts`
- `services/attom/client.ts`

The system works without paid enrichers, but is designed so richer metadata can be added without changing estimation or ranking code.

### Step 9: Add ranking

We built ranking logic in:

- `lib/ranking/opportunity-score.ts`

This converts estimated metrics into a tunable opportunity score suitable for the ranked dashboard.

### Step 10: Add Ollama-based reasoning

We implemented the LLM reasoning layer in:

- `lib/ollama/client.ts`
- `lib/ollama/prompts.ts`
- `lib/ollama/contracts.ts`

This is used for:

- executive summary generation
- building ranking rationale generation
- explanation of caveats and assumptions

We intentionally kept it grounded in structured data, not conversational freeform generation.

### Step 11: Add orchestration and job state

We added orchestration in:

- `server/jobs/orchestrator.ts`
- `server/jobs/store.ts`

This layer sequences the workflow and updates progress state visible in the UI.

### Step 12: Add results presentation

We built the dashboard components:

- `features/results/results-dashboard.tsx`
- `features/results/results-table.tsx`
- `features/results/results-map.tsx`
- `features/building-detail/building-detail-drawer.tsx`
- `features/agent-trace/analysis-progress.tsx`

The presentation layer was deliberately built after the domain logic, so UI components consume structured result objects rather than doing business logic themselves.

---

## 3. End-to-End Runtime Flow

At runtime, the analysis works like this:

1. User submits filters from `/`
2. `POST /api/analysis/jobs` validates and normalizes the request
3. A job is created in the process-local store
4. The orchestrator starts asynchronously
5. The browser navigates to `/jobs/[jobId]`
6. The jobs page polls `GET /api/analysis/jobs/[jobId]`
7. The UI shows workflow progress until completion
8. Once complete, the full dashboard renders

The orchestrator sequence is:

1. Resolve city boundary
2. Fetch building candidates
3. Normalize building types
4. Filter by type and minimum area
5. Estimate metrics
6. Enrich top buildings
7. Rank buildings
8. Generate summary and rationales with Ollama
9. Store final job result

---

## 4. Data Acquisition Logic

### 4.1 City Resolution

The city resolver calls Nominatim with:

- `city`
- `state`
- `country`
- `polygon_geojson=1`

The output is normalized into a `ResolvedCity` object with:

- `bbox`
- `center`
- `polygon`
- `displayName`
- `countryCode`

This output is reused by:

- Overpass retrieval
- map viewport defaults
- dashboard labels

### 4.2 Building Retrieval

The OSM adapter retrieves `way` features tagged with `building=*`.

Important implementation detail:

We originally allowed non-building polygons such as `amenity=school` to enter the pipeline. That produced campus polygons and parcel-like shapes that massively inflated area and glazing estimates.

This was corrected so only actual building footprints are accepted:

- `building` must be present
- `building` must not be `no`
- `building` must not be `roof`

This fix materially improved the realism of educational and campus-heavy searches.

### 4.3 Tiling Strategy

Large city bounding boxes can exceed practical query limits for Overpass.

To handle this, we tile the bounding box into smaller geographic windows using:

- `ANALYSIS_LIMITS.tileSizeDegrees`

For each tile:

1. Query Overpass
2. Convert raw geometry to a polygon
3. Check centroid is inside city boundary
4. Deduplicate by source ID

This approach trades some speed for robustness and simpler failure handling.

---

## 5. Geometry and Physical Derivations

### 5.1 Footprint Area

Footprint area is calculated from the GeoJSON polygon using Turf.

Formula:

```text
footprintAreaSqft = polygonAreaSqM * 10.7639
```

This is stored as:

- `footprintAreaSqft`

### 5.2 Perimeter

Perimeter is computed from polygon line length.

Formula:

```text
perimeterFt = polygonLengthKm * 1000 * 3.28084
```

This is stored as:

- `perimeterFt`

### 5.3 Centroid

The centroid is used for:

- reverse geocoding
- bounding-box inclusion
- map interactivity

---

## 6. Building Type Normalization

The normalization layer merges signals from:

- `building`
- `office`
- `amenity`
- `shop`
- `tourism`
- `building:use`
- other provider-specific text values

Rules are pattern-based rather than source-specific, which keeps the system reusable across providers.

Examples:

- `hospital`, `clinic`, `medical` -> `hospital`
- `retail`, `store`, `mall`, `hotel` -> `commercial`
- `school`, `college`, `university` -> `educational`
- `warehouse`, `factory`, `industrial` -> `industrial`

The normalizer also returns:

- normalized type
- confidence score
- matched source signal

This confidence feeds the later estimation confidence heuristic.

---

## 7. Estimation Engine

This is the most important part of the application from a product standpoint.

The estimator produces directional opportunity numbers from incomplete building data.

### 7.1 Inputs

Each building estimate uses:

- `footprintAreaSqft`
- `perimeterFt`
- `heightM` if available
- `numFloors` if available
- `normalizedType`
- merged enrichment record

### 7.2 Floor Height Assumptions

The floor height assumption table is:

```text
office             3.6m
hospital           3.5m
commercial         3.8m
residential-large  3.0m
mixed-use          3.4m
industrial         4.5m
educational        3.5m
unknown            3.2m
```

### 7.3 Gross Area Logic

Gross area uses the following decision tree:

```text
if numFloors is known:
    grossArea = footprintArea * numFloors
else if heightM is known:
    inferredFloors = round(heightM / floorHeightAssumption)
    grossArea = footprintArea * inferredFloors
else:
    grossArea = footprintArea
```

This is conservative because when both floors and height are absent we do not invent vertical area.

### 7.4 Height Logic

Height used for facade estimation is derived as:

```text
if heightM is known:
    heightUsedM = heightM
else if numFloors is known:
    heightUsedM = numFloors * floorHeightAssumption
else:
    heightUsedM = 12m
```

The default fallback height is intentionally moderate.

### 7.5 Facade Area Formula

Facade area is estimated as:

```text
facadeAreaSqft = perimeterFt * heightUsedFt
```

where:

```text
heightUsedFt = heightUsedM * 3.28084
```

### 7.6 Glazing Ratio Assumptions

Base glazing ratios:

```text
office             0.55
hospital           0.35
commercial         0.45
residential-large  0.30
mixed-use          0.40
industrial         0.15
educational        0.35
unknown            0.25
```

### 7.7 Raw Window Area Formula

The raw total glazing estimate starts from:

```text
rawWindowArea = facadeAreaSqft * glazingRatio
```

This is not per window. It is total estimated glazing/window area for the entire building envelope.

### 7.8 Realism Guardrails

After testing real cities, the raw facade-based output needed guardrails.

Without them, highly articulated footprints and tall podium geometries could produce unrealistically large glazing totals.

We added two controls:

#### A. Height source discount

If height is not measured, the glazing estimate is discounted.

```text
measured  -> 1.00
inferred  -> 0.92
default   -> 0.78
```

So:

```text
heightAdjustedWindowArea = rawWindowArea * heightSourceFactor
```

#### B. Max window-to-gross cap

We cap total glazing area as a fraction of gross area.

```text
office             0.24
hospital           0.14
commercial         0.18
residential-large  0.12
mixed-use          0.18
industrial         0.08
educational        0.16
unknown            0.12
```

So:

```text
cap = grossAreaSqft * maxWindowToGrossRatio
windowArea = min(heightAdjustedWindowArea, cap)
```

This is the final total window area estimate shown in the UI.

### 7.9 Low / Base / High Estimate

Confidence band:

```text
low  = base * 0.80
base = windowArea
high = base * 1.20
```

### 7.10 Confidence Score

Confidence is heuristic and bounded between `0` and `1`.

Weights:

```text
+0.25 if height available
+0.25 if floors available
+0.20 if building type confidence is high
+0.15 if owner/year/address available
+0.15 if multiple sources corroborate
cap at 1.0
```

This score is used in:

- ranking
- filtering
- dashboard KPI counts

### 7.11 Why some totals still look large

Large totals are still possible for large buildings.

That is not automatically wrong.

Example:

- a million-square-foot warehouse with total estimated glazing around `20k-30k sq ft` is not absurd
- a major downtown tower with `100k+ sq ft` total glazing can also be plausible

The real question is not whether the number is "big", but whether the ratio is believable:

```text
windowArea / grossArea
```

The revised estimator explicitly constrains that ratio.

---

## 8. Enrichment Strategy

The enrichment system is provider-agnostic.

### 8.1 Base enrichment

Every building starts with a minimal base enrichment from source tags:

- owner/operator
- year built if parseable
- property type
- address from `addr:*` tags

### 8.2 Optional external enrichers

When enabled, top buildings may additionally receive:

- reverse geocoded address from Nominatim
- Google Places metadata
- ATTOM property metadata

### 8.3 Provider merge algorithm

Providers are merged by:

1. filter out providers with no useful fields
2. sort by provider confidence
3. select best available owner/year/property type/address
4. compute `sourceAgreement`
5. compute mean `enrichmentConfidence`

Only the strongest buildings are externally enriched to keep latency under control.

---

## 9. Ranking Algorithm

Ranking is implemented in `lib/ranking/opportunity-score.ts`.

The ranking score is:

```text
score =
0.30 * normalizedGrossArea +
0.35 * normalizedWindowArea +
0.10 * buildingTypeFit +
0.10 * metadataCompleteness +
0.15 * confidenceScore
```

### 9.1 Normalization

Gross area and window area are min-max normalized across the current result set:

```text
normalizedValue = (value - min) / (max - min)
```

with a fallback of `0.5` if all values are equal.

### 9.2 Type fit

If the user explicitly requested a type, matching buildings get full fit.

If the user did not specify a type, a default preference table is used:

```text
office             1.00
hospital           0.95
commercial         0.85
mixed-use          0.75
educational        0.70
residential-large  0.60
industrial         0.45
unknown            0.30
```

### 9.3 Metadata completeness

Metadata completeness is the fraction of these signals present:

- owner
- year built
- address
- height
- floor count

### 9.4 Confidence mode

If the user enables confidence mode:

```text
score = score * 0.85 + confidence * 0.15
```

This nudges ranking toward better-corroborated buildings.

---

## 10. LLM Layer

The app uses Ollama, not OpenAI.

Implementation:

- `lib/ollama/client.ts`
- `lib/ollama/prompts.ts`
- model default: `minimax-m2.7:cloud`

### 10.1 What the LLM does

The LLM is used for:

- executive summaries
- top observations
- caveats
- ranking rationales for top buildings

The LLM is not used for:

- geometry
- building retrieval
- metric computation
- ranking score math

That separation is intentional. Quantitative outputs are deterministic; the LLM only explains structured results.

### 10.2 Prompt design

Prompts are structured and constrained:

- they receive explicit JSON context
- they are told not to invent missing facts
- they must return JSON only

This reduces hallucination risk and makes response validation possible.

### 10.3 Structured output enforcement

We added JSON contracts in `lib/ollama/contracts.ts` for:

- executive summary payloads
- ranking rationale payloads

The client wrapper:

1. sends a structured `format` request to Ollama
2. attempts to parse the result
3. normalizes the parsed output
4. if parsing fails, makes one repair pass asking the model to rewrite its own output as valid JSON
5. if parsing still fails, falls back to deterministic text

### 10.4 Why batching was added

Initially, rationales for too many buildings were requested at once.

This caused the model to truncate JSON mid-response, leading to fallback warnings.

We fixed this by:

- batching rationale generation
- keeping each explanation short
- validating every batch independently

---

## 11. Job Orchestration and Progress Model

The orchestrator lives in `server/jobs/orchestrator.ts`.

It updates:

- workflow step status
- trace entries
- preview KPIs
- final result payload

This is what allows the progress screen to feel agentic without being fake.

Each workflow step includes:

- id
- label
- description
- status
- timestamps
- metrics

The UI can therefore show exactly where the run is:

- resolving
- fetching
- filtering
- classifying
- estimating
- enriching
- ranking
- summarizing

---

## 12. Frontend Composition

### 12.1 Query screen

The query screen is in:

- `features/query/query-form.tsx`

It collects:

- city
- region
- country
- min area
- building types
- enrichment toggle
- confidence mode

### 12.2 Progress screen

The progress screen is in:

- `features/agent-trace/analysis-progress.tsx`
- `features/results/job-screen.tsx`

It polls the job and renders:

- workflow status
- KPI previews
- trace log

### 12.3 Results dashboard

The results screen is in:

- `features/results/results-dashboard.tsx`

It contains:

- KPI cards
- map
- summary panel
- filters
- sortable table
- detail drawer

### 12.4 Why the query submit flow uses hard navigation

During development, Next client transitions occasionally got stuck after job creation.

We replaced the post-submit `router.push` transition with a hard navigation:

```text
window.location.assign(`/jobs/${jobId}`)
```

This removed a flaky dev-time routing stall and made job startup deterministic.

---

## 13. Reliability Fixes Added During Hardening

The final app includes several fixes that were added after testing live runs.

### 13.1 Campus polygons treated as buildings

Problem:

- `amenity=school` and similar polygons were entering the building pipeline
- this produced fake mega-buildings and absurd glazing totals

Fix:

- only true `building=*` footprints are accepted from OSM

### 13.2 Unrealistic window totals on facade-heavy buildings

Problem:

- raw facade formula could overshoot on tall and perimeter-heavy geometry

Fix:

- added height-source discount
- added building-type-specific max window-to-gross caps

### 13.3 Ollama unparsable output

Problem:

- reasoning responses sometimes came back truncated or malformed

Fix:

- structured format
- JSON extraction
- repair pass
- batching
- deterministic fallback

### 13.4 Next dev/build artifact poisoning

Problem:

- `next dev` and `next build` were sharing the same `.next` directory
- this caused missing chunk / client manifest errors

Fix:

- dev now writes to `.next-dev`
- prod build continues to use `.next`

### 13.5 Hydration mismatch from browser extension DOM mutation

Problem:

- browser extension attributes were being injected before hydration

Fix:

- interactive screens were moved behind client-only dynamic entry points

---

## 14. Database Design

A PostgreSQL + PostGIS-ready schema is provided in:

- `db/schema.sql`

The schema is structured around:

- jobs
- buildings
- building enrichment
- building estimates
- ranked results

The current POC uses in-memory job storage for speed of implementation, but the domain contracts and SQL schema are aligned so the persistence layer can be replaced without changing the UI model.

---

## 15. Why the App Is Structured This Way

The architecture follows a simple rule:

`keep quantitative logic deterministic, keep provider logic modular, and keep LLM output downstream of structured facts`

That produces a system that is:

- explainable
- testable
- easier to debug
- safer to evolve

If the LLM fails, the app still works.

If a provider fails, the pipeline still degrades gracefully.

If the UI changes, the core estimation logic does not need to be rewritten.

---

## 16. Practical Interpretation of the Metrics

A recurring confusion during testing was this:

`window area` means total estimated glazing area for the building, not the size of a single window.

For example:

- `26,718 sq ft` on a `1.16M sq ft` industrial building is only about `2.3%` of gross area
- that is a whole-building glazing estimate, not one pane

To reduce confusion, the UI labels were updated to say:

- `Total window area`
- `Total glazing area`
- `whole-building estimates`

---

## 17. Productionization Path

To move this from POC to production, the next major steps would be:

1. Replace in-memory jobs with persistent job storage in PostgreSQL
2. Move orchestration to a worker queue
3. Replace public Overpass dependency with a dedicated building data pipeline
4. Persist exports and summary artifacts
5. Add authentication and tenant scoping
6. Add provider-level caching and retry policy
7. Add estimator test fixtures and calibration benchmarks by building class

The current codebase is intentionally structured so those changes are incremental rather than requiring a rewrite.

---

## 18. File Map

Key implementation files:

- `app/page.tsx`
- `app/jobs/[jobId]/page.tsx`
- `app/api/analysis/jobs/route.ts`
- `app/api/analysis/jobs/[jobId]/route.ts`
- `app/api/analysis/jobs/[jobId]/export/route.ts`
- `server/jobs/orchestrator.ts`
- `server/jobs/store.ts`
- `services/nominatim/resolve-city-boundary.ts`
- `services/openstreetmap/buildings.ts`
- `services/enrichment.ts`
- `lib/geometry/calculations.ts`
- `lib/estimators/building-type-normalizer.ts`
- `lib/estimators/building-metrics.ts`
- `lib/ranking/opportunity-score.ts`
- `lib/ollama/client.ts`
- `lib/ollama/prompts.ts`
- `lib/ollama/contracts.ts`
- `features/query/query-form.tsx`
- `features/agent-trace/analysis-progress.tsx`
- `features/results/results-dashboard.tsx`
- `features/results/results-table.tsx`
- `features/results/results-map.tsx`
- `features/building-detail/building-detail-drawer.tsx`

---

## 19. Short Summary

The LuxWall Building Intelligence Agent was built as a layered analytics workflow:

1. resolve city
2. fetch real building footprints
3. normalize building type
4. estimate physical opportunity
5. enrich metadata
6. rank candidates
7. generate explainable narrative with Ollama
8. present results in an enterprise dashboard

The critical implementation decisions were:

- strong typed domain model
- deterministic estimation and ranking
- LLM only for grounded explanation
- modular service adapters
- hardening against real-world provider and runtime failures

That combination is what makes the POC credible rather than toy-like.
