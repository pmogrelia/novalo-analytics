# Task 7: Inngest Client and Route Setup

**Order**: 1 (Client Configuration)  
**Parallel With**: task4-order1, task5-order1, task6-order1  
**Dependencies**: Order 0 complete (project exists, env vars defined)  
**Estimated Complexity**: Medium

---

## Objective

Set up Inngest client for background job processing, including the API route handler for webhooks. This is critical per ADR-003 to handle long-running LLM tasks that exceed Vercel's 60-second timeout.

---

## Requirements

### Functional Requirements

1. Inngest client initialized
2. API route for Inngest webhook
3. Function registration system
4. Development server configuration
5. Step function patterns for timeouts

### Non-Functional Requirements

1. Functions can run longer than 60 seconds
2. Proper error handling and retries
3. Event typing for all triggers

---

## Implementation Steps

### Step 1: Install Inngest

```bash
npm install inngest
```

### Step 2: Create Inngest Client

Create `lib/inngest/client.ts`:

```typescript
// lib/inngest/client.ts
import { Inngest } from 'inngest';

// Define event types for type safety
export type Events = {
  // Cognitive Engine Events
  'cognitive/daily-packet': {
    data: {
      userId: string;
      bookId?: string; // Optional: specify book, otherwise uses active book
    };
  };
  'cognitive/process-response': {
    data: {
      userId: string;
      sessionId: string;
      responses: Record<number, string>;
    };
  };

  // Investment Engine Events
  'investment/daily-briefing': {
    data: {
      userId: string;
    };
  };
  'investment/thesis-analysis': {
    data: {
      userId: string;
      thesisId: string;
    };
  };

  // Fitness Engine Events
  'fitness/daily-status': {
    data: {
      userId: string;
    };
  };

  // System Events
  'system/test': {
    data: {
      message: string;
    };
  };
};

// Create the Inngest client
export const inngest = new Inngest({
  id: 'novalo',
  schemas: new Map() as any, // Type assertion for events
});

// Type helper for event data
export type EventData<T extends keyof Events> = Events[T]['data'];
```

### Step 3: Create Function Registry

Create `lib/inngest/functions.ts`:

```typescript
// lib/inngest/functions.ts
// This file registers all Inngest functions
// Individual function implementations will be added in Order 6

import { inngest } from './client';

// ============================================
// COGNITIVE ENGINE FUNCTIONS
// ============================================

/**
 * Generate daily cognitive packet
 * Triggered by cron at 6 AM daily
 */
export const generateCognitivePacket = inngest.createFunction(
  {
    id: 'cognitive-daily-packet',
    name: 'Generate Daily Cognitive Packet',
    retries: 3,
  },
  { cron: '0 6 * * *' }, // 6 AM daily
  async ({ step }) => {
    // Implementation in task21-order6
    // This is a placeholder to verify the function structure works
    
    const result = await step.run('placeholder', async () => {
      return { status: 'placeholder', message: 'Implementation pending' };
    });

    return result;
  }
);

/**
 * Process user responses and generate feedback
 * Triggered by event when user submits challenge responses
 */
export const processCognitiveResponse = inngest.createFunction(
  {
    id: 'cognitive-process-response',
    name: 'Process Cognitive Response',
    retries: 2,
  },
  { event: 'cognitive/process-response' },
  async ({ event, step }) => {
    // Implementation in task21-order6
    return { status: 'placeholder', sessionId: event.data.sessionId };
  }
);

// ============================================
// INVESTMENT ENGINE FUNCTIONS
// ============================================

/**
 * Generate daily investment briefing
 * Triggered by cron at 7 AM on weekdays
 */
export const generateInvestmentBriefing = inngest.createFunction(
  {
    id: 'investment-daily-briefing',
    name: 'Generate Daily Investment Briefing',
    retries: 3,
  },
  { cron: '0 7 * * 1-5' }, // 7 AM weekdays
  async ({ step }) => {
    // Implementation in task22-order6
    const result = await step.run('placeholder', async () => {
      return { status: 'placeholder', message: 'Implementation pending' };
    });

    return result;
  }
);

// ============================================
// FITNESS ENGINE FUNCTIONS
// ============================================

/**
 * Generate daily fitness status
 * Triggered by cron at 6 AM daily
 */
export const generateFitnessStatus = inngest.createFunction(
  {
    id: 'fitness-daily-status',
    name: 'Generate Daily Fitness Status',
    retries: 3,
  },
  { cron: '0 6 * * *' }, // 6 AM daily
  async ({ step }) => {
    // Implementation in task23-order6
    const result = await step.run('placeholder', async () => {
      return { status: 'placeholder', message: 'Implementation pending' };
    });

    return result;
  }
);

// ============================================
// SYSTEM FUNCTIONS
// ============================================

/**
 * Test function for verifying Inngest setup
 */
export const testFunction = inngest.createFunction(
  {
    id: 'system-test',
    name: 'System Test Function',
  },
  { event: 'system/test' },
  async ({ event, step }) => {
    const greeting = await step.run('create-greeting', async () => {
      return `Hello! Received: ${event.data.message}`;
    });

    await step.sleep('wait-a-bit', '1s');

    const result = await step.run('finalize', async () => {
      return {
        success: true,
        greeting,
        processedAt: new Date().toISOString(),
      };
    });

    return result;
  }
);

// ============================================
// EXPORT ALL FUNCTIONS
// ============================================

export const functions = [
  generateCognitivePacket,
  processCognitiveResponse,
  generateInvestmentBriefing,
  generateFitnessStatus,
  testFunction,
];
```

### Step 4: Create API Route

Create `app/api/inngest/route.ts`:

```typescript
// app/api/inngest/route.ts
import { serve } from 'inngest/next';
import { inngest } from '@/lib/inngest/client';
import { functions } from '@/lib/inngest/functions';

// Create and export the serve handler
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions,
});
```

### Step 5: Create Event Sending Utilities

Create `lib/inngest/send.ts`:

```typescript
// lib/inngest/send.ts
import { inngest, type Events } from './client';

/**
 * Send an event to trigger an Inngest function
 * Type-safe event sending
 */
export async function sendEvent<T extends keyof Events>(
  name: T,
  data: Events[T]['data']
) {
  return inngest.send({
    name,
    data,
  });
}

/**
 * Send multiple events
 */
export async function sendEvents<T extends keyof Events>(
  events: Array<{ name: T; data: Events[T]['data'] }>
) {
  return inngest.send(events as any);
}

// Convenience functions for each engine
export const cognitive = {
  triggerDailyPacket: (userId: string, bookId?: string) =>
    sendEvent('cognitive/daily-packet', { userId, bookId }),
  
  processResponse: (userId: string, sessionId: string, responses: Record<number, string>) =>
    sendEvent('cognitive/process-response', { userId, sessionId, responses }),
};

export const investment = {
  triggerDailyBriefing: (userId: string) =>
    sendEvent('investment/daily-briefing', { userId }),
  
  analyzeThesis: (userId: string, thesisId: string) =>
    sendEvent('investment/thesis-analysis', { userId, thesisId }),
};

export const fitness = {
  triggerDailyStatus: (userId: string) =>
    sendEvent('fitness/daily-status', { userId }),
};

export const system = {
  test: (message: string) =>
    sendEvent('system/test', { message }),
};
```

### Step 6: Create Index Export

Create `lib/inngest/index.ts`:

```typescript
// lib/inngest/index.ts
export { inngest, type Events, type EventData } from './client';
export { functions } from './functions';
export { sendEvent, sendEvents, cognitive, investment, fitness, system } from './send';
```

### Step 7: Add Development Script

Update `package.json`:

```json
{
  "scripts": {
    "dev": "next dev",
    "dev:inngest": "npx inngest-cli@latest dev",
    "dev:all": "concurrently \"npm run dev\" \"npm run dev:inngest\""
  }
}
```

Install concurrently:

```bash
npm install -D concurrently
```

### Step 8: Create Inngest Dev Configuration

Create `inngest.config.ts` (optional, for customization):

```typescript
// inngest.config.ts
// Optional configuration file for Inngest dev server

export default {
  // The URL where your Next.js app runs
  appUrl: 'http://localhost:3000',
  
  // The path to your Inngest API route
  apiPath: '/api/inngest',
};
```

---

## Output Files

| File | Purpose |
|------|---------|
| `lib/inngest/client.ts` | Inngest client with typed events |
| `lib/inngest/functions.ts` | Function registry (placeholders) |
| `lib/inngest/send.ts` | Event sending utilities |
| `lib/inngest/index.ts` | Barrel export |
| `app/api/inngest/route.ts` | Webhook handler |
| `package.json` | Updated with dev scripts |

---

## Verification

### 1. Start Development Servers

```bash
# Terminal 1: Start Next.js
npm run dev

# Terminal 2: Start Inngest dev server
npm run dev:inngest
```

### 2. Access Inngest Dashboard

Open http://localhost:8288 to see the Inngest dev dashboard.

### 3. Test Function Registration

The dashboard should show:
- `cognitive-daily-packet`
- `cognitive-process-response`
- `investment-daily-briefing`
- `fitness-daily-status`
- `system-test`

### 4. Test Event Sending

```typescript
// Create a test API route: app/api/test-inngest/route.ts
import { system } from '@/lib/inngest';

export async function POST() {
  await system.test('Hello from API route!');
  return Response.json({ sent: true });
}

// Then call: curl -X POST http://localhost:3000/api/test-inngest
```

### 5. Verify in Dashboard

The event should appear in the Inngest dev dashboard, and the test function should execute.

---

## Acceptance Criteria

- [ ] Inngest client created with typed events
- [ ] API route handles webhooks (GET, POST, PUT)
- [ ] All functions registered (5 functions)
- [ ] Inngest dev server connects to app
- [ ] Functions visible in dev dashboard
- [ ] Test event sends and processes successfully
- [ ] Step functions work (sleep, run)
- [ ] No TypeScript errors

---

## Notes

- The actual function implementations are in Order 6 (tasks 21-23)
- This task only sets up the infrastructure and placeholders
- Inngest dev server runs at http://localhost:8288
- In production, Inngest connects via the `/api/inngest` webhook
- Cron syntax: minute hour day-of-month month day-of-week
- Per ADR-003: Inngest is NON-NEGOTIABLE for handling timeouts
