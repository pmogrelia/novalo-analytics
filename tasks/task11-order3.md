# Task 11: Authentication Pages

**Order**: 3 (Authentication)  
**Parallel With**: task12-order3, task13-order3  
**Dependencies**: Order 2 complete (users table, RLS policies)  
**Estimated Complexity**: Medium

---

## Objective

Implement authentication pages using Supabase Auth with magic link (passwordless) authentication. This includes login page, callback handler, and logout functionality.

---

## Requirements

### Functional Requirements

1. Login page with email input
2. Magic link email sent on submit
3. Callback page to handle auth redirect
4. User created in `users` table on first login
5. Logout functionality
6. Error handling for auth failures

### Non-Functional Requirements

1. Mobile-friendly login UI
2. Clear feedback on success/error
3. Redirect to dashboard after login
4. Session persisted across refreshes

---

## Implementation Steps

### Step 1: Configure Supabase Auth Settings

In Supabase Dashboard > Authentication > URL Configuration:

```
Site URL: http://localhost:3000
Redirect URLs: 
  - http://localhost:3000/callback
  - https://your-production-domain.com/callback
```

In Authentication > Email Templates, customize the magic link email (optional).

### Step 2: Create Login Page

Create `app/(auth)/login/page.tsx`:

```tsx
// app/(auth)/login/page.tsx
'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const supabase = createClient();
    
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/callback`,
      },
    });

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMessage({ 
        type: 'success', 
        text: 'Check your email for the magic link!' 
      });
      setEmail('');
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Novalo</CardTitle>
          <CardDescription>
            Personal Cognitive & Life Operating System
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {message && (
              <div
                className={`p-3 rounded-lg text-sm ${
                  message.type === 'success'
                    ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                    : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                }`}
              >
                {message.text}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Sending...' : 'Send Magic Link'}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            We'll send you a magic link to sign in.
            <br />
            No password required.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
```

### Step 3: Create Auth Callback Handler

Create `app/(auth)/callback/route.ts`:

```typescript
// app/(auth)/callback/route.ts
import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const error = requestUrl.searchParams.get('error');
  const errorDescription = requestUrl.searchParams.get('error_description');
  const origin = requestUrl.origin;

  // Handle error from Supabase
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

    // Ensure user exists in our users table
    if (data.user) {
      await ensureUserExists(supabase, data.user);
    }

    // Redirect to dashboard on success
    return NextResponse.redirect(`${origin}/`);
  }

  // No code provided - redirect to login
  return NextResponse.redirect(`${origin}/login`);
}

async function ensureUserExists(supabase: any, authUser: any) {
  // Check if user exists in our users table
  const { data: existingUser } = await supabase
    .from('users')
    .select('id')
    .eq('id', authUser.id)
    .single();

  // If not, create the user
  if (!existingUser) {
    const { error } = await supabase.from('users').insert({
      id: authUser.id,
      email: authUser.email,
    });

    if (error) {
      console.error('Error creating user record:', error);
    }
  }
}
```

### Step 4: Create Auth Layout

Create `app/(auth)/layout.tsx`:

```tsx
// app/(auth)/layout.tsx
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      {children}
    </div>
  );
}
```

### Step 5: Create Logout Action

Create `app/actions/auth.ts`:

```typescript
// app/actions/auth.ts
'use server';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/login');
}
```

### Step 6: Create Logout Button Component

Create `components/auth/LogoutButton.tsx`:

```tsx
// components/auth/LogoutButton.tsx
'use client';

import { signOut } from '@/app/actions/auth';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';

export function LogoutButton() {
  return (
    <form action={signOut}>
      <Button variant="ghost" size="sm" type="submit">
        <LogOut className="h-4 w-4 mr-2" />
        Sign Out
      </Button>
    </form>
  );
}
```

### Step 7: Create Auth Hook for Client Components

Create `hooks/useAuth.ts`:

```typescript
// hooks/useAuth.ts
'use client';

import { createClient } from '@/lib/supabase/client';
import { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    // Get initial user
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  return { user, loading };
}
```

### Step 8: Install Lucide Icons

```bash
npm install lucide-react
```

---

## Output Files

| File | Purpose |
|------|---------|
| `app/(auth)/login/page.tsx` | Login page with magic link |
| `app/(auth)/callback/route.ts` | Auth callback handler |
| `app/(auth)/layout.tsx` | Auth pages layout |
| `app/actions/auth.ts` | Server actions for auth |
| `components/auth/LogoutButton.tsx` | Logout button component |
| `hooks/useAuth.ts` | Client-side auth hook |

---

## Verification

### Test Login Flow

1. Start dev server: `npm run dev`
2. Navigate to http://localhost:3000/login
3. Enter your email
4. Click "Send Magic Link"
5. Check email for magic link
6. Click link - should redirect to dashboard

### Test Callback Error Handling

1. Navigate to http://localhost:3000/callback?error=test&error_description=Test+error
2. Should redirect to login with error displayed

### Test Logout

1. After logging in, click the logout button
2. Should redirect to login page
3. Navigating to dashboard should redirect back to login

---

## Acceptance Criteria

- [ ] Login page renders correctly
- [ ] Magic link email is sent on submit
- [ ] Callback handler exchanges code for session
- [ ] User record created in `users` table on first login
- [ ] Logout clears session and redirects
- [ ] Error messages displayed clearly
- [ ] Loading states shown during operations
- [ ] Mobile-friendly layout

---

## Notes

- Supabase Auth handles email sending - no SMTP setup needed
- Magic link expires after 1 hour by default
- The callback route creates user in our `users` table if needed
- For production, update redirect URLs in Supabase dashboard
- Session is automatically refreshed by middleware (task4-order1)
