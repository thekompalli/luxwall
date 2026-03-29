CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY,
  city_name TEXT NOT NULL,
  region TEXT,
  country TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  filters_json JSONB NOT NULL,
  summary_text TEXT
);

CREATE TABLE IF NOT EXISTS buildings (
  id UUID PRIMARY KEY,
  external_id TEXT NOT NULL,
  source TEXT NOT NULL,
  city_name TEXT NOT NULL,
  geometry GEOMETRY(MULTIPOLYGON, 4326) NOT NULL,
  footprint_area_sqft DOUBLE PRECISION NOT NULL,
  perimeter_ft DOUBLE PRECISION NOT NULL,
  height_m DOUBLE PRECISION,
  num_floors INTEGER,
  raw_subtype TEXT,
  raw_class TEXT,
  normalized_type TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_buildings_city_name ON buildings (city_name);
CREATE INDEX IF NOT EXISTS idx_buildings_geometry ON buildings USING GIST (geometry);

CREATE TABLE IF NOT EXISTS building_enrichment (
  building_id UUID PRIMARY KEY REFERENCES buildings(id) ON DELETE CASCADE,
  owner_name TEXT,
  year_built INTEGER,
  property_type TEXT,
  address TEXT,
  source_json JSONB NOT NULL DEFAULT '{}'::JSONB,
  enrichment_confidence DOUBLE PRECISION NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS building_estimates (
  building_id UUID PRIMARY KEY REFERENCES buildings(id) ON DELETE CASCADE,
  estimated_gross_area_sqft DOUBLE PRECISION NOT NULL,
  estimated_facade_area_sqft DOUBLE PRECISION NOT NULL,
  estimated_window_area_sqft DOUBLE PRECISION NOT NULL,
  low_window_area_sqft DOUBLE PRECISION NOT NULL,
  high_window_area_sqft DOUBLE PRECISION NOT NULL,
  glazing_ratio DOUBLE PRECISION NOT NULL,
  confidence_score DOUBLE PRECISION NOT NULL,
  rationale_json JSONB NOT NULL DEFAULT '{}'::JSONB
);

CREATE TABLE IF NOT EXISTS ranked_results (
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL,
  score DOUBLE PRECISION NOT NULL,
  explanation_text TEXT,
  PRIMARY KEY (job_id, building_id)
);

CREATE INDEX IF NOT EXISTS idx_ranked_results_job_rank ON ranked_results (job_id, rank);
