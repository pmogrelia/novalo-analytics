# Testing Specification: Order 0

**Order**: 0 (Foundation)  
**Tasks Covered**: task1-order0, task2-order0, task3-order0  
**Prerequisites**: None

---

## Overview

Order 0 establishes the project foundation. All tasks in this order can run in parallel as they have no interdependencies. Testing verifies the development environment is correctly configured.

---

## Functional Requirements

### FR-001: Next.js Project Runs

| ID | Requirement |
|----|-------------|
| FR-001.1 | `npm run dev` starts development server on port 3000 |
| FR-001.2 | `npm run build` completes without errors |
| FR-001.3 | `npm run start` serves production build |
| FR-001.4 | TypeScript compilation passes (`npx tsc --noEmit`) |

### FR-002: Styling Works

| ID | Requirement |
|----|-------------|
| FR-002.1 | Tailwind utility classes render correctly |
| FR-002.2 | CSS variables for theming are applied |
| FR-002.3 | Dark mode class toggles styles |
| FR-002.4 | shadcn/ui components render without errors |

### FR-003: Environment Configuration

| ID | Requirement |
|----|-------------|
| FR-003.1 | `.env.example` exists with all documented variables |
| FR-003.2 | `.env.local` is gitignored |
| FR-003.3 | Environment validation detects missing required vars |
| FR-003.4 | Type-safe env access works |

---

## Non-Functional Requirements

### NFR-001: Performance

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-001.1 | Dev server cold start | < 10 seconds |
| NFR-001.2 | Build time | < 60 seconds |
| NFR-001.3 | Page load (dev) | < 3 seconds |

### NFR-002: Code Quality

| ID | Requirement |
|----|-------------|
| NFR-002.1 | No TypeScript errors in strict mode |
| NFR-002.2 | ESLint passes with no errors |
| NFR-002.3 | No console errors in browser |

### NFR-003: Security

| ID | Requirement |
|----|-------------|
| NFR-003.1 | No secrets in `.env.example` |
| NFR-003.2 | `.env.local` not tracked in git |
| NFR-003.3 | Server-only env vars not exposed to client |

---

## Test Cases

### TC-001: Development Server

```bash
# Test: Start development server
npm run dev

# Expected: Server starts, accessible at http://localhost:3000
# Verify: Browser shows page without errors
```

### TC-002: Production Build

```bash
# Test: Build for production
npm run build

# Expected: Build completes with exit code 0
# Expected output should include:
#   - Route (app) summary
#   - No "Error" messages
```

### TC-003: TypeScript Validation

```bash
# Test: Type checking
npx tsc --noEmit

# Expected: Exit code 0, no output (no errors)
```

### TC-004: Tailwind Classes

```tsx
// Create temporary test page: app/test-styles/page.tsx
export default function TestStyles() {
  return (
    <div className="p-4 bg-background text-foreground">
      <h1 className="text-2xl font-bold text-primary">Heading</h1>
      <p className="text-muted-foreground">Muted text</p>
      <div className="mt-4 p-4 bg-card border rounded-lg">
        Card with border
      </div>
    </div>
  );
}

// Test: Visit http://localhost:3000/test-styles
// Expected: Styles visibly applied, colors from CSS variables
```

### TC-005: shadcn/ui Components

```tsx
// Create temporary test page: app/test-components/page.tsx
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function TestComponents() {
  return (
    <div className="p-8 space-y-4 max-w-md mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>Test Card</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input placeholder="Test input" />
          <Button>Test Button</Button>
          <Button variant="outline">Outline Button</Button>
          <Button variant="destructive">Destructive</Button>
        </CardContent>
      </Card>
    </div>
  );
}

// Test: Visit http://localhost:3000/test-components
// Expected: All components render with correct styling
```

### TC-006: Dark Mode

```tsx
// Add to test page or run in browser console:
document.documentElement.classList.add('dark');

// Expected: Background becomes dark, text becomes light
// CSS variables should update:
//   --background: dark value
//   --foreground: light value
```

### TC-007: Environment Validation

```typescript
// Test file: scripts/test-env.ts
import { env } from '../lib/env';

try {
  env.validate();
  console.log('✓ Environment validation passed');
  console.log('App URL:', env.app.url);
  console.log('Is Dev:', env.app.isDev);
} catch (error) {
  console.error('✗ Environment validation failed:', error);
  process.exit(1);
}

// Run: npx tsx scripts/test-env.ts
// Expected without .env.local: Throws error listing missing vars
// Expected with valid .env.local: Passes, logs values
```

### TC-008: Git Ignore

```bash
# Test: Verify .env.local is ignored
echo "TEST=value" >> .env.local
git status

# Expected: .env.local should NOT appear in git status
# Cleanup: Remove test line from .env.local
```

### TC-009: Folder Structure

```bash
# Test: Verify required directories exist
ls -la app/
ls -la components/
ls -la lib/
ls -la db/
ls -la prompts/

# Expected: All directories exist as per spec
```

---

## Acceptance Criteria Checklist

### Task 1: Next.js Setup
- [ ] `npm run dev` starts without errors
- [ ] `npm run build` completes successfully
- [ ] TypeScript strict mode enabled
- [ ] ESLint configured and passing
- [ ] Folder structure matches spec

### Task 2: Tailwind + shadcn/ui
- [ ] Tailwind classes apply correctly
- [ ] CSS variables work in light mode
- [ ] CSS variables work in dark mode
- [ ] `cn()` utility function available
- [ ] All installed shadcn components render
- [ ] No TypeScript errors in imports

### Task 3: Environment
- [ ] `.env.example` comprehensive and documented
- [ ] `.env.local` gitignored
- [ ] Type-safe `env` object works
- [ ] Validation catches missing required vars
- [ ] No secrets in committed files

---

## Order Completion Criteria

**Order 0 is COMPLETE when:**

1. All acceptance criteria above are checked
2. `npm run build` exits with code 0
3. `npx tsc --noEmit` exits with code 0
4. Browser console shows no errors at localhost:3000
5. Test pages render components correctly

---

## Cleanup After Testing

Remove temporary test files:

```bash
rm -rf app/test-styles
rm -rf app/test-components
rm scripts/test-env.ts
```

---

## Dependencies for Next Order

Order 1 (Client Configuration) depends on:

1. ✓ Next.js project initialized (task1-order0)
2. ✓ `lib/` directory exists (task1-order0)
3. ✓ `.env.local` structure ready (task3-order0)
4. ✓ TypeScript configured (task1-order0)
