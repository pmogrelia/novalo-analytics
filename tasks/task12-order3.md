# Task 12: Session Middleware

**Order**: 3 (Authentication)  
**Parallel With**: task11-order3, task13-order3  
**Dependencies**: Order 2 complete, Auth setup started  
**Estimated Complexity**: Medium

---

## Objective

Implement Next.js middleware to handle session refresh and protect routes that require authentication. Unauthenticated users accessing protected routes should be redirected to login.

---

## Requirements

### Functional Requirements

1. Refresh Supabase session on every request
2. Redirect unauthenticated users from protected routes
3. Redirect authenticated users away from auth pages
4. Allow public routes without auth
5. Skip auth check for API routes (handled separately)

### Non-Functional Requirements

1. Minimal latency overhead
2. Proper cookie handling
3. Works with both server and edge runtime

---

## Implementation Steps

### Step 1: Update Middleware (from task4-order1)

The basic middleware was created in task4-order1. Now enhance it with route protection:

Update `middleware.ts`:

```typescript
// middleware.ts
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Routes that don't require authentication
const publicRoutes = ['/login', '/callback'];

// Routes that should redirect to dashboard if already authenticated
const authRoutes = ['/login'];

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
          cookiesToSet.forEach(({ name, value }) => {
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

  // Refresh session - this is important!
  const { data: { user }, error } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  // Check if this is a public route
  const isPublicRoute = publicRoutes.some(route => 
    pathname === route || pathname.startsWith(`${route}/`)
  );

  // Check if this is an auth route (login, etc.)
  const isAuthRoute = authRoutes.some(route => 
    pathname === route || pathname.startsWith(`${route}/`)
  );

  // If user is authenticated and trying to access auth routes, redirect to dashboard
  if (user && isAuthRoute) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // If user is not authenticated and trying to access protected routes
  if (!user && !isPublicRoute) {
    // Store the original URL to redirect back after login
    const redirectUrl = new URL('/login', request.url);
    redirectUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     * - api routes (handled by route handlers)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$|api/).*)',
  ],
};
```

### Step 2: Create Protected Route Helper

Create `lib/auth/protected.ts`:

```typescript
// lib/auth/protected.ts
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

/**
 * Get authenticated user or redirect to login
 * Use in Server Components for protected pages
 */
export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    redirect('/login');
  }

  return user;
}

/**
 * Get user without redirecting (returns null if not authenticated)
 * Use when you want to handle unauthenticated state yourself
 */
export async function getOptionalUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/**
 * Check if current request is authenticated
 * Use in API routes
 */
export async function isAuthenticated(): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return !!user;
}

/**
 * Get user ID or throw
 * Use when you need just the user ID
 */
export async function getUserId(): Promise<string> {
  const user = await getAuthenticatedUser();
  return user.id;
}
```

### Step 3: Create API Route Protection

Create `lib/auth/api.ts`:

```typescript
// lib/auth/api.ts
import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

/**
 * Wrapper for protected API routes
 * Returns 401 if not authenticated
 */
export async function withAuth<T>(
  handler: (userId: string) => Promise<T>
): Promise<NextResponse<T> | NextResponse<{ error: string }>> {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const result = await handler(user.id);
    return NextResponse.json(result);
  } catch (err) {
    console.error('API error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * Get authenticated user from request or return 401
 * For more complex API routes
 */
export async function getApiUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }

  return { user, error: null };
}
```

### Step 4: Update Login Page to Handle Redirect

Update `app/(auth)/login/page.tsx` to handle the `redirectTo` param:

```tsx
// app/(auth)/login/page.tsx - Add to existing file
'use client';

import { useSearchParams } from 'next/navigation';
// ... other imports

export default function LoginPage() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirectTo') || '/';
  
  // ... existing state

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const supabase = createClient();
    
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        // Include redirectTo in the callback URL
        emailRedirectTo: `${window.location.origin}/callback?redirectTo=${encodeURIComponent(redirectTo)}`,
      },
    });

    // ... rest of handler
  };

  // ... rest of component
}
```

### Step 5: Update Callback to Handle Redirect

Update `app/(auth)/callback/route.ts`:

```typescript
// app/(auth)/callback/route.ts - Update redirect logic
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const redirectTo = requestUrl.searchParams.get('redirectTo') || '/';
  const error = requestUrl.searchParams.get('error');
  const errorDescription = requestUrl.searchParams.get('error_description');
  const origin = requestUrl.origin;

  if (error) {
    console.error('Auth error:', error, errorDescription);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(errorDescription || error)}`
    );
  }

  if (code) {
    const supabase = await createClient();
    
    const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    
    if (exchangeError) {
      console.error('Code exchange error:', exchangeError);
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(exchangeError.message)}`
      );
    }

    if (data.user) {
      await ensureUserExists(supabase, data.user);
    }

    // Redirect to original destination or dashboard
    return NextResponse.redirect(`${origin}${redirectTo}`);
  }

  return NextResponse.redirect(`${origin}/login`);
}

// ... ensureUserExists function
```

---

## Output Files

| File | Purpose |
|------|---------|
| `middleware.ts` | Route protection middleware |
| `lib/auth/protected.ts` | Server-side auth helpers |
| `lib/auth/api.ts` | API route protection |

---

## Verification

### Test Unauthenticated Access

```bash
# Clear cookies/session
# Navigate to http://localhost:3000/
# Should redirect to /login
```

### Test Authenticated Redirect from Login

```bash
# After logging in
# Navigate to http://localhost:3000/login
# Should redirect to /
```

### Test RedirectTo Parameter

```bash
# Navigate to http://localhost:3000/mind (protected, not logged in)
# Should redirect to /login?redirectTo=/mind
# After login, should redirect back to /mind
```

### Test API Protection

```typescript
// Create test API route
// app/api/test-auth/route.ts
import { withAuth } from '@/lib/auth/api';

export async function GET() {
  return withAuth(async (userId) => {
    return { userId, message: 'You are authenticated!' };
  });
}

// Test without auth:
// curl http://localhost:3000/api/test-auth
// Expected: {"error":"Unauthorized"} with 401 status

// Test with auth (after logging in via browser):
// Session cookie will be sent automatically
```

---

## Acceptance Criteria

- [ ] Middleware refreshes session on every request
- [ ] Unauthenticated users redirected from protected routes
- [ ] Authenticated users redirected from login page
- [ ] RedirectTo parameter preserves original destination
- [ ] API routes can check authentication
- [ ] Public routes accessible without auth
- [ ] No redirect loops

---

## Notes

- The matcher config excludes `api/` routes - they handle auth themselves
- Session refresh is critical for keeping users logged in
- The `redirectTo` flow improves UX for deep links
- Use `getAuthenticatedUser()` in Server Components
- Use `withAuth()` wrapper in API routes
- Inngest webhook (`/api/inngest`) is excluded from matcher
