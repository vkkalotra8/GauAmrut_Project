#!/usr/bin/env bash
set -euo pipefail

command -v docker >/dev/null 2>&1 || { echo 'Docker is not installed or is not available on PATH.' >&2; exit 1; }
test -f .env || { echo 'Missing root .env file. Create it from .env.production.example.' >&2; exit 1; }
if grep -Eq 'example\.com|replace-with-|change_to_' .env; then
  echo 'The production .env still contains placeholder values.' >&2
  exit 1
fi

docker compose version >/dev/null
docker compose config --quiet
echo 'Building and starting GauAmrut services...'
docker compose up -d --build

wait_for_health() {
  local service="$1"
  local url="$2"
  for _ in $(seq 1 30); do
    if curl -fsS --max-time 5 "$url" >/dev/null; then
      echo "$service health: OK"
      return 0
    fi
    sleep 5
  done
  echo "Health check failed for $service. Recent service logs:" >&2
  docker compose logs --tail 100 "$service" >&2
  return 1
}

wait_for_health backend 'http://127.0.0.1:5000/api/health'
wait_for_health frontend 'http://127.0.0.1:8080/health'

if ! docker compose ps --status exited migrate | grep -q migrate; then
  docker compose logs --tail 100 migrate >&2
  echo 'The database migration service did not complete successfully.' >&2
  exit 1
fi

echo 'Current service status:'
docker compose ps
echo 'Deployment smoke test completed successfully.'
