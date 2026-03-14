# Task 2: Tailwind CSS + shadcn/ui Setup

**Order**: 0 (Foundation)  
**Parallel With**: task1-order0, task3-order0  
**Dependencies**: None (assumes Next.js project exists)  
**Estimated Complexity**: Low

---

## Objective

Configure Tailwind CSS and install shadcn/ui component library with a consistent, mobile-first design system.

---

## Requirements

### Functional Requirements

1. Tailwind CSS v3.4+ installed and configured
2. shadcn/ui initialized with default configuration
3. Base UI components installed (button, card, input, textarea, etc.)
4. Dark mode support configured (class-based)
5. Mobile-first responsive design tokens

### Non-Functional Requirements

1. CSS bundle size optimized (Tailwind purge enabled)
2. Consistent design tokens across all components
3. Accessible color contrast ratios

---

## Implementation Steps

### Step 1: Verify Tailwind Installation

If using `create-next-app` with `--tailwind`, Tailwind should be pre-installed. Verify:

```bash
# Check tailwind.config.ts exists
ls tailwind.config.ts
```

If not installed:
```bash
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p --ts
```

### Step 2: Configure Tailwind

Update `tailwind.config.ts`:

```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Will be extended by shadcn/ui
      },
      fontFamily: {
        sans: ['var(--font-geist-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'monospace'],
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
```

### Step 3: Configure Global CSS

Update `app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --card: 0 0% 100%;
    --card-foreground: 222.2 84% 4.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 222.2 84% 4.9%;
    --primary: 222.2 47.4% 11.2%;
    --primary-foreground: 210 40% 98%;
    --secondary: 210 40% 96.1%;
    --secondary-foreground: 222.2 47.4% 11.2%;
    --muted: 210 40% 96.1%;
    --muted-foreground: 215.4 16.3% 46.9%;
    --accent: 210 40% 96.1%;
    --accent-foreground: 222.2 47.4% 11.2%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 210 40% 98%;
    --border: 214.3 31.8% 91.4%;
    --input: 214.3 31.8% 91.4%;
    --ring: 222.2 84% 4.9%;
    --radius: 0.5rem;
  }

  .dark {
    --background: 222.2 84% 4.9%;
    --foreground: 210 40% 98%;
    --card: 222.2 84% 4.9%;
    --card-foreground: 210 40% 98%;
    --popover: 222.2 84% 4.9%;
    --popover-foreground: 210 40% 98%;
    --primary: 210 40% 98%;
    --primary-foreground: 222.2 47.4% 11.2%;
    --secondary: 217.2 32.6% 17.5%;
    --secondary-foreground: 210 40% 98%;
    --muted: 217.2 32.6% 17.5%;
    --muted-foreground: 215 20.2% 65.1%;
    --accent: 217.2 32.6% 17.5%;
    --accent-foreground: 210 40% 98%;
    --destructive: 0 62.8% 30.6%;
    --destructive-foreground: 210 40% 98%;
    --border: 217.2 32.6% 17.5%;
    --input: 217.2 32.6% 17.5%;
    --ring: 212.7 26.8% 83.9%;
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

### Step 4: Initialize shadcn/ui

```bash
npx shadcn@latest init
```

When prompted:
- Style: Default
- Base color: Slate
- CSS variables: Yes
- Tailwind config: tailwind.config.ts
- Components location: @/components
- Utils location: @/lib/utils
- React Server Components: Yes

### Step 5: Install Required Components

```bash
# Core components needed for the app
npx shadcn@latest add button
npx shadcn@latest add card
npx shadcn@latest add input
npx shadcn@latest add textarea
npx shadcn@latest add label
npx shadcn@latest add badge
npx shadcn@latest add separator
npx shadcn@latest add skeleton
npx shadcn@latest add toast
npx shadcn@latest add dialog
npx shadcn@latest add dropdown-menu
npx shadcn@latest add tabs
npx shadcn@latest add scroll-area
```

### Step 6: Create cn Utility

Verify `lib/utils.ts` exists (created by shadcn init):

```typescript
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

### Step 7: Install Animation Plugin

```bash
npm install tailwindcss-animate
```

---

## Output Files

| File | Purpose |
|------|---------|
| `tailwind.config.ts` | Tailwind configuration |
| `app/globals.css` | Global styles + CSS variables |
| `components.json` | shadcn/ui configuration |
| `lib/utils.ts` | Utility functions (cn helper) |
| `components/ui/*.tsx` | shadcn UI components |

---

## Verification

```bash
# Verify Tailwind works
npm run dev
# Check localhost:3000 - styles should apply

# Verify components exist
ls components/ui/
```

Create a test page to verify components work:

```tsx
// app/test/page.tsx (temporary - delete after verification)
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export default function TestPage() {
  return (
    <div className="p-8 space-y-4">
      <h1 className="text-2xl font-bold">Component Test</h1>
      <Button>Test Button</Button>
      <Card>
        <CardHeader>
          <CardTitle>Test Card</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">Card content</p>
        </CardContent>
      </Card>
    </div>
  );
}
```

---

## Acceptance Criteria

- [ ] Tailwind CSS classes apply correctly
- [ ] Dark mode toggles with `dark` class on `<html>`
- [ ] All shadcn/ui components render without errors
- [ ] `cn()` utility function works for class merging
- [ ] CSS variables are applied in both light/dark modes
- [ ] No TypeScript errors in component imports

---

## Notes

- Keep the default shadcn/ui theme for now - can customize later
- The app is mobile-first, so test at mobile viewport widths
- Delete any test pages after verification
