# Testing Specification: Order 2

**Order**: 2 (Database Layer)  
**Tasks Covered**: task8-order2, task9-order2, task10-order2  
**Prerequisites**: Order 0 & 1 complete, Supabase project created

---

## Overview

Order 2 establishes the complete database layer: schema migration, RLS policies, and TypeScript types. Testing verifies the database is correctly configured and secure.

---

## Functional Requirements

### FR-001: Schema Migration

| ID | Requirement |
|----|-------------|
| FR-001.1 | All 11 tables exist in database |
| FR-001.2 | Foreign key relationships work |
| FR-001.3 | Unique constraints enforced |
| FR-001.4 | Check constraints work (status enums) |
| FR-001.5 | All indexes created |

### FR-002: Row Level Security

| ID | Requirement |
|----|-------------|
| FR-002.1 | RLS enabled on all tables |
| FR-002.2 | Users can only SELECT own rows |
| FR-002.3 | Users can only INSERT own rows |
| FR-002.4 | Users can only UPDATE own rows |
| FR-002.5 | Users can only DELETE own rows |
| FR-002.6 | Service role bypasses RLS |

### FR-003: TypeScript Types

| ID | Requirement |
|----|-------------|
| FR-003.1 | Entity types for all tables |
| FR-003.2 | JSON column types defined |
| FR-003.3 | Enum types available |
| FR-003.4 | Type guards work |
| FR-003.5 | IDE autocomplete functional |

---

## Non-Functional Requirements

### NFR-001: Performance

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-001.1 | Simple query response | < 100ms |
| NFR-001.2 | Index-backed queries | Uses index |
| NFR-001.3 | RLS overhead | < 10ms additional |

### NFR-002: Security

| ID | Requirement |
|----|-------------|
| NFR-002.1 | No cross-user data access |
| NFR-002.2 | Can't insert for other users |
| NFR-002.3 | Can't bypass RLS with anon key |

### NFR-003: Data Integrity

| ID | Requirement |
|----|-------------|
| NFR-003.1 | Foreign keys cascade correctly |
| NFR-003.2 | Unique constraints prevent duplicates |
| NFR-003.3 | Check constraints reject invalid values |

---

## Test Cases

### TC-001: Verify All Tables Exist

```sql
-- Run in Supabase SQL Editor
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- Expected output (11 tables):
-- books
-- conversations
-- fitness_goals
-- fitness_logs
-- fitness_status
-- holdings
-- investment_briefings
-- learning_sessions
-- model_cards
-- theses
-- users
```

### TC-002: Verify Foreign Keys

```sql
-- Check foreign key relationships
SELECT
  tc.table_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
ORDER BY tc.table_name;

-- Expected: All user_id columns reference users(id)
```

### TC-003: Verify RLS Enabled

```sql
-- Check RLS status
SELECT 
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Expected: rowsecurity = true for all tables
```

### TC-004: Verify Policies Exist

```sql
-- List all RLS policies
SELECT 
  tablename,
  policyname,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;

-- Expected: 4 policies per table (SELECT, INSERT, UPDATE, DELETE)
-- Exception: users table may have fewer
```

### TC-005: Test RLS - User Isolation

```typescript
// Test that users can only see their own data
// Run with authenticated Supabase client

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

async function testUserIsolation() {
  // First, create test data with admin (bypasses RLS)
  const testUserId1 = 'test-user-1';
  const testUserId2 = 'test-user-2';
  
  await supabaseAdmin.from('books').insert([
    { user_id: testUserId1, title: 'User 1 Book', content: 'Test', total_words: 100 },
    { user_id: testUserId2, title: 'User 2 Book', content: 'Test', total_words: 100 },
  ]);
  
  // Now query as User 1 (would need actual auth session)
  // User 1 should only see their own book
  
  // Cleanup
  await supabaseAdmin.from('books').delete().in('user_id', [testUserId1, testUserId2]);
}
```

### TC-006: Test RLS - Insert Restriction

```typescript
// Test that users can't insert rows for other users
async function testInsertRestriction() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    console.log('No authenticated user - skipping test');
    return;
  }
  
  // Try to insert with different user_id
  const { error } = await supabase.from('books').insert({
    user_id: 'different-user-id',  // Not the authenticated user
    title: 'Test Book',
    content: 'Test',
    total_words: 100,
  });
  
  if (error?.message.includes('row-level security')) {
    console.log('✓ Insert restriction works');
  } else {
    console.error('✗ Insert restriction failed - should have been blocked');
  }
}
```

### TC-007: Test Service Role Bypass

```typescript
// Test that service role bypasses RLS
import { supabaseAdmin } from '@/lib/supabase/admin';

async function testServiceRoleBypass() {
  // Service role should see all data
  const { data, error } = await supabaseAdmin
    .from('books')
    .select('*');
  
  if (error) {
    console.error('✗ Service role query failed:', error);
  } else {
    console.log('✓ Service role can query all data');
    console.log(`Found ${data.length} books`);
  }
}
```

### TC-008: Test Unique Constraints

```sql
-- Test unique constraint on books (user_id, session_date)
-- This should fail on second insert
INSERT INTO learning_sessions (user_id, book_id, session_date, concept_name, content_slice, challenges)
VALUES ('test-user', 'test-book', '2026-01-28', 'Test', 'Test', '[]');

-- Same user, same date should fail
INSERT INTO learning_sessions (user_id, book_id, session_date, concept_name, content_slice, challenges)
VALUES ('test-user', 'test-book', '2026-01-28', 'Test 2', 'Test 2', '[]');

-- Expected: ERROR: duplicate key value violates unique constraint
```

### TC-009: Test Check Constraints

```sql
-- Test check constraint on books.status
INSERT INTO books (user_id, title, content, total_words, status)
VALUES ('test-user', 'Test', 'Test', 100, 'invalid_status');

-- Expected: ERROR: new row for relation "books" violates check constraint

-- Valid status should work
INSERT INTO books (user_id, title, content, total_words, status)
VALUES ('test-user', 'Test', 'Test', 100, 'active');
-- Expected: Success
```

### TC-010: Test Cascade Delete

```sql
-- Test that deleting a user cascades to their books
-- First, create test user and book
INSERT INTO users (id, email) VALUES ('cascade-test', 'cascade@test.com');
INSERT INTO books (user_id, title, content, total_words) 
VALUES ('cascade-test', 'Test', 'Test', 100);

-- Delete user
DELETE FROM users WHERE id = 'cascade-test';

-- Check that book was deleted
SELECT * FROM books WHERE user_id = 'cascade-test';
-- Expected: Empty result
```

### TC-011: Verify Types Compile

```typescript
// scripts/test-types.ts
import { db, schema } from '@/db';
import type {
  User, Book, LearningSession, ModelCard,
  Holding, Thesis, InvestmentBriefing,
  FitnessGoal, FitnessLog, FitnessStatusRecord,
  Conversation,
  Challenge, Message, WorkoutData,
  Engine, BookStatus, LogType,
} from '@/db/types';

// These should all compile without errors
const testChallenge: Challenge = {
  type: 'explain',
  question: 'Test question',
};

const testMessage: Message = {
  role: 'user',
  content: 'Test message',
};

const testEngine: Engine = 'cognitive';
const testStatus: BookStatus = 'active';
const testLogType: LogType = 'workout';

console.log('✓ All types compile correctly');
```

### TC-012: Test Type Guards

```typescript
import { isChallenge, isMessage, isValidEngine, isValidLogType } from '@/db/types';

// Valid cases
console.log(isChallenge({ type: 'explain', question: 'Test' })); // true
console.log(isMessage({ role: 'user', content: 'Test' })); // true
console.log(isValidEngine('cognitive')); // true
console.log(isValidLogType('workout')); // true

// Invalid cases
console.log(isChallenge({ type: 'invalid', question: 'Test' })); // false
console.log(isMessage({ role: 'invalid', content: 'Test' })); // false
console.log(isValidEngine('invalid')); // false
console.log(isValidLogType('invalid')); // false
```

---

## Acceptance Criteria Checklist

### Task 8: Schema Migration
- [ ] All 11 tables created
- [ ] Foreign keys established (user_id references)
- [ ] Unique constraints work (user_id + date combinations)
- [ ] Check constraints work (status enums)
- [ ] All indexes created
- [ ] Cascade delete works

### Task 9: RLS Policies
- [ ] RLS enabled on all tables
- [ ] SELECT policies work
- [ ] INSERT policies work (with check)
- [ ] UPDATE policies work
- [ ] DELETE policies work
- [ ] Service role bypasses RLS
- [ ] No cross-user data leakage

### Task 10: TypeScript Types
- [ ] All entity types export (Select + Insert variants)
- [ ] JSON column types defined
- [ ] Enum types defined
- [ ] Type guards work
- [ ] Utility types available
- [ ] Types match database schema

---

## Order Completion Criteria

**Order 2 is COMPLETE when:**

1. All acceptance criteria above are checked
2. `npx tsc --noEmit` passes
3. All 11 tables verified in database
4. RLS policies verified (44 policies total)
5. SQL queries demonstrate isolation

---

## Manual Testing Checklist

Run in Supabase SQL Editor:

```sql
-- 1. Count tables
SELECT COUNT(*) as table_count 
FROM information_schema.tables 
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
-- Expected: 11

-- 2. Count RLS policies
SELECT COUNT(*) as policy_count 
FROM pg_policies 
WHERE schemaname = 'public';
-- Expected: ~44 (4 per table, some exceptions)

-- 3. Count indexes
SELECT COUNT(*) as index_count 
FROM pg_indexes 
WHERE schemaname = 'public';
-- Expected: ~20+ (includes primary keys)

-- 4. Verify RLS enabled
SELECT COUNT(*) as rls_enabled
FROM pg_tables 
WHERE schemaname = 'public' AND rowsecurity = true;
-- Expected: 11
```

---

## Cleanup After Testing

```sql
-- Remove test data
DELETE FROM books WHERE title LIKE 'Test%';
DELETE FROM users WHERE email LIKE '%test%';
```

---

## Dependencies for Next Order

Order 3 (Authentication) depends on:

1. ✓ `users` table exists (task8-order2)
2. ✓ RLS policies on `users` table (task9-order2)
3. ✓ User types defined (task10-order2)
4. ✓ Supabase client configured (task4-order1)
