# Task 20: Push Notification Utility

**Order**: 5 (LLM Integration)  
**Parallel With**: task18-order5, task19-order5  
**Dependencies**: Order 4 complete (DAL ready)  
**Estimated Complexity**: Low

---

## Objective

Create a simple push notification utility that stores subscriptions in the `users` table (metadata column) and sends web push notifications when daily content is ready.

---

## Requirements

### Functional Requirements

1. Generate VAPID keys (one-time setup)
2. Store push subscription in `users.push_subscription` (JSONB)
3. Send push notifications
4. Graceful fallback if not configured

### Non-Functional Requirements

1. Works with single user
2. Doesn't break if VAPID keys missing
3. Simple implementation

---

## Implementation Steps

### Step 1: Update Users Table Schema

Add to `db/schema.ts` in the users table definition:

```typescript
// Add this column to users table
pushSubscription: jsonb('push_subscription'),
```

**OR** run this migration manually:

```sql
ALTER TABLE users ADD COLUMN push_subscription JSONB;
```

### Step 2: Install web-push

```bash
npm install web-push
npm install -D @types/web-push
```

### Step 3: Create VAPID Key Generator

Create `scripts/generate-vapid-keys.ts`:

```typescript
// scripts/generate-vapid-keys.ts
import webpush from 'web-push';

const vapidKeys = webpush.generateVAPIDKeys();

console.log('Add these to your .env.local:\n');
console.log(`VAPID_PUBLIC_KEY=${vapidKeys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${vapidKeys.privateKey}`);
```

Run with: `npx tsx scripts/generate-vapid-keys.ts`

### Step 4: Create Simple Notification Service

Create `lib/notifications.ts`:

```typescript
// lib/notifications.ts
import webpush from 'web-push';
import { db, schema } from '@/db';
import { eq } from 'drizzle-orm';

// Types
type PushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

type NotificationPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

// Initialize (call once per request if needed)
let initialized = false;
function init() {
  if (initialized) return true;
  
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  
  if (!publicKey || !privateKey) {
    console.log('[Push] VAPID keys not configured, notifications disabled');
    return false;
  }
  
  webpush.setVapidDetails(
    'mailto:admin@novalo.app',
    publicKey,
    privateKey
  );
  initialized = true;
  return true;
}

/**
 * Save subscription to user record
 */
export async function saveSubscription(userId: string, subscription: PushSubscription) {
  await db
    .update(schema.users)
    .set({ pushSubscription: subscription })
    .where(eq(schema.users.id, userId));
}

/**
 * Get subscription from user record
 */
export async function getSubscription(userId: string): Promise<PushSubscription | null> {
  const result = await db
    .select({ pushSubscription: schema.users.pushSubscription })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  
  return (result[0]?.pushSubscription as PushSubscription) ?? null;
}

/**
 * Remove subscription
 */
export async function removeSubscription(userId: string) {
  await db
    .update(schema.users)
    .set({ pushSubscription: null })
    .where(eq(schema.users.id, userId));
}

/**
 * Send push notification to a user
 */
export async function sendPushNotification(
  userId: string,
  payload: NotificationPayload
): Promise<boolean> {
  if (!init()) return false;
  
  const subscription = await getSubscription(userId);
  if (!subscription) {
    console.log(`[Push] No subscription for user ${userId}`);
    return false;
  }
  
  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        data: { url: payload.url || '/' },
        tag: payload.tag,
      })
    );
    return true;
  } catch (error: any) {
    if (error.statusCode === 410) {
      // Subscription expired, remove it
      await removeSubscription(userId);
      console.log(`[Push] Removed expired subscription for ${userId}`);
    } else {
      console.error('[Push] Failed to send:', error.message);
    }
    return false;
  }
}

/**
 * Get public VAPID key for client
 */
export function getPublicVapidKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}

// Convenience functions
export const notify = {
  cognitive: (userId: string, conceptName: string) =>
    sendPushNotification(userId, {
      title: 'Mind: New Challenge',
      body: `Today's concept: ${conceptName}`,
      url: '/mind',
      tag: 'cognitive',
    }),
  
  investment: (userId: string, summary?: string) =>
    sendPushNotification(userId, {
      title: 'Money: Daily Briefing',
      body: summary || 'Your portfolio analysis is ready',
      url: '/money',
      tag: 'investment',
    }),
  
  fitness: (userId: string, summary?: string) =>
    sendPushNotification(userId, {
      title: 'Body: Daily Status',
      body: summary || 'Your fitness analysis is ready',
      url: '/body',
      tag: 'fitness',
    }),
};
```

### Step 5: Create API Routes

Create `app/api/push/subscribe/route.ts`:

```typescript
// app/api/push/subscribe/route.ts
import { createClient } from '@/lib/supabase/server';
import { saveSubscription, getPublicVapidKey } from '@/lib/notifications';
import { NextResponse } from 'next/server';

// GET - return public VAPID key
export async function GET() {
  return NextResponse.json({ key: getPublicVapidKey() });
}

// POST - save subscription
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const subscription = await request.json();
  await saveSubscription(user.id, subscription);
  
  return NextResponse.json({ success: true });
}

// DELETE - remove subscription
export async function DELETE() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const { removeSubscription } = await import('@/lib/notifications');
  await removeSubscription(user.id);
  
  return NextResponse.json({ success: true });
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `scripts/generate-vapid-keys.ts` | VAPID key generator |
| `lib/notifications.ts` | Notification service |
| `app/api/push/subscribe/route.ts` | Subscription API |

---

## Schema Change Required

Add `push_subscription JSONB` column to users table. Either:
1. Add to Drizzle schema and run migration
2. Run SQL directly: `ALTER TABLE users ADD COLUMN push_subscription JSONB;`

---

## Acceptance Criteria

- [ ] VAPID key generation works
- [ ] Subscription saves to users table
- [ ] Notification sends successfully
- [ ] Graceful handling when VAPID not configured
- [ ] Expired subscriptions cleaned up

---

## Notes

- This stores subscription in users table, not separate table
- Single user = single subscription, no need for complex storage
- Service worker (Order 10) handles receiving the notification
- If VAPID keys missing, functions return false/null gracefully
