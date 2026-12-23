---
paths:
  - "src/**/*.{ts,tsx}"
  - "scripts/**/*.ts"
  - "prisma/**"
---

# Code

## Layers

- `src/app/`: pages and API routes. They get session and data through functions from `src/lib/`, call a calculation and render or respond. Business logic belongs in `src/lib/`.
- Calculations in `src/lib/` are pure functions without Prisma or network calls and have tests (models: `holdings.ts`, `valuation.ts`, `dcf.ts`).
- Prisma queries live in `src/lib/`, not in components.
- `src/components/ui/` is shadcn: change it only through the shadcn CLI. Delete unused components by hand (the CLI cannot remove them). `src/generated/` is generated: never edit it.

## No duplicated code

- Before writing new code in `src/lib/` and `src/components/`, look for a fitting building block and extend it instead of writing a new one next to it. The list is in `.claude/rules/building-blocks.md`.
- When a pattern shows up a second time, merge both places into a helper, wrapper, schema or component and add it to the list in `.claude/rules/building-blocks.md`.
- Only merge what means the same thing. Code that is similar by chance stays separate. The abstraction must make the code simpler, not just shorter.

## Money and numbers

- Calculate amounts of money with `Prisma.Decimal`, from the database to the result. No `parseFloat`/`Number()` in the middle of a money calculation.
- Pure display paths (charts, sparklines) read prices as Decimal too and convert to `number` only at the edge. A separate read path without Decimal (raw SQL with REAL) only pays off when a request reads more than ~10,000 price rows. Since the performance timeline is cached, none does; a table with 40 sparklines costs ~5 ms (measured in #93).
- Serialize Decimal in exactly one place (helper or DTO mapper at the RSC or JSON boundary). Prisma Decimal becomes a string in JSON.
- Foreign currency: current value at the current rate, cost at the historical `Transaction.fxRate`. If a rate is missing, do not add the amount unconverted.

## TypeScript

- No `any`: use `unknown` and narrow it. No non-null assertion (`!`) where the case can be checked.
- Derive types instead of repeating them: `z.infer`, Prisma types, `ReturnType<…>`.

## Prisma

- Spread optional fields conditionally on update/upsert (`...(x != null && { x })`), because Prisma writes `undefined` keys too.
- Writes that belong together go into `prisma.$transaction`.
- Schema changes only through `npx prisma migrate dev --name <description>`, followed by `npx prisma generate`.

## Naming and comments

- Files kebab-case, components PascalCase, hooks `use…`, functions camelCase with a verb, `UPPER_SNAKE_CASE` only for real constants.
- Code, identifiers, comments and UI texts in English. The term is “Depot”, never “Portfolio”.
- Comments explain the why. No references to planning artifacts (“Phase 3”, “Decision [03-03]”).
- `TODO` only with an issue number: `// TODO(#6): …`.
- `eslint-disable` only with a reason in the same comment.

## Tests

- Vitest, files under `__tests__/<file>.test.ts` next to the code.
- Every pure calculation in `src/lib/` has tests, especially everything with money. Tests check input → output, not implementation details.
- A bug fix brings a test that reproduces the bug.
