# Task 9: Row Level Security Policies

**Order**: 2 (Database Layer)  
**Parallel With**: task8-order2, task10-order2  
**Dependencies**: Order 1 complete, Tables exist (task8-order2 may run first)  
**Estimated Complexity**: Medium

---

## Objective

Implement Row Level Security (RLS) policies for all tables to ensure users can only access their own data. This is critical for data isolation in a multi-user environment (future-proofing) and required by Supabase best practices.

---

## Requirements

### Functional Requirements

1. RLS enabled on all user-data tables
2. Users can only SELECT their own rows
3. Users can only INSERT rows with their own user_id
4. Users can only UPDATE their own rows
5. Users can only DELETE their own rows
6. Service role bypasses RLS (for Inngest)

### Non-Functional Requirements

1. Policies are performant (use indexes)
2. Clear policy naming convention
3. No data leakage between users

---

## Implementation Steps

### Step 1: Enable RLS on All Tables

Run in Supabase SQL Editor or via migration:

```sql
-- ============================================
-- ENABLE ROW LEVEL SECURITY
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
```

### Step 2: Create Users Table Policies

```sql
-- ============================================
-- USERS TABLE POLICIES
-- ============================================

-- Users can read their own record
create policy "users_select_own"
  on users for select
  using (auth.uid() = id);

-- Users can update their own record
create policy "users_update_own"
  on users for update
  using (auth.uid() = id);

-- Note: INSERT handled by Supabase Auth trigger
-- Note: DELETE typically not allowed for users table
```

### Step 3: Create Cognitive Engine Policies

```sql
-- ============================================
-- BOOKS TABLE POLICIES
-- ============================================

create policy "books_select_own"
  on books for select
  using (auth.uid() = user_id);

create policy "books_insert_own"
  on books for insert
  with check (auth.uid() = user_id);

create policy "books_update_own"
  on books for update
  using (auth.uid() = user_id);

create policy "books_delete_own"
  on books for delete
  using (auth.uid() = user_id);

-- ============================================
-- LEARNING_SESSIONS TABLE POLICIES
-- ============================================

create policy "sessions_select_own"
  on learning_sessions for select
  using (auth.uid() = user_id);

create policy "sessions_insert_own"
  on learning_sessions for insert
  with check (auth.uid() = user_id);

create policy "sessions_update_own"
  on learning_sessions for update
  using (auth.uid() = user_id);

create policy "sessions_delete_own"
  on learning_sessions for delete
  using (auth.uid() = user_id);

-- ============================================
-- MODEL_CARDS TABLE POLICIES
-- ============================================

create policy "model_cards_select_own"
  on model_cards for select
  using (auth.uid() = user_id);

create policy "model_cards_insert_own"
  on model_cards for insert
  with check (auth.uid() = user_id);

create policy "model_cards_update_own"
  on model_cards for update
  using (auth.uid() = user_id);

create policy "model_cards_delete_own"
  on model_cards for delete
  using (auth.uid() = user_id);
```

### Step 4: Create Investment Engine Policies

```sql
-- ============================================
-- HOLDINGS TABLE POLICIES
-- ============================================

create policy "holdings_select_own"
  on holdings for select
  using (auth.uid() = user_id);

create policy "holdings_insert_own"
  on holdings for insert
  with check (auth.uid() = user_id);

create policy "holdings_update_own"
  on holdings for update
  using (auth.uid() = user_id);

create policy "holdings_delete_own"
  on holdings for delete
  using (auth.uid() = user_id);

-- ============================================
-- THESES TABLE POLICIES
-- ============================================

create policy "theses_select_own"
  on theses for select
  using (auth.uid() = user_id);

create policy "theses_insert_own"
  on theses for insert
  with check (auth.uid() = user_id);

create policy "theses_update_own"
  on theses for update
  using (auth.uid() = user_id);

create policy "theses_delete_own"
  on theses for delete
  using (auth.uid() = user_id);

-- ============================================
-- INVESTMENT_BRIEFINGS TABLE POLICIES
-- ============================================

create policy "briefings_select_own"
  on investment_briefings for select
  using (auth.uid() = user_id);

create policy "briefings_insert_own"
  on investment_briefings for insert
  with check (auth.uid() = user_id);

create policy "briefings_update_own"
  on investment_briefings for update
  using (auth.uid() = user_id);

create policy "briefings_delete_own"
  on investment_briefings for delete
  using (auth.uid() = user_id);
```

### Step 5: Create Fitness Engine Policies

```sql
-- ============================================
-- FITNESS_GOALS TABLE POLICIES
-- ============================================

create policy "goals_select_own"
  on fitness_goals for select
  using (auth.uid() = user_id);

create policy "goals_insert_own"
  on fitness_goals for insert
  with check (auth.uid() = user_id);

create policy "goals_update_own"
  on fitness_goals for update
  using (auth.uid() = user_id);

create policy "goals_delete_own"
  on fitness_goals for delete
  using (auth.uid() = user_id);

-- ============================================
-- FITNESS_LOGS TABLE POLICIES
-- ============================================

create policy "logs_select_own"
  on fitness_logs for select
  using (auth.uid() = user_id);

create policy "logs_insert_own"
  on fitness_logs for insert
  with check (auth.uid() = user_id);

create policy "logs_update_own"
  on fitness_logs for update
  using (auth.uid() = user_id);

create policy "logs_delete_own"
  on fitness_logs for delete
  using (auth.uid() = user_id);

-- ============================================
-- FITNESS_STATUS TABLE POLICIES
-- ============================================

create policy "status_select_own"
  on fitness_status for select
  using (auth.uid() = user_id);

create policy "status_insert_own"
  on fitness_status for insert
  with check (auth.uid() = user_id);

create policy "status_update_own"
  on fitness_status for update
  using (auth.uid() = user_id);

create policy "status_delete_own"
  on fitness_status for delete
  using (auth.uid() = user_id);
```

### Step 6: Create Shared Table Policies

```sql
-- ============================================
-- CONVERSATIONS TABLE POLICIES
-- ============================================

create policy "conversations_select_own"
  on conversations for select
  using (auth.uid() = user_id);

create policy "conversations_insert_own"
  on conversations for insert
  with check (auth.uid() = user_id);

create policy "conversations_update_own"
  on conversations for update
  using (auth.uid() = user_id);

create policy "conversations_delete_own"
  on conversations for delete
  using (auth.uid() = user_id);
```

### Step 7: Create Migration File

Create `db/migrations/manual/002_rls_policies.sql` with all the above SQL combined.

### Step 8: Verify RLS is Enabled

```sql
-- Check RLS status for all tables
SELECT 
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
```

Expected: All tables should show `rowsecurity = true`.

### Step 9: Verify Policies Created

```sql
-- List all policies
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;
```

---

## Output Files

| File | Purpose |
|------|---------|
| `db/migrations/manual/002_rls_policies.sql` | RLS migration |

---

## Verification

### Test RLS with Authenticated User

```typescript
// Test with Supabase client (anon key - RLS enforced)
import { createServerSupabaseClient } from '@/lib/supabase/server';

async function testRLS() {
  const supabase = await createServerSupabaseClient();
  
  // This should only return the current user's books
  const { data, error } = await supabase
    .from('books')
    .select('*');
  
  console.log('Books (should be empty or user-specific):', data);
  console.log('Error:', error);
}
```

### Test RLS Bypass with Service Role

```typescript
// Test with service role client (RLS bypassed)
import { supabaseAdmin } from '@/lib/supabase/admin';

async function testAdminAccess() {
  // This will return ALL books (bypasses RLS)
  const { data, error } = await supabaseAdmin
    .from('books')
    .select('*');
  
  console.log('All books (admin):', data);
}
```

### Test Insert Restriction

```typescript
// Try to insert with wrong user_id (should fail)
async function testInsertRestriction() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  // This should fail - trying to insert for different user
  const { error } = await supabase
    .from('books')
    .insert({
      user_id: 'some-other-user-id',  // Not the authenticated user
      title: 'Test',
      content: 'Test content',
      total_words: 100,
    });
  
  console.log('Insert error (expected):', error);
  // Expected: "new row violates row-level security policy"
}
```

---

## Acceptance Criteria

- [ ] RLS enabled on all 11 tables
- [ ] SELECT policies work (users see only their data)
- [ ] INSERT policies work (can only insert with own user_id)
- [ ] UPDATE policies work (can only update own rows)
- [ ] DELETE policies work (can only delete own rows)
- [ ] Service role client bypasses RLS
- [ ] Policy names follow consistent convention

---

## Notes

- RLS policies use `auth.uid()` which comes from Supabase Auth
- Service role key bypasses RLS - use only in server-side code
- The `users` table INSERT is handled by Supabase Auth triggers
- RLS is enforced on anon key and authenticated users
- For Inngest functions, use `supabaseAdmin` (service role)
- Policies are additive - if any policy allows, access is granted
