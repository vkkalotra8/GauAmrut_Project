#!/usr/bin/env bash
set -euo pipefail

command -v docker >/dev/null 2>&1 || { echo 'Docker is required.' >&2; exit 1; }
docker compose ps --status running backend frontend db redis | grep -q gauamrut-backend

mysql_in_container() {
  docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" "$@"' -- "$@"
}

marker='gauamrut_container_smoke_marker'
mysql_in_container --execute "DROP TABLE IF EXISTS ${marker}; CREATE TABLE ${marker} (id INT PRIMARY KEY); INSERT INTO ${marker} VALUES (1);"

docker compose restart db
for _ in $(seq 1 30); do
  if docker compose exec -T db sh -c 'mysqladmin ping -h localhost -uroot -p"$MYSQL_ROOT_PASSWORD" --silent' >/dev/null 2>&1; then
    break
  fi
  sleep 5
done

count="$(mysql_in_container --batch --skip-column-names --execute "SELECT COUNT(*) FROM ${marker};")"
if [[ "$count" != '1' ]]; then
  echo 'MySQL volume did not retain the smoke-test marker after restart.' >&2
  exit 1
fi
mysql_in_container --execute "DROP TABLE ${marker};"

for _ in $(seq 1 30); do
  if curl -fsS --max-time 5 'http://127.0.0.1:5000/api/health' >/dev/null; then
    echo 'Docker restart persistence and backend recovery: OK'
    exit 0
  fi
  sleep 5
done

docker compose logs --tail 100 backend db >&2
echo 'Backend did not recover after the database restart.' >&2
exit 1
