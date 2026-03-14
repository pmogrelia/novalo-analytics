# Testing Specification: Order 3

**Order**: 3 (Authentication)  
**Tasks Covered**: task11-order3, task12-order3, task13-order3  
**Prerequisites**: Order 0, 1, 2 complete

---

## Overview

Order 3 implements the complete authentication flow: login page, session middleware, and protected dashboard layout. Testing verifies users can authenticate and access protected content.

---

## Functional Requirements

### FR-001: Login Flow

| ID | Requirement |
|----|-------------|
| FR-001.1 | Login page renders with email input |
| FR-001.2 | Magic link email sent on form submit |
| FR-001.3 | Success message displayed after sending |
| FR-001.4 | Error message displayed on failure |
| FR-001.5 | Loading state shown during submission |

### FR-002: Auth Callback

| ID | Requirement |
|----|-------------|
| FR-002.1 | Callback exchanges code for session |
| FR-002.2 | User created in users table if new |
| FR-002.3 | Redirects to dashboard on success |
| FR-002.4 | Redirects to login with error on failure |
| FR-002.5 | Handles redirectTo parameter |

### FR-003: Session Middleware

| ID | Requirement |
|----|-------------|
| FR-003.1 | Session refreshed on every request |
| FR-003.2 | Unauthenticated users redirected from protected routes |
| FR-003.3 | Authenticated users redirected from login |
| FR-003.4 | Public routes accessible without auth |
| FR-003.5 | API routes excluded from middleware |

### FR-004: Protected Layout

| ID | Requirement |
|----|-------------|
| FR-004.1 | Layout verifies authentication |
| FR-004.2 | Header displays user email |
| FR-004.3 | Desktop navigation works |
| FR-004.4 | Mobile navigation works |
| FR-004.5 | Logout clears session |

---

## Non-Functional Requirements

### NFR-001: User Experience

| ID | Requirement |
|----|-------------|
| NFR-001.1 | No flash of unauthenticated content |
| NFR-001.2 | Clear feedback during auth operations |
| NFR-001.3 | Smooth redirects (no loops) |

### NFR-002: Security

| ID | Requirement |
|----|-------------|
| NFR-002.1 | Protected routes inaccessible without auth |
| NFR-002.2 | Session tokens properly secured |
| NFR-002.3 | CSRF protection via Supabase |

### NFR-003: Responsive Design

| ID | Requirement |
|----|-------------|
| NFR-003.1 | Login page works on mobile |
| NFR-003.2 | Dashboard works on mobile |
| NFR-003.3 | Navigation adapts to screen size |

---

## Test Cases

### TC-001: Login Page Rendering

```bash
# Navigate to login page
open http://localhost:3000/login

# Verify:
# - Email input field visible
# - "Send Magic Link" button visible
# - Novalo branding displayed
# - No error messages initially
```

### TC-002: Magic Link Submission

```typescript
// Manual test:
// 1. Go to http://localhost:3000/login
// 2. Enter valid email
// 3. Click "Send Magic Link"
// 4. Verify:
//    - Button shows "Sending..."
//    - Success message appears
//    - Check email for magic link
```

### TC-003: Magic Link Authentication

```typescript
// Manual test:
// 1. Click magic link in email
// 2. Verify:
//    - Redirected to callback route
//    - Session established
//    - Redirected to dashboard
//    - User email shown in header
```

### TC-004: Unauthenticated Redirect

```bash
# Clear cookies/logout
# Navigate to protected route
open http://localhost:3000/

# Verify:
# - Redirected to /login
# - URL contains redirectTo parameter
```

### TC-005: Authenticated Login Redirect

```bash
# While logged in
open http://localhost:3000/login

# Verify:
# - Immediately redirected to /
# - Not stuck on login page
```

### TC-006: Logout Flow

```typescript
// Manual test:
// 1. Log in successfully
// 2. Click "Sign Out" button
// 3. Verify:
//    - Redirected to /login
//    - Session cleared (can't access protected routes)
//    - Navigating to / redirects to /login
```

### TC-007: RedirectTo Preservation

```bash
# Clear cookies/logout
# Navigate to specific protected page
open http://localhost:3000/mind

# Should redirect to: /login?redirectTo=/mind

# After logging in via magic link:
# Should redirect back to /mind (not just /)
```

### TC-008: User Table Creation

```sql
-- Before first login, check users table
SELECT * FROM users WHERE email = 'your-test-email@example.com';
-- Should be empty

-- After magic link login:
SELECT * FROM users WHERE email = 'your-test-email@example.com';
-- Should have one row with matching id from auth.users
```

### TC-009: Session Persistence

```typescript
// Manual test:
// 1. Log in
// 2. Close browser tab
// 3. Open new tab to http://localhost:3000/
// 4. Verify still logged in (no redirect to login)
```

### TC-010: Mobile Navigation

```typescript
// Manual test with browser dev tools:
// 1. Open http://localhost:3000/ (logged in)
// 2. Set viewport to mobile (375px)
// 3. Verify:
//    - Desktop nav hidden
//    - Mobile bottom nav visible
//    - All 4 nav items present (Home, Mind, Money, Body)
//    - Active state highlights current page
```

### TC-011: Desktop Navigation

```typescript
// Manual test:
// 1. Open http://localhost:3000/ (logged in)
// 2. Set viewport to desktop (1024px+)
// 3. Verify:
//    - Header nav visible with Mind, Money, Body links
//    - Mobile nav hidden
//    - User email displayed
//    - Logout button visible
```

### TC-012: Engine Placeholder Pages

```bash
# Navigate to each engine page
open http://localhost:3000/mind
open http://localhost:3000/money
open http://localhost:3000/body

# Verify each shows:
# - Correct heading
# - Placeholder message
# - No errors
```

### TC-013: Error Handling

```bash
# Test error parameter on login
open "http://localhost:3000/login?error=Test%20error%20message"

# Verify:
# - Error message displayed
# - Login form still functional
```

### TC-014: API Route Auth Check

```typescript
// Create and test API route
// app/api/test-auth/route.ts
import { getApiUser } from '@/lib/auth/api';
import { NextResponse } from 'next/server';

export async function GET() {
  const { user, error } = await getApiUser();
  if (error) return error;
  return NextResponse.json({ userId: user.id });
}

// Test unauthenticated:
// curl http://localhost:3000/api/test-auth
// Expected: {"error":"Unauthorized"} with 401

// Test authenticated (with session cookie):
// Expected: {"userId":"<user-id>"}
```

---

## Acceptance Criteria Checklist

### Task 11: Auth Pages
- [ ] Login page renders with email input
- [ ] Magic link email sent successfully
- [ ] Success message shows after sending
- [ ] Error handling works
- [ ] Loading states displayed
- [ ] Callback exchanges code correctly
- [ ] User created in users table

### Task 12: Session Middleware
- [ ] Session refreshed on requests
- [ ] Protected routes redirect to login
- [ ] Login redirects authenticated users
- [ ] RedirectTo parameter preserved
- [ ] API routes not blocked by middleware
- [ ] No redirect loops

### Task 13: Protected Layout
- [ ] Layout verifies authentication
- [ ] Header displays correctly
- [ ] Desktop nav works
- [ ] Mobile nav works
- [ ] Engine cards link correctly
- [ ] Placeholder pages render
- [ ] Logout works

---

## Order Completion Criteria

**Order 3 is COMPLETE when:**

1. All acceptance criteria above are checked
2. Can complete full login flow with magic link
3. Protected routes properly secured
4. Logout clears session completely
5. Mobile and desktop layouts work
6. No redirect loops in any scenario

---

## Manual Testing Checklist

Run through this complete flow:

1. [ ] Start fresh (clear cookies)
2. [ ] Navigate to http://localhost:3000/
3. [ ] Verify redirect to /login
4. [ ] Enter email and submit
5. [ ] Verify "Check your email" message
6. [ ] Click magic link in email
7. [ ] Verify redirect to dashboard
8. [ ] Verify user email in header
9. [ ] Click each engine card
10. [ ] Verify placeholder pages load
11. [ ] Test mobile nav (resize to mobile)
12. [ ] Click logout
13. [ ] Verify redirect to /login
14. [ ] Verify can't access protected routes
15. [ ] Log back in
16. [ ] Navigate to /login while logged in
17. [ ] Verify redirect to dashboard

---

## Cleanup After Testing

```bash
# Remove test API route if created
rm app/api/test-auth/route.ts

# Clear test users from database (optional)
# In Supabase SQL Editor:
DELETE FROM users WHERE email LIKE '%test%';
```

---

## Dependencies for Next Order

Order 4 (Data Access Layer) depends on:

1. ✓ Authentication working (task11-order3)
2. ✓ User context available (task13-order3)
3. ✓ Protected routes enforced (task12-order3)
4. ✓ User ID retrievable (task12-order3)
