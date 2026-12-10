# Production readiness (8.6)

Seven things separate this from production:

- **Real providers.** An email provider behind the existing `Mailer` interface, and a payment
  provider with a webhook endpoint and signature verification, instead of the caller stating the
  outcome.
- **Database: backups and migrations.** Automated backups with a rehearsed restore, not a backup
  nobody has opened. `prisma migrate deploy` runs before the new code, and migrations stay
  backwards compatible, because the API and the worker are not replaced at the same instant.
- **Delivery.** A Docker image — the API and the worker share one codebase and differ only by
  entrypoint — and a CI/CD pipeline that runs typecheck, lint, tests against a Postgres service and
  the migration before releasing.
- **Monitoring.** Centralised logs (already JSON with a request id), metrics for error rate, queue
  depth and failed notifications, and alerts on them.
- **Authentication.** Ordering identifies the customer by email today; production needs a login and
  an ownership check on every route.

Known limitations of the implementation — one VAT rate per country, no re-send for a failed
notification, seeded reference data — are in [`DECISIONS.md`](DECISIONS.md).
