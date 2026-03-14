# Task 19: Alpha Vantage Market Data Integration

**Order**: 5 (LLM Integration)  
**Parallel With**: task18-order5, task20-order5  
**Dependencies**: Order 4 complete (DAL ready)  
**Estimated Complexity**: Medium

---

## Objective

Create the Alpha Vantage integration for fetching market data to power the Investment Engine's daily briefings.

---

## Requirements

### Functional Requirements

1. Fetch current stock quotes
2. Fetch daily price history
3. Rate limiting (25 requests/day free tier)
4. Caching to minimize API calls
5. Error handling for API failures

### Non-Functional Requirements

1. Respect API rate limits
2. Graceful degradation on errors
3. Type-safe responses

---

## Implementation Steps

### Step 1: Create Market Data Types

Create `lib/market-data/types.ts`:

```typescript
// lib/market-data/types.ts

export type Quote = {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  latestTradingDay: string;
  previousClose: number;
  open: number;
  high: number;
  low: number;
};

export type DailyPrice = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type MarketDataError = {
  symbol: string;
  error: string;
  timestamp: string;
};

export type QuoteResult = 
  | { success: true; data: Quote }
  | { success: false; error: MarketDataError };

export type DailyPricesResult =
  | { success: true; data: DailyPrice[] }
  | { success: false; error: MarketDataError };
```

### Step 2: Create Alpha Vantage Client

Create `lib/market-data/alpha-vantage.ts`:

```typescript
// lib/market-data/alpha-vantage.ts
import { Quote, DailyPrice, QuoteResult, DailyPricesResult } from './types';

const BASE_URL = 'https://www.alphavantage.co/query';

function getApiKey(): string {
  const key = process.env.ALPHA_VANTAGE_API_KEY;
  if (!key) {
    throw new Error('ALPHA_VANTAGE_API_KEY environment variable is required');
  }
  return key;
}

/**
 * Fetch global quote for a symbol
 */
export async function fetchQuote(symbol: string): Promise<QuoteResult> {
  const apiKey = getApiKey();
  const url = `${BASE_URL}?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${apiKey}`;
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    // Check for API errors
    if (data['Error Message']) {
      return {
        success: false,
        error: {
          symbol,
          error: data['Error Message'],
          timestamp: new Date().toISOString(),
        },
      };
    }
    
    // Check for rate limit
    if (data['Note']) {
      return {
        success: false,
        error: {
          symbol,
          error: 'API rate limit reached. Try again later.',
          timestamp: new Date().toISOString(),
        },
      };
    }
    
    const quote = data['Global Quote'];
    if (!quote || !quote['05. price']) {
      return {
        success: false,
        error: {
          symbol,
          error: 'No data returned for symbol',
          timestamp: new Date().toISOString(),
        },
      };
    }
    
    return {
      success: true,
      data: {
        symbol: quote['01. symbol'],
        price: parseFloat(quote['05. price']),
        change: parseFloat(quote['09. change']),
        changePercent: parseFloat(quote['10. change percent'].replace('%', '')),
        volume: parseInt(quote['06. volume']),
        latestTradingDay: quote['07. latest trading day'],
        previousClose: parseFloat(quote['08. previous close']),
        open: parseFloat(quote['02. open']),
        high: parseFloat(quote['03. high']),
        low: parseFloat(quote['04. low']),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: {
        symbol,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
    };
  }
}

/**
 * Fetch daily prices for a symbol
 */
export async function fetchDailyPrices(
  symbol: string,
  days: number = 30
): Promise<DailyPricesResult> {
  const apiKey = getApiKey();
  const outputSize = days > 100 ? 'full' : 'compact';
  const url = `${BASE_URL}?function=TIME_SERIES_DAILY&symbol=${symbol}&outputsize=${outputSize}&apikey=${apiKey}`;
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    // Check for API errors
    if (data['Error Message']) {
      return {
        success: false,
        error: {
          symbol,
          error: data['Error Message'],
          timestamp: new Date().toISOString(),
        },
      };
    }
    
    // Check for rate limit
    if (data['Note']) {
      return {
        success: false,
        error: {
          symbol,
          error: 'API rate limit reached. Try again later.',
          timestamp: new Date().toISOString(),
        },
      };
    }
    
    const timeSeries = data['Time Series (Daily)'];
    if (!timeSeries) {
      return {
        success: false,
        error: {
          symbol,
          error: 'No daily data returned for symbol',
          timestamp: new Date().toISOString(),
        },
      };
    }
    
    const prices: DailyPrice[] = Object.entries(timeSeries)
      .slice(0, days)
      .map(([date, values]: [string, any]) => ({
        date,
        open: parseFloat(values['1. open']),
        high: parseFloat(values['2. high']),
        low: parseFloat(values['3. low']),
        close: parseFloat(values['4. close']),
        volume: parseInt(values['5. volume']),
      }));
    
    return {
      success: true,
      data: prices,
    };
  } catch (error) {
    return {
      success: false,
      error: {
        symbol,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
    };
  }
}

/**
 * Fetch quotes for multiple symbols
 * Note: This will make multiple API calls, respect rate limits
 */
export async function fetchQuotes(symbols: string[]): Promise<Map<string, QuoteResult>> {
  const results = new Map<string, QuoteResult>();
  
  for (const symbol of symbols) {
    const result = await fetchQuote(symbol);
    results.set(symbol, result);
    
    // Add delay between requests to avoid rate limiting
    if (symbols.indexOf(symbol) < symbols.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000)); // 1 second delay
    }
  }
  
  return results;
}
```

### Step 3: Create Caching Layer

Create `lib/market-data/cache.ts`:

```typescript
// lib/market-data/cache.ts
import { Quote, DailyPrice } from './types';

// Simple in-memory cache
// In production, consider using Redis or similar
type CacheEntry<T> = {
  data: T;
  timestamp: number;
  expiresAt: number;
};

const quoteCache = new Map<string, CacheEntry<Quote>>();
const dailyCache = new Map<string, CacheEntry<DailyPrice[]>>();

const QUOTE_TTL = 5 * 60 * 1000; // 5 minutes
const DAILY_TTL = 60 * 60 * 1000; // 1 hour

export function getCachedQuote(symbol: string): Quote | null {
  const entry = quoteCache.get(symbol.toUpperCase());
  if (!entry) return null;
  
  if (Date.now() > entry.expiresAt) {
    quoteCache.delete(symbol.toUpperCase());
    return null;
  }
  
  return entry.data;
}

export function setCachedQuote(symbol: string, data: Quote): void {
  const now = Date.now();
  quoteCache.set(symbol.toUpperCase(), {
    data,
    timestamp: now,
    expiresAt: now + QUOTE_TTL,
  });
}

export function getCachedDailyPrices(symbol: string): DailyPrice[] | null {
  const entry = dailyCache.get(symbol.toUpperCase());
  if (!entry) return null;
  
  if (Date.now() > entry.expiresAt) {
    dailyCache.delete(symbol.toUpperCase());
    return null;
  }
  
  return entry.data;
}

export function setCachedDailyPrices(symbol: string, data: DailyPrice[]): void {
  const now = Date.now();
  dailyCache.set(symbol.toUpperCase(), {
    data,
    timestamp: now,
    expiresAt: now + DAILY_TTL,
  });
}

export function clearCache(): void {
  quoteCache.clear();
  dailyCache.clear();
}

export function getCacheStats(): { quotes: number; daily: number } {
  return {
    quotes: quoteCache.size,
    daily: dailyCache.size,
  };
}
```

### Step 4: Create Market Data Service

Create `lib/market-data/index.ts`:

```typescript
// lib/market-data/index.ts
import { 
  fetchQuote, 
  fetchDailyPrices, 
  fetchQuotes as fetchQuotesRaw 
} from './alpha-vantage';
import {
  getCachedQuote,
  setCachedQuote,
  getCachedDailyPrices,
  setCachedDailyPrices,
  clearCache,
  getCacheStats,
} from './cache';
import { Quote, DailyPrice, QuoteResult, DailyPricesResult } from './types';

export * from './types';

/**
 * Get quote with caching
 */
export async function getQuote(symbol: string): Promise<QuoteResult> {
  const upperSymbol = symbol.toUpperCase();
  
  // Check cache first
  const cached = getCachedQuote(upperSymbol);
  if (cached) {
    return { success: true, data: cached };
  }
  
  // Fetch from API
  const result = await fetchQuote(upperSymbol);
  
  // Cache successful results
  if (result.success) {
    setCachedQuote(upperSymbol, result.data);
  }
  
  return result;
}

/**
 * Get daily prices with caching
 */
export async function getDailyPrices(
  symbol: string,
  days: number = 30
): Promise<DailyPricesResult> {
  const upperSymbol = symbol.toUpperCase();
  
  // Check cache first
  const cached = getCachedDailyPrices(upperSymbol);
  if (cached) {
    return { success: true, data: cached.slice(0, days) };
  }
  
  // Fetch from API
  const result = await fetchDailyPrices(upperSymbol, days);
  
  // Cache successful results
  if (result.success) {
    setCachedDailyPrices(upperSymbol, result.data);
  }
  
  return result;
}

/**
 * Get quotes for multiple symbols with caching
 */
export async function getQuotes(symbols: string[]): Promise<Map<string, QuoteResult>> {
  const results = new Map<string, QuoteResult>();
  const toFetch: string[] = [];
  
  // Check cache for each symbol
  for (const symbol of symbols) {
    const upperSymbol = symbol.toUpperCase();
    const cached = getCachedQuote(upperSymbol);
    
    if (cached) {
      results.set(upperSymbol, { success: true, data: cached });
    } else {
      toFetch.push(upperSymbol);
    }
  }
  
  // Fetch uncached symbols
  if (toFetch.length > 0) {
    const fetched = await fetchQuotesRaw(toFetch);
    
    for (const [symbol, result] of fetched) {
      results.set(symbol, result);
      
      // Cache successful results
      if (result.success) {
        setCachedQuote(symbol, result.data);
      }
    }
  }
  
  return results;
}

/**
 * Get market data summary for portfolio
 */
export async function getPortfolioMarketData(symbols: string[]): Promise<{
  quotes: Quote[];
  errors: string[];
  timestamp: string;
}> {
  const results = await getQuotes(symbols);
  
  const quotes: Quote[] = [];
  const errors: string[] = [];
  
  for (const [symbol, result] of results) {
    if (result.success) {
      quotes.push(result.data);
    } else {
      errors.push(`${symbol}: ${result.error.error}`);
    }
  }
  
  return {
    quotes,
    errors,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Format market data for LLM context
 */
export function formatMarketDataForLLM(quotes: Quote[]): string {
  if (quotes.length === 0) {
    return 'No market data available.';
  }
  
  const lines = quotes.map(q => {
    const direction = q.change >= 0 ? '+' : '';
    return `${q.symbol}: $${q.price.toFixed(2)} (${direction}${q.change.toFixed(2)} / ${direction}${q.changePercent.toFixed(2)}%)`;
  });
  
  return lines.join('\n');
}

/**
 * Calculate simple metrics
 */
export function calculateMetrics(quotes: Quote[]): {
  totalValue: number;
  dayChange: number;
  dayChangePercent: number;
  winners: string[];
  losers: string[];
} {
  if (quotes.length === 0) {
    return {
      totalValue: 0,
      dayChange: 0,
      dayChangePercent: 0,
      winners: [],
      losers: [],
    };
  }
  
  const winners = quotes
    .filter(q => q.changePercent > 0)
    .sort((a, b) => b.changePercent - a.changePercent)
    .map(q => q.symbol);
  
  const losers = quotes
    .filter(q => q.changePercent < 0)
    .sort((a, b) => a.changePercent - b.changePercent)
    .map(q => q.symbol);
  
  // Note: This doesn't account for position sizes
  // For true portfolio metrics, multiply by shares
  const avgChangePercent = quotes.reduce((sum, q) => sum + q.changePercent, 0) / quotes.length;
  
  return {
    totalValue: 0, // Would need shares to calculate
    dayChange: quotes.reduce((sum, q) => sum + q.change, 0),
    dayChangePercent: avgChangePercent,
    winners,
    losers,
  };
}

// Re-export cache utilities
export { clearCache, getCacheStats };
```

### Step 5: Create Market Data Rate Limiter

Create `lib/market-data/rate-limiter.ts`:

```typescript
// lib/market-data/rate-limiter.ts

// Alpha Vantage free tier: 25 requests/day
const DAILY_LIMIT = 25;
const REQUEST_LOG_KEY = 'alpha_vantage_requests';

type RequestLog = {
  date: string;
  count: number;
};

// Simple in-memory rate limiter
// In production, store this in database or Redis
let requestLog: RequestLog = {
  date: new Date().toISOString().split('T')[0],
  count: 0,
};

export function canMakeRequest(): boolean {
  const today = new Date().toISOString().split('T')[0];
  
  // Reset counter for new day
  if (requestLog.date !== today) {
    requestLog = { date: today, count: 0 };
  }
  
  return requestLog.count < DAILY_LIMIT;
}

export function recordRequest(): void {
  const today = new Date().toISOString().split('T')[0];
  
  // Reset counter for new day
  if (requestLog.date !== today) {
    requestLog = { date: today, count: 1 };
  } else {
    requestLog.count++;
  }
}

export function getRemainingRequests(): number {
  const today = new Date().toISOString().split('T')[0];
  
  if (requestLog.date !== today) {
    return DAILY_LIMIT;
  }
  
  return Math.max(0, DAILY_LIMIT - requestLog.count);
}

export function getRequestStats(): RequestLog & { remaining: number } {
  return {
    ...requestLog,
    remaining: getRemainingRequests(),
  };
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `lib/market-data/types.ts` | Type definitions |
| `lib/market-data/alpha-vantage.ts` | API client |
| `lib/market-data/cache.ts` | Caching layer |
| `lib/market-data/rate-limiter.ts` | Rate limiting |
| `lib/market-data/index.ts` | Main export |

---

## Verification

```typescript
// Test script: scripts/test-market-data.ts
import { 
  getQuote, 
  getQuotes, 
  getPortfolioMarketData,
  formatMarketDataForLLM,
  getCacheStats,
} from '@/lib/market-data';

async function test() {
  console.log('Testing Market Data...');
  
  // Test single quote
  const appleResult = await getQuote('AAPL');
  if (appleResult.success) {
    console.log('✓ AAPL Quote:', appleResult.data.price);
  } else {
    console.log('✗ AAPL Error:', appleResult.error.error);
  }
  
  // Test cache
  const cached = await getQuote('AAPL');
  console.log('✓ Cache hit (should be fast)');
  console.log('Cache stats:', getCacheStats());
  
  // Test multiple quotes
  const symbols = ['AAPL', 'GOOGL', 'MSFT'];
  const portfolio = await getPortfolioMarketData(symbols);
  console.log('✓ Portfolio data:', portfolio.quotes.length, 'quotes');
  
  if (portfolio.errors.length > 0) {
    console.log('Errors:', portfolio.errors);
  }
  
  // Test LLM formatting
  const formatted = formatMarketDataForLLM(portfolio.quotes);
  console.log('✓ LLM format:\n', formatted);
}

test();
```

---

## Acceptance Criteria

- [ ] Single quote fetching works
- [ ] Multiple quotes fetching works
- [ ] Caching reduces API calls
- [ ] Rate limiter tracks requests
- [ ] Error handling works gracefully
- [ ] LLM formatting produces readable output
- [ ] No TypeScript errors

---

## Notes

- Alpha Vantage free tier: 25 requests/day, 5/minute
- Cache TTL: 5 min for quotes, 1 hour for daily
- Always check `canMakeRequest()` before API calls
- In production, persist rate limit counter to database
- Consider upgrading to paid tier for more requests
- Market data only available during trading hours
