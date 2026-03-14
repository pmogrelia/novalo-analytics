# Testing Specification: Order 4

**Order**: 4 (Data Access Layer)  
**Tasks Covered**: task14-order4 (merged DAL - all engines)  
**Prerequisites**: Order 3 complete (auth working)

---

## Overview

Order 4 creates the complete data access layer for all three engines plus shared conversations in a single task.

---

## Functional Requirements

| Module | Requirement | Test Method |
|--------|-------------|-------------|
| Cognitive | Books CRUD works | Direct function calls |
| Cognitive | Sessions CRUD works | Direct function calls |
| Cognitive | Model cards CRUD works | Direct function calls |
| Investment | Holdings CRUD works | Direct function calls |
| Investment | Theses CRUD works | Direct function calls |
| Investment | Briefings CRUD works | Direct function calls |
| Fitness | Goals CRUD works | Direct function calls |
| Fitness | Logs CRUD works | Direct function calls |
| Fitness | Status CRUD works | Direct function calls |
| Shared | Conversations CRUD works | Direct function calls |

---

## Test Cases

### TC-4.1: Cognitive DAL - Books

```typescript
import { booksDAL } from '@/lib/dal/cognitive';

// Test CRUD
const book = await booksDAL.create(userId, { title: 'Test', content: 'abc def', totalWords: 2 });
expect(book.id).toBeDefined();

const found = await booksDAL.getById(userId, book.id);
expect(found?.title).toBe('Test');

await booksDAL.setActive(userId, book.id);
const active = await booksDAL.getActive(userId);
expect(active?.id).toBe(book.id);

await booksDAL.delete(userId, book.id);
```

### TC-4.2: Cognitive DAL - Sessions

```typescript
import { sessionsDAL } from '@/lib/dal/cognitive';

const session = await sessionsDAL.create(userId, {
  bookId,
  conceptName: 'Test Concept',
  contentSlice: 'Test content',
  challenges: [{ type: 'explain', question: 'Test?' }],
});
expect(session.status).toBe('pending');

const today = await sessionsDAL.getToday(userId);
expect(today?.id).toBe(session.id);

const stats = await sessionsDAL.getStats(userId);
expect(stats.total).toBeGreaterThanOrEqual(1);
```

### TC-4.3: Investment DAL - Holdings

```typescript
import { holdingsDAL } from '@/lib/dal/investment';

const holding = await holdingsDAL.upsert(userId, { symbol: 'AAPL', shares: 10 });
expect(holding.symbol).toBe('AAPL');

const found = await holdingsDAL.getBySymbol(userId, 'AAPL');
expect(found?.shares).toBe('10');

const symbols = await holdingsDAL.getSymbols(userId);
expect(symbols).toContain('AAPL');
```

### TC-4.4: Fitness DAL - Logs

```typescript
import { logsDAL } from '@/lib/dal/fitness';

const log = await logsDAL.upsert(userId, {
  logType: 'weight',
  data: { value: 175, unit: 'lbs' },
});
expect(log.logType).toBe('weight');

const today = await logsDAL.getToday(userId);
expect(today.length).toBeGreaterThanOrEqual(1);
```

### TC-4.5: Conversations DAL

```typescript
import { conversationsDAL } from '@/lib/dal';

const convo = await conversationsDAL.getOrCreate(userId, 'cognitive');
expect(convo.engine).toBe('cognitive');

await conversationsDAL.addMessage(userId, convo.id, { role: 'user', content: 'Hello' });
const messages = await conversationsDAL.getRecentMessages(userId, convo.id);
expect(messages.length).toBe(1);
```

---

## Acceptance Criteria

- [ ] All DAL modules export correctly
- [ ] All CRUD operations work
- [ ] All queries scoped to user
- [ ] Upsert patterns work correctly
- [ ] Stats calculations are accurate
- [ ] No TypeScript errors
- [ ] Imports resolve correctly

---

## Notes

- This is a single merged task with 4 modules
- Test each module independently
- RLS provides additional security at DB level
- Use real test user ID from authenticated session
