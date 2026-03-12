# Requirements: Depot Manager

**Defined:** 2026-03-12
**Core Value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.

## v2.3 Requirements

Requirements for milestone v2.3 Deploy & Containerize. Each maps to roadmap phases.

### Docker Infrastructure

- [ ] **DOCK-01**: App builds as a multi-stage Docker image with `output: "standalone"` (~150-200 MB)
- [ ] **DOCK-02**: `docker-compose.yml` starts the app with a single `docker compose up` command
- [x] **DOCK-03**: `.dockerignore` excludes node_modules, .next, dev.db, .env from build context
- [ ] **DOCK-04**: SQLite database persists across container restarts via named Docker volume

### Deployment Automation

- [ ] **DEPL-01**: Entrypoint script runs `prisma migrate deploy` on every container start (idempotent)
- [ ] **DEPL-02**: Entrypoint script runs admin seed on first start (creates default admin user)
- [ ] **DEPL-03**: Entrypoint script exits with clear error if migration or seed fails
- [x] **DEPL-04**: `BETTER_AUTH_URL` reads from environment (not hardcoded) for non-localhost deployments

### Documentation

- [ ] **DOCS-01**: README includes Docker deployment section with `git clone → docker compose up` flow
- [ ] **DOCS-02**: README documents default admin credentials (`admin@depot.local` / `admin1234`)
- [ ] **DOCS-03**: README explains `NEXT_PUBLIC_APP_URL` is build-time and must be set before `docker compose build`
- [ ] **DOCS-04**: `.env.example` updated with Docker-relevant defaults and comments

### Bug Fixes

- [ ] **FIX-01**: Performance graph market value uses FX-converted values for multi-currency depots

## Future Requirements

### Deployment Enhancements

- **DEPL-05**: Docker health check endpoint for container orchestration
- **DEPL-06**: TLS/HTTPS termination via reverse proxy (nginx/Caddy)
- **DEPL-07**: Automated database backups from Docker volume

## Out of Scope

| Feature | Reason |
|---------|--------|
| Kubernetes / Helm charts | Small server deployment — Docker Compose is sufficient |
| CI/CD pipeline | Manual deployment is fine for small user group |
| Multi-container architecture (separate DB) | SQLite is embedded — no separate DB container needed |
| Docker Swarm / orchestration | Single server, single container |
| Alpine base image | `better-sqlite3` requires glibc (Debian slim) |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| DOCK-01 | Phase 22 | Pending |
| DOCK-02 | Phase 23 | Pending |
| DOCK-03 | Phase 22 | Complete |
| DOCK-04 | Phase 23 | Pending |
| DEPL-01 | Phase 22 | Pending |
| DEPL-02 | Phase 22 | Pending |
| DEPL-03 | Phase 22 | Pending |
| DEPL-04 | Phase 22 | Complete |
| DOCS-01 | Phase 23 | Pending |
| DOCS-02 | Phase 23 | Pending |
| DOCS-03 | Phase 23 | Pending |
| DOCS-04 | Phase 23 | Pending |
| FIX-01 | Phase 23 | Pending |

**Coverage:**
- v2.3 requirements: 13 total
- Mapped to phases: 13
- Unmapped: 0

---
*Requirements defined: 2026-03-12*
*Last updated: 2026-03-12 after roadmap creation*
