# Phase 1: Foundation - Research

**Researched:** 2026-02-22
**Domain:** Next.js 16 full-stack authentication, database schema, depot management, dark mode UI
**Confidence:** HIGH (verified against current official docs and live web sources as of 2026-02-22)

---

## Summary

Phase 1 builds the bedrock that every subsequent phase depends on: working authentication with invite-only registration, a complete database schema with currency fields baked in from day one, depot CRUD with per-depot public/private visibility, and a dark-mode UI shell. Because later phases cannot function without these (all depots, transactions, and stock data reference users and the schema), this phase must be correct before any other phase begins.

The technology landscape has shifted meaningfully since the project's preliminary research was written. **Next.js 16.1.6** is now the current stable release (not 15). **Auth.js v5 is still in beta and is no longer the recommended path** — the Auth.js project has joined Better Auth, and Better Auth is now the recommended authentication library for new projects. **Tailwind CSS v4 and shadcn/ui are fully compatible** and ready for new projects. These three facts together change the specific implementation choices for this phase but not the overall architecture.

The most critical constraint for this phase comes from earlier architectural research: **currency and fx_rate fields must be on Transaction and Price records from the very first migration.** This is a schema-correctness requirement that cannot be deferred. The complete schema for all 8 phases must be written in this migration — adding columns to financial tables later is extremely painful in SQLite (no `ALTER TABLE ADD COLUMN` for primary key or unique constraint changes; workarounds are error-prone).

**Primary recommendation:** Bootstrap with Next.js 16 + Better Auth + Prisma + SQLite + Tailwind v4 + shadcn/ui. Write the full schema (all tables) in the first Prisma migration, even for features not built until Phase 7-8. Use Better Auth's admin plugin to create the invite-only registration flow.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| AUTH-01 | User can register with email and password | Better Auth `emailAndPassword: { enabled: true }` + admin plugin `createUser` for invite flow; bcrypt hashing built in |
| AUTH-02 | User can log in and out | Better Auth `signInEmail` + `signOut` client functions; session invalidated on server |
| AUTH-03 | User session persists across browser refresh | Better Auth uses HTTP-only secure cookies for session; works across refreshes by default |
| AUTH-04 | New users can only join via admin invite (no public signup) | Better Auth admin plugin `createUser` + disable public `signUp.email`; admin generates a one-time link or sets a temporary password |
| DEPOT-01 | User can create and delete named depots | Prisma CRUD on `depots` table; ownership enforced via `user_id` FK |
| DEPOT-02 | Each depot can independently be set public or private | `is_public: Boolean` column on `depots`; PATCH endpoint toggles it |
| DEPOT-03 | Public depots are visible read-only to other logged-in users | Route handler checks `is_public OR owner_id == session.user.id`; write operations reject non-owners |
| DEPOT-04 | Private depots are completely invisible to other users | Query WHERE clause enforces visibility; direct URL access returns 404 for unauthorized users |
| UI-01 | App uses dark mode by default with a clean card-based layout | Tailwind v4 dark variant + next-themes ThemeProvider + shadcn/ui components (card, dialog, button, etc.) |
</phase_requirements>

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 16.1.6 (latest stable) | Full-stack framework — UI + API routes | Current stable; App Router with React 19.2; Turbopack default; `cookies()`/`headers()` are now async-only |
| React | 19.2 | UI components | Bundled with Next.js 16; View Transitions, Activity, useEffectEvent added |
| TypeScript | 5.x (5.1+ required) | Type safety | Next.js 16 minimum is TypeScript 5.1; catches schema mismatches, auth flow bugs |
| Prisma ORM | 5.x (latest) | Database access + migrations | Schema-first, generates TypeScript types; SQLite support; migration system prevents drift |
| SQLite (via `better-sqlite3` embedded by Prisma) | 3.x | Primary database | Zero-admin, single-file, perfect for small self-hosted deploy |
| Better Auth | 1.2+ | Authentication | Recommended replacement now that Auth.js joined Better Auth; stable; email/password + admin plugin; works with Prisma adapter |
| Tailwind CSS | 4.x (stable) | Styling + dark mode | v4 fully compatible with shadcn/ui as of 2025; CSS-first `@theme` config replaces `tailwind.config.js`; dark variant works |
| shadcn/ui | latest (Tailwind v4 build) | Accessible component library | All components updated for Tailwind v4 + React 19; card, dialog, form, input, button, badge, table all available |
| next-themes | 0.x (latest) | Dark mode persistence across sessions | Prevents flash of wrong theme; sets `dark` class on `<html>` which shadcn/ui CSS variables respond to |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Zod | 3.x | Schema validation | Validate all form inputs and API route bodies; pairs with Better Auth's validation |
| bcryptjs | 2.x | Password hashing | Better Auth uses this internally; may need directly for any password reset flow |
| Lucide React | latest | Icon set | Clean SVG icons for dark-mode card UI; works with Tailwind v4 |
| date-fns | 3.x | Date formatting | Transaction date display, created_at formatting in UI |
| `@types/node`, `@types/react`, `@types/react-dom` | latest | TypeScript definitions | Next.js 16 requires React 19 types |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Better Auth | Auth.js v5 beta | Auth.js v5 still in beta as of Feb 2026; Better Auth is now recommended by the same team; use Better Auth |
| Better Auth | NextAuth v4 | v4 is stable but unmaintained; Better Auth is the forward path |
| Better Auth | Lucia Auth | Lucia gives more control but more boilerplate; Better Auth covers email/password + admin plugin cleanly |
| Tailwind v4 | Tailwind v3 | v3 still works but new projects should use v4; shadcn/ui is fully compatible with v4 |
| shadcn/ui | Radix primitives directly | shadcn/ui copies components into your project (no vendor lock-in) and is already styled for dark mode |
| SQLite | PostgreSQL | Overkill for <20 users; SQLite requires no separate process; migrate only if concurrent write contention appears |

**Installation:**
```bash
# Create Next.js 16 app
npx create-next-app@latest depot-cc \
  --typescript \
  --tailwind \
  --app \
  --src-dir \
  --import-alias "@/*"

cd depot-cc

# Core auth + ORM
pnpm add better-auth @prisma/client prisma
pnpm add next-themes

# Supporting libraries
pnpm add zod date-fns lucide-react
pnpm add -D @types/node

# shadcn/ui (Tailwind v4 compatible CLI)
npx shadcn@latest init
# Then add components:
npx shadcn@latest add card button input label form dialog dropdown-menu badge separator

# Prisma setup with SQLite
npx prisma init --datasource-provider sqlite

# Better Auth migration (generates Better Auth tables)
npx @better-auth/cli migrate
```

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── app/
│   ├── layout.tsx              # Root layout with ThemeProvider
│   ├── page.tsx                # Landing / redirect to login
│   ├── (auth)/
│   │   ├── login/page.tsx      # Login form
│   │   └── register/page.tsx   # Invite-only: redirect/disabled for public
│   ├── (app)/
│   │   ├── layout.tsx          # App shell: sidebar, nav, dark mode toggle
│   │   ├── dashboard/page.tsx  # User's depots overview
│   │   └── depots/
│   │       ├── page.tsx        # List depots (own + public)
│   │       ├── new/page.tsx    # Create depot form
│   │       └── [id]/
│   │           ├── page.tsx    # Depot detail (holdings placeholder in Phase 1)
│   │           └── settings/page.tsx  # Rename, toggle public/private, delete
│   ├── api/
│   │   ├── auth/
│   │   │   └── [...all]/route.ts   # Better Auth catch-all handler
│   │   └── depots/
│   │       ├── route.ts            # GET (list), POST (create)
│   │       └── [id]/route.ts       # GET, PATCH (rename/visibility), DELETE
│   └── admin/
│       └── users/page.tsx          # Admin: create invite / manage users
├── lib/
│   ├── auth.ts                # Better Auth server instance
│   ├── auth-client.ts         # Better Auth client instance
│   ├── prisma.ts              # Prisma singleton (prevents hot-reload exhaustion)
│   └── utils.ts               # cn() classname helper from shadcn
├── components/
│   ├── ui/                    # shadcn/ui copied components
│   ├── theme-provider.tsx     # next-themes wrapper
│   ├── depot-card.tsx         # Card component for depot in list
│   └── depot-form.tsx         # Create/rename depot form
└── prisma/
    ├── schema.prisma          # FULL schema (all phases) defined here
    └── migrations/            # Migration history
```

### Pattern 1: Better Auth Setup for Invite-Only

**What:** Better Auth admin plugin is used to create users server-side. Public registration is disabled by disabling the signUp endpoint. Admin logs in and creates users directly.

**When to use:** This is the correct pattern for AUTH-04 (admin invite only, no public signup).

**Implementation:**
```typescript
// src/lib/auth.ts
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { prisma } from "./prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "sqlite",
  }),
  emailAndPassword: {
    enabled: true,
    // Disable public signup — only admin can create users
    disableSignUp: true,
  },
  plugins: [
    admin({
      // Users created by admin have "user" role by default
      defaultRole: "user",
    }),
  ],
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60 * 60 * 24 * 7, // 7 days
    },
  },
});
```

```typescript
// src/app/api/auth/[...all]/route.ts
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

```typescript
// src/lib/auth-client.ts
import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [adminClient()],
});
```

**Admin creates a user (server action or admin UI):**
```typescript
// In admin server action
import { auth } from "@/lib/auth";

async function createInvitedUser(email: string, tempPassword: string, name: string) {
  const newUser = await auth.api.createUser({
    body: {
      email,
      password: tempPassword,
      name,
      role: "user",
    },
  });
  return newUser;
}
```

### Pattern 2: Next.js 16 Async APIs

**What:** In Next.js 16, `cookies()`, `headers()`, and `params`/`searchParams` are async. All usages must `await` them.

**When to use:** Any Server Component, Route Handler, or Server Action that reads cookies or headers (i.e., session checks).

**Example:**
```typescript
// src/app/(app)/dashboard/page.tsx
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  // In Next.js 16: headers() returns a Promise
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  return <div>Welcome, {session.user.name}</div>;
}
```

### Pattern 3: Proxy (formerly Middleware) for Auth Protection

**What:** In Next.js 16, `middleware.ts` is renamed to `proxy.ts`. Use it to protect the `(app)` route group.

**When to use:** Route-level protection. NOTE: Next.js docs recommend defense-in-depth — also verify auth at data access points, not just in proxy.

**Example:**
```typescript
// src/proxy.ts  (NOT middleware.ts — that is deprecated in Next.js 16)
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  const isAuthPage = request.nextUrl.pathname.startsWith("/login");
  const isProtectedPage = request.nextUrl.pathname.startsWith("/dashboard") ||
    request.nextUrl.pathname.startsWith("/depots") ||
    request.nextUrl.pathname.startsWith("/admin");

  if (isProtectedPage && !session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isAuthPage && session) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
```

### Pattern 4: Prisma Singleton (Next.js 16 Hot Reload Safety)

**What:** Prevent connection pool exhaustion in development by using a global singleton.

**Example:**
```typescript
// src/lib/prisma.ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

### Pattern 5: Dark Mode with next-themes + Tailwind v4 + shadcn/ui

**What:** next-themes sets `dark` class on `<html>`, which Tailwind v4's dark variant and shadcn/ui CSS variables respond to. In Tailwind v4, the config is CSS-first (no `tailwind.config.js` needed for basic setup).

**Example:**
```typescript
// src/components/theme-provider.tsx
"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"      // Default to dark per UI-01
      enableSystem={false}     // Don't follow OS preference — always dark by default
    >
      {children}
    </NextThemesProvider>
  );
}
```

```typescript
// src/app/layout.tsx
import { ThemeProvider } from "@/components/theme-provider";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

### Pattern 6: Depot Visibility Enforcement

**What:** Depot privacy is enforced at the database query level, not just in the UI.

**Critical:** A user must not be able to access a private depot via direct URL manipulation.

**Example:**
```typescript
// src/app/api/depots/[id]/route.ts
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }  // Next.js 16: params is a Promise
) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const depot = await prisma.depot.findFirst({
    where: {
      id,
      OR: [
        { ownerId: session.user.id },   // Owner always sees their own
        { isPublic: true },             // Others see public depots (read-only)
      ],
    },
  });

  if (!depot) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(depot);
}
```

### Anti-Patterns to Avoid

- **Using `middleware.ts`:** In Next.js 16, this is deprecated. Use `proxy.ts` and export `proxy` function (not `middleware`).
- **Synchronous `cookies()` or `headers()`:** Next.js 16 removed synchronous access. Always `await cookies()` and `await headers()`.
- **Checking `params` synchronously:** Route handler `params` is now a `Promise<{...}>` in Next.js 16. Must `await params`.
- **Rolling your own auth:** Better Auth handles CSRF, bcrypt, session cookies, and rate limiting. Do not hand-roll.
- **Enforcing depot privacy only in the UI:** Must enforce in every DB query. A user can call API routes directly.
- **Skipping currency fields in initial migration:** SQLite's limited `ALTER TABLE` support makes retrofitting columns to tables with foreign keys extremely painful. Define the full schema now.
- **Storing derived holdings as mutable columns:** Never add `current_quantity` or `average_cost` columns to any table. Always compute from transaction log replay.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Session management, CSRF, cookie security | Custom JWT/cookie code | Better Auth | Edge cases: timing attacks, session fixation, CSRF; Better Auth handles all |
| Password hashing | Custom bcrypt calls | Better Auth (built in) | Better Auth uses bcrypt automatically via `emailAndPassword` plugin |
| Dark mode persistence | localStorage + script | next-themes | Prevents flash of wrong theme (FOUC); handles SSR hydration correctly |
| Component accessibility (dialogs, dropdowns) | Custom modal/dropdown | shadcn/ui (Radix primitives) | Keyboard navigation, ARIA attributes, focus trapping are non-trivial |
| Form validation | Custom regex/checks | Zod + shadcn/ui Form | Schema validation with error messages; pairs naturally with React 19 Server Actions |

**Key insight:** Auth and dark mode have subtle correctness requirements (security for auth, hydration for dark mode) that make custom implementations risky and time-consuming. Use the established libraries.

---

## Complete Database Schema (Write ALL Tables in Phase 1 Migration)

This is the single most important technical decision in Phase 1. The full schema must be written in the first Prisma migration to avoid painful retrofitting.

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// ── Better Auth tables (generated by `npx @better-auth/cli migrate`)
// Note: Better Auth generates its own user/session/account tables.
// Check the CLI output and DO NOT duplicate these manually.
// Better Auth tables typically: user, session, account, verification

// ── Application tables ──────────────────────────────────────────────

model Depot {
  id          String        @id @default(cuid())
  ownerId     String
  owner       User          @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  name        String
  description String?
  isPublic    Boolean       @default(false)
  currency    String        @default("EUR")   // depot display currency
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt

  transactions Transaction[]
  snapshots    DepotSnapshot[]

  @@index([ownerId])
}

model Stock {
  ticker      String    @id                  // e.g. "AAPL", "SAP.DE", "RY.TO"
  exchange    String?                        // e.g. "XETRA", "NYSE"
  name        String?
  currency    String?                        // native trading currency
  sector      String?
  industry    String?
  lastUpdated DateTime?

  transactions       Transaction[]
  priceCache         PriceCache[]
  fundamentalsCache  FundamentalsCache?
  dividends          Dividend[]
  watchlistEntries   WatchlistEntry[]
}

model Transaction {
  id        String   @id @default(cuid())
  depotId   String
  depot     Depot    @relation(fields: [depotId], references: [id], onDelete: Cascade)
  ticker    String
  stock     Stock    @relation(fields: [ticker], references: [ticker])
  type      String   // "BUY" | "SELL" | "DIVIDEND" | "SPLIT" | "CORRECTION"
  date      DateTime
  quantity  Decimal
  price     Decimal  // price per share in transaction currency
  fees      Decimal  @default(0)
  currency  String   // transaction currency (CRITICAL: from day one)
  fxRate    Decimal  @default(1)  // to depot base currency at time of transaction
  notes     String?
  createdAt DateTime @default(now())

  @@index([depotId])
  @@index([depotId, date])
  @@index([ticker])
}

model PriceCache {
  ticker    String
  date      DateTime
  open      Decimal?
  high      Decimal?
  low       Decimal?
  close     Decimal?
  volume    Int?
  currency  String    // CRITICAL: price currency

  stock     Stock    @relation(fields: [ticker], references: [ticker])

  @@id([ticker, date])
  @@index([ticker, date])
}

model FundamentalsCache {
  ticker         String    @id
  peRatio        Decimal?
  pbRatio        Decimal?
  evEbitda       Decimal?
  debtEquity     Decimal?
  dividendYield  Decimal?
  eps            Decimal?
  revenue        BigInt?
  freeCashFlow   BigInt?
  marketCap      BigInt?
  sharesOutstanding BigInt?
  totalDebt      BigInt?
  totalCash      BigInt?
  fetchedAt      DateTime

  stock          Stock    @relation(fields: [ticker], references: [ticker])
}

model Dividend {
  ticker    String
  exDate    DateTime
  payDate   DateTime?
  amount    Decimal
  currency  String    // dividend payment currency (CRITICAL)
  source    String    // "received" | "announced"

  stock     Stock    @relation(fields: [ticker], references: [ticker])

  @@id([ticker, exDate])
}

model DepotSnapshot {
  id              String   @id @default(cuid())
  depotId         String
  depot           Depot    @relation(fields: [depotId], references: [id], onDelete: Cascade)
  date            DateTime
  investedCapital Decimal
  marketValue     Decimal
  currency        String   // snapshot currency (CRITICAL)

  @@unique([depotId, date])
  @@index([depotId, date])
}

model WatchlistEntry {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  ticker    String
  stock     Stock    @relation(fields: [ticker], references: [ticker])
  notes     String?
  addedAt   DateTime @default(now())

  tags      WatchlistTag[]

  @@unique([userId, ticker])
  @@index([userId])
}

model Tag {
  id     String @id @default(cuid())
  userId String
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  name   String

  watchlistTags WatchlistTag[]

  @@unique([userId, name])
}

model WatchlistTag {
  entryId String
  tagId   String
  entry   WatchlistEntry @relation(fields: [entryId], references: [id], onDelete: Cascade)
  tag     Tag            @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([entryId, tagId])
}

model DcfOverride {
  id             String   @id @default(cuid())
  userId         String
  user           User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  ticker         String
  growthRate1    Decimal?  // near-term growth rate (years 1-5)
  growthRate2    Decimal?  // terminal growth rate
  discountRate   Decimal?  // WACC
  projectionYears Int?
  notes          String?
  updatedAt      DateTime @updatedAt

  @@unique([userId, ticker])
}

// User model — extends Better Auth's generated user table.
// Better Auth generates a user table. Add relations to it using Prisma's
// @@map or by extending the generated model. Verify Better Auth CLI output
// matches what's listed here. You may need to add fields via a migration
// after Better Auth generates its tables.
// Typical Better Auth user fields: id, email, emailVerified, name, image, createdAt, updatedAt
model User {
  id             String          @id
  email          String          @unique
  emailVerified  Boolean
  name           String?
  image          String?
  role           String?         @default("user")  // "admin" | "user"
  createdAt      DateTime
  updatedAt      DateTime

  // Application relations
  depots          Depot[]
  watchlistEntries WatchlistEntry[]
  tags             Tag[]
  dcfOverrides     DcfOverride[]

  // Better Auth relations (these are also generated — verify no duplicates)
  sessions         Session[]
  accounts         Account[]

  @@map("user")
}

// Better Auth required tables (also generated by CLI — include for Prisma reference)
model Session {
  id        String   @id
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  token     String   @unique
  expiresAt DateTime
  ipAddress String?
  userAgent String?
  createdAt DateTime
  updatedAt DateTime

  @@map("session")
}

model Account {
  id                    String   @id
  userId                String
  user                  User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  accountId             String
  providerId            String
  accessToken           String?
  refreshToken          String?
  accessTokenExpiresAt  DateTime?
  refreshTokenExpiresAt DateTime?
  scope                 String?
  idToken               String?
  password              String?
  createdAt             DateTime
  updatedAt             DateTime

  @@map("account")
}

model Verification {
  id         String   @id
  identifier String
  value      String
  expiresAt  DateTime
  createdAt  DateTime
  updatedAt  DateTime

  @@map("verification")
}
```

**Schema notes:**
- Better Auth CLI generates the auth tables (`user`, `session`, `account`, `verification`). The schema above includes them for Prisma reference. Verify against actual CLI output — field names may differ slightly.
- Run `npx @better-auth/cli migrate` first, then add application tables in a separate migration, OR write the full combined schema and run `prisma migrate dev`.
- The `User` model must use `@@map("user")` to match Better Auth's table name.

---

## Common Pitfalls

### Pitfall 1: Using `middleware.ts` instead of `proxy.ts`

**What goes wrong:** Writing auth protection logic in `middleware.ts` with an export named `middleware`. In Next.js 16, this is deprecated. The file should be `proxy.ts` and the export should be `proxy`.

**Why it happens:** All documentation written before late 2025 shows `middleware.ts`. Tutorials have not all been updated.

**How to avoid:** Create `src/proxy.ts`, export `proxy` function. Next.js 16 codemod handles the rename automatically if migrating from 15.

**Warning signs:** Build warnings about deprecated middleware convention; auth protection silently not working.

### Pitfall 2: Synchronous `cookies()` / `headers()` / `params`

**What goes wrong:** Code written for Next.js 14/15 calls `cookies()` synchronously. In Next.js 16, this throws an error at runtime.

**Why it happens:** Training data and most tutorials pre-date Next.js 16's full enforcement. The temporary compatibility shim in Next.js 15 masked the issue.

**How to avoid:** Always `await cookies()`, `await headers()`, `await params`. Run `npx @next/codemod@canary upgrade latest` to auto-migrate.

**Warning signs:** Runtime error: "cookies() should be awaited before using its value."

### Pitfall 3: Not Disabling Public Signup in Better Auth

**What goes wrong:** AUTH-04 requires invite-only registration. If `disableSignUp` is not set, the `/api/auth/sign-up/email` endpoint is publicly accessible and anyone can create an account.

**Why it happens:** Better Auth defaults to allowing signup. Easy to miss.

**How to avoid:** Set `emailAndPassword: { enabled: true, disableSignUp: true }` in auth config. Test by making an unauthenticated POST to `/api/auth/sign-up/email` and confirming it returns 403.

**Warning signs:** Anyone can POST to the sign-up endpoint and create an account.

### Pitfall 4: Better Auth Tables Conflict with Prisma Schema

**What goes wrong:** Running `npx @better-auth/cli migrate` generates auth tables. Then writing a `schema.prisma` that defines a `User` model with different fields causes migration conflicts.

**Why it happens:** Better Auth generates its own schema; merging it with a hand-written Prisma schema requires care.

**How to avoid:** Run Better Auth CLI first to see what tables it generates. Copy those model definitions into `schema.prisma` verbatim. Use `@@map("user")` on your `User` model to match the actual table name Better Auth creates. Verify with `prisma migrate status`.

**Warning signs:** Prisma migration errors about conflicting table definitions; foreign key constraint failures.

### Pitfall 5: Missing Currency Fields in Initial Schema

**What goes wrong:** `Transaction` table is created without `currency` and `fxRate` columns. Phase 2 and 3 add non-US stocks. Retrofitting these columns in SQLite requires recreating the table (SQLite does not support `ADD COLUMN` with constraints or default values that reference other columns).

**Why it happens:** Seems premature in Phase 1 when no stocks or transactions exist yet.

**How to avoid:** Add `currency STRING NOT NULL DEFAULT 'EUR'` and `fxRate DECIMAL DEFAULT 1` to `Transaction` in the first migration. Same for `PriceCache` (currency column) and `DepotSnapshot` (currency column). Do this now.

**Warning signs:** Any migration that adds currency fields to existing tables with data already in them.

### Pitfall 6: Depot Privacy Enforced Only in UI Routing

**What goes wrong:** The `(app)` layout checks if a depot is public before rendering. But the `/api/depots/[id]` route handler doesn't check. A user calls the API directly with a private depot's ID and gets the data.

**Why it happens:** UI protection is easy to see; API route protection is easy to forget.

**How to avoid:** Every route handler for depot data must include `OR: [{ ownerId: session.user.id }, { isPublic: true }]` in the Prisma where clause. Private depots must return 404 (not 403) to avoid confirming existence.

**Warning signs:** A non-owner can GET `/api/depots/{private-depot-id}` and receive data.

### Pitfall 7: Hydration Mismatch with Dark Mode

**What goes wrong:** Server renders without dark mode class; client immediately adds dark class; React hydration error or flash of light mode.

**Why it happens:** `window` and localStorage are not available on the server.

**How to avoid:** Add `suppressHydrationWarning` to `<html>` element. Use `next-themes` with `defaultTheme="dark"`. next-themes handles the hydration mismatch by injecting a script before React hydrates.

**Warning signs:** Console error "Hydration failed because the initial UI does not match"; visible flash of light background on page load.

---

## Code Examples

Verified patterns from official/current sources:

### Better Auth Session Check in Server Component (Next.js 16)
```typescript
// Source: Better Auth Next.js docs (better-auth.com/docs/integrations/next) + Next.js 16 async APIs
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export default async function ProtectedPage() {
  const session = await auth.api.getSession({
    headers: await headers(),  // await required in Next.js 16
  });

  if (!session) {
    // Don't redirect here — handle in proxy.ts or per-page as needed
    return <div>Please log in</div>;
  }

  return <div>Hello {session.user.name}</div>;
}
```

### Depot List with Visibility Filter (Prisma)
```typescript
// src/app/api/depots/route.ts
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const depots = await prisma.depot.findMany({
    where: {
      OR: [
        { ownerId: session.user.id },   // Own depots (public or private)
        {
          isPublic: true,
          NOT: { ownerId: session.user.id },  // Other users' public depots
        },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      owner: { select: { name: true } },
      _count: { select: { transactions: true } },
    },
  });

  return NextResponse.json(depots);
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const depot = await prisma.depot.create({
    data: {
      name: body.name,
      description: body.description,
      currency: body.currency ?? "EUR",
      isPublic: false,
      ownerId: session.user.id,
    },
  });

  return NextResponse.json(depot, { status: 201 });
}
```

### Better Auth Client Login (React Component)
```typescript
// Source: Better Auth docs (better-auth.com/docs/basic-usage)
"use client";

import { authClient } from "@/lib/auth-client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(formData: FormData) {
    const { error } = await authClient.signIn.email({
      email: formData.get("email") as string,
      password: formData.get("password") as string,
    });

    if (error) {
      setError(error.message ?? "Login failed");
    } else {
      router.push("/dashboard");
    }
  }

  return (
    <form action={handleSubmit}>
      {error && <p className="text-red-500">{error}</p>}
      <input name="email" type="email" required />
      <input name="password" type="password" required />
      <button type="submit">Sign In</button>
    </form>
  );
}
```

### Admin Create User (Server Action)
```typescript
// Source: Better Auth admin plugin docs (better-auth.com/docs/plugins/admin)
"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export async function adminCreateUser(
  email: string,
  tempPassword: string,
  name: string
) {
  // Verify caller is admin
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") {
    throw new Error("Unauthorized");
  }

  const user = await auth.api.createUser({
    body: {
      email,
      password: tempPassword,
      name,
      role: "user",
    },
  });

  return user;
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| NextAuth v4 / Auth.js v5 beta | Better Auth (Auth.js joined Better Auth) | 2025 | Better Auth is now the forward path; use it for new projects |
| `middleware.ts` / `middleware` export | `proxy.ts` / `proxy` export | Next.js 16 (late 2025) | Rename the file; old name still works but is deprecated |
| Sync `cookies()`, `headers()`, `params` | All async: `await cookies()` etc. | Next.js 16 (full enforcement) | All request API access must be awaited |
| Tailwind `tailwind.config.js` | CSS-first `@theme` in globals.css | Tailwind v4 (2025) | No config file needed; CSS variables replace JS config |
| `tailwindcss-animate` | `tw-animate-css` | Tailwind v4 + shadcn/ui 2025 | Old package deprecated; new one is the standard |
| shadcn/ui "default" style | "new-york" style | shadcn/ui 2025 | "default" deprecated; use "new-york" for new projects |

**Deprecated/outdated:**
- `middleware.ts`: deprecated in Next.js 16; rename to `proxy.ts`
- NextAuth v4: unmaintained; Auth.js joined Better Auth
- Auth.js v5 beta: never reached stable; Better Auth is the replacement
- `experimental.turbopack` config: now top-level `turbopack` in `next.config.ts`
- `serverRuntimeConfig` / `publicRuntimeConfig`: removed in Next.js 16; use env vars directly

---

## Open Questions

1. **Better Auth schema exact table structure**
   - What we know: Better Auth generates `user`, `session`, `account`, `verification` tables via its CLI
   - What's unclear: Exact field names and whether the admin plugin adds additional fields (e.g., `role` column) to the `user` table or a separate table
   - Recommendation: Run `npx @better-auth/cli generate` first, inspect the output SQL, then write `schema.prisma` to match. Do this before writing any application schema.

2. **Better Auth `disableSignUp` exact config key**
   - What we know: Better Auth supports disabling public registration
   - What's unclear: Whether the exact config key is `disableSignUp`, `disabled`, or a different pattern — docs mention it but without a complete config snippet in the fetched docs
   - Recommendation: Check `https://www.better-auth.com/docs/authentication/email-password` for exact configuration. Verify by attempting unauthenticated sign-up after setup.

3. **Admin user creation flow for invite-only**
   - What we know: `auth.api.createUser` exists in the admin plugin; invite via "forgot password" link with custom message is the documented workaround for proper invite emails
   - What's unclear: Whether Better Auth has shipped a proper invite link feature in the admin plugin by Feb 2026 (it was requested as of Oct 2025)
   - Recommendation: For Phase 1, admin creates user with a temporary password and communicates it out-of-band (e.g., tells them directly). If invite link is now available, use it. Check `https://www.better-auth.com/docs/plugins/admin` for `sendInvite`.

4. **User model Prisma/Better Auth merge**
   - What we know: Better Auth generates a `user` table; application needs to extend it with relations
   - What's unclear: Whether Better Auth's Prisma adapter will conflict with a Prisma schema that defines the same `user` model with application relations
   - Recommendation: Run `npx @better-auth/cli migrate --print-schema` (or equivalent), copy output into `schema.prisma`, then add application relation fields. Use `@@map("user")` to keep same table name.

---

## Sources

### Primary (HIGH confidence)
- [Next.js 16 Upgrade Guide](https://nextjs.org/docs/app/guides/upgrading/version-16) — async APIs, proxy.ts rename, Turbopack default, React 19.2, Breaking changes (fetched 2026-02-22, doc dated 2026-02-20)
- [Better Auth Next.js Integration](https://www.better-auth.com/docs/integrations/next) — API route handler, client setup, session access patterns (fetched 2026-02-22)
- [Better Auth Installation](https://www.better-auth.com/docs/installation) — Prisma adapter setup, migrate command (fetched 2026-02-22)
- [Better Auth Admin Plugin](https://www.better-auth.com/docs/plugins/admin) — `createUser`, role management, access control (fetched 2026-02-22)
- [shadcn/ui Tailwind v4 docs](https://ui.shadcn.com/docs/tailwind-v4) — Full v4 compatibility confirmed, all components updated for React 19 (fetched 2026-02-22)

### Secondary (MEDIUM confidence)
- WebSearch: Auth.js v5 still beta as of Feb 2026; Auth.js joined Better Auth; `next-auth@4.24.13` is latest stable v4 — verified via multiple sources
- WebSearch: Next.js 16.1.6 is current stable; Next.js 15 is prior stable — confirmed via release notes search
- WebSearch: Better Auth admin plugin invite functionality pending (as of Oct 2025, not yet shipped); workaround is `createUser` + out-of-band password
- [Prisma SQLite docs](https://www.prisma.io/docs/getting-started/prisma-orm/quickstart/sqlite) — standard setup patterns; singleton pattern for Next.js hot-reload safety

### Tertiary (LOW confidence, flag for validation)
- Better Auth `disableSignUp` config key — found referenced in discussions but not in fetched official docs; verify against current docs before implementation
- Better Auth admin plugin `sendInvite` — referenced as "coming soon" in Oct 2025; may now be available; verify

---

## Metadata

**Confidence breakdown:**
- Next.js 16 breaking changes (async APIs, proxy.ts): HIGH — verified against official Next.js docs fetched today
- Better Auth setup (email/password, admin plugin): HIGH — official docs fetched today; API shape confirmed
- Schema design (full schema in Phase 1, currency fields): HIGH — derived from architecture research + known SQLite constraints
- Tailwind v4 + shadcn/ui compatibility: HIGH — official shadcn/ui docs confirm full v4 support
- Better Auth `disableSignUp` exact config: MEDIUM — referenced but exact API not confirmed from fetched docs
- Invite-only flow exact implementation: MEDIUM — admin plugin `createUser` confirmed; invite link feature status uncertain

**Research date:** 2026-02-22
**Valid until:** 2026-04-22 (stable libraries; Next.js minor versions may iterate but breaking changes unlikely until Next.js 17)
