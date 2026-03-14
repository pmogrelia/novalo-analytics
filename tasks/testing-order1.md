# Testing Specification: Order 1

**Order**: 1 (Client Configuration)  
**Tasks Covered**: task4-order1, task5-order1, task6-order1, task7-order1  
**Prerequisites**: Order 0 complete

---

## Overview

Order 1 establishes all client configurations: Supabase, Drizzle ORM, Claude AI, and Inngest. All tasks can run in parallel. Testing verifies each client initializes correctly and can perform basic operations.

---

## Functional Requirements

### FR-001: Supabase Client

| ID | Requirement |
|----|-------------|
| FR-001.1 | Server client creates without error |
| FR-001.2 | Browser client creates without error |
| FR-001.3 | Admin client has service role access |
| FR-001.4 | Middleware refreshes sessions |
| FR-001.5 | Auth helpers return user/session |

### FR-002: Drizzle ORM

| ID | Requirement |
|----|-------------|
| FR-002.1 | Schema defines all 11 tables |
| FR-002.2 | Relations defined for all tables |
| FR-002.3 | Type inference works (autocomplete) |
| FR-002.4 | drizzle.config.ts is valid |
| FR-002.5 | Migration scripts added to package.json |

### FR-003: Claude Client

| ID | Requirement |
|----|-------------|
| FR-003.1 | `chat()` returns content and usage |
| FR-003.2 | `chatJSON()` parses JSON correctly |
| FR-003.3 | `streamChat()` returns stream |
| FR-003.4 | Vercel AI SDK integration works |
| FR-003.5 | Prompt loader reads YAML files |

### FR-004: Inngest

| ID | Requirement |
|----|-------------|
| FR-004.1 | Client initializes with typed events |
| FR-004.2 | API route handles webhooks |
| FR-004.3 | Functions register correctly |
| FR-004.4 | Event sending works |
| FR-004.5 | Dev server connects |

---

## Non-Functional Requirements

### NFR-001: Type Safety

| ID | Requirement |
|----|-------------|
| NFR-001.1 | All clients have full TypeScript types |
| NFR-001.2 | No `any` types in exports |
| NFR-001.3 | IDE autocomplete works |

### NFR-002: Security

| ID | Requirement |
|----|-------------|
| NFR-002.1 | Service role key not exposed client-side |
| NFR-002.2 | API keys not logged |
| NFR-002.3 | Admin client only used server-side |

### NFR-003: Error Handling

| ID | Requirement |
|----|-------------|
| NFR-003.1 | Missing env vars produce clear errors |
| NFR-003.2 | API errors have helpful messages |
| NFR-003.3 | Connection failures are caught |

---

## Test Cases

### TC-001: Supabase Server Client

```typescript
// Test file: scripts/test-supabase-server.ts
import { createServerClient } from '@/lib/supabase/server';

async function test() {
  try {
    const supabase = await createServerClient();
    const { data, error } = await supabase.auth.getUser();
    
    if (error && error.message !== 'Auth session missing!') {
      throw error;
    }
    
    console.log('✓ Server client created');
    console.log('User:', data.user?.email ?? 'Not authenticated (expected)');
  } catch (e) {
    console.error('✗ Server client failed:', e);
    process.exit(1);
  }
}

test();
```

### TC-002: Supabase Browser Client

```tsx
// Test in browser: app/test-supabase/page.tsx
'use client';

import { getSupabaseClient } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';

export default function TestSupabase() {
  const [status, setStatus] = useState('Testing...');

  useEffect(() => {
    const supabase = getSupabaseClient();
    supabase.auth.getUser().then(({ data, error }) => {
      if (error && error.message !== 'Auth session missing!') {
        setStatus(`Error: ${error.message}`);
      } else {
        setStatus(`✓ Client works. User: ${data.user?.email ?? 'Not authenticated'}`);
      }
    });
  }, []);

  return <div className="p-4">{status}</div>;
}

// Visit http://localhost:3000/test-supabase
// Expected: "✓ Client works. User: Not authenticated"
```

### TC-003: Drizzle Schema Types

```typescript
// Test file: scripts/test-drizzle-types.ts
import { db, schema } from '@/db';
import type { User, Book, LearningSession } from '@/db/types';

// These should compile without errors
type TestUser = User;
type TestBook = Book;
type TestSession = LearningSession;

// Test that schema exports all tables
const tables = [
  schema.users,
  schema.books,
  schema.learningSessions,
  schema.modelCards,
  schema.holdings,
  schema.theses,
  schema.investmentBriefings,
  schema.fitnessGoals,
  schema.fitnessLogs,
  schema.fitnessStatus,
  schema.conversations,
];

console.log(`✓ ${tables.length} tables defined in schema`);
console.log('Table names:', tables.map(t => t._.name));
```

### TC-004: Claude Chat

```typescript
// Test file: scripts/test-claude.ts
import { chat, chatJSON, CLAUDE_MODEL } from '@/lib/claude';

async function test() {
  console.log('Testing Claude client...');
  console.log('Model:', CLAUDE_MODEL);

  // Test basic chat
  try {
    const response = await chat({
      system: 'You are a helpful assistant. Be very brief.',
      messages: [{ role: 'user', content: 'Say "test passed" and nothing else.' }],
      maxTokens: 50,
    });

    console.log('✓ Basic chat works');
    console.log('Response:', response.content);
    console.log('Tokens:', response.usage);
  } catch (e) {
    console.error('✗ Basic chat failed:', e);
    process.exit(1);
  }

  // Test JSON chat
  try {
    const response = await chatJSON<{ status: string }>({
      system: 'Respond only with JSON. No markdown, no explanation.',
      messages: [{ role: 'user', content: 'Return: {"status": "ok"}' }],
      maxTokens: 50,
    });

    console.log('✓ JSON chat works');
    console.log('Parsed:', response.data);
  } catch (e) {
    console.error('✗ JSON chat failed:', e);
    process.exit(1);
  }

  console.log('\n✓ All Claude tests passed');
}

test();
```

### TC-005: Inngest Registration

```bash
# Start both servers
npm run dev &
npm run dev:inngest &

# Wait for startup
sleep 5

# Check Inngest dashboard
open http://localhost:8288

# Expected: Dashboard shows 5 registered functions
```

### TC-006: Inngest Event Send

```typescript
// Test API route: app/api/test-inngest/route.ts
import { system } from '@/lib/inngest';
import { NextResponse } from 'next/server';

export async function POST() {
  try {
    await system.test('Integration test message');
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

// Test:
// curl -X POST http://localhost:3000/api/test-inngest
// Expected: {"success": true}
// Check Inngest dashboard for event
```

### TC-007: Prompt Loader

```typescript
// Test file: scripts/test-prompts.ts
import { loadPrompt, renderPrompt, getPrompt } from '@/lib/prompts';

// Create a test prompt file first:
// prompts/test/sample.yaml
/*
name: sample
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.7
system_prompt: |
  You are {{role}}.
user_prompt_template: |
  Process this: {{input}}
*/

async function test() {
  try {
    // Test render
    const rendered = renderPrompt(
      'Hello {{name}}, you are a {{role}}.',
      { name: 'Alice', role: 'tester' }
    );
    console.log('✓ Render:', rendered);

    // Test load (will fail without actual file)
    // const config = loadPrompt('test', 'sample');
    // console.log('✓ Load:', config.name);
  } catch (e) {
    console.log('Note: Prompt file loading requires actual YAML files');
  }
}

test();
```

### TC-008: Type Exports

```typescript
// Verify all types export correctly
import type {
  // Supabase
  Database,
} from '@/db/types';

import type {
  // Drizzle
  User, NewUser,
  Book, NewBook,
  LearningSession, NewLearningSession,
  ModelCard, NewModelCard,
  Holding, NewHolding,
  Thesis, NewThesis,
  InvestmentBriefing, NewInvestmentBriefing,
  FitnessGoal, NewFitnessGoal,
  FitnessLog, NewFitnessLog,
  FitnessStatusRecord, NewFitnessStatus,
  Conversation, NewConversation,
  // Enums
  Engine, BookStatus, SessionStatus,
} from '@/db/types';

import type {
  // Claude
  Message, ChatParams, ChatResponse,
} from '@/lib/claude';

import type {
  // Inngest
  Events, EventData,
} from '@/lib/inngest';

console.log('✓ All types import successfully');
```

---

## Acceptance Criteria Checklist

### Task 4: Supabase Client
- [ ] Server client creates in Server Components
- [ ] Browser client creates in Client Components
- [ ] Admin client available with service role
- [ ] Middleware refreshes sessions
- [ ] Auth helpers (getUser, requireUser) work
- [ ] No service role key exposed client-side

### Task 5: Drizzle ORM
- [ ] All 11 tables defined in schema
- [ ] Relations defined for all tables
- [ ] Type exports for all entities
- [ ] drizzle.config.ts valid
- [ ] Migration scripts in package.json
- [ ] IDE autocomplete works for schema

### Task 6: Claude Client
- [ ] `chat()` returns content and usage
- [ ] `chatJSON()` parses responses
- [ ] `streamChat()` returns stream object
- [ ] Vercel AI SDK helper works
- [ ] Prompt loader ready (YAML parsing)
- [ ] Error messages are helpful

### Task 7: Inngest
- [ ] Client created with typed events
- [ ] API route responds to webhooks
- [ ] All 5 functions registered
- [ ] Dev server connects successfully
- [ ] Event sending works
- [ ] Dev dashboard accessible

---

## Order Completion Criteria

**Order 1 is COMPLETE when:**

1. All acceptance criteria above are checked
2. `npx tsc --noEmit` passes
3. No console errors on dev server start
4. All test scripts pass
5. Inngest dev dashboard shows all functions

---

## Environment Setup Required

Before running tests, ensure `.env.local` has:

```bash
# Required for Supabase tests
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx
SUPABASE_SERVICE_ROLE_KEY=xxx

# Required for Claude tests
ANTHROPIC_API_KEY=sk-ant-xxx

# Required for Drizzle (if testing DB connection)
DATABASE_URL=postgresql://xxx

# Inngest (any values work for local dev)
INNGEST_SIGNING_KEY=local-dev
INNGEST_EVENT_KEY=local-dev
```

---

## Cleanup After Testing

```bash
# Remove test files
rm -rf app/test-supabase
rm -rf app/api/test-inngest
rm -rf scripts/test-*.ts
rm -rf prompts/test
```

---

## Dependencies for Next Order

Order 2 (Database Layer) depends on:

1. ✓ Drizzle schema defined (task5-order1)
2. ✓ Supabase connection ready (task4-order1)
3. ✓ DATABASE_URL in environment (task3-order0)
4. ✓ Migration scripts available (task5-order1)
