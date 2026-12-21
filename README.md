# LendLoop

**Borrow what you need. Lend what you don't.**

LendLoop is a neighborhood tool-lending board. Neighbors list tools they're willing to lend, request to borrow from each other for a date range, and get automated notifications and overdue reminders through n8n.

**Stack:** Next.js 15 (App Router) · TypeScript · Clerk · Convex · n8n · Tailwind CSS

---

## Features

**Public page.** A tagline, a read-only list of available tools (name and category only, no owner details) pulled from Convex, and a "Sign in to lend or borrow" button wired to Clerk.

**Signed-in users can:**
- list a tool with a name, category, condition and short description, then edit or delete it
- browse all tools with their availability, filtered by category
- request to borrow a tool for a date range, or withdraw a pending request
- approve or decline requests for their own tools, and mark a loan as returned
- use three views: **My listings**, **My requests** and **Incoming requests**
- see automation activity on each loan, for example "Overdue reminder · sent · 2 days ago"

**Admins can** remove any listing, view all loans, and mark a lender as a **Trusted Lender**. The badge then shows wherever that lender appears.

**Automation (n8n):**
1. **Request notification.** When a request is created or changes status, Convex calls a signed n8n webhook, which notifies the right person.
2. **Overdue reminders.** A daily schedule fetches overdue loans from a signed Convex HTTP endpoint, reminds each borrower, and writes the outcome back to Convex.
3. **Error handler.** Any failed run of either workflow raises an alert.

---

## Architecture

```
 Browser (Next.js + Clerk)
   │  queries / mutations, with Clerk JWT
   ▼
 Convex ──────────────────────────────────────────────┐
   │ mutations change state AND enqueue an             │
   │ automationEvents row in the same transaction      │
   │                                                   │
   │ scheduler → internal action `notifications.deliver`
   │   POST  (HMAC-signed, retries with backoff)       │
   ▼                                                   │
 n8n  "request notification"                           │
   verify HMAC → dedupe on idempotencyKey → notify     │
                                                       │
 n8n  "overdue reminders" (daily)                      │
   GET  /n8n/overdue-loans     (HMAC-signed) ─────────►│
   remind each borrower                                │
   POST /n8n/reminder-status   (HMAC-signed) ─────────►│ idempotent upsert
                                                       │ per (loan, day)
 n8n  "error handler" ◄── any failed execution         │
```

### Code layout

| Path | Purpose |
| --- | --- |
| `convex/schema.ts` | `users`, `tools`, `loans`, `automationEvents` tables and indexes |
| `convex/lib/auth.ts` | `requireUser` / `requireAdmin` helpers used by every function |
| `convex/tools.ts` | Public list, browse, and CRUD on listings |
| `convex/loans.ts` | Borrow requests, approve/decline, cancel, mark returned, activity |
| `convex/admin.ts` | All loans, users, and Trusted Lender toggle |
| `convex/notifications.ts` | Builds the minimal payload and delivers it to n8n with retries |
| `convex/reminders.ts` | Overdue query and idempotent reminder write-back |
| `convex/http.ts` | Signed HTTP endpoints called by n8n |
| `convex/lib/signing.ts` | HMAC-SHA256 sign/verify (Web Crypto), shared by both directions |
| `app/` | Pages: `/`, `/tools`, `/my/listings`, `/my/requests`, `/my/incoming`, `/admin` |
| `n8n/workflows/` | Exported workflow JSON (no secrets inside) |
| `tests/` | Unit tests, including the n8n Code nodes run against the Convex signer |

### Data model

- **users:** Clerk token identifier, display name, email, `role` (`admin` or `user`), `trustedLender`
- **tools:** owner, name, category, condition, description, `available`
- **loans:** tool, a snapshot of the tool name, lender, borrower, start and end dates, and `status` (`requested`, `approved`, `declined`, `cancelled` or `returned`)
- **automationEvents:** one row per automation hand-off: loan, kind, event type, a unique `idempotencyKey`, status, attempts and last error. This table is both the outbox for outbound webhooks and the record of reminder write-backs, and it powers the activity shown on each loan.

---

## Security and data-minimization decisions

**Access control is enforced in Convex, not the UI.** Every query and mutation resolves the caller from the verified Clerk JWT (`ctx.auth`) and checks ownership or role before reading or writing:
- Only the owner can edit a listing. The owner or an admin can delete it.
- Only the lender can approve, decline or mark a loan returned. Only the borrower can withdraw a request. Nobody can borrow their own tool.
- Admin functions call `requireAdmin`. Admin-only queries return `null` to everyone else.
- The Next.js middleware only redirects signed-out visitors. Calling Convex directly gets you nothing the UI wouldn't.

**Roles can't be set by the client.** `role` comes from the server-side `ADMIN_EMAILS` Convex environment variable, matched against the verified email in the JWT. No mutation accepts a role.

**Signed webhooks in both directions.** Every request is signed with HMAC-SHA256 over `timestamp.METHOD.path.body` in an `X-LendLoop-Signature: t=…,v1=…` header:
- Including the method and path stops a signature for one endpoint being replayed against another.
- Timestamps older than 5 minutes are rejected, which bounds replay.
- Comparison is constant-time.
- n8n verifies against the raw request body (the Webhook node has Raw Body on), so formatting differences can't break or bypass the check.

**Secrets stay out of code and exported JSON.** Convex reads secrets from its environment variables, and n8n reads them from its container environment (`$env`). The workflow files contain no secrets, and a test checks the n8n code against the real signer.

**Idempotency:**
- Outbound events have a deterministic key (`request.approved:<loanId>`), so a transition can only be enqueued once.
- n8n drops redeliveries with the same key.
- Reminder write-backs upsert one record per `(loan, day)`, and a `sent` result is never downgraded by a late `failed` retry.
- The overdue endpoint leaves out loans already reminded today, so re-running the daily workflow doesn't message anyone twice.

**Failures are visible:**
- Outbound delivery retries with exponential backoff (2, 4, 8 and 16 seconds). After 5 attempts the event is marked `failed`, which shows on the loan and in the Convex logs.
- n8n HTTP nodes retry, and the reminder step catches its own errors so the failure is still written back.
- An error workflow alerts on any failed execution.

**Data minimization:**
- The public page shows only tool names and categories.
- Signed-in browsing shows an owner's display name and Trusted badge, never their email.
- Webhook payloads carry only what's needed to notify one person: their name and email, the tool name, dates, the status, and the other party's display name.
- The overdue endpoint returns only the borrower's name and email for each overdue loan.

**Input hygiene:**
- Server-side validation covers lengths, an allowlist of categories and conditions, real calendar dates, no past start dates, and a 30-day maximum.
- Per-user caps limit open requests and listings.
- Control characters are stripped from text.
- Next.js sends basic security headers.

---

## Local setup

**Prerequisites:** Node 20+, Docker, a free [Clerk](https://clerk.com) account and a free [Convex](https://convex.dev) account.

### 1. Install

```bash
npm install
cp .env.example .env.local
```

### 2. Clerk

1. Create a Clerk application.
2. Copy the publishable and secret keys into `.env.local`.
3. In Clerk, go to **JWT Templates → New template → Convex**, and keep the name `convex`. Make sure the template includes the `email` and `name` claims (the Convex preset does).
4. Copy the template's **Issuer** URL.

### 3. Convex

```bash
npx convex dev          # logs in, creates a deployment, writes CONVEX_* to .env.local
```

In a second terminal, set the server-side environment:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://your-app.clerk.accounts.dev
npx convex env set ADMIN_EMAILS you@example.com
npx convex env set N8N_WEBHOOK_SECRET "$(openssl rand -hex 32)"   # note it for n8n
npx convex env set N8N_REQUEST_WEBHOOK_URL https://<your-tunnel>/webhook/lendloop-request
```

A cloud Convex deployment can't reach `localhost`, so expose n8n with a tunnel, for example `cloudflared tunnel --url http://localhost:5678` or `ngrok http 5678`, and use that URL above. If `N8N_REQUEST_WEBHOOK_URL` is unset, events are recorded as `skipped` and the app still works.

### 4. n8n

```bash
cp n8n/.env.example n8n/.env
#   LENDLOOP_WEBHOOK_SECRET  = the same value as N8N_WEBHOOK_SECRET above
#   LENDLOOP_CONVEX_SITE_URL = https://<deployment>.convex.site   (note: .site)
#   N8N_ENCRYPTION_KEY       = openssl rand -hex 32
docker compose up -d
```

Then open http://localhost:5678 and set up the workflows:
1. Create the owner account.
2. Import the three files from `n8n/workflows/`, either through **Workflows → Import from file**, or with:
   `docker compose exec n8n n8n import:workflow --separate --input=/workflows`
3. Open **LendLoop: request notification** and **LendLoop: overdue reminders**. In **Settings → Error workflow**, choose **LendLoop: error handler**.
4. Activate the request-notification and overdue-reminders workflows.

To test reminders without waiting a day, open **overdue reminders** and click **Execute workflow**.

### 5. Run the app

```bash
npm run dev        # Next.js on http://localhost:3000 and `convex dev` together
```

Sign in with an email listed in `ADMIN_EMAILS` to see the **Admin** tab. Use a second browser profile as another neighbor to walk through a full loan.

### Environment variables

| Where | Name | Purpose |
| --- | --- | --- |
| `.env.local` | `NEXT_PUBLIC_CONVEX_URL`, `CONVEX_DEPLOYMENT` | Written by `npx convex dev` |
| `.env.local` | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk keys |
| Convex env | `CLERK_JWT_ISSUER_DOMAIN` | Issuer of the Clerk `convex` JWT template |
| Convex env | `ADMIN_EMAILS` | Comma-separated admin emails |
| Convex env | `N8N_REQUEST_WEBHOOK_URL` | n8n webhook for request notifications |
| Convex env | `N8N_WEBHOOK_SECRET` | Shared HMAC secret |
| `n8n/.env` | `LENDLOOP_WEBHOOK_SECRET` | Same shared HMAC secret |
| `n8n/.env` | `LENDLOOP_CONVEX_SITE_URL` | Convex HTTP actions base URL (`.convex.site`) |
| `n8n/.env` | `LENDLOOP_REQUEST_WEBHOOK_PATH` | Path that Convex signs (default `/webhook/lendloop-request`) |
| `n8n/.env` | `N8N_ENCRYPTION_KEY`, `WEBHOOK_URL` | n8n instance settings |

### Checks

```bash
npm run typecheck   # TypeScript
npm test            # signing, dates, and the n8n Code nodes against the Convex signer
npm run build       # production build
```

`convex/_generated/` is committed so the project typechecks before your first `npx convex dev`, which regenerates it.

---

## Running this in production

See [docs/PRODUCTION.md](docs/PRODUCTION.md). In short, I'd change these:

- **Real notification channels:** swap the mock nodes for email or Slack nodes using n8n credentials.
- **Secret handling:** keep secrets in a secret manager and rotate them using two accepted keys at once.
- **Database-backed deduplication in n8n**, instead of workflow static data.
- **Rate limiting and abuse controls** on mutations.
- **Monitoring and alerting** (Sentry, plus a log drain for Convex).
- **A test suite against a Convex test deployment**, for example with `convex-test`.
- **Data retention and export or delete tooling.**
