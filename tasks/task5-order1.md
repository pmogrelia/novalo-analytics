# Task 5: Drizzle ORM Setup

**Order**: 1 (Client Configuration)  
**Parallel With**: task4-order1, task6-order1, task7-order1  
**Dependencies**: Order 0 complete (project exists, env vars defined)  
**Estimated Complexity**: Medium

---

## Objective

Configure Drizzle ORM for type-safe database operations with Supabase Postgres, including migration tooling and schema definitions.

---

## Requirements

### Functional Requirements

1. Drizzle ORM installed and configured
2. Database connection established via Supabase
3. Schema file structure ready for table definitions
4. Migration commands working
5. Type inference from schema

### Non-Functional Requirements

1. Type-safe queries with full autocomplete
2. Compatible with Supabase connection pooling
3. Migrations can be run independently

---

## Implementation Steps

### Step 1: Install Drizzle Dependencies

```bash
npm install drizzle-orm postgres
npm install -D drizzle-kit @types/pg
```

### Step 2: Create Drizzle Configuration

Create `drizzle.config.ts` at project root:

```typescript
// drizzle.config.ts
import { defineConfig } from 'drizzle-kit';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required');
}

export default defineConfig({
  schema: './db/schema.ts',
  out: './db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
  verbose: true,
  strict: true,
});
```

### Step 3: Update Environment Variables

Add to `.env.example`:

```bash
# ===========================================
# Database (Drizzle)
# ===========================================
# Get from Supabase: Project Settings > Database > Connection string
# Use the "URI" format, with [YOUR-PASSWORD] replaced

DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
```

### Step 4: Create Database Connection

Create `db/index.ts`:

```typescript
// db/index.ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required');
}

// For query purposes (connection pooling)
const queryClient = postgres(process.env.DATABASE_URL, {
  max: 1, // Supabase has connection limits
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(queryClient, { schema });

// Export schema for easy access
export { schema };

// Type helper for transactions
export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
```

### Step 5: Create Schema File Structure

Create `db/schema.ts`:

```typescript
// db/schema.ts
// This file defines all database tables using Drizzle ORM
// Schema matches COMPREHENSIVE_PRODUCT_SPEC.md lines 395-601

import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  numeric,
  date,
  jsonb,
  unique,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ============================================
// CORE
// ============================================

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

// ============================================
// COGNITIVE ENGINE (Mind)
// ============================================

export const books = pgTable('books', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  author: text('author'),
  content: text('content').notNull(),
  totalWords: integer('total_words').notNull(),
  currentPosition: integer('current_position').default(0),
  status: text('status').default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userIdx: index('idx_books_user').on(table.userId),
}));

export const learningSessions = pgTable('learning_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }),
  sessionDate: date('session_date').notNull(),
  conceptName: text('concept_name').notNull(),
  contentSlice: text('content_slice').notNull(),
  challenges: jsonb('challenges').notNull(),
  responses: jsonb('responses'),
  feedback: jsonb('feedback'),
  modelCard: text('model_card'),
  tomorrowDrill: text('tomorrow_drill'),
  status: text('status').default('pending'),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userDateIdx: index('idx_sessions_user_date').on(table.userId, table.sessionDate),
  uniqueUserDate: unique('unique_user_session_date').on(table.userId, table.sessionDate),
}));

export const modelCards = pgTable('model_cards', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').references(() => learningSessions.id, { onDelete: 'set null' }),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'set null' }),
  conceptName: text('concept_name').notNull(),
  modelCard: text('model_card').notNull(),
  applications: jsonb('applications'),
  failureCases: jsonb('failure_cases'),
  lastReviewed: timestamp('last_reviewed', { withTimezone: true }),
  reviewCount: integer('review_count').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userIdx: index('idx_models_user').on(table.userId),
}));

// ============================================
// INVESTMENT ENGINE (Money)
// ============================================

export const holdings = pgTable('holdings', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  symbol: text('symbol').notNull(),
  shares: numeric('shares').notNull(),
  costBasis: numeric('cost_basis'),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userIdx: index('idx_holdings_user').on(table.userId),
  uniqueUserSymbol: unique('unique_user_symbol').on(table.userId, table.symbol),
}));

export const theses = pgTable('theses', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  symbol: text('symbol').notNull(),
  thesis: text('thesis').notNull(),
  entryReasons: jsonb('entry_reasons'),
  riskFactors: jsonb('risk_factors'),
  exitCriteria: jsonb('exit_criteria'),
  status: text('status').default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userSymbolIdx: index('idx_theses_user_symbol').on(table.userId, table.symbol),
}));

export const investmentBriefings = pgTable('investment_briefings', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  briefingDate: date('briefing_date').notNull(),
  marketData: jsonb('market_data'),
  analysis: text('analysis').notNull(),
  riskFlags: jsonb('risk_flags'),
  questions: jsonb('questions'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userDateIdx: index('idx_briefings_user_date').on(table.userId, table.briefingDate),
  uniqueUserDate: unique('unique_user_briefing_date').on(table.userId, table.briefingDate),
}));

// ============================================
// FITNESS ENGINE (Body)
// ============================================

export const fitnessGoals = pgTable('fitness_goals', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  category: text('category').notNull(),
  metric: text('metric').notNull(),
  targetValue: numeric('target_value').notNull(),
  targetUnit: text('target_unit').notNull(),
  deadline: date('deadline'),
  status: text('status').default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userIdx: index('idx_goals_user').on(table.userId),
}));

export const fitnessLogs = pgTable('fitness_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  logDate: date('log_date').notNull(),
  logType: text('log_type').notNull(),
  data: jsonb('data').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userDateIdx: index('idx_logs_user_date').on(table.userId, table.logDate),
  uniqueUserDateType: unique('unique_user_log_date_type').on(table.userId, table.logDate, table.logType),
}));

export const fitnessStatus = pgTable('fitness_status', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  statusDate: date('status_date').notNull(),
  analysis: text('analysis').notNull(),
  onTrack: jsonb('on_track'),
  adjustments: jsonb('adjustments'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userDateIdx: index('idx_status_user_date').on(table.userId, table.statusDate),
  uniqueUserDate: unique('unique_user_status_date').on(table.userId, table.statusDate),
}));

// ============================================
// SHARED
// ============================================

export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  engine: text('engine').notNull(),
  sessionId: uuid('session_id'),
  messages: jsonb('messages').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userEngineIdx: index('idx_conversations_user_engine').on(table.userId, table.engine),
}));

// ============================================
// RELATIONS (for Drizzle query API)
// ============================================

export const usersRelations = relations(users, ({ many }) => ({
  books: many(books),
  learningSessions: many(learningSessions),
  modelCards: many(modelCards),
  holdings: many(holdings),
  theses: many(theses),
  investmentBriefings: many(investmentBriefings),
  fitnessGoals: many(fitnessGoals),
  fitnessLogs: many(fitnessLogs),
  fitnessStatus: many(fitnessStatus),
  conversations: many(conversations),
}));

export const booksRelations = relations(books, ({ one, many }) => ({
  user: one(users, {
    fields: [books.userId],
    references: [users.id],
  }),
  learningSessions: many(learningSessions),
  modelCards: many(modelCards),
}));

export const learningSessionsRelations = relations(learningSessions, ({ one }) => ({
  user: one(users, {
    fields: [learningSessions.userId],
    references: [users.id],
  }),
  book: one(books, {
    fields: [learningSessions.bookId],
    references: [books.id],
  }),
}));

export const modelCardsRelations = relations(modelCards, ({ one }) => ({
  user: one(users, {
    fields: [modelCards.userId],
    references: [users.id],
  }),
  session: one(learningSessions, {
    fields: [modelCards.sessionId],
    references: [learningSessions.id],
  }),
  book: one(books, {
    fields: [modelCards.bookId],
    references: [books.id],
  }),
}));

export const holdingsRelations = relations(holdings, ({ one }) => ({
  user: one(users, {
    fields: [holdings.userId],
    references: [users.id],
  }),
}));

export const thesesRelations = relations(theses, ({ one }) => ({
  user: one(users, {
    fields: [theses.userId],
    references: [users.id],
  }),
}));

export const investmentBriefingsRelations = relations(investmentBriefings, ({ one }) => ({
  user: one(users, {
    fields: [investmentBriefings.userId],
    references: [users.id],
  }),
}));

export const fitnessGoalsRelations = relations(fitnessGoals, ({ one }) => ({
  user: one(users, {
    fields: [fitnessGoals.userId],
    references: [users.id],
  }),
}));

export const fitnessLogsRelations = relations(fitnessLogs, ({ one }) => ({
  user: one(users, {
    fields: [fitnessLogs.userId],
    references: [users.id],
  }),
}));

export const fitnessStatusRelations = relations(fitnessStatus, ({ one }) => ({
  user: one(users, {
    fields: [fitnessStatus.userId],
    references: [users.id],
  }),
}));

export const conversationsRelations = relations(conversations, ({ one }) => ({
  user: one(users, {
    fields: [conversations.userId],
    references: [users.id],
  }),
}));
```

### Step 6: Add Migration Scripts to package.json

Update `package.json`:

```json
{
  "scripts": {
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:push": "drizzle-kit push",
    "db:studio": "drizzle-kit studio"
  }
}
```

### Step 7: Create Type Exports

Create `db/types.ts` (update from placeholder):

```typescript
// db/types.ts
import type { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import * as schema from './schema';

// Inferred types from schema
export type User = InferSelectModel<typeof schema.users>;
export type NewUser = InferInsertModel<typeof schema.users>;

export type Book = InferSelectModel<typeof schema.books>;
export type NewBook = InferInsertModel<typeof schema.books>;

export type LearningSession = InferSelectModel<typeof schema.learningSessions>;
export type NewLearningSession = InferInsertModel<typeof schema.learningSessions>;

export type ModelCard = InferSelectModel<typeof schema.modelCards>;
export type NewModelCard = InferInsertModel<typeof schema.modelCards>;

export type Holding = InferSelectModel<typeof schema.holdings>;
export type NewHolding = InferInsertModel<typeof schema.holdings>;

export type Thesis = InferSelectModel<typeof schema.theses>;
export type NewThesis = InferInsertModel<typeof schema.theses>;

export type InvestmentBriefing = InferSelectModel<typeof schema.investmentBriefings>;
export type NewInvestmentBriefing = InferInsertModel<typeof schema.investmentBriefings>;

export type FitnessGoal = InferSelectModel<typeof schema.fitnessGoals>;
export type NewFitnessGoal = InferInsertModel<typeof schema.fitnessGoals>;

export type FitnessLog = InferSelectModel<typeof schema.fitnessLogs>;
export type NewFitnessLog = InferInsertModel<typeof schema.fitnessLogs>;

export type FitnessStatusRecord = InferSelectModel<typeof schema.fitnessStatus>;
export type NewFitnessStatus = InferInsertModel<typeof schema.fitnessStatus>;

export type Conversation = InferSelectModel<typeof schema.conversations>;
export type NewConversation = InferInsertModel<typeof schema.conversations>;

// JSON types for JSONB columns
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Challenge = {
  type: 'explain' | 'apply' | 'counter';
  question: string;
};

export type ChallengeResponse = {
  questionIndex: number;
  answer: string;
};

export type ChallengeFeedback = {
  questionIndex: number;
  correct: string[];
  needsWork: string[];
  correction: string;
};

export type Message = {
  role: 'user' | 'assistant';
  content: string;
};

// Engine types
export type Engine = 'cognitive' | 'investment' | 'fitness';
export type BookStatus = 'active' | 'completed' | 'paused';
export type SessionStatus = 'pending' | 'in_progress' | 'completed';
export type ThesisStatus = 'active' | 'closed' | 'watching';
export type GoalStatus = 'active' | 'achieved' | 'abandoned';
export type GoalCategory = 'weight' | 'strength' | 'cardio' | 'habit' | 'nutrition';
export type LogType = 'workout' | 'nutrition' | 'sleep' | 'weight' | 'steps';

// Supabase Database type (for compatibility with existing Supabase code)
export type Database = {
  public: {
    Tables: {
      users: { Row: User; Insert: NewUser; Update: Partial<NewUser> };
      books: { Row: Book; Insert: NewBook; Update: Partial<NewBook> };
      learning_sessions: { Row: LearningSession; Insert: NewLearningSession; Update: Partial<NewLearningSession> };
      model_cards: { Row: ModelCard; Insert: NewModelCard; Update: Partial<NewModelCard> };
      holdings: { Row: Holding; Insert: NewHolding; Update: Partial<NewHolding> };
      theses: { Row: Thesis; Insert: NewThesis; Update: Partial<NewThesis> };
      investment_briefings: { Row: InvestmentBriefing; Insert: NewInvestmentBriefing; Update: Partial<NewInvestmentBriefing> };
      fitness_goals: { Row: FitnessGoal; Insert: NewFitnessGoal; Update: Partial<NewFitnessGoal> };
      fitness_logs: { Row: FitnessLog; Insert: NewFitnessLog; Update: Partial<NewFitnessLog> };
      fitness_status: { Row: FitnessStatusRecord; Insert: NewFitnessStatus; Update: Partial<NewFitnessStatus> };
      conversations: { Row: Conversation; Insert: NewConversation; Update: Partial<NewConversation> };
    };
    Views: {};
    Functions: {};
    Enums: {};
  };
};
```

---

## Output Files

| File | Purpose |
|------|---------|
| `drizzle.config.ts` | Drizzle Kit configuration |
| `db/index.ts` | Database connection and export |
| `db/schema.ts` | All table definitions |
| `db/types.ts` | TypeScript type exports |
| `package.json` | Updated with db scripts |

---

## Verification

```bash
# Verify Drizzle config is valid
npx drizzle-kit check

# Generate migration (after DATABASE_URL is set)
npm run db:generate

# Open Drizzle Studio (requires DATABASE_URL)
npm run db:studio
```

```typescript
// Test type inference
import { db, schema } from '@/db';
import type { User, Book } from '@/db/types';

// This should have full autocomplete
const users = await db.select().from(schema.users);
const firstUser: User = users[0];
```

---

## Acceptance Criteria

- [ ] Drizzle ORM installed and configured
- [ ] `db/schema.ts` defines all 11 tables from spec
- [ ] Type inference works (autocomplete in IDE)
- [ ] `drizzle.config.ts` valid
- [ ] Migration scripts added to package.json
- [ ] Relation definitions for all tables
- [ ] Type exports for all entities

---

## Notes

- The actual migration will be run in Order 2 (task8-order2)
- Schema matches the SQL in COMPREHENSIVE_PRODUCT_SPEC.md exactly
- JSONB columns have corresponding TypeScript types defined
- Relations enable Drizzle's relational query API
- DATABASE_URL must be added to `.env.local` before testing
