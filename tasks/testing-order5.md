# Testing Specification: Order 5

**Order**: 5 (LLM Integration)  
**Tasks Covered**: task18-order5, task19-order5, task20-order5  
**Prerequisites**: Order 0-4 complete

---

## Overview

Order 5 implements LLM integration components: prompt templates, market data fetching, and push notification utilities. Testing verifies prompts load correctly, external APIs work, and notifications can be sent.

---

## Functional Requirements

### FR-001: Prompt Templates

| ID | Requirement |
|----|-------------|
| FR-001.1 | All YAML prompt files parse correctly |
| FR-001.2 | Variable substitution works ({{var}}) |
| FR-001.3 | JSON output format specified |
| FR-001.4 | Temperature settings included |
| FR-001.5 | Specific prompt loaders work |

### FR-002: Market Data

| ID | Requirement |
|----|-------------|
| FR-002.1 | Single quote fetching works |
| FR-002.2 | Multiple quote fetching works |
| FR-002.3 | Caching reduces API calls |
| FR-002.4 | Rate limiter tracks requests |
| FR-002.5 | Error handling works |

### FR-003: Push Notifications

| ID | Requirement |
|----|-------------|
| FR-003.1 | VAPID key generation works |
| FR-003.2 | Subscription storage works |
| FR-003.3 | Send notification works |
| FR-003.4 | Client hook manages state |
| FR-003.5 | API routes protected |

---

## Non-Functional Requirements

### NFR-001: External APIs

| ID | Requirement |
|----|-------------|
| NFR-001.1 | Alpha Vantage rate limits respected |
| NFR-001.2 | Graceful degradation on API failure |
| NFR-001.3 | Appropriate caching TTLs |

### NFR-002: Prompts

| ID | Requirement |
|----|-------------|
| NFR-002.1 | Prompts are version controlled |
| NFR-002.2 | JSON output format works with Claude |
| NFR-002.3 | Token counts reasonable (<4000 output) |

---

## Test Cases

### TC-001: Load All Prompts

```typescript
// scripts/test-prompts.ts
import { loadPrompt } from '@/lib/prompts';

const promptsToTest = [
  ['cognitive', 'challenge_generation'],
  ['cognitive', 'correction'],
  ['investment', 'briefing'],
  ['fitness', 'status'],
  ['chat', 'cognitive'],
  ['chat', 'investment'],
  ['chat', 'fitness'],
];

for (const [category, name] of promptsToTest) {
  try {
    const prompt = loadPrompt(category, name);
    console.log(`✓ ${category}/${name}: v${prompt.version}, temp=${prompt.temperature}`);
  } catch (error) {
    console.error(`✗ ${category}/${name}: ${error}`);
  }
}
```

### TC-002: Prompt Variable Substitution

```typescript
import { renderPrompt } from '@/lib/prompts';

// Test basic substitution
const template = 'Hello {{name}}, your book is {{book_title}}';
const rendered = renderPrompt(template, {
  name: 'Alice',
  book_title: 'Test Book',
});

console.log('Rendered:', rendered);
// Expected: "Hello Alice, your book is Test Book"

// Test missing variable (should warn, not fail)
const partialRender = renderPrompt('Hello {{name}} {{missing}}', { name: 'Bob' });
console.log('Partial:', partialRender);
// Expected: "Hello Bob {{missing}}" with console warning
```

### TC-003: Specific Prompt Loaders

```typescript
import { prompts } from '@/lib/prompts';

// Test cognitive challenge prompt
const challenge = prompts.cognitive.challengeGeneration({
  book_title: 'Thinking Fast and Slow',
  book_author: 'Daniel Kahneman',
  installed_concepts: 'System 1, System 2',
  content_slice: 'Sample content about cognitive biases...',
});

console.log('System prompt length:', challenge.system.length);
console.log('User prompt length:', challenge.userPrompt.length);
console.log('Model:', challenge.config.model);

// Test investment briefing prompt
const briefing = prompts.investment.briefing({
  portfolio_summary: 'AAPL: 10 shares, GOOGL: 5 shares',
  theses_summary: 'Long AAPL for services growth',
  market_data: 'AAPL: $180 (+2%)',
  previous_briefing: 'Market was stable yesterday',
});

console.log('Investment prompt ready:', briefing.system.length > 0);
```

### TC-004: Market Data - Single Quote

```typescript
import { getQuote, getCacheStats } from '@/lib/market-data';

async function testSingleQuote() {
  console.log('Testing single quote...');
  
  const result = await getQuote('AAPL');
  
  if (result.success) {
    console.log('✓ Quote:', result.data.symbol, result.data.price);
  } else {
    console.log('✗ Error:', result.error.error);
  }
  
  // Second call should hit cache
  const cached = await getQuote('AAPL');
  console.log('Cache stats:', getCacheStats());
}

testSingleQuote();
```

### TC-005: Market Data - Multiple Quotes

```typescript
import { getQuotes, getPortfolioMarketData, formatMarketDataForLLM } from '@/lib/market-data';

async function testMultipleQuotes() {
  console.log('Testing multiple quotes...');
  
  const symbols = ['AAPL', 'GOOGL', 'MSFT'];
  const results = await getQuotes(symbols);
  
  for (const [symbol, result] of results) {
    if (result.success) {
      console.log(`✓ ${symbol}: $${result.data.price}`);
    } else {
      console.log(`✗ ${symbol}: ${result.error.error}`);
    }
  }
  
  // Test portfolio summary
  const portfolio = await getPortfolioMarketData(symbols);
  console.log('Quotes fetched:', portfolio.quotes.length);
  console.log('Errors:', portfolio.errors);
  
  // Test LLM formatting
  const formatted = formatMarketDataForLLM(portfolio.quotes);
  console.log('LLM format:\n', formatted);
}

testMultipleQuotes();
```

### TC-006: Market Data Caching

```typescript
import { getQuote, clearCache, getCacheStats } from '@/lib/market-data';

async function testCaching() {
  console.log('Testing caching...');
  
  clearCache();
  console.log('Cache cleared:', getCacheStats());
  
  // First call - API request
  console.time('First call');
  await getQuote('AAPL');
  console.timeEnd('First call');
  
  // Second call - should be from cache (much faster)
  console.time('Cached call');
  await getQuote('AAPL');
  console.timeEnd('Cached call');
  
  console.log('Cache stats:', getCacheStats());
}

testCaching();
```

### TC-007: Rate Limiter

```typescript
import { canMakeRequest, recordRequest, getRemainingRequests, getRequestStats } from '@/lib/market-data/rate-limiter';

function testRateLimiter() {
  console.log('Testing rate limiter...');
  
  console.log('Can make request:', canMakeRequest());
  console.log('Remaining:', getRemainingRequests());
  
  // Simulate some requests
  for (let i = 0; i < 5; i++) {
    recordRequest();
  }
  
  console.log('After 5 requests:');
  console.log('Stats:', getRequestStats());
}

testRateLimiter();
```

### TC-008: VAPID Key Generation

```bash
# Run the generation script
npx tsx scripts/generate-vapid-keys.ts

# Expected output:
# VAPID Keys Generated!
# 
# Add these to your .env.local file:
# 
# VAPID_PUBLIC_KEY=...
# VAPID_PRIVATE_KEY=...
```

### TC-009: Notification Service

```typescript
import { getPublicVapidKey, sendPushNotification } from '@/lib/notifications';

async function testNotifications() {
  console.log('Testing notifications...');
  
  // Check VAPID key
  const publicKey = getPublicVapidKey();
  console.log('VAPID public key configured:', !!publicKey);
  
  if (!publicKey) {
    console.log('Run: npx tsx scripts/generate-vapid-keys.ts');
    return;
  }
  
  // Test sending (will fail without real subscription)
  const fakeSubscription = {
    endpoint: 'https://example.com/push',
    keys: {
      p256dh: 'fake-key',
      auth: 'fake-auth',
    },
  };
  
  try {
    await sendPushNotification(fakeSubscription, {
      title: 'Test',
      body: 'Test notification',
    });
  } catch (error) {
    console.log('Expected error (fake subscription):', error);
  }
}

testNotifications();
```

### TC-010: Push API Routes

```bash
# Test VAPID key endpoint
curl http://localhost:3000/api/push/vapid-public-key
# Expected: {"key":"..."}

# Test subscribe (requires auth)
curl -X POST http://localhost:3000/api/push/subscribe \
  -H "Content-Type: application/json" \
  -d '{"endpoint":"test","keys":{"p256dh":"test","auth":"test"}}'
# Expected: {"error":"Unauthorized"} (without auth cookie)
```

### TC-011: Claude Integration Test

```typescript
import { chat, chatJSON } from '@/lib/claude';
import { prompts } from '@/lib/prompts';

async function testClaudeWithPrompts() {
  console.log('Testing Claude with prompts...');
  
  // Get a prompt
  const challengePrompt = prompts.cognitive.challengeGeneration({
    book_title: 'Test Book',
    book_author: 'Test Author',
    installed_concepts: 'None',
    content_slice: 'This is a sample content about learning and memory. The key concept is that spaced repetition helps with long-term retention.',
  });
  
  // Call Claude
  const response = await chatJSON({
    system: challengePrompt.system,
    messages: [{ role: 'user', content: challengePrompt.userPrompt }],
    temperature: challengePrompt.config.temperature,
  });
  
  console.log('Response:', JSON.stringify(response.data, null, 2));
  console.log('Tokens used:', response.usage);
}

// Only run if ANTHROPIC_API_KEY is set
if (process.env.ANTHROPIC_API_KEY) {
  testClaudeWithPrompts();
} else {
  console.log('Skipping Claude test - ANTHROPIC_API_KEY not set');
}
```

---

## Acceptance Criteria Checklist

### Task 18: Prompt Templates
- [ ] All 7 YAML files created and parse correctly
- [ ] Variable substitution works
- [ ] JSON output format in prompts
- [ ] Specific loaders work (cognitive, investment, fitness)
- [ ] Chat prompts configured
- [ ] Version numbers included

### Task 19: Alpha Vantage
- [ ] Single quote fetching works
- [ ] Multiple quote fetching works
- [ ] Caching reduces API calls
- [ ] Rate limiter tracks requests
- [ ] LLM formatting produces readable output
- [ ] Error handling graceful

### Task 20: Push Notifications
- [ ] VAPID key generation works
- [ ] Subscription storage works
- [ ] Public key endpoint works
- [ ] Subscribe endpoint works (with auth)
- [ ] Unsubscribe endpoint works (with auth)
- [ ] Client hook available

---

## Order Completion Criteria

**Order 5 is COMPLETE when:**

1. All acceptance criteria above are checked
2. All prompts load without errors
3. Market data API calls succeed (with valid key)
4. Push notification infrastructure ready
5. No TypeScript errors

---

## Environment Requirements

Ensure these are in `.env.local`:

```bash
# Required for market data tests
ALPHA_VANTAGE_API_KEY=your-key

# Required for Claude tests
ANTHROPIC_API_KEY=sk-ant-xxx

# Required for push notification tests
VAPID_PUBLIC_KEY=generated-key
VAPID_PRIVATE_KEY=generated-key
```

---

## Cleanup After Testing

```bash
# Remove test scripts
rm scripts/test-prompts.ts
rm scripts/test-market-data.ts
rm scripts/test-notifications.ts
```

---

## Dependencies for Next Order

Order 6 (Background Jobs) depends on:

1. ✓ Prompt templates ready (task18-order5)
2. ✓ Market data service ready (task19-order5)
3. ✓ Push notifications ready (task20-order5)
4. ✓ Inngest client configured (task7-order1)
5. ✓ DAL operations working (Order 4)
