# Task 37: Simple Service Worker

**Order**: 10 (PWA & Notifications)  
**Parallel With**: task36-order10, task38-order10  
**Dependencies**: Order 9 complete  
**Estimated Complexity**: Low

---

## Objective

Create a minimal service worker that handles push notifications and basic caching.

---

## Implementation

### Step 1: Create Service Worker

Create `public/sw.js`:

```javascript
// public/sw.js
// Simple service worker for Novalo

const CACHE_NAME = 'novalo-v1';

// Install - cache shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll([
        '/',
        '/manifest.json',
        '/icon-192.png',
        '/icon-512.png',
      ]);
    })
  );
  self.skipWaiting();
});

// Activate - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => {
      return Promise.all(
        names
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// Fetch - network first, cache fallback
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') return;
  
  // Skip API requests
  if (event.request.url.includes('/api/')) return;
  
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Cache successful responses
        if (response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, clone);
          });
        }
        return response;
      })
      .catch(() => {
        // Fallback to cache
        return caches.match(event.request);
      })
  );
});

// Push notification received
self.addEventListener('push', (event) => {
  if (!event.data) return;
  
  const data = event.data.json();
  
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: data.tag || 'novalo',
      data: data.data || {},
    })
  );
});

// Notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  const url = event.notification.data?.url || '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((windowClients) => {
      // Focus existing window or open new
      for (const client of windowClients) {
        if (client.url.includes(url) && 'focus' in client) {
          return client.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});
```

### Step 2: Register Service Worker

Create `lib/register-sw.ts`:

```typescript
// lib/register-sw.ts
export function registerServiceWorker() {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => console.log('SW registered:', reg.scope))
      .catch((err) => console.error('SW registration failed:', err));
  });
}
```

### Step 3: Call in Layout

In your root layout or a client component:

```typescript
'use client';
import { useEffect } from 'react';
import { registerServiceWorker } from '@/lib/register-sw';

export function PWAInit() {
  useEffect(() => {
    registerServiceWorker();
  }, []);
  return null;
}
```

---

## Output Files

| File | Purpose |
|------|---------|
| `public/sw.js` | Service worker |
| `lib/register-sw.ts` | Registration helper |

---

## Acceptance Criteria

- [ ] Service worker registers
- [ ] Push notifications display
- [ ] Notification clicks navigate
- [ ] Basic caching works
- [ ] No console errors

---

## Notes

- Network-first strategy for fresh data
- Cache fallback for offline
- Simple ~60 line service worker
- Add complexity only when needed
