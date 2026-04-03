# GauAmrut Developer Guide

## 1. Project Layout
- `backend/`: Express + Sequelize API
- `frontend/`: React + Vite app
- `database/schema.sql`: database schema bootstrap
- `docker-compose.yml`: local production-style stack

## 2. Local Setup
1. Backend:
   - `cd backend`
   - `npm ci`
   - configure `.env` from `.env.example`
   - `npm run dev`
2. Frontend:
   - `cd frontend`
   - `npm ci`
   - configure `.env` from `.env.example`
   - `npm run dev`

## 3. Production-Style Local Run
- Configure root `.env` values.
- Run `docker compose up -d --build`.
- Verify:
  - frontend: `http://localhost:8080/health`
  - backend: `http://localhost:5000/api/health`

## 4. Testing and Quality
- Backend tests: `cd backend && npm run test:ci`
- Frontend lint: `cd frontend && npm run lint`
- Frontend tests: `cd frontend && npm run test -- --run`
- Frontend build: `cd frontend && npm run build`
- Load smoke: `npx artillery run testing/load/artillery.smoke.yml`

## 5. CI/CD
- CI workflow: `.github/workflows/ci.yml`
- Security audit workflow: `.github/workflows/security-audit.yml`
- CI gates include backend tests, frontend lint/test/build.

## 6. Deployment Artifacts
- Deployment runbook: `DEPLOYMENT_GUIDE.md`
- Go-live runbook: `GO_LIVE_RUNBOOK.md`
- Security checklist: `testing/security/SECURITY_AUDIT_CHECKLIST.md`

## 7. Engineering Guardrails
- Keep tenant isolation checks on all tenant-scoped endpoints.
- Do not bypass role middleware (`admin`, `milkman`, `customer`).
- Validate all write payloads before service/db logic.
- Avoid committing real credentials or production secrets.

