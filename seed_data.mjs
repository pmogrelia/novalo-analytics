import { createClient } from "@supabase/supabase-js";
import { loadServiceEnv } from "./services/shared/load-env.mjs";
import crypto from "node:crypto";
loadServiceEnv();
const s = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });

const pages = ["/", "/login", "/signup", "/app/reading", "/app/investing", "/app/fitness", "/privacy", "/terms", "/app/home"];
const types = ["page_view","click","scroll_depth","performance","web_vital","js_error","session_start","page_hide","feature_used","idle_start","idle_end","custom","rage_click","page_exit","resource_summary","promise_rejection"];
const vitals = ["FCP","LCP","CLS","INP","TTFB"];
const features = ["reading","investing","fitness"];
const uas = ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36","Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/121.0.0.0","Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148","Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile"];

function r(min,max){return Math.floor(Math.random()*(max-min+1))+min;}
function pick(a){return a[r(0,a.length-1)];}
function uuid(){return crypto.randomUUID();}

const now = Date.now();
const rows = [];
const sessionMap = new Map();

for (let day = 29; day >= 0; day--) {
  const sessionsPerDay = r(3,8);
  for (let si = 0; si < sessionsPerDay; si++) {
    const sid = uuid();
    const ua = pick(uas);
    const ip = "128.54." + r(1,254) + "." + r(1,254);
    const dayStart = now - day * 86400000 + r(0, 72000000);
    const eventsInSession = r(4,15);
    const entryPage = pick(pages);
    let lastPage = entryPage;
    let ts = dayStart;

    for (let ei = 0; ei < eventsInSession; ei++) {
      ts += r(500, 8000);
      const etype = ei === 0 ? "session_start" : ei === 1 ? "page_view" : ei === eventsInSession-1 ? "page_hide" : pick(types);
      const page = ei < 2 ? entryPage : (Math.random() < 0.4 ? pick(pages) : lastPage);
      lastPage = page;
      let data = {};
      let ename = etype;

      if (etype === "page_view") { data = { name: "page_view", at: ts }; ename = "page_view"; }
      else if (etype === "click") { data = { x: r(50,1200), y: r(50,800), button: 0, tag: pick(["button","a","div","span"]), text: pick(["Sign in","Get started","Start free","Learn more",""]) }; }
      else if (etype === "scroll_depth") { data = { depthPct: pick([25,50,75,90,100]), maxDepthPct: r(50,100) }; }
      else if (etype === "performance") { data = { perf: { type: "navigation", domContentLoaded: r(200,1500), loadEventEnd: r(400,3000), duration: r(500,4000), ttfb: r(50,800), transferSize: r(50000,500000), encodedBodySize: r(40000,400000) } }; }
      else if (etype === "web_vital") { const m = pick(vitals); const v = m==="CLS" ? Math.random()*0.3 : m==="INP" ? r(30,400) : r(100,4000); data = { metric: m, value: Math.round(v*100)/100, rating: v < (m==="CLS"?0.1:m==="INP"?200:2500) ? "good" : "needs_improvement", name: m }; ename = m; }
      else if (etype === "js_error") { data = { message: pick(["TypeError: Cannot read properties of undefined","ReferenceError: x is not defined","SyntaxError: Unexpected token","NetworkError: Failed to fetch"]), source: "https://test.pmogrelia.dev/_next/static/chunks/main.js", line: r(1,500), col: r(1,80) }; }
      else if (etype === "feature_used") { data = { feature: pick(features), source: pick(["page_load","navigation","tracked_element"]) }; ename = "feature_used"; }
      else if (etype === "idle_start") { data = { idleStart: ts }; }
      else if (etype === "idle_end") { data = { durationMs: r(2000,60000) }; }
      else if (etype === "rage_click") { data = { x: r(100,800), y: r(100,600), count: r(3,6) }; }
      else if (etype === "page_exit") { data = { path: lastPage, timeOnPageMs: r(1000,30000), maxScrollDepth: r(20,100) }; }
      else if (etype === "resource_summary") { data = { totalResources: r(10,60), totalTransferBytes: r(100000,2000000) }; }
      else if (etype === "custom") { ename = pick(["landing_sign_in_click","landing_get_started_click","landing_start_free_click"]); data = { name: ename, props: { surface: pick(["hero","landing_header","footer_cta"]) } }; }

      rows.push({
        event_id: uuid(),
        occurred_at: new Date(ts).toISOString(),
        received_at: new Date(ts + r(10,200)).toISOString(),
        session_id: sid,
        user_id: null,
        app_surface: "novalo",
        event_type: etype,
        event_name: ename.slice(0,100),
        page_url: "https://test.pmogrelia.dev" + page,
        page_path: page,
        referrer: ei === 0 ? pick(["https://google.com","https://github.com",null,null]) : null,
        context: { ua, lang: "en-US", screen: { w: pick([1920,1440,1280,375,414]), h: pick([1080,900,720,812,896]) } },
        data,
        ip,
        ua
      });

      if (!sessionMap.has(sid)) sessionMap.set(sid, { session_id: sid, first_seen_at: new Date(ts).toISOString(), last_seen_at: new Date(ts).toISOString(), entry_path: page, exit_path: page, total_events: 0, idle_ms: 0, context_summary: { ua } });
      const sess = sessionMap.get(sid);
      if (new Date(ts) < new Date(sess.first_seen_at)) { sess.first_seen_at = new Date(ts).toISOString(); sess.entry_path = page; }
      if (new Date(ts) >= new Date(sess.last_seen_at)) { sess.last_seen_at = new Date(ts).toISOString(); sess.exit_path = page; }
      sess.total_events++;
      if (etype === "idle_end" && data.durationMs) sess.idle_ms += data.durationMs;
    }
  }
}

console.log("Inserting", rows.length, "events,", sessionMap.size, "sessions...");

for (let i = 0; i < rows.length; i += 50) {
  const batch = rows.slice(i, i+50);
  const { error } = await s.from("analytics_events").insert(batch);
  if (error) { console.log("Insert error at batch", i, error.message); break; }
}

const sessRows = [...sessionMap.values()];
const { error: se } = await s.from("analytics_sessions").upsert(sessRows, { onConflict: "session_id" });
if (se) console.log("Session upsert error:", se.message);

const { count: ec } = await s.from("analytics_events").select("*", { count: "exact", head: true });
const { count: ssc } = await s.from("analytics_sessions").select("*", { count: "exact", head: true });
console.log("Done. Total events:", ec, "Total sessions:", ssc);
