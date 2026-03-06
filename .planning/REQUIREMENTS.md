# Requirements: Depot Manager

**Defined:** 2026-03-06
**Core Value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.

## v2.2 Requirements

Requirements for Housekeeping & Admin milestone. Each maps to roadmap phases.

### Admin

- [ ] **ADMIN-01**: Admin page with extensible layout (users section first, room for future sections)
- [ ] **ADMIN-02**: Admin can view a list of all registered users
- [ ] **ADMIN-03**: Admin can create a new user (exists — verify/polish)
- [ ] **ADMIN-04**: Admin can delete a user (with self-deletion guard)
- [ ] **ADMIN-05**: Admin can reset a user's password (generates temporary password, never sets one directly)

### Bug Fixes

- [ ] **FIX-01**: Watchlist name column displays correct stock name (API-level fix)
- [ ] **FIX-02**: DCF sensitivity table doesn't accumulate extra columns on input change
- [ ] **FIX-03**: `tabular-nums` applied consistently across all financial display components

### Documentation

- [ ] **DOC-01**: Style guide in `.planning/STYLE-GUIDE.md` documenting Tailwind/CSS conventions, color palette, component patterns
- [ ] **DOC-02**: Database migration/setup docs in `.planning/` for fresh clones

## Future Requirements

Deferred to future milestones. Tracked but not in current roadmap.

### Admin Extensions

- **ADMIN-EXT-01**: Admin can view system stats (user count, depot count, cache status)
- **ADMIN-EXT-02**: Admin can manage invite codes
- **ADMIN-EXT-03**: Admin can view audit log of admin actions

### UX Enhancements

- **UX-01**: Bulk dialog & chart redesign (deferred from v2.1)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Admin changes user password directly | Security — admin resets only; user sets their own new password |
| Email-based password reset flow | No email delivery infrastructure; small trusted group uses admin reset |
| Role management UI | Single admin role sufficient for small group |
| Invite token generation UI | Current invite flow works; admin creates users directly |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| ADMIN-01 | Phase 19 | Pending |
| ADMIN-02 | Phase 19 | Pending |
| ADMIN-03 | Phase 19 | Pending |
| ADMIN-04 | Phase 19 | Pending |
| ADMIN-05 | Phase 19 | Pending |
| FIX-01 | Phase 20 | Pending |
| FIX-02 | Phase 20 | Pending |
| FIX-03 | Phase 20 | Pending |
| DOC-01 | Phase 21 | Pending |
| DOC-02 | Phase 21 | Pending |

**Coverage:**
- v2.2 requirements: 10 total
- Mapped to phases: 10
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-06*
*Last updated: 2026-03-06 after roadmap creation*
