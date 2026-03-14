# Testing Specification: Order 11

**Order**: 11 (Testing & Deployment)  
**Tasks Covered**: task39, task40  
**Prerequisites**: Order 10 complete

---

## Overview

Order 11 adds E2E tests and production configuration. No task41 - use Vercel Analytics for monitoring.

---

## Test Cases

### TC-11.1: E2E Tests Run

**Test**: Playwright tests execute

```bash
npm run test:e2e
```

**Expected**:
- Tests run without setup errors
- At least login page test passes
- Health endpoint test passes
- Manifest test passes

### TC-11.2: Health Endpoint

**Test**: Health check returns status

```bash
curl http://localhost:3000/api/health
```

**Expected**:
```json
{
  "status": "healthy",
  "checks": {
    "database": true
  }
}
```

### TC-11.3: Production Build

**Test**: Build succeeds

```bash
npm run build
```

**Expected**:
- No build errors
- No TypeScript errors
- Output shows pages generated

### TC-11.4: vercel.json Valid

**Test**: Vercel config is valid JSON

```bash
cat vercel.json | jq .
```

**Expected**: Parses without error

### TC-11.5: Security Headers

**Test**: Headers applied (in production)

```bash
curl -I https://your-app.vercel.app/
```

**Expected**:
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY

### TC-11.6: Service Worker Cache Header

**Test**: SW has correct cache header

```bash
curl -I http://localhost:3000/sw.js
```

**Expected**: Cache-Control includes "must-revalidate"

---

## Deployment Verification

After deploying to Vercel:

1. **Health check**: `curl https://your-app.vercel.app/api/health`
2. **Login flow**: Test magic link works
3. **All engines**: Navigate to /mind, /money, /body
4. **PWA install**: Try installing on mobile
5. **Vercel dashboard**: Check Analytics tab

---

## Acceptance Criteria

- [ ] E2E tests run
- [ ] Health endpoint works
- [ ] Build succeeds
- [ ] vercel.json valid
- [ ] Security headers present
- [ ] Deployment docs complete

---

## Notes

- Use Vercel Analytics (free with Pro) for monitoring
- No need for Sentry for single-user app
- Focus on "does it deploy and work"
- Add more tests as needed post-launch
