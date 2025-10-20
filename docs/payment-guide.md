# Payment Guide: Setup, Deployment Runbook, Analytics, and Risks

This guide documents how to set up, test, deploy, monitor, and support a payment flow for this Next.js app running on Cloudflare Workers using @opennextjs/cloudflare. It is developer-focused and intended for engineering, SRE, and support teams.

Note: The repository does not ship a production payment integration by default. This guide establishes conventions, environment variables, and operational practices so you can add or swap providers (e.g., Alipay/WeChat) behind a feature-flagged interface and use a mock adapter locally and in staging.

---

## 1) Setup and local testing

### 1.1 Environment variables

Define all configuration via environment variables. Secrets should be stored as Cloudflare Worker secrets; non-secrets can be regular vars.

Common (non-secret unless noted):
- PAYMENT_PROVIDER: mock | alipay | wechat
- PAYMENTS_ENABLED: "true" | "false" (feature flag to allow disabling payments globally)
- PAYMENTS_SANDBOX: "true" | "false" (treat environment as sandbox)
- PAYMENT_SUCCESS_URL: URL to redirect after success, e.g. https://example.com/pay/success
- PAYMENT_CANCEL_URL: URL to redirect on cancel/failure
- SITE_URL: Public base URL for this app, e.g. https://news.example.com

Alipay (secrets):
- ALIPAY_APP_ID
- ALIPAY_PRIVATE_KEY (PKCS1 or PKCS8)
- ALIPAY_PUBLIC_KEY (used for signature verification)
- ALIPAY_NOTIFY_URL (webhook callback URL, typically https://<domain>/api/payments/webhook/alipay)
- ALIPAY_RETURN_URL (front-end return URL after authorization)

WeChat Pay (secrets):
- WECHAT_APP_ID
- WECHAT_MCH_ID
- WECHAT_API_KEY (v2) or WECHAT_APIv3_KEY
- WECHAT_CERT_PEM and WECHAT_KEY_PEM (if certificate-based signing)
- WECHAT_NOTIFY_URL (webhook callback URL)

Generic webhook secret (optional, for aggregators):
- PAYMENT_WEBHOOK_SECRET

Where to set them:
- Development (Next.js dev server): create a .env.local in the project root. Example below.
- Cloudflare Worker (preview/prod):
  - Secrets: wrangler secrets put <NAME>
  - Vars: add to wrangler.toml [vars] or via wrangler --var at deploy time

Example .env.local (do not commit):
```
PAYMENT_PROVIDER=mock
PAYMENTS_ENABLED=true
PAYMENTS_SANDBOX=true
SITE_URL=http://localhost:3000
PAYMENT_SUCCESS_URL=http://localhost:3000/pay/success
PAYMENT_CANCEL_URL=http://localhost:3000/pay/cancel
```

Example .dev.vars for Cloudflare wrangler dev (do not commit):
```
PAYMENT_PROVIDER="mock"
PAYMENTS_ENABLED="true"
PAYMENTS_SANDBOX="true"
SITE_URL="http://127.0.0.1:8787"
PAYMENT_SUCCESS_URL="http://127.0.0.1:8787/pay/success"
PAYMENT_CANCEL_URL="http://127.0.0.1:8787/pay/cancel"
```

### 1.2 Feature flags

Use env-based flags so you can toggle behavior without redeploy:
- PAYMENTS_ENABLED: Kill-switch for all payments. Set to "false" to instantly disable real payments.
- PAYMENTS_SANDBOX: Run in sandbox where provider supports it.
- PAYMENT_PROVIDER: Selects provider implementation; set to mock in dev/staging.
- VERIFY_WEBHOOK_SIGNATURES: "true" | "false" (default true in prod) for strict webhook enforcement.
- FALLBACK_TO_REDIRECT: "true" to use full-page redirects instead of popups when needed.

### 1.3 Mock adapter

The mock adapter lets you test end-to-end without real credentials:
- Initiate payments and simulate success/failure.
- Simulate provider webhook callbacks to your app.

Suggested behavior:
- When PAYMENT_PROVIDER=mock, your "create payment" function should return deterministic test URLs and an in-memory/stateful record (or D1 row) with a status of created.
- A mock confirmation URL (e.g., /api/payments/mock/confirm?id=...) flips status to succeeded or failed.
- Webhook simulation: curl your webhook endpoint with a payload matching production shape.

Example webhook simulation:
```
curl -X POST \
  http://localhost:3000/api/payments/webhook/mock \
  -H 'Content-Type: application/json' \
  -d '{
    "id": "evt_mock_123",
    "type": "payment.succeeded",
    "data": {
      "payment_id": "pay_mock_001",
      "amount": 1999,
      "currency": "CNY",
      "order_id": "order_12345",
      "provider": "mock"
    }
  }'
```

### 1.4 Local testing

- Next.js dev server:
  - pnpm dev
  - App runs at http://localhost:3000
- Cloudflare Worker preview with open-next packaging:
  - pnpm preview (builds the worker and runs wrangler dev)
  - App runs at http://127.0.0.1:8787
- Optional D1 local database (for analytics/test state):
  - Configure wrangler.toml D1 binding (uncomment DB in wrangler.toml and set ids)
  - Apply migrations: wrangler d1 migrations apply <DB_NAME>
  - Execute SQL: wrangler d1 execute <DB_NAME> --command "SELECT * FROM counters;"

---

## 2) Operations runbook

### 2.1 Pre-deploy checklist
- Verify secrets configured in Cloudflare: ALIPAY_*, WECHAT_*, PAYMENT_WEBHOOK_SECRET as needed.
- Set non-secret vars: SITE_URL, PAYMENT_SUCCESS_URL, PAYMENT_CANCEL_URL, PAYMENT_PROVIDER.
- Confirm PAYMENTS_ENABLED=false if performing a dark rollout first.
- Ensure wrangler.toml has correct bindings (ASSETS is preconfigured; enable D1 if used).
- Validate webhook endpoints are reachable from the public internet in the target environment.

### 2.2 Deployment

- Build worker bundle: pnpm build:worker
- Deploy via Wrangler: wrangler deploy
- Verify deployment:
  - Healthcheck: load homepage and any payment test page.
  - Logs: wrangler tail to watch runtime logs.
  - If D1 used: run a quick sanity query.

### 2.3 Webhook callback configuration

- In provider console, set notify/callback URL to your deployment:
  - Example: https://<your-domain>/api/payments/webhook/alipay
  - Example: https://<your-domain>/api/payments/webhook/wechat
- If behind Cloudflare, ensure:
  - The route is not cached.
  - Method POST is allowed; body size within limits.
  - If using signature verification, keys are current and clock skew is handled (±5 min).

### 2.4 Rollback

Primary options:
- Feature-flag rollback: set PAYMENTS_ENABLED=false to immediately disable payments while investigating.
- Code rollback: redeploy the last known good commit:
  - git checkout <good_sha_or_tag>
  - pnpm build:worker && wrangler deploy
- Secrets rollback: if a bad key was rotated, restore the prior secret (or re-rotate to a known good key pair) and redeploy if code depends on it.

Post-rollback:
- Verify endpoints and logs.
- Reconcile any stuck orders manually (see provider dashboard) and ensure idempotency keys prevent double capture when replaying.

---

## 3) Analytics and monitoring

### 3.1 Event taxonomy

Event names (recommended):
- payments.initiated
- payments.checkout_opened
- payments.approved (user approved in provider UI)
- payments.captured (funds captured)
- payments.failed
- payments.canceled
- payments.refund_requested
- payments.refund_succeeded
- payments.webhook.received
- payments.webhook.verified
- payments.webhook.failed

Required properties:
- payment_id, order_id, provider, amount, currency, status
- environment: dev | staging | prod
- user_agent, ip_hash (PII-safe; do not store raw IP)
- error_code, error_message (only on failure)
- duration_ms (optional timing of key steps)

Storage options with this repo:
- Cloudflare D1: You can add a payment_events table alongside existing counters/access_logs.
  - Example schema:
    ```sql
    CREATE TABLE IF NOT EXISTS payment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_name TEXT NOT NULL,
      payment_id TEXT,
      order_id TEXT,
      provider TEXT,
      amount INTEGER,
      currency TEXT,
      status TEXT,
      environment TEXT,
      error_code TEXT,
      error_message TEXT,
      user_agent TEXT,
      ip_hash TEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX idx_payment_events_event_name ON payment_events(event_name);
    CREATE INDEX idx_payment_events_created_at ON payment_events(created_at);
    ```
- Existing scaffolding: src/app/counter.ts and migrations/0001_initial.sql show how to interact with D1 from server actions.

### 3.2 Dashboards & monitoring

- Minimal: Build dashboard pages querying D1 for conversion funnels and error rates.
- Cloudflare logs: wrangler tail during incidents for near-real-time telemetry.
- Alerts (recommend):
  - Webhook failure rate > X% in Y minutes
  - payments.failed spikes
  - Drop in payments.captured or approval/capture latency > threshold

---

## 4) Known risks and mitigations

- Alipay/WeChat credentials and whitelisting
  - Risk: Merchant account, app IDs, key formats (PKCS1 vs PKCS8), domain whitelisting requirements.
  - Mitigation: Maintain runbook for key rotation; verify return/notify URLs; store PEMs as Cloudflare secrets; test sandbox first.

- Popup blockers / cross-window flows
  - Risk: Popup windows blocked by browsers; embedded WebViews (e.g., WeChat app, iOS WKWebView) restrict flows.
  - Mitigation: Prefer top-level redirects from explicit user clicks; provide fallback to redirect if popup fails; document in-product guidance for embedded browsers.

- Cloudflare Worker constraints
  - Risk: CPU time and subrequest limits; body size and streaming limitations; Node-incompatible SDKs.
  - Mitigation: Use nodejs_compat (already enabled); keep handlers fast; avoid large payloads; verify SDK works in Workers; offload heavy tasks to webhooks or provider-side notifications.

- Webhook reliability
  - Risk: Missed/duplicated callbacks; ordering issues.
  - Mitigation: Idempotency keys on write operations; store webhook delivery id; verify signatures; allow retries; make handlers idempotent.

- Clock skew / signature windows
  - Risk: Signature validation fails due to skew.
  - Mitigation: Allow small time windows (±5 minutes) and verify server time; log reason codes.

- Return URL mismatch
  - Risk: Provider blocks redirect due to mismatch with registered domain.
  - Mitigation: Keep SITE_URL consistent per environment and register correct callbacks in provider console.

---

## 5) Troubleshooting playbook

- Payments not initiating
  - Check PAYMENTS_ENABLED and PAYMENT_PROVIDER.
  - Validate required provider secrets exist.

- Webhook not received
  - Confirm provider console shows deliveries; check Cloudflare route and caching; use wrangler tail to view logs.
  - Manually replay delivery if supported.

- Signature verification failing
  - Verify correct public key, hashing algorithm, and encoding; check clock skew.

- Users stuck on approval screen
  - Check popup vs redirect; enforce top-level redirect for Safari/embedded browsers.

- High failure rates after deploy
  - Toggle PAYMENTS_ENABLED=false to halt; roll back; inspect error codes; validate environment switches (sandbox vs prod).

---

## 6) Appendix

### 6.1 Example migration for analytics table (D1)
See 3.1 for SQL schema example. Apply with:
```
wrangler d1 migrations apply <DB_NAME>
```

### 6.2 Useful commands
- Development:
  - pnpm dev
  - pnpm preview (open-next packaging + wrangler dev)
- Deploy:
  - pnpm build:worker && wrangler deploy
- Logs:
  - wrangler tail
- D1:
  - wrangler d1 migrations apply <DB_NAME>
  - wrangler d1 execute <DB_NAME> --command "SELECT * FROM counters;"

---

Support teams: For quick answers, start with Troubleshooting playbook and Known risks. Engineering: Coordinate deploys with the Pre-deploy checklist and Runbook; keep credentials up to date and always test via the mock adapter before turning payments on in production.
