---
phase: 22
slug: docker-image-build-infrastructure
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-12
---

# Phase 22 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.x |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test` + manual `docker build` smoke test
- **Before `/gsd:verify-work`:** Full suite must be green + successful `docker build` + `docker run` shows correct startup logs
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 22-01-01 | 01 | 1 | DOCK-03 | unit | `npm test -- src/lib/__tests__/dockerignore.test.ts` | ❌ W0 | ⬜ pending |
| 22-01-02 | 01 | 1 | DEPL-04 | unit | `npm test -- src/lib/__tests__/auth-origins.test.ts` | ❌ W0 | ⬜ pending |
| 22-01-03 | 01 | 1 | DEPL-02 | unit | `npm test -- src/lib/__tests__/seed-admin.test.ts` | ❌ W0 | ⬜ pending |
| 22-02-01 | 02 | 1 | DOCK-01 | manual | `docker build --no-cache -t depot-test .` | ❌ W0 — manual | ⬜ pending |
| 22-02-02 | 02 | 1 | DEPL-01 | manual | `docker run --rm -e DATABASE_URL=file:/tmp/test.db depot-test` | ❌ W0 — manual | ⬜ pending |
| 22-02-03 | 02 | 1 | DEPL-03 | manual | inject bad DATABASE_URL, verify exit code 1 | ❌ W0 — manual | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/lib/__tests__/auth-origins.test.ts` — stubs for DEPL-04 (trustedOrigins env var logic)
- [ ] `src/lib/__tests__/seed-admin.test.ts` — stubs for DEPL-02 (admin seed idempotency)

*DOCK-03 (.dockerignore) is trivially auditable by inspection — test optional.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| `docker build .` produces image | DOCK-01 | Requires Docker daemon | Run `docker build --no-cache -t depot-test .` and verify exit 0 |
| `prisma migrate deploy` on start | DEPL-01 | Requires container runtime | Run `docker run --rm depot-test` and observe migration logs |
| Container exits non-zero on failure | DEPL-03 | Requires injecting bad state | Run with invalid DATABASE_URL, verify exit code 1 |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
