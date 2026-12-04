# Backlog

Offene Arbeit, übernommen aus dem früheren `.planning/` (GSD, entfernt 2026-12-04; Historie in Git).

## Docker-Deployment (war Milestone v2.3)

Ziel: `git clone` → `docker compose up -d` ist die komplette Deployment-Story. Kleiner VPS, Image so klein wie möglich, Daten müssen Neustarts überleben.

- [ ] `next.config.ts`: `output: "standalone"`
- [ ] Multi-Stage-Dockerfile (deps → builder → runner), Basis `node:24-slim` — **kein Alpine** (`better-sqlite3` braucht glibc)
- [ ] Runner kopiert `.next/standalone`, `.next/static`, `public/`, plus Prisma-Schema/Migrations und den generierten Client (`src/generated/prisma/`, nicht Standardpfad)
- [ ] `prisma` und `dotenv` von devDependencies nach dependencies (für `migrate deploy` bzw. kompiliertes Seed-Script)
- [ ] `scripts/seed-admin.ts` im Builder zu JS kompilieren (kein tsx im Runner); `mustChangePassword: true` beim Default-Admin setzen
- [ ] `entrypoint.sh` mit `set -e`: `prisma migrate deploy` → Admin-Seed (idempotent) → Server auf :3000; nur Schlüsselschritte loggen
- [ ] `.dockerignore`: `node_modules`, `.next`, `dev.db`, `.env`
- [ ] `src/lib/auth.ts`: `trustedOrigins` aus `BETTER_AUTH_URL` statt hartkodiert; in dev Fallback auf `localhost:3000`/`127.0.0.1:3000`, in prod beim Import fehlschlagen, wenn nicht gesetzt
- [ ] `docker-compose.yml` mit Named Volume für SQLite (`DATABASE_URL` zeigt hinein)
- [ ] Env: `NEXT_PUBLIC_APP_URL` ist **Build-Zeit** (Build-ARG, Default `http://localhost:3000`); `BETTER_AUTH_SECRET` Runtime, Pflicht; `FINNHUB_API_KEY` optional
- [ ] README: Docker-Abschnitt, Default-Admin `admin@depot.local` / `admin1234`, Backup via `docker cp`; `.env.example` aktualisieren

Später: Healthcheck-Endpoint, TLS über Reverse Proxy (Caddy/nginx), automatische DB-Backups.
Bewusst nicht: Kubernetes, CI/CD, separater DB-Container, Alpine.

## Bugs

- [ ] Performance-Graph: Marktwert für Multi-Currency-Depots nicht FX-konvertiert (`src/lib/performance.ts:112`, TODO). Soll den Werten in den Holdings entsprechen.

## Feature-Ideen

- [ ] **Watchlist-Spalten für Value Investing:** `targetPrice` und `notes` im Schema + Inline-Editing; Margin of Safety = `(target - price) / target * 100`; Sector, Dividendenrendite, KGV aus vorhandenen Daten; Spalten ein-/ausblendbar
- [ ] **Geteilte Watchlists (read-only):** Watchlists anderer User ansehen, z. B. `/watchlist/[userId]`; kein Editieren; später Privacy-Einstellung
