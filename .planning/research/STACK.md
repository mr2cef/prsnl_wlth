# Stack Research

**Domain:** Self-hosted value investor portfolio tracker (dark mode web app)
**Researched:** 2026-02-22
**Confidence:** MEDIUM — Context7 and WebSearch/WebFetch unavailable in this session; findings based on training data (cutoff August 2025) and official documentation patterns. All versions marked LOW confidence unless noted. Validate before pinning in package.json.

---

> **Tool availability note:** Context7 MCP, WebSearch, and WebFetch were all unavailable during this research session. The findings below are derived from training data (knowledge cutoff: August 2025). Version numbers are approximations — verify against npm/PyPI before use. Confidence is assigned conservatively.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Next.js | 14.x / 15.x | Full-stack web framework (frontend + API routes) | Single deployment unit, file-based routing, React Server Components for data fetching, excellent dark-mode Tailwind support; self-hosts via `next start` on Node.js — no complex infra needed. App Router makes per-page data caching trivial. [MEDIUM confidence] |
| React | 18.x | UI component library | Paired with Next.js; RSC reduces client bundle. Vast charting/component ecosystem. [HIGH confidence] |
| TypeScript | 5.x | Type safety across frontend + backend | Catches financial calculation bugs at compile time (cost basis, P&L, DCF). Strongly typed DB models via Prisma. [HIGH confidence] |
| SQLite (via better-sqlite3) | 3.45+ | Primary database | Zero-admin, single file, runs on smallest VPS. Perfect for small closed user group. No separate DB process. Survives server restarts cleanly. Switch to PostgreSQL only if concurrent writes become a problem (unlikely for <20 users). [HIGH confidence for use case fit] |
| Prisma ORM | 5.x | Database access + migrations | Schema-first ORM with TypeScript types generated automatically. Supports SQLite natively. Migration system prevents schema drift. `prisma studio` useful for debugging financial data. [MEDIUM confidence on exact version] |
| NextAuth.js (Auth.js) | 5.x (beta) / 4.x (stable) | User authentication | Credential-based auth (email+password) for closed group. Session management, CSRF protection, secure cookie handling all built in. Do NOT hand-roll auth. [MEDIUM confidence — Auth.js v5 was in beta as of Aug 2025; use v4 if v5 still unstable] |
| Tailwind CSS | 3.x | Styling + dark mode | `dark:` variant prefix makes dark-mode trivial. Card-based layouts via utility classes. No context switches between CSS files and components. Works natively with Next.js. [HIGH confidence] |
| Python (yfinance + FastAPI) | Python 3.11+, yfinance 0.2.x | Stock data fetching service | yfinance is the only reliable free source covering global exchanges (NYSE, NASDAQ, LSE, Xetra, TSX, ASX, Euronext, etc.) via Yahoo Finance scraping. Run as a sidecar microservice — Next.js API routes call it via HTTP. Isolates Python dependency hell from Node.js app. [MEDIUM confidence on coverage, LOW on rate limits] |
| FastAPI | 0.110+ | Python sidecar API framework | Lightweight, async, auto-generates OpenAPI docs. Exposes yfinance data as JSON endpoints that Next.js consumes. Minimal overhead on small server. [MEDIUM confidence] |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Recharts | 2.x | Performance charts (invested vs market value) | React-native charting library. Composable, dark-mode-friendly (theme via CSS variables). Use for the depot performance graph (line chart, area chart). Better DX than Chart.js for React. [MEDIUM confidence] |
| Tanstack Query (React Query) | 5.x | Client-side data fetching + caching | Cache stock price data client-side with configurable stale times. Prevents redundant API calls to the Python sidecar. Use for all data-fetching hooks. [MEDIUM confidence] |
| Zod | 3.x | Schema validation | Validate API request/response bodies. Use with React Hook Form for transaction entry forms. Ensures DCF inputs are numeric, dates are valid, etc. [HIGH confidence — stable, widely used] |
| React Hook Form | 7.x | Form state management | Transaction entry, DCF parameter forms. Pairs with Zod via `@hookform/resolvers`. Less re-render churn than Formik. [MEDIUM confidence] |
| bcryptjs | 2.x | Password hashing | Used by NextAuth credential provider for password comparison. Do NOT use md5/sha1. [HIGH confidence — well-established] |
| date-fns | 3.x | Date manipulation | Dividend date calculations, transaction date formatting, chart axis labels. Lighter than moment.js, tree-shakeable. [MEDIUM confidence] |
| Lucide React | 0.x (latest) | Icon library | Clean SVG icons for dark-mode UI. Works well with Tailwind. [MEDIUM confidence] |
| shadcn/ui | latest | Accessible UI component set | Copies component source into project (no npm lock-in). Built on Radix UI primitives + Tailwind. Excellent dark mode support via CSS variables. Card components, dialogs, tables all available. Not a traditional library — run `npx shadcn-ui@latest add [component]`. [MEDIUM confidence] |
| uvicorn | 0.29+ | ASGI server for FastAPI | Production server for the Python sidecar. Run with `--workers 1` on small server. [MEDIUM confidence] |
| APScheduler (Python) | 3.x | Background job scheduling | Schedule nightly stock data refresh (prices + fundamentals) to stay within rate limits. Runs inside FastAPI process. [MEDIUM confidence] |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Node.js | Runtime for Next.js | 20 LTS or 22 LTS. Use `nvm` or Docker to pin version. |
| npm / pnpm | Package manager | pnpm recommended — faster installs, disk efficient on small VPS. Use `pnpm` workspaces if monorepo. |
| Prettier + ESLint | Code formatting + linting | `eslint-config-next` included. Add `eslint-plugin-@typescript-eslint`. |
| Prisma CLI | Database migrations | `npx prisma migrate deploy` in CI/production. `npx prisma generate` regenerates types. |
| Docker Compose | Service orchestration | Run Next.js + Python sidecar as two containers. Simplest self-hosting model: `docker compose up -d`. |
| nginx | Reverse proxy | Terminate TLS, route `/api/stock/*` to Python sidecar, everything else to Next.js. Simple config, handles compression. |
| Certbot / Let's Encrypt | TLS certificates | Free TLS for self-hosted. Run `certbot --nginx` and forget. |

---

## Installation

```bash
# --- Next.js app (TypeScript + Tailwind + ESLint) ---
npx create-next-app@latest depot-cc \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir

cd depot-cc

# Core runtime dependencies
pnpm add prisma @prisma/client
pnpm add next-auth@4          # Use v4 until Auth.js v5 is fully stable
pnpm add @tanstack/react-query
pnpm add recharts
pnpm add zod react-hook-form @hookform/resolvers
pnpm add date-fns
pnpm add lucide-react
pnpm add bcryptjs
pnpm add -D @types/bcryptjs

# shadcn/ui setup (interactive CLI, copies component source)
npx shadcn-ui@latest init
# Then add components as needed:
# npx shadcn-ui@latest add card table dialog form input button badge

# Prisma setup
npx prisma init --datasource-provider sqlite

# --- Python sidecar ---
python3 -m venv .venv
source .venv/bin/activate
pip install fastapi uvicorn yfinance apscheduler httpx
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Next.js (App Router) | SvelteKit | If team strongly prefers Svelte syntax; SvelteKit is excellent for small apps but has a smaller charting/component ecosystem than React. Switch if Svelte is already a team skill. |
| Next.js (App Router) | Remix | Remix is strong for form-heavy apps; no advantage for a data-visualization-heavy portfolio tracker. |
| SQLite + Prisma | PostgreSQL + Prisma | Switch if concurrent writes cause locking issues (unlikely under 20 users), or if you want pg-specific features like `jsonb`. Zero config change — just update `DATABASE_URL` and Prisma provider. |
| NextAuth.js v4 | Lucia Auth | Lucia gives more control; useful if you want passkey support later. More boilerplate upfront. |
| NextAuth.js v4 | Custom JWT auth | NEVER — do not hand-roll session/JWT handling. Too many security pitfalls. |
| Recharts | Chart.js + react-chartjs-2 | Chart.js has more chart types; Recharts is simpler to compose in React. Either works. |
| Recharts | TradingView Lightweight Charts | Best-in-class for financial charts (candlesticks, OHLCV); overkill for simple invested-vs-market-value line charts. Consider if adding candlestick views later. |
| Python sidecar (yfinance) | Alpha Vantage (free tier) | Alpha Vantage free tier: 25 calls/day, US + some global — insufficient for a multi-stock tracker. Only viable if combined with caching and very few watched stocks. |
| Python sidecar (yfinance) | Financial Modeling Prep (free) | FMP free tier: 250 calls/day, limited to US exchanges on free plan. Not suitable for global exchange requirement. |
| Python sidecar (yfinance) | Open Figi / OpenBB | OpenBB is a full terminal, not an API. FIGI is an identifier standard, not price data. |
| FastAPI | Flask | Flask is simpler but lacks async support. FastAPI handles concurrent stock API calls better. |
| APScheduler | Celery + Redis | Celery requires Redis broker — overkill for small server with simple nightly refresh. APScheduler runs in-process. |
| Docker Compose | systemd services | Systemd works fine; Docker Compose is cleaner for two-service setup (Next.js + Python). |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Alpha Vantage (free tier) | 25 API calls/day limit — a single portfolio refresh exhausts this | yfinance (unlimited, scrape-based) |
| Financial Modeling Prep (free tier) | 250 calls/day, US exchanges only on free plan — fails global exchange requirement | yfinance |
| Polygon.io (free tier) | US only on free plan, 5 API calls/min | yfinance |
| Custom JWT auth / hand-rolled sessions | Subtle security bugs: missing CSRF protection, weak secret rotation, insecure cookie flags | NextAuth.js v4 |
| moment.js | 300KB bundle weight, deprecated/unmaintained | date-fns (tree-shakeable) |
| Redux / Zustand for server state | Reinvents what Tanstack Query already does for async server data | Tanstack Query |
| Formik | More boilerplate and heavier than React Hook Form | React Hook Form + Zod |
| Real-time WebSocket price feed | Out of scope per PROJECT.md; streaming requires paid data sources anyway | Scheduled nightly/hourly refresh with APScheduler |
| MongoDB | Document DB adds complexity with no benefit for relational financial data (transactions → holdings → dividends) | SQLite / PostgreSQL via Prisma |
| Heroku / Render / Vercel | Paid/cloud hosting contradicts self-hosted constraint; Vercel's SQLite support is also limited | Docker Compose on own VPS |
| Separate Express.js backend | Creates two Node.js processes; Next.js API routes handle backend cleanly | Next.js API routes / Route Handlers |
| next-themes alone for dark mode | Requires Tailwind `darkMode: 'class'` config — pair together | Tailwind dark mode + next-themes for toggle persistence |

---

## Stack Patterns by Variant

**If hosting on a 1 vCPU / 1GB RAM VPS:**
- Use SQLite (not PostgreSQL) — eliminates DB process overhead
- Run Python sidecar with `--workers 1` uvicorn
- Set Next.js `--max-old-space-size=512` in start script
- Use APScheduler for background jobs (no Celery/Redis)
- Cache aggressively: yfinance data refreshed nightly, not on every request

**If team is Python-first:**
- Consider Django + Django REST Framework + HTMX instead of Next.js
- Eliminates the Node.js + Python split
- Trade-off: React charting ecosystem is richer; HTMX charts require more work

**If adding candlestick / OHLCV charts later (value investing extension):**
- Add TradingView Lightweight Charts (`lightweight-charts` npm package, Apache 2.0)
- It coexists with Recharts — use Recharts for portfolio performance, Lightweight Charts for stock price history

**If global coverage proves insufficient with yfinance:**
- Add Open Exchange Rates for FX conversion (free tier: 1000 req/month)
- Add Stooq as fallback data source (free, global, CSV-based, no API key needed)
- Stooq covers European exchanges well; use as yfinance fallback for specific tickers

---

## Stock Data API — Detailed Assessment

This is the highest-risk decision for global exchange coverage. Confidence: MEDIUM (based on training data, verify current status).

### yfinance (Recommended)

**Coverage:** Yahoo Finance backend — NYSE, NASDAQ, LSE (London), Xetra (Frankfurt), Euronext (Paris, Amsterdam, Brussels), TSX (Toronto), ASX (Australia), NSE/BSE (India), TSE (Tokyo), HKEX (Hong Kong), and 50+ more exchanges.

**Ticker format:** Append exchange suffix: `ASML.AS` (Euronext), `SAP.DE` (Xetra), `RY.TO` (TSX), `BHP.AX` (ASX).

**Data available:**
- Historical OHLCV prices (daily, weekly, monthly — adjustable)
- Current/delayed price
- Fundamentals: P/E, P/B, EV/EBITDA, Debt/Equity, market cap, revenue
- Dividend history and upcoming ex-dividend dates
- Company info (sector, industry, description)
- Balance sheet, income statement, cash flow (for DCF inputs)

**Rate limits:** Not officially documented (scraping-based). Community practice:
- Batch requests: `yfinance.download(['AAPL', 'SAP.DE', 'RY.TO'], period='1y')` for efficient batching
- Add 1–2 second delays between individual ticker info calls
- Nightly refresh (not real-time) avoids rate limiting entirely
- Use `yfinance.Ticker.fast_info` for lightweight price checks

**Reliability note:** Yahoo Finance occasionally blocks IPs or changes internal APIs. yfinance maintainers update the library when this happens. Pin to a specific version and update after testing. [LOW confidence on long-term stability]

**Alternative: Stooq**

- Free, no API key, CSV download
- Strong European exchange coverage
- Less reliable for fundamentals (price history only)
- Use as fallback when yfinance returns empty data for European tickers

### DCF Calculation

DCF (Discounted Cash Flow) is computed server-side in Python, not via a third-party API.

**Inputs from yfinance:**
- Free Cash Flow (FCF) — from cash flow statement
- Revenue growth rate — from income statement history
- WACC approximation: use 10-year treasury rate + equity risk premium (hardcode or fetch from FRED API — free, no key needed for basic rates)

**Formula (server-side Python):**
```python
def dcf_intrinsic_value(fcf, growth_rate, terminal_growth, wacc, years=10):
    """
    Two-stage DCF: explicit forecast period + terminal value.
    All parameters user-adjustable (stored in DB per user per stock).
    """
    pv_fcfs = sum(
        fcf * (1 + growth_rate) ** t / (1 + wacc) ** t
        for t in range(1, years + 1)
    )
    terminal_fcf = fcf * (1 + growth_rate) ** years
    terminal_value = terminal_fcf * (1 + terminal_growth) / (wacc - terminal_growth)
    pv_terminal = terminal_value / (1 + wacc) ** years
    return pv_fcfs + pv_terminal
```

User-adjustable params: `growth_rate`, `terminal_growth`, `wacc`, `years`. Store user overrides in a `dcf_assumptions` table keyed by (user_id, ticker).

---

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| Next.js 14.x | React 18.x | Stable combination. App Router is production-ready. |
| Next.js 15.x | React 19.x | React 19 was stabilizing as of Aug 2025 — if on 15.x, verify React 19 compatibility of all deps |
| NextAuth v4 | Next.js 14.x | Well-tested. If upgrading to Next.js 15, check Auth.js v5 migration guide |
| Auth.js v5 | Next.js 14/15 | Beta as of Aug 2025 — API was still changing. Safer to use NextAuth v4 for v1.0. |
| Prisma 5.x | SQLite 3.x | Fully supported. `datasource db { provider = "sqlite" }` |
| Recharts 2.x | React 18.x | Compatible. Recharts 3.x was in alpha — use 2.x for stability. |
| Tanstack Query 5.x | React 18.x | Breaking changes from v4 — follow v5 migration guide if upgrading |
| shadcn/ui | Next.js 14/15, Tailwind 3.x | Verify Tailwind 4.x compatibility if Tailwind 4 is used (breaking changes) |
| Tailwind 3.x | Next.js 14/15 | Stable. Tailwind 4.x has different config model — stick with 3.x for v1.0 |
| yfinance 0.2.x | Python 3.9–3.12 | Python 3.11 recommended for performance |
| FastAPI 0.110+ | Python 3.8+ | Use Python 3.11+ for `asyncio` improvements |

---

## Architecture Integration Notes

### Two-Service Architecture

```
[Browser]
    ↓ HTTPS
[nginx] → /  → [Next.js :3000]        # UI + API routes
        → /stock-api/ → [FastAPI :8000]  # Python stock data sidecar
```

Next.js API routes call the Python sidecar internally (server-to-server, not exposed to browser directly). The browser only talks to Next.js.

### Data Flow for Stock KPIs

```
Nightly (APScheduler):
  yfinance.Ticker(symbol).info → FastAPI endpoint → stored in SQLite stock_data table

On page load:
  Browser → Next.js Route Handler → SQLite (cached fundamentals)
  Next.js Route Handler → SQLite (user transactions + holdings)
  → compute P&L, cost basis server-side → return to client
  Browser renders Recharts graph from data
```

### Dark Mode Integration

```
Tailwind config: darkMode: 'class'
next-themes: ThemeProvider wraps app, sets 'dark' class on <html>
shadcn/ui: uses CSS variables (--background, --foreground) that flip with dark class
Recharts: pass stroke/fill via CSS variables or explicit dark palette (#1e293b background, etc.)
```

---

## What NOT to Add (Overkill for This Scale)

| Technology | Why Overkill | Scale It Makes Sense |
|------------|-------------|---------------------|
| Redis | No shared cache needed between processes; APScheduler handles scheduling | 100+ concurrent users with session caching needs |
| Celery | APScheduler in-process is sufficient for nightly refresh | Complex multi-step async workflows at scale |
| Kubernetes / k8s | Two containers, one server — Docker Compose is the right tool | Multi-node deployment, auto-scaling |
| GraphQL | REST API routes are sufficient; GraphQL adds schema complexity | Large teams building many clients against one API |
| Elasticsearch | Full-text ticker search via SQLite FTS5 is sufficient | Millions of documents |
| tRPC | Adds type-safe RPC between Next.js frontend + backend; valuable but overkill given the project scale — Zod-validated REST is simpler | Larger Next.js monorepos with many typed endpoints |
| Microservices beyond 2 | One Node.js app + one Python sidecar is the right split | Enterprise-scale distributed systems |
| Websockets / real-time | Out of scope per PROJECT.md; value investing doesn't need tick data | Trading apps needing live prices |
| SWR | Tanstack Query is more capable; choose one data-fetching library | N/A — just use Tanstack Query |

---

## Sources

### Primary — Training data (knowledge cutoff August 2025)
- Next.js documentation patterns — MEDIUM confidence
- Prisma ORM documentation — MEDIUM confidence
- NextAuth.js v4 documentation — MEDIUM confidence
- yfinance GitHub README (ranaroussi/yfinance) — MEDIUM confidence on coverage, LOW on rate limits
- Tailwind CSS documentation — HIGH confidence (very stable)
- Recharts documentation — MEDIUM confidence
- Tanstack Query v5 documentation — MEDIUM confidence
- shadcn/ui documentation — MEDIUM confidence

### Gaps to Verify (before implementation)
- yfinance current rate limit behavior and IP blocking status (verify with a small test script against your target exchanges)
- Auth.js v5 stability status — check https://authjs.dev/getting-started (may now be stable in Feb 2026)
- Recharts v3 stability — check https://recharts.org/en-US (may be stable now)
- Tailwind v4 release status — if released and stable, review breaking changes before adopting
- FastAPI current version — check https://fastapi.tiangolo.com

### Alternative Free Data Sources (verify coverage before relying on)
- Stooq (stooq.com) — CSV download, European exchanges, no key needed — LOW confidence on reliability
- FRED API (fred.stlouisfed.org) — US Federal Reserve economic data, free, useful for treasury rate in DCF — HIGH confidence (stable government API)

---

## Open Questions

1. **yfinance IP blocking risk**
   - What we know: yfinance scrapes Yahoo Finance; Yahoo occasionally rate-limits or blocks
   - What's unclear: Current blocking behavior in Feb 2026; whether residential vs. VPS IPs are treated differently
   - Recommendation: Test yfinance against your 20 most-used tickers from your server IP before committing. Have Stooq as documented fallback.

2. **Auth.js v5 vs NextAuth v4**
   - What we know: Auth.js v5 was in beta as of Aug 2025 with API changes
   - What's unclear: Whether v5 is now stable (Feb 2026)
   - Recommendation: Check https://authjs.dev — if v5 is stable, use it (cleaner API). If still beta, use v4 (rock solid).

3. **Tailwind v4 compatibility with shadcn/ui**
   - What we know: Tailwind 4 released with different config model (no tailwind.config.js)
   - What's unclear: shadcn/ui compatibility with Tailwind 4 as of Feb 2026
   - Recommendation: Check shadcn/ui changelog. If Tailwind 4 + shadcn/ui are confirmed compatible, adopt Tailwind 4. Otherwise stay on Tailwind 3.

4. **Recharts v3 stability**
   - What we know: Recharts 3.x was in alpha as of Aug 2025
   - What's unclear: Whether v3 is stable and what changed from v2
   - Recommendation: Use v2 unless v3 is confirmed stable in release notes.

5. **DCF data quality for non-US stocks**
   - What we know: yfinance fundamentals are more complete for US stocks; European/Asian stocks may have incomplete cash flow data
   - What's unclear: Which exchanges have reliable FCF data in yfinance
   - Recommendation: Build DCF UI to gracefully handle missing inputs — show "data unavailable" and allow full manual entry for stocks where yfinance returns empty fundamentals.

---

*Stack research for: Depot Manager — self-hosted value investor portfolio tracker*
*Researched: 2026-02-22*
*Knowledge base: Training data (cutoff August 2025) — verify versions before implementation*
