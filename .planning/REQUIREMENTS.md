# Requirements: Depot Manager

**Defined:** 2026-02-22
**Core Value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.

## v1 Requirements

### Authentication

- [x] **AUTH-01**: User can register with email and password
- [x] **AUTH-02**: User can log in and out
- [x] **AUTH-03**: User session persists across browser refresh
- [x] **AUTH-04**: New users can only join via admin invite (no public signup)

### Depot Management

- [x] **DEPOT-01**: User can create and delete named depots
- [x] **DEPOT-02**: Each depot can independently be set public or private
- [x] **DEPOT-03**: Public depots are visible read-only to other logged-in users
- [x] **DEPOT-04**: Private depots are completely invisible to other users

### Depot Sharing

- [x] **SHARE-01**: Depot owner can share a private depot with specific existing users
- [x] **SHARE-02**: Owner can grant read-only or read-write access level per share
- [x] **SHARE-03**: Owner can view and remove existing shares from settings page
- [x] **SHARE-04**: Shared users see shared depots in their depot list under "Shared with me"
- [x] **SHARE-05**: Private depot returns 404 to non-owners with no valid share (maintains privacy)

### Transactions & Portfolio

- [x] **TXN-01**: User can log buy/sell transactions (ticker, date, quantity, price, currency)
- [x] **TXN-02**: App calculates current holdings, average cost basis, and P&L from the transaction log
- [x] **TXN-03**: User can view transaction history per depot

### Stock Data

- [x] **STOCK-01**: App fetches delayed price and fundamental data from free APIs covering global exchanges
- [x] **STOCK-02**: Stock data is cached in DB with TTL to avoid API rate limit exhaustion
- [x] **STOCK-03**: App gracefully handles missing data for non-US stocks (N/A display, no crashes)

### Cash & Dividend Transactions

- [x] **CASH-01**: User can deposit (CASH IN) and withdraw (CASH OUT) cash in a depot with amount, date, and optional note
- [x] **CASH-02**: Cash balance is derived from transactions (CASH IN + DIVIDEND + SELL add; CASH OUT + BUY subtract) and shown as a CASH row at the bottom of the holdings table
- [x] **CASH-03**: User can record a received DIVIDEND against a held stock with amount, date, and optional note; dividend adds to cash balance

### KPIs & Display

- [ ] **KPI-01**: Each stock displays P/E, P/B, Dividend Yield, Debt/Equity, and EV/EBITDA
- [ ] **KPI-02**: KPI fields degrade gracefully when API data is unavailable

### DCF Calculator

- [ ] **DCF-01**: DCF calculator auto-populates inputs from stock fundamental data
- [ ] **DCF-02**: User can adjust DCF inputs (growth rate, discount rate, terminal growth rate, years)
- [ ] **DCF-03**: User's DCF input overrides are saved per (user, ticker)
- [ ] **DCF-04**: Calculator displays computed intrinsic value vs. current market price

### Performance Graph

- [ ] **GRAPH-01**: Each depot shows a graph of invested capital vs. current market value over time

### Dividend Tracking

- [ ] **DIV-01**: User can log historically received dividends per holding
- [ ] **DIV-02**: App shows upcoming dividend calendar derived from current holdings and API data

### Watchlist

- [ ] **WATCH-01**: Each user has exactly one personal watchlist
- [ ] **WATCH-02**: User can add/remove stocks to watchlist and apply tags (multiple tags per stock)
- [ ] **WATCH-03**: Stocks can exist on watchlist and in a depot independently (no forced coupling)

### UI/UX

- [x] **UI-01**: App uses dark mode by default with a clean card-based layout
- [x] **UI-02**: App navigation and page layout is fully usable on mobile viewports (375px+) with CSS-only responsive design (no JS media query logic)

## v2 Requirements

(None defined yet — post-v1.0 ideas to capture here as they emerge)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Real-time price streaming | Delayed/daily refresh sufficient for value investing |
| Mobile native app | Responsive web is sufficient |
| Paid data sources | Only free-tier APIs (yfinance, Alpha Vantage, FMP free) |
| Broker integration / automated trade import | Manual transaction entry only |
| Social features (comments, likes, following) | Visibility is read-only, not social |
| FIFO/LIFO tax-lot accounting | Average cost method sufficient; tax-lot complexity out of scope |
| Multi-currency portfolio conversion | Display each position in its native currency; no forced conversion |
| Public signup | Invite-only closed group; no open registration |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 1 | Complete |
| AUTH-02 | Phase 1 | Complete |
| AUTH-03 | Phase 1 | Complete |
| AUTH-04 | Phase 1 | Complete |
| DEPOT-01 | Phase 1 | Complete |
| DEPOT-02 | Phase 1 | Complete |
| DEPOT-03 | Phase 1 | Complete |
| DEPOT-04 | Phase 1 | Complete |
| UI-01 | Phase 1 | Complete |
| SHARE-01 | Phase 01.1 | Complete |
| SHARE-02 | Phase 01.1 | Complete |
| SHARE-03 | Phase 01.1 | Complete |
| SHARE-04 | Phase 01.1 | Complete |
| SHARE-05 | Phase 01.1 | Complete |
| UI-02 | Phase 01.2 | Complete |
| STOCK-01 | Phase 2 | Complete |
| STOCK-02 | Phase 2 | Complete |
| STOCK-03 | Phase 2 | Complete |
| TXN-01 | Phase 3 | Complete |
| TXN-02 | Phase 3 | Complete |
| TXN-03 | Phase 3 | Complete |
| CASH-01 | Phase 03.1.1 | Complete |
| CASH-02 | Phase 03.1.1 | Complete |
| CASH-03 | Phase 03.1.1 | Complete |
| KPI-01 | Phase 4 | Pending |
| KPI-02 | Phase 4 | Pending |
| DCF-01 | Phase 5 | Pending |
| DCF-02 | Phase 5 | Pending |
| DCF-03 | Phase 5 | Pending |
| DCF-04 | Phase 5 | Pending |
| GRAPH-01 | Phase 6 | Pending |
| DIV-01 | Phase 7 | Pending |
| DIV-02 | Phase 7 | Pending |
| WATCH-01 | Phase 8 | Pending |
| WATCH-02 | Phase 8 | Pending |
| WATCH-03 | Phase 8 | Pending |

**Coverage:**
- v1 requirements: 36 total
- Mapped to phases: 36
- Unmapped: 0

---
*Requirements defined: 2026-02-22*
*Last updated: 2026-02-24 — added CASH-01, CASH-02, CASH-03 for Phase 03.1.1 cash & dividend transactions*
