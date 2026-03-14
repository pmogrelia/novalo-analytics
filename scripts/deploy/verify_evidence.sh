#!/usr/bin/env bash
set -euo pipefail

TEST_DOMAIN="${1:-test.pmogrelia.dev}"
TEST_LOG_PATH="${2:-/var/log/nginx/test_access.log}"
COLLECTOR_DOMAIN="${3:-collector.pmogrelia.dev}"
REPORTING_DOMAIN="${4:-reporting.pmogrelia.dev}"
COLLECTOR_TOKEN="${ANALYTICS_INGEST_TOKEN:-}"
REPORTING_TOKEN="${REPORTING_API_TOKEN:-$COLLECTOR_TOKEN}"
SID="${5:-00000000-0000-4000-8000-000000000001}"
EVENT_ID="$(uuidgen 2>/dev/null || echo "11111111-1111-4111-8111-111111111111")"
NOW_MS="$(date +%s)000"

echo "== Header check =="
curl -Ik "https://${TEST_DOMAIN}" | sed -n '1,30p'
echo

echo "== Warm-up requests (need at least 2 for Client Hints to appear) =="
curl -sS "https://${TEST_DOMAIN}" >/dev/null
curl -sS "https://${TEST_DOMAIN}" >/dev/null
echo "Completed 2 requests."
echo

echo "== Collector health and collector.js =="
curl -sS "https://${COLLECTOR_DOMAIN}/health" | sed -n '1,2p'
curl -sS "https://${COLLECTOR_DOMAIN}/collector.js" | sed -n '1,2p'
echo

echo "== Send synthetic event batch to collector /log =="
PAYLOAD="$(cat <<EOF
{"sent_at":${NOW_MS},"reason":"verify_evidence","batch":[{"event_id":"${EVENT_ID}","session_id":"${SID}","ts":${NOW_MS},"type":"custom","app":"novalo","page":{"url":"https://${TEST_DOMAIN}/","path":"/","referrer":null,"title":"Verify"},"context":{"source":"verify_evidence"},"data":{"name":"verify_event","step":"hw-proof"}}]}
EOF
)"
if [[ -n "${COLLECTOR_TOKEN}" ]]; then
  curl -sS -X POST "https://${COLLECTOR_DOMAIN}/log" \
    -H "Content-Type: application/json" \
    -H "X-Analytics-Token: ${COLLECTOR_TOKEN}" \
    --data "${PAYLOAD}"
else
  curl -sS -X POST "https://${COLLECTOR_DOMAIN}/log" \
    -H "Content-Type: application/json" \
    --data "${PAYLOAD}"
fi
echo
echo

echo "== Reporting API check =="
if [[ -n "${REPORTING_TOKEN}" ]]; then
  curl -sS "https://${REPORTING_DOMAIN}/api/events?limit=5" -H "X-Reporting-Token: ${REPORTING_TOKEN}" | sed -n '1,20p'
else
  curl -sS "https://${REPORTING_DOMAIN}/api/events?limit=5" | sed -n '1,20p'
fi
echo

echo "== Recent access log lines =="
sudo tail -n 30 "${TEST_LOG_PATH}"
echo

echo "Capture screenshots:"
echo "1) target-site.jpg    -> browser on https://${TEST_DOMAIN}"
echo "2) REST.png           -> reporting API output"
echo "3) log-verify.jpg     -> log tail includes sid/ch_ua/ch_platform/ch_mobile/ch_vw/ch_dpr"
echo "4) database-verify.jpg -> analytics_events row in Supabase"
