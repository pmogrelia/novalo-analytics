-- =============================================
-- NOVALO MIGRATION 002: Tighten Schema
-- Run in Supabase SQL Editor
-- Safe: checks for orphans before NOT NULL
-- =============================================

-- =============================================
-- STEP 1: Delete orphan rows (rows with null user_id)
-- These would block NOT NULL constraints
-- =============================================
DELETE FROM books WHERE user_id IS NULL;
DELETE FROM holdings WHERE user_id IS NULL;
DELETE FROM theses WHERE user_id IS NULL;
DELETE FROM fitness_goals WHERE user_id IS NULL;
DELETE FROM fitness_logs WHERE user_id IS NULL;
DELETE FROM fitness_status WHERE user_id IS NULL;
DELETE FROM learning_sessions WHERE user_id IS NULL;
DELETE FROM model_cards WHERE user_id IS NULL;
DELETE FROM investment_briefings WHERE user_id IS NULL;
DELETE FROM conversations WHERE user_id IS NULL;

-- =============================================
-- STEP 2: Add NOT NULL constraints on user_id
-- =============================================
ALTER TABLE books ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE holdings ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE theses ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE fitness_goals ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE fitness_logs ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE fitness_status ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE learning_sessions ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE model_cards ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE investment_briefings ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE conversations ALTER COLUMN user_id SET NOT NULL;

-- =============================================
-- STEP 3: Add new columns
-- =============================================

-- Pace control for reading engine
ALTER TABLE books ADD COLUMN IF NOT EXISTS pace_words_per_day int DEFAULT 2000;

-- Topic for conversation threading (e.g., symbol for investing)
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS topic text;
CREATE INDEX IF NOT EXISTS idx_conversations_topic ON conversations(user_id, engine, topic);

-- Action-oriented fields for fitness status
ALTER TABLE fitness_status ADD COLUMN IF NOT EXISTS today_actions jsonb;
ALTER TABLE fitness_status ADD COLUMN IF NOT EXISTS flags jsonb;

-- Summary + today_actions for investment briefings (unified output shape)
ALTER TABLE investment_briefings ADD COLUMN IF NOT EXISTS summary text;
ALTER TABLE investment_briefings ADD COLUMN IF NOT EXISTS today_actions jsonb;
ALTER TABLE investment_briefings ADD COLUMN IF NOT EXISTS news_pack jsonb;

-- Summary + today_actions for learning sessions (unified output shape)
ALTER TABLE learning_sessions ADD COLUMN IF NOT EXISTS summary text;
ALTER TABLE learning_sessions ADD COLUMN IF NOT EXISTS today_actions jsonb;

-- Push subscription (single device for v1)
ALTER TABLE users ADD COLUMN IF NOT EXISTS push_subscription jsonb;

-- =============================================
-- STEP 4: Add quote cache table
-- Separate from briefings for on-demand refresh
-- =============================================
CREATE TABLE IF NOT EXISTS quote_cache (
  symbol text PRIMARY KEY,
  price numeric NOT NULL,
  change numeric NOT NULL DEFAULT 0,
  change_percent numeric NOT NULL DEFAULT 0,
  volume bigint DEFAULT 0,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
