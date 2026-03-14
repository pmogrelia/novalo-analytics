# NOVALO — Product Specification v2.0

> **Personal Cognitive & Life Operating System**
> 
> A closed-loop self-improvement engine that continuously upgrades how you think, how you make money, and how you manage your body.

---

## Philosophy: Simplified but Complete

This spec applies first-principles thinking to deliver **all 3 engines** with **minimal complexity**:

| Simplification | Before | After | Why |
|----------------|--------|-------|-----|
| **LLM Strategy** | Multi-model routing (4 models) | **Claude Sonnet 4 only** | 1 user, ~$5-15/mo — not worth routing complexity |
| **Memory** | 3-tier Mem0 + Redis + pgvector | **Simple Postgres** | No semantic caching needed for 1 user |
| **Schema** | 15+ tables with vectors | **11 tables, no vectors** | Add complexity when proven needed |
| **Background Jobs** | ✅ Keep Inngest | ✅ Keep Inngest | Timeout problem is real |
| **Engines** | ✅ All 3 | ✅ All 3 | Core vision intact |
| **Timeline** | 6 weeks | **5 weeks** | Simpler = faster |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [AI/LLM Architecture](#2-aillm-architecture)
3. [Three Engines Design](#3-three-engines-design)
4. [Database Schema](#4-database-schema)
5. [Tech Stack](#5-tech-stack)
6. [Backend Architecture](#6-backend-architecture)
7. [Frontend Architecture](#7-frontend-architecture)
8. [Infrastructure](#8-infrastructure)
9. [Cost Model](#9-cost-model)
10. [Implementation Roadmap](#10-implementation-roadmap)
11. [Architecture Decision Records](#11-architecture-decision-records)
12. [What to Add Later](#12-what-to-add-later)

---

## 1. Executive Summary

### Problem Statement

Current self-improvement tools are fragmented and passive:
- **Learning apps** deliver summaries, not understanding — you consume but don't retain
- **Investment tools** show data, not insight — price alerts without thesis validation
- **Fitness trackers** display metrics, not decisions — you see numbers but don't know what to change

The fundamental problem: these tools do the thinking FOR you, which means YOU don't improve.

### Solution: Three Integrated Engines

| Engine | Purpose | Core Mechanism |
|--------|---------|----------------|
| **Cognitive (Mind)** | Install mental models, not summaries | Challenge-first learning with retrieval practice |
| **Investment (Money)** | Improve capital allocation decisions | Thesis validation, not price alerts |
| **Fitness (Body)** | Maintain execution discipline | Behavioral accountability, not tracking |

**Key Design Principle**: Friction is the feature. The system forces YOU to think, then corrects and fills gaps.

### Success Criteria

1. **Cognitive**: Recall and apply mental models 2+ weeks after learning session
2. **Investment**: Measurably fewer emotional trades, better decision documentation
3. **Fitness**: Consistent adherence to goals, clear understanding of what to adjust

### Constraints

| Constraint | Decision |
|------------|----------|
| **Timeline** | 5 weeks to working POC |
| **Team** | Solo + AI (Cursor as pair programmer) |
| **Complexity** | Biggest risk — keep it simple or you'll abandon it |
| **LLM Costs** | Optimize for quality, not cost (single user) |

---

## 2. AI/LLM Architecture

### Model Strategy: Claude Only (Simplified)

**Decision**: Use **Claude Sonnet 4** (`claude-sonnet-4-20250514`) for everything.

**Why not multi-model routing?**

| Factor | Multi-Model | Claude Only |
|--------|-------------|-------------|
| Monthly LLM cost | ~$6-12 | ~$5-15 |
| API integrations | 3 (Anthropic, DeepSeek, Together) | 1 (Anthropic) |
| Routing logic | Complex | None |
| Quality variance | Yes | Consistent |
| Debugging | Hard | Easy |

**The math**: At ~$3/M input tokens and ~$15/M output tokens, your estimated ~50K tokens/day = **~$10-15/month**. Multi-model routing saves maybe $5/month but adds significant complexity.

**Revisit when**: LLM costs exceed $100/month.

### LLM Integration

```typescript
// lib/claude.ts
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();

export async function chat(params: {
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  maxTokens?: number;
}) {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: params.maxTokens ?? 4000,
    system: params.system,
    messages: params.messages
  });
  
  return response.content[0].type === 'text' 
    ? response.content[0].text 
    : '';
}

// For streaming responses (chat interface)
export async function streamChat(params: {
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
}) {
  return client.messages.stream({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4000,
    system: params.system,
    messages: params.messages
  });
}
```

### Token Budget (Estimated Daily Usage)

| Engine | Task | Input Tokens | Output Tokens | Cost/Day |
|--------|------|--------------|---------------|----------|
| Cognitive | Daily packet generation | ~4,000 | ~1,000 | ~$0.03 |
| Cognitive | Challenge + correction | ~3,000 | ~1,500 | ~$0.03 |
| Cognitive | Chat (5 exchanges) | ~5,000 | ~2,500 | ~$0.05 |
| Investment | Daily briefing | ~6,000 | ~1,500 | ~$0.04 |
| Investment | Chat (3 exchanges) | ~4,000 | ~2,000 | ~$0.04 |
| Fitness | Daily status | ~2,000 | ~500 | ~$0.01 |
| Fitness | Chat (2 exchanges) | ~1,500 | ~800 | ~$0.02 |
| **Total** | | ~25,500 | ~9,800 | **~$0.22/day** |

**Monthly projection**: ~$7/month base, ~$15/month with heavy chat usage.

### Memory Architecture: Simple Postgres (No Redis, No Vectors)

**Decision**: Store everything in Postgres. No semantic caching, no embeddings.

**Why?**
- You have 1 user
- No repeated queries to cache
- No need for semantic similarity search (yet)
- Simpler = ships faster

**What gets stored:**

| Data | Storage | Retrieval |
|------|---------|-----------|
| Conversation history | Postgres JSON column | Direct query by session |
| Mental model cards | Postgres text | Query by book/date |
| Investment theses | Postgres text | Query by symbol/status |
| Fitness logs | Postgres JSONB | Query by date range |

**Add vectors/caching when**: You need semantic search across 1000+ model cards, or similar queries repeat frequently.

### Prompt Management

**YAML config files** — version controlled, easy to iterate:

```yaml
# prompts/cognitive/challenge_generation.yaml
name: challenge_generation
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.7

system_prompt: |
  You are a Socratic tutor whose job is to CHALLENGE the user's understanding,
  not explain concepts to them. Your goal is to force retrieval and reconstruction.
  
  RULES:
  1. Generate questions that force RETRIEVAL, not recognition
  2. Make questions specific to the concept, not generic
  3. Include at least one "when does this NOT apply" question
  4. Keep language clear and direct
  
  CONTEXT:
  - Current book: {{book_title}}
  - Today's concept: {{concept}}
  - Previously installed concepts: {{installed_concepts}}

user_prompt_template: |
  Today's content slice (~2000 words):
  ---
  {{content_slice}}
  ---
  
  Generate:
  1. The single most important concept in this slice (1 sentence name)
  2. An "explain in your own words" challenge
  3. A "real-world application" challenge
  4. A "counterexample" challenge (when does this fail?)
  
  Output as JSON:
  {
    "concept_name": "...",
    "challenges": [
      {"type": "explain", "question": "..."},
      {"type": "apply", "question": "..."},
      {"type": "counter", "question": "..."}
    ]
  }
```

```yaml
# prompts/cognitive/correction.yaml
name: correction_and_model_card
version: 1.0.0
model: claude-sonnet-4-20250514
temperature: 0.3

system_prompt: |
  You are a Socratic tutor providing feedback. Be:
  - Direct but encouraging
  - Specific about what's correct vs incorrect
  - Focused on understanding, not perfection
  
  The concept being learned: {{concept_name}}
  Source material excerpt: {{content_slice}}

user_prompt_template: |
  The student answered these challenges:
  
  Q1 (Explain): {{question_1}}
  A1: {{answer_1}}
  
  Q2 (Apply): {{question_2}}
  A2: {{answer_2}}
  
  Q3 (Counter): {{question_3}}
  A3: {{answer_3}}
  
  Provide:
  1. Feedback on each answer (what's right, what needs correction)
  2. Fill any gaps in understanding
  3. A crisp MODEL CARD (3-5 sentences capturing the essence)
  4. Tomorrow's DRILL (one application prompt for retrieval practice)
  
  Output as JSON:
  {
    "feedback": {
      "q1": {"correct": [...], "needs_work": [...], "correction": "..."},
      "q2": {...},
      "q3": {...}
    },
    "gaps_filled": "...",
    "model_card": "...",
    "tomorrow_drill": "..."
  }
```

---

## 3. Three Engines Design

### Engine 1: Cognitive (Mind)

**Goal**: Install mental models, not summaries.

**Daily Flow**:

```
6:00 AM - Inngest cron triggers
    │
    ▼
┌─────────────────────────────────────────────────────────────────┐
│ PACKET GENERATION (Inngest step function, no timeout)          │
│                                                                 │
│ Step 1: Get current book + progress position                   │
│ Step 2: Extract next ~2000 words as "today's slice"            │
│ Step 3: Call Claude to generate challenges                     │
│ Step 4: Store packet in database                               │
│ Step 5: Send push notification                                 │
└─────────────────────────────────────────────────────────────────┘
    │
    ▼
User opens app (morning)
    │
    ▼
┌─────────────────────────────────────────────────────────────────┐
│ CHALLENGE SESSION (~15-30 min)                                  │
│                                                                 │
│ 1. Display today's concept name + challenges                   │
│ 2. User writes responses (free text)                           │
│ 3. Submit to Claude for correction                             │
│ 4. Display feedback + model card                               │
│ 5. Save model card to library                                  │
│ 6. Show tomorrow's drill                                       │
└─────────────────────────────────────────────────────────────────┘
```

**Chat Mode**: After completing daily challenge, user can chat with the concept:
- "Why does this matter?"
- "Give me another example"
- "How does this relate to [previous concept]?"

---

### Engine 2: Investment (Money)

**Goal**: Improve capital allocation decisions through thesis validation.

**Daily Flow**:

```
7:00 AM (weekdays) - Inngest cron triggers
    │
    ▼
┌─────────────────────────────────────────────────────────────────┐
│ BRIEFING GENERATION                                             │
│                                                                 │
│ Step 1: Fetch portfolio holdings                               │
│ Step 2: Fetch market prices (Alpha Vantage)                    │
│ Step 3: Fetch relevant news (optional enrichment)              │
│ Step 4: Claude analyzes vs stored theses:                      │
│         - What changed since yesterday?                        │
│         - Does this affect any thesis?                         │
│         - Risk signals?                                        │
│         - Questions YOU should be asking                       │
│ Step 5: Store briefing + notify                                │
└─────────────────────────────────────────────────────────────────┘
```

**Key Data**:
- **Holdings**: Symbol, shares, cost basis
- **Theses**: Why you bought, risk factors, exit criteria
- **Briefings**: Daily analysis stored for history

**Chat Mode**:
- "Explain today's move in NVDA"
- "What could break my thesis on X?"
- "Compare my portfolio to current macro trends"

---

### Engine 3: Fitness (Body)

**Goal**: Behavioral accountability, not tracking.

**Daily Flow**:

```
6:00 AM - Inngest cron triggers
    │
    ▼
┌─────────────────────────────────────────────────────────────────┐
│ STATUS GENERATION                                               │
│                                                                 │
│ Step 1: Fetch fitness goals                                    │
│ Step 2: Fetch recent logs (last 14 days)                       │
│ Step 3: Claude evaluates:                                      │
│         - Adherence vs goals                                   │
│         - Trend analysis                                       │
│         - What's slipping?                                     │
│         - What to adjust TODAY                                 │
│         - Behavioral triggers (e.g., sleep low → lower intensity)│
│ Step 4: Store status + notify                                  │
└─────────────────────────────────────────────────────────────────┘
```

**Key Data**:
- **Goals**: Category (weight, strength, cardio, habit), metric, target, deadline
- **Logs**: Daily entries (workout, nutrition, sleep, weight, steps)
- **Status**: Daily AI analysis

**Chat Mode**:
- "Should I push or recover today?"
- "Why is weight stalled?"
- "Adjust plan for busy week"

---

## 4. Database Schema

**11 tables total** — minimal but complete for all 3 engines.

```sql
-- ============================================
-- CORE
-- ============================================

-- Users (single user, but future-proof)
create table users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  created_at timestamptz default now()
);

-- ============================================
-- COGNITIVE ENGINE (Mind)
-- ============================================

-- Books being learned
create table books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  title text not null,
  author text,
  content text not null,              -- Full text (no chunking)
  total_words int not null,
  current_position int default 0,     -- Word position for slicing
  status text default 'active' check (status in ('active', 'completed', 'paused')),
  created_at timestamptz default now()
);

-- Learning sessions
create table learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  book_id uuid references books(id) on delete cascade,
  session_date date not null,
  concept_name text not null,
  content_slice text not null,
  challenges jsonb not null,          -- Array of challenge questions
  responses jsonb,                    -- User's answers
  feedback jsonb,                     -- Claude's corrections
  model_card text,                    -- The 3-5 sentence summary
  tomorrow_drill text,
  status text default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  completed_at timestamptz,
  created_at timestamptz default now(),
  unique(user_id, session_date)       -- One session per day
);

-- Mental model library
create table model_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  session_id uuid references learning_sessions(id) on delete set null,
  book_id uuid references books(id) on delete set null,
  concept_name text not null,
  model_card text not null,
  applications jsonb,
  failure_cases jsonb,
  last_reviewed timestamptz,
  review_count int default 0,
  created_at timestamptz default now()
);

-- ============================================
-- INVESTMENT ENGINE (Money)
-- ============================================

-- Portfolio holdings
create table holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  symbol text not null,
  shares numeric not null,
  cost_basis numeric,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(user_id, symbol)
);

-- Investment theses
create table theses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  symbol text not null,
  thesis text not null,
  entry_reasons jsonb,
  risk_factors jsonb,
  exit_criteria jsonb,
  status text default 'active' check (status in ('active', 'closed', 'watching')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Daily investment briefings
create table investment_briefings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  briefing_date date not null,
  market_data jsonb,                  -- Prices, changes
  analysis text not null,             -- Claude's briefing
  risk_flags jsonb,
  questions jsonb,                    -- Questions to consider
  created_at timestamptz default now(),
  unique(user_id, briefing_date)
);

-- ============================================
-- FITNESS ENGINE (Body)
-- ============================================

-- Fitness goals
create table fitness_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  category text not null check (category in ('weight', 'strength', 'cardio', 'habit', 'nutrition')),
  metric text not null,
  target_value numeric not null,
  target_unit text not null,
  deadline date,
  status text default 'active' check (status in ('active', 'achieved', 'abandoned')),
  created_at timestamptz default now()
);

-- Fitness logs
create table fitness_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  log_date date not null,
  log_type text not null check (log_type in ('workout', 'nutrition', 'sleep', 'weight', 'steps')),
  data jsonb not null,
  notes text,
  created_at timestamptz default now(),
  unique(user_id, log_date, log_type)
);

-- Daily fitness status
create table fitness_status (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  status_date date not null,
  analysis text not null,             -- Claude's analysis
  on_track jsonb,                     -- Which goals are on track
  adjustments jsonb,                  -- What to adjust today
  created_at timestamptz default now(),
  unique(user_id, status_date)
);

-- ============================================
-- SHARED
-- ============================================

-- Conversation history (for chat context)
create table conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  engine text not null check (engine in ('cognitive', 'investment', 'fitness')),
  session_id uuid,                    -- Optional link to specific session
  messages jsonb not null,            -- Array of {role, content}
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- INDEXES
-- ============================================

create index idx_books_user on books(user_id);
create index idx_sessions_user_date on learning_sessions(user_id, session_date);
create index idx_models_user on model_cards(user_id);
create index idx_holdings_user on holdings(user_id);
create index idx_theses_user_symbol on theses(user_id, symbol);
create index idx_briefings_user_date on investment_briefings(user_id, briefing_date);
create index idx_goals_user on fitness_goals(user_id);
create index idx_logs_user_date on fitness_logs(user_id, log_date);
create index idx_status_user_date on fitness_status(user_id, status_date);
create index idx_conversations_user_engine on conversations(user_id, engine);

-- ============================================
-- ROW LEVEL SECURITY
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

-- RLS Policies (user can only access own data)
create policy "Users own data" on users for all using (auth.uid() = id);
create policy "Users own books" on books for all using (auth.uid() = user_id);
create policy "Users own sessions" on learning_sessions for all using (auth.uid() = user_id);
create policy "Users own models" on model_cards for all using (auth.uid() = user_id);
create policy "Users own holdings" on holdings for all using (auth.uid() = user_id);
create policy "Users own theses" on theses for all using (auth.uid() = user_id);
create policy "Users own briefings" on investment_briefings for all using (auth.uid() = user_id);
create policy "Users own goals" on fitness_goals for all using (auth.uid() = user_id);
create policy "Users own logs" on fitness_logs for all using (auth.uid() = user_id);
create policy "Users own status" on fitness_status for all using (auth.uid() = user_id);
create policy "Users own conversations" on conversations for all using (auth.uid() = user_id);
```

---

## 5. Tech Stack

| Layer | Technology | Why |
|-------|------------|-----|
| **Frontend** | Next.js 15 (App Router) | SSR, Vercel-native, mobile-first |
| **Styling** | Tailwind CSS + shadcn/ui | Fast iteration, accessible |
| **State** | React useState + Server Components | Simple enough for this app |
| **Database** | Supabase (Postgres) | Auth included, managed, free tier |
| **ORM** | Drizzle | Type-safe, lightweight |
| **LLM** | Claude Sonnet 4 | Best reasoning, single provider |
| **LLM SDK** | Vercel AI SDK | Streaming, TypeScript-native |
| **Background Jobs** | Inngest | Solves timeout problem, free tier |
| **File Parsing** | LangChain loaders | PDF/EPUB extraction |
| **Hosting** | Vercel | Zero-config Next.js |
| **Market Data** | Alpha Vantage | Free tier (25 requests/day) |

### File Structure

```
novalo/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── callback/page.tsx
│   ├── (dashboard)/
│   │   ├── page.tsx                 # Daily feed (all 3 engines)
│   │   ├── mind/
│   │   │   ├── page.tsx             # Cognitive engine home
│   │   │   ├── session/page.tsx     # Active learning session
│   │   │   ├── library/page.tsx     # Model card library
│   │   │   └── upload/page.tsx      # Book upload
│   │   ├── money/
│   │   │   ├── page.tsx             # Investment engine home
│   │   │   ├── portfolio/page.tsx   # Holdings management
│   │   │   └── theses/page.tsx      # Thesis management
│   │   ├── body/
│   │   │   ├── page.tsx             # Fitness engine home
│   │   │   ├── goals/page.tsx       # Goals management
│   │   │   └── log/page.tsx         # Daily logging
│   │   └── layout.tsx
│   ├── api/
│   │   ├── inngest/route.ts         # Inngest webhook
│   │   ├── chat/route.ts            # Streaming chat endpoint
│   │   ├── cognitive/
│   │   │   ├── session/route.ts
│   │   │   └── upload/route.ts
│   │   ├── investment/
│   │   │   ├── holdings/route.ts
│   │   │   └── theses/route.ts
│   │   └── fitness/
│   │       ├── goals/route.ts
│   │       └── log/route.ts
│   └── layout.tsx
├── components/
│   ├── ui/                          # shadcn components
│   ├── feed/
│   │   ├── DailyFeed.tsx
│   │   └── EngineCard.tsx
│   ├── cognitive/
│   │   ├── ChallengeCard.tsx
│   │   ├── ResponseInput.tsx
│   │   └── ModelCard.tsx
│   ├── investment/
│   │   ├── BriefingCard.tsx
│   │   └── ThesisForm.tsx
│   ├── fitness/
│   │   ├── StatusCard.tsx
│   │   └── LogForm.tsx
│   └── chat/
│       ├── ChatInterface.tsx
│       └── MessageList.tsx
├── lib/
│   ├── supabase.ts
│   ├── claude.ts
│   ├── inngest/
│   │   ├── client.ts
│   │   └── functions.ts
│   └── prompts.ts
├── db/
│   └── schema.ts                    # Drizzle schema
└── prompts/
    ├── cognitive/
    │   ├── challenge_generation.yaml
    │   └── correction.yaml
    ├── investment/
    │   └── briefing.yaml
    └── fitness/
        └── status.yaml
```

---

## 6. Backend Architecture

### Background Jobs (Inngest)

**Why Inngest (not just Vercel Cron)?**

The user explicitly stated this is a "BIG ISSUE" they've hit before. Vercel serverless has a **60-second timeout**. Daily packet generation can take 2-5 minutes with LLM calls.

**Inngest solves this** with step functions — each step can run independently with no timeout.

```typescript
// lib/inngest/functions.ts
import { inngest } from './client';
import { chat } from '@/lib/claude';
import { db } from '@/lib/supabase';

// ============================================
// COGNITIVE ENGINE: Daily Packet
// ============================================

export const generateCognitivePacket = inngest.createFunction(
  { id: 'cognitive-daily-packet' },
  { cron: '0 6 * * *' }, // 6 AM daily
  async ({ step }) => {
    // Step 1: Get context
    const context = await step.run('fetch-context', async () => {
      const book = await db.getActiveBook();
      if (!book) return null;
      
      const slice = extractSlice(book.content, book.current_position, 2000);
      const installedConcepts = await db.getInstalledConcepts(book.id);
      
      return { book, slice, installedConcepts };
    });
    
    if (!context) return { skipped: true, reason: 'No active book' };

    // Step 2: Generate challenges (can take 60+ seconds)
    const challenges = await step.run('generate-challenges', async () => {
      const response = await chat({
        system: getChallengeSystemPrompt(context),
        messages: [{ role: 'user', content: getChallengeUserPrompt(context) }]
      });
      return JSON.parse(response);
    });

    // Step 3: Store packet
    const session = await step.run('store-packet', async () => {
      return await db.createLearningSession({
        bookId: context.book.id,
        sessionDate: new Date(),
        conceptName: challenges.concept_name,
        contentSlice: context.slice,
        challenges: challenges.challenges,
        status: 'pending'
      });
    });

    // Step 4: Update book position
    await step.run('update-progress', async () => {
      await db.updateBookPosition(context.book.id, context.book.current_position + 2000);
    });

    // Step 5: Send notification
    await step.run('notify', async () => {
      await sendPushNotification({
        title: 'Mind: New Challenge Ready',
        body: `Today's concept: ${challenges.concept_name}`
      });
    });

    return { success: true, sessionId: session.id };
  }
);

// ============================================
// INVESTMENT ENGINE: Daily Briefing
// ============================================

export const generateInvestmentBriefing = inngest.createFunction(
  { id: 'investment-daily-briefing' },
  { cron: '0 7 * * 1-5' }, // 7 AM weekdays only
  async ({ step }) => {
    // Step 1: Fetch portfolio
    const portfolio = await step.run('fetch-portfolio', async () => {
      const holdings = await db.getHoldings();
      const theses = await db.getTheses();
      return { holdings, theses };
    });

    if (portfolio.holdings.length === 0) {
      return { skipped: true, reason: 'No holdings' };
    }

    // Step 2: Fetch market data
    const marketData = await step.run('fetch-market', async () => {
      const symbols = portfolio.holdings.map(h => h.symbol);
      return await fetchMarketData(symbols);
    });

    // Step 3: Generate briefing
    const briefing = await step.run('generate-briefing', async () => {
      const response = await chat({
        system: getBriefingSystemPrompt(),
        messages: [{
          role: 'user',
          content: getBriefingUserPrompt({ portfolio, marketData })
        }]
      });
      return JSON.parse(response);
    });

    // Step 4: Store briefing
    await step.run('store-briefing', async () => {
      await db.createInvestmentBriefing({
        briefingDate: new Date(),
        marketData,
        analysis: briefing.analysis,
        riskFlags: briefing.risk_flags,
        questions: briefing.questions
      });
    });

    // Step 5: Notify
    await step.run('notify', async () => {
      await sendPushNotification({
        title: 'Money: Daily Briefing Ready',
        body: briefing.summary || 'Your portfolio analysis is ready'
      });
    });

    return { success: true };
  }
);

// ============================================
// FITNESS ENGINE: Daily Status
// ============================================

export const generateFitnessStatus = inngest.createFunction(
  { id: 'fitness-daily-status' },
  { cron: '0 6 * * *' }, // 6 AM daily
  async ({ step }) => {
    // Step 1: Fetch goals and logs
    const data = await step.run('fetch-data', async () => {
      const goals = await db.getFitnessGoals();
      const logs = await db.getRecentLogs(14); // 2 weeks
      return { goals, logs };
    });

    if (data.goals.length === 0) {
      return { skipped: true, reason: 'No goals set' };
    }

    // Step 2: Generate status
    const status = await step.run('generate-status', async () => {
      const response = await chat({
        system: getStatusSystemPrompt(),
        messages: [{
          role: 'user',
          content: getStatusUserPrompt(data)
        }]
      });
      return JSON.parse(response);
    });

    // Step 3: Store status
    await step.run('store-status', async () => {
      await db.createFitnessStatus({
        statusDate: new Date(),
        analysis: status.analysis,
        onTrack: status.on_track,
        adjustments: status.adjustments
      });
    });

    // Step 4: Notify
    await step.run('notify', async () => {
      await sendPushNotification({
        title: 'Body: Daily Status Ready',
        body: status.summary || 'Your fitness analysis is ready'
      });
    });

    return { success: true };
  }
);
```

### Streaming Chat Endpoint

```typescript
// app/api/chat/route.ts
import { streamText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { db } from '@/lib/supabase';

export async function POST(req: Request) {
  const { engine, messages, context } = await req.json();
  
  // Get system prompt based on engine
  const systemPrompt = getSystemPrompt(engine, context);
  
  // Stream response
  const result = streamText({
    model: anthropic('claude-sonnet-4-20250514'),
    system: systemPrompt,
    messages,
  });
  
  return result.toDataStreamResponse();
}

function getSystemPrompt(engine: string, context: any) {
  switch (engine) {
    case 'cognitive':
      return `You are helping the user understand the concept: ${context.conceptName}.
              Source material: ${context.contentSlice}
              Their model card so far: ${context.modelCard}
              Be Socratic - ask questions, probe understanding.`;
    
    case 'investment':
      return `You are a personal investment analyst.
              Portfolio: ${JSON.stringify(context.holdings)}
              Theses: ${JSON.stringify(context.theses)}
              Today's briefing: ${context.briefing}
              Help analyze positions and validate theses.`;
    
    case 'fitness':
      return `You are a fitness coach focused on accountability.
              Goals: ${JSON.stringify(context.goals)}
              Recent logs: ${JSON.stringify(context.logs)}
              Today's status: ${context.status}
              Help with training decisions and adjustments.`;
    
    default:
      return 'You are a helpful assistant.';
  }
}
```

---

## 7. Frontend Architecture

### Mobile-First Design

The app is **mobile-first** — used primarily on phone.

**Daily Feed** (swipeable on mobile):

```tsx
// app/(dashboard)/page.tsx
export default async function DailyFeed() {
  const [cognitive, investment, fitness] = await Promise.all([
    getTodaysCognitiveSession(),
    getTodaysInvestmentBriefing(),
    getTodaysFitnessStatus()
  ]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur border-b p-4">
        <h1 className="text-xl font-semibold">Today</h1>
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString('en-US', { 
            weekday: 'long', 
            month: 'long', 
            day: 'numeric' 
          })}
        </p>
      </header>

      <main className="p-4 space-y-4">
        {/* Mind Card */}
        <EngineCard
          engine="mind"
          title="Mind"
          icon={<Brain className="h-5 w-5" />}
          status={cognitive?.status}
          preview={cognitive?.conceptName}
          href="/mind"
        />

        {/* Money Card */}
        <EngineCard
          engine="money"
          title="Money"
          icon={<TrendingUp className="h-5 w-5" />}
          status={investment?.status}
          preview={investment?.summary}
          href="/money"
        />

        {/* Body Card */}
        <EngineCard
          engine="body"
          title="Body"
          icon={<Activity className="h-5 w-5" />}
          status={fitness?.status}
          preview={fitness?.summary}
          href="/body"
        />
      </main>
    </div>
  );
}
```

### Challenge Session Flow

```tsx
// app/(dashboard)/mind/session/page.tsx
'use client';

import { useState } from 'react';
import { useChat } from 'ai/react';

export default function ChallengeSession() {
  const [step, setStep] = useState<'challenges' | 'feedback' | 'chat'>('challenges');
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<any>(null);

  const { messages, input, handleSubmit, setInput } = useChat({
    api: '/api/chat',
    body: { engine: 'cognitive', context: { /* ... */ } }
  });

  // Step 1: Answer challenges
  if (step === 'challenges') {
    return (
      <div className="p-4 space-y-6">
        <h2 className="text-lg font-semibold">{session.conceptName}</h2>
        
        {session.challenges.map((challenge, i) => (
          <div key={i} className="space-y-2">
            <p className="font-medium">{challenge.question}</p>
            <Textarea
              value={responses[i] || ''}
              onChange={(e) => setResponses({ ...responses, [i]: e.target.value })}
              placeholder="Your answer..."
              rows={4}
            />
          </div>
        ))}

        <Button onClick={submitResponses} disabled={Object.keys(responses).length < 3}>
          Submit Answers
        </Button>
      </div>
    );
  }

  // Step 2: View feedback + model card
  if (step === 'feedback') {
    return (
      <div className="p-4 space-y-6">
        <h2 className="text-lg font-semibold">Feedback</h2>
        
        {/* Feedback on each answer */}
        {Object.entries(feedback.feedback).map(([key, fb]: [string, any]) => (
          <div key={key} className="space-y-2 border-l-2 border-primary pl-4">
            <p className="text-green-600">✓ {fb.correct.join(', ')}</p>
            {fb.needs_work.length > 0 && (
              <p className="text-amber-600">△ {fb.needs_work.join(', ')}</p>
            )}
            <p className="text-sm text-muted-foreground">{fb.correction}</p>
          </div>
        ))}

        {/* Model Card */}
        <Card className="bg-primary/5">
          <CardHeader>
            <CardTitle>Model Card: {session.conceptName}</CardTitle>
          </CardHeader>
          <CardContent>
            <p>{feedback.model_card}</p>
          </CardContent>
        </Card>

        {/* Tomorrow's Drill */}
        <div className="p-4 bg-muted rounded-lg">
          <p className="text-sm font-medium">Tomorrow's Drill:</p>
          <p className="text-sm">{feedback.tomorrow_drill}</p>
        </div>

        <Button onClick={() => setStep('chat')}>
          Continue to Chat
        </Button>
      </div>
    );
  }

  // Step 3: Chat mode
  return (
    <div className="flex flex-col h-screen">
      <header className="p-4 border-b">
        <h2 className="font-semibold">{session.conceptName}</h2>
        <p className="text-sm text-muted-foreground">Ask follow-up questions</p>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m) => (
          <div key={m.id} className={cn(
            'p-3 rounded-lg max-w-[80%]',
            m.role === 'user' ? 'bg-primary text-primary-foreground ml-auto' : 'bg-muted'
          )}>
            {m.content}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question..."
          />
          <Button type="submit">Send</Button>
        </div>
      </form>
    </div>
  );
}
```

---

## 8. Infrastructure

### Services

| Service | Provider | Tier | Monthly Cost |
|---------|----------|------|--------------|
| Frontend + API | Vercel | Pro | $20 |
| Database + Auth | Supabase | Free | $0 |
| Background Jobs | Inngest | Free | $0 |
| LLM | Anthropic | Pay-as-you-go | ~$10-15 |
| Market Data | Alpha Vantage | Free | $0 |
| **Total** | | | **~$30-35** |

### Environment Variables

```bash
# .env.local

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Anthropic
ANTHROPIC_API_KEY=

# Inngest
INNGEST_SIGNING_KEY=
INNGEST_EVENT_KEY=

# Market Data
ALPHA_VANTAGE_API_KEY=

# Push Notifications (PWA)
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
```

---

## 9. Cost Model

### Monthly Breakdown

| Item | Cost |
|------|------|
| Vercel Pro | $20 |
| Supabase | $0 (free tier) |
| Inngest | $0 (free tier) |
| Claude API | ~$10-15 |
| Alpha Vantage | $0 (free tier) |
| **Total** | **~$30-35/month** |

### LLM Cost Details

| Task | Tokens/Day | Cost/Day |
|------|------------|----------|
| Cognitive packet generation | ~5,000 | ~$0.06 |
| Cognitive correction | ~4,500 | ~$0.06 |
| Investment briefing | ~7,500 | ~$0.08 |
| Fitness status | ~2,500 | ~$0.03 |
| Chat (varies) | ~10,000 | ~$0.15 |
| **Total** | ~30,000 | **~$0.38/day** |

**Monthly LLM cost**: ~$12 typical, ~$20 heavy usage

---

## 10. Implementation Roadmap

### Week 1: Foundation + Cognitive Engine

**Days 1-2: Project Setup**
- [ ] Create Next.js 15 project
- [ ] Configure Tailwind + shadcn/ui
- [ ] Set up Supabase project + schema
- [ ] Configure Drizzle ORM
- [ ] Implement Supabase Auth (magic link)

**Days 3-4: Cognitive Core**
- [ ] Book upload UI + PDF/EPUB parsing
- [ ] Inngest setup + cognitive cron job
- [ ] Challenge generation prompt
- [ ] Store daily packets

**Days 5-7: Cognitive UI**
- [ ] Daily feed page
- [ ] Challenge session flow
- [ ] Correction + model card display
- [ ] Model card library

### Week 2: Investment Engine

**Days 8-9: Investment Data**
- [ ] Holdings CRUD UI
- [ ] Thesis management UI
- [ ] Alpha Vantage integration

**Days 10-11: Investment Intelligence**
- [ ] Daily briefing generation (Inngest)
- [ ] Briefing display UI
- [ ] Investment chat interface

### Week 3: Fitness Engine

**Days 12-13: Fitness Data**
- [ ] Goals CRUD UI
- [ ] Logging interface (workout, nutrition, sleep, weight)

**Days 14-15: Fitness Intelligence**
- [ ] Daily status generation (Inngest)
- [ ] Status display UI
- [ ] Fitness chat interface

### Week 4: Integration

**Days 16-17: Unified Experience**
- [ ] Daily feed showing all 3 engines
- [ ] Cross-engine navigation
- [ ] Mobile responsiveness pass

**Days 18-19: Push Notifications**
- [ ] PWA manifest
- [ ] Service worker
- [ ] Push notification setup

### Week 5: Polish + Deploy

**Days 20-21: Testing**
- [ ] E2E tests for critical flows
- [ ] Bug fixes
- [ ] Performance optimization

**Days 22-25: Launch**
- [ ] Deploy to production
- [ ] Configure production Supabase
- [ ] Set up monitoring
- [ ] **Ship it**

---

## 11. Architecture Decision Records

### ADR-001: Claude Only (No Multi-Model Routing)

**Context**: Original spec proposed 3-tier model routing (Claude, DeepSeek, Llama).

**Decision**: Use Claude Sonnet 4 for everything.

**Rationale**:
- 1 user = cost optimization not worth complexity
- ~$10-15/month LLM cost is acceptable
- Single provider = simpler debugging
- Consistent quality across all tasks

**Revisit when**: LLM costs exceed $100/month.

---

### ADR-002: Simple Postgres (No Redis, No Vectors)

**Context**: Original spec proposed Mem0 pattern with Redis + pgvector.

**Decision**: Use plain Postgres with JSON columns.

**Rationale**:
- 1 user = no semantic cache benefit
- No repeated queries to cache
- Simpler schema, faster development
- Add vectors when needed for search

**Revisit when**: Need semantic search across 1000+ model cards.

---

### ADR-003: Keep Inngest (Despite Simplification)

**Context**: Feedback suggested Vercel Cron alone.

**Decision**: Keep Inngest for background jobs.

**Rationale**:
- User explicitly stated timeout is a "BIG ISSUE" they've hit before
- Vercel serverless has 60s timeout
- Daily packet generation can take 2-5 minutes
- Inngest step functions solve this with no timeout
- Free tier is generous (25K steps/month)

**This is non-negotiable for this project.**

---

### ADR-004: All 3 Engines (Not Cognitive Only)

**Context**: Feedback suggested building Cognitive only first.

**Decision**: Build all 3 engines.

**Rationale**:
- User explicitly wants all 3 (Mind, Money, Body)
- The "Life Operating System" vision requires all 3
- Cross-engine value (e.g., sleep affecting cognition)
- 5 weeks is achievable with simplified architecture

---

## 12. What to Add Later

### When LLM Costs > $100/month
- Multi-model routing (DeepSeek for reasoning, Llama for simple tasks)
- Prompt caching
- Response caching

### When You Have 1000+ Model Cards
- pgvector embeddings for semantic search
- "Find similar concepts" feature
- Cross-domain relationship graph

### When Chat Gets Heavy
- Redis for conversation context caching
- Semantic caching for repeated queries
- Streaming optimizations

### When You Want Integrations
- Apple Health / Google Fit for fitness data
- Brokerage API (Alpaca, Interactive Brokers)
- Notion export for model cards

### When You Want Spaced Repetition
- SM-2 algorithm for model card review scheduling
- Flashcard mode
- Review streak tracking

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0.0 | 2026-01-28 | Cursor + User | Initial specification |
| 1.1.0 | 2026-01-28 | Cursor + User | January 2026 AI models update |
| **2.0.0** | **2026-01-28** | **Cursor + User** | **Major simplification**: Claude-only, no Redis/vectors, 11 tables, 5-week timeline, all 3 engines |

---

*This specification is a living document. Ship fast, learn fast, add complexity only when proven needed.*
