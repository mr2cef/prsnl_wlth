---
created: 2026-02-27T19:30:00.000Z
title: Edit past transactions
area: ui
files:
  - src/components/transaction-history.tsx
  - src/app/api/depots/[id]/transactions/route.ts
---

## Problem

Users cannot edit transactions after they have been created. If a transaction was entered with the wrong date, quantity, price, or other fields, the only option is to delete and re-create it. Need an edit capability for existing transactions.

## Solution

TBD — could add an edit button per transaction row that opens the AddTransactionDialog pre-filled with existing values, or a dedicated edit dialog. Would need a PATCH/PUT API endpoint for updating transactions.
