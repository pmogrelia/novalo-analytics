import http from "node:http";
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { loadServiceEnv } from "../shared/load-env.mjs";

loadServiceEnv();

const PORT = Number(process.env.COLLECTOR_PORT || process.env.PORT || 4001);
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DEFAULT_SURFACE = process.env.ANALYTICS_APP_SURFACE || "novalo";
const ALLOWED_ORIGINS = (process.env.ANALYTICS_ALLOWED_ORIGINS || "https://test.pmogrelia.dev")
  .split(",")
  .map((v) => v.trim())
  .filter(Boolean);
const REQUIRED_TOKEN = process.env.ANALYTICS_INGEST_TOKEN || "";
const MAX_BATCH_SIZE = Number(process.env.ANALYTICS_MAX_BATCH_SIZE || 50);
const MAX_BODY_BYTES = Number(process.env.ANALYTICS_MAX_BODY_BYTES || 262144);

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Collector requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ─── Ingest stats ───
const stats = { accepted: 0, rejected: 0, schemaFails: 0, originFails: 0, tokenFails: 0, insertFails: 0 };

const KNOWN_EVENT_TYPES = new Set([
  "session_start", "page_view", "page_hide", "page_show", "page_exit",
  "click", "scroll_depth", "rage_click",
  "feature_used", "custom", "action_completed",
  "js_error", "promise_rejection",
  "performance", "web_vital", "resource_summary",
  "idle_start", "idle_end",
]);

const eventSchema = z.object({
  event_id: z.string().uuid().optional(),
  session_id: z.string().uuid(),
  user_id: z.string().uuid().nullable().optional(),
  ts: z.number().int().positive().optional(),
  type: z.string().min(1),
  app: z.string().min(1).optional(),
  page: z.object({
    url: z.string().min(1).default(""),
    path: z.string().min(1),
    referrer: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
  }).optional(),
  context: z.record(z.string(), z.unknown()).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

const envelopeSchema = z.object({
  sent_at: z.number().int().positive().optional(),
  reason: z.string().optional(),
  batch: z.array(eventSchema).min(1).max(MAX_BATCH_SIZE),
});

function getOrigin(req) {
  const origin = req.headers.origin;
  return typeof origin === "string" ? origin : "";
}

function setCors(res, req) {
  const origin = getOrigin(req);
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  if (allowOrigin) res.setHeader("Access-Control-Allow-Origin", allowOrigin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Analytics-Token");
}

function json(res, statusCode, body, req) {
  setCors(res, req);
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function allowOrigin(req) {
  const origin = getOrigin(req);
  if (!origin) return true; // sendBeacon may omit Origin header
  return ALLOWED_ORIGINS.includes(origin);
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) throw new Error("payload_too_large");
    chunks.push(buf);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
  return (req.socket.remoteAddress || "").replace("::ffff:", "");
}

function normalizeEvents(batch, req) {
  const ip = clientIp(req) || null;
  const ua = typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : null;
  const receivedAt = new Date().toISOString();

  return batch.map((event) => {
    const occurredAt = typeof event.ts === "number" ? new Date(event.ts).toISOString() : receivedAt;
    const page = event.page || { url: "", path: "/", referrer: null, title: null };
    const data = event.data || {};
    const eventNameRaw = typeof data.name === "string" ? data.name : event.type;

    return {
      event_id: event.event_id || crypto.randomUUID(),
      occurred_at: occurredAt,
      received_at: receivedAt,
      session_id: event.session_id,
      user_id: event.user_id || null,
      app_surface: event.app || DEFAULT_SURFACE,
      event_type: event.type,
      event_name: eventNameRaw.slice(0, 100),
      page_url: page.url || "",
      page_path: page.path || "/",
      referrer: page.referrer || null,
      context: event.context || {},
      data,
      ip,
      ua,
    };
  });
}

function buildSessionRollups(rows) {
  const grouped = new Map();
  for (const row of rows) {
    const existing = grouped.get(row.session_id) || {
      session_id: row.session_id,
      first_seen_at: row.occurred_at,
      last_seen_at: row.occurred_at,
      entry_path: row.page_path || "/",
      exit_path: row.page_path || "/",
      total_events: 0,
      idle_ms: 0,
      context_summary: row.context || {},
    };

    if (row.occurred_at < existing.first_seen_at) {
      existing.first_seen_at = row.occurred_at;
      existing.entry_path = row.page_path || existing.entry_path;
    }
    if (row.occurred_at >= existing.last_seen_at) {
      existing.last_seen_at = row.occurred_at;
      existing.exit_path = row.page_path || existing.exit_path;
    }

    existing.total_events += 1;
    if (row.event_type === "idle_end" && typeof row.data?.durationMs === "number") {
      existing.idle_ms += Math.max(0, Math.floor(row.data.durationMs));
    }
    grouped.set(row.session_id, existing);
  }
  return [...grouped.values()];
}

async function upsertSessionSummaries(summaryRows) {
  if (!summaryRows.length) return;

  const sessionIds = summaryRows.map((r) => r.session_id);
  const { data: existingRows, error: selectError } = await supabase
    .from("analytics_sessions")
    .select("*")
    .in("session_id", sessionIds);

  if (selectError) throw selectError;

  const existingBySession = new Map((existingRows || []).map((r) => [r.session_id, r]));
  const mergedRows = summaryRows.map((row) => {
    const existing = existingBySession.get(row.session_id);
    if (!existing) return row;

    const useAsEntry = row.first_seen_at < existing.first_seen_at;
    const useAsExit = row.last_seen_at >= existing.last_seen_at;
    return {
      session_id: row.session_id,
      first_seen_at: useAsEntry ? row.first_seen_at : existing.first_seen_at,
      last_seen_at: useAsExit ? row.last_seen_at : existing.last_seen_at,
      entry_path: useAsEntry ? row.entry_path : existing.entry_path,
      exit_path: useAsExit ? row.exit_path : existing.exit_path,
      total_events: (existing.total_events || 0) + row.total_events,
      idle_ms: (existing.idle_ms || 0) + row.idle_ms,
      context_summary: existing.context_summary || row.context_summary,
    };
  });

  const { error: upsertError } = await supabase
    .from("analytics_sessions")
    .upsert(mergedRows, { onConflict: "session_id" });

  if (upsertError) throw upsertError;
}

async function handleLog(req, res) {
  if (!allowOrigin(req)) {
    stats.originFails++;
    console.warn(`[collector] origin rejected: ${getOrigin(req)}`);
    return json(res, 403, { ok: false, error: "origin_not_allowed" }, req);
  }
  if (REQUIRED_TOKEN) {
    const provided = req.headers["x-analytics-token"];
    if (typeof provided !== "string" || provided !== REQUIRED_TOKEN) {
      stats.tokenFails++;
      console.warn("[collector] invalid ingest token");
      return json(res, 401, { ok: false, error: "invalid_ingest_token" }, req);
    }
  }

  let parsed;
  try {
    const payload = await readJsonBody(req);
    parsed = envelopeSchema.parse(payload);
  } catch (error) {
    if (error instanceof Error && error.message === "payload_too_large") {
      return json(res, 413, { ok: false, error: "payload_too_large" }, req);
    }
    stats.schemaFails++;
    console.warn("[collector] schema validation failed:", error instanceof z.ZodError ? error.issues.map((i) => i.message).join(", ") : "parse error");
    return json(res, 400, { ok: false, error: "invalid_payload" }, req);
  }

  const unknownTypes = parsed.batch.filter((e) => !KNOWN_EVENT_TYPES.has(e.type)).map((e) => e.type);
  if (unknownTypes.length > 0) {
    console.info(`[collector] non-standard event types accepted: ${[...new Set(unknownTypes)].join(", ")}`);
  }

  const rows = normalizeEvents(parsed.batch, req);
  const sessionRows = buildSessionRollups(rows);

  const { error: insertError } = await supabase.from("analytics_events").insert(rows);
  if (insertError) {
    stats.insertFails++;
    console.error("[collector] insert failed:", insertError.message);
    return json(res, 500, { ok: false, error: "insert_failed" }, req);
  }

  try {
    await upsertSessionSummaries(sessionRows);
  } catch (err) {
    console.warn("[collector] session rollup failed:", err?.message || "unknown");
    stats.accepted += rows.length;
    return json(res, 202, { ok: true, accepted: rows.length, sessions_updated: 0, warning: "events_inserted_but_session_rollup_failed" }, req);
  }

  stats.accepted += rows.length;
  setCors(res, req);
  res.statusCode = 204;
  res.end();
}

async function handleCollectorScript(res) {
  try {
    const source = await readFile(new URL("./static/collector.js", import.meta.url), "utf8");
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    res.end(source);
  } catch {
    res.statusCode = 404;
    res.end("/* collector.js not found */");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (!req.url || !req.method) return json(res, 400, { ok: false, error: "bad_request" }, req);
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

    if (req.method === "OPTIONS") { setCors(res, req); res.statusCode = 204; return res.end(); }
    if (req.method === "GET" && url.pathname === "/health") {
      return json(res, 200, { ok: true, service: "collector", stats }, req);
    }
    if (req.method === "GET" && url.pathname === "/collector.js") return handleCollectorScript(res);
    if (req.method === "POST" && url.pathname === "/log") return handleLog(req, res);

    return json(res, 404, { ok: false, error: "not_found" }, req);
  } catch (err) {
    console.error("[collector] unhandled error:", err);
    stats.rejected++;
    return json(res, 500, { ok: false, error: "internal_error" }, req);
  }
});

server.listen(PORT, () => {
  console.log(`[collector] listening on :${PORT}`);
  console.log(`[collector] allowed origins: ${ALLOWED_ORIGINS.join(", ")}`);
  console.log(`[collector] token required: ${!!REQUIRED_TOKEN}`);
});
