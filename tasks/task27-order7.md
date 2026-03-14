# Task 27: Fitness Engine API Routes

**Order**: 7 (API Routes)  
**Parallel With**: task24-order7, task25-order7, task26-order7  
**Dependencies**: Order 6 complete (background jobs, DAL)  
**Estimated Complexity**: Medium

---

## Objective

Create API routes for the Fitness Engine: goals management, daily logging, and status access.

---

## Requirements

### Functional Requirements

1. CRUD operations for goals
2. Daily log submission (all types)
3. Get today's and historical status
4. Get recent logs and trends

### Non-Functional Requirements

1. All routes authenticated
2. Proper error handling
3. Log upsert per type per day

---

## Implementation Steps

### Step 1: Create Goals Routes

Create `app/api/fitness/goals/route.ts`:

```typescript
// app/api/fitness/goals/route.ts
import { createClient } from '@/lib/supabase/server';
import { goalsDAL } from '@/lib/dal/fitness';
import { NextResponse } from 'next/server';
import type { GoalCategory } from '@/db/types';

// GET - List goals
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category') as GoalCategory | null;
  const activeOnly = searchParams.get('active') === 'true';

  try {
    let goals;

    if (category) {
      goals = await goalsDAL.getByCategory(user.id, category);
    } else if (activeOnly) {
      goals = await goalsDAL.getActive(user.id);
    } else {
      goals = await goalsDAL.getAll(user.id);
    }

    const grouped = await goalsDAL.getGroupedByCategory(user.id);
    const approaching = await goalsDAL.getApproachingDeadlines(user.id, 7);

    return NextResponse.json({ 
      goals,
      grouped,
      approachingDeadlines: approaching.length,
    });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch goals' }, { status: 500 });
  }
}

// POST - Create a goal
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { category, metric, targetValue, targetUnit, deadline } = body as {
    category: GoalCategory;
    metric: string;
    targetValue: number;
    targetUnit: string;
    deadline?: string;
  };

  if (!category || !metric || targetValue === undefined || !targetUnit) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  try {
    const goal = await goalsDAL.create(user.id, {
      category,
      metric,
      targetValue,
      targetUnit,
      deadline: deadline ? new Date(deadline) : undefined,
    });

    return NextResponse.json({ goal });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to create goal' }, { status: 500 });
  }
}

// PATCH - Update a goal
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { goalId, status, ...updates } = await request.json();

  if (!goalId) {
    return NextResponse.json({ error: 'Goal ID required' }, { status: 400 });
  }

  try {
    let goal;

    if (status === 'achieved') {
      goal = await goalsDAL.markAchieved(user.id, goalId);
    } else if (status === 'abandoned') {
      goal = await goalsDAL.abandon(user.id, goalId);
    } else {
      goal = await goalsDAL.update(user.id, goalId, { ...updates, status });
    }

    return NextResponse.json({ goal });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to update goal' }, { status: 500 });
  }
}

// DELETE - Delete a goal
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const goalId = searchParams.get('id');

  if (!goalId) {
    return NextResponse.json({ error: 'Goal ID required' }, { status: 400 });
  }

  try {
    await goalsDAL.delete(user.id, goalId);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to delete goal' }, { status: 500 });
  }
}
```

### Step 2: Create Logs Routes

Create `app/api/fitness/logs/route.ts`:

```typescript
// app/api/fitness/logs/route.ts
import { createClient } from '@/lib/supabase/server';
import { logsDAL } from '@/lib/dal/fitness';
import { NextResponse } from 'next/server';
import type { LogType, FitnessLogData } from '@/db/types';

// GET - Get logs
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const logType = searchParams.get('type') as LogType | null;
  const today = searchParams.get('today') === 'true';
  const days = parseInt(searchParams.get('days') || '14');

  try {
    if (today) {
      const logs = await logsDAL.getToday(user.id);
      const completion = await logsDAL.getTodayCompletion(user.id);
      return NextResponse.json({ logs, completion });
    }

    if (logType) {
      const logs = await logsDAL.getByType(user.id, logType, days);
      
      // Add trend data for weight
      if (logType === 'weight') {
        const trend = await logsDAL.getWeightTrend(user.id, days);
        return NextResponse.json({ logs, trend });
      }
      
      // Add average for sleep
      if (logType === 'sleep') {
        const avgSleep = await logsDAL.getAverageSleep(user.id, 7);
        return NextResponse.json({ logs, averageSleep: avgSleep });
      }
      
      return NextResponse.json({ logs });
    }

    // Recent logs
    const logs = await logsDAL.getRecent(user.id, days);
    return NextResponse.json({ logs });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch logs' }, { status: 500 });
  }
}

// POST - Log an entry
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { logType, data, notes, date } = body as {
    logType: LogType;
    data: FitnessLogData;
    notes?: string;
    date?: string;
  };

  if (!logType || !data) {
    return NextResponse.json({ error: 'Log type and data required' }, { status: 400 });
  }

  try {
    const log = await logsDAL.upsert(user.id, {
      logType,
      data,
      notes,
      date: date ? new Date(date) : undefined,
    });

    return NextResponse.json({ log });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to save log' }, { status: 500 });
  }
}

// DELETE - Delete a log
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const logId = searchParams.get('id');

  if (!logId) {
    return NextResponse.json({ error: 'Log ID required' }, { status: 400 });
  }

  try {
    await logsDAL.delete(user.id, logId);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to delete log' }, { status: 500 });
  }
}
```

### Step 3: Create Status Routes

Create `app/api/fitness/status/route.ts`:

```typescript
// app/api/fitness/status/route.ts
import { createClient } from '@/lib/supabase/server';
import { statusDAL } from '@/lib/dal/fitness';
import { NextResponse } from 'next/server';

// GET - Get status
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const statusId = searchParams.get('id');
  const today = searchParams.get('today');
  const limit = parseInt(searchParams.get('limit') || '7');

  try {
    if (statusId) {
      const status = await statusDAL.getById(user.id, statusId);
      return NextResponse.json({ status });
    }

    if (today === 'true') {
      const status = await statusDAL.getToday(user.id);
      return NextResponse.json({ status });
    }

    const statuses = await statusDAL.getRecent(user.id, limit);
    const recentAdjustments = await statusDAL.getRecentAdjustments(user.id, 7);

    return NextResponse.json({ 
      statuses,
      recentAdjustments,
    });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch status' }, { status: 500 });
  }
}
```

### Step 4: Create Quick Log Routes

Create `app/api/fitness/quick-log/route.ts`:

```typescript
// app/api/fitness/quick-log/route.ts
// Convenience routes for common logging patterns
import { createClient } from '@/lib/supabase/server';
import { logsDAL } from '@/lib/dal/fitness';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { type, ...data } = body;

  try {
    let log;

    switch (type) {
      case 'weight':
        if (!data.value || !data.unit) {
          return NextResponse.json({ error: 'Value and unit required' }, { status: 400 });
        }
        log = await logsDAL.logWeight(user.id, { value: data.value, unit: data.unit }, data.notes);
        break;

      case 'steps':
        if (!data.count) {
          return NextResponse.json({ error: 'Step count required' }, { status: 400 });
        }
        log = await logsDAL.logSteps(user.id, { count: data.count, distance: data.distance }, data.notes);
        break;

      case 'sleep':
        if (!data.duration) {
          return NextResponse.json({ error: 'Duration required' }, { status: 400 });
        }
        log = await logsDAL.logSleep(user.id, {
          duration: data.duration,
          quality: data.quality,
          bedtime: data.bedtime,
          wakeTime: data.wakeTime,
        }, data.notes);
        break;

      case 'workout':
        if (!data.type) {
          return NextResponse.json({ error: 'Workout type required' }, { status: 400 });
        }
        log = await logsDAL.logWorkout(user.id, {
          type: data.type,
          duration: data.duration,
          exercises: data.exercises,
        }, data.notes);
        break;

      case 'nutrition':
        log = await logsDAL.logNutrition(user.id, {
          calories: data.calories,
          protein: data.protein,
          carbs: data.carbs,
          fat: data.fat,
          meals: data.meals,
        }, data.notes);
        break;

      default:
        return NextResponse.json({ error: 'Invalid log type' }, { status: 400 });
    }

    return NextResponse.json({ log });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to save log' }, { status: 500 });
  }
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/api/fitness/goals/route.ts` | Goals CRUD |
| `app/api/fitness/logs/route.ts` | Logs CRUD |
| `app/api/fitness/status/route.ts` | Status access |
| `app/api/fitness/quick-log/route.ts` | Convenience logging |

---

## Verification

```typescript
// Test goals
const goals = await fetch('/api/fitness/goals?active=true').then(r => r.json());

// Quick log weight
await fetch('/api/fitness/quick-log', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'weight', value: 180, unit: 'lbs' }),
});

// Test status
const status = await fetch('/api/fitness/status?today=true').then(r => r.json());
```

---

## Acceptance Criteria

- [ ] Goals CRUD works
- [ ] Goals grouped by category
- [ ] Logs upsert works (one per type per day)
- [ ] Quick log endpoints work
- [ ] Weight trend accessible
- [ ] Today's status accessible
- [ ] Historical status accessible
- [ ] All routes authenticated
