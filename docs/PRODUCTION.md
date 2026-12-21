# What I'd change to run LendLoop in production

The take-home is built so the core decisions are already production-shaped: access checks on the server, signed and idempotent integration, and a transactional outbox. This is what I'd add or change before real neighbors used it.

## Integration and n8n

- **Real channels.** Replace the two mock nodes with Send Email (SMTP or SendGrid) or Slack nodes using n8n credentials. Add per-user notification preferences and an unsubscribe link.
- **Durable deduplication.** Workflow static data is fine for one n8n instance, but it isn't shared across queue-mode workers. I'd move it to Postgres or Redis keyed by `idempotencyKey`, with a TTL.
- **Queue mode.** Run n8n in queue mode (Redis plus workers) on Postgres instead of SQLite, with backups.
- **Key rotation.** Accept two secrets during a rotation window (`v1` signed with either key) so rotating needs no downtime. Keep secrets in a secret manager, not `.env` files.
- **Network.** Put n8n behind HTTPS with a stable domain, restrict the editor UI by SSO or IP, and expose only `/webhook/*` publicly.
- **Dead-letter handling.** Add an admin view in LendLoop that lists `failed` automation events and a "retry" button that re-schedules delivery.
- **Pagination.** The overdue endpoint returns up to 500 loans. At scale, paginate with a cursor and process the results in batches.

## Application

- **Rate limiting.** Add per-user and per-IP limits on mutations (for example with `@convex-dev/rate-limiter`) beyond the current per-user caps.
- **Roles.** Move admin assignment from an environment allowlist to Clerk organization roles or a managed admin table with an audit log.
- **Audit log.** Record admin actions (removing a listing, granting trust) with who did it and when.
- **Moderation.** Add reporting of listings and users, image uploads with scanning, and profanity filtering.
- **Date overlap.** Allow future bookings on a tool that's out on loan, with overlap checks, instead of a single `available` flag.
- **Time zones.** Store each user's time zone so "overdue" and reminder times follow local midnight rather than UTC.

## Quality and operations

- **Tests.** Add `convex-test` suites for every permission rule, end-to-end tests (Playwright) for the main flows, and run CI on every PR.
- **Observability.** Add Sentry for the frontend and Convex functions, a Convex log drain to Datadog, and alerts on failed events and n8n error-workflow runs.
- **Environments.** Use separate dev, staging and prod Convex deployments and Clerk instances, and preview deployments per PR.
- **Security.** Add a Content-Security-Policy, dependency scanning, a regular review of the Clerk session settings, and a pen-test checklist against the OWASP ASVS.

## Privacy

- **Retention.** Purge `automationEvents` after 90 days and anonymize finished loans after a year.
- **User rights.** Add self-service data export and account deletion that cascades to listings and anonymizes loan history.
- **Disclosure.** Publish a privacy notice listing processors (Clerk, Convex, n8n host, email provider) and the minimal data each one receives.
