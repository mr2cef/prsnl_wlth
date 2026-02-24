---
created: 2026-02-24T21:08:18.758Z
title: Add database migration step to initial setup
area: database
files: []
---

## Problem

When launching this service for the first time on a fresh clone, the Prisma client is not generated and the database has no schema applied. Currently a new developer (or the user themselves) hits a `Module not found: @/generated/prisma/client` error immediately on `npm run dev` / `pnpm dev` because neither `prisma generate` nor `prisma migrate deploy` has been run.

The README or a setup script should document (or automate) these required one-time steps:
1. `npx prisma generate` — generates the Prisma client to `src/generated/prisma/`
2. `npx prisma migrate deploy` (or `dev`) — applies migrations and creates the SQLite database

## Solution

Add a "Getting Started" section to README.md (or a `scripts/setup.sh`) that covers:
1. Copy `.env.example` → `.env` and fill in values
2. Run `npx prisma generate`
3. Run `npx prisma migrate dev` (first time) or `npx prisma migrate deploy` (production)
4. Optionally run seed: `npx tsx scripts/seed.ts`
5. Then `npm run dev`

Alternatively, add a `postinstall` script in `package.json` that runs `prisma generate` automatically after `npm install`.
