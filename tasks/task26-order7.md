# Task 26: Investment Engine API Routes

**Order**: 7 (API Routes)  
**Parallel With**: task24-order7, task25-order7, task27-order7  
**Dependencies**: Order 6 complete (background jobs, DAL)  
**Estimated Complexity**: Medium

---

## Objective

Create API routes for the Investment Engine: holdings management, thesis CRUD, and briefing access.

---

## Requirements

### Functional Requirements

1. CRUD operations for holdings
2. CRUD operations for theses
3. Get today's and historical briefings
4. Get portfolio summary

### Non-Functional Requirements

1. All routes authenticated
2. Symbol normalization (uppercase)
3. Proper error handling

---

## Implementation Steps

### Step 1: Create Holdings Routes

Create `app/api/investment/holdings/route.ts`:

```typescript
// app/api/investment/holdings/route.ts
import { createClient } from '@/lib/supabase/server';
import { holdingsDAL } from '@/lib/dal/investment';
import { NextResponse } from 'next/server';

// GET - List all holdings
export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const holdings = await holdingsDAL.getAll(user.id);
    const summary = await holdingsDAL.getSummary(user.id);

    return NextResponse.json({ holdings, summary });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch holdings' }, { status: 500 });
  }
}

// POST - Add or update a holding
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { symbol, shares, costBasis, notes } = body as {
    symbol: string;
    shares: number;
    costBasis?: number;
    notes?: string;
  };

  if (!symbol || shares === undefined) {
    return NextResponse.json({ error: 'Symbol and shares required' }, { status: 400 });
  }

  try {
    const holding = await holdingsDAL.upsert(user.id, {
      symbol: symbol.toUpperCase(),
      shares,
      costBasis,
      notes,
    });

    return NextResponse.json({ holding });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to save holding' }, { status: 500 });
  }
}

// PATCH - Adjust shares
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { symbol, adjustment } = await request.json() as {
    symbol: string;
    adjustment: number;
  };

  try {
    const holding = await holdingsDAL.adjustShares(user.id, symbol, adjustment);
    return NextResponse.json({ holding });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to adjust holding' }, { status: 500 });
  }
}

// DELETE - Remove a holding
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const holdingId = searchParams.get('id');

  if (!holdingId) {
    return NextResponse.json({ error: 'Holding ID required' }, { status: 400 });
  }

  try {
    await holdingsDAL.delete(user.id, holdingId);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to delete holding' }, { status: 500 });
  }
}
```

### Step 2: Create Theses Routes

Create `app/api/investment/theses/route.ts`:

```typescript
// app/api/investment/theses/route.ts
import { createClient } from '@/lib/supabase/server';
import { thesesDAL } from '@/lib/dal/investment';
import { NextResponse } from 'next/server';

// GET - List theses
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');
  const status = searchParams.get('status');

  try {
    let theses;

    if (symbol) {
      theses = await thesesDAL.getBySymbol(user.id, symbol);
    } else if (status === 'active') {
      theses = await thesesDAL.getActive(user.id);
    } else {
      theses = await thesesDAL.getAll(user.id);
    }

    const grouped = await thesesDAL.getGroupedByStatus(user.id);

    return NextResponse.json({ 
      theses, 
      counts: {
        active: grouped.active.length,
        watching: grouped.watching.length,
        closed: grouped.closed.length,
      }
    });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch theses' }, { status: 500 });
  }
}

// POST - Create a thesis
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { symbol, thesis, entryReasons, riskFactors, exitCriteria } = body;

  if (!symbol || !thesis) {
    return NextResponse.json({ error: 'Symbol and thesis required' }, { status: 400 });
  }

  try {
    const created = await thesesDAL.create(user.id, {
      symbol: symbol.toUpperCase(),
      thesis,
      entryReasons,
      riskFactors,
      exitCriteria,
    });

    return NextResponse.json({ thesis: created });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to create thesis' }, { status: 500 });
  }
}

// PATCH - Update a thesis
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { thesisId, ...updates } = await request.json();

  if (!thesisId) {
    return NextResponse.json({ error: 'Thesis ID required' }, { status: 400 });
  }

  try {
    const updated = await thesesDAL.update(user.id, thesisId, updates);
    return NextResponse.json({ thesis: updated });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to update thesis' }, { status: 500 });
  }
}

// DELETE - Delete a thesis
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const thesisId = searchParams.get('id');

  if (!thesisId) {
    return NextResponse.json({ error: 'Thesis ID required' }, { status: 400 });
  }

  try {
    await thesesDAL.delete(user.id, thesisId);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to delete thesis' }, { status: 500 });
  }
}
```

### Step 3: Create Briefings Routes

Create `app/api/investment/briefings/route.ts`:

```typescript
// app/api/investment/briefings/route.ts
import { createClient } from '@/lib/supabase/server';
import { briefingsDAL } from '@/lib/dal/investment';
import { NextResponse } from 'next/server';

// GET - Get briefings
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const briefingId = searchParams.get('id');
  const today = searchParams.get('today');
  const limit = parseInt(searchParams.get('limit') || '7');

  try {
    if (briefingId) {
      const briefing = await briefingsDAL.getById(user.id, briefingId);
      return NextResponse.json({ briefing });
    }

    if (today === 'true') {
      const briefing = await briefingsDAL.getToday(user.id);
      return NextResponse.json({ briefing });
    }

    const briefings = await briefingsDAL.getRecent(user.id, limit);
    const recentFlags = await briefingsDAL.getRecentRiskFlags(user.id, 7);

    return NextResponse.json({ 
      briefings,
      recentRiskFlags: recentFlags,
    });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch briefings' }, { status: 500 });
  }
}
```

### Step 4: Create Market Data Proxy Route

Create `app/api/investment/market/route.ts`:

```typescript
// app/api/investment/market/route.ts
import { createClient } from '@/lib/supabase/server';
import { getQuote, getQuotes, getPortfolioMarketData } from '@/lib/market-data';
import { holdingsDAL } from '@/lib/dal/investment';
import { NextResponse } from 'next/server';

// GET - Get market data for portfolio
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');

  try {
    if (symbol) {
      // Single symbol
      const result = await getQuote(symbol.toUpperCase());
      
      if (!result.success) {
        return NextResponse.json({ error: result.error.error }, { status: 400 });
      }
      
      return NextResponse.json({ quote: result.data });
    }

    // All portfolio symbols
    const holdings = await holdingsDAL.getAll(user.id);
    const symbols = holdings.map(h => h.symbol);

    if (symbols.length === 0) {
      return NextResponse.json({ quotes: [], message: 'No holdings' });
    }

    const marketData = await getPortfolioMarketData(symbols);

    return NextResponse.json({
      quotes: marketData.quotes,
      errors: marketData.errors,
      timestamp: marketData.timestamp,
    });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch market data' }, { status: 500 });
  }
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/api/investment/holdings/route.ts` | Holdings CRUD |
| `app/api/investment/theses/route.ts` | Theses CRUD |
| `app/api/investment/briefings/route.ts` | Briefings access |
| `app/api/investment/market/route.ts` | Market data proxy |

---

## Verification

```typescript
// Test holdings
const holdings = await fetch('/api/investment/holdings').then(r => r.json());

// Add holding
await fetch('/api/investment/holdings', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ symbol: 'AAPL', shares: 10 }),
});

// Test theses
const theses = await fetch('/api/investment/theses?status=active').then(r => r.json());

// Test briefing
const briefing = await fetch('/api/investment/briefings?today=true').then(r => r.json());
```

---

## Acceptance Criteria

- [ ] Holdings CRUD works
- [ ] Holdings upsert normalizes symbols
- [ ] Theses CRUD works
- [ ] Theses grouped by status
- [ ] Today's briefing accessible
- [ ] Historical briefings accessible
- [ ] Market data fetches quotes
- [ ] All routes authenticated
