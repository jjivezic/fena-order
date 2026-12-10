# High-level architecture (8.3)

```mermaid
flowchart TB
  SPA["React SPA<br/>products · cart · checkout · orders"]
  API["API server<br/>Express 5, stateless"]
  BG["Worker process<br/>job handlers + per-minute sweeper"]
  DB[("PostgreSQL<br/>domain tables + job queue (pgboss)")]
  PAY["Payment service<br/>charge · refund · webhooks"]
  MAIL["Email service<br/>transactional delivery"]

  SPA -->|"HTTPS /api"| API
  API -->|"transactional write"| DB
  API -->|"enqueue after commit"| DB
  API -->|"charge / refund"| PAY
  PAY -.->|"webhook: result"| API
  BG -->|"fetch, lock, retry"| DB
  BG -->|"send confirmation"| MAIL
```

**This is the production shape.** Locally the two external services are simulated, and only
they: `ConsoleMailer` writes the confirmation to the worker log instead of calling an email
service, and the payment outcome travels in the request (`SUCCESS` / `FAILURE`) instead of
coming back from a provider. Everything around them runs for real — the same conditional
writes, retries, backoff and idempotency that a provider would exercise are the code paths the
tests drive.

## Components and responsibilities

| Component | Responsibility |
|---|---|
| **React SPA** | Browse products, cart, checkout review, order list and detail, trigger payment and refund, show the countdown. Renders and sends only — every rule and every amount comes from the API. |
| **API server** | Validation (Zod), pricing with VAT and coupons, order and payment state transitions, transactional writes, enqueue after commit. Holds no state between requests, so several instances can run side by side. |
| **Worker process** | Consumes `order.expire` and `email.send`, and runs `order.sweep` once a minute as a safety net. Separate process so email latency and retries never occupy request capacity. |
| **PostgreSQL** | System of record **and** the queue (`pgboss` schema). One durable store means the enqueue is part of the same transaction — no dual write, no lost message. |
| **Payment service** | Charges a stored payment method and returns the result by webhook. The order state change stays in this system: the webhook triggers the same conditional `PENDING → COMPLETED` update the simulator triggers today. |
| **Email service** | Transactional delivery with bounce and complaint reporting. The message is built here and handed over; delivery failure changes the notification row, never the order. |

## Data flows

1. **Read** — SPA → API → PostgreSQL. Nothing is cached between requests.
2. **Write** — one transaction: conditional stock update, coupon marked used, order plus items, outbox row. The job is enqueued **after** commit, so a crash still leaves an order the sweeper will expire.
3. **Payment** — production: the API calls the payment service and records the attempt, the result arrives later as a webhook, and the webhook performs the conditional status transition; the client sees it on its next poll. Locally the same transition runs inside the request, because the simulator has no delay to model.
4. **Background** — the worker claims a job, performs the transition idempotently, calls the email service, retries with backoff, and ends in a dead letter instead of an infinite loop.

## Implemented, simulated, and still required

| Capability | Here | Before production |
|---|---|---|
| HTTP API | implemented — Express 5, single process | several stateless instances behind a load balancer |
| API contract | implemented — `/api-docs` generated from the Zod schemas, non-production only | versioned artefact plus contract tests in CI |
| Queue and scheduling | **implemented** — pg-boss on PostgreSQL: delayed jobs, retries, backoff, cron | keep at this volume, or move to SQS/RabbitMQ if other services need the same events |
| Background worker | **implemented** — separate process, graceful shutdown | separate deployment, autoscaled on queue depth |
| Database | PostgreSQL, local | managed instance with backups, point-in-time recovery and connection pooling |
| Email service | **simulated** — `ConsoleMailer` writes to the log | the service above: provider integration, bounce webhooks, suppression list |
| Payment service | **simulated** — the request states the outcome | the service above: saved payment method, webhook with signature verification |
| Refunds | **simulated** — local status transition | refund call on the payment service plus reconciliation of its settlement report |
| Auth | out of scope per the brief — the customer is identified by email | login and ownership checks on every order route |
| Delivery | local processes | CI/CD pipeline, secrets handling, zero-downtime migrations |

## Why this shape

The brief's constraints — several instances, background work independent of requests, restarts and
partial failures — land on two decisions. **State lives in PostgreSQL only**, so an API instance can die
at any moment. And **the queue lives in the same database**, so "the order was created" and "the expiry
job exists" are one atomic fact instead of two systems that can disagree.

The two external services are drawn as they would be in production because that is where the two
requirements that shape this design come from: email must never delay or undo a payment, and a payment
result may arrive after the request that started it. Both are handled the same way in either
environment — an outbox row plus a job for email, and a conditional write for the payment result — so
swapping the simulator for a provider changes who is called, not how the state transitions.
