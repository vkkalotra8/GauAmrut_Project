# GauAmrut Deployment Guide

This guide covers local production-style deployment using Docker Compose.

## 1. Prerequisites

- Hosting baseline: `infrastructure/HOSTING_PROFILE.md`
- Docker Desktop (or Docker Engine + Compose plugin)
- Ports available:
  - `8080` (frontend)
  - `5000` (backend, loopback only)
  - `3306` (MySQL, loopback only)

On the Ubuntu production server, validate capacity and required tools before deployment:

```bash
bash scripts/check.production-host.sh
```

## 2. Configure Environment Variables

Copy `.env.production.example` to a root `.env` file and replace every placeholder. The template includes MySQL, application secrets, SMTP, WhatsApp, Razorpay, billing, and Redis configuration.

Generate the file with independent cryptographically random application secrets:

```bash
node scripts/create-production-env.js
```

The generator refuses to overwrite an existing `.env`, does not print secrets, and restricts file permissions where supported. Complete the external provider and domain fields, then validate without displaying secret values:

```bash
cd backend
npm run production:validate
```

```env
# MySQL
MYSQL_ROOT_PASSWORD=change_root_password
MYSQL_DATABASE=gauamrut
MYSQL_USER=gauamrut
MYSQL_PASSWORD=change_db_password

# Backend security
JWT_SECRET=change_to_a_long_random_secret
SETTINGS_ENCRYPTION_KEY=change_to_a_different_long_random_secret
CORS_ALLOWED_ORIGINS=https://app.your-domain.example

# Optional integrations
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=your_email@gmail.com
NOTIFY_EMAIL_ENABLED=true
RAZORPAY_KEY_ID=your_razorpay_key
RAZORPAY_KEY_SECRET=your_razorpay_secret

# Frontend/backend URLs
FRONTEND_URL=http://localhost:8080
VITE_API_URL=http://localhost:5000/api
VITE_API_TIMEOUT=30000
ENABLE_GLOBAL_RATE_LIMIT=true
API_RATE_LIMIT_MAX=300
API_BODY_LIMIT=1mb
TRUST_PROXY=1
```

Notes:
- Never commit real secrets.
- Generate different random values of at least 32 characters for `JWT_SECRET` and `SETTINGS_ENCRYPTION_KEY`.
- Rotate `JWT_SECRET`, DB credentials, and payment keys in production.
- MySQL and the backend API bind to `127.0.0.1` by default; publish only the HTTPS reverse proxy.
- Registration email OTP requires `NOTIFY_EMAIL_ENABLED=true` and a valid `SMTP_PASS`.
- Verify SMTP and WhatsApp credentials with `cd backend && npm run notifications:verify`.
- For live delivery, set `NOTIFICATION_TEST_EMAIL` and `NOTIFICATION_TEST_MOBILE`, then run `npm run notifications:verify -- --send`.
- Keep global rate limiting enabled and adjust `API_RATE_LIMIT_MAX` only from observed production traffic.
- Keep `API_BODY_LIMIT` small unless a specific endpoint is designed and validated for larger payloads.

## 3. Build and Start

```bash
docker compose up -d --build
```

Check status:

```bash
docker compose ps
```

Verify that MySQL data survives a restart and that the backend reconnects:

```bash
bash scripts/test.docker-persistence.sh
```

The release CI performs the clean image build, health checks, migration verification, restart persistence test, failure-log capture, and isolated volume cleanup automatically.

View logs:

```bash
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f db
```

## 4. Health Checks

- Frontend: `http://localhost:8080/health`
- Backend API health: `http://localhost:5000/api/health`

## 5. Database Migrations

- Schema auto-loads from `database/schema.sql` on first DB container creation.
- Compose runs the one-shot `migrate` service before the backend starts.
- Applied migrations are recorded in `schema_migrations` and are not rerun.
- For non-Compose deployments, run `cd backend && npm run migrate` before starting the API.
- The API process performs no DDL and can use credentials without schema-altering privileges.
- Compose runs migrations with `MIGRATION_DB_USER` and `MIGRATION_DB_PASSWORD`; the backend continues using the dedicated `MYSQL_USER` account.
- After migration and administrator creation, run `cd backend && npm run database:verify` to check migrations, InnoDB tables, foreign keys, orphaned rows, critical indexes, and probable test accounts.

Recreate a local DB volume only when intentionally discarding all data:

```bash
docker compose down -v
docker compose up -d --build
```

## 6. Stop / Restart

Stop containers:

```bash
docker compose down
```

Restart:

```bash
docker compose restart
```

## 7. Production Hardening Checklist

- Use HTTPS and a reverse proxy (Nginx/Traefik/Caddy) at domain level.
- Restrict DB port exposure (avoid public `3306`).
- Store secrets in a secret manager, not plain `.env`.
- Enable backup strategy for MySQL volume.
- Enable centralized logs and uptime monitoring.
- Configure real SMTP and Razorpay production keys.
- Set CORS allowlist to production frontend domain.
- Run `npm audit` / dependency updates before go-live.

After the `APP_DOMAIN` and `API_DOMAIN` DNS A records point to `SERVER_PUBLIC_IP`, obtain certificates and activate the checked Nginx template:

```bash
sudo certbot certonly --nginx -d app.your-domain.example
sudo certbot certonly --nginx -d api.your-domain.example
bash scripts/configure.https.sh
curl -fsS https://api.your-domain.example/api/health
curl -fsS https://app.your-domain.example/health
```

Replace the example hostnames with the values in the production `.env`. The configuration script refuses mismatched frontend/CORS origins, invalid hostnames, incorrect DNS, and missing certificates.

Rotate or create the production administrator without placing credentials in a command or source file:

```bash
cd backend
ADMIN_EMAIL=admin@your-domain.example ADMIN_PASSWORD='use-a-new-password' npm run admin:ensure
```

Use your hosting provider's secret input for these variables so the password is not stored in shell history.

After initial creation, use the dedicated rotation command. Prefer a password-manager-provided temporary file with permissions limited to the deployment operator:

```bash
cd backend
ADMIN_EMAIL=admin@your-domain.example ADMIN_NEW_PASSWORD_FILE=/run/secrets/gauamrut_admin_password npm run admin:rotate
```

The rotation command requires an existing active administrator, rejects password reuse, enforces a stronger administrator password policy, refuses positional arguments, and never prints the password.

Create a backup from the Admin settings screen, then prove it can be restored into a disposable database:

```bash
cd backend
npm run backup:restore-drill -- backups/gauamrut-TIMESTAMP.sql.gz
```

The drill refuses database names that do not end in `_restore_test` and removes its disposable database afterward.

## 8. Quick Troubleshooting

- Backend unhealthy:
  - Check `JWT_SECRET` is set.
  - Check DB credentials and DB health logs.
- Frontend cannot call API:
  - Verify `VITE_API_URL` build arg value.
  - Rebuild frontend image after changing frontend env values.
- DB auth errors:
  - Ensure `MYSQL_USER`/`MYSQL_PASSWORD` in root `.env` match backend DB vars.

## 9. CI Pipeline

Repository includes GitHub Actions CI at:
- `.github/workflows/release-gate.yml`

What it runs:
- Backend job:
  - Starts MySQL service
  - Creates an isolated MySQL test database
  - Applies the base schema and every versioned migration
  - Runs the complete backend API test suite and production dependency audit
- Frontend job:
  - Installs exactly from `package-lock.json`
  - Runs tests, production build, and production dependency audit

Trigger:
- Push to `main`
- Any pull request

## 10. Phase 3 Go-Live Assets

- Go-live runbook: `GO_LIVE_RUNBOOK.md`
- Security checklist: `testing/security/SECURITY_AUDIT_CHECKLIST.md`
- Load smoke profile: `testing/load/artillery.smoke.yml`
- User guide: `USER_GUIDE.md`
- Admin guide: `ADMIN_GUIDE.md`
- Developer guide: `DEVELOPER_GUIDE.md`

Run load smoke test (requires Artillery):

```bash
npx artillery run testing/load/artillery.smoke.yml

## 11. Phase 5 Deployment Automation

Deployment scripts:
- Linux/macOS: `scripts/deploy.production.sh`
- Windows PowerShell: `scripts/deploy.production.ps1`

Database migration runner:
- `cd backend && npm run migrate`

Migration safety flags:
- `ALLOW_PROD_SCHEMA_SYNC=true` required when `NODE_ENV=production`
- Optional:
  - `MIGRATE_ALTER=true`
  - `MIGRATE_FORCE=true` (destructive, use with caution)

SSL reverse-proxy template:
- `infrastructure/nginx/gauamrut-ssl.conf.template`
```
