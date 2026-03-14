# Testing Specification: Order 9

**Order**: 9 (Engine UI Pages)  
**Tasks Covered**: task32-order9, task33-order9, task34-order9, task35-order9  
**Prerequisites**: Order 0-8 complete

---

## Overview

Order 9 implements all engine-specific UI pages: daily feed, cognitive engine (mind), investment engine (money), and fitness engine (body). Testing verifies complete user flows work.

---

## Functional Requirements

### FR-001: Daily Feed

| ID | Requirement |
|----|-------------|
| FR-001.1 | Shows today's date |
| FR-001.2 | Three engine cards display |
| FR-001.3 | Status badges correct |
| FR-001.4 | Links to engine pages |

### FR-002: Cognitive (Mind)

| ID | Requirement |
|----|-------------|
| FR-002.1 | Today's session displayed |
| FR-002.2 | Challenge flow works |
| FR-002.3 | Book upload works |
| FR-002.4 | Library shows books/cards |

### FR-003: Investment (Money)

| ID | Requirement |
|----|-------------|
| FR-003.1 | Portfolio summary shows |
| FR-003.2 | Holdings management works |
| FR-003.3 | Theses documentation works |
| FR-003.4 | Briefing displays fully |

### FR-004: Fitness (Body)

| ID | Requirement |
|----|-------------|
| FR-004.1 | Quick log buttons work |
| FR-004.2 | Goals management works |
| FR-004.3 | Status displays |
| FR-004.4 | Log forms submit |

---

## Test Cases

### TC-001: Daily Feed

```typescript
// Manual test
// 1. Navigate to http://localhost:3000/
// 2. Verify date shows correctly
// 3. Verify all three cards display
// 4. Click each card, verify navigation
```

### TC-002: Cognitive Flow

```typescript
// Full flow test
// 1. Upload a book at /mind/upload
// 2. Wait for daily challenge (or trigger manually)
// 3. Start challenge at /mind
// 4. Answer all 3 questions
// 5. Submit and wait for feedback
// 6. View model card
// 7. Open chat for discussion
```

### TC-003: Investment Flow

```typescript
// Full flow test
// 1. Add holding at /money/add
// 2. Add thesis at /money/theses/new
// 3. Wait for briefing (or trigger)
// 4. View briefing at /money/briefing
// 5. Use chat to discuss
```

### TC-004: Fitness Flow

```typescript
// Full flow test
// 1. Create goal at /body/goals/new
// 2. Log weight at /body/log?type=weight
// 3. Log workout at /body/log?type=workout
// 4. Check quick log buttons highlight
// 5. View status when generated
```

---

## Acceptance Criteria Checklist

### Task 32: Daily Feed
- [ ] Date displays correctly
- [ ] All three engine cards render
- [ ] Status badges show state
- [ ] Cards link to engine pages

### Task 33: Cognitive Pages
- [ ] Session overview works
- [ ] Challenge submission works
- [ ] Feedback displays
- [ ] Book upload works
- [ ] Library shows content

### Task 34: Investment Pages
- [ ] Portfolio summary works
- [ ] Holdings CRUD works
- [ ] Theses CRUD works
- [ ] Briefing displays fully

### Task 35: Fitness Pages
- [ ] Quick log buttons work
- [ ] Goals CRUD works
- [ ] Log forms submit
- [ ] Status displays

---

## Order Completion Criteria

**Order 9 is COMPLETE when:**

1. All acceptance criteria checked
2. Complete flows work for each engine
3. Navigation between pages smooth
4. Mobile layouts work
5. Chat integration works on each engine

---

## Dependencies for Next Order

Order 10 (PWA) depends on:

1. ✓ All UI pages working (Order 9)
2. ✓ Layout components (Order 8)
3. ✓ Auth working (Order 3)
