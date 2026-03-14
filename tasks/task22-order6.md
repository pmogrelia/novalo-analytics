# Task 22: Investment Engine Background Job

**Order**: 6 (Background Jobs)  
**Parallel With**: task21-order6, task23-order6  
**Dependencies**: Order 5 complete (prompts, market data, DAL)  
**Estimated Complexity**: High

---

## Objective

Implement the Inngest function for generating daily investment briefings based on the user's portfolio holdings and theses.

---

## Requirements

### Functional Requirements

1. Cron trigger at 7 AM weekdays
2. Fetch user holdings and theses
3. Fetch market data for portfolio symbols
4. Generate briefing via Claude
5. Store briefing in database
6. Send push notification

### Non-Functional Requirements

1. Handle market data API failures gracefully
2. Skip weekends and holidays
3. Only run for users with holdings
4. Idempotent (don't duplicate briefings)

---

## Implementation Steps

### Step 1: Add Investment Function to Inngest

Add to `lib/inngest/functions.ts`:

```typescript
// Add imports at top
import { holdingsDAL, thesesDAL, briefingsDAL } from '@/lib/dal/investment';
import { getPortfolioMarketData, formatMarketDataForLLM } from '@/lib/market-data';

// ============================================
// INVESTMENT ENGINE: Daily Briefing Generation
// ============================================

export const generateInvestmentBriefing = inngest.createFunction(
  {
    id: 'investment-daily-briefing',
    name: 'Generate Daily Investment Briefing',
    retries: 3,
  },
  { cron: '0 7 * * 1-5' }, // 7 AM weekdays only (Mon-Fri)
  async ({ step, logger }) => {
    logger.info('Starting investment briefing generation');

    // Check if market is open (basic check - skip weekends)
    const today = new Date();
    const dayOfWeek = today.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      logger.info('Weekend - skipping briefing generation');
      return { skipped: true, reason: 'Weekend' };
    }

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
        return await processUserInvestmentBriefing(user.id, logger);
      });
      results.push({ userId: user.id, ...result });
    }

    return { processed: results.length, results };
  }
);

async function processUserInvestmentBriefing(
  userId: string,
  logger: any
): Promise<{ success: boolean; reason?: string; briefingId?: string }> {
  // Check for existing today's briefing
  const existingBriefing = await briefingsDAL.getToday(userId);
  if (existingBriefing) {
    logger.info(`Briefing already exists for user ${userId}`);
    return { success: false, reason: 'Briefing already exists' };
  }

  // Get holdings
  const holdings = await holdingsDAL.getAll(userId);
  if (holdings.length === 0) {
    logger.info(`No holdings for user ${userId}`);
    return { success: false, reason: 'No holdings' };
  }

  // Get theses
  const theses = await thesesDAL.getActive(userId);

  // Get symbols from holdings
  const symbols = holdings.map(h => h.symbol);

  // Fetch market data
  const marketData = await getPortfolioMarketData(symbols);
  
  if (marketData.quotes.length === 0) {
    logger.warn(`No market data available for user ${userId}`);
    return { success: false, reason: 'No market data' };
  }

  // Get previous briefing for context
  const recentBriefings = await briefingsDAL.getRecent(userId, 1);
  const previousBriefing = recentBriefings[0]?.analysis || 'No previous briefing';

  // Format data for prompt
  const portfolioSummary = holdings.map(h => 
    `${h.symbol}: ${h.shares} shares, cost basis: $${h.costBasis || 'N/A'}`
  ).join('\n');

  const thesesSummary = theses.length > 0
    ? theses.map(t => `${t.symbol}: ${t.thesis}`).join('\n\n')
    : 'No active theses documented';

  const marketDataFormatted = formatMarketDataForLLM(marketData.quotes);

  // Generate briefing via Claude
  const prompt = prompts.investment.briefing({
    portfolio_summary: portfolioSummary,
    theses_summary: thesesSummary,
    market_data: marketDataFormatted,
    previous_briefing: previousBriefing.substring(0, 1000),
  });

  const response = await chatJSON<{
    summary: string;
    analysis: string;
    risk_flags: any[];
    questions: any[];
    thesis_status: Record<string, { status: string; notes: string }>;
  }>({
    system: prompt.system,
    messages: [{ role: 'user', content: prompt.userPrompt }],
    temperature: prompt.config.temperature,
    maxTokens: prompt.config.max_tokens,
  });

  // Create briefing
  const briefing = await briefingsDAL.create(userId, {
    marketData: marketData.quotes,
    analysis: response.data.analysis,
    riskFlags: response.data.risk_flags,
    questions: response.data.questions,
  });

  // Send push notification
  try {
    const subscription = await getSubscription(userId);
    if (subscription) {
      await notifications.investment.dailyBriefing(subscription, response.data.summary);
    }
  } catch (error) {
    logger.warn('Failed to send notification', { error });
  }

  logger.info(`Created briefing for user ${userId}`, { briefingId: briefing.id });
  return { success: true, briefingId: briefing.id };
}
```

### Step 2: Add Risk Alert Function (Optional)

Add to `lib/inngest/functions.ts`:

```typescript
// ============================================
// INVESTMENT ENGINE: Risk Alert (Event-Driven)
// ============================================

export const investmentRiskAlert = inngest.createFunction(
  {
    id: 'investment-risk-alert',
    name: 'Investment Risk Alert',
    retries: 2,
  },
  { event: 'investment/risk-alert' },
  async ({ event, step, logger }) => {
    const { userId, symbol, message, severity } = event.data;
    
    logger.info('Processing risk alert', { userId, symbol, severity });

    // Send push notification
    await step.run('notify', async () => {
      try {
        const subscription = await getSubscription(userId);
        if (subscription) {
          await notifications.investment.riskAlert(subscription, message);
        }
      } catch (error) {
        logger.warn('Failed to send notification', { error });
      }
    });

    return { success: true, symbol, severity };
  }
);
```

### Step 3: Add Trigger Helper

Update `lib/inngest/triggers.ts`:

```typescript
// Add to existing file

/**
 * Manually trigger investment briefing generation for a user
 */
export async function triggerInvestmentBriefing(userId: string) {
  return inngest.send({
    name: 'investment/daily-briefing',
    data: { userId },
  });
}

/**
 * Send a risk alert
 */
export async function triggerRiskAlert(
  userId: string,
  symbol: string,
  message: string,
  severity: 'high' | 'medium' | 'low'
) {
  return inngest.send({
    name: 'investment/risk-alert',
    data: { userId, symbol, message, severity },
  });
}
```

### Step 4: Update Functions Export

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
  // Fitness (added in next task)
];
```

---

## Output Files

| File | Purpose |
|------|---------|
| `lib/inngest/functions.ts` | Updated with investment functions |
| `lib/inngest/triggers.ts` | Updated with investment triggers |

---

## Verification

### Test via Inngest Dashboard

1. Start dev servers
2. Open http://localhost:8288
3. Find `investment-daily-briefing` function
4. Invoke manually
5. Check database for new briefing

### Test with Holdings

```typescript
// First, ensure user has holdings
import { holdingsDAL } from '@/lib/dal/investment';

await holdingsDAL.upsert(userId, {
  symbol: 'AAPL',
  shares: 10,
  costBasis: 1500,
});

await holdingsDAL.upsert(userId, {
  symbol: 'GOOGL',
  shares: 5,
  costBasis: 700,
});

// Then trigger briefing
import { triggerInvestmentBriefing } from '@/lib/inngest/triggers';
await triggerInvestmentBriefing(userId);
```

---

## Acceptance Criteria

- [ ] Cron configured for 7 AM weekdays
- [ ] Skips weekends
- [ ] Skips users without holdings
- [ ] Fetches market data for portfolio
- [ ] Handles market data failures gracefully
- [ ] Generates valid briefing JSON
- [ ] Creates briefing in DB
- [ ] Sends push notification
- [ ] No duplicate briefings per day

---

## Notes

- Only runs weekdays (Mon-Fri)
- Respects Alpha Vantage rate limits
- Includes previous briefing for context
- Generates thesis status assessment
- Risk alerts are event-driven, not cron
- Market data may be stale before market open
