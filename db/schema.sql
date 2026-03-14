-- ============================================
-- NOVALO DATABASE SCHEMA
-- From COMPREHENSIVE_PRODUCT_SPEC.md
-- Apply this in Supabase SQL Editor
-- ============================================

-- ============================================
-- CORE
-- ============================================

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  role text not null default 'viewer' check (role in ('super_admin', 'analyst', 'viewer')),
  allowed_sections text[] not null default '{}',
  display_name text,
  created_at timestamptz default now()
);

-- ============================================
-- COGNITIVE ENGINE (Mind / Reading)
-- ============================================

create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  title text not null,
  author text,
  content text not null,
  total_words int not null,
  current_position int default 0,
  status text default 'active' check (status in ('active', 'completed', 'paused')),
  created_at timestamptz default now()
);

create table if not exists learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  book_id uuid references books(id) on delete cascade,
  session_date date not null,
  concept_name text not null,
  content_slice text not null,
  challenges jsonb not null,
  responses jsonb,
  feedback jsonb,
  model_card text,
  tomorrow_drill text,
  status text default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  completed_at timestamptz,
  created_at timestamptz default now(),
  unique(user_id, session_date)
);

create table if not exists model_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  session_id uuid references learning_sessions(id) on delete set null,
  book_id uuid references books(id) on delete set null,
  concept_name text not null,
  model_card text not null,
  applications jsonb,
  failure_cases jsonb,
  last_reviewed timestamptz,
  review_count int default 0,
  created_at timestamptz default now()
);

-- ============================================
-- INVESTMENT ENGINE (Money)
-- ============================================

create table if not exists holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  symbol text not null,
  shares numeric not null,
  cost_basis numeric,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(user_id, symbol)
);

create table if not exists theses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  symbol text not null,
  thesis text not null,
  entry_reasons jsonb,
  risk_factors jsonb,
  exit_criteria jsonb,
  status text default 'active' check (status in ('active', 'closed', 'watching')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists investment_briefings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  briefing_date date not null,
  market_data jsonb,
  analysis text not null,
  risk_flags jsonb,
  questions jsonb,
  created_at timestamptz default now(),
  unique(user_id, briefing_date)
);

-- ============================================
-- FITNESS ENGINE (Body)
-- ============================================

create table if not exists fitness_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  category text not null check (category in ('weight', 'strength', 'cardio', 'habit', 'nutrition')),
  metric text not null,
  target_value numeric not null,
  target_unit text not null,
  deadline date,
  status text default 'active' check (status in ('active', 'achieved', 'abandoned')),
  created_at timestamptz default now()
);

create table if not exists fitness_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  log_date date not null,
  log_type text not null check (log_type in ('workout', 'nutrition', 'sleep', 'weight', 'steps')),
  data jsonb not null,
  notes text,
  created_at timestamptz default now(),
  unique(user_id, log_date, log_type)
);

create table if not exists fitness_status (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  status_date date not null,
  analysis text not null,
  on_track jsonb,
  adjustments jsonb,
  created_at timestamptz default now(),
  unique(user_id, status_date)
);

-- ============================================
-- SHARED
-- ============================================

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  engine text not null check (engine in ('cognitive', 'investment', 'fitness')),
  session_id uuid,
  messages jsonb not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- ANALYTICS (HW collector + reporting)
-- ============================================

create table if not exists analytics_events (
  id bigserial primary key,
  event_id uuid not null default gen_random_uuid(),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  session_id uuid not null,
  user_id uuid references users(id) on delete set null,
  app_surface text not null default 'novalo',
  event_type text not null,
  event_name text,
  page_url text not null,
  page_path text not null,
  referrer text,
  context jsonb not null default '{}'::jsonb,
  data jsonb not null default '{}'::jsonb,
  ip inet,
  ua text
);

create table if not exists analytics_sessions (
  session_id uuid primary key,
  first_seen_at timestamptz not null,
  last_seen_at timestamptz not null,
  entry_path text not null,
  exit_path text not null,
  total_events int not null default 0 check (total_events >= 0),
  idle_ms bigint not null default 0 check (idle_ms >= 0),
  context_summary jsonb not null default '{}'::jsonb
);

-- ============================================
-- SAVED REPORTS
-- ============================================

create table if not exists analytics_reports (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('traffic', 'behavior', 'performance')),
  created_by uuid not null references users(id) on delete cascade,
  config jsonb not null default '{}'::jsonb,
  commentary text,
  is_template boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================
-- INDEXES
-- ============================================

create index if not exists idx_books_user on books(user_id);
create index if not exists idx_sessions_user_date on learning_sessions(user_id, session_date);
create index if not exists idx_models_user on model_cards(user_id);
create index if not exists idx_holdings_user on holdings(user_id);
create index if not exists idx_theses_user_symbol on theses(user_id, symbol);
create index if not exists idx_briefings_user_date on investment_briefings(user_id, briefing_date);
create index if not exists idx_goals_user on fitness_goals(user_id);
create index if not exists idx_logs_user_date on fitness_logs(user_id, log_date);
create index if not exists idx_status_user_date on fitness_status(user_id, status_date);
create index if not exists idx_conversations_user_engine on conversations(user_id, engine);
create index if not exists idx_analytics_events_occurred_at on analytics_events(occurred_at desc);
create index if not exists idx_analytics_events_session_occurred on analytics_events(session_id, occurred_at desc);
create index if not exists idx_analytics_events_event_name_occurred on analytics_events(event_name, occurred_at desc);
create index if not exists idx_analytics_events_surface_occurred on analytics_events(app_surface, occurred_at desc);
create unique index if not exists idx_analytics_events_event_id on analytics_events(event_id);
create index if not exists idx_analytics_events_type_occurred on analytics_events(event_type, occurred_at desc);
create index if not exists idx_analytics_events_page_path on analytics_events(page_path, occurred_at desc);
create index if not exists idx_reports_category on analytics_reports(category);
create index if not exists idx_reports_created_by on analytics_reports(created_by);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

alter table users enable row level security;
alter table books enable row level security;
alter table learning_sessions enable row level security;
alter table model_cards enable row level security;
alter table holdings enable row level security;
alter table theses enable row level security;
alter table investment_briefings enable row level security;
alter table fitness_goals enable row level security;
alter table fitness_logs enable row level security;
alter table fitness_status enable row level security;
alter table conversations enable row level security;
alter table analytics_events enable row level security;
alter table analytics_sessions enable row level security;
alter table analytics_reports enable row level security;

-- RLS Policies (user can only access own data)
create policy "Users own data" on users for all using (auth.uid() = id);
create policy "Users own books" on books for all using (auth.uid() = user_id);
create policy "Users own sessions" on learning_sessions for all using (auth.uid() = user_id);
create policy "Users own models" on model_cards for all using (auth.uid() = user_id);
create policy "Users own holdings" on holdings for all using (auth.uid() = user_id);
create policy "Users own theses" on theses for all using (auth.uid() = user_id);
create policy "Users own briefings" on investment_briefings for all using (auth.uid() = user_id);
create policy "Users own goals" on fitness_goals for all using (auth.uid() = user_id);
create policy "Users own logs" on fitness_logs for all using (auth.uid() = user_id);
create policy "Users own status" on fitness_status for all using (auth.uid() = user_id);
create policy "Users own conversations" on conversations for all using (auth.uid() = user_id);

-- ============================================
-- TRIGGER: Auto-create user record on signup
-- ============================================

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, role)
  values (new.id, new.email, 'viewer');
  return new;
end;
$$ language plpgsql security definer;

-- Trigger on auth.users
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
