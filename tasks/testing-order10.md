# Testing Specification: Order 10

**Order**: 10 (PWA & Notifications)  
**Tasks Covered**: task36, task37, task38  
**Prerequisites**: Order 9 complete

---

## Overview

Order 10 implements minimal PWA functionality: manifest, service worker, and push notification UI.

---

## Test Cases

### TC-10.1: PWA Manifest

**Test**: Manifest is valid and accessible

```bash
curl http://localhost:3000/manifest.json
```

**Expected**:
- Returns valid JSON
- Has `name: "Novalo"`
- Has at least 2 icons (192, 512)
- Has `display: "standalone"`

### TC-10.2: Icons Exist

**Test**: Icon files are accessible

```bash
curl -I http://localhost:3000/icon-192.png
curl -I http://localhost:3000/icon-512.png
```

**Expected**: Both return 200 OK

### TC-10.3: Service Worker Registers

**Test**: SW registers in browser

1. Open DevTools > Application > Service Workers
2. Reload page
3. Check for registered SW

**Expected**: Service worker shows "activated and running"

### TC-10.4: Push Notification Display

**Test**: Push notifications show correctly

1. Subscribe to notifications (click Enable button)
2. Trigger test notification (server-side)
3. Verify notification appears

**Expected**: Notification with title and body displays

### TC-10.5: Notification Click Navigation

**Test**: Clicking notification opens app

1. Send test notification with URL data
2. Click notification
3. Check navigation

**Expected**: App opens to specified URL

### TC-10.6: Notification Toggle

**Test**: Toggle button works

1. Find NotificationToggle component
2. Click to enable
3. Verify subscribed state
4. Click to disable
5. Verify unsubscribed

**Expected**: Button reflects current state

### TC-10.7: Offline Fallback

**Test**: Cached pages load offline

1. Load app normally
2. DevTools > Network > Offline
3. Reload page

**Expected**: Cached version loads

---

## Acceptance Criteria

- [ ] manifest.json valid
- [ ] Icons accessible
- [ ] Service worker registers
- [ ] Push notifications display
- [ ] Notification clicks navigate
- [ ] Toggle button works
- [ ] Basic offline fallback works

---

## Notes

- Keep testing simple
- Focus on "does it work" not edge cases
- Manual testing is fine for PWA features
- Push requires VAPID keys configured
