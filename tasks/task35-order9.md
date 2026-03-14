# Task 35: Fitness Engine Pages

**Order**: 9 (Engine UI Pages)  
**Parallel With**: task32-order9, task33-order9, task34-order9  
**Dependencies**: Order 8 complete (UI foundation)  
**Estimated Complexity**: Medium

---

## Objective

Create the complete Fitness Engine UI: daily status view, goals management, daily logging interface, and progress tracking.

---

## Requirements

### Functional Requirements

1. Main page: today's status, quick log buttons
2. Goals: list and manage fitness goals
3. Log: easy daily logging interface
4. Status: full daily analysis view
5. Chat integration

### Non-Functional Requirements

1. Quick logging experience
2. Clear progress visualization
3. Mobile-optimized for gym use

---

## Implementation

### Step 1: Create Body Main Page

Create `app/(dashboard)/body/page.tsx`:

```tsx
// app/(dashboard)/body/page.tsx
import { createClient } from '@/lib/supabase/server';
import { goalsDAL, logsDAL, statusDAL } from '@/lib/dal/fitness';
import { PageContainer, PageHeader, EmptyState, Section } from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Activity, Target, Dumbbell, Moon, Footprints, Scale, Utensils } from 'lucide-react';
import Link from 'next/link';

const quickLogButtons = [
  { type: 'weight', label: 'Weight', icon: Scale, href: '/body/log?type=weight' },
  { type: 'workout', label: 'Workout', icon: Dumbbell, href: '/body/log?type=workout' },
  { type: 'sleep', label: 'Sleep', icon: Moon, href: '/body/log?type=sleep' },
  { type: 'steps', label: 'Steps', icon: Footprints, href: '/body/log?type=steps' },
  { type: 'nutrition', label: 'Food', icon: Utensils, href: '/body/log?type=nutrition' },
];

export default async function BodyPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [goals, status, todayLogs, completion] = await Promise.all([
    goalsDAL.getActive(user.id),
    statusDAL.getToday(user.id),
    logsDAL.getToday(user.id),
    logsDAL.getTodayCompletion(user.id),
  ]);

  return (
    <PageContainer>
      <PageHeader 
        title="Body" 
        description="Fitness tracking & accountability"
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/body/goals">
              <Target className="h-4 w-4 mr-2" />
              Goals
            </Link>
          </Button>
        }
      />

      {/* Quick Log */}
      <Section title="Quick Log">
        <div className="grid grid-cols-5 gap-2">
          {quickLogButtons.map(({ type, label, icon: Icon, href }) => {
            const isLogged = completion.logged.includes(type as any);
            return (
              <Link
                key={type}
                href={href}
                className={`flex flex-col items-center justify-center p-3 rounded-lg border ${
                  isLogged 
                    ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800' 
                    : 'hover:bg-muted'
                }`}
              >
                <Icon className={`h-5 w-5 mb-1 ${isLogged ? 'text-green-600' : ''}`} />
                <span className="text-xs">{label}</span>
              </Link>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground mt-2 text-center">
          {completion.logged.length}/5 logged today
        </p>
      </Section>

      {/* Today's Status */}
      <Section 
        title="Today's Status"
        actions={
          status && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/body/status">View Full</Link>
            </Button>
          )
        }
      >
        {status ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm line-clamp-4">{status.analysis}</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              <p>Status generated at 6 AM for users with goals</p>
            </CardContent>
          </Card>
        )}
      </Section>

      {/* Active Goals */}
      <Section 
        title="Active Goals"
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/body/goals">Manage</Link>
          </Button>
        }
      >
        {goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No goals set"
            description="Set fitness goals to track progress"
            action={{ label: 'Add Goal', onClick: () => {} }}
          />
        ) : (
          <div className="space-y-2">
            {goals.slice(0, 4).map(goal => (
              <Card key={goal.id}>
                <CardContent className="py-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{goal.metric}</p>
                      <p className="text-xs text-muted-foreground">
                        Target: {goal.targetValue} {goal.targetUnit}
                      </p>
                    </div>
                    <span className="text-xs px-2 py-1 bg-muted rounded">
                      {goal.category}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Section>
    </PageContainer>
  );
}
```

### Step 2: Create Goals Page

Create `app/(dashboard)/body/goals/page.tsx`:

```tsx
// app/(dashboard)/body/goals/page.tsx
import { createClient } from '@/lib/supabase/server';
import { goalsDAL } from '@/lib/dal/fitness';
import { PageContainer, PageHeader, EmptyState } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Target, Plus, CheckCircle, XCircle } from 'lucide-react';
import Link from 'next/link';

export default async function GoalsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const goals = await goalsDAL.getAll(user.id);
  const active = goals.filter(g => g.status === 'active');
  const achieved = goals.filter(g => g.status === 'achieved');
  const abandoned = goals.filter(g => g.status === 'abandoned');

  return (
    <PageContainer>
      <PageHeader 
        title="Fitness Goals" 
        description="Track your progress"
        backHref="/body"
        actions={
          <Button asChild>
            <Link href="/body/goals/new">
              <Plus className="h-4 w-4 mr-2" />
              New Goal
            </Link>
          </Button>
        }
      />

      <Tabs defaultValue="active">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="active">Active ({active.length})</TabsTrigger>
          <TabsTrigger value="achieved">Achieved ({achieved.length})</TabsTrigger>
          <TabsTrigger value="abandoned">Abandoned ({abandoned.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="space-y-4 mt-4">
          {active.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No active goals"
              description="Set a goal to start tracking"
              action={{ label: 'Add Goal', onClick: () => {} }}
            />
          ) : (
            active.map(goal => (
              <Card key={goal.id}>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{goal.metric}</p>
                      <p className="text-sm text-muted-foreground">
                        Target: {goal.targetValue} {goal.targetUnit}
                        {goal.deadline && ` by ${goal.deadline}`}
                      </p>
                    </div>
                    <span className="text-xs px-2 py-1 bg-muted rounded capitalize">
                      {goal.category}
                    </span>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button variant="outline" size="sm" className="flex-1">
                      <CheckCircle className="h-4 w-4 mr-1" />
                      Achieved
                    </Button>
                    <Button variant="ghost" size="sm">
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="achieved" className="space-y-4 mt-4">
          {achieved.length === 0 ? (
            <EmptyState icon={CheckCircle} title="No achieved goals yet" />
          ) : (
            achieved.map(goal => (
              <Card key={goal.id} className="opacity-75">
                <CardContent className="py-4">
                  <p className="font-semibold">{goal.metric}</p>
                  <p className="text-sm text-muted-foreground">
                    {goal.targetValue} {goal.targetUnit} ✓
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="abandoned" className="space-y-4 mt-4">
          {abandoned.length === 0 ? (
            <EmptyState icon={XCircle} title="No abandoned goals" />
          ) : (
            abandoned.map(goal => (
              <Card key={goal.id} className="opacity-50">
                <CardContent className="py-4">
                  <p className="font-semibold">{goal.metric}</p>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
```

### Step 3: Create Quick Log Page

Create `app/(dashboard)/body/log/page.tsx`:

```tsx
// app/(dashboard)/body/log/page.tsx
'use client';

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { PageContainer, PageHeader, LoadingPage } from '@/components/layout';
import { FormWrapper, FormField, NumberInput, SelectField } from '@/components/forms';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Scale, Dumbbell, Moon, Footprints, Utensils } from 'lucide-react';

function LogForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const type = searchParams.get('type') || 'weight';
  const [loading, setLoading] = useState(false);
  
  // Form state
  const [weight, setWeight] = useState(0);
  const [unit, setUnit] = useState('lbs');
  const [steps, setSteps] = useState(0);
  const [sleepHours, setSleepHours] = useState(7);
  const [sleepQuality, setSleepQuality] = useState('good');
  const [workoutType, setWorkoutType] = useState('');
  const [workoutDuration, setWorkoutDuration] = useState(60);
  const [calories, setCalories] = useState(0);
  const [notes, setNotes] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    let data: any = { notes };
    
    switch (type) {
      case 'weight':
        data = { type: 'weight', value: weight, unit };
        break;
      case 'steps':
        data = { type: 'steps', count: steps };
        break;
      case 'sleep':
        data = { type: 'sleep', duration: sleepHours, quality: sleepQuality };
        break;
      case 'workout':
        data = { type: 'workout', type: workoutType, duration: workoutDuration };
        break;
      case 'nutrition':
        data = { type: 'nutrition', calories };
        break;
    }

    await fetch('/api/fitness/quick-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, notes }),
    });

    router.push('/body');
  };

  const icons = {
    weight: Scale,
    steps: Footprints,
    sleep: Moon,
    workout: Dumbbell,
    nutrition: Utensils,
  };
  const Icon = icons[type as keyof typeof icons] || Scale;

  return (
    <PageContainer maxWidth="sm">
      <PageHeader 
        title={`Log ${type.charAt(0).toUpperCase() + type.slice(1)}`}
        backHref="/body"
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon className="h-5 w-5" />
            {type.charAt(0).toUpperCase() + type.slice(1)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FormWrapper onSubmit={handleSubmit} isLoading={loading} submitLabel="Log">
            {type === 'weight' && (
              <>
                <NumberInput
                  label="Weight"
                  value={weight}
                  onChange={setWeight}
                  min={0}
                  max={500}
                  step={0.5}
                />
                <SelectField
                  label="Unit"
                  value={unit}
                  onChange={setUnit}
                  options={[
                    { value: 'lbs', label: 'Pounds' },
                    { value: 'kg', label: 'Kilograms' },
                  ]}
                />
              </>
            )}

            {type === 'steps' && (
              <NumberInput
                label="Steps"
                value={steps}
                onChange={setSteps}
                min={0}
                step={500}
              />
            )}

            {type === 'sleep' && (
              <>
                <NumberInput
                  label="Hours"
                  value={sleepHours}
                  onChange={setSleepHours}
                  min={0}
                  max={24}
                  step={0.5}
                  unit="hrs"
                />
                <SelectField
                  label="Quality"
                  value={sleepQuality}
                  onChange={setSleepQuality}
                  options={[
                    { value: 'poor', label: 'Poor' },
                    { value: 'fair', label: 'Fair' },
                    { value: 'good', label: 'Good' },
                    { value: 'excellent', label: 'Excellent' },
                  ]}
                />
              </>
            )}

            {type === 'workout' && (
              <>
                <FormField label="Workout Type">
                  <Input
                    value={workoutType}
                    onChange={(e) => setWorkoutType(e.target.value)}
                    placeholder="e.g., strength, cardio, yoga"
                  />
                </FormField>
                <NumberInput
                  label="Duration"
                  value={workoutDuration}
                  onChange={setWorkoutDuration}
                  min={0}
                  step={5}
                  unit="min"
                />
              </>
            )}

            {type === 'nutrition' && (
              <NumberInput
                label="Calories"
                value={calories}
                onChange={setCalories}
                min={0}
                step={50}
                unit="cal"
              />
            )}

            <FormField label="Notes">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes..."
                rows={2}
              />
            </FormField>
          </FormWrapper>
        </CardContent>
      </Card>
    </PageContainer>
  );
}

export default function LogPage() {
  return (
    <Suspense fallback={<LoadingPage />}>
      <LogForm />
    </Suspense>
  );
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/(dashboard)/body/page.tsx` | Main body page |
| `app/(dashboard)/body/goals/page.tsx` | Goals management |
| `app/(dashboard)/body/log/page.tsx` | Quick logging |

---

## Acceptance Criteria

- [ ] Main page shows quick log buttons
- [ ] Logged items highlighted
- [ ] Goals list with status tabs
- [ ] Quick log forms work
- [ ] Status displays when available
- [ ] Chat integration works
- [ ] Mobile-optimized for gym use
