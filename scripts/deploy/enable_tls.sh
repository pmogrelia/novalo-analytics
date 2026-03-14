#!/usr/bin/env bash
set -euo pipefail

DOMAIN="${1:-test.pmogrelia.dev}"
EMAIL="${2:-admin@pmogrelia.dev}"
SITE_DEST="/etc/nginx/sites-available/${DOMAIN}"

echo "== Issuing cert for ${DOMAIN} =="
sudo certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos -m "${EMAIL}" --redirect

# Ensure final config still validates and reloads.
sudo nginx -t
sudo systemctl reload nginx

# Some certbot templates can alter access logs; keep explicit logs if missing.
if ! sudo grep -q "test_access\\.log" "${SITE_DEST}"; then
  echo "Reinserting dedicated access/error logs into ${SITE_DEST}"
  sudo perl -0pi -e 's/server_name\s+\Q'"${DOMAIN}"'\E;\n/server_name '"${DOMAIN}"';\n\n  access_log \/var\/log\/nginx\/test_access.log rich;\n  error_log \/var\/log\/nginx\/test_error.log warn;\n/s' "${SITE_DEST}"
  sudo nginx -t
  sudo systemctl reload nginx
fi

echo "TLS enabled for ${DOMAIN}."
