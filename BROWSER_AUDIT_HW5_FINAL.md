# Audit 2: Browser Validation Audit (HW5 Final)

Date: 2026-03-14  
Standards source: `AUDIT_1_CSE135_STANDARDS_DEEPDIVE.md`  
Method: Live browser interaction + live endpoint matrix validation.

---

## Test Environment and Accounts

Target: `https://dashboard.pmogrelia.dev`

Roles tested:

- Viewer: `qa+audit-viewer-20260314@pmogrelia.dev`
- Restricted analyst (`allowed_sections = ["performance"]`): `qa+saved-open-20260314-01@pmogrelia.dev`
- Super admin: `qa+audit-superadmin-20260314@pmogrelia.dev`

Also tested unauthenticated behavior.

Evidence artifacts:

- Browser snapshots across login, role nav, protected routes, saved-report open behavior.
- Endpoint matrix JSON: `tmp/final_audit_role_matrix.json`.

---

## Executive Verdict

- **Must 1 (Auth + Authorization + 3 roles + section scoping + viewer saved-only): PASS WITH RISK**
- **Must 2 (Export system): PASS**
- **Must 3 (3 categories + charts/tables/commentary): PASS WITH RISK**
- **Should 1 (visual consistency): PASS**
- **Should 2 (contingencies): PASS WITH RISK**
- **Should 3 (performance): PASS**

Overall: **strong submission state, but not "perfection" yet due to remaining interpretation-risk items**.

---

## Detailed Findings by Requirement

## Must 1 - Auth, Authorization, Role Model

### Verified Passes

- Unauthenticated page routes redirect to login:
  - `/`, `/overview`, `/reports`, `/admin` -> `302 /login`.
- Unauthenticated APIs return `401` JSON:
  - `/api/auth/session`, `/api/analytics/*`.
- Three roles function distinctly at runtime:
  - Viewer, analyst, super_admin tested with successful login + role-specific outcomes.
- Super admin can reach admin route and users API:
  - `/admin` returns `200`, `/api/analytics/users` returns `200`.
- Restricted analyst section scoping works at API level:
  - `/api/analytics/reports/traffic` -> `403 section_not_permitted`.
  - `/api/analytics/reports/behavior` -> `403 section_not_permitted`.
  - `/api/analytics/reports/performance` -> `200`.
- Viewer hard restrictions enforced on APIs:
  - `/api/analytics/overview` -> `403`.
  - category report APIs -> `403`.
  - users API -> `403`.

### Verified Viewer UX Behavior

- After viewer login, reports screen nav shows `Saved Reports` only.
- Viewer can use `Open` actions on saved reports and render full report content.
- Viewer cannot reach `/overview` (redirects to `/reports`).

### Remaining Risk (High but not current hard fail)

1. Viewer route shell accessibility:
   - `GET /reports/traffic` and `GET /reports/performance` return `200` page shell for viewer.
   - UI then forces saved-report behavior and APIs remain protected.
   - Risk: strict grader may interpret route-level shell accessibility as not fully "saved only."

2. Restricted analyst overview access:
   - Restricted analyst still receives `200` on `/api/analytics/overview`.
   - If overview is interpreted as cross-section aggregate, this may conflict with strict "only defined sections."

---

## Must 2 - Export System

### Verified Passes

- Authorized roles can export PDF:
  - Analyst and super_admin export endpoint returns `200` with `application/pdf`.
- Viewer is correctly blocked:
  - Viewer export endpoint returns `403`.
- Export is real download data, not placeholder JSON.

### Quality note

- Functional save/download path is validated.
- "Send by email" path is optional per your requirement wording and not required if save works.

---

## Must 3 - Three Categories + Chart/Table/Commentary

### Verified Passes

- Three categories exist and return data:
  - `traffic`, `behavior`, `performance`.
- Categories return structured chart/table payloads (validated via endpoint matrix body samples).
- Saved reports list includes commentary fields and supports opening saved views.

### Remaining Risk (Quality Gate)

1. Commentary quality cannot be fully scored by mechanical checks:
   - Presence is validated.
   - Depth and interpretation quality still depends on narrative quality of actual saved content.

2. Category semantic mapping vs course examples:
   - Your categories are valid and consistent with your app design.
   - Course dashboard examples use `overview/performance/errors/admin`; naming differences are acceptable if analytical intent remains clear.

---

## Should 1 - Visual Consistency

### Verified Passes

- Consistent shell across dashboard routes (header/nav/panel patterns).
- Role-aware navigation is coherent after hydration.
- Saved reports and category views share visual language.

### Minor residual risk

- None critical observed in current pass.

---

## Should 2 - Contingencies / Error Handling

### Verified Passes

- Custom error endpoints return correct statuses and HTML:
  - `401`, `403`, `404`, `500`, `503` verified.
- API unauthorized/forbidden/not-found behavior is structured and explicit.

### Remaining Risk (Medium)

- Script-off contingency:
  - No `noscript` fallback was observed in static pages.
  - This is specifically called out in your "should" language.

---

## Should 3 - Performance

### Verified Passes

- Live static assets are compressed with Brotli:
  - `dashboard.css` and `reports.js` served with `content-encoding: br`.
- Cache headers present on static assets (`public, max-age=300`).
- Dist/minified payload exists and is active.
- Static-dist total payload is small (~61 KB across key minified dashboard assets).

### Remaining risk

- None major from browser perspective; deeper dependency/code-level performance risk assessed in Audit 3.

---

## Severity-Ranked Browser Findings

1. **High**: viewer can still load category route shells (`/reports/traffic`, `/reports/performance`) even though APIs are blocked and UI constrains view.
2. **High**: restricted analyst can access overview API despite section restriction.
3. **Medium**: missing script-off contingency (`noscript`) behavior.
4. **Medium**: commentary quality remains subjective; content depth may affect rubric's presentational score.

---

## Browser Audit Recommendation Summary

For "full-grade confidence", prioritize:

1. Hard route-level deny/redirect for viewer category route shells.
2. Define and enforce whether restricted analysts may access overview; if not, lock it.
3. Add explicit `noscript` fallback guidance blocks.
4. Review saved report commentary text quality for analytic depth and actionability.

