# Depot Manager

A self-hosted portfolio tracker for a small group of value investors. It shows what each depot is worth relative to what you paid, in your home currency, together with the numbers that tell whether a stock is cheap: P/E, P/B and a DCF valuation.

- **Depots** with holdings, cost basis, gains, dividends and cash, all derived from the transaction log
- **Transactions** one by one, in bulk or by CSV import; CSV export
- **Multiple currencies:** current value at today's rate, cost basis at the rate of the trade day
- **Performance chart** per depot; dashboard with allocation and a sparkline per depot
- **Stocks:** KPIs, price chart and a three-stage DCF with sensitivity table
- **Watchlist** with tags, **dividend calendar**
- **Sharing:** depots are public or private, with read or write access for single users
- **Users** are created by an admin; there is no self-registration

Market data comes from Yahoo Finance (free, worldwide exchanges). The app runs as a single Node.js process with an SQLite file, small enough for a cheap VPS.

## Run with Docker

The image is published for `linux/amd64` and `linux/arm64`. You need `docker-compose.yml` and a `.env` next to it:

```bash
curl -O https://raw.githubusercontent.com/mr2cef/prsnl_wlth/main/docker-compose.yml
curl -o .env https://raw.githubusercontent.com/mr2cef/prsnl_wlth/main/.env.example
# edit .env: BETTER_AUTH_SECRET and BETTER_AUTH_URL (see Configuration)
docker compose up -d
docker compose logs app           # the first admin's password, printed once
```

- **First start:** pending migrations are applied on every start. On an empty database an admin `admin@depot.local` is created with a random password from the log; it must be changed at the first login.
- **Data** lives in `/data/depot.db` in the volume `depot-data` (Compose prefixes it with the directory name, see `docker volume ls`) and survives restarts and updates.
- **Network:** the app listens on `127.0.0.1:3000` only. Put a reverse proxy with TLS in front of it (Caddy, nginx), or set `DEPOT_PORT=3000` in `.env` to expose it directly.
- **Update:** `docker compose pull && docker compose up -d`. Pin a version (images exist from 0.5.0 on) with `DEPOT_VERSION=0.5.0` in `.env`.
- **Build from source** instead of pulling: clone the repository and run `docker compose up -d --build`.
- **Health:** `GET /api/health` answers `{"status":"ok"}` when the database is reachable; the container healthcheck uses it.

### Bringing an existing database

From a local setup on v0.3.0 or earlier, first bring the database up to date and store the trade-day exchange rates, locally: `npx prisma migrate deploy`, then `npx tsx scripts/backfill-fx-rates.ts`. Then copy the file into the volume and hand it to the app user, which `docker cp` does not do:

```bash
docker compose stop
docker compose cp dev.db app:/data/depot.db
docker compose run --rm --no-deps --user root --entrypoint chown app node:node /data/depot.db
docker compose up -d
```

## Backups

Admins set up backups under **Admin → Backups**: a bucket at any S3-compatible provider, an interval of 1 to 7 days, the time and how many to keep. A backup holds the whole database. It does not hold `.env` or the S3 access; keep those elsewhere, for example in a password manager.

For [Scaleway Object Storage](https://www.scaleway.com/en/docs/object-storage/): create a private bucket in a project of its own, and an API key that can only reach this project (Scaleway keys are limited to projects, not buckets). Turn on versioning for the bucket: the app's key can delete backups, and versions survive that. The endpoint is `https://s3.<region>.scw.cloud`, the region for example `fr-par`.

Downloading, restoring and deleting backups and changing the settings ask for the admin's password again. The container log says who did it.

Encryption with a password is optional. Without it, anyone who can write to the bucket can also change a backup. Without the password an encrypted backup is lost, so keep it outside the app as well.

**Restore** a backup from the list or from a file on the same page. It replaces the whole database, and the app restarts; this relies on the `restart` policy in `docker-compose.yml`. The replaced database stays in the volume as `depot.db-before-restore` until the next restore. After a restore, the passwords, users and shares of that time are back, also deleted ones. On a new server, start the app, sign in as the first admin, enter the S3 access and restore.

Without Docker, restore by hand: download the backup without encryption, stop the app, `gunzip` the file over the database and run `npx prisma migrate deploy`.

## Configuration

Copy `.env.example` to `.env`. All three variables are required; in production the server refuses to start without them.

| Variable             | Meaning                                                                                                                     | Example                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `BETTER_AUTH_SECRET` | Signs sessions and cookies. At least 32 characters: `openssl rand -base64 32`                                               | `dK9…`                  |
| `BETTER_AUTH_URL`    | The URL users open in the browser. Logins from other origins are rejected, so behind a proxy this is the `https://` address | `https://depot.example` |
| `DATABASE_URL`       | SQLite file, relative to the project root. Fixed to the volume in Docker                                                    | `file:./dev.db`         |

Optional:

| Variable          | Meaning                                                                                                                                                                                                                                                                                                                                       | Example         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `TRUSTED_PROXIES` | Addresses or CIDR ranges of your reverse proxies, comma-separated. The login rate limit (3 attempts per 10 s per IP) then takes the client address from `X-Forwarded-For`, skipping these proxies from the right. The proxy must set the header (Caddy does by default; nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for`) | `172.16.0.0/12` |

Without `TRUSTED_PROXIES`, the rate limit only uses `X-Forwarded-For` when it holds exactly one address, which a client can set itself. List only proxies that appear in that header: if the proxy does not send it, Next.js fills in the connecting address (in Docker the bridge gateway), and trusting that would put all clients into one bucket. Independently, one email is locked for 15 minutes after 10 failed sign-ins from the same IP.

## Local development

Requires Node.js 24 or newer (the version of CI and the image) and npm. Other package managers are not supported; only `package-lock.json` is maintained.

```bash
git clone https://github.com/mr2cef/prsnl_wlth.git
cd prsnl_wlth
npm install                       # also generates the Prisma client
cp .env.example .env              # set BETTER_AUTH_SECRET
npx prisma migrate deploy         # creates dev.db
npx tsx scripts/seed-admin.ts     # admin@depot.local / admin1234, changed at first login
npm run dev                       # http://localhost:3000
```

| Command                                  | Purpose                                                                             |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run check`                          | Typecheck, lint, format check, unused code (knip) and tests; CI runs it on every PR |
| `npm test` / `npm run test:watch`        | Vitest                                                                              |
| `npm run lint:fix && npm run format`     | Fix lint and formatting                                                             |
| `npm run build && npm start`             | Production build and server                                                         |
| `npx prisma migrate deploy`              | Apply new migrations after pulling                                                  |
| `npx prisma migrate dev --name <change>` | Create a migration after changing `prisma/schema.prisma`                            |
| `npx prisma studio`                      | Browse the database                                                                 |
| `npx tsx scripts/seed-admin.ts --reset`  | Set the initial admin's password back to `admin1234` and log it out                 |

Further users are created by an admin under `/admin/users`; each gets a temporary password that must be changed at the first login.

npm 12 and newer only run install scripts of packages listed in `allowScripts` in `package.json` (Prisma, `better-sqlite3`, `esbuild`). After upgrading one of them, approve the new version with `npm install-scripts approve <pkg>`. After a Node.js upgrade, run `npm rebuild better-sqlite3`.

## Troubleshooting

- **Errors about `src/generated/prisma`:** the Prisma client is missing. Run `npm install` (or `npx prisma generate`) before any other Prisma command.
- **Missing table or column at runtime:** new migrations after a pull. Run `npx prisma migrate deploy`.
- **Database in the wrong place:** `DATABASE_URL` is relative to the project root, not to `prisma/`.
- **Login fails with 403:** the browser's origin differs from `BETTER_AUTH_URL`.
- **Never run `npx prisma migrate reset` on real data:** it deletes the whole database.

## More

- [CHANGELOG.md](CHANGELOG.md): changes per version, including upgrade steps
- [docs/STYLE-GUIDE.md](docs/STYLE-GUIDE.md) and [docs/design/reference.html](docs/design/reference.html): design tokens and UI building blocks
- [CLAUDE.md](CLAUDE.md): architecture decisions and the workflow for changes; [.claude/rules/building-blocks.md](.claude/rules/building-blocks.md): shared building blocks
