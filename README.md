# Depot Manager

A personal portfolio tracker for value investors. Track your holdings, calculate returns in your home currency, and get the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap relative to what you paid.

## Prerequisites

- Node.js 20.9+ (required by Next.js 16; tested up to Node 26)
- npm (the only supported package manager)

npm 12+ blocks dependency install scripts by default. The packages that must build (Prisma, `better-sqlite3`, `esbuild`) are approved in `allowScripts` in `package.json`. After upgrading one of them, approve the new version with `npm install-scripts approve <pkg>`.

## Quick Start

```bash
# 1. Clone and install dependencies (also generates the Prisma client)
git clone <repo-url>
cd depot-cc
npm install

# 2. Copy the environment template and fill in your values
cp .env.example .env

# 3. Apply all database migrations (creates dev.db if it doesn't exist)
npx prisma migrate deploy

# 4. Create the first admin user
npx tsx scripts/seed-admin.ts

# 5. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and log in with `admin@depot.local` / `admin1234`. You are asked to set a new password right away.

## Docker

The image runs on `linux/amd64` and `linux/arm64`. It needs only a `.env` next to `docker-compose.yml`:

```bash
cp .env.example .env              # set BETTER_AUTH_SECRET and BETTER_AUTH_URL (the public URL)
docker compose up -d              # pulls ghcr.io/mr2cef/prsnl_wlth (from v0.5.0), or --build to build from source
docker compose logs app           # shows the first admin's password on an empty database
```

- The database lives in the volume `depot-data` (`/data/depot.db`) and survives restarts and updates.
- On every start pending migrations are applied. On an empty database (no users at all) an admin `admin@depot.local` is created with a random password, printed once in the log; it must be changed at the first login.
- The app listens on `127.0.0.1:3000` only. Put a reverse proxy with TLS in front of it, or set `DEPOT_PORT=3000` to expose it directly.
- Update: `docker compose pull && docker compose up -d` (a source build: `git pull && docker compose up -d --build`). Pin a version with `DEPOT_VERSION=0.5.0` in `.env`.
- Health: `GET /api/health` (also used by the container healthcheck).
- Bringing a database from a local setup: run `npx tsx scripts/backfill-fx-rates.ts` on it first (if it comes from v0.3.0 or earlier), then copy it into the volume and hand it to the app user, which `docker cp` does not:

  ```bash
  docker compose stop
  docker compose cp dev.db app:/data/depot.db
  docker compose run --rm --no-deps --user root --entrypoint chown app node:node /data/depot.db
  docker compose up -d
  ```

## Environment Variables

All three variables are required. Copy `.env.example` to `.env` and set each one.

| Variable             | Purpose                          | How to get it                     | Example                 | Required |
| -------------------- | -------------------------------- | --------------------------------- | ----------------------- | -------- |
| `DATABASE_URL`       | Path to the SQLite database file | Use the default for local dev     | `file:./dev.db`         | Yes      |
| `BETTER_AUTH_SECRET` | Signs session tokens and cookies | Run `openssl rand -base64 32`     | `dK9...` (32+ chars)    | Yes      |
| `BETTER_AUTH_URL`    | Public URL of the app            | The URL users open in the browser | `http://localhost:3000` | Yes      |

### Variable details

**`DATABASE_URL`** — The `file:` prefix is stripped by `src/lib/prisma.ts` before the path is passed to the better-sqlite3 adapter. The path is relative to the project root (not the `prisma/` directory). `file:./dev.db` is correct for local development.

**`BETTER_AUTH_SECRET`** — Must be at least 32 characters. Shorter values cause runtime authentication errors. Generate with: `openssl rand -base64 32`

**`BETTER_AUTH_URL`** — Logins are only accepted from this origin, so behind a reverse proxy it is the public `https://` address. In production the server refuses to start without it.

## Database Setup

### First-time setup

`npm install` must run before any Prisma commands. The install step generates the Prisma client into `src/generated/prisma/`. Prisma commands will fail if this directory does not exist.

```bash
npm install                      # generates Prisma client
npx prisma migrate deploy        # applies all migrations, creates dev.db
```

### Why `migrate deploy` and not `migrate dev`

- `migrate deploy` applies existing migration files in order. Use this when cloning or pulling new commits.
- `migrate dev` creates new migrations and resets the schema. Only use this when you are actively developing new database changes.

After pulling commits that include new migrations, re-run:

```bash
npx prisma migrate deploy
```

Coming from v0.3.0 or earlier, also store the trade-day FX rate on existing transactions once. Until then, foreign-currency transactions are valued at a rate of 1:

```bash
npx tsx scripts/backfill-fx-rates.ts
```

### Inspect the database

```bash
npx prisma studio
```

## First User Setup

There is no self-registration flow. All users are created by an admin. For a fresh database, use the seed script to create the first admin user:

```bash
npx tsx scripts/seed-admin.ts
```

This creates:

- Email: `admin@depot.local`
- Password: `admin1234`
- Role: `admin`

The password must be changed at the first login. The seed script is idempotent — re-running it when an admin already exists does nothing (unless you pass `--reset` to reset the password back to `admin1234`, which also logs the admin out everywhere). The Docker image creates the first admin by itself (see [Docker](#docker)).

Once the first admin exists, additional users are created from the Admin panel at `/admin/users`. Each new user receives an auto-generated temporary password, and is forced to change it on first login.

## Development

```bash
npm run dev          # Start dev server at http://localhost:3000
npm run build        # Production build
npm start            # Start production server (run build first)
npm test             # Run Vitest test suite
npm run test:watch   # Run tests in watch mode
npm run lint         # ESLint
```

## Common Pitfalls

1. **Running `npx prisma migrate deploy` before `npm install`** — The Prisma client is generated during `npm install` into `src/generated/prisma/`. If you run migrations before install, the client doesn't exist and the command fails. Always run `npm install` first.

2. **`DATABASE_URL` path is relative to the project root, not to the `prisma/` directory** — `file:./dev.db` creates the database at the project root. Writing `file:../dev.db` from inside the prisma directory is incorrect and will create the file in the wrong location.

3. **`BETTER_AUTH_SECRET` shorter than 32 characters** — Better Auth will reject the value at runtime, causing auth endpoints to throw errors. Generate with `openssl rand -base64 32` to guarantee sufficient length.

4. **After pulling commits with new migrations, forgetting to re-run `npx prisma migrate deploy`** — The app will fail at runtime when it tries to access columns or tables that don't exist in the local database yet.

5. **`prisma migrate reset` destroys all data** — This command drops and recreates the database from scratch. Never run it on a database with real data. Use `prisma migrate deploy` to apply new migrations without touching existing data.

6. **Using pnpm or yarn instead of npm** — Only `package-lock.json` is maintained. Other package managers resolve different versions. Use `npm install` exclusively.
