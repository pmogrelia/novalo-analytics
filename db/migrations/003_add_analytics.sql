-- =============================================
-- NOVALO MIGRATION 003: HW analytics pipeline
-- Adds collector-ready event/session storage
-- =============================================

CREATE TABLE IF NOT EXISTS analytics_events (
  id bigserial PRIMARY KEY,
  event_id uuid NOT NULL DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  session_id uuid NOT NULL,
  user_id uuid NULL REFERENCES users(id) ON DELETE SET NULL,
  app_surface text NOT NULL DEFAULT 'novalo',
  event_type text NOT NULL,
  event_name text NULL,
  page_url text NOT NULL,
  page_path text NOT NULL,
  referrer text NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip inet NULL,
  ua text NULL
);

CREATE TABLE IF NOT EXISTS analytics_sessions (
  session_id uuid PRIMARY KEY,
  first_seen_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL,
  entry_path text NOT NULL,
  exit_path text NOT NULL,
  total_events integer NOT NULL DEFAULT 0 CHECK (total_events >= 0),
  idle_ms bigint NOT NULL DEFAULT 0 CHECK (idle_ms >= 0),
  context_summary jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_occurred_at
  ON analytics_events (occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_session_occurred
  ON analytics_events (session_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_event_name_occurred
  ON analytics_events (event_name, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_surface_occurred
  ON analytics_events (app_surface, occurred_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_analytics_events_event_id
  ON analytics_events (event_id);

ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_sessions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE VIEW analytics_daily_active_sessions AS
SELECT
  app_surface,
  date_trunc('day', occurred_at) AS day,
  COUNT(DISTINCT session_id) AS active_sessions
FROM analytics_events
GROUP BY app_surface, date_trunc('day', occurred_at);

CREATE OR REPLACE VIEW analytics_novalo_funnel AS
SELECT
  date_trunc('day', occurred_at) AS day,
  COUNT(*) FILTER (WHERE event_name = 'page_view') AS page_view,
  COUNT(*) FILTER (WHERE event_name = 'feature_used') AS feature_used,
  COUNT(*) FILTER (WHERE event_name = 'action_completed') AS action_completed
FROM analytics_events
WHERE app_surface = 'novalo'
GROUP BY date_trunc('day', occurred_at);

CREATE OR REPLACE VIEW analytics_jewelry_funnel AS
SELECT
  date_trunc('day', occurred_at) AS day,
  COUNT(*) FILTER (WHERE event_name = 'product_impression') AS product_impression,
  COUNT(*) FILTER (WHERE event_name = 'product_view') AS product_view,
  COUNT(*) FILTER (WHERE event_name = 'add_to_cart') AS add_to_cart,
  COUNT(*) FILTER (WHERE event_name = 'begin_checkout') AS begin_checkout,
  COUNT(*) FILTER (WHERE event_name = 'lead_submit') AS lead_submit
FROM analytics_events
WHERE app_surface = 'jewelry'
GROUP BY date_trunc('day', occurred_at);
