# Architecture Research

**Domain:** Self-hosted value-investor portfolio tracker (web app)
**Researched:** 2026-02-22
**Confidence:** MEDIUM (web search unavailable; based on training knowledge + official API docs from memory — flag critical claims for pre-build validation)

---

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (SPA/SSR)                        │
│  ┌────────────┐  ┌─────────────┐  ┌──────────┐  ┌──────────┐   │
│  │  Auth UI   │  │  Depot UI   │  │  KPI UI  │  │  DCF UI  │   │
│  └─────┬──────┘  └──────┬──────┘  └────┬─────┘  └────┬─────┘   │
└────────┼────────────────┼──────────────┼──────────────┼─────────┘
         │  HTTPS / REST (JSON)           │              │
┌────────┼────────────────┼──────────────┼──────────────┼─────────┐
│                     API Layer (FastAPI)                          │
│  ┌────────────┐  ┌──────────────┐  ┌──────────────────────────┐ │
│  │  Auth      │  │  Portfolio   │  │  Market Data             │ │
│  │  Router    │  │  Router      │  │  Router                  │ │
│  └─────┬──────┘  └──────┬───────┘  └────────────┬─────────────┘ │
│        │                │                        │               │
│  ┌─────┴────────────────┴────────────────────────┴────────────┐  │
│  │                    Service Layer                            │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │  │
│  │  │  Auth    │  │  P&L     │  │  Stock   │  │  DCF     │   │  │
│  │  │  Service │  │  Engine  │  │  Service │  │  Service │   │  │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │  │
│  └─────────────────────────┬───────────────────────────────────┘  │
└───────────────────────────┼─────────────────────────────────────┘
                            │
┌───────────────────────────┼─────────────────────────────────────┐
│                    Data Layer                                    │
│  ┌──────────────────┐     │     ┌──────────────────────────┐    │
│  │  PostgreSQL       │◄────┤────►│  Redis / SQLite cache    │    │
│  │  (primary store)  │     │     │  (market data TTL cache) │    │
│  └──────────────────┘     │     └──────────────────────────┘    │
└───────────────────────────┼─────────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────────┐
│                    External Data Sources                         │
│  ┌─────────────┐  ┌──────────────────┐  ┌─────────────────┐    │
│  │  yfinance   │  │  Alpha Vantage   │  │  Open Figi /    │    │
│  │  (primary)  │  │  (fallback/KPIs) │  │  FMP free tier  │    │
│  └─────────────┘  └──────────────────┘  └─────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

### Architecture Decision: Monolith First

**Verdict:** Integrated monolith (single Python backend + single-page frontend), NOT microservices.

**Rationale:**
- Small trusted user group (<20 people) — scale is not a concern
- Single server deployment — no container orchestration overhead
- Simpler ops: one process, one database, one deployment unit
- Value investor data is read-heavy with low write frequency — no queue/worker needed beyond simple background tasks
- Can extract services later if needed; premature splitting is the common mistake at this scale

**Pattern:** Backend-for-Frontend (BFF) Monolith

```
FastAPI backend (Python)
  ├── serves REST API consumed by SPA
  ├── owns all business logic (P&L, DCF, caching)
  └── scheduled background tasks (yfinance polling)

Vue 3 / React SPA (served as static files by FastAPI or nginx)
  ├── dark mode, card-based UI
  └── communicates via REST only
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Auth Router | Login, register, session management | FastAPI + python-jose JWT |
| Portfolio Router | CRUD for depots, transactions, holdings | FastAPI routes |
| Market Data Router | Stock price, fundamentals, dividends endpoints | FastAPI + cache check |
| P&L Engine | Cost basis, unrealized/realized P&L, performance timeseries | Pure Python service |
| Stock Service | Fetch from APIs, normalize, cache | yfinance + cache layer |
| DCF Service | Compute intrinsic value from inputs, support user overrides | Pure Python service |
| Cache Layer | TTL-keyed market data store, rate limit guard | Redis or SQLite-backed |
| Scheduler | Periodic price refresh during market hours | APScheduler or Celery Beat |

---

## Recommended Project Structure

```
depot_cc/
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI app factory, lifespan
│   │   ├── config.py             # Settings (env vars, Pydantic BaseSettings)
│   │   ├── database.py           # SQLAlchemy engine, session factory
│   │   ├── models/               # SQLAlchemy ORM models
│   │   │   ├── user.py
│   │   │   ├── depot.py
│   │   │   ├── transaction.py
│   │   │   ├── stock.py
│   │   │   ├── watchlist.py
│   │   │   └── dividend.py
│   │   ├── schemas/              # Pydantic request/response schemas
│   │   │   ├── auth.py
│   │   │   ├── depot.py
│   │   │   ├── transaction.py
│   │   │   ├── stock.py
│   │   │   └── dcf.py
│   │   ├── routers/              # FastAPI APIRouter per domain
│   │   │   ├── auth.py
│   │   │   ├── depots.py
│   │   │   ├── transactions.py
│   │   │   ├── stocks.py
│   │   │   ├── watchlist.py
│   │   │   └── dividends.py
│   │   ├── services/             # Business logic, no HTTP concerns
│   │   │   ├── auth_service.py
│   │   │   ├── pnl_engine.py
│   │   │   ├── stock_service.py
│   │   │   ├── dcf_service.py
│   │   │   └── dividend_service.py
│   │   ├── cache/                # Cache abstraction
│   │   │   ├── cache.py          # CacheClient interface
│   │   │   └── redis_cache.py    # Redis impl (swap to SQLite for small deploy)
│   │   └── tasks/                # Background jobs
│   │       └── price_refresh.py  # APScheduler task
│   ├── migrations/               # Alembic migrations
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/           # Reusable UI components
│   │   │   ├── charts/
│   │   │   └── cards/
│   │   ├── views/                # Page-level views
│   │   │   ├── DepotView.vue
│   │   │   ├── StockView.vue
│   │   │   └── WatchlistView.vue
│   │   ├── stores/               # Pinia stores (or Redux slices)
│   │   ├── api/                  # API client functions
│   │   └── types/                # TypeScript types matching backend schemas
│   ├── public/
│   └── package.json
├── docker-compose.yml            # Self-hosted deploy
└── .env.example
```

### Structure Rationale

- **`models/` vs `schemas/`:** ORM models are DB representation; Pydantic schemas are the API contract. Separating avoids coupling.
- **`services/`:** All business logic lives here, not in routers. Routers are thin HTTP adapters. Makes P&L and DCF testable without HTTP.
- **`cache/`:** Abstraction behind an interface allows swapping Redis for SQLite in very small deploys.
- **`tasks/`:** Isolates scheduler concerns. Can run inline with APScheduler (no separate worker) for small deployments.

---

## Database Schema

### Core Tables

```sql
-- Users
users
  id            UUID PRIMARY KEY
  email         TEXT UNIQUE NOT NULL
  password_hash TEXT NOT NULL
  display_name  TEXT
  created_at    TIMESTAMP

-- Depots (portfolios)
depots
  id            UUID PRIMARY KEY
  owner_id      UUID REFERENCES users(id)
  name          TEXT NOT NULL
  description   TEXT
  is_public     BOOLEAN DEFAULT FALSE
  currency      TEXT DEFAULT 'EUR'   -- base currency for display
  created_at    TIMESTAMP

-- Stock master (cached metadata)
stocks
  ticker        TEXT PRIMARY KEY     -- e.g. "AAPL", "SAP.DE"
  exchange      TEXT                 -- e.g. "XETRA", "NYSE"
  name          TEXT
  currency      TEXT
  sector        TEXT
  industry      TEXT
  last_updated  TIMESTAMP

-- Transaction log (append-only, never update)
transactions
  id            UUID PRIMARY KEY
  depot_id      UUID REFERENCES depots(id)
  ticker        TEXT REFERENCES stocks(ticker)
  type          TEXT CHECK(type IN ('BUY','SELL','DIVIDEND','SPLIT','TRANSFER'))
  date          DATE NOT NULL
  quantity      DECIMAL(18,8) NOT NULL
  price         DECIMAL(18,4) NOT NULL   -- price per share in transaction currency
  fees          DECIMAL(18,4) DEFAULT 0
  currency      TEXT NOT NULL
  fx_rate       DECIMAL(18,6) DEFAULT 1  -- to depot base currency
  notes         TEXT
  created_at    TIMESTAMP

-- Market data cache (prices)
price_cache
  ticker        TEXT
  date          DATE
  open          DECIMAL(18,4)
  high          DECIMAL(18,4)
  low           DECIMAL(18,4)
  close         DECIMAL(18,4)
  volume        BIGINT
  currency      TEXT
  PRIMARY KEY (ticker, date)

-- Fundamentals cache
fundamentals_cache
  ticker        TEXT PRIMARY KEY
  pe_ratio      DECIMAL(10,4)
  pb_ratio      DECIMAL(10,4)
  ev_ebitda     DECIMAL(10,4)
  debt_equity   DECIMAL(10,4)
  dividend_yield DECIMAL(10,4)
  eps           DECIMAL(10,4)
  revenue       BIGINT
  free_cash_flow BIGINT
  market_cap    BIGINT
  fetched_at    TIMESTAMP

-- Dividends (historical received + announced upcoming)
dividends
  ticker        TEXT
  ex_date       DATE
  pay_date      DATE
  amount        DECIMAL(18,6)
  currency      TEXT
  source        TEXT   -- 'received' | 'announced'
  PRIMARY KEY (ticker, ex_date)

-- Watchlist
watchlist_entries
  id            UUID PRIMARY KEY
  user_id       UUID REFERENCES users(id)
  ticker        TEXT REFERENCES stocks(ticker)
  notes         TEXT
  added_at      TIMESTAMP

-- Watchlist tags (many-to-many)
tags
  id            UUID PRIMARY KEY
  user_id       UUID REFERENCES users(id)
  name          TEXT
  UNIQUE (user_id, name)

watchlist_tags
  entry_id      UUID REFERENCES watchlist_entries(id)
  tag_id        UUID REFERENCES tags(id)
  PRIMARY KEY (entry_id, tag_id)

-- DCF assumptions (user-saved overrides)
dcf_overrides
  id            UUID PRIMARY KEY
  user_id       UUID REFERENCES users(id)
  ticker        TEXT
  growth_rate_1 DECIMAL(8,4)    -- near-term growth rate
  growth_rate_2 DECIMAL(8,4)    -- terminal growth rate
  discount_rate DECIMAL(8,4)    -- WACC
  projection_years INTEGER
  notes         TEXT
  updated_at    TIMESTAMP
  UNIQUE (user_id, ticker)
```

### Schema Design Decisions

**Transaction log is append-only (event sourcing lite):**
- Never mutate past transactions. Apply corrections via new CORRECTION entries.
- P&L, holdings, cost basis are always derived by replaying the transaction log.
- This means historical performance at any past date is always replayable.
- CRITICAL: Do NOT store "current holdings quantity" as a separate mutable field.

**`price_cache` is a proper table, not a key-value blob:**
- Allows SQL queries for date ranges (needed for performance graphs).
- Index on `(ticker, date)` for fast range scans.

**`fundamentals_cache` is a single row per ticker:**
- Value investors only need the latest fundamentals, not historical.
- TTL managed in application code (check `fetched_at` before deciding to re-fetch).

---

## Architectural Patterns

### Pattern 1: Transaction Log P&L Engine

**What:** Holdings and P&L are computed by replaying the append-only transaction log, never stored as mutable state.

**When to use:** Always — this is the core invariant of the system.

**Trade-offs:** Slightly more computation per request, but correctness is guaranteed. For the expected scale (<50 stocks per depot, <10K transactions ever), this computation is fast enough to do synchronously per request. No need for materialized views or background aggregation at this scale.

**Example:**
```python
# services/pnl_engine.py
from decimal import Decimal
from collections import defaultdict
from dataclasses import dataclass, field
from typing import List

@dataclass
class Position:
    ticker: str
    quantity: Decimal = Decimal("0")
    total_cost: Decimal = Decimal("0")  # in depot base currency
    realized_pnl: Decimal = Decimal("0")

def compute_holdings(transactions: List[Transaction]) -> dict[str, Position]:
    """Replay transaction log to derive current positions."""
    positions: dict[str, Position] = defaultdict(lambda: Position(ticker=""))

    for tx in sorted(transactions, key=lambda t: t.date):
        cost_in_base = tx.quantity * tx.price * tx.fx_rate + tx.fees
        pos = positions[tx.ticker]
        pos.ticker = tx.ticker

        if tx.type == "BUY":
            pos.quantity += tx.quantity
            pos.total_cost += cost_in_base

        elif tx.type == "SELL":
            if pos.quantity > 0:
                avg_cost = pos.total_cost / pos.quantity
                pos.realized_pnl += (tx.price * tx.fx_rate - avg_cost) * tx.quantity
                pos.total_cost -= avg_cost * tx.quantity
                pos.quantity -= tx.quantity

    return positions

def compute_pnl(positions: dict, current_prices: dict) -> dict:
    """Add unrealized P&L by joining positions with current market prices."""
    result = {}
    for ticker, pos in positions.items():
        if pos.quantity <= 0:
            continue
        price = current_prices.get(ticker, Decimal("0"))
        avg_cost = pos.total_cost / pos.quantity if pos.quantity else Decimal("0")
        unrealized = (price - avg_cost) * pos.quantity
        result[ticker] = {
            "quantity": pos.quantity,
            "avg_cost": avg_cost,
            "current_price": price,
            "unrealized_pnl": unrealized,
            "realized_pnl": pos.realized_pnl,
            "market_value": price * pos.quantity,
        }
    return result
```

### Pattern 2: Layered Stock Data Caching

**What:** Three-tier caching strategy that guards against free API rate limits.

**When to use:** For every call to yfinance or any external stock data API.

**Trade-offs:** Adds complexity vs. direct API calls. Required because yfinance is unofficial/undocumented and can be throttled; value investing use case tolerates stale data (EOD is fine).

**Tiers:**
1. **In-memory (process-level):** Very short TTL (1-5 minutes) for repeated requests within the same session
2. **Database cache (`price_cache`, `fundamentals_cache`):** Medium TTL (prices: 15 min during market hours, 24h after close; fundamentals: 24-72h)
3. **External API call:** Only on cache miss after TTL expiry

**Example:**
```python
# services/stock_service.py
from datetime import datetime, timedelta
import yfinance as yf
from functools import lru_cache

FUNDAMENTALS_TTL_HOURS = 24
PRICE_TTL_MINUTES = 15

async def get_fundamentals(ticker: str, db: Session) -> FundamentalsData:
    # Check DB cache first
    cached = db.query(FundamentalsCache).filter_by(ticker=ticker).first()
    if cached and _is_fresh(cached.fetched_at, hours=FUNDAMENTALS_TTL_HOURS):
        return FundamentalsData.from_orm(cached)

    # Cache miss — fetch from yfinance
    data = _fetch_from_yfinance(ticker)
    _upsert_fundamentals_cache(db, ticker, data)
    return data

def _is_fresh(fetched_at: datetime, hours: int) -> bool:
    return datetime.utcnow() - fetched_at < timedelta(hours=hours)
```

### Pattern 3: Performance Graph via Historical Price Join

**What:** Performance graph (invested capital vs. market value over time) is computed by joining the transaction log with historical prices from `price_cache`.

**When to use:** For the depot performance chart endpoint.

**Trade-offs:** Requires historical OHLCV data to be in `price_cache`. Trigger a background fetch of historical prices when a new ticker is first added to a depot (one-time backfill per ticker).

**Example data flow:**
```
1. User opens depot performance chart
2. Backend: compute daily invested capital from transactions
   (on each date, sum qty * avg_cost for all open positions)
3. Backend: for each date, look up close price from price_cache
4. If price_cache missing dates → trigger yfinance historical fetch → store in price_cache
5. Join invested_capital[date] with market_value[date] = sum(qty * close_price)
6. Return timeseries to frontend for chart rendering
```

### Pattern 4: DCF Calculator — Separation of Concerns

**What:** DCF inputs come from two sources: auto-populated from fundamentals data and user-saved overrides. The DCF service merges both with user overrides taking priority.

**When to use:** Whenever rendering the DCF view for a stock.

**Trade-offs:** Storing user overrides per (user, ticker) means the DCF assumptions are personal, not shared — correct for value investors who use their own margin-of-safety assumptions.

**Example:**
```python
# services/dcf_service.py
from decimal import Decimal

def compute_dcf(
    free_cash_flow: Decimal,
    shares_outstanding: int,
    growth_rate_1: Decimal,   # years 1-5
    growth_rate_2: Decimal,   # years 6-10 (transition)
    terminal_rate: Decimal,   # perpetual growth
    discount_rate: Decimal,   # WACC
    projection_years: int = 10,
) -> dict:
    """Simple two-stage DCF model. Returns intrinsic value per share."""
    pv = Decimal("0")
    cf = free_cash_flow

    for year in range(1, projection_years + 1):
        rate = growth_rate_1 if year <= 5 else growth_rate_2
        cf = cf * (1 + rate)
        pv += cf / ((1 + discount_rate) ** year)

    # Terminal value (Gordon Growth Model)
    terminal_value = cf * (1 + terminal_rate) / (discount_rate - terminal_rate)
    pv_terminal = terminal_value / ((1 + discount_rate) ** projection_years)

    intrinsic_value_per_share = (pv + pv_terminal) / shares_outstanding
    return {
        "intrinsic_value": intrinsic_value_per_share,
        "margin_of_safety_50": intrinsic_value_per_share * Decimal("0.5"),
        "margin_of_safety_30": intrinsic_value_per_share * Decimal("0.7"),
    }

def merge_dcf_inputs(fundamentals: FundamentalsData, overrides: DcfOverrides | None) -> dict:
    """User overrides always win. Fundamentals fill the rest."""
    defaults = {
        "free_cash_flow": fundamentals.free_cash_flow,
        "growth_rate_1": Decimal("0.10"),   # 10% fallback
        "growth_rate_2": Decimal("0.05"),
        "terminal_rate": Decimal("0.025"),
        "discount_rate": Decimal("0.10"),
        "projection_years": 10,
    }
    if overrides:
        for field in ["growth_rate_1", "growth_rate_2", "terminal_rate", "discount_rate", "projection_years"]:
            if getattr(overrides, field, None) is not None:
                defaults[field] = getattr(overrides, field)
    return defaults
```

---

## Data Flow

### Request Flow: View Depot Holdings

```
User opens depot page
    ↓
GET /api/depots/{id}/holdings
    ↓
Auth middleware: validate JWT → extract user_id
    ↓
Depot router: check depot.is_public OR depot.owner_id == user_id
    ↓
Portfolio service:
  1. Load transactions for depot from DB
  2. replay → compute positions dict
  3. For each ticker in positions:
     a. Check price_cache (DB) → fresh? use it
     b. Stale/missing? → call yfinance → store in cache → use it
  4. Compute P&L per position
  5. Return holdings response
    ↓
Frontend: render cards with P&L, percentage gain, market value
```

### Request Flow: Stock KPI View

```
User navigates to stock detail
    ↓
GET /api/stocks/{ticker}/kpis
    ↓
Stock service:
  1. Check fundamentals_cache (fetched_at < 24h ago?) → use it
  2. Miss → fetch from yfinance .info dict → parse KPIs → store in cache
  3. Return P/E, P/B, EV/EBITDA, D/E, Dividend Yield
    ↓
DCF service:
  1. Load user's dcf_overrides for this ticker
  2. Merge with fundamentals (FCF, shares outstanding)
  3. Compute intrinsic value
  4. Return intrinsic value + margin of safety levels
    ↓
Frontend: render KPI cards + DCF calculator (editable inputs → live recalculation)
```

### Request Flow: Performance Graph

```
User opens depot chart tab
    ↓
GET /api/depots/{id}/performance?from=2023-01-01
    ↓
Service:
  1. Load all transactions for depot
  2. Build daily invested_capital timeseries from transaction log
  3. Collect unique tickers in depot
  4. For each ticker: ensure price_cache has daily closes for date range
     - Missing dates? → yfinance.download(ticker, start, end) → batch insert price_cache
  5. For each date in range:
     a. Compute holdings quantity on that date (replay transactions up to date)
     b. Look up close price from price_cache
     c. market_value[date] = sum(qty * close_price) for all holdings
  6. Return { dates[], invested_capital[], market_value[] }
    ↓
Frontend: render line chart (e.g., Chart.js or Recharts/ECharts)
```

### Stock Data Caching Strategy

```
External API Calls                 Cache Layer                   Consumers
─────────────────                  ─────────────                 ─────────
yfinance (primary)   ──────────►  price_cache (DB)    ────────► P&L Engine
  - Real-time/EOD                  TTL: 15min (hours)            Perf Graph
  - Historical OHLCV               TTL: 24h (after close)
  - Dividends

yfinance .info       ──────────►  fundamentals_cache  ────────► KPI View
  - P/E, P/B, etc.                 TTL: 24h                      DCF Service
  - FCF, shares outstanding

Alpha Vantage        ──────────►  fundamentals_cache  ────────► KPI View
  (fallback if                     (merged/overwritten)
   yfinance .info fails)

Rate limit guard:
  - Track last_fetch per ticker in cache
  - Never re-fetch from API if TTL not expired
  - Batch fetches in background task (not per-user-request)
  - Stagger requests: 1 ticker/second for yfinance
```

**Free API Constraints (MEDIUM confidence — validate before building):**

| API | Rate Limit | Coverage | Best For |
|-----|-----------|----------|---------|
| yfinance | Unofficial; ~2000 req/hour estimated; may be throttled | Global (Yahoo Finance backend) | Prices, OHLCV, basic fundamentals |
| Alpha Vantage free | 25 requests/day (as of 2024) | US-heavy, some international | Fundamentals, earnings |
| FMP free tier | 250 requests/day | Global | Income statement, DCF inputs |
| Open Figi | Identifier mapping | Global | Ticker → ISIN → exchange mapping |

**Recommendation:** Use yfinance as primary source. Its `.info` dict provides P/E, P/B, dividends, EPS, market cap, free cash flow. Fall back to Alpha Vantage or FMP free tier for tickers where yfinance fundamentals are sparse. Cache aggressively (24h+ for fundamentals). Never fetch on every page load.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| yfinance | Python library, sync call wrapped in asyncio.run_in_executor | No HTTP auth needed; unofficial API; may break |
| Alpha Vantage | REST API with API key | Free: 25 req/day — use only as fallback |
| FMP free tier | REST API with API key | Free: 250 req/day — use only for DCF inputs |
| Redis | redis-py async client | Optional — SQLite-backed cache works for small deploy |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Router → Service | Direct function call (DI via FastAPI Depends) | Routers must NOT contain business logic |
| Service → Cache | Async DB query (SQLAlchemy async session) | Cache miss triggers external API call |
| Service → External API | Sync yfinance calls wrapped in executor | yfinance is not async-native |
| Frontend → Backend | REST JSON over HTTPS | No WebSocket needed (no real-time pricing) |
| Scheduler → Service | Direct call from APScheduler task | Background price refresh shares same DB session |

---

## Build Order (Dependency Graph)

Build in this sequence — each phase unlocks the next:

```
Phase 1: Foundation
  ├── Database schema + migrations (Alembic)
  ├── User auth (register, login, JWT)
  └── Basic FastAPI skeleton + CORS + .env config

Phase 2: Depot + Transaction Core
  ├── Depot CRUD (create, list, toggle public/private)
  ├── Transaction log endpoints (add buy/sell)
  └── P&L engine (compute holdings from transactions)
      Depends on: Phase 1

Phase 3: Stock Data + Caching
  ├── yfinance integration + price_cache
  ├── fundamentals_cache + KPI extraction
  └── Background refresh scheduler (APScheduler)
      Depends on: Phase 1 (DB)

Phase 4: KPIs + DCF
  ├── KPI display endpoint (joins fundamentals_cache)
  ├── DCF service (compute intrinsic value)
  └── User DCF overrides (dcf_overrides table)
      Depends on: Phase 3

Phase 5: Performance Graphs
  ├── Historical price backfill on ticker add
  ├── Performance timeseries computation
  └── Chart data endpoint
      Depends on: Phase 2 (transactions), Phase 3 (price_cache)

Phase 6: Dividend Tracking
  ├── Dividend history fetch + cache (yfinance dividends)
  ├── Upcoming dividend detection from holdings
  └── Dividend view endpoints
      Depends on: Phase 2 (holdings), Phase 3 (stock service)

Phase 7: Watchlist
  ├── Watchlist CRUD + tagging
  ├── Watchlist view with KPI summary
  └── Stock search / add to watchlist
      Depends on: Phase 3 (stock service)

Phase 8: Frontend
  ├── Dark mode UI shell (Vue 3 / Vite)
  ├── Auth views
  ├── Depot + transaction views
  ├── Stock detail + DCF calculator
  ├── Performance chart (Chart.js)
  └── Watchlist view
      Depends on: All backend phases
```

**Key dependency rules:**
- Auth must exist before ANY depot/watchlist operation (enforces ownership)
- P&L engine requires transaction log schema before it can exist
- KPIs and DCF require stock data caching infrastructure
- Performance graphs require BOTH transaction log AND price history
- Frontend can be developed in parallel with backend (mock API) but integration requires backend

---

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 1-20 users (target) | Monolith, SQLite cache, APScheduler inline, single server |
| 20-200 users | Switch SQLite cache to Redis; add index on transactions(depot_id, date) |
| 200+ users | Separate price refresh to Celery worker; add read replicas; this is unlikely for this project |

### Scaling Priorities

1. **First bottleneck:** External API rate limits. Fix: aggressive caching, batch background refresh instead of on-demand. Already addressed in architecture.
2. **Second bottleneck:** P&L computation on large transaction logs. Fix: materialize holdings as a periodic snapshot (daily), replay only from last snapshot. Not needed at target scale.

---

## Anti-Patterns

### Anti-Pattern 1: Storing Derived State in the DB

**What people do:** Add a `current_quantity`, `average_cost`, `total_pnl` column to the `depots` or a `holdings` table and update it on every transaction.

**Why it's wrong:** State gets out of sync with the transaction log; can never replay history or audit; makes the performance graph impossible without extra tables.

**Do this instead:** Treat transactions as the source of truth. Compute holdings, P&L, and cost basis by replaying the transaction log. Cache the result in memory per request (it's fast enough at this scale).

### Anti-Pattern 2: Calling External APIs Per User Request

**What people do:** On every page load, call yfinance directly to get the latest price.

**Why it's wrong:** Hits rate limits instantly for a multi-user app; yfinance is unofficial and can be blocked; creates latency spikes.

**Do this instead:** Refresh prices on a schedule (every 15 minutes during market hours, once per day otherwise). Serve all user requests from the cache. Accept that prices are slightly delayed — value investors do not need tick-by-tick data.

### Anti-Pattern 3: Microservices from Day One

**What people do:** Split auth, portfolio, market data, and notifications into separate services connected via message queues.

**Why it's wrong:** Massively increases deployment complexity (service discovery, inter-service auth, distributed tracing) with zero benefit at 20 users.

**Do this instead:** Single FastAPI monolith. Use domain-separated modules (services/, routers/) for clean internal boundaries. Extract services only when a specific bottleneck demands it.

### Anti-Pattern 4: One Watchlist Entry = One Ticker (no tags)

**What people do:** Simple watchlist with just ticker + notes. Tags added as afterthought with a `tag` column (comma-separated string).

**Why it's wrong:** Cannot filter or manage tags; can't add multiple tags per stock.

**Do this instead:** Proper `tags` + `watchlist_tags` junction table from the start (see schema above).

### Anti-Pattern 5: Ignoring Currency Normalization

**What people do:** Store all prices and P&L in USD, ignore that users hold stocks from multiple exchanges in different currencies.

**Why it's wrong:** A German user holds SAP.DE (EUR), Apple (USD), Nestle (CHF) — comparing P&L without FX normalization is meaningless.

**Do this instead:** Store each transaction in its original currency + FX rate to depot base currency at time of purchase. Compute P&L in the depot's base currency using the stored FX rate for cost basis and a current FX rate for market value.

---

## Sources

### Primary (HIGH confidence)

- SQLAlchemy docs (ORM models, async session patterns) — well-established, version-stable patterns
- FastAPI official docs (Depends injection, APIRouter, Lifespan events) — stable patterns
- Python `decimal` module docs — Decimal arithmetic for financial calculations (never use float)
- APScheduler 3.x docs — Background scheduler for periodic tasks

### Secondary (MEDIUM confidence)

- yfinance GitHub (ranaroussi/yfinance) — README describes `.info`, `.history()`, `.dividends` attributes; unofficial API subject to change
- Alpha Vantage free tier limits (25 req/day as of 2024) — verify current limits before building
- FMP free tier limits (250 req/day) — verify current limits before building

### Flags for Validation Before Building

- **yfinance global exchange coverage:** yfinance wraps Yahoo Finance. Coverage for European/Asian exchanges (e.g., Xetra, TSE) is good but not guaranteed for all tickers. TEST coverage for target exchanges before committing to yfinance as primary.
- **yfinance `.info` fundamentals completeness:** FCF, EV/EBITDA, and Debt/Equity are often available but not for all tickers. Plan for missing-data fallback.
- **Alpha Vantage free tier:** Rate limits may have changed. Verify at https://www.alphavantage.co/support/#api-key before using as fallback.
- **FMP free tier:** Coverage and rate limits change frequently. Verify at https://site.financialmodelingprep.com/developer/docs/pricing.

---

*Architecture research for: Depot Manager — self-hosted value investor portfolio tracker*
*Researched: 2026-02-22*
