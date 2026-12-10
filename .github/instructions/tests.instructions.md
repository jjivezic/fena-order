---
description: "Use when writing or fixing a test, fixture, mock handler or test harness entry."
applyTo: 'server/test/**,**/*.test.ts,**/*.test.tsx'
---
# Testing rules — Fena Orders

Harness facts; the general testing rules are in `AGENTS.md`.

## Server (`server/test/`)

- Tests use a **real Postgres** (`fena_test`) with Vitest in `singleFork` mode.
  `globalSetup` runs `prisma db push --force-reset`; `setup.ts` repoints
  `DATABASE_URL`.
- Each test starts with `truncateAll()` then `seedCatalog()` (4 customers, 10
  products, 2 countries), both in `server/test/helpers.ts`.
- Build the app with `buildApp(ctx)`, drive it with supertest, pass `FakeQueue` and
  `FakeMailer`.
- Assert on the database (`db.order.findUnique`, `product.inStock`) before the
  response body.
- Concurrency tests send two parallel requests and assert exactly one wins
  (`oversell`, `double refund`).
- `test/unit/` covers pure `src/domain/` rules; `test/integration/` covers anything
  touching Postgres, one file per module.

## Client (`client/src/**/*.test.ts(x)`)

- Test files sit next to the code (`status.test.ts`, `checkout.flow.test.tsx`).
  `src/test/` is harness only, never a test file.
- Flow tests use `renderApp` (real router and providers, fresh `QueryClient`).
  Network is MSW with `onUnhandledRequest: 'error'`, so a missing handler fails.
- Assert roles, text and side effects, not CSS classes.
- For timer-dependent behaviour, inject `now` (see `formatCountdown`); do not freeze time.

The gate is the two package gates in `server.instructions.md` and
`client.instructions.md`; there is no separate test command to remember.
