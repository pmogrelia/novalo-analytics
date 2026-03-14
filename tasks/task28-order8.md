# Task 28: Layout Shell Component

**Order**: 8 (UI Foundation)  
**Parallel With**: task29-order8, task30-order8, task31-order8  
**Dependencies**: Order 7 complete (API routes)  
**Estimated Complexity**: Low

---

## Objective

Create the main layout shell component that wraps all dashboard pages, providing consistent structure, responsive design, and common UI elements.

---

## Requirements

### Functional Requirements

1. Responsive container for all pages
2. Sticky header with branding
3. Main content area with proper padding
4. Bottom padding for mobile nav
5. Loading state support

### Non-Functional Requirements

1. Mobile-first design
2. Smooth transitions
3. Accessible markup

---

## Implementation

### Step 1: Create Page Container

Create `components/layout/PageContainer.tsx`:

```tsx
// components/layout/PageContainer.tsx
import { cn } from '@/lib/utils';

type PageContainerProps = {
  children: React.ReactNode;
  className?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
};

export function PageContainer({ 
  children, 
  className,
  maxWidth = 'lg',
}: PageContainerProps) {
  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-4xl',
    xl: 'max-w-6xl',
    full: 'max-w-full',
  };

  return (
    <div className={cn(
      'w-full mx-auto px-4 py-6',
      maxWidthClasses[maxWidth],
      className
    )}>
      {children}
    </div>
  );
}
```

### Step 2: Create Page Header

Create `components/layout/PageHeader.tsx`:

```tsx
// components/layout/PageHeader.tsx
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

type PageHeaderProps = {
  title: string;
  description?: string;
  backHref?: string;
  actions?: React.ReactNode;
  className?: string;
};

export function PageHeader({
  title,
  description,
  backHref,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('mb-6', className)}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {backHref && (
            <Button variant="ghost" size="icon" asChild className="-ml-2">
              <Link href={backHref}>
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">Back</span>
              </Link>
            </Button>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {description && (
              <p className="text-sm text-muted-foreground mt-1">{description}</p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex items-center gap-2">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
```

### Step 3: Create Loading State

Create `components/layout/LoadingPage.tsx`:

```tsx
// components/layout/LoadingPage.tsx
import { Loader2 } from 'lucide-react';

type LoadingPageProps = {
  message?: string;
};

export function LoadingPage({ message = 'Loading...' }: LoadingPageProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
```

### Step 4: Create Empty State

Create `components/layout/EmptyState.tsx`:

```tsx
// components/layout/EmptyState.tsx
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LucideIcon } from 'lucide-react';

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn(
      'flex flex-col items-center justify-center text-center py-12 px-4',
      className
    )}>
      <div className="rounded-full bg-muted p-4 mb-4">
        <Icon className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm mb-4">
        {description}
      </p>
      {action && (
        <Button onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
```

### Step 5: Create Section Component

Create `components/layout/Section.tsx`:

```tsx
// components/layout/Section.tsx
import { cn } from '@/lib/utils';

type SectionProps = {
  children: React.ReactNode;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
};

export function Section({
  children,
  title,
  description,
  actions,
  className,
}: SectionProps) {
  return (
    <section className={cn('mb-8', className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between mb-4">
          <div>
            {title && (
              <h2 className="text-lg font-semibold">{title}</h2>
            )}
            {description && (
              <p className="text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
```

### Step 6: Create Layout Index Export

Create `components/layout/index.ts`:

```typescript
// components/layout/index.ts
export { DashboardShell } from './DashboardShell';
export { Header } from './Header';
export { MobileNav } from './MobileNav';
export { PageContainer } from './PageContainer';
export { PageHeader } from './PageHeader';
export { LoadingPage } from './LoadingPage';
export { EmptyState } from './EmptyState';
export { Section } from './Section';
```

---

## Output Files

| File | Purpose |
|------|---------|
| `components/layout/PageContainer.tsx` | Page content container |
| `components/layout/PageHeader.tsx` | Page header with title |
| `components/layout/LoadingPage.tsx` | Loading state |
| `components/layout/EmptyState.tsx` | Empty state pattern |
| `components/layout/Section.tsx` | Content section |
| `components/layout/index.ts` | Barrel export |

---

## Usage Example

```tsx
import { 
  PageContainer, 
  PageHeader, 
  Section, 
  EmptyState,
  LoadingPage,
} from '@/components/layout';
import { BookOpen } from 'lucide-react';

export default function ExamplePage() {
  if (loading) {
    return <LoadingPage message="Loading books..." />;
  }

  return (
    <PageContainer>
      <PageHeader 
        title="My Books" 
        description="Manage your reading list"
        backHref="/"
        actions={<Button>Add Book</Button>}
      />
      
      <Section title="Active Books">
        {books.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No books yet"
            description="Upload a book to start learning"
            action={{ label: 'Upload Book', onClick: handleUpload }}
          />
        ) : (
          <BookList books={books} />
        )}
      </Section>
    </PageContainer>
  );
}
```

---

## Acceptance Criteria

- [ ] PageContainer provides responsive max-width
- [ ] PageHeader displays title and optional back button
- [ ] LoadingPage shows spinner with message
- [ ] EmptyState has icon, text, and optional action
- [ ] Section groups content with header
- [ ] All components export from index
- [ ] Mobile-first responsive design
