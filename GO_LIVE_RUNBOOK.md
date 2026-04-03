# GauAmrut Go-Live Runbook

## 1. Pre-Go-Live (T-7 to T-1 days)
- Freeze non-critical feature merges.
- Confirm CI (`.github/workflows/ci.yml`) is green on release branch.
- Run security audit workflow (`.github/workflows/security-audit.yml`) and resolve high/critical findings.
- Validate production `.env` values for backend and frontend.
- Validate DB backup/restore drill with latest schema.

## 2. Launch Day Checklist (T-0)
- Deploy database changes (if any) during maintenance window.
- Deploy backend and confirm `GET /api/health` returns success.
- Deploy frontend and confirm user login flows for all roles.
- Confirm payment gateway credentials and callback URLs.
- Confirm SMTP delivery with a live test email.
- Confirm CORS origin and HTTPS domain configuration.

## 3. Smoke Tests After Deploy
- Admin login and dashboard open.
- Milkman login, customer list load, add milk record.
- Customer login, records and payments pages load.
- Report export endpoint responds.
- Notification endpoint responds.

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

## 6. Post-Go-Live (T+1 to T+14 days)
- Daily audit of error logs, auth failures, and payment issues.
- Weekly dependency/security audit review.
- Capture top incidents and update runbooks/checklists.

