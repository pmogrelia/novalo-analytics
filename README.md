# CSE 135 HW5 Final Submission

This repository contains a complete analytics dashboard system built for HW5 and deployed as a multi-service web application.

Repository:

- `https://github.com/prashamshah115/novalo-analytics`

## Live deployment

- Primary app: `https://test.pmogrelia.dev`
- Dashboard: `https://dashboard.pmogrelia.dev`
- Collector: `https://collector.pmogrelia.dev`
- Reporting: `https://reporting.pmogrelia.dev`

Health checks:

- `https://dashboard.pmogrelia.dev/health`
- `https://collector.pmogrelia.dev/health`
- `https://reporting.pmogrelia.dev/health`

## System overview

The project is split into three backend services:

- `services/collector/server.mjs`: ingest endpoint for analytics events, validation/sanitization, event persistence, session rollup updates.
- `services/reporting/server.mjs`: analytics queries, report-category responses, saved report CRUD, user management endpoints, server-side PDF generation.
- `services/dashboard/server.mjs`: session auth, role/section authorization, frontend page serving, API proxy to reporting, error-page handling.

Frontend pages and scripts are under `services/dashboard/static`.

## HW5 requirement mapping

### Must 1: authentication + authorization + three roles

Roles:

- `super_admin`
- `analyst`
- `viewer`

Behavior:

- `super_admin`: full access including user management (`/admin`, `/api/analytics/users`).
- `analyst`: overview, category reports, saved reports, export; may be restricted to `allowed_sections`.
- `viewer`: saved report access only.

Enforcement details:

- Role checks are server-side in `services/dashboard/server.mjs` via `requireRole`.
- Section restrictions enforced with `canAccessSection` for category routes and category APIs.
- Out-of-scope authenticated access returns `403` error page.
- Unauthenticated protected API access returns `401`; protected page access redirects to `/login`.

### Must 2: export system

Export is implemented as PDF generation through:

- Dashboard proxy endpoint: `POST /api/analytics/export/pdf`
- Reporting generator endpoint: `POST /api/export/pdf`

The reporting service builds HTML from report payload and generates a downloadable PDF response.

### Must 3: three report categories with chart/table/commentary

Categories implemented:

- `traffic`
- `behavior`
- `performance`

Each category endpoint returns visualization/table data and metrics.
Saved reports support commentary, configuration persistence, and re-open flow for viewing.

## Should coverage

### Visual consistency

- Shared design system and dashboard shell in `services/dashboard/static/dashboard.css`.
- Consistent status components, tables, navigation, and panel structure across auth, report, overview, and admin pages.

### Error/contingency handling

- Custom error pages implemented for `401`, `403`, `404`, `500`, `503`.
- Error simulation route available at `/errors/test?code=...`.
- API errors return JSON with appropriate status codes.
- `<noscript>` fallbacks are present on `login`, `signup`, `overview`, `reports`, and `admin`.

### Performance discipline

- Non-destructive minification pipeline:
  - Source directory: `services/dashboard/static`
  - Minified output: `services/dashboard/static-dist`
  - Script: `scripts/minify-dashboard-static.mjs`
  - Command: `npm run build:minify:dashboard`
- Dashboard serving logic prefers minified artifacts when enabled with `DASHBOARD_USE_MINIFIED_STATIC`.
- Production deploy includes compressed static asset delivery and cache headers.

## Local development

Install dependencies:

```bash
npm install
```

Run services (separate terminals):

```bash
npm run start:collector
npm run start:reporting
npm run start:dashboard
```

Generate minified dashboard assets:

```bash
npm run build:minify:dashboard
```

## Required environment variables

No `.env` file is committed; supply these from your deployment/local environment.

Collector (`services/collector/server.mjs`):

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `COLLECTOR_PORT` (default `4001`)
- `ANALYTICS_INGEST_TOKEN` (optional auth for ingest)
- `ANALYTICS_ALLOWED_ORIGINS`
- `ANALYTICS_MAX_BATCH_SIZE`
- `ANALYTICS_MAX_BODY_BYTES`

Reporting (`services/reporting/server.mjs`):

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `REPORTING_PORT` (default `4002`)
- `REPORTING_API_TOKEN` (or fallback `ANALYTICS_INGEST_TOKEN`)
- `REPORTING_ALLOWED_ORIGINS`

Dashboard (`services/dashboard/server.mjs`):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `DASHBOARD_PORT` (default `4003`)
- `REPORTING_ORIGIN`
- `REPORTING_API_TOKEN` (or fallback `ANALYTICS_INGEST_TOKEN`)
- `DASHBOARD_USE_MINIFIED_STATIC` (default enabled)

## Key submission artifacts

- `GRADER.md`: deterministic grading checklist with credentials and expected outcomes.
- `EXTRA_CREDIT.md`: strictly above-rubric work summary.
- `AUDIT_1_CSE135_STANDARDS_DEEPDIVE.md`
- `BROWSER_AUDIT_HW5_FINAL.md`
- `CODE_AUDIT_HW5_FINAL.md`

## AI usage disclosure and reflection

We used AI tooling during development for:

- interface iteration support during dashboard design migration,
- drafting/refining copy and documentation structure,
- checklist generation for broad QA and audit coverage.

Value observed:

- AI accelerated iteration speed and helped widen audit coverage.
- AI was useful for generating candidate approaches, but all critical behavior (role authorization, route protection, export behavior, and deployment checks) required manual verification and direct code-level validation.

Limitations observed:

- AI suggestions were sometimes overconfident or mismatched to exact rubric wording.
- We had to reject or revise outputs that did not align with strict course interpretation.

## Future roadmap (time permitting / post-submission)

- Add immutable asset fingerprinting with stronger long-term cache strategy.
- Expand automated browser regression coverage for role/scoping and export flows.
- Strengthen saved-report authorization semantics with explicit ownership/sharing policy rules.
- Add deeper observability dashboards for service-to-service latency and failure tracing.
- Improve grader UX further with one-click scripted validation harness for all rubric scenarios.

