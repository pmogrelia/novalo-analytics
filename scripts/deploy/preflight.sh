#!/usr/bin/env bash
set -euo pipefail

DOMAIN="${1:-test.pmogrelia.dev}"
APP_DIR="${2:-/var/www/novalo}"
BACKUP_DIR="${3:-/var/backups/novalo-nginx-$(date +%Y%m%d-%H%M%S)}"

echo "== Preflight for ${DOMAIN} =="
echo

echo "-- OS and kernel --"
uname -a
if [[ -f /etc/os-release ]]; then
  . /etc/os-release
  echo "${PRETTY_NAME:-unknown}"
fi
echo

echo "-- DNS check --"
if command -v dig >/dev/null 2>&1; then
  dig +short A "${DOMAIN}" || true
else
  getent hosts "${DOMAIN}" || true
fi
echo

echo "-- Port ownership (80/443/3000) --"
sudo ss -ltnp | awk 'NR==1 || /:80 |:443 |:3000 /'
echo

echo "-- Web services status --"
for svc in nginx apache2; do
  if systemctl list-unit-files | awk '{print $1}' | rg -q "^${svc}\\.service$"; then
    sudo systemctl is-active "${svc}" || true
    sudo systemctl is-enabled "${svc}" || true
  fi
done
echo

echo "-- Node/npm/pm2 --"
node -v || true
npm -v || true
pm2 -v || true
echo

echo "-- Backing up nginx config to ${BACKUP_DIR} --"
sudo mkdir -p "${BACKUP_DIR}"
if [[ -d /etc/nginx ]]; then
  sudo cp -a /etc/nginx "${BACKUP_DIR}/"
  echo "Backup complete: ${BACKUP_DIR}/nginx"
else
  echo "Nginx not installed yet; skipping config backup."
fi
echo

echo "-- App directory check --"
if [[ -d "${APP_DIR}" ]]; then
  echo "Found app dir: ${APP_DIR}"
  ls -la "${APP_DIR}" | head -n 20
else
  echo "App dir not found yet: ${APP_DIR}"
fi

echo
echo "Preflight complete."
