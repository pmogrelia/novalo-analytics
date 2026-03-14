# Testing Specification: Order 7

**Order**: 7 (API Routes)  
**Tasks Covered**: task24-order7, task25-order7, task26-order7, task27-order7  
**Prerequisites**: Order 0-6 complete

---

## Overview

Order 7 implements all API routes for the application: streaming chat, cognitive engine, investment engine, and fitness engine endpoints. Testing verifies all CRUD operations work correctly with proper authentication.

---

## Functional Requirements

### FR-001: Chat API

| ID | Requirement |
|----|-------------|
| FR-001.1 | Streaming response works |
| FR-001.2 | All three engines supported |
| FR-001.3 | Context loaded per engine |
| FR-001.4 | Conversation history stored |
| FR-001.5 | Clear conversation works |

### FR-002: Cognitive API

| ID | Requirement |
|----|-------------|
| FR-002.1 | Get today's session |
| FR-002.2 | Submit responses triggers processing |
| FR-002.3 | Book upload works |
| FR-002.4 | Books list returns progress |
| FR-002.5 | Model card library searchable |

### FR-003: Investment API

| ID | Requirement |
|----|-------------|
| FR-003.1 | Holdings CRUD works |
| FR-003.2 | Theses CRUD works |
| FR-003.3 | Briefings accessible |
| FR-003.4 | Market data proxy works |

### FR-004: Fitness API

| ID | Requirement |
|----|-------------|
| FR-004.1 | Goals CRUD works |
| FR-004.2 | Logs CRUD works |
| FR-004.3 | Quick log convenience works |
| FR-004.4 | Status accessible |

---

## Non-Functional Requirements

### NFR-001: Security

| ID | Requirement |
|----|-------------|
| NFR-001.1 | All routes require authentication |
| NFR-001.2 | Users can only access own data |
| NFR-001.3 | No sensitive data in responses |

### NFR-002: Performance

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-002.1 | CRUD operations | < 200ms |
| NFR-002.2 | Chat first token | < 2s |
| NFR-002.3 | File upload | < 10s |

---

## Test Cases

### TC-001: Chat Streaming

```typescript
// Test streaming chat
async function testChatStreaming() {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      engine: 'cognitive',
      messages: [{ role: 'user', content: 'Hello, what are we learning today?' }],
    }),
  });

  // Verify streaming
  const reader = response.body?.getReader();
  const decoder = new TextDecoder();
  let fullText = '';

  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    fullText += decoder.decode(value);
  }

  console.log('Streamed response length:', fullText.length);
  // Expected: Response text > 0
}
```

### TC-002: Chat Authentication

```typescript
// Test without auth
async function testChatNoAuth() {
  // Clear cookies first
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      engine: 'cognitive',
      messages: [{ role: 'user', content: 'test' }],
    }),
    credentials: 'omit',
  });

  console.log('Status:', response.status);
  // Expected: 401
}
```

### TC-003: Cognitive Session

```typescript
// Test session endpoint
async function testCognitiveSession() {
  // Get today's session
  const response = await fetch('/api/cognitive/session');
  const data = await response.json();
  console.log('Session:', data.session ? 'exists' : 'null');
  
  // If session exists, test response submission
  if (data.session && data.session.status === 'pending') {
    const submitResponse = await fetch('/api/cognitive/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: data.session.id,
        responses: {
          0: 'My answer to question 1',
          1: 'My answer to question 2',
          2: 'My answer to question 3',
        },
      }),
    });
    console.log('Submit status:', submitResponse.ok);
  }
}
```

### TC-004: Book Upload

```typescript
// Test book upload
async function testBookUpload() {
  const content = 'This is a test book. '.repeat(500);
  const file = new File([content], 'test-book.txt', { type: 'text/plain' });
  
  const formData = new FormData();
  formData.append('file', file);
  formData.append('title', 'Test Book');
  formData.append('author', 'Test Author');
  
  const response = await fetch('/api/cognitive/upload', {
    method: 'POST',
    body: formData,
  });
  
  const data = await response.json();
  console.log('Upload result:', data);
  // Expected: { success: true, book: { id, title, totalWords } }
}
```

### TC-005: Holdings CRUD

```typescript
async function testHoldingsCRUD() {
  // Create
  const createRes = await fetch('/api/investment/holdings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      symbol: 'TEST',
      shares: 100,
      costBasis: 5000,
    }),
  });
  const { holding } = await createRes.json();
  console.log('Created:', holding.symbol);
  
  // Read
  const listRes = await fetch('/api/investment/holdings');
  const { holdings, summary } = await listRes.json();
  console.log('Holdings count:', holdings.length);
  
  // Delete
  await fetch(`/api/investment/holdings?id=${holding.id}`, { method: 'DELETE' });
  console.log('Deleted');
}
```

### TC-006: Fitness Quick Log

```typescript
async function testQuickLog() {
  // Log weight
  const weightRes = await fetch('/api/fitness/quick-log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'weight',
      value: 180,
      unit: 'lbs',
    }),
  });
  console.log('Weight log:', (await weightRes.json()).log);
  
  // Log steps
  const stepsRes = await fetch('/api/fitness/quick-log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'steps',
      count: 8500,
    }),
  });
  console.log('Steps log:', (await stepsRes.json()).log);
  
  // Check completion
  const todayRes = await fetch('/api/fitness/logs?today=true');
  const { completion } = await todayRes.json();
  console.log('Today completion:', completion);
}
```

### TC-007: API Error Handling

```typescript
async function testErrorHandling() {
  // Missing required field
  const res1 = await fetch('/api/investment/holdings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol: 'TEST' }), // Missing shares
  });
  console.log('Missing field status:', res1.status);
  // Expected: 400
  
  // Invalid engine
  const res2 = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ engine: 'invalid', messages: [] }),
  });
  console.log('Invalid engine status:', res2.status);
  // Expected: 400
}
```

---

## API Endpoint Summary

| Endpoint | Methods | Purpose |
|----------|---------|---------|
| `/api/chat` | POST | Streaming chat |
| `/api/chat/clear` | POST | Clear conversation |
| `/api/cognitive/session` | GET, POST | Session management |
| `/api/cognitive/session/history` | GET | Session history |
| `/api/cognitive/upload` | POST | Book upload |
| `/api/cognitive/books` | GET, PATCH, DELETE | Books management |
| `/api/cognitive/library` | GET, POST | Model cards |
| `/api/investment/holdings` | GET, POST, PATCH, DELETE | Holdings |
| `/api/investment/theses` | GET, POST, PATCH, DELETE | Theses |
| `/api/investment/briefings` | GET | Briefings |
| `/api/investment/market` | GET | Market data |
| `/api/fitness/goals` | GET, POST, PATCH, DELETE | Goals |
| `/api/fitness/logs` | GET, POST, DELETE | Logs |
| `/api/fitness/status` | GET | Status |
| `/api/fitness/quick-log` | POST | Quick logging |

---

## Acceptance Criteria Checklist

### Task 24: Chat API
- [ ] Streaming responses work
- [ ] All three engines load context
- [ ] Conversation stored
- [ ] Conversation pruning works
- [ ] Clear conversation works

### Task 25: Cognitive API
- [ ] Get session works
- [ ] Submit responses works
- [ ] Book upload parses text
- [ ] Books list/update/delete work
- [ ] Library searchable

### Task 26: Investment API
- [ ] Holdings CRUD works
- [ ] Holdings upsert works
- [ ] Theses CRUD works
- [ ] Briefings accessible
- [ ] Market data returns quotes

### Task 27: Fitness API
- [ ] Goals CRUD works
- [ ] Logs upsert works
- [ ] Quick log convenience works
- [ ] Status accessible
- [ ] Trends/averages calculate

---

## Order Completion Criteria

**Order 7 is COMPLETE when:**

1. All acceptance criteria checked
2. All endpoints return expected responses
3. Authentication enforced on all routes
4. Error handling returns proper status codes
5. Streaming chat works

---

## Cleanup

```sql
-- Clean up test data
DELETE FROM books WHERE title = 'Test Book';
DELETE FROM holdings WHERE symbol = 'TEST';
```

---

## Dependencies for Next Order

Order 8 (UI Foundation) depends on:

1. ✓ All API routes working (Order 7)
2. ✓ Chat streaming available (task24-order7)
3. ✓ Auth working (Order 3)
4. ✓ shadcn components (Order 0)
