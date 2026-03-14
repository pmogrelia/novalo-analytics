# Task 38: Push Notification Permission UI

**Order**: 10 (PWA & Notifications)  
**Parallel With**: task36-order10, task37-order10  
**Dependencies**: Order 9 complete, task20-order5 (notification service)  
**Estimated Complexity**: Low

---

## Objective

Create a simple UI for requesting push notification permission and managing subscription.

---

## Implementation

### Step 1: Create Push Hook

Create `hooks/usePush.ts`:

```typescript
// hooks/usePush.ts
'use client';

import { useState, useEffect, useCallback } from 'react';

export function usePush() {
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) return;
    
    setPermission(Notification.permission);
    
    // Check if already subscribed
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((reg) => {
        reg.pushManager.getSubscription().then((sub) => {
          setSubscribed(!!sub);
        });
      });
    }
  }, []);

  const subscribe = useCallback(async () => {
    if (!('serviceWorker' in navigator)) return false;
    
    setLoading(true);
    
    try {
      // Request permission
      const perm = await Notification.requestPermission();
      setPermission(perm);
      
      if (perm !== 'granted') {
        setLoading(false);
        return false;
      }
      
      // Get VAPID key
      const res = await fetch('/api/push/subscribe');
      const { key } = await res.json();
      if (!key) {
        console.log('VAPID not configured');
        setLoading(false);
        return false;
      }
      
      // Subscribe
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });
      
      // Send to server
      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });
      
      setSubscribed(true);
      setLoading(false);
      return true;
    } catch (err) {
      console.error('Subscribe failed:', err);
      setLoading(false);
      return false;
    }
  }, []);

  const unsubscribe = useCallback(async () => {
    if (!('serviceWorker' in navigator)) return;
    
    setLoading(true);
    
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
      
      await fetch('/api/push/subscribe', { method: 'DELETE' });
      
      setSubscribed(false);
    } catch (err) {
      console.error('Unsubscribe failed:', err);
    }
    
    setLoading(false);
  }, []);

  return { permission, subscribed, loading, subscribe, unsubscribe };
}

// Helper to convert VAPID key
function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - base64.length % 4) % 4);
  const base64Url = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64Url);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
```

### Step 2: Create Simple Enable Button

Create `components/NotificationToggle.tsx`:

```typescript
// components/NotificationToggle.tsx
'use client';

import { usePush } from '@/hooks/usePush';
import { Button } from '@/components/ui/button';
import { Bell, BellOff } from 'lucide-react';

export function NotificationToggle() {
  const { permission, subscribed, loading, subscribe, unsubscribe } = usePush();

  // Not supported
  if (typeof window !== 'undefined' && !('Notification' in window)) {
    return null;
  }

  // Denied
  if (permission === 'denied') {
    return (
      <Button variant="ghost" size="sm" disabled>
        <BellOff className="h-4 w-4 mr-2" />
        Blocked
      </Button>
    );
  }

  // Toggle
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={subscribed ? unsubscribe : subscribe}
      disabled={loading}
    >
      {subscribed ? (
        <>
          <Bell className="h-4 w-4 mr-2" />
          Notifications On
        </>
      ) : (
        <>
          <BellOff className="h-4 w-4 mr-2" />
          Enable Notifications
        </>
      )}
    </Button>
  );
}
```

### Step 3: Add to Header or Settings

Add `<NotificationToggle />` to your header or settings page.

---

## Output Files

| File | Purpose |
|------|---------|
| `hooks/usePush.ts` | Push subscription hook |
| `components/NotificationToggle.tsx` | Toggle button |

---

## Acceptance Criteria

- [ ] Button shows current state
- [ ] Click requests permission
- [ ] Subscription saves to server
- [ ] Unsubscribe works
- [ ] Handles denied permission

---

## Notes

- Keep it simple - one button
- Works with task20's API routes
- No elaborate settings page needed for single user
- Add settings page later if needed
