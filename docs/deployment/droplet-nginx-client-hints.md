# Deploy Novalo on DigitalOcean (Nginx + Client Hints)

This runbook deploys Novalo on an Ubuntu droplet with:
- Nginx reverse proxy vhosts for `test.pmogrelia.dev`, `collector.pmogrelia.dev`, and `reporting.pmogrelia.dev`
- Dedicated access/error logs
- Client Hints collection in access logs
- PM2-managed Next.js + collector/reporting Node processes

## 0) DNS

In your DNS zone:
- Remove CNAME for `test` if it points to Vercel.
- Add `A` records to your droplet IP:
  - `test`
  - `collector`
  - `reporting`

## 1) SSH to droplet and clone

```bash
ssh root@YOUR_DROPLET_IP
mkdir -p /var/www
cd /var/www
git clone https://github.com/prashamshah115/novalo.git
cd novalo
```

## 2) Preflight checks

```bash
chmod +x scripts/deploy/*.sh
scripts/deploy/preflight.sh test.pmogrelia.dev /var/www/novalo
```

What this checks:
- DNS resolution
- Port conflicts (`80`, `443`, `3000`)
- Existing web services (`nginx`, `apache2`)
- Backup of `/etc/nginx` before changes

## 3) Install runtime and process manager

```bash
scripts/deploy/install_runtime.sh 20
```

## 4) App deploy + PM2 start

```bash
cp .env.production.example .env.local
nano .env.local

# Starts all PM2 apps from ecosystem (novalo-test, novalo-collector, novalo-reporting)
scripts/deploy/deploy_app.sh https://github.com/prashamshah115/novalo.git /var/www/novalo main
```

## 5) Configure Nginx vhost + logs + client hints

```bash
scripts/deploy/configure_nginx.sh /var/www/novalo test.pmogrelia.dev
scripts/deploy/configure_nginx.sh /var/www/novalo collector.pmogrelia.dev
scripts/deploy/configure_nginx.sh /var/www/novalo reporting.pmogrelia.dev
```

This installs:
- `deploy/nginx/logformats.conf` -> `/etc/nginx/conf.d/novalo-logformats.conf`
- `deploy/nginx/test.pmogrelia.dev.conf` -> `/etc/nginx/sites-available/test.pmogrelia.dev`
- `deploy/nginx/collector.pmogrelia.dev.conf` -> `/etc/nginx/sites-available/collector.pmogrelia.dev`
- `deploy/nginx/reporting.pmogrelia.dev.conf` -> `/etc/nginx/sites-available/reporting.pmogrelia.dev`
- symlink in `/etc/nginx/sites-enabled/`

## 6) Enable TLS (recommended for reliable client hints)

```bash
scripts/deploy/enable_tls.sh test.pmogrelia.dev admin@pmogrelia.dev
scripts/deploy/enable_tls.sh collector.pmogrelia.dev admin@pmogrelia.dev
scripts/deploy/enable_tls.sh reporting.pmogrelia.dev admin@pmogrelia.dev
```

## 7) Verify homework evidence

```bash
scripts/deploy/verify_evidence.sh test.pmogrelia.dev /var/log/nginx/test_access.log collector.pmogrelia.dev reporting.pmogrelia.dev
```

Then capture:
- `target-site.jpg`: browser window with full URL bar visible
- `REST.png`: reporting endpoint output (`/api/events`, `/api/sessions`, funnel endpoint)
- `database-verify.jpg`: Supabase rows in `analytics_events`
- `log-verify.jpg`: terminal output showing `sid` and `ch_ua/ch_platform/ch_mobile/ch_vw/ch_dpr` populated

## Common issues and mitigations

1. **Nginx fails to start due to duplicate/conflicting server blocks**
   - Disable default site and old test domain site
   - Re-run `sudo nginx -t`

2. **Certbot challenge fails**
   - Confirm DNS A record is propagated
   - Ensure ports 80/443 are open in firewall
   - Temporarily stop conflicting services (`apache2`)

3. **App returns 500 on routes**
   - Missing `.env.local` values is the most common cause
   - Check PM2 logs:
     - `pm2 logs novalo-test --lines 200`
   - Check Nginx logs:
     - `sudo tail -n 100 /var/log/nginx/test_error.log`

4. **Client hints fields are empty**
   - Expected on first request
   - Use HTTPS + Chromium browser
   - Request the page at least twice before reading logs

5. **PM2 app not restored after reboot**
   - Re-run `pm2 save`
   - Re-run startup command from `pm2 startup`
