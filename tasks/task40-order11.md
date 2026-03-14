# Task 40: Production Configuration

**Order**: 11 (Testing & Deployment)  
**Parallel With**: task39-order11  
**Dependencies**: Order 10 complete  
**Estimated Complexity**: Low

---

## Objective

Configure the app for Vercel deployment with proper environment variables and a health endpoint.

---

## Implementation

### Step 1: Create vercel.json

Create `vercel.json`:

```json
{
  "framework": "nextjs",
  "regions": ["iad1"],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" }
      ]
    },
    {
      "source": "/sw.js",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }
      ]
    }
  ]
}
```

### Step 2: Create Production Env Template

Create `.env.production.example`:

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres

# Claude
ANTHROPIC_API_KEY=sk-ant-xxx

# Inngest
INNGEST_SIGNING_KEY=signkey-xxx
INNGEST_EVENT_KEY=xxx

# Market Data (optional)
ALPHA_VANTAGE_API_KEY=xxx

# Push Notifications (optional)
VAPID_PUBLIC_KEY=xxx
VAPID_PRIVATE_KEY=xxx

# App
NEXT_PUBLIC_APP_URL=https://novalo.app
```

### Step 3: Create Health Endpoint

Create `app/api/health/route.ts`:

```typescript
// app/api/health/route.ts
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { sql } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET() {
  const checks = {
    database: false,
    timestamp: new Date().toISOString(),
  };
  
  // Check database
  try {
    await db.execute(sql`SELECT 1`);
    checks.database = true;
  } catch (e) {
    console.error('DB health check failed:', e);
  }
  
  const healthy = checks.database;
  
  return NextResponse.json(
    { status: healthy ? 'healthy' : 'unhealthy', checks },
    { status: healthy ? 200 : 503 }
  );
}
```

### Step 4: Update .gitignore

Ensure `.gitignore` includes:

```
.env
.env.local
.env.production.local
```

### Step 5: Create Deployment Checklist

Create `DEPLOY.md`:

```markdown
# Deployment Checklist

## Before First Deploy

1. Create Supabase production project
2. Run schema migration on production DB
3. Generate VAPID keys (if using push)
4. Set up Inngest production environment

## Environment Variables (set in Vercel)

Required:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- DATABASE_URL
- ANTHROPIC_API_KEY
- INNGEST_SIGNING_KEY
- INNGEST_EVENT_KEY

Optional:
- ALPHA_VANTAGE_API_KEY
- VAPID_PUBLIC_KEY
- VAPID_PRIVATE_KEY

## Deploy

\`\`\`bash
vercel --prod
\`\`\`

## Post-Deploy Checks

1. Visit /api/health - should return "healthy"
2. Test login flow
3. Check Inngest dashboard for connection
4. Check Vercel Analytics for traffic
```

---

## Output Files

| File | Purpose |
|------|---------|
| `vercel.json` | Vercel config |
| `.env.production.example` | Env template |
| `app/api/health/route.ts` | Health check |
| `DEPLOY.md` | Deployment guide |

---

## Acceptance Criteria

- [ ] vercel.json is valid
- [ ] Health endpoint works
- [ ] Security headers applied
- [ ] Env template complete
- [ ] Deployment docs clear

---

## Monitoring

Use **Vercel Analytics** (built-in, free with Pro):
- Real-time traffic
- Performance metrics
- Error tracking

No need for Sentry or external monitoring for a single-user app.
