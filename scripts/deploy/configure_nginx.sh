#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${1:-/var/www/novalo}"
DOMAIN="${2:-test.pmogrelia.dev}"

LOGFORMAT_SRC="${APP_DIR}/deploy/nginx/logformats.conf"
SITE_SRC="${APP_DIR}/deploy/nginx/${DOMAIN}.conf"
SITE_DEST="/etc/nginx/sites-available/${DOMAIN}"
LINK_DEST="/etc/nginx/sites-enabled/${DOMAIN}"

if [[ ! -f "${LOGFORMAT_SRC}" ]]; then
  echo "Missing ${LOGFORMAT_SRC}"
  exit 1
fi

if [[ ! -f "${SITE_SRC}" ]]; then
  echo "Missing ${SITE_SRC}"
  exit 1
fi

echo "== Installing nginx global log format =="
sudo cp "${LOGFORMAT_SRC}" /etc/nginx/conf.d/novalo-logformats.conf

echo "== Installing vhost for ${DOMAIN} =="
sudo cp "${SITE_SRC}" "${SITE_DEST}"
sudo ln -sf "${SITE_DEST}" "${LINK_DEST}"

if [[ -f /etc/nginx/sites-enabled/default ]]; then
  sudo rm -f /etc/nginx/sites-enabled/default
fi

echo "== Validating nginx config =="
sudo nginx -t
sudo systemctl reload nginx

echo "Nginx config applied for ${DOMAIN}."
