# LendLoop

*Borrow what you need. Lend what you don't.*

A neighborhood tool-lending board built with **Next.js (App Router)**, **TypeScript**, **Clerk**, **Convex**, and **n8n** (Docker).

---

## Architecture

```
Next.js (App Router) ──► Clerk (JWT Auth)
         │
         ▼
Convex (Queries, Mutations, RBAC, HTTP Actions)
   ├──► Outbound: ctx.scheduler -> internalAction -> HMAC-SHA256 Webhook -> n8n
   └──◄ Inbound:  n8n Schedule -> Bearer + HMAC-SHA256 -> /api/n8n/overdue-loans & /reminder-ack
```

- **Public view (`/` signed out):** Calls `api.tools.listPublic`, which strictly projects `{ _id, name, category }` for available tools. Zero owner details, emails, or descriptions are exposed.
- **Authenticated view (`/` signed in):** Browse tools with category filters, list/edit/delete your own tools, request borrow date ranges, approve/decline/return incoming requests, and view recent automation activity (`"Reminder sent X ago"`).
- **Role-Based Access Control (RBAC):** Enforced inside Convex queries/mutations (`convex/lib/auth.ts`):
  - `user`: can only mutate their own tools and loans where they are the `lenderId` (approve/decline/return) or `borrowerId` (create/cancel).
  - `admin`: can remove any listing (`removeAnyAsAdmin`), view all loans (`listAllForAdmin`), and mark neighbors as **Trusted Lender** (`toggleTrustedLender`).

---

## Security & Data-Minimization Decisions

1. **Server-Side RBAC in Convex:** UI tabs hide admin/owner actions, but every mutation independently verifies `ctx.auth.getUserIdentity()`, looks up the caller in `users`, and checks ownership or `role === 'admin'`.
2. **Strict Data Minimization:**
   - Unauthenticated `listPublic` returns only `name` and `category`.
   - User emails are stored internally for admin bootstrap only and never returned in neighbor-facing queries.
   - Outbound n8n webhook payloads include only `{ eventId, loanId, eventType, toolName, status, recipientLabel, timestamp }`.
3. **Bidirectional Signed Integration:**
   - **Convex → n8n:** `convex/notifications.ts` signs the JSON body with `HMAC-SHA256` (`N8N_WEBHOOK_SECRET`) in `x-lendloop-signature`. The n8n workflow verifies the signature with `crypto.timingSafeEqual` before processing.
   - **n8n → Convex:** `convex/http.ts` requires `Authorization: Bearer <N8N_API_SECRET>` on `/api/n8n/overdue-loans` and **both** `Bearer` + `HMAC-SHA256` signature on `/api/n8n/reminder-ack`.
   - Secrets live in environment variables and Docker env injection—never in source code or exported workflow JSONs.
4. **Idempotency & Reliability:**
   - `recordAutomationAck` checks `automationLogs.by_idempotency` (`overdue:<loanId>:<YYYY-MM-DD>`) so retries never create duplicate reminders.
   - n8n HTTP/dispatch nodes have `retryOnFail` (3 attempts) and route failures to `LendLoop - Error Handler` (`n8n/workflows/error-handler.json`) so errors are never silent.

---

## Local Setup

### 1. Environment Variables
Copy `.env.example` to `.env.local` (for Next.js) and `.env` (for Docker/n8n):

```bash
cp .env.example .env.local
cp .env.example .env
```

Generate two 32-byte secrets:
```bash
openssl rand -hex 32
```

Set the same `CLERK_JWT_ISSUER_DOMAIN`, `ADMIN_EMAILS`, `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, and `N8N_API_SECRET` in your **Convex Dashboard → Settings → Environment Variables**.

### 2. Install & Run Convex + Next.js
```bash
npm install
npx convex dev
# In another terminal:
npm run dev
```

### 3. Run n8n with Docker
```bash
docker compose up -d
```
1. Open `http://localhost:5678` and complete initial local setup.
2. Import the 3 workflows from `n8n/workflows/`:
   - `error-handler.json`
   - `request-notification.json`
   - `overdue-reminders.json`
3. Activate all workflows.

---

## What I Would Change for Production

1. **TLS & Reverse Proxy:** Put n8n behind NGINX/Caddy with HTTPS, strict IP allowlisting or mTLS, and enable `N8N_SECURE_COOKIE=true`.
2. **HMAC Replay Protection:** Include a signed timestamp header (`x-lendloop-timestamp`) and reject requests older than 5 minutes to prevent replay attacks.
3. **Clerk Webhook Sync:** Sync user creation/role updates via verified Clerk webhooks (`svix`) instead of relying only on first-login `syncCurrentUser`.
4. **External Alerting & Dead-Letter Queue:** Forward `Error Handler` outputs to Slack/PagerDuty and persist failed webhook payloads in a DLQ table in Convex for manual/scheduled replay.
5. **Rate Limiting & Audit Retention:** Add per-user mutation throttling and immutable audit logs with retention policies if handling sensitive user data.
