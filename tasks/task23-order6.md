# Task 23: Fitness Engine Background Job

**Order**: 6 (Background Jobs)  
**Parallel With**: task21-order6, task22-order6  
**Dependencies**: Order 5 complete (prompts, DAL)  
**Estimated Complexity**: Medium

---

## Objective

Implement the Inngest function for generating daily fitness status analysis based on the user's goals and recent logs.

---

## Requirements

### Functional Requirements

1. Cron trigger at 6 AM daily
2. Fetch user goals and recent logs
3. Generate status analysis via Claude
4. Store status in database
5. Send push notification

### Non-Functional Requirements

1. Handle missing log data gracefully
2. Skip users without goals
3. Idempotent (don't duplicate status)

---

## Implementation Steps

### Step 1: Add Fitness Function to Inngest

Add to `lib/inngest/functions.ts`:

```typescript
// Add imports at top
import { goalsDAL, logsDAL, statusDAL } from '@/lib/dal/fitness';

// ============================================
// FITNESS ENGINE: Daily Status Generation
// ============================================

export const generateFitnessStatus = inngest.createFunction(
  {
    id: 'fitness-daily-status',
    name: 'Generate Daily Fitness Status',
    retries: 3,
  },
  { cron: '0 6 * * *' }, // 6 AM daily
  async ({ step, logger }) => {
    logger.info('Starting fitness status generation');

    // Step 1: Get all users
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
        return await processUserFitnessStatus(user.id, logger);
      });
      results.push({ userId: user.id, ...result });
    }

    return { processed: results.length, results };
  }
);

async function processUserFitnessStatus(
  userId: string,
  logger: any
): Promise<{ success: boolean; reason?: string; statusId?: string }> {
  // Check for existing today's status
  const existingStatus = await statusDAL.getToday(userId);
  if (existingStatus) {
    logger.info(`Status already exists for user ${userId}`);
    return { success: false, reason: 'Status already exists' };
  }

  // Get active goals
  const goals = await goalsDAL.getActive(userId);
  if (goals.length === 0) {
    logger.info(`No goals for user ${userId}`);
    return { success: false, reason: 'No goals' };
  }

  // Get recent logs (14 days)
  const logs = await logsDAL.getRecent(userId, 14);

  // Format goals for prompt
  const goalsSummary = goals.map(g => 
    `- ${g.category}: ${g.metric} - target ${g.targetValue} ${g.targetUnit}` +
    (g.deadline ? ` by ${g.deadline}` : '')
  ).join('\n');

  // Format logs for prompt
  const logsSummary = formatLogsForPrompt(logs);

  // Generate status via Claude
  const today = new Date().toISOString().split('T')[0];
  
  const prompt = prompts.fitness.status({
    goals_summary: goalsSummary,
    recent_logs: logsSummary,
    today,
  });

  const response = await chatJSON<{
    summary: string;
    analysis: string;
    on_track: any[];
    adjustments: any[];
    behavioral_triggers?: any[];
  }>({
    system: prompt.system,
    messages: [{ role: 'user', content: prompt.userPrompt }],
    temperature: prompt.config.temperature,
    maxTokens: prompt.config.max_tokens,
  });

  // Create status
  const status = await statusDAL.create(userId, {
    analysis: response.data.analysis,
    onTrack: response.data.on_track,
    adjustments: response.data.adjustments,
  });

  // Send push notification
  try {
    const subscription = await getSubscription(userId);
    if (subscription) {
      await notifications.fitness.dailyStatus(subscription, response.data.summary);
    }
  } catch (error) {
    logger.warn('Failed to send notification', { error });
  }

  logger.info(`Created status for user ${userId}`, { statusId: status.id });
  return { success: true, statusId: status.id };
}

/**
 * Format fitness logs for LLM context
 */
function formatLogsForPrompt(logs: any[]): string {
  if (logs.length === 0) {
    return 'No logs recorded in the last 14 days.';
  }

  // Group logs by date
  const byDate = new Map<string, any[]>();
  
  for (const log of logs) {
    const date = log.logDate;
    if (!byDate.has(date)) {
      byDate.set(date, []);
    }
    byDate.get(date)!.push(log);
  }

  // Format each date
  const lines: string[] = [];
  
  for (const [date, dayLogs] of byDate) {
    lines.push(`\n${date}:`);
    
    for (const log of dayLogs) {
      const data = log.data;
      
      switch (log.logType) {
        case 'workout':
          lines.push(`  - Workout: ${data.type || 'General'}, ${data.duration || '?'} min`);
          break;
        case 'nutrition':
          lines.push(`  - Nutrition: ${data.calories || '?'} cal, ${data.protein || '?'}g protein`);
          break;
        case 'sleep':
          lines.push(`  - Sleep: ${data.duration || '?'} hrs, quality: ${data.quality || '?'}`);
          break;
        case 'weight':
          lines.push(`  - Weight: ${data.value} ${data.unit}`);
          break;
        case 'steps':
          lines.push(`  - Steps: ${data.count}`);
          break;
        default:
          lines.push(`  - ${log.logType}: ${JSON.stringify(data)}`);
      }
    }
  }

  return lines.join('\n');
}
```

### Step 2: Add Fitness Reminder Function (Optional)

Add to `lib/inngest/functions.ts`:

```typescript
// ============================================
// FITNESS ENGINE: Reminder (Event-Driven)
// ============================================

export const fitnessReminder = inngest.createFunction(
  {
    id: 'fitness-reminder',
    name: 'Fitness Reminder',
    retries: 2,
  },
  { event: 'fitness/reminder' },
  async ({ event, step, logger }) => {
    const { userId, message, area } = event.data;
    
    logger.info('Processing fitness reminder', { userId, area });

    // Send push notification
    await step.run('notify', async () => {
      try {
        const subscription = await getSubscription(userId);
        if (subscription) {
          await notifications.fitness.reminder(subscription, message);
        }
      } catch (error) {
        logger.warn('Failed to send notification', { error });
      }
    });

    return { success: true, area };
  }
);
```

### Step 3: Add Trigger Helper

Update `lib/inngest/triggers.ts`:

```typescript
// Add to existing file

/**
 * Manually trigger fitness status generation for a user
 */
export async function triggerFitnessStatus(userId: string) {
  return inngest.send({
    name: 'fitness/daily-status',
    data: { userId },
  });
}

/**
 * Send a fitness reminder
 */
export async function triggerFitnessReminder(
  userId: string,
  message: string,
  area: string
) {
  return inngest.send({
    name: 'fitness/reminder',
    data: { userId, message, area },
  });
}
```

### Step 4: Final Functions Export

Update the functions array in `lib/inngest/functions.ts`:

```typescript
// Export all functions for registration
export const functions = [
  // Cognitive
  generateCognitivePacket,
  processCognitiveResponse,
  // Investment
  generateInvestmentBriefing,
  investmentRiskAlert,
  // Fitness
  generateFitnessStatus,
  fitnessReminder,
  // System
  testFunction,
];
```

---

## Output Files

| File | Purpose |
|------|---------|
| `lib/inngest/functions.ts` | Complete with all functions |
| `lib/inngest/triggers.ts` | Complete with all triggers |

---

## Verification

### Test via Inngest Dashboard

1. Start dev servers
2. Open http://localhost:8288
3. Find `fitness-daily-status` function
4. Invoke manually
5. Check database for new status

### Test with Goals and Logs

```typescript
// First, ensure user has goals and logs
import { goalsDAL, logsDAL } from '@/lib/dal/fitness';

await goalsDAL.create(userId, {
  category: 'weight',
  metric: 'body_weight',
  targetValue: 175,
  targetUnit: 'lbs',
});

await logsDAL.logWeight(userId, { value: 180, unit: 'lbs' });
await logsDAL.logSleep(userId, { duration: 7, quality: 'good' });

// Then trigger status
import { triggerFitnessStatus } from '@/lib/inngest/triggers';
await triggerFitnessStatus(userId);
```

---

## Acceptance Criteria

- [ ] Cron configured for 6 AM daily
- [ ] Skips users without goals
- [ ] Fetches 14 days of logs
- [ ] Formats logs correctly for prompt
- [ ] Generates valid status JSON
- [ ] Creates status in DB
- [ ] Sends push notification
- [ ] No duplicate status per day
- [ ] Handles missing logs gracefully

---

## Notes

- Runs daily (including weekends)
- Uses 14-day window for trend analysis
- Handles sparse log data gracefully
- Generates behavioral triggers when patterns detected
- Reminders are event-driven, not cron
