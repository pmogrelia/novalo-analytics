# Task 4: Supabase Client Utilities

**Order**: 1 (Client Configuration)  
**Parallel With**: task5-order1, task6-order1, task7-order1  
**Dependencies**: Order 0 complete (project exists, env vars defined)  
**Estimated Complexity**: Medium

---

## Objective

Create Supabase client utilities for both server-side and client-side usage, following Next.js 15 App Router best practices.

---

## Requirements

### Functional Requirements

1. Server-side Supabase client (for Server Components, Route Handlers)
2. Client-side Supabase client (for Client Components)
3. Service role client (for Inngest functions, admin operations)
4. Proper cookie handling for auth sessions
5. TypeScript types for database schema

### Non-Functional Requirements

1. No client-side exposure of service role key
2. Proper session handling across requests
3. Compatible with Next.js 15 App Router

---

## Implementation Steps

### Step 1: Install Supabase Dependencies

```bash
npm install @supabase/supabase-js @supabase/ssr
```

### Step 2: Create Server Client

Create `lib/supabase/server.ts`:

```typescript
// lib/supabase/server.ts
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/db/types';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  );
}

// Alias for clarity
export const createServerSupabaseClient = createClient;
```

### Step 3: Create Client-Side Client

Create `lib/supabase/client.ts`:

```typescript
// lib/supabase/client.ts
import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/db/types';

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

// Singleton pattern for client-side
let client: ReturnType<typeof createClient> | null = null;

export function getSupabaseClient() {
  if (!client) {
    client = createClient();
  }
  return client;
}
```

### Step 4: Create Service Role Client

Create `lib/supabase/admin.ts`:

```typescript
// lib/supabase/admin.ts
// WARNING: This client bypasses RLS - use only in server-side code
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/db/types';

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY is required');
}

// Service role client - bypasses RLS
// Use only in:
// - Inngest functions
// - Admin operations
// - Background jobs
export const supabaseAdmin = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
```

### Step 5: Create Middleware for Auth

Create `middleware.ts` at project root:

```typescript
// middleware.ts
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
          });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Refresh session if expired
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     * - api/inngest (Inngest webhook)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$|api/inngest).*)',
  ],
};
```

### Step 6: Create Database Types Placeholder

Create `db/types.ts` (will be generated properly in Order 2):

```typescript
// db/types.ts
// Placeholder types - will be replaced with generated types in Order 2

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// Placeholder Database type
// This will be replaced with auto-generated types from Supabase
export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          created_at?: string;
        };
      };
      // Other tables will be added when schema is created
    };
    Views: {};
    Functions: {};
    Enums: {};
  };
};
```

### Step 7: Create Index Export

Create `lib/supabase/index.ts`:

```typescript
// lib/supabase/index.ts
export { createClient as createServerClient } from './server';
export { createClient as createBrowserClient, getSupabaseClient } from './client';
export { supabaseAdmin } from './admin';
```

### Step 8: Create Auth Helpers

Create `lib/supabase/auth.ts`:

```typescript
// lib/supabase/auth.ts
import { createClient } from './server';
import { redirect } from 'next/navigation';

/**
 * Get current user from session
 * Use in Server Components
 */
export async function getUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return null;
  }
  
  return user;
}

/**
 * Require authenticated user or redirect to login
 * Use in Server Components for protected pages
 */
export async function requireUser() {
  const user = await getUser();
  
  if (!user) {
    redirect('/login');
  }
  
  return user;
}

/**
 * Get session (includes access token)
 * Use when you need the full session object
 */
export async function getSession() {
  const supabase = await createClient();
  const { data: { session }, error } = await supabase.auth.getSession();
  
  if (error || !session) {
    return null;
  }
  
  return session;
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `lib/supabase/server.ts` | Server-side Supabase client |
| `lib/supabase/client.ts` | Client-side Supabase client |
| `lib/supabase/admin.ts` | Service role client (bypasses RLS) |
| `lib/supabase/auth.ts` | Auth helper functions |
| `lib/supabase/index.ts` | Barrel export |
| `middleware.ts` | Session refresh middleware |
| `db/types.ts` | Database type placeholder |

---

## Verification

```typescript
// Test server client in a Server Component
// app/test-supabase/page.tsx
import { createServerClient } from '@/lib/supabase';

export default async function TestSupabase() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  return (
    <div>
      <p>User: {user?.email ?? 'Not logged in'}</p>
    </div>
  );
}
```

```typescript
// Test client-side client
// app/test-supabase/client-test.tsx
'use client';

import { getSupabaseClient } from '@/lib/supabase';
import { useEffect, useState } from 'react';

export function ClientTest() {
  const [user, setUser] = useState<string>('Loading...');
  
  useEffect(() => {
    const supabase = getSupabaseClient();
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user?.email ?? 'Not logged in');
    });
  }, []);
  
  return <p>Client user: {user}</p>;
}
```

---

## Acceptance Criteria

- [ ] Server client created successfully in Server Components
- [ ] Client client works in Client Components
- [ ] Admin client available (service role)
- [ ] Middleware refreshes sessions on each request
- [ ] No TypeScript errors
- [ ] Service role key not exposed client-side
- [ ] Auth helper functions work correctly

---

## Notes

- The Database type is a placeholder - will be properly generated in Order 2
- Service role client should ONLY be used server-side (Inngest, API routes)
- Middleware handles session refresh automatically
- For detailed auth flows (login, callback), see task11-order3
