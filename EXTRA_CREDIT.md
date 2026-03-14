# Extra Credit Documentation

The HW5 writeup requires role-based auth, export, three report categories, and reasonable handling of contingencies/performance.
The items below are work we consider **above that baseline**.

- **Formal standards de-ambiguation process (not just implementation):** we performed a dedicated course-site deep dive to convert ambiguous "must/should" language into explicit acceptance criteria, then used that as the oracle for subsequent audits.
- **Three-phase evidence chain (standards -> browser -> code):** instead of a single QA pass, we ran a linked audit pipeline and produced artifacts for each phase, so grading claims are traceable to both runtime behavior and source-level evidence.
- **Deterministic role-matrix verification harness:** we validated authorization invariants across unauthenticated, viewer, restricted analyst, and admin contexts with repeatable route/API checks rather than ad-hoc spot testing.
- **Graceful degradation in export workflow:** PDF export is engineered as a resilient path with server generation plus client fallback handling so users are not left with a hard failure when runtime dependencies degrade.
- **Navigation hydration hardening (UX integrity):** role-gated navigation no longer flashes unauthorized options during session hydration, improving trustworthiness of the role model in actual use.
- **Saved-report rehydration quality:** saved reports are not only listed; they can be opened and reconstructed into a full view with chart/table/commentary behavior, making viewer-facing consumption meaningful.
- **Deployment hardening discipline:** pre-deploy backup and post-deploy verification workflow was used during finalization to reduce release regression risk.

Supporting evidence files:

- `AUDIT_1_CSE135_STANDARDS_DEEPDIVE.md`
- `BROWSER_AUDIT_HW5_FINAL.md`
- `CODE_AUDIT_HW5_FINAL.md`
- `tmp/final_audit_role_matrix.json`

