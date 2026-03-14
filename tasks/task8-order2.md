# Task 8: Database Schema Migration

**Order**: 2 (Database Layer)  
**Parallel With**: task9-order2, task10-order2  
**Dependencies**: Order 1 complete (Drizzle configured, Supabase ready)  
**Estimated Complexity**: Medium

---

## Objective

Apply the database schema migration to create all 11 tables in Supabase Postgres, matching the exact specification from COMPREHENSIVE_PRODUCT_SPEC.md.

---

## Requirements

### Functional Requirements

1. All 11 tables created in Supabase
2. All constraints (unique, check) applied
3. All indexes created
4. Foreign key relationships established
5. Migration is repeatable/reversible

### Non-Functional Requirements

1. Migration completes without errors
2. Schema matches spec exactly
3. Can rollback if needed

---

## Implementation Steps

### Step 1: Verify Environment

```bash
# Ensure DATABASE_URL is set
echo $DATABASE_URL

# Should output: postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres
```

### Step 2: Generate Migration from Schema

The schema is already defined in `db/schema.ts` (from task5-order1). Generate migration:

```bash
npm run db:generate
```

This creates a migration file in `db/migrations/`.

### Step 3: Review Generated Migration

Check `db/migrations/0000_*.sql` to ensure it contains:

```sql
-- Expected tables (verify all are present):
-- 1. users
-- 2. books
-- 3. learning_sessions
-- 4. model_cards
-- 5. holdings
-- 6. theses
-- 7. investment_briefings
-- 8. fitness_goals
-- 9. fitness_logs
-- 10. fitness_status
-- 11. conversations
```

### Step 4: Alternative - Direct SQL Migration

If Drizzle migration doesn't capture all constraints, use direct SQL via Supabase Dashboard or a custom migration:

Create `db/migrations/manual/001_initial_schema.sql`:

```sql
-- ============================================
-- NOVALO DATABASE SCHEMA
-- From COMPREHENSIVE_PRODUCT_SPEC.md lines 395-601
-- ============================================

-- ============================================
-- CORE
-- ============================================

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  created_at timestamptz default now()
);

-- ============================================
-- COGNITIVE ENGINE (Mind)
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
```

### Step 5: Apply Migration

Option A - Using Drizzle:
```bash
npm run db:push
```

Option B - Using Supabase Dashboard:
1. Go to Supabase Dashboard > SQL Editor
2. Paste the SQL from Step 4
3. Run the query

Option C - Using psql:
```bash
psql $DATABASE_URL -f db/migrations/manual/001_initial_schema.sql
```

### Step 6: Verify Tables Created

```sql
-- Run in Supabase SQL Editor
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
```

Expected output:
```
books
conversations
fitness_goals
fitness_logs
fitness_status
holdings
investment_briefings
learning_sessions
model_cards
theses
users
```

### Step 7: Verify Indexes

```sql
SELECT indexname, tablename 
FROM pg_indexes 
WHERE schemaname = 'public'
ORDER BY tablename, indexname;
```

### Step 8: Create Drizzle Migration Record

Create `db/migrations/meta/_journal.json` (if using Drizzle):

```json
{
  "version": "6",
  "dialect": "postgresql",
  "entries": [
    {
      "idx": 0,
      "version": "6",
      "when": 1706400000000,
      "tag": "0000_initial_schema",
      "breakpoints": true
    }
  ]
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `db/migrations/0000_*.sql` | Drizzle-generated migration |
| `db/migrations/manual/001_initial_schema.sql` | Manual SQL backup |
| `db/migrations/meta/_journal.json` | Migration tracking |

---

## Verification

### Verify All Tables

```typescript
// scripts/verify-schema.ts
import { db, schema } from '@/db';

async function verify() {
  const tables = [
    { name: 'users', table: schema.users },
    { name: 'books', table: schema.books },
    { name: 'learning_sessions', table: schema.learningSessions },
    { name: 'model_cards', table: schema.modelCards },
    { name: 'holdings', table: schema.holdings },
    { name: 'theses', table: schema.theses },
    { name: 'investment_briefings', table: schema.investmentBriefings },
    { name: 'fitness_goals', table: schema.fitnessGoals },
    { name: 'fitness_logs', table: schema.fitnessLogs },
    { name: 'fitness_status', table: schema.fitnessStatus },
    { name: 'conversations', table: schema.conversations },
  ];

  console.log('Verifying schema...');

  for (const { name, table } of tables) {
    try {
      const result = await db.select().from(table).limit(1);
      console.log(`✓ ${name} - OK`);
    } catch (error) {
      console.error(`✗ ${name} - FAILED:`, error);
    }
  }

  console.log('\nSchema verification complete.');
}

verify();
```

### Verify Constraints

```sql
-- Check constraints
SELECT 
  tc.table_name, 
  tc.constraint_name, 
  tc.constraint_type
FROM information_schema.table_constraints tc
WHERE tc.table_schema = 'public'
ORDER BY tc.table_name, tc.constraint_type;
```

---

## Acceptance Criteria

- [ ] All 11 tables exist in database
- [ ] Foreign key relationships work (cascade delete)
- [ ] Unique constraints enforced
- [ ] Check constraints enforced (status enums)
- [ ] All indexes created
- [ ] Drizzle can query all tables
- [ ] Migration is documented/repeatable

---

## Notes

- RLS policies are handled in task9-order2 (separate concern)
- TypeScript types are generated in task10-order2
- Use `db:push` for development, `db:migrate` for production
- Always backup before running migrations on production
- The `users` table will be linked to Supabase Auth in Order 3
