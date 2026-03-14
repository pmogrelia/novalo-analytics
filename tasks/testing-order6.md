# Testing Specification: Order 6

**Order**: 6 (Background Jobs)  
**Tasks Covered**: task21-order6, task22-order6, task23-order6  
**Prerequisites**: Order 0-5 complete

---

## Overview

Order 6 implements the core background jobs for all three engines: cognitive packet generation, investment briefings, and fitness status. Testing verifies cron triggers work, LLM integration succeeds, and data is properly stored.

---

## Functional Requirements

### FR-001: Cognitive Background Job

| ID | Requirement |
|----|-------------|
| FR-001.1 | Cron triggers at 6 AM daily |
| FR-001.2 | Skips users without active books |
| FR-001.3 | Extracts content slice correctly |
| FR-001.4 | Generates valid challenge JSON |
| FR-001.5 | Creates session in database |
| FR-001.6 | Updates book position |
| FR-001.7 | Response processing generates feedback |

### FR-002: Investment Background Job

| ID | Requirement |
|----|-------------|
| FR-002.1 | Cron triggers at 7 AM weekdays |
| FR-002.2 | Skips weekends |
| FR-002.3 | Skips users without holdings |
| FR-002.4 | Fetches market data |
| FR-002.5 | Generates valid briefing JSON |
| FR-002.6 | Creates briefing in database |

### FR-003: Fitness Background Job

| ID | Requirement |
|----|-------------|
| FR-003.1 | Cron triggers at 6 AM daily |
| FR-003.2 | Skips users without goals |
| FR-003.3 | Fetches 14 days of logs |
| FR-003.4 | Generates valid status JSON |
| FR-003.5 | Creates status in database |

---

## Non-Functional Requirements

### NFR-001: Reliability

| ID | Requirement |
|----|-------------|
| NFR-001.1 | Functions handle timeouts via steps |
| NFR-001.2 | Failed steps can be retried |
| NFR-001.3 | No duplicate daily entries |

### NFR-002: Performance

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-002.1 | Cognitive packet generation | < 90 seconds |
| NFR-002.2 | Investment briefing generation | < 90 seconds |
| NFR-002.3 | Fitness status generation | < 60 seconds |

---

## Test Cases

### TC-001: Inngest Dev Server Connection

```bash
# Start both servers
npm run dev &
npm run dev:inngest &

# Wait for startup
sleep 5

# Open dashboard
open http://localhost:8288

# Expected: Dashboard shows all 7 functions:
# - cognitive-daily-packet
# - cognitive-process-response
# - investment-daily-briefing
# - investment-risk-alert
# - fitness-daily-status
# - fitness-reminder
# - system-test
```

### TC-002: Cognitive Packet - Manual Trigger

```typescript
// Requires: User with active book
// Setup:
import { booksDAL } from '@/lib/dal/cognitive';

await booksDAL.create(userId, {
  title: 'Test Book',
  author: 'Test Author',
  content: 'Sample content '.repeat(500), // ~1000 words
  totalWords: 1000,
});
await booksDAL.setActive(userId, bookId);

// Trigger via dashboard or API
// In Inngest dashboard, invoke cognitive-daily-packet

// Verify:
// 1. New session created in learning_sessions table
// 2. Book position updated
// 3. Session has challenges array
// 4. Session status is 'pending'
```

### TC-003: Cognitive Response Processing

```typescript
// Requires: Existing session from TC-002
import { triggerResponseProcessing } from '@/lib/inngest/triggers';

await triggerResponseProcessing(userId, sessionId, {
  0: 'This concept is about...',
  1: 'I would apply this by...',
  2: 'This fails when...',
});

// Wait for processing (check dashboard)

// Verify:
// 1. Session feedback field populated
// 2. Session modelCard field populated
// 3. Session status is 'completed'
// 4. New model_card entry created
```

### TC-004: Investment Briefing - Manual Trigger

```typescript
// Requires: User with holdings
import { holdingsDAL, thesesDAL } from '@/lib/dal/investment';

await holdingsDAL.upsert(userId, {
  symbol: 'AAPL',
  shares: 10,
  costBasis: 1500,
});

await thesesDAL.create(userId, {
  symbol: 'AAPL',
  thesis: 'Long for services growth',
});

// Trigger via dashboard
// Invoke investment-daily-briefing

// Verify:
// 1. New briefing created in investment_briefings table
// 2. Briefing has market_data populated
// 3. Briefing has analysis text
// 4. Briefing has risk_flags array
```

### TC-005: Investment - Weekend Skip

```typescript
// In the function code, verify weekend check:
const today = new Date();
const dayOfWeek = today.getDay();

// Manually set to weekend date to test skip logic
// Or check logs when function runs on weekend
```

### TC-006: Fitness Status - Manual Trigger

```typescript
// Requires: User with goals and logs
import { goalsDAL, logsDAL } from '@/lib/dal/fitness';

await goalsDAL.create(userId, {
  category: 'weight',
  metric: 'body_weight',
  targetValue: 175,
  targetUnit: 'lbs',
});

// Add some logs
await logsDAL.logWeight(userId, { value: 180, unit: 'lbs' });
await logsDAL.logSleep(userId, { duration: 7, quality: 'good' });
await logsDAL.logWorkout(userId, { type: 'strength', duration: 60 });

// Trigger via dashboard
// Invoke fitness-daily-status

// Verify:
// 1. New status created in fitness_status table
// 2. Status has analysis text
// 3. Status has on_track array
// 4. Status has adjustments array
```

### TC-007: Idempotency Check

```typescript
// Trigger the same function twice in one day
// Should skip on second run with "already exists" reason

// For cognitive:
await triggerCognitivePacket(userId);
// Wait for completion
await triggerCognitivePacket(userId);
// Second should return { success: false, reason: 'Session already exists' }

// Check learning_sessions - should only have ONE entry for today
```

### TC-008: Step Function Verification

```bash
# In Inngest dashboard, observe a run
# Each step should be visible:
# - get-users
# - process-user-xxx
# - (nested steps within)

# Verify steps can be viewed individually
# Failed steps should show error details
```

### TC-009: Notification Sending

```typescript
// Verify notification is attempted
// Check logs for notification send attempt
// Note: Actual push only works with valid subscription

// Expected log: "Failed to send notification" or "Notification sent"
// (depending on whether subscription exists)
```

### TC-010: LLM Response Validation

```typescript
// Verify Claude responses parse correctly
// Check that JSON output matches expected schema

// For cognitive challenges:
{
  concept_name: string,
  challenges: [
    { type: 'explain' | 'apply' | 'counter', question: string }
  ]
}

// For investment briefing:
{
  summary: string,
  analysis: string,
  risk_flags: [...],
  questions: [...],
  thesis_status: {...}
}

// For fitness status:
{
  summary: string,
  analysis: string,
  on_track: [...],
  adjustments: [...]
}
```

---

## Acceptance Criteria Checklist

### Task 21: Cognitive Job
- [ ] Cron configured for 6 AM
- [ ] Skips users without active books
- [ ] Extracts content slice correctly
- [ ] Generates valid challenges
- [ ] Creates session in database
- [ ] Updates book position
- [ ] Response processing works
- [ ] Model card created
- [ ] Notification attempted

### Task 22: Investment Job
- [ ] Cron configured for 7 AM weekdays
- [ ] Skips weekends
- [ ] Skips users without holdings
- [ ] Fetches market data
- [ ] Handles market data failures
- [ ] Generates valid briefing
- [ ] Creates briefing in database
- [ ] Notification attempted

### Task 23: Fitness Job
- [ ] Cron configured for 6 AM
- [ ] Skips users without goals
- [ ] Fetches 14 days of logs
- [ ] Formats logs correctly
- [ ] Generates valid status
- [ ] Creates status in database
- [ ] Notification attempted

---

## Order Completion Criteria

**Order 6 is COMPLETE when:**

1. All acceptance criteria above are checked
2. All 7 functions visible in Inngest dashboard
3. Manual triggers work for all functions
4. Database entries created correctly
5. No duplicate entries on re-runs
6. Logs show appropriate skip reasons

---

## Integration Test

Run full integration test:

```typescript
// scripts/test-background-jobs.ts
import { triggerCognitivePacket, triggerInvestmentBriefing, triggerFitnessStatus } from '@/lib/inngest/triggers';

async function testAllJobs(userId: string) {
  console.log('Testing all background jobs...');
  
  // Setup data first (books, holdings, goals)
  // ... (see individual test cases)
  
  // Trigger all jobs
  await triggerCognitivePacket(userId);
  await triggerInvestmentBriefing(userId);
  await triggerFitnessStatus(userId);
  
  // Wait for processing
  console.log('Jobs triggered. Check Inngest dashboard for status.');
  console.log('http://localhost:8288');
}
```

---

## Environment Requirements

```bash
# Required
ANTHROPIC_API_KEY=sk-ant-xxx
ALPHA_VANTAGE_API_KEY=xxx

# For Inngest local dev
INNGEST_SIGNING_KEY=local-dev
INNGEST_EVENT_KEY=local-dev
```

---

## Cleanup After Testing

```sql
-- Remove test entries
DELETE FROM learning_sessions WHERE concept_name LIKE 'Test%';
DELETE FROM investment_briefings WHERE created_at > NOW() - INTERVAL '1 day';
DELETE FROM fitness_status WHERE created_at > NOW() - INTERVAL '1 day';
DELETE FROM books WHERE title = 'Test Book';
DELETE FROM holdings WHERE notes LIKE '%test%';
DELETE FROM fitness_goals WHERE metric = 'body_weight';
```

---

## Dependencies for Next Order

Order 7 (API Routes) depends on:

1. ✓ Background jobs working (Order 6)
2. ✓ DAL operations working (Order 4)
3. ✓ Authentication working (Order 3)
4. ✓ Inngest triggers available (Order 6)
