# Task 14: Data Access Layer (All Engines)

**Order**: 4 (Data Access Layer)  
**Dependencies**: Order 3 complete (auth, user context)  
**Estimated Complexity**: Medium

---

## Objective

Create the complete data access layer for all three engines plus shared conversations. This single task produces 4 DAL modules with clean separation.

---

## Requirements

### Functional Requirements

1. Cognitive DAL: books, sessions, model_cards
2. Investment DAL: holdings, theses, briefings
3. Fitness DAL: goals, logs, status
4. Conversations DAL: chat history for all engines

### Non-Functional Requirements

1. All operations scoped to authenticated user
2. Type-safe using Drizzle
3. Consistent patterns across all modules

---

## Output Files Structure

```
lib/dal/
├── cognitive/
│   ├── books.ts
│   ├── sessions.ts
│   ├── model-cards.ts
│   ├── utils.ts
│   └── index.ts
├── investment/
│   ├── holdings.ts
│   ├── theses.ts
│   ├── briefings.ts
│   └── index.ts
├── fitness/
│   ├── goals.ts
│   ├── logs.ts
│   ├── status.ts
│   └── index.ts
├── conversations.ts
└── index.ts
```

---

## Implementation

### Module 1: Cognitive DAL

**`lib/dal/cognitive/books.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc } from 'drizzle-orm';

export const booksDAL = {
  async getAll(userId: string) {
    return db.select().from(schema.books)
      .where(eq(schema.books.userId, userId))
      .orderBy(desc(schema.books.createdAt));
  },
  
  async getActive(userId: string) {
    const result = await db.select().from(schema.books)
      .where(and(eq(schema.books.userId, userId), eq(schema.books.status, 'active')))
      .limit(1);
    return result[0] ?? null;
  },
  
  async getById(userId: string, bookId: string) {
    const result = await db.select().from(schema.books)
      .where(and(eq(schema.books.id, bookId), eq(schema.books.userId, userId)))
      .limit(1);
    return result[0] ?? null;
  },
  
  async create(userId: string, data: { title: string; author?: string; content: string; totalWords: number }) {
    const result = await db.insert(schema.books).values({ ...data, userId }).returning();
    return result[0];
  },
  
  async updatePosition(userId: string, bookId: string, position: number) {
    await db.update(schema.books).set({ currentPosition: position })
      .where(and(eq(schema.books.id, bookId), eq(schema.books.userId, userId)));
  },
  
  async setActive(userId: string, bookId: string) {
    await db.update(schema.books).set({ status: 'paused' })
      .where(and(eq(schema.books.userId, userId), eq(schema.books.status, 'active')));
    await db.update(schema.books).set({ status: 'active' })
      .where(and(eq(schema.books.id, bookId), eq(schema.books.userId, userId)));
  },
  
  async delete(userId: string, bookId: string) {
    const result = await db.delete(schema.books)
      .where(and(eq(schema.books.id, bookId), eq(schema.books.userId, userId)))
      .returning({ id: schema.books.id });
    return result.length > 0;
  },
};
```

**`lib/dal/cognitive/sessions.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc, gte } from 'drizzle-orm';

export const sessionsDAL = {
  async getToday(userId: string) {
    const today = new Date().toISOString().split('T')[0];
    const result = await db.select().from(schema.learningSessions)
      .where(and(eq(schema.learningSessions.userId, userId), eq(schema.learningSessions.sessionDate, today)))
      .limit(1);
    return result[0] ?? null;
  },
  
  async getById(userId: string, sessionId: string) {
    const result = await db.select().from(schema.learningSessions)
      .where(and(eq(schema.learningSessions.id, sessionId), eq(schema.learningSessions.userId, userId)))
      .limit(1);
    return result[0] ?? null;
  },
  
  async getRecent(userId: string, limit = 7) {
    return db.select().from(schema.learningSessions)
      .where(eq(schema.learningSessions.userId, userId))
      .orderBy(desc(schema.learningSessions.sessionDate))
      .limit(limit);
  },
  
  async create(userId: string, data: { bookId: string; conceptName: string; contentSlice: string; challenges: any[] }) {
    const today = new Date().toISOString().split('T')[0];
    const result = await db.insert(schema.learningSessions)
      .values({ userId, bookId: data.bookId, sessionDate: today, conceptName: data.conceptName, contentSlice: data.contentSlice, challenges: data.challenges, status: 'pending' })
      .returning();
    return result[0];
  },
  
  async saveResponses(userId: string, sessionId: string, responses: any[]) {
    await db.update(schema.learningSessions)
      .set({ responses, status: 'in_progress' })
      .where(and(eq(schema.learningSessions.id, sessionId), eq(schema.learningSessions.userId, userId)));
  },
  
  async saveFeedback(userId: string, sessionId: string, data: { feedback: any; modelCard: string; tomorrowDrill: string }) {
    await db.update(schema.learningSessions)
      .set({ feedback: data.feedback, modelCard: data.modelCard, tomorrowDrill: data.tomorrowDrill, status: 'completed', completedAt: new Date() })
      .where(and(eq(schema.learningSessions.id, sessionId), eq(schema.learningSessions.userId, userId)));
  },
  
  async getStats(userId: string, days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const sessions = await db.select().from(schema.learningSessions)
      .where(and(eq(schema.learningSessions.userId, userId), gte(schema.learningSessions.sessionDate, startDate.toISOString().split('T')[0])))
      .orderBy(desc(schema.learningSessions.sessionDate));
    
    const completed = sessions.filter(s => s.status === 'completed').length;
    let streak = 0;
    for (const session of sessions) {
      if (session.status === 'completed') streak++;
      else break;
    }
    return { total: sessions.length, completed, streak };
  },
};
```

**`lib/dal/cognitive/model-cards.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc, ilike } from 'drizzle-orm';

export const modelCardsDAL = {
  async getAll(userId: string) {
    return db.select().from(schema.modelCards)
      .where(eq(schema.modelCards.userId, userId))
      .orderBy(desc(schema.modelCards.createdAt));
  },
  
  async getByBook(userId: string, bookId: string) {
    return db.select().from(schema.modelCards)
      .where(and(eq(schema.modelCards.userId, userId), eq(schema.modelCards.bookId, bookId)))
      .orderBy(desc(schema.modelCards.createdAt));
  },
  
  async search(userId: string, query: string) {
    return db.select().from(schema.modelCards)
      .where(and(eq(schema.modelCards.userId, userId), ilike(schema.modelCards.conceptName, `%${query}%`)))
      .orderBy(desc(schema.modelCards.createdAt));
  },
  
  async create(userId: string, data: { sessionId?: string; bookId?: string; conceptName: string; modelCard: string }) {
    const result = await db.insert(schema.modelCards).values({ ...data, userId }).returning();
    return result[0];
  },
  
  async recordReview(userId: string, cardId: string) {
    const card = await db.select().from(schema.modelCards)
      .where(and(eq(schema.modelCards.id, cardId), eq(schema.modelCards.userId, userId)))
      .limit(1);
    if (!card[0]) return;
    await db.update(schema.modelCards)
      .set({ lastReviewed: new Date(), reviewCount: (card[0].reviewCount ?? 0) + 1 })
      .where(and(eq(schema.modelCards.id, cardId), eq(schema.modelCards.userId, userId)));
  },
  
  async getStats(userId: string) {
    const cards = await this.getAll(userId);
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const reviewedThisWeek = cards.filter(c => c.lastReviewed && new Date(c.lastReviewed) > oneWeekAgo).length;
    return { total: cards.length, reviewedThisWeek };
  },
};
```

**`lib/dal/cognitive/utils.ts`**:
```typescript
export function extractContentSlice(content: string, startPosition: number, wordCount = 2000) {
  const words = content.split(/\s+/);
  const start = Math.max(0, Math.min(startPosition, words.length - 1));
  const sliceWords = words.slice(start, start + wordCount);
  return { slice: sliceWords.join(' '), endPosition: start + sliceWords.length };
}

export function countWords(content: string): number {
  return content.split(/\s+/).filter(w => w.length > 0).length;
}
```

**`lib/dal/cognitive/index.ts`**:
```typescript
export { booksDAL } from './books';
export { sessionsDAL } from './sessions';
export { modelCardsDAL } from './model-cards';
export { extractContentSlice, countWords } from './utils';
```

---

### Module 2: Investment DAL

**`lib/dal/investment/holdings.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc } from 'drizzle-orm';

export const holdingsDAL = {
  async getAll(userId: string) {
    return db.select().from(schema.holdings)
      .where(eq(schema.holdings.userId, userId))
      .orderBy(desc(schema.holdings.createdAt));
  },
  
  async getBySymbol(userId: string, symbol: string) {
    const result = await db.select().from(schema.holdings)
      .where(and(eq(schema.holdings.userId, userId), eq(schema.holdings.symbol, symbol.toUpperCase())))
      .limit(1);
    return result[0] ?? null;
  },
  
  async upsert(userId: string, data: { symbol: string; shares: number; costBasis?: number; notes?: string }) {
    const symbol = data.symbol.toUpperCase();
    const existing = await this.getBySymbol(userId, symbol);
    
    if (existing) {
      const result = await db.update(schema.holdings)
        .set({ shares: String(data.shares), costBasis: data.costBasis ? String(data.costBasis) : existing.costBasis, notes: data.notes ?? existing.notes, updatedAt: new Date() })
        .where(and(eq(schema.holdings.userId, userId), eq(schema.holdings.symbol, symbol)))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(schema.holdings)
        .values({ userId, symbol, shares: String(data.shares), costBasis: data.costBasis ? String(data.costBasis) : null, notes: data.notes })
        .returning();
      return result[0];
    }
  },
  
  async delete(userId: string, holdingId: string) {
    const result = await db.delete(schema.holdings)
      .where(and(eq(schema.holdings.id, holdingId), eq(schema.holdings.userId, userId)))
      .returning({ id: schema.holdings.id });
    return result.length > 0;
  },
  
  async getSymbols(userId: string) {
    const holdings = await this.getAll(userId);
    return holdings.map(h => h.symbol);
  },
};
```

**`lib/dal/investment/theses.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc } from 'drizzle-orm';

export const thesesDAL = {
  async getAll(userId: string) {
    return db.select().from(schema.theses)
      .where(eq(schema.theses.userId, userId))
      .orderBy(desc(schema.theses.createdAt));
  },
  
  async getActive(userId: string) {
    return db.select().from(schema.theses)
      .where(and(eq(schema.theses.userId, userId), eq(schema.theses.status, 'active')))
      .orderBy(desc(schema.theses.createdAt));
  },
  
  async getBySymbol(userId: string, symbol: string) {
    return db.select().from(schema.theses)
      .where(and(eq(schema.theses.userId, userId), eq(schema.theses.symbol, symbol.toUpperCase())))
      .orderBy(desc(schema.theses.createdAt));
  },
  
  async create(userId: string, data: { symbol: string; thesis: string; entryReasons?: any[]; riskFactors?: any[]; exitCriteria?: any[] }) {
    const result = await db.insert(schema.theses)
      .values({ userId, symbol: data.symbol.toUpperCase(), thesis: data.thesis, entryReasons: data.entryReasons, riskFactors: data.riskFactors, exitCriteria: data.exitCriteria, status: 'active' })
      .returning();
    return result[0];
  },
  
  async update(userId: string, thesisId: string, data: { thesis?: string; status?: string }) {
    const result = await db.update(schema.theses)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(schema.theses.id, thesisId), eq(schema.theses.userId, userId)))
      .returning();
    return result[0] ?? null;
  },
  
  async delete(userId: string, thesisId: string) {
    const result = await db.delete(schema.theses)
      .where(and(eq(schema.theses.id, thesisId), eq(schema.theses.userId, userId)))
      .returning({ id: schema.theses.id });
    return result.length > 0;
  },
};
```

**`lib/dal/investment/briefings.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc } from 'drizzle-orm';

export const briefingsDAL = {
  async getToday(userId: string) {
    const today = new Date().toISOString().split('T')[0];
    const result = await db.select().from(schema.investmentBriefings)
      .where(and(eq(schema.investmentBriefings.userId, userId), eq(schema.investmentBriefings.briefingDate, today)))
      .limit(1);
    return result[0] ?? null;
  },
  
  async getRecent(userId: string, limit = 7) {
    return db.select().from(schema.investmentBriefings)
      .where(eq(schema.investmentBriefings.userId, userId))
      .orderBy(desc(schema.investmentBriefings.briefingDate))
      .limit(limit);
  },
  
  async create(userId: string, data: { marketData?: any[]; analysis: string; riskFlags?: any[]; questions?: any[] }) {
    const today = new Date().toISOString().split('T')[0];
    const result = await db.insert(schema.investmentBriefings)
      .values({ userId, briefingDate: today, marketData: data.marketData, analysis: data.analysis, riskFlags: data.riskFlags, questions: data.questions })
      .returning();
    return result[0];
  },
};
```

**`lib/dal/investment/index.ts`**:
```typescript
export { holdingsDAL } from './holdings';
export { thesesDAL } from './theses';
export { briefingsDAL } from './briefings';
```

---

### Module 3: Fitness DAL

**`lib/dal/fitness/goals.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc } from 'drizzle-orm';

export const goalsDAL = {
  async getAll(userId: string) {
    return db.select().from(schema.fitnessGoals)
      .where(eq(schema.fitnessGoals.userId, userId))
      .orderBy(desc(schema.fitnessGoals.createdAt));
  },
  
  async getActive(userId: string) {
    return db.select().from(schema.fitnessGoals)
      .where(and(eq(schema.fitnessGoals.userId, userId), eq(schema.fitnessGoals.status, 'active')))
      .orderBy(desc(schema.fitnessGoals.createdAt));
  },
  
  async create(userId: string, data: { category: string; metric: string; targetValue: number; targetUnit: string; deadline?: string }) {
    const result = await db.insert(schema.fitnessGoals)
      .values({ userId, category: data.category, metric: data.metric, targetValue: String(data.targetValue), targetUnit: data.targetUnit, deadline: data.deadline, status: 'active' })
      .returning();
    return result[0];
  },
  
  async update(userId: string, goalId: string, data: { status?: string }) {
    const result = await db.update(schema.fitnessGoals)
      .set(data)
      .where(and(eq(schema.fitnessGoals.id, goalId), eq(schema.fitnessGoals.userId, userId)))
      .returning();
    return result[0] ?? null;
  },
  
  async delete(userId: string, goalId: string) {
    const result = await db.delete(schema.fitnessGoals)
      .where(and(eq(schema.fitnessGoals.id, goalId), eq(schema.fitnessGoals.userId, userId)))
      .returning({ id: schema.fitnessGoals.id });
    return result.length > 0;
  },
};
```

**`lib/dal/fitness/logs.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc, gte } from 'drizzle-orm';

export const logsDAL = {
  async getRecent(userId: string, days = 14) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    return db.select().from(schema.fitnessLogs)
      .where(and(eq(schema.fitnessLogs.userId, userId), gte(schema.fitnessLogs.logDate, startDate.toISOString().split('T')[0])))
      .orderBy(desc(schema.fitnessLogs.logDate));
  },
  
  async getToday(userId: string) {
    const today = new Date().toISOString().split('T')[0];
    return db.select().from(schema.fitnessLogs)
      .where(and(eq(schema.fitnessLogs.userId, userId), eq(schema.fitnessLogs.logDate, today)));
  },
  
  async upsert(userId: string, data: { logType: string; data: any; notes?: string }) {
    const logDate = new Date().toISOString().split('T')[0];
    const existing = await db.select().from(schema.fitnessLogs)
      .where(and(eq(schema.fitnessLogs.userId, userId), eq(schema.fitnessLogs.logDate, logDate), eq(schema.fitnessLogs.logType, data.logType)))
      .limit(1);
    
    if (existing[0]) {
      const result = await db.update(schema.fitnessLogs)
        .set({ data: data.data, notes: data.notes ?? existing[0].notes })
        .where(eq(schema.fitnessLogs.id, existing[0].id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(schema.fitnessLogs)
        .values({ userId, logDate, logType: data.logType, data: data.data, notes: data.notes })
        .returning();
      return result[0];
    }
  },
  
  async delete(userId: string, logId: string) {
    const result = await db.delete(schema.fitnessLogs)
      .where(and(eq(schema.fitnessLogs.id, logId), eq(schema.fitnessLogs.userId, userId)))
      .returning({ id: schema.fitnessLogs.id });
    return result.length > 0;
  },
};
```

**`lib/dal/fitness/status.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc } from 'drizzle-orm';

export const statusDAL = {
  async getToday(userId: string) {
    const today = new Date().toISOString().split('T')[0];
    const result = await db.select().from(schema.fitnessStatus)
      .where(and(eq(schema.fitnessStatus.userId, userId), eq(schema.fitnessStatus.statusDate, today)))
      .limit(1);
    return result[0] ?? null;
  },
  
  async getRecent(userId: string, limit = 7) {
    return db.select().from(schema.fitnessStatus)
      .where(eq(schema.fitnessStatus.userId, userId))
      .orderBy(desc(schema.fitnessStatus.statusDate))
      .limit(limit);
  },
  
  async create(userId: string, data: { analysis: string; onTrack?: any[]; adjustments?: any[] }) {
    const today = new Date().toISOString().split('T')[0];
    const result = await db.insert(schema.fitnessStatus)
      .values({ userId, statusDate: today, analysis: data.analysis, onTrack: data.onTrack, adjustments: data.adjustments })
      .returning();
    return result[0];
  },
};
```

**`lib/dal/fitness/index.ts`**:
```typescript
export { goalsDAL } from './goals';
export { logsDAL } from './logs';
export { statusDAL } from './status';
```

---

### Module 4: Conversations DAL

**`lib/dal/conversations.ts`**:
```typescript
import { db, schema } from '@/db';
import { eq, and, desc } from 'drizzle-orm';

type Engine = 'cognitive' | 'investment' | 'fitness';
type Message = { role: 'user' | 'assistant'; content: string };

export const conversationsDAL = {
  async getByEngine(userId: string, engine: Engine) {
    const result = await db.select().from(schema.conversations)
      .where(and(eq(schema.conversations.userId, userId), eq(schema.conversations.engine, engine)))
      .orderBy(desc(schema.conversations.updatedAt))
      .limit(1);
    return result[0] ?? null;
  },
  
  async getOrCreate(userId: string, engine: Engine, sessionId?: string) {
    const existing = await this.getByEngine(userId, engine);
    if (existing) return existing;
    
    const result = await db.insert(schema.conversations)
      .values({ userId, engine, sessionId, messages: [] })
      .returning();
    return result[0];
  },
  
  async addMessage(userId: string, conversationId: string, message: Message) {
    const convo = await db.select().from(schema.conversations)
      .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.userId, userId)))
      .limit(1);
    if (!convo[0]) return null;
    
    const messages = [...(convo[0].messages as Message[]), message];
    const result = await db.update(schema.conversations)
      .set({ messages, updatedAt: new Date() })
      .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.userId, userId)))
      .returning();
    return result[0] ?? null;
  },
  
  async clear(userId: string, conversationId: string) {
    const result = await db.update(schema.conversations)
      .set({ messages: [], updatedAt: new Date() })
      .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.userId, userId)))
      .returning();
    return result[0] ?? null;
  },
  
  async getRecentMessages(userId: string, conversationId: string, limit = 10) {
    const convo = await db.select().from(schema.conversations)
      .where(and(eq(schema.conversations.id, conversationId), eq(schema.conversations.userId, userId)))
      .limit(1);
    if (!convo[0]) return [];
    return (convo[0].messages as Message[]).slice(-limit);
  },
  
  formatForLLM(messages: Message[]) {
    return messages.filter(m => m.role === 'user' || m.role === 'assistant');
  },
};
```

---

### Main Index

**`lib/dal/index.ts`**:
```typescript
export * from './cognitive';
export * from './investment';
export * from './fitness';
export { conversationsDAL } from './conversations';
```

---

## Acceptance Criteria

- [ ] All 4 DAL modules created
- [ ] All CRUD operations work
- [ ] All queries scoped to user
- [ ] No TypeScript errors
- [ ] Exports work correctly

---

## Notes

- This is ONE task producing 4 modules
- Keep the code lean - add methods as needed
- RLS provides extra DB-level security
- Numeric values stored as strings in Postgres
