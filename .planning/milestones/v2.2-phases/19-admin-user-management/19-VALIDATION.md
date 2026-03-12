---
phase: 19
slug: admin-user-management
status: approved
nyquist_compliant: true
wave_0_complete: true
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

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | Status |
|---------|------|------|-------------|-----------|-------------------|--------|
| 19-01-T1 | 01 | 1 | ADMIN-01 | build | `cd /home/martin/prsnl_wlth && npx prisma validate && npm run build 2>&1 \| tail -20` | ⬜ pending |
| 19-01-T2 | 01 | 1 | ADMIN-02 | build | `cd /home/martin/prsnl_wlth && npm run build 2>&1 \| tail -20` | ⬜ pending |
| 19-02-T1 | 02 | 2 | ADMIN-03, ADMIN-04 | typecheck | `cd /home/martin/prsnl_wlth && npx tsc --noEmit 2>&1 \| tail -20` | ⬜ pending |
| 19-02-T2 | 02 | 2 | ADMIN-03, ADMIN-04 | build | `cd /home/martin/prsnl_wlth && npm run build 2>&1 \| tail -20` | ⬜ pending |
| 19-03-T1 | 03 | 3 | ADMIN-05 | typecheck | `cd /home/martin/prsnl_wlth && npx tsc --noEmit 2>&1 \| tail -20` | ⬜ pending |
| 19-03-T2 | 03 | 3 | ADMIN-05 | typecheck | `cd /home/martin/prsnl_wlth && npx tsc --noEmit 2>&1 \| tail -20` | ⬜ pending |
| 19-03-T3 | 03 | 3 | ADMIN-05 | build | `cd /home/martin/prsnl_wlth && npm run build 2>&1 \| tail -20` | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

No Wave 0 test stubs required. This phase is primarily UI components and server actions verified through TypeScript compilation (`tsc --noEmit`) and Next.js build (`npm run build`). The existing Vitest suite (`npm test`) runs as a regression gate after each task commit.

*Existing infrastructure covers framework install — `vitest.config.ts` present, `src/**/*.test.ts` pattern configured.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Admin layout renders sidebar + content area | ADMIN-01 | UI/layout concern requiring browser rendering | Navigate to /admin, verify sidebar with "Users" link and "Back to app" at bottom |
| User list shows all users with correct columns | ADMIN-02 | UI rendering + data display verification | Navigate to /admin/users, verify table columns: name, email, role, created, depots, last active |
| Create user dialog shows temp password with copy | ADMIN-03 | Dialog interaction flow | Click "Create User", fill name + email, submit, verify temp password shown with copy button |
| Delete user requires username confirmation | ADMIN-04 | Dialog interaction flow | Click delete on a user row, verify data counts shown and username-typing required |
| Reset password shows temp password once | ADMIN-05 | Dialog interaction flow | Click "Reset password" in three-dot menu, confirm, verify temp password displayed |
| Forced change modal blocks navigation | ADMIN-05 | Modal overlay behavior | Log in as user with mustChangePassword=true, verify blocking modal cannot be dismissed |
| Password strength bar changes colors | ADMIN-05 | Visual rendering | Type passwords of varying strength, verify bar segments change color appropriately |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify commands (build or tsc)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] No Wave 0 dependencies required (build/tsc verification sufficient)
- [x] No watch-mode flags
- [x] Feedback latency < 3s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved
