# Task 13: Protected Dashboard Layout

**Order**: 3 (Authentication)  
**Parallel With**: task11-order3, task12-order3  
**Dependencies**: Order 2 complete, Auth pages exist  
**Estimated Complexity**: Low

---

## Objective

Create the protected dashboard layout that wraps all authenticated pages. This layout includes user verification, common UI elements, and sets up the structure for the three engines.

---

## Requirements

### Functional Requirements

1. Verify user is authenticated before rendering
2. Provide user context to child components
3. Include common layout elements (header, nav)
4. Handle loading state during auth check
5. Pass user data to child pages

### Non-Functional Requirements

1. Fast initial load
2. No flash of unauthenticated content
3. Responsive design (mobile-first)

---

## Implementation Steps

### Step 1: Create Dashboard Layout

Create `app/(dashboard)/layout.tsx`:

```tsx
// app/(dashboard)/layout.tsx
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/layout/DashboardShell';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    redirect('/login');
  }

  // Fetch user's data from our users table
  const { data: userData } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single();

  return (
    <DashboardShell user={userData || { id: user.id, email: user.email || '' }}>
      {children}
    </DashboardShell>
  );
}
```

### Step 2: Create Dashboard Shell Component

Create `components/layout/DashboardShell.tsx`:

```tsx
// components/layout/DashboardShell.tsx
import { User } from '@/db/types';
import { Header } from './Header';
import { MobileNav } from './MobileNav';

type DashboardShellProps = {
  user: User | { id: string; email: string };
  children: React.ReactNode;
};

export function DashboardShell({ user, children }: DashboardShellProps) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <Header user={user} />

      {/* Main content */}
      <main className="flex-1 pb-16 md:pb-0">
        {children}
      </main>

      {/* Mobile navigation (fixed bottom) */}
      <MobileNav />
    </div>
  );
}
```

### Step 3: Create Header Component

Create `components/layout/Header.tsx`:

```tsx
// components/layout/Header.tsx
import { User } from '@/db/types';
import { LogoutButton } from '@/components/auth/LogoutButton';
import { Brain, TrendingUp, Activity } from 'lucide-react';
import Link from 'next/link';

type HeaderProps = {
  user: User | { id: string; email: string };
};

export function Header({ user }: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 items-center">
        {/* Logo */}
        <Link href="/" className="flex items-center space-x-2">
          <span className="font-bold text-xl">Novalo</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-6 ml-6">
          <Link 
            href="/mind" 
            className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <Brain className="h-4 w-4 mr-1" />
            Mind
          </Link>
          <Link 
            href="/money" 
            className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <TrendingUp className="h-4 w-4 mr-1" />
            Money
          </Link>
          <Link 
            href="/body" 
            className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <Activity className="h-4 w-4 mr-1" />
            Body
          </Link>
        </nav>

        {/* Spacer */}
        <div className="flex-1" />

        {/* User section */}
        <div className="flex items-center space-x-4">
          <span className="hidden sm:inline text-sm text-muted-foreground">
            {user.email}
          </span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
```

### Step 4: Create Mobile Navigation

Create `components/layout/MobileNav.tsx`:

```tsx
// components/layout/MobileNav.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Brain, TrendingUp, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/mind', label: 'Mind', icon: Brain },
  { href: '/money', label: 'Money', icon: TrendingUp },
  { href: '/body', label: 'Body', icon: Activity },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden border-t bg-background">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const isActive = pathname === item.href || 
            (item.href !== '/' && pathname.startsWith(item.href));
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center w-full h-full',
                'text-xs font-medium transition-colors',
                isActive 
                  ? 'text-primary' 
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <item.icon className={cn(
                'h-5 w-5 mb-1',
                isActive && 'text-primary'
              )} />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
```

### Step 5: Create Dashboard Home Page

Create `app/(dashboard)/page.tsx`:

```tsx
// app/(dashboard)/page.tsx
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Brain, TrendingUp, Activity } from 'lucide-react';
import Link from 'next/link';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Get today's date for display
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="container py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Today</h1>
        <p className="text-muted-foreground">{today}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Mind Card */}
        <Link href="/mind">
          <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-medium">Mind</CardTitle>
              <Brain className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Daily cognitive challenge awaits
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Tap to start learning
              </p>
            </CardContent>
          </Card>
        </Link>

        {/* Money Card */}
        <Link href="/money">
          <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-medium">Money</CardTitle>
              <TrendingUp className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Review your investment briefing
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Tap to see analysis
              </p>
            </CardContent>
          </Card>
        </Link>

        {/* Body Card */}
        <Link href="/body">
          <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-medium">Body</CardTitle>
              <Activity className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Check your fitness status
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Tap to view progress
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
```

### Step 6: Create Placeholder Engine Pages

Create placeholder pages for each engine:

`app/(dashboard)/mind/page.tsx`:
```tsx
// app/(dashboard)/mind/page.tsx
export default function MindPage() {
  return (
    <div className="container py-6">
      <h1 className="text-2xl font-bold mb-4">Mind</h1>
      <p className="text-muted-foreground">Cognitive engine coming soon...</p>
    </div>
  );
}
```

`app/(dashboard)/money/page.tsx`:
```tsx
// app/(dashboard)/money/page.tsx
export default function MoneyPage() {
  return (
    <div className="container py-6">
      <h1 className="text-2xl font-bold mb-4">Money</h1>
      <p className="text-muted-foreground">Investment engine coming soon...</p>
    </div>
  );
}
```

`app/(dashboard)/body/page.tsx`:
```tsx
// app/(dashboard)/body/page.tsx
export default function BodyPage() {
  return (
    <div className="container py-6">
      <h1 className="text-2xl font-bold mb-4">Body</h1>
      <p className="text-muted-foreground">Fitness engine coming soon...</p>
    </div>
  );
}
```

### Step 7: Add Container Style

Ensure the Tailwind container class is configured. Update `tailwind.config.ts`:

```typescript
// tailwind.config.ts
theme: {
  container: {
    center: true,
    padding: '1rem',
    screens: {
      '2xl': '1400px',
    },
  },
  // ... rest of config
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/(dashboard)/layout.tsx` | Protected layout wrapper |
| `app/(dashboard)/page.tsx` | Dashboard home page |
| `app/(dashboard)/mind/page.tsx` | Mind engine placeholder |
| `app/(dashboard)/money/page.tsx` | Money engine placeholder |
| `app/(dashboard)/body/page.tsx` | Body engine placeholder |
| `components/layout/DashboardShell.tsx` | Layout shell component |
| `components/layout/Header.tsx` | Header with navigation |
| `components/layout/MobileNav.tsx` | Mobile bottom navigation |

---

## Verification

### Test Layout Rendering

1. Log in via magic link
2. Navigate to http://localhost:3000/
3. Verify:
   - Header shows with logo and navigation
   - User email displayed
   - Logout button present
   - Three engine cards displayed
   - Mobile nav visible on mobile viewport

### Test Navigation

1. Click each engine card
2. Verify URL changes and placeholder content shows
3. Test mobile nav buttons
4. Test desktop nav links

### Test Responsive Design

1. Open browser dev tools
2. Toggle mobile viewport
3. Verify:
   - Desktop nav hidden on mobile
   - Mobile nav visible on mobile
   - Cards stack vertically on mobile
   - Content is readable at all sizes

---

## Acceptance Criteria

- [ ] Layout redirects unauthenticated users
- [ ] Header displays user email
- [ ] Desktop navigation works
- [ ] Mobile navigation works
- [ ] Dashboard shows three engine cards
- [ ] Engine placeholder pages render
- [ ] Logout button works
- [ ] Responsive design (mobile-first)

---

## Notes

- The dashboard is mobile-first as per spec
- Placeholder pages will be replaced in Order 9
- Mobile nav is fixed at bottom with 16px padding-bottom on main content
- The layout fetches user data from both auth and our users table
- Engine pages are route groups under `(dashboard)`
