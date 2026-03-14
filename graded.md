# Submission File Grading (Internal Audit)

This grade evaluates the quality of the three submission artifacts:

- `README.md`
- `GRADER.md`
- `EXTRA_CREDIT.md`

It does **not** re-grade runtime behavior directly; it grades how well your turn-in files satisfy the HW writeup expectations and reduce grader ambiguity.

---

## Overall Grade

**93 / 100 (A)**

Strong, accountable, and grader-friendly. Main losses are from a few wording/consistency issues that can still confuse strict graders.

---

## 1) `README.md` Grade

**Score: 38 / 40**

### What is excellent

- Includes repo link and deployed site links clearly.
- Covers technical architecture in a concrete, service-oriented way.
- Maps implementation to HW5 must/should categories.
- Includes AI-use disclosure with value and limitations.
- Includes future roadmap section (time permitting/future work), as required.

### Deductions

- Minor role-label inconsistency remains (`super_admin` appears in README while GRADER presents "admin" as human-facing label).
- Could be slightly clearer that role names in UI/test docs and database enum names are intentionally different terms for the same privilege tier.

### Quick fix to reach full

- Add one sentence under roles: "In documentation we refer to highest privilege as admin; DB role value is `super_admin`."

---

## 2) `GRADER.md` Grade

**Score: 42 / 45**

### What is excellent

- Has credentials for all three levels (admin/analyst/viewer).
- Provides explicit scripted scenario before free-form exploration.
- Gives deterministic expected outcomes (`401`, `403`, redirects, page visibility).
- Includes accountability section with admitted architecture/bug-risk areas, which aligns with writeup advice for leniency.
- Includes contingency validation (error pages, script-off handling, performance checks).

### Deductions

- Section numbering has minor mismatch (`## 4` then subsection `### 4.1` under `## 5`) which looks unpolished.
- "Admin (highest privilege) role value `super_admin`" is correct, but could still confuse if a grader expects literal "admin" in DB/user table.
- Viewer-flow note about `/overview` redirect is helpful but indicates known UX roughness; this is honest (good) but still a quality hit.

### Quick fixes to reach full

- Normalize numbering hierarchy (`5.1`, `5.2`, `5.3` under section 5).
- Add one explicit line: "If you inspect raw role values in backend/user rows, highest role is stored as `super_admin`."
- Keep the known UX concern (do not hide it), but add one-liner mitigation status.

---

## 3) `EXTRA_CREDIT.md` Grade

**Score: 13 / 15**

### What is excellent

- Uses course-aligned language (graceful degradation, contingencies, robustness).
- Focuses mostly on above-baseline engineering/process work rather than must/should checklist restatement.
- Provides traceability artifacts for claims.

### Deductions

- A couple bullets can still be interpreted as "enhanced should compliance" rather than clearly extra-credit novelty.
- Could better emphasize novelty/outcome (e.g., "what this enabled for grading confidence" or measurable effect).

### Quick fixes to reach full

- Tighten one bullet to explicitly state how the role-matrix/audit framework goes beyond normal course expectations.
- Add one concise evidence/outcome statement per major item.

---

## Highest-Risk Grader Confusions (Priority)

1. Role naming (`admin` vs `super_admin`) across files.
2. Numbering/format polish in `GRADER.md` (small but avoidable).
3. Extra credit wording that might be interpreted as "just doing shoulds well" instead of above-and-beyond.

---

## Final Verdict

Your submission files are already **strong and submission-ready**.
With a final micro-polish pass on role-term clarity + numbering consistency + sharper extra-credit framing, this can realistically be a **96-98/100 quality documentation package**.
