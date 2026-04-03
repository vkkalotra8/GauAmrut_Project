# GauAmrut Admin Guide

## 1. Admin Access
- Login with admin credentials.
- Only `admin` role can access admin routes and pages.

## 2. Core Responsibilities
- Monitor platform-wide metrics from admin dashboard.
- Review users (milkmen/customers), account status, and activity.
- Review disputes/escalations and ensure timely resolution.
- Monitor payment and order-level platform health trends.
- Maintain system settings and security preferences.

## 3. Operations Checklist
- Daily:
  - Check API health and key dashboard metrics.
  - Review unresolved disputes and failed operations.
- Weekly:
  - Review security audit results.
  - Review dependency and vulnerability status.
  - Validate backup success and restore readiness.
- Release window:
  - Ensure CI pipelines pass.
  - Ensure go-live checklist is signed off.

## 4. Incident Handling
- Capture incident timestamp, impacted module, and affected role.
- Classify severity:
  - Sev-1: platform unavailable or data risk.
  - Sev-2: critical module unavailable.
  - Sev-3: partial degradation/workaround available.
- Coordinate rollback using `GO_LIVE_RUNBOOK.md` when required.

## 5. Security Controls
- Enforce strong credential policies for admin users.
- Ensure production secrets are not stored in source control.
- Restrict CORS to known frontend domains.
- Keep `JWT_SECRET` rotated and protected.

