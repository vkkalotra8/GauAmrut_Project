# Security Audit Checklist (Production)

## 1. Auth and Access
- Verify JWT secret is strong and rotated.
- Verify token expiry and refresh policy.
- Verify role-based route authorization for `admin`, `milkman`, `customer`.
- Verify tenant isolation on all tenant-scoped routes.

## 2. API Security
- Confirm `helmet` is enabled in production.
- Confirm CORS origin is restricted to production frontend URL.
- Confirm API and auth rate limiting is active.
- Confirm request payload validation on all write endpoints.

## 3. Secrets and Config
- Confirm no production secrets are committed in repo.
- Confirm `.env` is managed outside source control.
- Confirm payment and SMTP keys are production keys.
- Confirm DB user is least-privileged (no root app user in production).

## 4. Database Security
- Confirm DB backups are automated and tested for restore.
- Confirm DB network is private (no public exposure unless required).
- Confirm sensitive columns are not logged in plaintext.
- Confirm critical indexes/constraints exist and are enforced.

## 5. Dependency Security
- Run GitHub Action: `Security Audit` weekly.
- Run `npm audit --audit-level=high` for backend and frontend before release.
- Patch or mitigate all high/critical vulnerabilities.

## 6. Runtime and Ops
- Confirm HTTPS termination and valid TLS certificate.
- Confirm monitoring/alerting on API health and DB availability.
- Confirm structured log retention and access controls.
- Confirm incident response contact and escalation path.

## 7. Release Gate
- Block go-live if any high/critical unresolved security issue exists.
- Keep signed-off checklist record per release.

