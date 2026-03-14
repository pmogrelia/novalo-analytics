#!/usr/bin/env bash
set -euo pipefail

NODE_MAJOR="${1:-20}"

echo "== Installing runtime dependencies (Node ${NODE_MAJOR}, Nginx, PM2) =="

sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg lsb-release

if ! command -v node >/dev/null 2>&1 || ! node -v | rg -q "^v${NODE_MAJOR}\\."; then
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | sudo -E bash -
  sudo apt-get install -y nodejs
fi

sudo apt-get install -y nginx certbot python3-certbot-nginx

if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi

echo
echo "Installed versions:"
node -v
npm -v
nginx -v
pm2 -v
certbot --version
