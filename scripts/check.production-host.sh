#!/usr/bin/env bash
set -euo pipefail

failures=0
check() {
  if eval "$2"; then
    printf 'OK   %s\n' "$1"
  else
    printf 'FAIL %s\n' "$1" >&2
    failures=$((failures + 1))
  fi
}

check 'Ubuntu 24.04 LTS host' 'grep -q 24.04 /etc/os-release'
check 'At least 2 CPU cores' "test \$(nproc) -ge 2"
check 'At least 4 GB RAM' "test \$(awk '/MemTotal/ {print \$2}' /proc/meminfo) -ge 3900000"
check 'At least 60 GB free on deployment filesystem' "test \$(df -Pk . | awk 'NR==2 {print \$4}') -ge 62914560"
check 'Docker installed' 'command -v docker >/dev/null 2>&1'
check 'Docker Compose v2 installed' 'docker compose version >/dev/null 2>&1'
check 'curl installed' 'command -v curl >/dev/null 2>&1'
check 'UFW installed' 'command -v ufw >/dev/null 2>&1'

if (( failures > 0 )); then
  printf '%d production host requirement(s) failed.\n' "$failures" >&2
  exit 1
fi

echo 'Production host satisfies the GauAmrut baseline.'
