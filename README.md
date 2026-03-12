# Depot Manager

A personal portfolio tracker for value investors. Track your holdings, calculate returns in your home currency, and get the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap relative to what you paid.

## Prerequisites

- Node.js 18+ (required by Next.js 16)
- npm (this project uses npm — the `pnpm-lock.yaml` file is a leftover artifact; use npm exclusively)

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

Open [http://localhost:3000](http://localhost:3000) and log in with `admin@depot.local` / `admin1234`. Change the password immediately after first login.

## Environment Variables

All five variables are required. Copy `.env.example` to `.env` and set each one.

| Variable | Purpose | How to get it | Example | Required |
|---|---|---|---|---|
| `DATABASE_URL` | Path to the SQLite database file | Use the default for local dev | `file:./dev.db` | Yes |
| `BETTER_AUTH_SECRET` | Signs session tokens and cookies | Run `openssl rand -base64 32` | `dK9...` (32+ chars) | Yes |
| `BETTER_AUTH_URL` | Base URL for auth redirects | Your app's URL | `http://localhost:3000` | Yes |
| `NEXT_PUBLIC_APP_URL` | Client-visible base URL | Matches `BETTER_AUTH_URL` locally; may differ behind a reverse proxy | `http://localhost:3000` | Yes |
| `FINNHUB_API_KEY` | Fetches live stock prices and fundamentals | Free key at [finnhub.io](https://finnhub.io) | `d1abc...` | No* |

*The app starts and runs without `FINNHUB_API_KEY`, but live market data will not be available.

### Variable details

**`DATABASE_URL`** — The `file:` prefix is stripped by `src/lib/prisma.ts` before the path is passed to the better-sqlite3 adapter. The path is relative to the project root (not the `prisma/` directory). `file:./dev.db` is correct for local development.

**`BETTER_AUTH_SECRET`** — Must be at least 32 characters. Shorter values cause runtime authentication errors. Generate with: `openssl rand -base64 32`

**`BETTER_AUTH_URL`** vs **`NEXT_PUBLIC_APP_URL`** — In local development, both are `http://localhost:3000`. In production behind a reverse proxy, `NEXT_PUBLIC_APP_URL` may be the public domain while `BETTER_AUTH_URL` could differ. When in doubt, set both to the same value.

## Database Setup

### First-time setup

`npm install` must run before any Prisma commands. The install step generates the Prisma client into `src/generated/prisma/`. Prisma commands will fail if this directory does not exist.

```bash
npm install                      # generates Prisma client
npx prisma migrate deploy        # applies all 8 migrations, creates dev.db
```

### Why `migrate deploy` and not `migrate dev`

- `migrate deploy` applies existing migration files in order. Use this when cloning or pulling new commits.
- `migrate dev` creates new migrations and resets the schema. Only use this when you are actively developing new database changes.

After pulling commits that include new migrations, re-run:

```bash
npx prisma migrate deploy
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

This creates an admin with:
- Email: `ADMIN_EMAIL` env var (default: `admin@depot.local`)
- Password: `ADMIN_PASSWORD` env var (default: `admin1234`)
- Role: `admin`

**Change the password immediately after your first login.** The seed script is idempotent — re-running it when an admin already exists does nothing.

When using Docker, the seed runs automatically on container start. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` env vars to customize the initial credentials.

Once the first admin exists, additional users are created from the Admin panel at `/admin/users`. Each new user receives an auto-generated temporary password, and is forced to change it on first login.

## Docker Deployment

### Quick start

```bash
git clone <repo-url>
cd depot-cc
docker build -t depot-manager .
docker run -d --name depot \
  -e DATABASE_URL="file:/app/data/depot.db" \
  -e BETTER_AUTH_SECRET="$(openssl rand -base64 32)" \
  -e BETTER_AUTH_URL="http://localhost:3000" \
  -e ADMIN_PASSWORD="your-secure-password" \
  -v depot_data:/app/data \
  -p 3000:3000 \
  depot-manager
```

Open [http://localhost:3000](http://localhost:3000) and log in with `admin@depot.local` and the password you set. You will be prompted to change it on first login.

### What happens on container start

1. **Migrations** — `prisma migrate deploy` applies any pending database migrations
2. **Admin seed** — If no admin user exists, one is created using `ADMIN_EMAIL` and `ADMIN_PASSWORD` env vars (defaults: `admin@depot.local` / `admin1234`)
3. **Server** — Next.js standalone server starts on port 3000

On restart with an existing volume, migrations are skipped ("already applied") and the seed is skipped ("admin already exists"). Your data and passwords are preserved.

### Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | SQLite path inside container | `file:/app/data/depot.db` |
| `BETTER_AUTH_SECRET` | Signs sessions (32+ chars) | — (required) |
| `BETTER_AUTH_URL` | Auth redirect base URL | — (required) |
| `ADMIN_EMAIL` | Initial admin email | `admin@depot.local` |
| `ADMIN_PASSWORD` | Initial admin password | `admin1234` |

Build-time only (pass with `--build-arg`):

| Variable | Purpose | Default |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Client-visible base URL baked into JS bundle | `http://localhost:3000` |

### Persistent data

SQLite is stored in a Docker volume mounted at `/app/data`. As long as the volume exists, your data survives container rebuilds:

```bash
docker stop depot && docker rm depot
docker build -t depot-manager .                    # rebuild with new code
docker run -d --name depot ... -v depot_data:/app/data ...  # same volume
```

### Custom domain / reverse proxy

If deploying behind a reverse proxy (nginx, Caddy, Traefik):

```bash
docker build --build-arg NEXT_PUBLIC_APP_URL=https://depot.example.com -t depot-manager .
docker run -d --name depot \
  -e BETTER_AUTH_URL="https://depot.example.com" \
  ...
```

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

6. **Using pnpm or yarn instead of npm** — The lockfile (`pnpm-lock.yaml`) is a leftover artifact. Installing with pnpm will produce version mismatches. Use `npm install` exclusively.

7. **`FINNHUB_API_KEY` set to the placeholder value** — Setting `FINNHUB_API_KEY=your_finnhub_api_key_here` causes API calls to fail with authentication errors. Either get a real key from [finnhub.io](https://finnhub.io) or remove the variable entirely; the app handles its absence gracefully.
