---
status: testing
phase: 22-docker-image-build-infrastructure
source: 22-01-SUMMARY.md, 22-02-SUMMARY.md
started: 2026-03-12T22:05:00Z
updated: 2026-03-12T22:20:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Kill any running container, remove test volume. Build and run from scratch. Server boots without errors, all 8 migrations apply, admin seed completes, and "Ready in Xms" appears in console output.
result: pass

### 2. Admin Login
expected: Open http://localhost:3000 in browser. Login form appears. Enter admin@depot.local / admin1234. Login succeeds — you are authenticated and redirected into the app.
result: pass

### 3. Forced Password Change Prompt
expected: After logging in as admin@depot.local, a blocking modal appears requiring you to change your password before using the app (mustChangePassword flow).
result: pass

### 4. Idempotent Restart
expected: Stop the container (Ctrl+C) and start it again with the same volume. Migrations say "already applied" (no re-application), admin seed says "already exists" (no duplicate), server starts normally with existing data intact.
result: issue
reported: "Every time I restart the container, the admin password is reset. We need to come up with something better."
severity: major

### 5. Missing Env Var Fails Fast
expected: Run the container WITHOUT BETTER_AUTH_URL. The container should fail with a clear error about missing BETTER_AUTH_URL (not silently misconfigure).
result: pass

### 6. .dockerignore Exclusions
expected: Run docker build and observe that node_modules, .next, dev.db, and .env are NOT sent as build context (build context size should be reasonable).
result: pass

## Summary

total: 6
passed: 5
issues: 1
pending: 0
skipped: 0

## Gaps

- truth: "On restart, admin seed is idempotent — does not reset password or interfere with existing admin"
  status: failed
  reason: "User reported: Every time I restart the container, the admin password is reset. We need to come up with something better."
  severity: major
  test: 4
  root_cause: "seed-admin.ts had a --reset code path and hardcoded password. Replaced with: skip entirely if admin exists, read ADMIN_EMAIL/ADMIN_PASSWORD from env vars, no reset path."
  artifacts:
    - path: "scripts/seed-admin.ts"
      issue: "Seed script redesigned — env-driven, no reset path"
  missing: []
  debug_session: ""
