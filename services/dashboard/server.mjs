import http from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { loadServiceEnv } from "../shared/load-env.mjs";

loadServiceEnv();

const PORT = Number(process.env.DASHBOARD_PORT || process.env.PORT || 4003);
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const REPORTING_ORIGIN = process.env.REPORTING_ORIGIN || "https://reporting.pmogrelia.dev";
const REPORTING_API_TOKEN = process.env.REPORTING_API_TOKEN || process.env.ANALYTICS_INGEST_TOKEN || "";
const COOKIE_ACCESS = "dashboard_access_token";
const COOKIE_REFRESH = "dashboard_refresh_token";
const COOKIE_SECURE = (process.env.DASHBOARD_COOKIE_SECURE || "true") !== "false";
const HTML_CACHE = "no-store, max-age=0";
const STATIC_SOURCE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "static");
const STATIC_DIST_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "static-dist");
const USE_MINIFIED_STATIC = (process.env.DASHBOARD_USE_MINIFIED_STATIC || "true") !== "false";
const STATIC_DIR = (USE_MINIFIED_STATIC && existsSync(STATIC_DIST_DIR)) ? STATIC_DIST_DIR : STATIC_SOURCE_DIR;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Dashboard service requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY");
}

const adminSupabase = SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

// ─── Cookie helpers ───

function parseCookies(req) {
  const raw = req.headers.cookie || "";
  const out = {};
  for (const pair of raw.split(/;\s*/).filter(Boolean)) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    out[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
  }
  return out;
}

function cookieHeader(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || "/"}`);
  if (typeof options.maxAge === "number") parts.push(`Max-Age=${options.maxAge}`);
  if (options.httpOnly !== false) parts.push("HttpOnly");
  parts.push(`SameSite=${options.sameSite || "Lax"}`);
  if (options.secure !== false) parts.push("Secure");
  return parts.join("; ");
}

function clearCookieHeader(name) {
  return cookieHeader(name, "", { maxAge: 0 });
}

// ─── HTTP helpers ───

function sendJson(res, statusCode, body, extraHeaders = {}) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", HTML_CACHE);
  for (const [key, value] of Object.entries(extraHeaders)) res.setHeader(key, value);
  res.end(JSON.stringify(body));
}

function redirect(res, location) {
  res.statusCode = 302;
  res.setHeader("Location", location);
  res.setHeader("Cache-Control", HTML_CACHE);
  res.end();
}

function requestExpectsHtml(req) {
  const accept = String(req.headers.accept || "").toLowerCase();
  const isApiPath = typeof req.url === "string" && req.url.startsWith("/api/");
  if (isApiPath || req.method !== "GET") return false;
  return accept.includes("text/html") || accept.includes("*/*");
}

async function readJsonBody(req, maxBytes = 16384) {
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

// ─── Supabase auth ───

async function supabaseRequest(pathname, init = {}) {
  return fetch(`${SUPABASE_URL}${pathname}`, {
    ...init,
    headers: { apikey: SUPABASE_ANON_KEY, ...(init.headers || {}) },
  });
}

async function signInWithPassword(email, password) {
  const r = await supabaseRequest("/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return { ok: r.ok, payload: await r.json().catch(() => ({})) };
}

async function signUpWithPassword(email, password) {
  const r = await supabaseRequest("/auth/v1/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return { ok: r.ok, payload: await r.json().catch(() => ({})) };
}

async function fetchUser(accessToken) {
  const r = await supabaseRequest("/auth/v1/user", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return { ok: r.ok, payload: await r.json().catch(() => ({})) };
}

async function refreshSession(refreshToken) {
  const r = await supabaseRequest("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  return { ok: r.ok, payload: await r.json().catch(() => ({})) };
}

function setSessionCookies(res, session) {
  const ttl = Number(session.expires_in || 3600);
  res.setHeader("Set-Cookie", [
    cookieHeader(COOKIE_ACCESS, session.access_token, { maxAge: ttl, secure: COOKIE_SECURE }),
    cookieHeader(COOKIE_REFRESH, session.refresh_token, { maxAge: 60 * 60 * 24 * 30, secure: COOKIE_SECURE }),
  ]);
}

function clearSessionCookies(res) {
  res.setHeader("Set-Cookie", [clearCookieHeader(COOKIE_ACCESS), clearCookieHeader(COOKIE_REFRESH)]);
}

async function getAuth(req, res) {
  const cookies = parseCookies(req);
  const accessToken = cookies[COOKIE_ACCESS];
  const refreshToken = cookies[COOKIE_REFRESH];

  if (!accessToken && !refreshToken) return null;

  if (accessToken) {
    const r = await fetchUser(accessToken);
    if (r.ok) return { user: r.payload, accessToken, refreshToken };
  }

  if (!refreshToken) { clearSessionCookies(res); return null; }

  const refreshResult = await refreshSession(refreshToken);
  if (!refreshResult.ok || !refreshResult.payload?.access_token) { clearSessionCookies(res); return null; }

  setSessionCookies(res, refreshResult.payload);
  const r = await fetchUser(refreshResult.payload.access_token);
  if (!r.ok) { clearSessionCookies(res); return null; }

  return { user: r.payload, accessToken: refreshResult.payload.access_token, refreshToken: refreshResult.payload.refresh_token };
}

async function requireAuth(req, res) {
  const auth = await getAuth(req, res);
  if (!auth) {
    await sendHttpError(req, res, 401, { ok: false, error: "unauthorized" }, "error-401.html");
    return null;
  }
  return auth;
}

// ─── Role resolution ───

async function getUserProfile(userId) {
  if (!adminSupabase) return { role: "viewer", allowed_sections: [] };
  const { data } = await adminSupabase.from("users").select("role, allowed_sections, display_name").eq("id", userId).maybeSingle();
  return data || { role: "viewer", allowed_sections: [] };
}

async function requireRole(req, res, minRole) {
  const auth = await requireAuth(req, res);
  if (!auth) return null;

  const profile = await getUserProfile(auth.user.id);
  const hierarchy = { super_admin: 3, analyst: 2, viewer: 1 };
  const userLevel = hierarchy[profile.role] || hierarchy.viewer;
  const requiredLevel = hierarchy[minRole] || 0;

  if (userLevel < requiredLevel) {
    await sendHttpError(
      req,
      res,
      403,
      { ok: false, error: "forbidden", message: `Requires ${minRole} role or higher` },
      "error-403.html"
    );
    return null;
  }

  return { ...auth, profile };
}

function canAccessSection(profile, section) {
  if (profile.role === "super_admin") return true;
  if (profile.role !== "analyst") return false;
  if (!profile.allowed_sections || profile.allowed_sections.length === 0) return true;
  return profile.allowed_sections.includes(section);
}

// ─── Static file serving ───

function inferMime(fp) {
  if (fp.endsWith(".css")) return "text/css; charset=utf-8";
  if (fp.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (fp.endsWith(".html")) return "text/html; charset=utf-8";
  if (fp.endsWith(".json")) return "application/json; charset=utf-8";
  return "text/plain; charset=utf-8";
}

async function sendFile(res, relativePath, statusCode = 200) {
  let fullPath = path.join(STATIC_DIR, relativePath);
  let source;
  try {
    source = await readFile(fullPath, "utf8");
  } catch (err) {
    // Fall back to source files so missing dist artifacts never break serving.
    if (STATIC_DIR !== STATIC_SOURCE_DIR) {
      fullPath = path.join(STATIC_SOURCE_DIR, relativePath);
      source = await readFile(fullPath, "utf8");
    } else {
      throw err;
    }
  }
  res.statusCode = statusCode;
  res.setHeader("Content-Type", inferMime(fullPath));
  res.setHeader("Cache-Control", relativePath.endsWith(".html") ? HTML_CACHE : "public, max-age=300");
  res.end(source);
}

async function sendHttpError(req, res, statusCode, apiBody, htmlFile) {
  if (requestExpectsHtml(req)) {
    try {
      return await sendFile(res, htmlFile, statusCode);
    } catch (_) {}
  }
  return sendJson(res, statusCode, apiBody);
}

// ─── Reporting proxy ───

async function fetchReporting(relativePath, init = {}) {
  const r = await fetch(`${REPORTING_ORIGIN}${relativePath}`, {
    ...init,
    headers: { ...(REPORTING_API_TOKEN ? { "X-Reporting-Token": REPORTING_API_TOKEN } : {}), ...(init.headers || {}) },
  });
  if (init.rawResponse) return r;
  const payload = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, payload };
}

// ─── API Handlers ───

async function handleOverviewApi(req, res) {
  const authd = await requireRole(req, res, "analyst");
  if (!authd) return;

  const [eventsResult, sessionsResult, dauResult, funnelResult] = await Promise.all([
    fetchReporting("/api/events?limit=12&app_surface=novalo"),
    fetchReporting("/api/sessions?limit=8"),
    fetchReporting("/api/dau"),
    fetchReporting("/api/funnel?surface=novalo"),
  ]);

  if (!eventsResult.ok || !sessionsResult.ok || !dauResult.ok || !funnelResult.ok) {
    return sendJson(res, 502, { ok: false, error: "reporting_upstream_failed" });
  }

  const events = eventsResult.payload.events || [];
  const sessions = sessionsResult.payload.sessions || [];
  const dauRows = dauResult.payload.rows || [];
  const funnelRows = funnelResult.payload.rows || [];
  const latestDau = dauRows[0]?.active_sessions || 0;
  const latestFunnel = funnelRows[0] || { page_view: 0, feature_used: 0, action_completed: 0 };

  return sendJson(res, 200, {
    ok: true,
    viewer: { id: authd.user.id, email: authd.user.email || null, role: authd.profile.role, allowed_sections: authd.profile.allowed_sections },
    summary: {
      totalEvents: events.length,
      totalSessions: sessions.length,
      activeSessionsToday: latestDau,
      pageViewsToday: latestFunnel.page_view || 0,
      featureUsesToday: latestFunnel.feature_used || 0,
      actionsCompletedToday: latestFunnel.action_completed || 0,
    },
    events, sessions, dau: dauRows.slice().reverse(), funnel: funnelRows.slice().reverse(),
  });
}

async function handleReportCategoryProxy(req, res, url, category) {
  const authd = await requireRole(req, res, "analyst");
  if (!authd) return;
  if (!canAccessSection(authd.profile, category)) {
    return sendJson(res, 403, { ok: false, error: "section_not_permitted", section: category });
  }
  const result = await fetchReporting(`/api/reports/${category}${url.search || ""}`);
  return sendJson(res, result.status, result.payload);
}

async function handleReportingProxy(req, res, url) {
  const authd = await requireRole(req, res, "analyst");
  if (!authd) return;
  const route = url.pathname.replace("/api/analytics", "");
  const result = await fetchReporting(`/api${route}${url.search || ""}`);
  return sendJson(res, result.status, result.payload);
}

async function handleSavedReportsProxy(req, res, url) {
  const method = req.method;

  if (method === "GET") {
    const authd = await requireRole(req, res, "viewer");
    if (!authd) return;
    const route = url.pathname.replace("/api/analytics", "");
    const result = await fetchReporting(`/api${route}${url.search || ""}`);
    return sendJson(res, result.status, result.payload);
  }

  if (method === "POST") {
    const authd = await requireRole(req, res, "analyst");
    if (!authd) return;
    let body;
    try { body = await readJsonBody(req); } catch {
      return sendJson(res, 400, { ok: false, error: "invalid_payload" });
    }
    body.created_by = authd.user.id;
    const result = await fetchReporting("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return sendJson(res, result.status, result.payload);
  }

  if (method === "PUT") {
    const authd = await requireRole(req, res, "analyst");
    if (!authd) return;
    let body;
    try { body = await readJsonBody(req); } catch {
      return sendJson(res, 400, { ok: false, error: "invalid_payload" });
    }
    const route = url.pathname.replace("/api/analytics", "");
    const result = await fetchReporting(`/api${route}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return sendJson(res, result.status, result.payload);
  }

  if (method === "DELETE") {
    const authd = await requireRole(req, res, "super_admin");
    if (!authd) return;
    const route = url.pathname.replace("/api/analytics", "");
    const result = await fetchReporting(`/api${route}`, { method: "DELETE" });
    return sendJson(res, result.status, result.payload);
  }

  return sendJson(res, 405, { ok: false, error: "method_not_allowed" });
}

async function handleUsersProxy(req, res, url) {
  const authd = await requireRole(req, res, "super_admin");
  if (!authd) return;
  const method = req.method;
  const route = url.pathname.replace("/api/analytics", "");

  if (method === "GET") {
    const result = await fetchReporting(`/api${route}${url.search || ""}`);
    return sendJson(res, result.status, result.payload);
  }

  if (method === "PUT" || method === "DELETE") {
    let body = null;
    if (method === "PUT") {
      try { body = await readJsonBody(req); } catch {
        return sendJson(res, 400, { ok: false, error: "invalid_payload" });
      }
    }
    const result = await fetchReporting(`/api${route}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    return sendJson(res, result.status, result.payload);
  }

  return sendJson(res, 405, { ok: false, error: "method_not_allowed" });
}

async function handleExportPdfProxy(req, res) {
  // Allow any authenticated dashboard user to export the currently visible report.
  const authd = await requireRole(req, res, "analyst");
  if (!authd) return;

  let body;
  // Keep this aligned with reporting export limits for chart-image payloads.
  try { body = await readJsonBody(req, 10 * 1024 * 1024); } catch {
    return sendJson(res, 400, { ok: false, error: "invalid_payload" });
  }

  const r = await fetch(`${REPORTING_ORIGIN}/api/export/pdf`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(REPORTING_API_TOKEN ? { "X-Reporting-Token": REPORTING_API_TOKEN } : {}),
    },
    body: JSON.stringify(body),
  });

  if (!r.ok) {
    const errPayload = await r.json().catch(() => ({}));
    return sendJson(res, r.status, errPayload);
  }

  const pdfBuffer = Buffer.from(await r.arrayBuffer());
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", r.headers.get("Content-Disposition") || "attachment; filename=report.pdf");
  res.setHeader("Cache-Control", HTML_CACHE);
  res.end(pdfBuffer);
}

function toSavedReportQuery(config) {
  const from = config?.dateRange?.from;
  const to = config?.dateRange?.to;
  if (typeof from === "string" && typeof to === "string" && from && to) {
    return `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  }
  return "";
}

async function handleSavedReportView(req, res, reportId) {
  const authd = await requireRole(req, res, "viewer");
  if (!authd) return;

  const reportResult = await fetchReporting(`/api/reports/${reportId}`);
  if (!reportResult.ok || !reportResult.payload?.report) {
    return sendJson(res, reportResult.status, reportResult.payload);
  }

  const report = reportResult.payload.report;
  const category = report?.category;
  if (!["traffic", "behavior", "performance"].includes(category)) {
    return sendJson(res, 400, { ok: false, error: "invalid_saved_report_category" });
  }

  const query = toSavedReportQuery(report.config || {});
  const categoryResult = await fetchReporting(`/api/reports/${category}${query}`);
  if (!categoryResult.ok) {
    return sendJson(res, categoryResult.status, categoryResult.payload);
  }

  return sendJson(res, 200, {
    ok: true,
    saved_report: report,
    report_data: categoryResult.payload,
  });
}

async function handleSessionApi(req, res) {
  const auth = await getAuth(req, res);
  if (!auth) return sendJson(res, 401, { ok: false, error: "unauthorized" });
  const profile = await getUserProfile(auth.user.id);
  return sendJson(res, 200, {
    ok: true,
    user: {
      id: auth.user.id,
      email: auth.user.email || null,
      created_at: auth.user.created_at || null,
      role: profile.role,
      allowed_sections: profile.allowed_sections || [],
      display_name: profile.display_name || null,
    },
  });
}

async function handleLogin(req, res) {
  let parsed;
  try { parsed = await readJsonBody(req); } catch (e) {
    const msg = e instanceof Error ? e.message : "invalid_payload";
    return sendJson(res, msg === "payload_too_large" ? 413 : 400, { ok: false, error: msg });
  }
  const email = typeof parsed.email === "string" ? parsed.email.trim() : "";
  const password = typeof parsed.password === "string" ? parsed.password : "";
  if (!email || !password) return sendJson(res, 400, { ok: false, error: "email_and_password_required" });

  const result = await signInWithPassword(email, password);
  if (!result.ok || !result.payload?.access_token) {
    return sendJson(res, 401, { ok: false, error: result.payload?.msg || "invalid_login" });
  }
  setSessionCookies(res, result.payload);
  const profile = await getUserProfile(result.payload.user?.id);
  return sendJson(res, 200, {
    ok: true,
    user: { id: result.payload.user?.id || null, email: result.payload.user?.email || email, role: profile.role },
  });
}

async function handleSignup(req, res) {
  let parsed;
  try { parsed = await readJsonBody(req); } catch (e) {
    const msg = e instanceof Error ? e.message : "invalid_payload";
    return sendJson(res, msg === "payload_too_large" ? 413 : 400, { ok: false, error: msg });
  }
  const email = typeof parsed.email === "string" ? parsed.email.trim() : "";
  const password = typeof parsed.password === "string" ? parsed.password : "";
  const confirmPassword = typeof parsed.confirmPassword === "string" ? parsed.confirmPassword : "";
  if (!email || !password || !confirmPassword) {
    return sendJson(res, 400, { ok: false, error: "email_password_and_confirmation_required" });
  }
  if (password !== confirmPassword) return sendJson(res, 400, { ok: false, error: "passwords_do_not_match" });
  if (password.length < 8) return sendJson(res, 400, { ok: false, error: "password_must_be_at_least_8_characters" });

  const result = await signUpWithPassword(email, password);
  if (!result.ok) {
    return sendJson(res, 400, { ok: false, error: result.payload?.msg || result.payload?.error_description || result.payload?.error || "signup_failed" });
  }
  if (result.payload?.access_token) {
    setSessionCookies(res, result.payload);
    return sendJson(res, 200, { ok: true, user: { id: result.payload.user?.id || null, email: result.payload.user?.email || email }, requiresEmailConfirmation: false });
  }
  return sendJson(res, 200, { ok: true, requiresEmailConfirmation: true, message: "Account created. Confirm your email before signing in if confirmation is enabled." });
}

async function handleLogout(req, res) {
  const cookies = parseCookies(req);
  const accessToken = cookies[COOKIE_ACCESS];
  clearSessionCookies(res);
  if (accessToken) {
    try { await supabaseRequest("/auth/v1/logout", { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } }); } catch {}
  }
  return sendJson(res, 200, { ok: true });
}

// ─── Static file allowlist ───

const STATIC_FILES = [
  "dashboard.css", "login.js", "signup.js", "overview.js",
  "reports.js", "admin.js",
];

// ─── Router ───

const server = http.createServer(async (req, res) => {
  try {
    if (!req.url || !req.method) return sendJson(res, 400, { ok: false, error: "bad_request" });
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

    if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
    if (req.method === "GET" && url.pathname === "/health") return sendJson(res, 200, { ok: true, service: "dashboard" });
    if (req.method === "GET" && url.pathname === "/errors/test") {
      const code = Number.parseInt(url.searchParams.get("code") || "404", 10);
      const allowed = new Set([401, 403, 404, 500, 503]);
      const status = allowed.has(code) ? code : 404;
      return sendHttpError(req, res, status, { ok: false, error: "test_error", code: status }, `error-${status}.html`);
    }

    // Auth API
    if (req.method === "POST" && url.pathname === "/api/auth/login") return handleLogin(req, res);
    if (req.method === "POST" && url.pathname === "/api/auth/signup") return handleSignup(req, res);
    if (req.method === "POST" && url.pathname === "/api/auth/logout") return handleLogout(req, res);
    if (req.method === "GET" && url.pathname === "/api/auth/session") return handleSessionApi(req, res);

    // Analytics API (role-gated)
    if (req.method === "GET" && url.pathname === "/api/analytics/overview") return handleOverviewApi(req, res);
    if (req.method === "GET" && url.pathname === "/api/analytics/reports/traffic") return handleReportCategoryProxy(req, res, url, "traffic");
    if (req.method === "GET" && url.pathname === "/api/analytics/reports/behavior") return handleReportCategoryProxy(req, res, url, "behavior");
    if (req.method === "GET" && url.pathname === "/api/analytics/reports/performance") return handleReportCategoryProxy(req, res, url, "performance");

    // Saved reports
    if (url.pathname === "/api/analytics/reports" || (url.pathname.startsWith("/api/analytics/reports/") && !["traffic", "behavior", "performance"].includes(url.pathname.split("/").pop()))) {
      if (req.method === "GET" && url.pathname.startsWith("/api/analytics/reports/") && url.pathname.endsWith("/view")) {
        const parts = url.pathname.split("/");
        const reportId = parts[parts.length - 2] || "";
        return handleSavedReportView(req, res, reportId);
      }
      return handleSavedReportsProxy(req, res, url);
    }

    // User management
    if (url.pathname === "/api/analytics/users" || url.pathname.startsWith("/api/analytics/users/")) {
      return handleUsersProxy(req, res, url);
    }

    // PDF export
    if (req.method === "POST" && url.pathname === "/api/analytics/export/pdf") return handleExportPdfProxy(req, res);

    // Generic analytics proxy
    if (req.method === "GET" && url.pathname.startsWith("/api/analytics/")) return handleReportingProxy(req, res, url);

    // Static files
    if (req.method === "GET") {
      const filename = url.pathname.slice(1);
      if (STATIC_FILES.includes(filename)) return sendFile(res, filename);

      // Page routes
      if (url.pathname === "/") {
        const auth = await getAuth(req, res);
        if (!auth) return redirect(res, "/login");
        const profile = await getUserProfile(auth.user.id);
        return redirect(res, profile.role === "viewer" ? "/reports" : "/overview");
      }
      if (url.pathname === "/login") {
        const auth = await getAuth(req, res);
        if (auth) {
          const profile = await getUserProfile(auth.user.id);
          return redirect(res, profile.role === "viewer" ? "/reports" : "/overview");
        }
        return sendFile(res, "login.html");
      }
      if (url.pathname === "/signup") {
        const auth = await getAuth(req, res);
        if (auth) {
          const profile = await getUserProfile(auth.user.id);
          return redirect(res, profile.role === "viewer" ? "/reports" : "/overview");
        }
        return sendFile(res, "signup.html");
      }
      if (url.pathname === "/overview") {
        const auth = await getAuth(req, res);
        if (!auth) return redirect(res, "/login");
        const profile = await getUserProfile(auth.user.id);
        if (profile.role === "viewer") {
          return sendHttpError(
            req,
            res,
            403,
            { ok: false, error: "forbidden", message: "Viewers can only access saved reports." },
            "error-403.html"
          );
        }
        return sendFile(res, "overview.html");
      }
      if (url.pathname === "/reports" || url.pathname.startsWith("/reports/")) {
        const auth = await getAuth(req, res);
        if (!auth) return redirect(res, "/login");
        const profile = await getUserProfile(auth.user.id);

        if (url.pathname.startsWith("/reports/")) {
          const section = url.pathname.split("/").pop();
          const validSections = new Set(["traffic", "behavior", "performance"]);
          if (validSections.has(section)) {
            if (!canAccessSection(profile, section)) {
              return sendHttpError(
                req,
                res,
                403,
                { ok: false, error: "forbidden", message: `You do not have access to ${section} reports.` },
                "error-403.html"
              );
            }
          } else {
            return sendHttpError(req, res, 404, { ok: false, error: "not_found" }, "error-404.html");
          }
        }
        return sendFile(res, "reports.html");
      }
      if (url.pathname === "/error/pdf") {
        return sendFile(res, "error-pdf.html");
      }
      if (url.pathname === "/admin") {
        const auth = await getAuth(req, res);
        if (!auth) return redirect(res, "/login");
        const profile = await getUserProfile(auth.user.id);
        if (profile.role !== "super_admin") {
          return sendHttpError(
            req,
            res,
            403,
            { ok: false, error: "forbidden", message: "You do not have super admin privileges to access this page." },
            "error-403.html"
          );
        }
        return sendFile(res, "admin.html");
      }
    }

    return sendHttpError(req, res, 404, { ok: false, error: "not_found" }, "error-404.html");
  } catch (error) {
    console.error("[dashboard] request failed", error);
    return sendHttpError(req, res, 500, { ok: false, error: "internal_error" }, "error-500.html");
  }
});

server.listen(PORT, () => {
  console.log(`[dashboard] listening on :${PORT}`);
});
