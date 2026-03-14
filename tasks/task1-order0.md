# Task 1: Next.js 15 Project Initialization

**Order**: 0 (Foundation)  
**Parallel With**: task2-order0, task3-order0  
**Dependencies**: None  
**Estimated Complexity**: Low

---

## Objective

Initialize a new Next.js 15 project with App Router, TypeScript, and the correct project structure as defined in the spec.

---

## Requirements

### Functional Requirements

1. Create Next.js 15 project using `create-next-app`
2. Use App Router (not Pages Router)
3. Enable TypeScript with strict mode
4. Configure project name as `novalo`
5. Set up initial folder structure matching spec

### Non-Functional Requirements

1. TypeScript strict mode enabled
2. ESLint configured
3. Dev server starts without errors
4. Build completes without errors

---

## Implementation Steps

### Step 1: Create Next.js Project

```bash
npx create-next-app@latest novalo --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*"
```

**Note**: We use `--src-dir=false` because the spec shows `app/` at root level, not `src/app/`.

### Step 2: Verify package.json

Ensure these are present:
- `next`: ^15.x
- `react`: ^19.x (Next.js 15 uses React 19)
- `typescript`: ^5.x

### Step 3: Configure TypeScript (tsconfig.json)

```json
{
  "compilerOptions": {
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./*"]
    },
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

### Step 4: Create Initial Folder Structure

Create the following empty directories to match spec structure:

```
novalo/
├── app/
│   ├── (auth)/
│   ├── (dashboard)/
│   └── api/
├── components/
│   ├── ui/
│   ├── feed/
│   ├── cognitive/
│   ├── investment/
│   ├── fitness/
│   └── chat/
├── lib/
├── db/
└── prompts/
    ├── cognitive/
    ├── investment/
    └── fitness/
```

### Step 5: Update Root Layout

Ensure `app/layout.tsx` has proper metadata:

```tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Novalo',
  description: 'Personal Cognitive & Life Operating System',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `package.json` | Dependencies and scripts |
| `tsconfig.json` | TypeScript configuration |
| `next.config.js` | Next.js configuration |
| `app/layout.tsx` | Root layout |
| `app/page.tsx` | Home page (temporary) |

---

## Verification

```bash
# Start dev server
npm run dev

# Verify build works
npm run build

# Verify TypeScript
npx tsc --noEmit
```

---

## Acceptance Criteria

- [ ] `npm run dev` starts server on localhost:3000
- [ ] `npm run build` completes without errors
- [ ] `npx tsc --noEmit` passes with no type errors
- [ ] All directories from spec structure exist
- [ ] Next.js 15 with App Router confirmed in package.json

---

## Notes

- Do NOT install Tailwind or shadcn/ui in this task (handled in task2-order0)
- Do NOT create `.env` files in this task (handled in task3-order0)
- Keep `app/page.tsx` minimal - it will be replaced later
