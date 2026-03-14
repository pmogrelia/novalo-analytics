# Audit 1: CSE135 Standards Deep Dive (Ambiguity Removal)

Date: 2026-03-14  
Purpose: Convert ambiguous rubric language into testable acceptance criteria before runtime/code auditing.  
Method: Browser-led course crawl using top navigation and linked course pages, plus text extraction for exact phrasing.

---

## Browser Crawl Scope (Top Nav + Related Core Pages)

Visited directly in browser:

- `https://cse135.site/` (full top nav map)
- `https://cse135.site/analytics-overview.html`
- `https://cse135.site/behavioral-analytics-overview.html`
- `https://cse135.site/dataviz-overview.html`
- `https://cse135.site/auth-overview.html`
- `https://cse135.site/state-management.html`
- `https://cse135.site/performance-overview.html`
- `https://cse135.site/project/`
- `https://cse135.site/project/reporting-api/`
- `https://cse135.site/project/dashboard/`

Rationale for this selection:

- `project/dashboard` defines dashboard behavior expectations (SPA, role gating model, chart+table patterns, errors/loading, XSS posture).
- `project/reporting-api` defines auth/session/role, status code, and API hygiene expectations.
- `auth-overview` and `state-management` constrain how auth should be implemented (security posture, cookies/session/JWT handling).
- `dataviz-overview` and `behavioral-analytics-overview` constrain chart choice, interpretability, and presentational quality.
- `performance-overview` constrains payload/perf quality (minify/compress/cache/latency/RAIL).

---

## Rubric De-Ambiguation Framework

Interpretation rule used in this audit:

1. Treat user-provided HW5 "Musts/Shoulds" as the primary grading contract.
2. Use course pages to disambiguate implementation quality thresholds.
3. Convert each requirement into:
   - **Hard gate** (fail = major grade impact),
   - **Quality gate** (partial credit risk),
   - **Polish gate** (smaller but real scoring delta).

---

## Must 1: Full Auth + Authorization (3 Roles + Scoped Analysts + Viewer Saved-Only)

### What is unambiguous

- Authentication and authorization are distinct and both required.
- Role-based access must be enforced server-side (client-only checks are insufficient).
- A session/auth model must correctly gate protected routes and APIs.
- "Viewer can only look at saved reports" is stricter than generic read-only.
- Scoped analysts are not just role labels; section-level permissioning is expected.

### Hard acceptance criteria

1. **Three explicit roles exist in backend data and checks**: `super_admin`, `analyst`, `viewer`.
2. **Server-side authorization middleware** enforces minimum roles.
3. **Section-scoped analysts** cannot access non-allowed categories in API responses.
4. **Viewer role**:
   - can access saved reports list and opened saved report views,
   - cannot access overview analytics endpoint,
   - cannot access category report endpoints,
   - cannot perform analyst/super-admin actions.
5. **Unauthenticated users**:
   - redirected away from protected page routes,
   - receive `401` for protected API routes.

### Quality acceptance criteria

- Navigation and page-level UX should reflect permissions (not just API failures).
- Role hydration should not briefly expose forbidden navigation.
- Route-level behavior should avoid confusing "shell access then deny" patterns.

### High-risk ambiguity resolved

- Course `project/dashboard` examples use owner/admin/viewer and allow viewer overview in that tutorial context.
- Your stated HW5 contract supersedes that simplification: viewer must be saved-report-only.

---

## Must 2: Export System (Save or Send)

### What is unambiguous

- A functioning export mechanism is required.
- "Generate PDF and save (accessible URL) or send (email)" means either path is valid.

### Hard acceptance criteria

1. Authenticated authorized roles can generate a PDF export.
2. Export output is a real downloadable PDF response.
3. Authorization is enforced on export route.
4. Error paths are surfaced (not silent failure).

### Quality acceptance criteria

- Export should capture report context (title/date range/chart/table/commentary).
- Fallback behavior on PDF engine failure should be user-visible and graceful.

---

## Must 3: Three Report Categories + Appropriate Charts/Tables + Analyst Commentary

### What is unambiguous

- At least 3 distinct report categories are required.
- Each should present chart + data table + analyst text commentary.
- This section is explicitly quality-sensitive: "syntax-only compliance" risks half credit.

### Hard acceptance criteria

1. Three categories exist and are reachable through authorized flows.
2. Each category returns non-empty structured report data over realistic ranges.
3. Each category renders:
   - a chart type appropriate to the analytical question,
   - a table aligned with the chart,
   - analyst commentary (plain text acceptable).

### Quality acceptance criteria (critical for full points)

- Commentary must interpret, not merely restate numbers.
- Visual encoding choices should follow readability principles:
   - avoid misleading chart forms when accurate comparison is needed,
   - preserve honest scales and clear labels.
- Data tables should support verification of chart claims.

---

## Should 1: Visual Organization and Consistency

### What is unambiguous

- Visual consistency and organization are expected; framework use is optional.
- Information architecture should support fast interpretation (not decorative only).

### Acceptance criteria

- Consistent typography, spacing, hierarchy, interaction states.
- Repeated UI patterns across pages (nav, panels, controls, status messaging).
- Mobile responsiveness and table/chart usability on smaller viewports.

---

## Should 2: Unexpected Cases / Contingencies

### What is unambiguous

- Explicit handling of error/exceptional paths is expected.
- Examples called out: `403`, `404`, script-off, and other contingencies.

### Acceptance criteria

1. Custom pages and status behavior for major errors (at least 401/403/404/500/503).
2. API error responses with useful body + correct status.
3. Session-expiry behavior (`401`) handled predictably.
4. **Script-off handling** present (e.g., `noscript` guidance or equivalent fallback path).

---

## Should 3: Reasonable Performance

### What is unambiguous

- Payload discipline matters; heavyweight bundles can lower grade even if UI is pretty.
- Course performance guidance strongly endorses minification + compression + caching + dependency restraint.

### Acceptance criteria

1. Text assets minified for deploy artifacts.
2. HTTP compression enabled (Brotli preferred where available, gzip fallback acceptable).
3. Cache headers set coherently for static assets vs HTML.
4. JS payload remains proportionate to dashboard complexity.
5. Avoid unnecessary dependency overhead and route-overfetching.

---

## Cross-Cutting Quality Gates (Derived from Course Guidance)

### Security and trustworthiness

- Never render untrusted analytics-originated strings with unsafe HTML insertion.
- Preserve defense-in-depth: collector sanitization + API constraints + safe rendering.

### Data communication integrity

- Charts should not mislead via poor encoding or dishonest scale context.
- Narrative and visuals should align with underlying table data.

### Actionability

- Dashboards should support decisions, not vanity metrics only.
- Saved reports should be meaningful "set views" consumers can actually open and interpret.

---

## Final De-Ambiguated Scoring Lens (Used for Audit 2 and Audit 3)

Each requirement in later audits is scored against:

- **Pass**: clearly meets hard gate and quality gate.
- **Pass with Risk**: hard gate met, but quality/polish weaknesses could cost points.
- **Fail**: hard gate not met.

Severity rubric:

- **Critical**: direct Must failure.
- **High**: Must quality-gate weakness likely to reduce major points.
- **Medium**: Should failure with probable grader deduction.
- **Low**: polish/documentation risk.

---

## Audit-Chain Dependency

- Audit 2 (`BROWSER_AUDIT_HW5_FINAL.md`) consumes this file as runtime oracle.
- Audit 3 (`CODE_AUDIT_HW5_FINAL.md`) validates implementation-level evidence against the same criteria.

