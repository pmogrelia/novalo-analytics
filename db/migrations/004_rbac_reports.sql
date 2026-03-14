-- =============================================
-- NOVALO MIGRATION 004: RBAC + saved reports
-- Adds role-based access control and report persistence
-- =============================================

-- Add role and allowed_sections to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'viewer'
  CHECK (role IN ('super_admin', 'analyst', 'viewer'));

ALTER TABLE users ADD COLUMN IF NOT EXISTS allowed_sections text[] NOT NULL DEFAULT '{}';

ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name text;

-- Saved reports table
CREATE TABLE IF NOT EXISTS analytics_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('traffic', 'behavior', 'performance')),
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  commentary text,
  is_template boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_category ON analytics_reports(category);
CREATE INDEX IF NOT EXISTS idx_reports_created_by ON analytics_reports(created_by);
CREATE INDEX IF NOT EXISTS idx_reports_template ON analytics_reports(is_template) WHERE is_template = true;

ALTER TABLE analytics_reports ENABLE ROW LEVEL SECURITY;

-- Additional analytics indexes for report queries
CREATE INDEX IF NOT EXISTS idx_analytics_events_type_occurred
  ON analytics_events(event_type, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_page_path
  ON analytics_events(page_path, occurred_at DESC);

-- Update handle_new_user to set default role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, role)
  VALUES (new.id, new.email, 'viewer');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
