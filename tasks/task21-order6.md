# Task 21: Cognitive Engine Background Job

**Order**: 6 (Background Jobs)  
**Parallel With**: task22-order6, task23-order6  
**Dependencies**: Order 5 complete (prompts, DAL)  
**Estimated Complexity**: High

---

## Objective

Implement the Inngest function for generating daily cognitive packets (challenges) from the user's active book. This is the core automation for the Mind engine.

---

## Requirements

### Functional Requirements

1. Cron trigger at 6 AM daily
2. Fetch active book and current position
3. Extract content slice (~2000 words)
4. Generate challenges via Claude
5. Store session in database
6. Update book position
7. Send push notification

### Non-Functional Requirements

1. Handle timeouts with step functions
2. Graceful failure handling
3. Skip if no active book
4. Idempotent (don't create duplicates)

---

## Implementation Steps

### Step 1: Update Inngest Function

Update `lib/inngest/functions.ts` with full implementation:

```typescript
// lib/inngest/functions.ts
import { inngest } from './client';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { chat, chatJSON } from '@/lib/claude';
import { prompts } from '@/lib/prompts';
import { booksDAL, sessionsDAL, modelCardsDAL } from '@/lib/dal/cognitive';
import { extractContentSlice } from '@/lib/dal/cognitive/utils';
import { notifications } from '@/lib/notifications';
import { getSubscription } from '@/lib/notifications/subscriptions';
import type { Challenge } from '@/db/types';

// ============================================
// COGNITIVE ENGINE: Daily Packet Generation
// ============================================

export const generateCognitivePacket = inngest.createFunction(
  {
    id: 'cognitive-daily-packet',
    name: 'Generate Daily Cognitive Packet',
    retries: 3,
  },
  { cron: '0 6 * * *' }, // 6 AM daily
  async ({ step, logger }) => {
    logger.info('Starting cognitive packet generation');

    // Step 1: Get all users with active books
    const users = await step.run('get-users', async () => {
      const { data, error } = await supabaseAdmin
        .from('users')
        .select('id, email');
      
      if (error) throw error;
      return data;
    });

    if (!users || users.length === 0) {
      logger.info('No users found');
      return { skipped: true, reason: 'No users' };
    }

    // Process each user
    const results = [];
    
    for (const user of users) {
      const result = await step.run(`process-user-${user.id}`, async () => {
        return await processUserCognitivePacket(user.id, logger);
      });
      results.push({ userId: user.id, ...result });
    }

    return { processed: results.length, results };
  }
);

async function processUserCognitivePacket(
  userId: string, 
  logger: any
): Promise<{ success: boolean; reason?: string; sessionId?: string }> {
  // Check for existing today's session
  const existingSession = await sessionsDAL.getToday(userId);
  if (existingSession) {
    logger.info(`Session already exists for user ${userId}`);
    return { success: false, reason: 'Session already exists' };
  }

  // Get active book
  const activeBook = await booksDAL.getActive(userId);
  if (!activeBook) {
    logger.info(`No active book for user ${userId}`);
    return { success: false, reason: 'No active book' };
  }

  // Check if book is complete
  if (activeBook.currentPosition >= activeBook.totalWords) {
    logger.info(`Book complete for user ${userId}`);
    await booksDAL.update(userId, activeBook.id, { status: 'completed' });
    return { success: false, reason: 'Book completed' };
  }

  // Extract content slice
  const { slice, endPosition } = extractContentSlice(
    activeBook.content,
    activeBook.currentPosition,
    2000
  );

  // Get previously installed concepts for context
  const recentSessions = await sessionsDAL.getByBook(userId, activeBook.id);
  const installedConcepts = recentSessions
    .slice(0, 10)
    .map(s => s.conceptName)
    .join(', ') || 'None yet';

  // Generate challenges via Claude
  const prompt = prompts.cognitive.challengeGeneration({
    book_title: activeBook.title,
    book_author: activeBook.author || 'Unknown',
    installed_concepts: installedConcepts,
    content_slice: slice,
  });

  const response = await chatJSON<{
    concept_name: string;
    challenges: Challenge[];
  }>({
    system: prompt.system,
    messages: [{ role: 'user', content: prompt.userPrompt }],
    temperature: prompt.config.temperature,
    maxTokens: prompt.config.max_tokens,
  });

  // Create learning session
  const session = await sessionsDAL.create(userId, {
    bookId: activeBook.id,
    conceptName: response.data.concept_name,
    contentSlice: slice,
    challenges: response.data.challenges,
  });

  // Update book position
  await booksDAL.updatePosition(userId, activeBook.id, endPosition);

  // Send push notification
  try {
    const subscription = await getSubscription(userId);
    if (subscription) {
      await notifications.cognitive.newChallenge(subscription, response.data.concept_name);
    }
  } catch (error) {
    logger.warn('Failed to send notification', { error });
  }

  logger.info(`Created session for user ${userId}`, { sessionId: session.id });
  return { success: true, sessionId: session.id };
}

// ============================================
// COGNITIVE ENGINE: Process User Response
// ============================================

export const processCognitiveResponse = inngest.createFunction(
  {
    id: 'cognitive-process-response',
    name: 'Process Cognitive Response',
    retries: 2,
  },
  { event: 'cognitive/process-response' },
  async ({ event, step, logger }) => {
    const { userId, sessionId, responses } = event.data;
    
    logger.info('Processing cognitive response', { userId, sessionId });

    // Step 1: Get session details
    const session = await step.run('get-session', async () => {
      return await sessionsDAL.getById(userId, sessionId);
    });

    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // Step 2: Get book content for context
    const book = await step.run('get-book', async () => {
      if (!session.bookId) return null;
      return await booksDAL.getById(userId, session.bookId);
    });

    // Step 3: Generate correction and feedback
    const challenges = session.challenges as Challenge[];
    
    const feedback = await step.run('generate-feedback', async () => {
      const prompt = prompts.cognitive.correction({
        concept_name: session.conceptName,
        content_slice: session.contentSlice,
        question_1: challenges[0]?.question || '',
        answer_1: responses[0] || '',
        question_2: challenges[1]?.question || '',
        answer_2: responses[1] || '',
        question_3: challenges[2]?.question || '',
        answer_3: responses[2] || '',
      });

      const response = await chatJSON<{
        feedback: any;
        gaps_filled: string;
        model_card: string;
        tomorrow_drill: string;
      }>({
        system: prompt.system,
        messages: [{ role: 'user', content: prompt.userPrompt }],
        temperature: prompt.config.temperature,
        maxTokens: prompt.config.max_tokens,
      });

      return response.data;
    });

    // Step 4: Save feedback to session
    await step.run('save-feedback', async () => {
      await sessionsDAL.saveFeedback(userId, sessionId, {
        feedback: feedback.feedback,
        modelCard: feedback.model_card,
        tomorrowDrill: feedback.tomorrow_drill,
      });
    });

    // Step 5: Create model card entry
    await step.run('create-model-card', async () => {
      await modelCardsDAL.create(userId, {
        sessionId: session.id,
        bookId: session.bookId,
        conceptName: session.conceptName,
        modelCard: feedback.model_card,
        applications: null,
        failureCases: null,
      });
    });

    // Step 6: Send notification
    await step.run('notify', async () => {
      try {
        const subscription = await getSubscription(userId);
        if (subscription) {
          await notifications.cognitive.feedbackReady(subscription);
        }
      } catch (error) {
        logger.warn('Failed to send notification', { error });
      }
    });

    return { 
      success: true, 
      sessionId, 
      modelCard: feedback.model_card.substring(0, 100) + '...',
    };
  }
);
```

### Step 2: Create Helper for Manual Triggering

Create `lib/inngest/triggers.ts`:

```typescript
// lib/inngest/triggers.ts
import { inngest } from './client';

/**
 * Manually trigger cognitive packet generation for a user
 */
export async function triggerCognitivePacket(userId: string, bookId?: string) {
  return inngest.send({
    name: 'cognitive/daily-packet',
    data: { userId, bookId },
  });
}

/**
 * Trigger processing of user's challenge responses
 */
export async function triggerResponseProcessing(
  userId: string,
  sessionId: string,
  responses: Record<number, string>
) {
  return inngest.send({
    name: 'cognitive/process-response',
    data: { userId, sessionId, responses },
  });
}
```

### Step 3: Update Function Export

Update `lib/inngest/functions.ts` exports at the bottom:

```typescript
// ... all functions above ...

// Export all functions for registration
export const functions = [
  generateCognitivePacket,
  processCognitiveResponse,
  // Will add investment and fitness in next tasks
];
```

---

## Output Files

| File | Purpose |
|------|---------|
| `lib/inngest/functions.ts` | Updated with cognitive functions |
| `lib/inngest/triggers.ts` | Manual trigger helpers |

---

## Verification

### Test via Inngest Dashboard

1. Start dev servers:
```bash
npm run dev
npm run dev:inngest
```

2. Open http://localhost:8288

3. Find `cognitive-daily-packet` function

4. Use "Invoke" to manually trigger with:
```json
{
  "data": {}
}
```

5. Watch the run complete and check database for new session

### Test Response Processing

```typescript
// Create a test session first, then:
import { triggerResponseProcessing } from '@/lib/inngest/triggers';

await triggerResponseProcessing('user-id', 'session-id', {
  0: 'My answer to question 1',
  1: 'My answer to question 2',
  2: 'My answer to question 3',
});
```

---

## Acceptance Criteria

- [ ] Cron trigger configured for 6 AM
- [ ] Skips users without active books
- [ ] Extracts correct content slice
- [ ] Generates valid challenges JSON
- [ ] Creates learning session in DB
- [ ] Updates book position
- [ ] Sends push notification
- [ ] Response processing generates feedback
- [ ] Model card created from feedback
- [ ] No duplicate sessions per day

---

## Notes

- Uses step functions for each major operation
- Each step can be retried independently
- Cron runs for ALL users (single-user now, but future-proof)
- Response processing triggered by event, not cron
- Claude calls may take 30-60 seconds
- Inngest handles timeouts automatically
