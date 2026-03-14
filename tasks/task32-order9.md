# Task 32: Daily Feed Page

**Order**: 9 (Engine UI Pages)  
**Parallel With**: task33-order9, task34-order9, task35-order9  
**Dependencies**: Order 8 complete (UI foundation)  
**Estimated Complexity**: Medium

---

## Objective

Create the main dashboard page that displays the daily feed for all three engines: today's cognitive challenge status, investment briefing summary, and fitness status.

---

## Requirements

### Functional Requirements

1. Display today's date prominently
2. Cognitive card: session status, concept name, quick action
3. Investment card: briefing summary, portfolio change
4. Fitness card: status summary, log completion
5. Refresh capability

### Non-Functional Requirements

1. Mobile-first layout
2. Cards stack vertically on mobile
3. Quick access to each engine

---

## Implementation

### Step 1: Create Feed Data Fetcher

Create `app/(dashboard)/actions.ts`:

```typescript
// app/(dashboard)/actions.ts
'use server';

import { createClient } from '@/lib/supabase/server';
import { sessionsDAL } from '@/lib/dal/cognitive';
import { briefingsDAL, holdingsDAL } from '@/lib/dal/investment';
import { statusDAL, logsDAL, goalsDAL } from '@/lib/dal/fitness';

export async function getDailyFeedData() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return null;
  
  const userId = user.id;

  // Fetch all data in parallel
  const [
    cognitiveSession,
    investmentBriefing,
    holdings,
    fitnessStatus,
    todayLogs,
    activeGoals,
  ] = await Promise.all([
    sessionsDAL.getToday(userId),
    briefingsDAL.getToday(userId),
    holdingsDAL.getAll(userId),
    statusDAL.getToday(userId),
    logsDAL.getToday(userId),
    goalsDAL.getActive(userId),
  ]);

  return {
    cognitive: {
      hasSession: !!cognitiveSession,
      status: cognitiveSession?.status || null,
      conceptName: cognitiveSession?.conceptName || null,
      sessionId: cognitiveSession?.id || null,
    },
    investment: {
      hasBriefing: !!investmentBriefing,
      summary: investmentBriefing?.analysis?.substring(0, 200) || null,
      holdingsCount: holdings.length,
    },
    fitness: {
      hasStatus: !!fitnessStatus,
      summary: fitnessStatus?.analysis?.substring(0, 200) || null,
      logsToday: todayLogs.length,
      goalsCount: activeGoals.length,
    },
  };
}
```

### Step 2: Create Feed Card Components

Create `components/feed/FeedCard.tsx`:

```tsx
// components/feed/FeedCard.tsx
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LucideIcon, ArrowRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

type FeedCardProps = {
  title: string;
  icon: LucideIcon;
  href: string;
  iconColor?: string;
  status?: 'ready' | 'pending' | 'completed' | 'none';
  statusText?: string;
  description?: string;
  children?: React.ReactNode;
};

export function FeedCard({
  title,
  icon: Icon,
  href,
  iconColor,
  status = 'none',
  statusText,
  description,
  children,
}: FeedCardProps) {
  const statusColors = {
    ready: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
    pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
    completed: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
    none: 'bg-muted text-muted-foreground',
  };

  return (
    <Card className="group hover:shadow-md transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div className="flex items-center gap-3">
          <div className={cn('p-2 rounded-lg', iconColor || 'bg-muted')}>
            <Icon className="h-5 w-5" />
          </div>
          <CardTitle className="text-lg">{title}</CardTitle>
        </div>
        {status !== 'none' && statusText && (
          <span className={cn(
            'text-xs font-medium px-2 py-1 rounded-full',
            statusColors[status]
          )}>
            {statusText}
          </span>
        )}
      </CardHeader>
      <CardContent>
        {description && (
          <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
            {description}
          </p>
        )}
        {children}
        <Button asChild variant="ghost" className="w-full mt-2 group-hover:bg-muted">
          <Link href={href}>
            View {title}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
```

### Step 3: Update Dashboard Page

Update `app/(dashboard)/page.tsx`:

```tsx
// app/(dashboard)/page.tsx
import { getDailyFeedData } from './actions';
import { FeedCard } from '@/components/feed/FeedCard';
import { PageContainer, PageHeader } from '@/components/layout';
import { Brain, TrendingUp, Activity, BookOpen, LineChart, Target } from 'lucide-react';

export default async function DashboardPage() {
  const data = await getDailyFeedData();

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <PageContainer>
      <PageHeader 
        title="Today" 
        description={today}
      />

      <div className="grid gap-4 md:grid-cols-3">
        {/* Mind Card */}
        <FeedCard
          title="Mind"
          icon={Brain}
          href="/mind"
          iconColor="bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300"
          status={
            !data?.cognitive.hasSession ? 'none' :
            data.cognitive.status === 'completed' ? 'completed' :
            data.cognitive.status === 'pending' ? 'ready' : 'pending'
          }
          statusText={
            !data?.cognitive.hasSession ? 'No session' :
            data.cognitive.status === 'completed' ? 'Completed' :
            data.cognitive.status === 'pending' ? 'Ready' : 'In Progress'
          }
          description={
            data?.cognitive.conceptName 
              ? `Today: ${data.cognitive.conceptName}` 
              : 'No challenge ready yet'
          }
        >
          {data?.cognitive.hasSession && data.cognitive.status === 'pending' && (
            <div className="flex items-center gap-2 text-sm">
              <BookOpen className="h-4 w-4 text-muted-foreground" />
              <span>Challenge waiting</span>
            </div>
          )}
        </FeedCard>

        {/* Money Card */}
        <FeedCard
          title="Money"
          icon={TrendingUp}
          href="/money"
          iconColor="bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-300"
          status={data?.investment.hasBriefing ? 'ready' : 'none'}
          statusText={data?.investment.hasBriefing ? 'Briefing Ready' : 'No briefing'}
          description={
            data?.investment.summary || 
            (data?.investment.holdingsCount 
              ? `${data.investment.holdingsCount} holdings in portfolio`
              : 'Set up your portfolio')
          }
        >
          {data?.investment.holdingsCount > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <LineChart className="h-4 w-4 text-muted-foreground" />
              <span>{data.investment.holdingsCount} positions</span>
            </div>
          )}
        </FeedCard>

        {/* Body Card */}
        <FeedCard
          title="Body"
          icon={Activity}
          href="/body"
          iconColor="bg-orange-100 dark:bg-orange-900 text-orange-600 dark:text-orange-300"
          status={data?.fitness.hasStatus ? 'ready' : 'none'}
          statusText={data?.fitness.hasStatus ? 'Status Ready' : 'No status'}
          description={
            data?.fitness.summary ||
            (data?.fitness.goalsCount
              ? `${data.fitness.goalsCount} active goals`
              : 'Set your fitness goals')
          }
        >
          <div className="flex items-center gap-4 text-sm">
            {data?.fitness.goalsCount > 0 && (
              <div className="flex items-center gap-1">
                <Target className="h-4 w-4 text-muted-foreground" />
                <span>{data.fitness.goalsCount} goals</span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Activity className="h-4 w-4 text-muted-foreground" />
              <span>{data?.fitness.logsToday || 0} logged today</span>
            </div>
          </div>
        </FeedCard>
      </div>
    </PageContainer>
  );
}
```

### Step 4: Create Feed Index Export

Create `components/feed/index.ts`:

```typescript
// components/feed/index.ts
export { FeedCard } from './FeedCard';
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/(dashboard)/actions.ts` | Server action for feed data |
| `app/(dashboard)/page.tsx` | Updated dashboard page |
| `components/feed/FeedCard.tsx` | Feed card component |
| `components/feed/index.ts` | Barrel export |

---

## Acceptance Criteria

- [ ] Today's date displays prominently
- [ ] All three engine cards render
- [ ] Status badges show correct state
- [ ] Descriptions show relevant info
- [ ] Cards link to engine pages
- [ ] Mobile layout stacks cards
- [ ] Desktop layout shows grid
