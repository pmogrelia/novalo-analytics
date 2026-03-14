import http from "node:http";
import { createClient } from "@supabase/supabase-js";
import { loadServiceEnv } from "../shared/load-env.mjs";

loadServiceEnv();

const PORT = Number(process.env.REPORTING_PORT || process.env.PORT || 4002);
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ALLOWED_ORIGINS = (process.env.REPORTING_ALLOWED_ORIGINS || "https://test.pmogrelia.dev")
  .split(",")
  .map((v) => v.trim())
  .filter(Boolean);
const REQUIRED_TOKEN = process.env.REPORTING_API_TOKEN || process.env.ANALYTICS_INGEST_TOKEN || "";
const DEFAULT_LIMIT = Number(process.env.REPORTING_DEFAULT_LIMIT || 100);

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Reporting service requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function setCors(req, res) {
  const origin = req.headers.origin;
  if (typeof origin === "string" && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else if (ALLOWED_ORIGINS[0]) {
    res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGINS[0]);
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Reporting-Token");
}

function json(req, res, code, body) {
  setCors(req, res);
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function isAuthorized(req) {
  if (!REQUIRED_TOKEN) return true;
  const headerToken = req.headers["x-reporting-token"];
  return typeof headerToken === "string" && headerToken === REQUIRED_TOKEN;
}

function parseIntParam(value, fallback) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isNaN(parsed) || parsed < 1 ? fallback : parsed;
}

function parseDateRange(url) {
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const preset = url.searchParams.get("range");
  if (from && to) return { from, to };
  const now = new Date();
  if (preset === "7d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return { from: d.toISOString(), to: now.toISOString() };
  }
  if (preset === "90d") {
    const d = new Date(now);
    d.setDate(d.getDate() - 90);
    return { from: d.toISOString(), to: now.toISOString() };
  }
  const d = new Date(now);
  d.setDate(d.getDate() - 30);
  return { from: d.toISOString(), to: now.toISOString() };
}

async function readJsonBody(req, maxBytes = 65536) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) throw new Error("payload_too_large");
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

// ─── Raw data endpoints ───

async function handleEvents(req, res, url) {
  const limit = Math.min(parseIntParam(url.searchParams.get("limit"), DEFAULT_LIMIT), 500);
  const sessionId = url.searchParams.get("session_id");
  const appSurface = url.searchParams.get("app_surface");
  const { from, to } = parseDateRange(url);

  let query = supabase
    .from("analytics_events")
    .select("*")
    .gte("occurred_at", from)
    .lte("occurred_at", to)
    .order("occurred_at", { ascending: false })
    .limit(limit);

  if (sessionId) query = query.eq("session_id", sessionId);
  if (appSurface) query = query.eq("app_surface", appSurface);

  const { data, error } = await query;
  if (error) return json(req, res, 500, { ok: false, error: "events_query_failed" });
  return json(req, res, 200, { ok: true, events: data || [] });
}

async function handleEventById(req, res, eventId) {
  const { data, error } = await supabase
    .from("analytics_events")
    .select("*")
    .eq("event_id", eventId)
    .maybeSingle();

  if (error) return json(req, res, 500, { ok: false, error: "event_lookup_failed" });
  if (!data) return json(req, res, 404, { ok: false, error: "event_not_found" });
  return json(req, res, 200, { ok: true, event: data });
}

async function handleSessions(req, res, url) {
  const limit = Math.min(parseIntParam(url.searchParams.get("limit"), DEFAULT_LIMIT), 500);
  const { data, error } = await supabase
    .from("analytics_sessions")
    .select("*")
    .order("last_seen_at", { ascending: false })
    .limit(limit);

  if (error) return json(req, res, 500, { ok: false, error: "sessions_query_failed" });
  return json(req, res, 200, { ok: true, sessions: data || [] });
}

async function handleFunnel(req, res, url) {
  const surface = url.searchParams.get("surface");
  const viewName =
    surface === "jewelry" ? "analytics_jewelry_funnel" :
    surface === "novalo" ? "analytics_novalo_funnel" : null;

  if (!viewName) return json(req, res, 400, { ok: false, error: "invalid_surface" });

  const { data, error } = await supabase.from(viewName).select("*").order("day", { ascending: false });
  if (error) return json(req, res, 500, { ok: false, error: "funnel_query_failed" });
  return json(req, res, 200, { ok: true, surface, rows: data || [] });
}

async function handleDailyActive(req, res) {
  const { data, error } = await supabase
    .from("analytics_daily_active_sessions")
    .select("*")
    .order("day", { ascending: false });

  if (error) return json(req, res, 500, { ok: false, error: "dau_query_failed" });
  return json(req, res, 200, { ok: true, rows: data || [] });
}

// ─── Report category endpoints ───

async function handleTrafficReport(req, res, url) {
  const { from, to } = parseDateRange(url);

  let dailyRpcResult = { data: null, error: true };
  try {
    dailyRpcResult = await supabase.rpc("analytics_daily_visits", { from_ts: from, to_ts: to });
  } catch { /* rpc may not exist – fall through to client-side aggregation */ }

  const [topPagesResult, sessionStatsResult] = await Promise.all([
    supabase
      .from("analytics_events")
      .select("page_path, occurred_at")
      .eq("event_type", "page_view")
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .order("occurred_at", { ascending: false })
      .limit(2000),
    supabase
      .from("analytics_sessions")
      .select("*")
      .gte("first_seen_at", from)
      .lte("first_seen_at", to)
      .order("first_seen_at", { ascending: false })
      .limit(2000),
  ]);

  const events = topPagesResult.data || [];
  const pageCounts = {};
  for (const e of events) {
    const p = e.page_path || "/";
    pageCounts[p] = (pageCounts[p] || 0) + 1;
  }
  const topPages = Object.entries(pageCounts)
    .map(([path, count]) => ({ path, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const sessions = sessionStatsResult.data || [];
  const uniqueSessions = sessions.length;
  const totalDurationMs = sessions.reduce((sum, s) => {
    const start = new Date(s.first_seen_at).getTime();
    const end = new Date(s.last_seen_at).getTime();
    return sum + Math.max(0, end - start - (s.idle_ms || 0));
  }, 0);
  const avgSessionDurationSec = uniqueSessions > 0 ? Math.round(totalDurationMs / uniqueSessions / 1000) : 0;

  const dailyByDate = {};
  for (const e of events) {
    const day = new Date(e.occurred_at || Date.now()).toISOString().slice(0, 10);
    dailyByDate[day] = (dailyByDate[day] || 0) + 1;
  }
  const dailyVisits = (dailyRpcResult.data && !dailyRpcResult.error)
    ? dailyRpcResult.data
    : Object.entries(dailyByDate)
        .map(([day, count]) => ({ day, visits: count }))
        .sort((a, b) => a.day.localeCompare(b.day));

  return json(req, res, 200, {
    ok: true,
    category: "traffic",
    dateRange: { from, to },
    chart: { type: "line", label: "Daily Page Views", data: dailyVisits },
    table: { label: "Top Pages by Visits", columns: ["Page", "Views"], rows: topPages },
    metrics: { uniqueSessions, totalPageViews: events.length, avgSessionDurationSec },
  });
}

async function handleBehaviorReport(req, res, url) {
  const { from, to } = parseDateRange(url);

  const [clickResult, navResult, eventTypeResult] = await Promise.all([
    supabase
      .from("analytics_events")
      .select("page_path, data")
      .eq("event_type", "click")
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .limit(2000),
    supabase
      .from("analytics_events")
      .select("page_path, event_name")
      .eq("event_type", "page_view")
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .order("occurred_at", { ascending: true })
      .limit(2000),
    supabase
      .from("analytics_events")
      .select("event_type, event_name")
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .limit(5000),
  ]);

  const clicks = clickResult.data || [];
  const clicksByPage = {};
  for (const c of clicks) {
    const p = c.page_path || "/";
    clicksByPage[p] = (clicksByPage[p] || 0) + 1;
  }
  const topClickPages = Object.entries(clicksByPage)
    .map(([path, count]) => ({ path, clicks: count }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 15);

  const navEvents = navResult.data || [];
  const navPairCounts = {};
  for (let i = 1; i < navEvents.length; i++) {
    const pair = `${navEvents[i - 1].page_path} → ${navEvents[i].page_path}`;
    navPairCounts[pair] = (navPairCounts[pair] || 0) + 1;
  }
  const topNavPaths = Object.entries(navPairCounts)
    .map(([path, count]) => ({ path, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const allEvents = eventTypeResult.data || [];
  const eventFreq = {};
  for (const e of allEvents) {
    const key = e.event_name || e.event_type;
    eventFreq[key] = (eventFreq[key] || 0) + 1;
  }
  const eventFrequency = Object.entries(eventFreq)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  return json(req, res, 200, {
    ok: true,
    category: "behavior",
    dateRange: { from, to },
    chart: { type: "bar", label: "Most Clicked Pages", data: topClickPages },
    table: { label: "Top Navigation Paths", columns: ["Path Transition", "Count"], rows: topNavPaths },
    eventFrequency,
    metrics: { totalClicks: clicks.length, uniqueEventTypes: Object.keys(eventFreq).length },
  });
}

async function handlePerformanceReport(req, res, url) {
  const { from, to } = parseDateRange(url);

  const [perfResult, errorResult, vitalResult] = await Promise.all([
    supabase
      .from("analytics_events")
      .select("page_path, data, occurred_at")
      .eq("event_type", "performance")
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .order("occurred_at", { ascending: false })
      .limit(1000),
    supabase
      .from("analytics_events")
      .select("event_type, event_name, page_path, data, occurred_at")
      .in("event_type", ["js_error", "promise_rejection"])
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .order("occurred_at", { ascending: false })
      .limit(500),
    supabase
      .from("analytics_events")
      .select("data, occurred_at")
      .eq("event_type", "web_vital")
      .gte("occurred_at", from)
      .lte("occurred_at", to)
      .limit(1000),
  ]);

  const perfEvents = perfResult.data || [];
  const loadTimes = [];
  const pathLoadTimes = {};
  for (const e of perfEvents) {
    const perf = e.data?.perf;
    if (!perf) continue;
    const loadMs = perf.loadEventEnd || perf.duration || 0;
    if (loadMs > 0) {
      loadTimes.push({ day: new Date(e.occurred_at).toISOString().slice(0, 10), loadMs });
      const p = e.page_path || "/";
      if (!pathLoadTimes[p]) pathLoadTimes[p] = [];
      pathLoadTimes[p].push(loadMs);
    }
  }

  const dailyLoadMap = {};
  for (const lt of loadTimes) {
    if (!dailyLoadMap[lt.day]) dailyLoadMap[lt.day] = [];
    dailyLoadMap[lt.day].push(lt.loadMs);
  }
  const avgLoadByDay = Object.entries(dailyLoadMap)
    .map(([day, times]) => ({ day, avgLoadMs: Math.round(times.reduce((a, b) => a + b, 0) / times.length) }))
    .sort((a, b) => a.day.localeCompare(b.day));

  const slowestPaths = Object.entries(pathLoadTimes)
    .map(([path, times]) => ({
      path,
      avgLoadMs: Math.round(times.reduce((a, b) => a + b, 0) / times.length),
      samples: times.length,
    }))
    .sort((a, b) => b.avgLoadMs - a.avgLoadMs)
    .slice(0, 10);

  const errors = errorResult.data || [];
  const errorsByType = {};
  for (const e of errors) {
    const key = e.data?.message || e.event_name || e.event_type;
    errorsByType[key] = (errorsByType[key] || 0) + 1;
  }
  const topErrors = Object.entries(errorsByType)
    .map(([message, count]) => ({ message, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const vitals = vitalResult.data || [];
  const vitalSummary = {};
  for (const v of vitals) {
    const metric = v.data?.metric;
    const value = v.data?.value;
    if (!metric || typeof value !== "number") continue;
    if (!vitalSummary[metric]) vitalSummary[metric] = { values: [], ratings: {} };
    vitalSummary[metric].values.push(value);
    const rating = v.data?.rating || "unknown";
    vitalSummary[metric].ratings[rating] = (vitalSummary[metric].ratings[rating] || 0) + 1;
  }
  const webVitals = Object.entries(vitalSummary).map(([metric, info]) => ({
    metric,
    p50: info.values.sort((a, b) => a - b)[Math.floor(info.values.length * 0.5)] || 0,
    p75: info.values.sort((a, b) => a - b)[Math.floor(info.values.length * 0.75)] || 0,
    samples: info.values.length,
    ratings: info.ratings,
  }));

  return json(req, res, 200, {
    ok: true,
    category: "performance",
    dateRange: { from, to },
    chart: { type: "line", label: "Average Page Load Time (ms)", data: avgLoadByDay },
    table: { label: "Slowest Pages by Avg Load Time", columns: ["Page", "Avg Load (ms)", "Samples"], rows: slowestPaths },
    errors: { total: errors.length, topErrors },
    webVitals,
    metrics: { totalPerfSamples: perfEvents.length, totalErrors: errors.length },
  });
}

// ─── Saved reports CRUD ───

async function handleListReports(req, res, url) {
  const category = url.searchParams.get("category");
  let query = supabase
    .from("analytics_reports")
    .select("id, title, category, commentary, is_template, config, created_at, updated_at, created_by")
    .order("created_at", { ascending: false });

  if (category) query = query.eq("category", category);

  const { data, error } = await query;
  if (error) return json(req, res, 500, { ok: false, error: "list_reports_failed" });
  return json(req, res, 200, { ok: true, reports: data || [] });
}

async function handleGetReport(req, res, reportId) {
  const { data, error } = await supabase
    .from("analytics_reports")
    .select("*")
    .eq("id", reportId)
    .maybeSingle();

  if (error) return json(req, res, 500, { ok: false, error: "report_lookup_failed" });
  if (!data) return json(req, res, 404, { ok: false, error: "report_not_found" });
  return json(req, res, 200, { ok: true, report: data });
}

async function handleCreateReport(req, res) {
  let body;
  try { body = await readJsonBody(req); } catch {
    return json(req, res, 400, { ok: false, error: "invalid_payload" });
  }

  const { title, category, config, commentary, is_template, created_by } = body;
  if (!title || !category || !created_by) {
    return json(req, res, 400, { ok: false, error: "title_category_created_by_required" });
  }
  if (!["traffic", "behavior", "performance"].includes(category)) {
    return json(req, res, 400, { ok: false, error: "invalid_category" });
  }

  const { data, error } = await supabase
    .from("analytics_reports")
    .insert({
      title,
      category,
      created_by,
      config: config || {},
      commentary: commentary || null,
      is_template: !!is_template,
    })
    .select()
    .single();

  if (error) return json(req, res, 500, { ok: false, error: "create_report_failed" });
  return json(req, res, 201, { ok: true, report: data });
}

async function handleUpdateReport(req, res, reportId) {
  let body;
  try { body = await readJsonBody(req); } catch {
    return json(req, res, 400, { ok: false, error: "invalid_payload" });
  }

  const updates = {};
  if (body.title !== undefined) updates.title = body.title;
  if (body.commentary !== undefined) updates.commentary = body.commentary;
  if (body.config !== undefined) updates.config = body.config;
  if (body.is_template !== undefined) updates.is_template = body.is_template;
  updates.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("analytics_reports")
    .update(updates)
    .eq("id", reportId)
    .select()
    .single();

  if (error) return json(req, res, 500, { ok: false, error: "update_report_failed" });
  return json(req, res, 200, { ok: true, report: data });
}

async function handleDeleteReport(req, res, reportId) {
  const { error } = await supabase.from("analytics_reports").delete().eq("id", reportId);
  if (error) return json(req, res, 500, { ok: false, error: "delete_report_failed" });
  return json(req, res, 200, { ok: true });
}

// ─── User management (super admin) ───

async function handleListUsers(req, res) {
  const { data, error } = await supabase
    .from("users")
    .select("id, email, role, allowed_sections, display_name, created_at")
    .order("created_at", { ascending: false });

  if (error) return json(req, res, 500, { ok: false, error: "list_users_failed" });
  return json(req, res, 200, { ok: true, users: data || [] });
}

async function handleUpdateUser(req, res, userId) {
  let body;
  try { body = await readJsonBody(req); } catch {
    return json(req, res, 400, { ok: false, error: "invalid_payload" });
  }

  const updates = {};
  if (body.role && ["super_admin", "analyst", "viewer"].includes(body.role)) {
    updates.role = body.role;
  }
  if (Array.isArray(body.allowed_sections)) {
    const valid = ["traffic", "behavior", "performance"];
    updates.allowed_sections = body.allowed_sections.filter((s) => valid.includes(s));
  }
  if (body.display_name !== undefined) updates.display_name = body.display_name;

  if (Object.keys(updates).length === 0) {
    return json(req, res, 400, { ok: false, error: "no_valid_updates" });
  }

  const { data, error } = await supabase
    .from("users")
    .update(updates)
    .eq("id", userId)
    .select("id, email, role, allowed_sections, display_name, created_at")
    .single();

  if (error) return json(req, res, 500, { ok: false, error: "update_user_failed" });
  return json(req, res, 200, { ok: true, user: data });
}

async function handleDeleteUser(req, res, userId) {
  const { error } = await supabase.from("users").delete().eq("id", userId);
  if (error) return json(req, res, 500, { ok: false, error: "delete_user_failed" });
  return json(req, res, 200, { ok: true });
}

// ─── PDF export ───

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toTitleCase(value) {
  return String(value || "")
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (s) => s.toUpperCase());
}

function formatDateRange(range) {
  if (!range || !range.from || !range.to) return "Date range: not specified";
  const from = new Date(range.from);
  const to = new Date(range.to);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return "Date range: custom";
  const opts = { year: "numeric", month: "short", day: "numeric" };
  return `Date range: ${from.toLocaleDateString(undefined, opts)} - ${to.toLocaleDateString(undefined, opts)}`;
}

function paletteForCategory(category) {
  if (category === "performance") {
    return { accent: "#a78bfa", accentSoft: "rgba(167,139,250,.16)", panelGlow: "rgba(167,139,250,.22)" };
  }
  if (category === "behavior") {
    return { accent: "#34d399", accentSoft: "rgba(52,211,153,.16)", panelGlow: "rgba(52,211,153,.22)" };
  }
  return { accent: "#7dd3fc", accentSoft: "rgba(125,211,252,.16)", panelGlow: "rgba(125,211,252,.22)" };
}

function extractChartPoint(row) {
  const label = row.day ?? row.label ?? row.path ?? row.name ?? row.page ?? "";
  const value = Number(
    row.visits ?? row.avgLoadMs ?? row.count ?? row.clicks ?? row.views ?? row.value ?? 0
  );
  return { label: String(label), value: Number.isFinite(value) ? value : 0 };
}

function chartInsights(chart) {
  if (!chart || !Array.isArray(chart.data) || chart.data.length < 2) return [];
  const points = chart.data.map(extractChartPoint).filter((p) => p.label);
  if (points.length < 2) return [];

  const first = points[0];
  const last = points[points.length - 1];
  const delta = last.value - first.value;
  const pct = first.value === 0 ? null : ((delta / first.value) * 100);
  const peak = points.reduce((best, p) => (p.value > best.value ? p : best), points[0]);
  const avg = points.reduce((s, p) => s + p.value, 0) / points.length;

  const trendText = pct === null
    ? `${delta >= 0 ? "Increasing" : "Decreasing"} trend (${delta >= 0 ? "+" : ""}${Math.round(delta)} absolute)`
    : `${delta >= 0 ? "Increasing" : "Decreasing"} trend (${delta >= 0 ? "+" : ""}${pct.toFixed(1)}%)`;

  return [
    { label: "Trend", value: trendText },
    { label: "Peak", value: `${peak.label} (${Math.round(peak.value)})` },
    { label: "Average", value: `${Math.round(avg)}` },
  ];
}

function renderChartSvg(chart) {
  if (!chart || !Array.isArray(chart.data) || chart.data.length === 0) return "";
  const points = chart.data.map(extractChartPoint).filter((p) => p.label);
  if (!points.length) return "";

  const width = 980;
  const height = 360;
  const left = 62;
  const right = 22;
  const top = 18;
  const bottom = 52;
  const innerW = width - left - right;
  const innerH = height - top - bottom;
  const maxVal = Math.max(...points.map((p) => p.value), 1);
  const stepX = points.length > 1 ? innerW / (points.length - 1) : innerW;

  const xAt = (idx) => left + idx * stepX;
  const yAt = (v) => top + innerH - (v / maxVal) * innerH;
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  const gridLines = yTicks.map((t) => {
    const y = top + innerH - t * innerH;
    const val = Math.round(t * maxVal);
    return `
      <line x1="${left}" y1="${y}" x2="${left + innerW}" y2="${y}" stroke="#1f2a44" stroke-width="1" />
      <text x="${left - 8}" y="${y + 4}" text-anchor="end" fill="#86a0c8" font-size="11">${val}</text>
    `;
  }).join("");

  const xLabels = points.map((p, i) => {
    const every = points.length > 10 ? Math.ceil(points.length / 10) : 1;
    if (i % every !== 0 && i !== points.length - 1) return "";
    const raw = p.label.length > 14 ? `${p.label.slice(0, 14)}...` : p.label;
    return `<text x="${xAt(i)}" y="${height - 18}" text-anchor="middle" fill="#86a0c8" font-size="11">${escapeHtml(raw)}</text>`;
  }).join("");

  if (chart.type === "bar") {
    const barW = Math.max(8, Math.min(44, innerW / points.length - 6));
    const bars = points.map((p, i) => {
      const x = left + i * (innerW / points.length) + ((innerW / points.length) - barW) / 2;
      const y = yAt(p.value);
      const h = top + innerH - y;
      return `<rect x="${x}" y="${y}" width="${barW}" height="${Math.max(1, h)}" rx="5" fill="#5bb8ff" />`;
    }).join("");

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" role="img" aria-label="${escapeHtml(chart.label || "Bar chart")}">
      <rect x="0" y="0" width="${width}" height="${height}" fill="#0f1730" />
      ${gridLines}
      ${bars}
      <line x1="${left}" y1="${top + innerH}" x2="${left + innerW}" y2="${top + innerH}" stroke="#2f4469" stroke-width="1" />
      ${xLabels}
    </svg>`;
  }

  const polyline = points.map((p, i) => `${xAt(i)},${yAt(p.value)}`).join(" ");
  const area = `${left},${top + innerH} ${polyline} ${xAt(points.length - 1)},${top + innerH}`;
  const markers = points.map((p, i) => (
    `<circle cx="${xAt(i)}" cy="${yAt(p.value)}" r="3.2" fill="#7dd3fc" />`
  )).join("");

  return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" role="img" aria-label="${escapeHtml(chart.label || "Line chart")}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="#0f1730" />
    ${gridLines}
    <polygon points="${area}" fill="rgba(125,211,252,0.16)" />
    <polyline points="${polyline}" fill="none" stroke="#7dd3fc" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />
    ${markers}
    <line x1="${left}" y1="${top + innerH}" x2="${left + innerW}" y2="${top + innerH}" stroke="#2f4469" stroke-width="1" />
    ${xLabels}
  </svg>`;
}

function buildExportHtmlFromReport(report, title) {
  const reportTitle = report?.pageTitle || title || "Report";
  const generatedAt = report?.generatedAt ? new Date(report.generatedAt) : new Date();
  const metrics = report?.metrics && typeof report.metrics === "object" ? report.metrics : {};
  const table = report?.table && typeof report.table === "object" ? report.table : {};
  const tableColumns = Array.isArray(table.columns) ? table.columns : [];
  const tableRows = Array.isArray(table.rows) ? table.rows : [];
  const tableLabel = table.label || "Data Table";
  const commentary = typeof report?.commentary === "string" ? report.commentary : "";
  const dateRangeText = formatDateRange(report?.dateRange);
  const chart = report?.chart && typeof report.chart === "object" ? report.chart : null;
  const chartTitle = report?.chartTitle || "Chart";
  const chartSvg = renderChartSvg(chart);
  const categoryText = report?.category ? toTitleCase(report.category) : "Analytics";
  const palette = paletteForCategory(report?.category);
  const insights = chartInsights(chart);

  const metricsHtml = Object.entries(metrics)
    .map(([key, val]) => (
      `<div class="metric"><span>${escapeHtml(toTitleCase(key))}</span><strong>${escapeHtml(String(val))}</strong></div>`
    ))
    .join("");

  const headerHtml = tableColumns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
  const rowsHtml = tableRows.map((row) => {
    if (!row || typeof row !== "object") return "";
    return `<tr>${Object.values(row).map((v) => `<td>${escapeHtml(String(v ?? ""))}</td>`).join("")}</tr>`;
  }).join("");

  const chartHtml = chartSvg
    ? `<section class="panel"><h2>${escapeHtml(chartTitle)}</h2><div class="chart-wrap">${chartSvg}</div></section>`
    : "";
  const insightsHtml = insights.length
    ? `<section class="panel"><h2>Chart Insights</h2><div class="insights">${
      insights.map((i) => `<article class="insight"><span>${escapeHtml(i.label)}</span><strong>${escapeHtml(i.value)}</strong></article>`).join("")
    }</div></section>`
    : "";

  const eventFrequency = Array.isArray(report?.eventFrequency) ? report.eventFrequency.slice(0, 12) : [];
  const eventFreqHtml = eventFrequency.length
    ? `<section class="panel"><h2>Event Frequency</h2><table><thead><tr><th>Event</th><th>Count</th></tr></thead><tbody>${
      eventFrequency.map((r) => `<tr><td>${escapeHtml(String(r.name ?? ""))}</td><td>${escapeHtml(String(r.count ?? ""))}</td></tr>`).join("")
    }</tbody></table></section>`
    : "";

  const topErrors = Array.isArray(report?.errors?.topErrors) ? report.errors.topErrors.slice(0, 8) : [];
  const errorHtml = topErrors.length
    ? `<section class="panel"><h2>Top Errors</h2><table><thead><tr><th>Error</th><th>Count</th></tr></thead><tbody>${
      topErrors.map((r) => `<tr><td>${escapeHtml(String(r.message ?? ""))}</td><td>${escapeHtml(String(r.count ?? ""))}</td></tr>`).join("")
    }</tbody></table></section>`
    : "";

  const webVitals = Array.isArray(report?.webVitals) ? report.webVitals.slice(0, 10) : [];
  const vitalsHtml = webVitals.length
    ? `<section class="panel"><h2>Core Web Vitals</h2><table><thead><tr><th>Metric</th><th>P50</th><th>P75</th><th>Samples</th></tr></thead><tbody>${
      webVitals.map((r) => `<tr><td>${escapeHtml(String(r.metric ?? ""))}</td><td>${escapeHtml(String(r.p50 ?? ""))}</td><td>${escapeHtml(String(r.p75 ?? ""))}</td><td>${escapeHtml(String(r.samples ?? ""))}</td></tr>`).join("")
    }</tbody></table></section>`
    : "";

  const style = "@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&display=swap');"
    + ":root{--bg:#0a1022;--panel:#111a36;--border:#27375f;--muted:#8fa3c8;--text:#e8efff;--accent:" + palette.accent + ";--accent-soft:" + palette.accentSoft + ";--panel-glow:" + palette.panelGlow + "}"
    + "@page{size:A4;margin:0}"
    + "html,body{margin:0;padding:0;background:#070d1c}"
    + "body{font-family:Manrope,Segoe UI,sans-serif;color:var(--text);-webkit-print-color-adjust:exact;print-color-adjust:exact}"
    + ".sheet{padding:18mm 14mm 14mm;background:radial-gradient(circle at 12% 0%, rgba(35,58,110,.95) 0%, #090f21 42%, #060a16 100%)}"
    + "h1{margin:0;font-size:30px;letter-spacing:.01em}h2{margin:0 0 12px;font-size:18px;color:#d6e5ff}"
    + ".meta{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.chip{font-size:12px;color:#c8d8f9;padding:6px 10px;border:1px solid var(--border);background:rgba(13,23,49,.7);border-radius:999px}"
    + ".panel{background:linear-gradient(180deg,rgba(18,27,55,.92),rgba(10,17,36,.95));border:1px solid var(--border);border-radius:14px;padding:16px;margin-top:12px;box-shadow:0 12px 28px rgba(3,7,18,.38),0 0 0 1px var(--panel-glow) inset;break-inside:avoid;page-break-inside:avoid}"
    + ".hero{margin-top:0}.metrics{display:grid;grid-template-columns:repeat(3,minmax(120px,1fr));gap:10px;margin-top:14px}"
    + ".metric{background:rgba(7,14,30,.72);border:1px solid var(--border);border-radius:12px;padding:12px}.metric span{display:block;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}.metric strong{display:block;margin-top:4px;font-size:22px;color:#fff}"
    + ".insights{display:grid;grid-template-columns:repeat(3,minmax(120px,1fr));gap:10px}.insight{background:var(--accent-soft);border:1px solid rgba(148,163,184,.22);border-radius:12px;padding:12px}.insight span{display:block;color:#bcd0f3;font-size:12px;text-transform:uppercase;letter-spacing:.05em}.insight strong{display:block;margin-top:6px;font-size:14px;line-height:1.35}"
    + ".chart-wrap{border:1px solid var(--border);border-radius:12px;overflow:hidden;background:#0f1730;min-height:220px}"
    + "table{width:100%;border-collapse:collapse}.table-wrap{overflow:hidden;border-radius:10px}"
    + "th,td{padding:9px 10px;text-align:left;border-bottom:1px solid rgba(84,109,156,.34)}th{font-size:12px;color:#9ab1d9;text-transform:uppercase;letter-spacing:.03em}td{font-size:13px;color:#e5edff}"
    + "thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}"
    + ".commentary{background:var(--accent-soft);border-left:3px solid var(--accent);padding:14px;border-radius:10px}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}"
    + ".footer{color:#7f93ba;font-size:12px;margin-top:14px;padding-top:8px;border-top:1px dashed rgba(126,145,184,.35)}"
    + ".kicker{color:#a4bbe4;font-size:11px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px}";

  return "<!doctype html><html><head><meta charset='utf-8'><title>" + escapeHtml(reportTitle) + "</title>"
    + "<style>" + style + "</style></head><body><div class='sheet'>"
    + "<header class='panel hero'><p class='kicker'>Analytics Export</p><h1>" + escapeHtml(reportTitle) + "</h1><div class='meta'><span class='chip'>" + escapeHtml(categoryText) + " Report</span><span class='chip'>" + escapeHtml(dateRangeText) + "</span><span class='chip'>Generated " + escapeHtml(generatedAt.toLocaleString()) + "</span></div></header>"
    + "<section class='panel'><h2>Key Metrics</h2><div class='metrics'>" + metricsHtml + "</div></section>"
    + chartHtml
    + insightsHtml
    + "<section class='panel'><h2>" + escapeHtml(tableLabel) + "</h2><div class='table-wrap'><table><thead><tr>" + headerHtml + "</tr></thead><tbody>" + rowsHtml + "</tbody></table></div></section>"
    + ((eventFreqHtml || errorHtml || vitalsHtml) ? `<section class='grid2'>${eventFreqHtml}${errorHtml || vitalsHtml}</section>` : "")
    + (vitalsHtml && errorHtml ? vitalsHtml : "")
    + (commentary ? "<section class='panel'><h2>Analyst Commentary</h2><div class='commentary'>" + escapeHtml(commentary).replace(/\n/g, "<br>") + "</div></section>" : "")
    + "<div class='footer'>Novalo Analytics Platform | dashboard.pmogrelia.dev</div>"
    + "</div></body></html>";
}

async function handleExportPdf(req, res) {
  let body;
  // Export HTML can include embedded chart images, so allow a larger payload.
  try { body = await readJsonBody(req, 10 * 1024 * 1024); } catch {
    return json(req, res, 400, { ok: false, error: "invalid_payload" });
  }

  const { html, title, report } = body;
  const resolvedHtml = (typeof html === "string" && html.trim())
    ? html
    : (report && typeof report === "object" ? buildExportHtmlFromReport(report, title) : "");
  if (!resolvedHtml) return json(req, res, 400, { ok: false, error: "html_required" });

  try {
    let puppeteer;
    try { puppeteer = await import("puppeteer"); } catch {
      try { puppeteer = await import("puppeteer-core"); } catch {
        return json(req, res, 501, { ok: false, error: "pdf_engine_not_available" });
      }
    }

    const browser = await puppeteer.default.launch({
      headless: "new",
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    const page = await browser.newPage();
    await page.setContent(resolvedHtml, { waitUntil: "networkidle0" });
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "0", bottom: "0", left: "0", right: "0" },
    });
    await browser.close();

    setCors(req, res);
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${(title || "report").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error("[reporting] pdf generation failed", err);
    return json(req, res, 500, { ok: false, error: "pdf_generation_failed" });
  }
}

// ─── Router ───

const server = http.createServer(async (req, res) => {
  try {
    if (!req.url || !req.method) return json(req, res, 400, { ok: false, error: "bad_request" });
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const method = req.method;

    if (method === "OPTIONS") {
      setCors(req, res);
      res.statusCode = 204;
      return res.end();
    }

    if (!isAuthorized(req)) return json(req, res, 401, { ok: false, error: "unauthorized" });

    if (url.pathname === "/health") return json(req, res, 200, { ok: true, service: "reporting" });

    // Raw data
    if (method === "GET" && url.pathname === "/api/events") return handleEvents(req, res, url);
    if (method === "GET" && url.pathname.startsWith("/api/events/")) {
      return handleEventById(req, res, url.pathname.split("/").pop() || "");
    }
    if (method === "GET" && url.pathname === "/api/sessions") return handleSessions(req, res, url);
    if (method === "GET" && url.pathname === "/api/funnel") return handleFunnel(req, res, url);
    if (method === "GET" && url.pathname === "/api/dau") return handleDailyActive(req, res);

    // Report categories
    if (method === "GET" && url.pathname === "/api/reports/traffic") return handleTrafficReport(req, res, url);
    if (method === "GET" && url.pathname === "/api/reports/behavior") return handleBehaviorReport(req, res, url);
    if (method === "GET" && url.pathname === "/api/reports/performance") return handlePerformanceReport(req, res, url);

    // Saved reports CRUD
    if (method === "GET" && url.pathname === "/api/reports") return handleListReports(req, res, url);
    if (method === "GET" && url.pathname.startsWith("/api/reports/") && !["traffic", "behavior", "performance"].includes(url.pathname.split("/").pop())) {
      return handleGetReport(req, res, url.pathname.split("/").pop() || "");
    }
    if (method === "POST" && url.pathname === "/api/reports") return handleCreateReport(req, res);
    if (method === "PUT" && url.pathname.startsWith("/api/reports/")) {
      return handleUpdateReport(req, res, url.pathname.split("/").pop() || "");
    }
    if (method === "DELETE" && url.pathname.startsWith("/api/reports/")) {
      return handleDeleteReport(req, res, url.pathname.split("/").pop() || "");
    }

    // User management
    if (method === "GET" && url.pathname === "/api/users") return handleListUsers(req, res);
    if (method === "PUT" && url.pathname.startsWith("/api/users/")) {
      return handleUpdateUser(req, res, url.pathname.split("/").pop() || "");
    }
    if (method === "DELETE" && url.pathname.startsWith("/api/users/")) {
      return handleDeleteUser(req, res, url.pathname.split("/").pop() || "");
    }

    // PDF export
    if (method === "POST" && url.pathname === "/api/export/pdf") return handleExportPdf(req, res);

    return json(req, res, 404, { ok: false, error: "not_found" });
  } catch (err) {
    console.error("[reporting] request failed", err);
    return json(req, res, 500, { ok: false, error: "internal_error" });
  }
});

server.listen(PORT, () => {
  console.log(`[reporting] listening on :${PORT}`);
});
