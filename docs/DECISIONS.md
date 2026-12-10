# Technical decisions, assumptions and limitations (8.4)

## Key decisions

| Decision | Why | What it costs |
|---|---|---|
| **State lives only in PostgreSQL** — API keeps nothing between requests | any instance can serve any request, and a restart loses nothing | every read hits the database (no in-process cache) |
| **The queue is a table in the same database** (pg-boss) | the job is enqueued in the same transaction as the order, so "order created" and "expiry scheduled" cannot disagree | the queue scales with the database, not on its own |
| **State changes are conditional writes** (`UPDATE … WHERE status = ?`, then check the row count) | paying twice, expiring a paid order and two orders racing for the last unit all resolve to "exactly one wins" | no transition table; each handler must get its guard right, which the tests pin down |
| **A separate worker process** runs expiry and email | email latency and retries never occupy request capacity; the API is free to be scaled for traffic only | one more process to deploy |
| **Email goes through an outbox row**, not a direct send | a failed or slow mail server cannot roll back a payment, and nothing is lost if the process dies | delivery is eventually consistent; retries need a dead-letter policy |
| **Pricing is a pure function over a snapshot** (`domain/pricing.ts`) | VAT, coupons and rounding are unit-tested without a database, and the rate cannot drift on old orders | prices must be passed in; no lazy joins |
| **The order snapshots money, VAT and country** | a later rate, coupon or profile change never rewrites history | a few duplicated columns |
| **Integer minor units everywhere** | no floating point in money; rounding happens once, per line, half-up | every boundary has to convert |
| **The API is generated from Zod** (`/api-docs`, non-production only) | one schema validates the request and documents it, so the contract cannot drift | a small runtime cost and a coverage probe in the tests |

## Technology choices

| Choice | Reason |
|---|---|
| **Node 20 + TypeScript** (strict) | required by the brief; one language on both sides, and the domain types carry the rules |
| **Express 5** | async handlers forward rejections to a single error boundary, so route handlers need no `try/catch`; small enough to read in one sitting |
| **PostgreSQL + Prisma** | the data is relational (orders, items, coupons); the queue lives in the same store; migrations are explicit files in the repo |
| **pg-boss** | durable jobs, delayed start, retries with backoff and cron, all inside Postgres — no Redis or broker to run locally for this volume |
| **Zod** | one schema per boundary, parsed once, with error issues normalised into a stable `{ field, message }` shape |
| **pino** | structured JSON logs with a request id, pretty in development, no configuration needed in production |
| **React 19 + Vite + TanStack Query** | the client is a small SPA; the query cache handles polling, invalidation and retries that would otherwise be hand-written |
| **React Compiler** | removes manual memoisation; the client therefore never uses `useMemo` / `useCallback` |
| **Tailwind** | styling stays next to the markup; no separate CSS files to keep in sync |

## Business assumptions

The brief leaves these open; each is implemented one way and stated here so the choice is visible.

- **The email identifies the customer.** There is no login (registration and authentication are out of scope).
- **Stock is reserved when the order is created, not when it is paid.** An order that expires or is refunded returns the stock.
- **The payment window starts at creation** and lasts `ORDER_EXPIRY_MINUTES` (default 10). Expiry is driven by the worker, never by the browser.
- **Coupons are per customer and are listed, not typed.** The server only accepts a coupon that belongs to the identified customer; an expired or used coupon is rejected.
- **A coupon discounts matching lines only** when it has a category, the whole basket when it is null. The discount is allocated per line with largest remainder, so line totals always sum to the discount.
- **VAT is the standard rate of the delivery country**, computed on the discounted line totals. Catalogue prices exclude VAT.
- **`orderCurrency` comes from the customer and is never converted.** A missing price in that currency is a rejection, not a fallback.
- **A declined payment does not end the order** — the customer may retry until the window closes. A successful one may be refunded in full, once.
- **The counters mean events, not orders in a state:** paying increments `completedOrdersCount`, an unpaid expiry increments `abandonedOrdersCount`, and a refund keeps the order counted as completed.

## Known limitations


- **No authentication or authorisation.** Anyone who knows an email address can see and pay that customer's orders. The first thing to add before production.
- **No rate history.** VAT is one current value per country; orders keep a snapshot, so history is safe, but a future rate cannot be scheduled in advance.
- **Payments and email are simulated.** The outcome is stated by the caller; the confirmation is written to the worker log.
- **A failed notification is kept, but nothing acts on it.** After the last attempt the row becomes `FAILED` and stays as a dead letter; there is no re-send action, no admin view and no alert, so recovering one is a manual database task.
- **Refund rules are minimal.** A paid, completed order can be refunded once, in full, at any time, with no reason and no approval; stock returns immediately, without waiting for the goods.
- **One currency per order, no conversion** and no partial refunds — both outside the brief.
- **The order list is capped** (`limit`, max 100) and has no pagination or cursor.
- **The client polls** (order detail every 10 s while pending, list every 60 s) instead of receiving push updates.
- **Single-instance locally.** Nothing in the code depends on it, but only one API and one worker were run in practice.
