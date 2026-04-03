#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${JWT_SECRET:-}" ]]; then
  echo "JWT_SECRET is required. Export it before deployment."
  exit 1
fi

echo "Building and starting GauAmrut services..."
docker compose up -d --build

echo "Current service status:"
docker compose ps

echo "Backend health:"
curl -fsS "http://localhost:5000/api/health" >/dev/null && echo "OK"

echo "Frontend health:"
curl -fsS "http://localhost:8080/health" >/dev/null && echo "OK"

echo "Deployment completed."

