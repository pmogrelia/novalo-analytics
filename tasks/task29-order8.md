# Task 29: Navigation Component

**Order**: 8 (UI Foundation)  
**Parallel With**: task28-order8, task30-order8, task31-order8  
**Dependencies**: Order 7 complete (API routes)  
**Estimated Complexity**: Low

---

## Objective

Enhance the navigation components with active state indicators, proper transitions, and engine-specific branding.

---

## Requirements

### Functional Requirements

1. Mobile bottom navigation (4 items)
2. Desktop sidebar/header navigation
3. Active state indicators
4. Engine-specific colors/icons
5. Smooth transitions

### Non-Functional Requirements

1. Touch-friendly (48px tap targets)
2. Accessible (ARIA labels)
3. Smooth animations

---

## Implementation

### Step 1: Update Mobile Navigation

Update `components/layout/MobileNav.tsx`:

```tsx
// components/layout/MobileNav.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Brain, TrendingUp, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { 
    href: '/', 
    label: 'Home', 
    icon: Home,
    activeColor: 'text-foreground',
  },
  { 
    href: '/mind', 
    label: 'Mind', 
    icon: Brain,
    activeColor: 'text-purple-600 dark:text-purple-400',
  },
  { 
    href: '/money', 
    label: 'Money', 
    icon: TrendingUp,
    activeColor: 'text-green-600 dark:text-green-400',
  },
  { 
    href: '/body', 
    label: 'Body', 
    icon: Activity,
    activeColor: 'text-orange-600 dark:text-orange-400',
  },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav 
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80"
      role="navigation"
      aria-label="Main navigation"
    >
      <div className="flex items-center justify-around h-16 px-2 safe-area-inset-bottom">
        {navItems.map((item) => {
          const isActive = pathname === item.href || 
            (item.href !== '/' && pathname.startsWith(item.href));
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center',
                'w-full h-full min-h-[48px]',
                'text-xs font-medium transition-colors duration-200',
                isActive 
                  ? item.activeColor 
                  : 'text-muted-foreground hover:text-foreground'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <item.icon className={cn(
                'h-5 w-5 mb-1 transition-transform duration-200',
                isActive && 'scale-110'
              )} />
              <span>{item.label}</span>
              {isActive && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-current" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
```

### Step 2: Create Engine Badge

Create `components/ui/engine-badge.tsx`:

```tsx
// components/ui/engine-badge.tsx
import { cn } from '@/lib/utils';
import { Brain, TrendingUp, Activity, LucideIcon } from 'lucide-react';
import type { Engine } from '@/db/types';

const engineConfig: Record<Engine, { 
  label: string; 
  icon: LucideIcon;
  className: string;
}> = {
  cognitive: {
    label: 'Mind',
    icon: Brain,
    className: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
  },
  investment: {
    label: 'Money',
    icon: TrendingUp,
    className: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  },
  fitness: {
    label: 'Body',
    icon: Activity,
    className: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
  },
};

type EngineBadgeProps = {
  engine: Engine;
  showIcon?: boolean;
  size?: 'sm' | 'md';
};

export function EngineBadge({ engine, showIcon = true, size = 'sm' }: EngineBadgeProps) {
  const config = engineConfig[engine];
  const Icon = config.icon;
  
  return (
    <span className={cn(
      'inline-flex items-center rounded-full font-medium',
      size === 'sm' ? 'px-2 py-0.5 text-xs gap-1' : 'px-3 py-1 text-sm gap-1.5',
      config.className
    )}>
      {showIcon && <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'} />}
      {config.label}
    </span>
  );
}
```

### Step 3: Create Desktop Sidebar (Optional)

Create `components/layout/Sidebar.tsx`:

```tsx
// components/layout/Sidebar.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Brain, TrendingUp, Activity, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const navItems = [
  { href: '/', label: 'Dashboard', icon: Home },
  { href: '/mind', label: 'Mind', icon: Brain },
  { href: '/money', label: 'Money', icon: TrendingUp },
  { href: '/body', label: 'Body', icon: Activity },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex flex-col w-64 border-r bg-muted/30 h-screen sticky top-0">
      {/* Logo */}
      <div className="p-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-bold text-xl">Novalo</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || 
            (item.href !== '/' && pathname.startsWith(item.href));
          
          return (
            <Button
              key={item.href}
              variant={isActive ? 'secondary' : 'ghost'}
              className={cn(
                'w-full justify-start gap-3',
                isActive && 'bg-secondary'
              )}
              asChild
            >
              <Link href={item.href}>
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            </Button>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t">
        <Button variant="ghost" className="w-full justify-start gap-3">
          <Settings className="h-5 w-5" />
          Settings
        </Button>
      </div>
    </aside>
  );
}
```

### Step 4: Create Breadcrumb Component

Create `components/layout/Breadcrumb.tsx`:

```tsx
// components/layout/Breadcrumb.tsx
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

type BreadcrumbItem = {
  label: string;
  href?: string;
};

type BreadcrumbProps = {
  items: BreadcrumbItem[];
  className?: string;
};

export function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <nav 
      className={cn('flex items-center text-sm text-muted-foreground', className)}
      aria-label="Breadcrumb"
    >
      <Link 
        href="/" 
        className="hover:text-foreground transition-colors"
        aria-label="Home"
      >
        <Home className="h-4 w-4" />
      </Link>
      
      {items.map((item, index) => (
        <div key={index} className="flex items-center">
          <ChevronRight className="h-4 w-4 mx-2" />
          {item.href ? (
            <Link 
              href={item.href}
              className="hover:text-foreground transition-colors"
            >
              {item.label}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{item.label}</span>
          )}
        </div>
      ))}
    </nav>
  );
}
```

### Step 5: Add CSS for Safe Area

Add to `app/globals.css`:

```css
/* Safe area support for mobile devices */
.safe-area-inset-bottom {
  padding-bottom: env(safe-area-inset-bottom, 0);
}

/* Ensure body doesn't scroll behind fixed nav */
body {
  padding-bottom: calc(4rem + env(safe-area-inset-bottom, 0));
}

@media (min-width: 768px) {
  body {
    padding-bottom: 0;
  }
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `components/layout/MobileNav.tsx` | Updated mobile nav |
| `components/layout/Sidebar.tsx` | Desktop sidebar |
| `components/layout/Breadcrumb.tsx` | Breadcrumb navigation |
| `components/ui/engine-badge.tsx` | Engine badge component |

---

## Acceptance Criteria

- [ ] Mobile nav has 4 items with icons
- [ ] Active state shows engine color
- [ ] Tap targets are 48px minimum
- [ ] Sidebar hidden on mobile, shown on desktop
- [ ] Engine badge displays correct colors
- [ ] Breadcrumb shows navigation path
- [ ] Safe area insets handled for mobile
