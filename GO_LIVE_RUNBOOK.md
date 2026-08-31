# GauAmrut Go-Live Runbook

## 1. Pre-Go-Live (T-7 to T-1 days)
- Freeze non-critical feature merges.
- Confirm CI (`.github/workflows/release-gate.yml`) is green on the release commit.
- Confirm both production dependency audits report no high or critical findings.
- Validate production `.env` values for backend and frontend.
- Validate DB backup/restore drill with latest schema.
- Rotate the administrator password and every credential ever shared outside the production secret store.
- Replace all `example.com` hostnames in the Nginx configuration and `.env`.

## 2. Launch Day Checklist (T-0)
- Set `APP_DOMAIN`, `API_DOMAIN`, `SERVER_PUBLIC_IP`, `FRONTEND_URL`, and `CORS_ALLOWED_ORIGINS` in `.env`, then run `scripts/configure.https.sh`.
- Install valid TLS certificates and verify automatic renewal.
- Run `npm run admin:ensure` through the production secret manager with a new administrator password.
- Deploy database changes (if any) during maintenance window.
- Deploy backend and confirm `GET /api/health` returns success.
- Deploy frontend and confirm user login flows for all roles.
- Confirm cash, UPI, and bank-transfer approval workflows. Keep Razorpay/card disabled until signed gateway order and callback processing is implemented and tested.
- Confirm SMTP delivery with a live test email.
- Confirm email OTP and WhatsApp OTP delivery using production templates.
- Confirm CORS origin and HTTPS domain configuration.

## 3. Smoke Tests After Deploy
- Admin login and dashboard open.
- Milkman login, customer list load, add milk record.
- Customer login, records and payments pages load.
- Report export endpoint responds.
- Notification endpoint responds.
- Existing offline customer can claim history after verified mobile registration.
- Payment webhook signature succeeds and a failed signature is rejected.

## 4. Monitoring and Alerts
- Alert if API health endpoint fails for 3 consecutive checks.
- Alert if DB health fails or connection error rate spikes.
- Alert if auth failure rate exceeds normal baseline.
- Track p95 API latency and 5xx error percentage.

## 5. Rollback Plan
- Keep previous backend/frontend images tagged and available.
- Roll back app containers first if issue is application-only.
- Roll back DB only if migration is reversible and backup validated.
- Communicate rollback status to team with impact and ETA.

## Release Approval
- Confirm `git status` contains only reviewed release files.
- Commit both `package-lock.json` files and the release changes.
- Require a green `Release gate` workflow for the exact commit.
- Tag the approved commit and record the deployed tag and container image digests.
- Do not approve release until the domain, TLS, administrator rotation, SMTP, WhatsApp, and Razorpay checks pass in the production environment.

## 6. Post-Go-Live (T+1 to T+14 days)
- Daily audit of error logs, auth failures, and payment issues.
- Weekly dependency/security audit review.
- Capture top incidents and update runbooks/checklists.
