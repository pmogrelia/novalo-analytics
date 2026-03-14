#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${1:-https://github.com/prashamshah115/novalo.git}"
APP_DIR="${2:-/var/www/novalo}"
BRANCH="${3:-main}"
APP_NAME="${4:-}"

echo "== Deploying ${REPO_URL} (${BRANCH}) to ${APP_DIR} =="

sudo mkdir -p /var/www
sudo chown -R "$USER":"$USER" /var/www

if [[ -d "${APP_DIR}/.git" ]]; then
  git -C "${APP_DIR}" fetch origin
  git -C "${APP_DIR}" checkout "${BRANCH}"
  git -C "${APP_DIR}" pull --ff-only origin "${BRANCH}"
else
  rm -rf "${APP_DIR}"
  git clone --branch "${BRANCH}" "${REPO_URL}" "${APP_DIR}"
fi

mkdir -p /var/log/novalo

cd "${APP_DIR}"
npm ci
npm run build

if [[ -f "${APP_DIR}/deploy/pm2/ecosystem.config.cjs" ]]; then
  if [[ -n "${APP_NAME}" ]]; then
    pm2 start "${APP_DIR}/deploy/pm2/ecosystem.config.cjs" --only "${APP_NAME}" --update-env
  else
    pm2 start "${APP_DIR}/deploy/pm2/ecosystem.config.cjs" --update-env
  fi
else
  FALLBACK_NAME="${APP_NAME:-novalo-test}"
  pm2 start npm --name "${FALLBACK_NAME}" -- start
fi

pm2 save
pm2 startup systemd -u "$USER" --hp "$HOME" | tail -n 1 | bash || true

echo
pm2 status
echo
echo "Deployment complete."
