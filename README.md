# Fena — Orders module

Full-stack implementation of the Orders module described in the Fena engineering
assessment: order creation with multi-currency pricing, VAT and per-customer
coupons, simulated payments, automatic expiry after 10 minutes, asynchronous
confirmation email with retries, and full refunds.

- **`server/`** — Node 20, TypeScript, Express 5, Prisma, PostgreSQL, pg-boss (durable job queue)
- **`client/`** — React 19 (with the React Compiler), Vite, TypeScript, TanStack Query, Tailwind

PostgreSQL is the only external service: email is simulated in-process, so no mail
server or SMTP catcher is required.

Documentation: [architecture](docs/ARCHITECTURE.md) ·
[decisions & assumptions](docs/DECISIONS.md) ·
[production readiness](docs/PRODUCTION_READINESS.md) ·
[tests](docs/TESTS.md) ·
[AI usage](docs/AI_USAGE.md). The rules an AI assistant must follow are
[`AGENTS.md`](AGENTS.md) (general, reusable across projects) plus
`.github/instructions/*` (this repository's server, client and test facts, attached by
file pattern). `.github/copilot-instructions.md` and `CLAUDE.md` resolve to the same
files.

---

## Quick start

### 1. Start PostgreSQL

```bash
createdb fena && createdb fena_test
```

`server/.env.example` already points at
`postgresql://postgres@127.0.0.1:5432`, so a local install needs no changes. If
PostgreSQL runs elsewhere (different port, container, password), update
`DATABASE_URL` and `TEST_DATABASE_URL` accordingly.

### 2. Backend

```bash
cd server
cp .env.example .env      # the defaults match a local PostgreSQL on 5432
npm install
npm run db:migrate        # applies prisma/migrations
npm run db:seed           # initial customers + products
npm run dev:all           # API on :3000 + background worker, one command
```

`dev:all` runs the API and the worker together (prefixed `api` / `worker` output).
Run them separately with `npm run dev` and `npm run worker` if you prefer two
terminals.

### 3. Frontend

```bash
cd client
npm install
cp .env.example .env      # only needed if you change the ports below
npm run dev               # http://localhost:5173 (proxies /api to :3000)
npm run lint              # ESLint: typescript-eslint + react-hooks (compiler rules)
```


## Demo walkthrough

1. Open <http://localhost:5173>, pick `amelia@example.com`.
2. Add **Elin Chair ×2** and **Aura Headphones ×1** to the cart, open the cart.
3. Click the `FURNITURE20` coupon — it applies immediately (no code to type: the
   server only accepts this customer's coupons, and they are all listed). The
   discount applies to the chair line only, VAT is recalculated on the discounted
   base, and the total updates.
4. **Place order** — you land on the order page with a live 10-minute countdown.
   Stock is already reserved.
5. **Simulate failed payment** — a `402` is shown, the attempt is recorded, the
   order stays pending and its payment status becomes **Payment failed** (retry allowed).
6. **Simulate successful payment** — status becomes `COMPLETED` / `PAID`,
   `completedOrdersCount` increases, a confirmation notification is queued, and the
   worker "delivers" it: the processor logs the message text in the worker terminal
   (the outbox itself is an API concern, covered by the server tests rather than
   shown in the UI).
7. **Refund order** — status and payment status become `REFUNDED`, a `REFUND`
   attempt is recorded and stock is returned.
8. Switch to `declan@example.com` (Ireland / EUR) — prices, 23% VAT and the
   electronics-only coupon behave differently.
9. Create an order and leave it unpaid. The worker expires it once the window
   closes (`abandonedOrdersCount++`, stock released). The window is
   `ORDER_EXPIRY_MINUTES` (default `10`) — set it to `1` in `server/.env` if you
   do not want to wait ten minutes for the demo.
10. The **Orders** page lists all orders with filter by status.

### Email is simulated

`ConsoleMailer` writes the confirmation to the process log — nothing is delivered
and no provider is involved. What the brief asks for is the behaviour *around* the
send, so the interesting part is the outbox, not the transport:

1. The payment commits first, and a `notification` row (the outbox) is written in
   the same transaction. The email is never sent inside the request, so a failing or
   slow mail server cannot roll back a payment.
2. The worker picks the row up and sends it; on success the row becomes `SENT`.
   On a transient failure it increments `attempts` and rethrows, so pg-boss retries
   with backoff — the row stays `QUEUED` in between.
3. After `NOTIFICATION_MAX_ATTEMPTS` the row becomes `FAILED` and is kept as a dead
   letter: the order is unaffected and the failure stays inspectable, instead of
   being retried forever or silently dropped.
4. If the process died between commit and enqueue, the per-minute sweeper re-queues
   rows that are still `QUEUED` with zero attempts.

`test/integration/jobs.test.ts` drives all of it with `FakeMailer`: transient
failure then success, permanent failure kept as a dead letter, and a lost job
recovered by the sweeper. The payment stands in every case.

---

## API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | liveness |
| `GET` | `/api/products` | product catalogue with both currency prices |
| `GET` | `/api/customers?email=` | customer profile, currency, country and coupons |
| `POST` | `/api/orders/quote` | price a basket (no persistence) |
| `POST` | `/api/orders` | create an order, reserve stock, schedule expiry |
| `GET` | `/api/orders?status=&paymentStatus=&email=` | list orders, newest first |
| `GET` | `/api/orders/:id` | order with items, payments and notifications |
| `POST` | `/api/orders/:id/payment` | `{ outcome: "SUCCESS" \| "FAILURE", idempotencyKey? }` |
| `POST` | `/api/orders/:id/refund` | full refund of a paid order |


### API documentation

With the server running, interactive docs are available at <http://localhost:3000/api-docs>.
The spec is **generated from the same Zod schemas that validate requests**, and the
response schemas come from the `*.dto.ts` modules.

### Statuses

The order carries two independent statuses, which the UI shows side by side:

| Order `status` | Meaning | Payment `paymentStatus` | Meaning |
|---|---|---|---|
| `PENDING` | Created, stock reserved, awaiting payment | `UNPAID` | Nothing charged yet |
| `COMPLETED` | Paid and confirmed | `FAILED` | Last attempt declined — still retryable until expiry |
| `EXPIRED` | Not paid within 10 minutes; stock released | `PAID` | Charged successfully |
| `REFUNDED` | Paid, then fully refunded | `EXPIRED` | Payment window closed without payment |
| | | `REFUNDED` | Money returned |

## Project structure

```
server/
  prisma/schema.prisma        data model + migration + seed
  src/domain/                 pure pricing, VAT, coupon, stock and payability rules
  src/modules/                one folder per capability; each has
                              *.routes.ts (paths), *.controller.ts (HTTP),
                              *.service.ts (use cases), *.schemas.ts (request Zod),
                              *.dto.ts (response Zod + inferred types / OpenAPI)
  src/jobs/                   expiry, notification delivery, sweeper, queue wiring
  src/queue/                  JobQueue interface + pg-boss implementation
  src/mail/                   console mailer + confirmation template
  src/worker.ts               background worker process
  src/app.ts                  Express composition root (middleware order + mounting)
  src/lib/logger.ts           pino logger (pretty in development, JSON elsewhere)
  src/lib/shutdown.ts         signal handling, watchdog and explicit exit for both processes
  src/middleware/             cross-cutting HTTP middleware: requestId, requestLogger,
                              errorHandler + notFoundHandler (auth would live here too)
  src/http/apiRouter.ts       turns the module table into an Express router
  src/http/openapi.ts         OpenAPI document generated from the Zod schemas
  src/http/docs.ts            Swagger UI mounted outside production
  src/modules/index.ts        HTTP module table: prefix, router, guards, probes
  test/                       unit + integration suites
client/
  src/app/                    providers, router, layout
  src/shared/                 http client, ui primitives (Card, QuantityStepper), money/date helpers
  src/features/customer/      email identification, session, customer API
  src/features/catalog/       products API, product card, products page
  src/features/cart/          cart state, cart summary, mobile cart bar
  src/features/orders/        orders API + hooks, checkout, order list/detail, payment actions
docs/                         architecture, decisions, production readiness, AI usage
```

---

