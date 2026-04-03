# GauAmrut Deployment Guide

This guide covers local production-style deployment using Docker Compose.

## 1. Prerequisites

- Docker Desktop (or Docker Engine + Compose plugin)
- Ports available:
  - `8080` (frontend)
  - `5000` (backend)
  - `3306` (MySQL)

## 2. Configure Environment Variables

Create a root `.env` file (same folder as `docker-compose.yml`) with:

```env
# MySQL
MYSQL_ROOT_PASSWORD=change_root_password
MYSQL_DATABASE=gauamrut
MYSQL_USER=gauamrut
MYSQL_PASSWORD=change_db_password

# Backend security
JWT_SECRET=change_to_a_long_random_secret

# Optional integrations
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_app_password
RAZORPAY_KEY_ID=your_razorpay_key
RAZORPAY_KEY_SECRET=your_razorpay_secret

# Frontend/backend URLs
FRONTEND_URL=http://localhost:8080
VITE_API_URL=http://localhost:5000/api
VITE_API_TIMEOUT=30000
```

Notes:
- Never commit real secrets.
- Rotate `JWT_SECRET`, DB credentials, and payment keys in production.

## 3. Build and Start

```bash
docker compose up -d --build
```

Check status:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f db
```

## 4. Health Checks

- Frontend: `http://localhost:8080/health`
- Backend API health: `http://localhost:5000/api/health`

## 5. Database Initialization

- Schema auto-loads from `database/schema.sql` on first DB container creation.
- If schema changes later, apply migrations manually or recreate DB volume.

Recreate DB volume (destructive):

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
- `.github/workflows/ci.yml`

What it runs:
- Backend job:
  - Starts MySQL service
  - Loads `database/schema.sql`
  - Boots backend server
  - Runs backend API test suite
- Frontend job:
  - Lint (`npm run lint`)
  - Tests (`npm run test -- --run`)
  - Production build (`npm run build`)

Trigger:
- Push to `main` or `master`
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
- `infrastructure/nginx/gauamrut-ssl.conf`
```
