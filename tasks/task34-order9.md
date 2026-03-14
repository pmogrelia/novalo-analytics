# Task 34: Investment Engine Pages

**Order**: 9 (Engine UI Pages)  
**Parallel With**: task32-order9, task33-order9, task35-order9  
**Dependencies**: Order 8 complete (UI foundation)  
**Estimated Complexity**: Medium

---

## Objective

Create the complete Investment Engine UI: portfolio overview, holdings management, thesis documentation, and daily briefing view.

---

## Requirements

### Functional Requirements

1. Main page: portfolio summary, today's briefing preview
2. Portfolio: list holdings with market data
3. Theses: document and manage investment theses
4. Briefing: full daily briefing view
5. Chat integration

### Non-Functional Requirements

1. Clear financial data display
2. Mobile-optimized tables/lists

---

## Implementation

### Step 1: Create Money Main Page

Create `app/(dashboard)/money/page.tsx`:

```tsx
// app/(dashboard)/money/page.tsx
import { createClient } from '@/lib/supabase/server';
import { holdingsDAL, thesesDAL, briefingsDAL } from '@/lib/dal/investment';
import { PageContainer, PageHeader, EmptyState, Section } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TrendingUp, TrendingDown, DollarSign, FileText, AlertTriangle, Plus } from 'lucide-react';
import Link from 'next/link';

export default async function MoneyPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [holdings, theses, briefing, recentFlags] = await Promise.all([
    holdingsDAL.getAll(user.id),
    thesesDAL.getActive(user.id),
    briefingsDAL.getToday(user.id),
    briefingsDAL.getRecentRiskFlags(user.id, 7),
  ]);

  const summary = await holdingsDAL.getSummary(user.id);

  return (
    <PageContainer>
      <PageHeader 
        title="Money" 
        description="Investment portfolio & analysis"
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/money/add">
              <Plus className="h-4 w-4 mr-2" />
              Add Holding
            </Link>
          </Button>
        }
      />

      {/* Portfolio Summary */}
      <Section title="Portfolio">
        {holdings.length === 0 ? (
          <EmptyState
            icon={DollarSign}
            title="No holdings yet"
            description="Add your first position to get started"
            action={{ label: 'Add Holding', onClick: () => {} }}
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-2xl font-bold">{summary.totalPositions}</p>
                <p className="text-sm text-muted-foreground">Positions</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-2xl font-bold">{theses.length}</p>
                <p className="text-sm text-muted-foreground">Active Theses</p>
              </CardContent>
            </Card>
          </div>
        )}
      </Section>

      {/* Today's Briefing */}
      <Section 
        title="Today's Briefing"
        actions={
          briefing && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/money/briefing">View Full</Link>
            </Button>
          )
        }
      >
        {briefing ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm line-clamp-4">{briefing.analysis}</p>
              {recentFlags.length > 0 && (
                <div className="flex items-center gap-2 mt-4 text-yellow-600">
                  <AlertTriangle className="h-4 w-4" />
                  <span className="text-sm">{recentFlags.length} risk flags this week</span>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              <p>Briefing generated at 7 AM on weekdays</p>
            </CardContent>
          </Card>
        )}
      </Section>

      {/* Holdings List */}
      {holdings.length > 0 && (
        <Section 
          title="Holdings"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/money/portfolio">View All</Link>
            </Button>
          }
        >
          <div className="space-y-2">
            {holdings.slice(0, 5).map(holding => (
              <Card key={holding.id}>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{holding.symbol}</p>
                      <p className="text-sm text-muted-foreground">
                        {holding.shares} shares
                      </p>
                    </div>
                    {holding.costBasis && (
                      <p className="text-sm">
                        ${parseFloat(holding.costBasis).toLocaleString()}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>
      )}

      {/* Active Theses */}
      {theses.length > 0 && (
        <Section 
          title="Active Theses"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/money/theses">View All</Link>
            </Button>
          }
        >
          <div className="space-y-2">
            {theses.slice(0, 3).map(thesis => (
              <Card key={thesis.id}>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{thesis.symbol}</p>
                      <p className="text-sm text-muted-foreground line-clamp-1">
                        {thesis.thesis}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>
      )}
    </PageContainer>
  );
}
```

### Step 2: Create Portfolio Page

Create `app/(dashboard)/money/portfolio/page.tsx`:

```tsx
// app/(dashboard)/money/portfolio/page.tsx
import { createClient } from '@/lib/supabase/server';
import { holdingsDAL } from '@/lib/dal/investment';
import { PageContainer, PageHeader, EmptyState } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DollarSign, Plus, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';

export default async function PortfolioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const holdings = await holdingsDAL.getAll(user.id);

  return (
    <PageContainer>
      <PageHeader 
        title="Portfolio" 
        description="Manage your holdings"
        backHref="/money"
        actions={
          <Button asChild>
            <Link href="/money/add">
              <Plus className="h-4 w-4 mr-2" />
              Add
            </Link>
          </Button>
        }
      />

      {holdings.length === 0 ? (
        <EmptyState
          icon={DollarSign}
          title="No holdings"
          description="Add your first position"
          action={{ label: 'Add Holding', onClick: () => {} }}
        />
      ) : (
        <div className="space-y-3">
          {holdings.map(holding => (
            <Card key={holding.id}>
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-lg">{holding.symbol}</p>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {holding.shares} shares
                      {holding.costBasis && ` • $${parseFloat(holding.costBasis).toLocaleString()} cost basis`}
                    </p>
                    {holding.notes && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {holding.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
```

### Step 3: Create Theses Page

Create `app/(dashboard)/money/theses/page.tsx`:

```tsx
// app/(dashboard)/money/theses/page.tsx
import { createClient } from '@/lib/supabase/server';
import { thesesDAL } from '@/lib/dal/investment';
import { PageContainer, PageHeader, EmptyState } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileText, Plus } from 'lucide-react';
import Link from 'next/link';

export default async function ThesesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const grouped = await thesesDAL.getGroupedByStatus(user.id);

  return (
    <PageContainer>
      <PageHeader 
        title="Investment Theses" 
        description="Document your reasoning"
        backHref="/money"
        actions={
          <Button asChild>
            <Link href="/money/theses/new">
              <Plus className="h-4 w-4 mr-2" />
              New Thesis
            </Link>
          </Button>
        }
      />

      <Tabs defaultValue="active">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="active">Active ({grouped.active.length})</TabsTrigger>
          <TabsTrigger value="watching">Watching ({grouped.watching.length})</TabsTrigger>
          <TabsTrigger value="closed">Closed ({grouped.closed.length})</TabsTrigger>
        </TabsList>

        {(['active', 'watching', 'closed'] as const).map(status => (
          <TabsContent key={status} value={status} className="space-y-4 mt-4">
            {grouped[status].length === 0 ? (
              <EmptyState
                icon={FileText}
                title={`No ${status} theses`}
                description={status === 'active' ? 'Document your first investment thesis' : undefined}
              />
            ) : (
              grouped[status].map(thesis => (
                <Card key={thesis.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>{thesis.symbol}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm">{thesis.thesis}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      Created {new Date(thesis.createdAt).toLocaleDateString()}
                    </p>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        ))}
      </Tabs>
    </PageContainer>
  );
}
```

### Step 4: Create Briefing Page

Create `app/(dashboard)/money/briefing/page.tsx`:

```tsx
// app/(dashboard)/money/briefing/page.tsx
import { createClient } from '@/lib/supabase/server';
import { briefingsDAL } from '@/lib/dal/investment';
import { PageContainer, PageHeader, EmptyState } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChatInterface } from '@/components/chat';
import { FileText, AlertTriangle, HelpCircle } from 'lucide-react';

export default async function BriefingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const briefing = await briefingsDAL.getToday(user.id);

  if (!briefing) {
    return (
      <PageContainer>
        <PageHeader title="Daily Briefing" backHref="/money" />
        <EmptyState
          icon={FileText}
          title="No briefing today"
          description="Briefings are generated at 7 AM on weekdays for users with holdings"
        />
      </PageContainer>
    );
  }

  const riskFlags = (briefing.riskFlags as any[]) || [];
  const questions = (briefing.questions as any[]) || [];

  return (
    <PageContainer>
      <PageHeader 
        title="Daily Briefing" 
        description={new Date(briefing.briefingDate).toLocaleDateString('en-US', { 
          weekday: 'long', month: 'long', day: 'numeric' 
        })}
        backHref="/money"
      />

      <div className="space-y-6">
        {/* Analysis */}
        <Card>
          <CardHeader>
            <CardTitle>Analysis</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap">{briefing.analysis}</p>
          </CardContent>
        </Card>

        {/* Risk Flags */}
        {riskFlags.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-500" />
                Risk Flags
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {riskFlags.map((flag, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      flag.severity === 'high' ? 'bg-red-100 text-red-700' :
                      flag.severity === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {flag.severity}
                    </span>
                    <span>{flag.description}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Questions */}
        {questions.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5" />
                Questions to Consider
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {questions.map((q, i) => (
                  <li key={i} className="text-sm">{q.question}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Chat */}
        <Card>
          <CardHeader>
            <CardTitle>Discuss</CardTitle>
          </CardHeader>
          <CardContent className="h-[400px]">
            <ChatInterface
              engine="investment"
              placeholder="Ask about your portfolio..."
            />
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/(dashboard)/money/page.tsx` | Main money page |
| `app/(dashboard)/money/portfolio/page.tsx` | Holdings management |
| `app/(dashboard)/money/theses/page.tsx` | Thesis documentation |
| `app/(dashboard)/money/briefing/page.tsx` | Daily briefing view |

---

## Acceptance Criteria

- [ ] Main page shows portfolio summary
- [ ] Holdings list with edit/delete
- [ ] Theses grouped by status
- [ ] Daily briefing displays fully
- [ ] Risk flags highlighted
- [ ] Chat integration works
- [ ] Navigation between pages smooth
