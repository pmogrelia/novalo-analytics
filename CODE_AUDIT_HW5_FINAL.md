# Audit 3: Code Deep-Dive Audit (HW5 Final)

Date: 2026-03-14  
Standards source: `AUDIT_1_CSE135_STANDARDS_DEEPDIVE.md`  
Method: Targeted code inspection of server, reporting API, static UI, build/perf pipeline, and docs.

---

## Files and Areas Audited

Core backend:

- `services/dashboard/server.mjs`
- `services/reporting/server.mjs`

Core frontend:

- `services/dashboard/static/reports.html`
- `services/dashboard/static/reports.js`
- `services/dashboard/static/overview.html`
- `services/dashboard/static/overview.js`
- `services/dashboard/static/dashboard.css`

Performance/build/deploy:

- `scripts/minify-dashboard-static.mjs`
- `package.json`
- `README.md`
- `services/dashboard/static-dist/*`

Submission-readiness docs:

- Searched for `GRADER.md` (not present).

---

## Executive Verdict

- **Must 1 (Auth/Authz with 3 roles + scoped analysts + viewer saved-only): PASS WITH RISK**
- **Must 2 (Export): PASS**
- **Must 3 (3 categories + chart/table/commentary): PASS WITH RISK**
- **Should 1 (visual consistency): PASS**
- **Should 2 (unexpected contingencies): PASS WITH RISK**
- **Should 3 (reasonable performance): PASS**

---

## Requirement-by-Requirement Code Assessment

## Must 1 - Full Auth + Authorization

### Clear strengths

1. Three-role model and hierarchical checks are implemented server-side.
   - `requireRole()` in `services/dashboard/server.mjs`.
2. Section scoping exists and is enforced for analyst report categories.
   - `isSectionAllowed()` and category proxy gating.
3. Viewer restrictions are enforced for sensitive analytics APIs:
   - overview API requires analyst,
   - category report APIs require analyst,
   - users API requires super_admin,
   - export requires analyst.
4. Saved report open path exists for viewer-safe consumption:
   - `GET /api/analytics/reports/:id/view` composes saved config + category data.
5. Route redirects for viewer root/login/signup/overview are implemented.

### Residual risks

1. Viewer can still fetch category page shells (`/reports/traffic`, `/reports/performance`) as static routes.
   - Behavior is constrained in client logic, but strict route-level lock is not absolute.
2. Restricted analysts can still access overview API.
   - If grader interprets section scoping as strict across all analytics surfaces, this could be flagged.

---

## Must 2 - Export System

### Clear strengths

1. Export endpoint exists in dashboard proxy and reporting service.
2. PDF generation implemented with real binary output and content disposition.
3. Role-gated export enforcement at dashboard layer.
4. Robust export rendering pipeline:
   - chart/table/metrics/commentary all included,
   - server-side HTML escaping in reporting PDF builder.
5. Failure handling present (error responses and client fallback behavior).

### Residual risks

- None major for must-level compliance.

---

## Must 3 - Three Categories + Appropriate Visualization + Commentary

### Clear strengths

1. Three report categories implemented in reporting API:
   - `traffic`, `behavior`, `performance`.
2. Each category returns chart + table structures.
3. Commentary field is persisted with saved reports and rendered in UI and PDF.
4. Saved reports include config payload to reconstruct category view (date range aware).

### Quality risks

1. Commentary quality is content-dependent; code can enforce presence, not analytic depth.
2. If graders scrutinize "appropriateness" heavily, any weak mapping between chart choice and question may reduce points despite structural compliance.

---

## Should 1 - Visual Consistency

### Code evidence

- Shared stylesheet and component patterns (`dashboard.css`) across overview/reports/admin/auth pages.
- Role-aware nav and consistent panel/table/status patterns in frontend scripts.

### Assessment

- Strong consistency; no structural issues found.

---

## Should 2 - Contingencies and Error Handling

### Clear strengths

1. HTTP error handling utility and explicit error-page routing in dashboard server.
2. JSON API responses for API paths and HTML pages for page paths.
3. Explicit test routes for multiple status codes (`/errors/test?code=...`).

### Risks/gaps

1. `noscript` contingency absent in static HTML files.
   - No `<noscript>` messaging/fallback blocks were found.
2. Coverage is strongest for 401/403/404/500/503; some additional status handling (400/405 variants) is less explicit as custom pages.

---

## Should 3 - Performance

### Clear strengths

1. Non-destructive minification pipeline:
   - source in `static`, deploy in `static-dist`.
2. Dashboard server supports `static-dist` serving with fallback.
3. Minification script handles HTML/CSS/JS and reports size reductions.
4. Production delivery is compressed (Brotli observed in live headers).
5. Static cache policy applied for assets.

### Residual risk

- Cache TTL strategy is conservative (`max-age=300`) rather than aggressive immutable hashing; acceptable but not maximal.

---

## Security-Oriented Code Notes

### Positive

- Commentary display in reports UI uses safe text insertion pattern.
- Reporting PDF builder escapes dynamic content (`escapeHtml`).
- Role gating is centralized and consistent in dashboard server.

### Watchlist

- Any future reintroduction of untrusted `innerHTML` paths would be high risk.
- Build/export HTML composition should continue to rely on escaped or trusted DOM-derived content only.

---

## Documentation/Submission Readiness Risks

1. `GRADER.md` is missing.
   - This is commonly required by graders for credentials, test flows, and known caveats.
2. README contains minification notes, but final HW5-specific grading walkthrough completeness should be double-checked.

---

## Severity-Ranked Code Findings

1. **High**: route-shell accessibility for viewer category pages may be interpreted as not strictly saved-only.
2. **High**: restricted analysts can access overview; may conflict with strict section scope interpretation.
3. **Medium**: missing `noscript` contingency support.
4. **Medium**: missing `GRADER.md` submission aid.
5. **Low**: cache strategy is good but not fully immutable/fingerprint-optimized.

---

## Final Code Audit Conclusion

The implementation is robust and close to full-credit quality.  
The main remaining risk is not core functionality failure, but **strict-interpretation grading edge cases** around role scoping semantics and script-off contingency/documentation completeness.

