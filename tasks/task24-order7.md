# Task 24: Chat Streaming API Endpoint

**Order**: 7 (API Routes)  
**Parallel With**: task25-order7, task26-order7, task27-order7  
**Dependencies**: Order 6 complete (background jobs, Claude integration)  
**Estimated Complexity**: Medium

---

## Objective

Create the streaming chat API endpoint that powers the chat interface for all three engines, using Vercel AI SDK for real-time responses.

---

## Requirements

### Functional Requirements

1. Streaming response endpoint
2. Support all three engines (cognitive, investment, fitness)
3. Load engine-specific context
4. Store conversation history
5. Handle authentication

### Non-Functional Requirements

1. Real-time streaming to client
2. Proper error handling
3. Context management (not too long)

---

## Implementation Steps

### Step 1: Create Chat API Route

Create `app/api/chat/route.ts`:

```typescript
// app/api/chat/route.ts
import { streamText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { createClient } from '@/lib/supabase/server';
import { conversationsDAL } from '@/lib/dal';
import { CLAUDE_MODEL } from '@/lib/claude';
import { getChatContext, type ChatContext } from './context';
import type { Engine, Message } from '@/db/types';

export const maxDuration = 60; // Allow up to 60 seconds for streaming

export async function POST(request: Request) {
  // Authenticate
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const userId = user.id;

  // Parse request
  const body = await request.json();
  const { 
    messages, 
    engine, 
    contextId, // Optional: session ID for cognitive, briefing ID for investment, etc.
  } = body as {
    messages: { role: 'user' | 'assistant'; content: string }[];
    engine: Engine;
    contextId?: string;
  };

  // Validate engine
  if (!['cognitive', 'investment', 'fitness'].includes(engine)) {
    return new Response(JSON.stringify({ error: 'Invalid engine' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    // Get or create conversation
    const conversation = await conversationsDAL.getOrCreate(userId, engine, contextId);

    // Load engine-specific context
    const context = await getChatContext(userId, engine, contextId);
    
    if (!context) {
      return new Response(JSON.stringify({ error: 'Failed to load context' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Build system prompt
    const systemPrompt = buildSystemPrompt(engine, context);

    // Get conversation history for context
    const history = await conversationsDAL.getRecentMessages(userId, conversation.id, 10);
    const formattedHistory = conversationsDAL.formatForLLM(history);

    // Combine history with new messages
    const allMessages = [...formattedHistory, ...messages];

    // Store user message
    const lastUserMessage = messages.find(m => m.role === 'user');
    if (lastUserMessage) {
      await conversationsDAL.addMessage(userId, conversation.id, {
        role: 'user',
        content: lastUserMessage.content,
        timestamp: new Date().toISOString(),
      });
    }

    // Stream response
    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: systemPrompt,
      messages: allMessages,
      maxTokens: 1500,
      temperature: 0.7,
      onFinish: async ({ text }) => {
        // Store assistant response after streaming completes
        await conversationsDAL.addMessage(userId, conversation.id, {
          role: 'assistant',
          content: text,
          timestamp: new Date().toISOString(),
        });

        // Prune old messages if conversation is getting long
        const count = await conversationsDAL.getMessageCount(userId, conversation.id);
        if (count > 30) {
          await conversationsDAL.prune(userId, conversation.id, 20);
        }
      },
    });

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('Chat error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Chat failed' 
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

function buildSystemPrompt(engine: Engine, context: ChatContext): string {
  switch (engine) {
    case 'cognitive':
      return `You are helping the user understand the concept: ${context.conceptName || 'a concept'}.

Source material: ${context.contentSlice?.substring(0, 2000) || 'Not available'}

Their model card so far: ${context.modelCard || 'Not created yet'}

Be Socratic - ask questions, probe understanding. Keep responses concise.`;

    case 'investment':
      return `You are a personal investment analyst.

Portfolio: ${context.portfolioSummary || 'No holdings'}

Theses: ${context.thesesSummary || 'No theses documented'}

Today's briefing: ${context.briefingSummary || 'No briefing today'}

Help analyze positions and validate theses. Never give direct buy/sell advice.`;

    case 'fitness':
      return `You are a fitness coach focused on accountability.

Goals: ${context.goalsSummary || 'No goals set'}

Recent activity: ${context.logsSummary || 'No recent logs'}

Today's status: ${context.statusSummary || 'No status today'}

Help with training decisions. Be direct and practical.`;

    default:
      return 'You are a helpful assistant.';
  }
}
```

### Step 2: Create Context Loader

Create `app/api/chat/context.ts`:

```typescript
// app/api/chat/context.ts
import { sessionsDAL, booksDAL, modelCardsDAL } from '@/lib/dal/cognitive';
import { holdingsDAL, thesesDAL, briefingsDAL } from '@/lib/dal/investment';
import { goalsDAL, logsDAL, statusDAL } from '@/lib/dal/fitness';
import type { Engine } from '@/db/types';

export type ChatContext = {
  // Cognitive
  conceptName?: string;
  contentSlice?: string;
  modelCard?: string;
  
  // Investment
  portfolioSummary?: string;
  thesesSummary?: string;
  briefingSummary?: string;
  
  // Fitness
  goalsSummary?: string;
  logsSummary?: string;
  statusSummary?: string;
};

export async function getChatContext(
  userId: string,
  engine: Engine,
  contextId?: string
): Promise<ChatContext | null> {
  try {
    switch (engine) {
      case 'cognitive':
        return await getCognitiveContext(userId, contextId);
      case 'investment':
        return await getInvestmentContext(userId);
      case 'fitness':
        return await getFitnessContext(userId);
      default:
        return {};
    }
  } catch (error) {
    console.error('Error loading context:', error);
    return null;
  }
}

async function getCognitiveContext(userId: string, sessionId?: string): Promise<ChatContext> {
  // Get session (today's or specific)
  const session = sessionId 
    ? await sessionsDAL.getById(userId, sessionId)
    : await sessionsDAL.getToday(userId);

  if (!session) {
    // Fallback to most recent model cards
    const cards = await modelCardsDAL.getAll(userId);
    const recentCard = cards[0];
    
    return {
      conceptName: recentCard?.conceptName || 'general learning',
      modelCard: recentCard?.modelCard || '',
    };
  }

  // Get book for content slice
  let contentSlice = session.contentSlice;
  if (!contentSlice && session.bookId) {
    const book = await booksDAL.getById(userId, session.bookId);
    if (book) {
      contentSlice = book.content.substring(0, 2000);
    }
  }

  return {
    conceptName: session.conceptName,
    contentSlice: contentSlice?.substring(0, 2000),
    modelCard: session.modelCard || '',
  };
}

async function getInvestmentContext(userId: string): Promise<ChatContext> {
  // Get holdings
  const holdings = await holdingsDAL.getAll(userId);
  const portfolioSummary = holdings.length > 0
    ? holdings.map(h => `${h.symbol}: ${h.shares} shares`).join(', ')
    : 'No holdings';

  // Get theses
  const theses = await thesesDAL.getActive(userId);
  const thesesSummary = theses.length > 0
    ? theses.map(t => `${t.symbol}: ${t.thesis.substring(0, 100)}`).join('\n')
    : 'No active theses';

  // Get today's briefing
  const briefing = await briefingsDAL.getToday(userId);
  const briefingSummary = briefing?.analysis?.substring(0, 500) || 'No briefing today';

  return {
    portfolioSummary,
    thesesSummary,
    briefingSummary,
  };
}

async function getFitnessContext(userId: string): Promise<ChatContext> {
  // Get active goals
  const goals = await goalsDAL.getActive(userId);
  const goalsSummary = goals.length > 0
    ? goals.map(g => `${g.category}: ${g.metric} → ${g.targetValue} ${g.targetUnit}`).join(', ')
    : 'No active goals';

  // Get recent logs
  const logs = await logsDAL.getRecent(userId, 7);
  const logsSummary = logs.length > 0
    ? logs.slice(0, 5).map(l => `${l.logDate}: ${l.logType}`).join(', ')
    : 'No recent logs';

  // Get today's status
  const status = await statusDAL.getToday(userId);
  const statusSummary = status?.analysis?.substring(0, 300) || 'No status today';

  return {
    goalsSummary,
    logsSummary,
    statusSummary,
  };
}
```

### Step 3: Create Clear Conversation Endpoint

Create `app/api/chat/clear/route.ts`:

```typescript
// app/api/chat/clear/route.ts
import { createClient } from '@/lib/supabase/server';
import { conversationsDAL } from '@/lib/dal';
import { NextResponse } from 'next/server';
import type { Engine } from '@/db/types';

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { engine } = await request.json() as { engine: Engine };

  if (!['cognitive', 'investment', 'fitness'].includes(engine)) {
    return NextResponse.json({ error: 'Invalid engine' }, { status: 400 });
  }

  const conversation = await conversationsDAL.getByEngine(user.id, engine);
  
  if (conversation) {
    await conversationsDAL.clear(user.id, conversation.id);
  }

  return NextResponse.json({ success: true });
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/api/chat/route.ts` | Main streaming chat endpoint |
| `app/api/chat/context.ts` | Context loading logic |
| `app/api/chat/clear/route.ts` | Clear conversation endpoint |

---

## Verification

```typescript
// Test chat endpoint
const response = await fetch('/api/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    engine: 'cognitive',
    messages: [{ role: 'user', content: 'What is this concept about?' }],
  }),
});

// Response should be streaming
const reader = response.body?.getReader();
// Read stream...
```

---

## Acceptance Criteria

- [ ] Streaming responses work
- [ ] All three engines supported
- [ ] Context loaded correctly per engine
- [ ] Conversation history stored
- [ ] Authentication required
- [ ] Conversation pruning works
- [ ] Clear conversation works

---

## Notes

- Uses Vercel AI SDK's `streamText` for streaming
- Context is trimmed to avoid token limits
- Conversations auto-prune after 30 messages
- Session-specific context for cognitive chat
- No buy/sell advice in investment chat (system prompt)
