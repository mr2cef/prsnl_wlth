---
phase: 19
slug: admin-user-management
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-06
---

# Phase 19 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.0.18 |
| **Config file** | `vitest.config.ts` (root) |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~3 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 3 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 19-01-01 | 01 | 1 | ADMIN-01 | manual-only | — | — | ⬜ pending |
| 19-02-01 | 02 | 1 | ADMIN-02 | manual-only | — | — | ⬜ pending |
| 19-03-01 | 03 | 1 | ADMIN-03 | unit | `npm test -- --reporter=verbose src/lib/actions/__tests__/admin.test.ts` | ❌ W0 | ⬜ pending |
| 19-04-01 | 04 | 2 | ADMIN-04 | unit | `npm test -- --reporter=verbose src/lib/actions/__tests__/admin.test.ts` | ❌ W0 | ⬜ pending |
| 19-05-01 | 05 | 2 | ADMIN-05 | unit (mock auth.api) | `npm test -- --reporter=verbose src/lib/actions/__tests__/admin.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/actions/__tests__/admin.test.ts` — stubs for ADMIN-03 (create user validation), ADMIN-04 (self-deletion guard), ADMIN-05 (password reset action structure)
- [ ] Test stubs for Better Auth admin API mocks

*Existing infrastructure covers framework install — `vitest.config.ts` present, `src/**/*.test.ts` pattern configured.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Admin layout renders sidebar + content area | ADMIN-01 | UI/layout concern requiring browser rendering | Navigate to /admin, verify sidebar with "Users" link and content area |
| User list shows all users with correct columns | ADMIN-02 | UI rendering + data display verification | Navigate to /admin/users, verify table columns: name, email, role, created, depots, last active |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 3s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
