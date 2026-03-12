---
phase: 20
slug: bug-fixes
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-11
---

# Phase 20 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 20-01-01 | 01 | 1 | FIX-01 | unit | `npm test -- cache` | ✅ (update existing) | ⬜ pending |
| 20-01-02 | 01 | 1 | FIX-02 | manual-only | n/a | N/A | ⬜ pending |
| 20-01-03 | 01 | 1 | FIX-03 | manual-only | n/a | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Update existing `src/lib/stock/__tests__/cache.test.ts` — change assertion from `update: {}` to include `name` and `currency` fields

*No new test files or framework installs needed.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Sensitivity table renders exactly 5 columns after input change | FIX-02 | Requires browser interaction — column accumulation is a rendering artifact | 1. Open stock analysis page 2. Change discount rate input 3. Verify table has exactly 5 data columns + 1 header column |
| All financial cells have `tabular-nums` class | FIX-03 | CSS class correctness requires visual/DOM inspection | 1. Inspect financial figures across holdings, watchlist, dashboard, transactions 2. Verify `tabular-nums` class present on all numeric cells |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
