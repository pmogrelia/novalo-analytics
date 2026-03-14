# Task 10: TypeScript Type Generation

**Order**: 2 (Database Layer)  
**Parallel With**: task8-order2, task9-order2  
**Dependencies**: Order 1 complete (Drizzle schema exists)  
**Estimated Complexity**: Low

---

## Objective

Generate and export TypeScript types from the database schema, ensuring type safety throughout the application. This includes both Drizzle-inferred types and Supabase-compatible types.

---

## Requirements

### Functional Requirements

1. Types inferred from Drizzle schema
2. Insert/Select types for all entities
3. JSON column types defined
4. Enum types for status fields
5. Supabase Database type for compatibility

### Non-Functional Requirements

1. Full IDE autocomplete
2. No `any` types in exports
3. Types match database constraints

---

## Implementation Steps

### Step 1: Verify Drizzle Types (from task5-order1)

The `db/types.ts` file was created in task5-order1. Verify it exports all required types:

```typescript
// db/types.ts should already have:
export type User = InferSelectModel<typeof schema.users>;
export type NewUser = InferInsertModel<typeof schema.users>;
// ... etc for all 11 tables
```

### Step 2: Add JSON Column Types

Update `db/types.ts` to include structured types for JSON columns:

```typescript
// db/types.ts - Add these JSON types

// ============================================
// CHALLENGE TYPES (Cognitive Engine)
// ============================================

export type ChallengeType = 'explain' | 'apply' | 'counter';

export type Challenge = {
  type: ChallengeType;
  question: string;
};

export type ChallengeResponse = {
  questionIndex: number;
  answer: string;
  submittedAt?: string;
};

export type ChallengeFeedback = {
  questionIndex: number;
  correct: string[];
  needsWork: string[];
  correction: string;
};

export type Feedback = {
  feedback: Record<string, ChallengeFeedback>;
  gapsFilled: string;
  modelCard: string;
  tomorrowDrill: string;
};

// ============================================
// INVESTMENT TYPES
// ============================================

export type EntryReason = {
  reason: string;
  confidence: 'high' | 'medium' | 'low';
};

export type RiskFactor = {
  factor: string;
  severity: 'high' | 'medium' | 'low';
  mitigation?: string;
};

export type ExitCriterion = {
  type: 'price_target' | 'stop_loss' | 'thesis_broken' | 'time_based';
  description: string;
  value?: number;
};

export type MarketDataPoint = {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume?: number;
  timestamp: string;
};

export type RiskFlag = {
  symbol?: string;
  type: 'thesis' | 'market' | 'position';
  severity: 'high' | 'medium' | 'low';
  description: string;
};

export type InvestmentQuestion = {
  symbol?: string;
  question: string;
  context?: string;
};

// ============================================
// FITNESS TYPES
// ============================================

export type WorkoutData = {
  type: string;
  duration?: number; // minutes
  exercises?: Array<{
    name: string;
    sets?: number;
    reps?: number;
    weight?: number;
  }>;
  notes?: string;
};

export type NutritionData = {
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  meals?: Array<{
    name: string;
    time?: string;
    calories?: number;
  }>;
};

export type SleepData = {
  duration: number; // hours
  quality?: 'poor' | 'fair' | 'good' | 'excellent';
  bedtime?: string;
  wakeTime?: string;
};

export type WeightData = {
  value: number;
  unit: 'kg' | 'lbs';
};

export type StepsData = {
  count: number;
  distance?: number; // km or miles
};

export type FitnessLogData = WorkoutData | NutritionData | SleepData | WeightData | StepsData;

export type GoalProgress = {
  goalId: string;
  metric: string;
  current: number;
  target: number;
  onTrack: boolean;
  trend: 'improving' | 'stable' | 'declining';
};

export type Adjustment = {
  type: 'increase' | 'decrease' | 'maintain' | 'rest';
  area: string;
  recommendation: string;
  reason: string;
};

// ============================================
// CONVERSATION TYPES
// ============================================

export type MessageRole = 'user' | 'assistant' | 'system';

export type Message = {
  role: MessageRole;
  content: string;
  timestamp?: string;
};

// ============================================
// ENGINE TYPES
// ============================================

export type Engine = 'cognitive' | 'investment' | 'fitness';

// Book status
export type BookStatus = 'active' | 'completed' | 'paused';

// Session status
export type SessionStatus = 'pending' | 'in_progress' | 'completed';

// Thesis status
export type ThesisStatus = 'active' | 'closed' | 'watching';

// Goal status
export type GoalStatus = 'active' | 'achieved' | 'abandoned';

// Goal categories
export type GoalCategory = 'weight' | 'strength' | 'cardio' | 'habit' | 'nutrition';

// Log types
export type LogType = 'workout' | 'nutrition' | 'sleep' | 'weight' | 'steps';
```

### Step 3: Create Type Guards

Add type guards for runtime type checking:

```typescript
// db/types.ts - Add type guards

// ============================================
// TYPE GUARDS
// ============================================

export function isChallenge(obj: unknown): obj is Challenge {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'type' in obj &&
    'question' in obj &&
    ['explain', 'apply', 'counter'].includes((obj as Challenge).type)
  );
}

export function isMessage(obj: unknown): obj is Message {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'role' in obj &&
    'content' in obj &&
    ['user', 'assistant', 'system'].includes((obj as Message).role)
  );
}

export function isWorkoutData(obj: unknown): obj is WorkoutData {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'type' in obj
  );
}

export function isValidEngine(engine: string): engine is Engine {
  return ['cognitive', 'investment', 'fitness'].includes(engine);
}

export function isValidBookStatus(status: string): status is BookStatus {
  return ['active', 'completed', 'paused'].includes(status);
}

export function isValidSessionStatus(status: string): status is SessionStatus {
  return ['pending', 'in_progress', 'completed'].includes(status);
}

export function isValidLogType(type: string): type is LogType {
  return ['workout', 'nutrition', 'sleep', 'weight', 'steps'].includes(type);
}
```

### Step 4: Create Utility Types

```typescript
// db/types.ts - Add utility types

// ============================================
// UTILITY TYPES
// ============================================

// Make all properties optional except id
export type UpdatePayload<T> = Partial<Omit<T, 'id'>> & { id: string };

// Extract user-owned tables
export type UserOwnedTable =
  | 'books'
  | 'learning_sessions'
  | 'model_cards'
  | 'holdings'
  | 'theses'
  | 'investment_briefings'
  | 'fitness_goals'
  | 'fitness_logs'
  | 'fitness_status'
  | 'conversations';

// Pagination params
export type PaginationParams = {
  page?: number;
  limit?: number;
  offset?: number;
};

// Date range params
export type DateRangeParams = {
  startDate?: Date | string;
  endDate?: Date | string;
};

// Common query result
export type QueryResult<T> = {
  data: T[];
  count: number;
  hasMore: boolean;
};
```

### Step 5: Generate Supabase Types (Optional)

If you want to use Supabase's generated types alongside Drizzle:

```bash
# Install Supabase CLI if not installed
npm install -g supabase

# Generate types from remote database
supabase gen types typescript --project-id YOUR_PROJECT_ID > db/supabase-types.ts
```

Or create a manual mapping in `db/types.ts` (already done in task5-order1).

### Step 6: Create Index Export

Update `db/index.ts` to export types:

```typescript
// db/index.ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// Export schema
export { schema };

// Export all types
export * from './types';

// Database connection (existing code)
// ...
```

### Step 7: Create Type Documentation

Create `db/TYPES.md`:

```markdown
# Database Types Reference

## Entity Types

| Type | Table | Description |
|------|-------|-------------|
| `User` / `NewUser` | users | User account |
| `Book` / `NewBook` | books | Books being learned |
| `LearningSession` / `NewLearningSession` | learning_sessions | Daily learning sessions |
| `ModelCard` / `NewModelCard` | model_cards | Mental model cards |
| `Holding` / `NewHolding` | holdings | Portfolio holdings |
| `Thesis` / `NewThesis` | theses | Investment theses |
| `InvestmentBriefing` / `NewInvestmentBriefing` | investment_briefings | Daily briefings |
| `FitnessGoal` / `NewFitnessGoal` | fitness_goals | Fitness goals |
| `FitnessLog` / `NewFitnessLog` | fitness_logs | Daily fitness logs |
| `FitnessStatusRecord` / `NewFitnessStatus` | fitness_status | Daily status |
| `Conversation` / `NewConversation` | conversations | Chat history |

## JSON Column Types

| Type | Used In | Description |
|------|---------|-------------|
| `Challenge` | learning_sessions.challenges | Challenge question |
| `ChallengeResponse` | learning_sessions.responses | User answers |
| `ChallengeFeedback` | learning_sessions.feedback | AI feedback |
| `MarketDataPoint` | investment_briefings.market_data | Stock data |
| `RiskFlag` | investment_briefings.risk_flags | Risk alerts |
| `WorkoutData` | fitness_logs.data | Workout log |
| `Message` | conversations.messages | Chat message |

## Enum Types

| Type | Values |
|------|--------|
| `Engine` | 'cognitive', 'investment', 'fitness' |
| `BookStatus` | 'active', 'completed', 'paused' |
| `SessionStatus` | 'pending', 'in_progress', 'completed' |
| `ThesisStatus` | 'active', 'closed', 'watching' |
| `GoalStatus` | 'active', 'achieved', 'abandoned' |
| `GoalCategory` | 'weight', 'strength', 'cardio', 'habit', 'nutrition' |
| `LogType` | 'workout', 'nutrition', 'sleep', 'weight', 'steps' |
```

---

## Output Files

| File | Purpose |
|------|---------|
| `db/types.ts` | Complete type definitions |
| `db/index.ts` | Updated exports |
| `db/TYPES.md` | Type documentation |

---

## Verification

```typescript
// Test file: scripts/test-types.ts
import {
  // Entity types
  User, NewUser,
  Book, NewBook,
  LearningSession,
  ModelCard,
  Holding,
  Thesis,
  InvestmentBriefing,
  FitnessGoal,
  FitnessLog,
  FitnessStatusRecord,
  Conversation,
  
  // JSON types
  Challenge,
  Message,
  WorkoutData,
  MarketDataPoint,
  
  // Enums
  Engine,
  BookStatus,
  LogType,
  
  // Type guards
  isChallenge,
  isMessage,
  isValidEngine,
  
  // Utilities
  UpdatePayload,
  PaginationParams,
} from '@/db/types';

// Test type inference
const user: User = {
  id: '123',
  email: 'test@example.com',
  createdAt: new Date().toISOString(),
};

const challenge: Challenge = {
  type: 'explain',
  question: 'What is this concept?',
};

const message: Message = {
  role: 'user',
  content: 'Hello',
};

// Test type guards
console.log('isChallenge:', isChallenge(challenge)); // true
console.log('isMessage:', isMessage(message)); // true
console.log('isValidEngine:', isValidEngine('cognitive')); // true

// Test utility types
const updateBook: UpdatePayload<Book> = {
  id: '123',
  title: 'New Title',
};

console.log('✓ All types work correctly');
```

---

## Acceptance Criteria

- [ ] All 11 entity types exported (Select + Insert)
- [ ] All JSON column types defined
- [ ] All enum types defined
- [ ] Type guards for runtime checking
- [ ] Utility types available
- [ ] Full IDE autocomplete works
- [ ] No TypeScript errors
- [ ] Types match database schema

---

## Notes

- Types are inferred from Drizzle schema (single source of truth)
- JSON column types provide structure for JSONB columns
- Type guards help with runtime validation
- The `Database` type maintains Supabase compatibility
- Update `db/types.ts` if schema changes
