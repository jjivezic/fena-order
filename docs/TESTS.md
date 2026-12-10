# Tests

```bash
cd server
npm test          # 80 tests: 3 unit files (domain rules) + 5 integration files
npm run typecheck
npm run lint      # ESLint: typescript-eslint, no-console outside the CLI/dev paths
```

The integration files run against the **test database** (`TEST_DATABASE_URL`), which
`globalSetup` resets with `prisma db push --force-reset` at the start of a run; the
unit files need no database. Together they cover:

- pricing (unit): VAT per country, category-scoped vs global coupons, exact
  discount allocation (largest remainder), half-up rounding, invariants
  (`total = subtotal − discount + VAT`, line totals sum to the order total)
- order creation: unknown email, missing price in the customer's currency,
  out-of-stock and back-order products, coupon reuse, VAT from the country table
  (snapshot kept on existing orders when the rate changes, inactive country
  rejected), **concurrent orders for the last unit**
- payments: success, declined attempt and retry, payment after the deadline,
  double payment, idempotent replay (including two racing requests with the same
  key), 404 for a missing order
- refunds: allowed from `PAID` only, stock restored, no double refund, 404 for a
  missing order
- expiry: idempotent handler, abandoned counter, stock release, coupon handed
  back, no expiry before the deadline or after payment, sweeper safety net
- notifications: success, transient retry then success, permanent failure kept as
  a dead letter, re-queue of lost jobs, HTML escaped in email templates
- HTTP: security headers, request id, error envelope, generated OpenAPI document,
  and a probe that proves every row of the module table is mounted

### Client tests

```bash
cd client
npm test          # 41 tests in 8 files, 9 of them flow tests (Vitest + Testing Library + MSW)
```

The server owns the business rules, so the client suite is small. It checks that
the UI shows the right thing and sends the right request.

**Flow tests** render the real app (router, React Query, cart, session) and fake
only HTTP with MSW. They assert on what the user sees and on the requests the UI
sends (`couponCode`, `?email=` scoping, idempotency keys):

- identify by email, browse the catalogue (net and gross price, VAT rate from
  `GET /countries`), fill the cart, apply a coupon, review totals, place the order
- unknown email, out-of-stock line, rejected coupon: the user gets an explanation
  and no order is created
- pay: a failed attempt, then a successful one with a new idempotency key; refund;
  payment disabled once the window has closed
- an expired order shows no actions; the order list is scoped to the customer and
  can be filtered by status

**Unit tests** cover:

- `orderActions` (can pay, can refund) and the countdown formatting (`formatCountdown`)
- money formatting and VAT rounding
- the cart: merge, persistence, corrupt storage
- the product card: net/gross price, add disabled without a price or stock,
  back-order allowed
- the HTTP error mapping

---