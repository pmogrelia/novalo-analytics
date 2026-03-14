# Task 3: Environment Variable Structure

**Order**: 0 (Foundation)  
**Parallel With**: task1-order0, task2-order0  
**Dependencies**: None  
**Estimated Complexity**: Low

---

## Objective

Create the environment variable structure with `.env.example` and `.env.local` template, documenting all required variables for the application.

---

## Requirements

### Functional Requirements

1. Create `.env.example` with all required variables (no secrets)
2. Create `.env.local` template (gitignored)
3. Create type-safe environment variable validation
4. Document each variable's purpose

### Non-Functional Requirements

1. No secrets committed to git
2. Clear documentation for each variable
3. Validation fails fast on missing required variables

---

## Implementation Steps

### Step 1: Create .env.example

Create `.env.example` at project root:

```bash
# ===========================================
# NOVALO Environment Variables
# ===========================================
# Copy this file to .env.local and fill in values
# NEVER commit .env.local to git

# ===========================================
# Supabase (Required)
# ===========================================
# Get these from: https://supabase.com/dashboard/project/[project-id]/settings/api

NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here

# Service role key - NEVER expose client-side
# Used for server-side operations and Inngest functions
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# ===========================================
# Anthropic / Claude (Required)
# ===========================================
# Get from: https://console.anthropic.com/settings/keys

ANTHROPIC_API_KEY=sk-ant-api03-xxxxx

# ===========================================
# Inngest (Required)
# ===========================================
# Get from: https://app.inngest.com/env/[env]/manage/keys
# For local dev, these can be any values (Inngest dev server)

INNGEST_SIGNING_KEY=signkey-xxxxx
INNGEST_EVENT_KEY=your-event-key-here

# ===========================================
# Alpha Vantage - Market Data (Required for Investment Engine)
# ===========================================
# Get free key from: https://www.alphavantage.co/support/#api-key

ALPHA_VANTAGE_API_KEY=your-alpha-vantage-key

# ===========================================
# Push Notifications - VAPID Keys (Optional initially)
# ===========================================
# Generate with: npx web-push generate-vapid-keys

VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=

# ===========================================
# Application Settings
# ===========================================

# Base URL for the application (used in emails, notifications)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Node environment
NODE_ENV=development
```

### Step 2: Update .gitignore

Ensure `.gitignore` includes:

```gitignore
# Environment files
.env
.env.local
.env.*.local
.env.production

# Keep .env.example
!.env.example
```

### Step 3: Create Environment Validation

Create `lib/env.ts`:

```typescript
// lib/env.ts
// Type-safe environment variable access with validation

const requiredEnvVars = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'ANTHROPIC_API_KEY',
] as const;

const optionalEnvVars = [
  'INNGEST_SIGNING_KEY',
  'INNGEST_EVENT_KEY',
  'ALPHA_VANTAGE_API_KEY',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY',
  'NEXT_PUBLIC_APP_URL',
] as const;

type RequiredEnvVar = (typeof requiredEnvVars)[number];
type OptionalEnvVar = (typeof optionalEnvVars)[number];

function getEnvVar(name: RequiredEnvVar): string;
function getEnvVar(name: OptionalEnvVar): string | undefined;
function getEnvVar(name: string): string | undefined {
  return process.env[name];
}

function validateEnv(): void {
  const missing: string[] = [];
  
  for (const name of requiredEnvVars) {
    if (!process.env[name]) {
      missing.push(name);
    }
  }
  
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables:\n${missing.map(v => `  - ${v}`).join('\n')}\n\nSee .env.example for required variables.`
    );
  }
}

// Export validated environment
export const env = {
  // Supabase
  supabase: {
    url: getEnvVar('NEXT_PUBLIC_SUPABASE_URL'),
    anonKey: getEnvVar('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    serviceRoleKey: getEnvVar('SUPABASE_SERVICE_ROLE_KEY'),
  },
  
  // Anthropic
  anthropic: {
    apiKey: getEnvVar('ANTHROPIC_API_KEY'),
  },
  
  // Inngest
  inngest: {
    signingKey: getEnvVar('INNGEST_SIGNING_KEY'),
    eventKey: getEnvVar('INNGEST_EVENT_KEY'),
  },
  
  // Alpha Vantage
  alphaVantage: {
    apiKey: getEnvVar('ALPHA_VANTAGE_API_KEY'),
  },
  
  // VAPID
  vapid: {
    publicKey: getEnvVar('VAPID_PUBLIC_KEY'),
    privateKey: getEnvVar('VAPID_PRIVATE_KEY'),
  },
  
  // App
  app: {
    url: getEnvVar('NEXT_PUBLIC_APP_URL') || 'http://localhost:3000',
    isDev: process.env.NODE_ENV === 'development',
    isProd: process.env.NODE_ENV === 'production',
  },
  
  // Validation function - call on server startup
  validate: validateEnv,
};

// Type for client-safe env vars only
export type ClientEnv = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  appUrl: string;
};

export function getClientEnv(): ClientEnv {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    appUrl: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  };
}
```

### Step 4: Create Server-Side Validation Entry Point

Create `lib/env.server.ts`:

```typescript
// lib/env.server.ts
// Import this file in server components/routes to validate env on first load

import { env } from './env';

// Validate environment variables on import
// This will throw if required vars are missing
if (typeof window === 'undefined') {
  try {
    env.validate();
  } catch (error) {
    console.error('Environment validation failed:', error);
    // In development, log the error but don't crash
    // In production, this should prevent the app from starting
    if (process.env.NODE_ENV === 'production') {
      throw error;
    }
  }
}

export { env };
```

### Step 5: Create .env.local Template

Create `.env.local` (this file should be gitignored):

```bash
# ===========================================
# NOVALO Local Environment
# ===========================================
# Fill in your actual values below

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Anthropic
ANTHROPIC_API_KEY=

# Inngest (for local dev, use any values)
INNGEST_SIGNING_KEY=local-dev-key
INNGEST_EVENT_KEY=local-dev-key

# Alpha Vantage
ALPHA_VANTAGE_API_KEY=

# App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Output Files

| File | Purpose |
|------|---------|
| `.env.example` | Template with all variables documented |
| `.env.local` | Local development values (gitignored) |
| `lib/env.ts` | Type-safe environment access |
| `lib/env.server.ts` | Server-side validation |
| `.gitignore` | Updated to ignore env files |

---

## Verification

```bash
# Verify .env.example exists and is tracked
git status .env.example

# Verify .env.local is ignored
git status .env.local  # Should show nothing or "untracked"

# Test env validation (should fail without values)
# In a test file or REPL:
import { env } from '@/lib/env';
env.validate();  // Should throw if missing vars
```

---

## Acceptance Criteria

- [ ] `.env.example` contains all required variables with documentation
- [ ] `.env.local` is gitignored
- [ ] `lib/env.ts` provides type-safe access to all env vars
- [ ] Validation throws clear error message for missing required vars
- [ ] No secrets in `.env.example`
- [ ] Client-safe env vars (NEXT_PUBLIC_*) are properly separated

---

## Notes

- VAPID keys are optional initially - only needed for PWA push notifications
- Alpha Vantage free tier has 25 requests/day limit - document this
- For local Inngest development, any values work (dev server doesn't validate)
- Never log or expose `SUPABASE_SERVICE_ROLE_KEY` or `ANTHROPIC_API_KEY` client-side
