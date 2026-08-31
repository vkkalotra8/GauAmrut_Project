#!/usr/bin/env bash
set -euo pipefail

test -f .env || { echo 'Missing root .env file.' >&2; exit 1; }
command -v envsubst >/dev/null 2>&1 || { echo 'envsubst is required. Install gettext-base.' >&2; exit 1; }
command -v nginx >/dev/null 2>&1 || { echo 'Nginx is not installed.' >&2; exit 1; }

read_env() {
  local key="$1"
  sed -n "s/^${key}=//p" .env | tail -n 1 | tr -d '\r'
}

APP_DOMAIN="$(read_env APP_DOMAIN)"
API_DOMAIN="$(read_env API_DOMAIN)"
FRONTEND_URL="$(read_env FRONTEND_URL)"
CORS_ALLOWED_ORIGINS="$(read_env CORS_ALLOWED_ORIGINS)"
SERVER_PUBLIC_IP="$(read_env SERVER_PUBLIC_IP)"

domain_pattern='^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$'
[[ "$APP_DOMAIN" =~ $domain_pattern ]] || { echo 'APP_DOMAIN is invalid.' >&2; exit 1; }
[[ "$API_DOMAIN" =~ $domain_pattern ]] || { echo 'API_DOMAIN is invalid.' >&2; exit 1; }
[[ "$FRONTEND_URL" == "https://${APP_DOMAIN}" ]] || { echo 'FRONTEND_URL must exactly match the HTTPS app domain.' >&2; exit 1; }
[[ "$CORS_ALLOWED_ORIGINS" == "https://${APP_DOMAIN}" ]] || { echo 'CORS_ALLOWED_ORIGINS must contain only the exact HTTPS app origin.' >&2; exit 1; }

if [[ -n "$SERVER_PUBLIC_IP" ]]; then
  for domain in "$APP_DOMAIN" "$API_DOMAIN"; do
    resolved="$(getent ahostsv4 "$domain" | awk 'NR==1 {print $1}')"
    [[ "$resolved" == "$SERVER_PUBLIC_IP" ]] || {
      echo "$domain resolves to ${resolved:-nothing}, not SERVER_PUBLIC_IP." >&2
      exit 1
    }
  done
fi

for domain in "$APP_DOMAIN" "$API_DOMAIN"; do
  test -s "/etc/letsencrypt/live/${domain}/fullchain.pem" || { echo "Missing TLS certificate for $domain." >&2; exit 1; }
  test -s "/etc/letsencrypt/live/${domain}/privkey.pem" || { echo "Missing TLS private key for $domain." >&2; exit 1; }
done

export APP_DOMAIN API_DOMAIN
target='/etc/nginx/sites-available/gauamrut'
temporary="$(mktemp)"
trap 'rm -f "$temporary"' EXIT
envsubst '${APP_DOMAIN} ${API_DOMAIN}' < infrastructure/nginx/gauamrut-ssl.conf.template > "$temporary"
sudo install -o root -g root -m 0644 "$temporary" "$target"
sudo ln -sfn "$target" /etc/nginx/sites-enabled/gauamrut
sudo nginx -t
sudo systemctl reload nginx

echo 'HTTPS Nginx configuration activated successfully.'
