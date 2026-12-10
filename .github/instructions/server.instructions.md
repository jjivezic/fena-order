---
description: "Use when adding or changing an API endpoint, a service, a pg-boss job, a Prisma model or migration, or anything under server/."
applyTo: 'server/**'
---
# Server rules — Fena Orders API

## Layout

```
prisma/            schema.prisma, migrations/, seed.ts
src/domain/        pure rules: pricing, coupon, stock, orderStatus, vat, money, errors
src/modules/<x>/   <x>.routes.ts -> <x>.controller.ts -> <x>.service.ts
                   (+ <x>.schemas.ts where input needs validating, <x>.dto.ts)
src/jobs/          pg-boss handlers (expireOrder, processNotification) + sweep.ts
src/http/          apiRouter, module table (httpModules), openapi.ts
test/unit/         one file per domain rule (pricing, domain, templates)
test/integration/  one <module>.test.ts per module
```

File names inside a module carry the module name (`orders/orders.service.ts`, not
`orders/service.ts`). The basename alone then identifies the file in Quick Open,
collapsed tabs, review file lists and stack traces; the price is that imports
within the folder repeat it (`./orders.service`). When adding a module, follow that
name, not the shorter one.

## Rules

- `<x>.routes.ts` declares the route, `<x>.controller.ts` maps HTTP, `<x>.service.ts`
  holds the logic, `<x>.schemas.ts` validates input, `<x>.dto.ts` is the response shape
  (one Zod object, also registered in OpenAPI).
- `src/domain/` is pure: no Express, no Prisma, no logging.
- Dependencies come from `AppContext` (`db`, `queue`, `mailer`); a service never
  imports a global client.
- Every route gets a row in `httpModules` (`src/modules/index.ts`); it drives mounts,
  smoke probes and the OpenAPI coverage test.
- State changes are one conditional write: `updateMany({ where: { id, status: X } })`,
  then `count === 0` -> `ConflictError`. No read-then-write, no guard SELECT.
- Money is an integer in minor units, percentages rounded once per line, arithmetic
  in `src/domain/money.ts`. VAT and country data come from the `countries` table.
- Throw an `AppError` subclass with a `SCREAMING_SNAKE` code. No `try/catch` in
  handlers; Express 5 sends rejections to `src/middleware/errorHandler.ts`.
- Enqueue pg-boss jobs **after** commit; the sweeper recovers lost ones.
- Lock multiple rows in a fixed order (product id) to avoid deadlocks.

## Gate

```bash
npm --prefix server run typecheck && npm --prefix server run lint && npm --prefix server test
```

Formatting and lint details belong to `server/eslint.config.mjs`; do not restate them
here. That file is the only place where a rule is on or off.
