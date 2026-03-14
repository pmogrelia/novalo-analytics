/* collector.js - CSE 135 analytics SDK
 * Collects: page views, navigation, clicks, errors, performance, web vitals, sessions
 * Privacy-safe: no input values, no sensitive key data
 */
(function () {
  "use strict";

  var DEFAULTS = {
    endpoint: "https://collector.pmogrelia.dev/log",
    app: "novalo",
    flushIntervalMs: 3000,
    maxBatchSize: 20,
    sampleRate: 1,
    debug: false,
    trackAttr: "data-track",
    productIdAttr: "data-product-id",
    eventPropsAttr: "data-event-props",
    sessionStorageKey: "collector_session_id",
    cookieName: "sid",
    cookieMaxAgeSeconds: 86400,
    scrollThrottleMs: 500,
    idleThresholdMs: 30000,
    scrollDepthMarks: [25, 50, 75, 90],
  };

  var SECRET_KEYS = ["password", "passwd", "token", "secret", "apiKey", "authorization", "auth"];
  var state = {
    cfg: DEFAULTS,
    sid: null,
    queue: [],
    staticContext: null,
    lastFlushAt: 0,
    idleStartAt: null,
    lastActivityAt: Date.now(),
    lastScrollAt: 0,
    maxScrollDepth: 0,
    scrollMarksHit: {},
    rage: { count: 0, ts: 0, x: 0, y: 0 },
    errorCounts: {},
    pageEntryAt: Date.now(),
    webVitals: {
      fcpSent: false,
      lcpEntry: null,
      clsValue: 0,
      inpValue: 0,
      lcpFinalized: false,
      clsFinalized: false,
      inpFinalized: false,
    },
  };

  function now() { return Date.now(); }

  function uuid() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function debugLog() {
    if (!state.cfg.debug) return;
    try { var a = Array.prototype.slice.call(arguments); a.unshift("[collector]"); console.log.apply(console, a); } catch (_) {}
  }

  function parseJsonSafe(value) {
    if (!value || typeof value !== "string") return null;
    try { return JSON.parse(value); } catch (_) { return null; }
  }

  function samplePasses() { return Math.random() <= state.cfg.sampleRate; }

  function setSidCookie(sessionId) {
    try {
      var maxAge = Number(state.cfg.cookieMaxAgeSeconds || 86400);
      var secure = location.protocol === "https:" ? "; Secure" : "";
      document.cookie = state.cfg.cookieName + "=" + encodeURIComponent(sessionId) + "; Path=/; Max-Age=" + maxAge + "; SameSite=Lax" + secure;
    } catch (_) {}
  }

  function getOrCreateSessionId() {
    var sid = null;
    try {
      sid = window.sessionStorage.getItem(state.cfg.sessionStorageKey);
      if (!sid) { sid = uuid(); window.sessionStorage.setItem(state.cfg.sessionStorageKey, sid); }
    } catch (_) { sid = uuid(); }
    setSidCookie(sid);
    return sid;
  }

  function getPageContext() {
    return {
      url: window.location.href,
      path: window.location.pathname + window.location.search + window.location.hash,
      referrer: document.referrer || null,
      title: document.title || null,
    };
  }

  function getStaticContext() {
    var nav = navigator || {};
    var conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    return {
      ua: nav.userAgent || null,
      lang: nav.language || null,
      cookieEnabled: !!nav.cookieEnabled,
      doNotTrack: nav.doNotTrack || null,
      tzOffsetMin: new Date().getTimezoneOffset(),
      screen: { w: window.screen.width, h: window.screen.height },
      viewport: { w: window.innerWidth, h: window.innerHeight },
      devicePixelRatio: window.devicePixelRatio || 1,
      network: conn ? { effectiveType: conn.effectiveType || null, downlink: conn.downlink || null, rtt: conn.rtt || null, saveData: !!conn.saveData } : null,
    };
  }

  function sanitizeObject(obj) {
    if (!obj || typeof obj !== "object") return {};
    var out = {};
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var lower = key.toLowerCase();
      var blocked = false;
      for (var j = 0; j < SECRET_KEYS.length; j++) {
        if (lower.indexOf(SECRET_KEYS[j].toLowerCase()) !== -1) { blocked = true; break; }
      }
      out[key] = blocked ? "[redacted]" : obj[key];
    }
    return out;
  }

  function findTrackedElement(start) {
    var current = start;
    while (current && current !== document.documentElement) {
      if (current.hasAttribute && current.hasAttribute(state.cfg.trackAttr)) return current;
      current = current.parentNode;
    }
    return null;
  }

  function track(type, data) {
    try {
      if (!samplePasses()) return;
      state.queue.push({
        event_id: uuid(),
        session_id: state.sid,
        ts: now(),
        app: state.cfg.app,
        type: type,
        page: getPageContext(),
        context: state.staticContext,
        data: sanitizeObject(data || {}),
      });
      if (state.queue.length >= state.cfg.maxBatchSize) flush("batch_full");
    } catch (_) {}
  }

  // ─── Web Vitals ───

  function ratingForMetric(m, v) {
    if (m === "LCP") return v <= 2500 ? "good" : v <= 4000 ? "needs_improvement" : "poor";
    if (m === "CLS") return v <= 0.1 ? "good" : v <= 0.25 ? "needs_improvement" : "poor";
    if (m === "INP") return v <= 200 ? "good" : v <= 500 ? "needs_improvement" : "poor";
    if (m === "FCP") return v <= 1800 ? "good" : v <= 3000 ? "needs_improvement" : "poor";
    if (m === "TTFB") return v <= 800 ? "good" : v <= 1800 ? "needs_improvement" : "poor";
    return "unknown";
  }

  function reportWebVital(metric, value, extra) {
    if (typeof value !== "number" || !isFinite(value) || value < 0) return;
    track("web_vital", {
      metric: metric,
      value: Math.round(metric === "CLS" ? value * 1000 : value) / (metric === "CLS" ? 1000 : 1),
      rating: ratingForMetric(metric, value),
      name: metric,
      details: sanitizeObject(extra || {}),
    });
  }

  function finalizePendingVitals() {
    var v = state.webVitals;
    if (v.lcpEntry && !v.lcpFinalized) {
      reportWebVital("LCP", v.lcpEntry.startTime, { size: v.lcpEntry.size || null });
      v.lcpFinalized = true;
    }
    if (v.clsValue > 0 && !v.clsFinalized) { reportWebVital("CLS", v.clsValue, {}); v.clsFinalized = true; }
    if (v.inpValue > 0 && !v.inpFinalized) { reportWebVital("INP", v.inpValue, {}); v.inpFinalized = true; }
  }

  function startWebVitals() {
    if (!window.PerformanceObserver) return;
    try {
      new PerformanceObserver(function (list) {
        list.getEntries().forEach(function (e) {
          if (e.name === "first-contentful-paint" && !state.webVitals.fcpSent) {
            reportWebVital("FCP", e.startTime, {});
            state.webVitals.fcpSent = true;
          }
        });
      }).observe({ type: "paint", buffered: true });
    } catch (_) {}

    try {
      new PerformanceObserver(function (list) {
        var entries = list.getEntries();
        if (entries.length) state.webVitals.lcpEntry = entries[entries.length - 1];
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch (_) {}

    try {
      new PerformanceObserver(function (list) {
        list.getEntries().forEach(function (e) {
          if (!e.hadRecentInput) state.webVitals.clsValue += e.value || 0;
        });
      }).observe({ type: "layout-shift", buffered: true });
    } catch (_) {}

    try {
      new PerformanceObserver(function (list) {
        list.getEntries().forEach(function (e) {
          state.webVitals.inpValue = Math.max(state.webVitals.inpValue, e.duration || 0);
        });
      }).observe({ type: "event", buffered: true, durationThreshold: 40 });
    } catch (_) {}

    window.addEventListener("pagehide", function () { finalizePendingVitals(); }, { once: true });
  }

  // ─── Delivery ───

  function send(body) {
    var payload = JSON.stringify(body);
    var headers = { "Content-Type": "application/json" };
    if (state.cfg.ingestToken) headers["X-Analytics-Token"] = state.cfg.ingestToken;

    try {
      if (navigator.sendBeacon && !state.cfg.ingestToken) {
        var blob = new Blob([payload], { type: "application/json" });
        if (navigator.sendBeacon(state.cfg.endpoint, blob)) return true;
      }
    } catch (_) {}

    try {
      fetch(state.cfg.endpoint, { method: "POST", mode: "cors", keepalive: true, headers: headers, body: payload }).catch(function () {});
      return true;
    } catch (_) { return false; }
  }

  function flush(reason) {
    try {
      if (!state.queue.length) return;
      var batch = state.queue.splice(0, state.queue.length);
      send({ sent_at: now(), reason: reason, batch: batch });
      state.lastFlushAt = now();
      debugLog("flush", reason, batch.length);
    } catch (_) {}
  }

  // ─── Event handlers ───

  function markActivity() {
    var t = now();
    if (state.idleStartAt !== null) {
      var durationMs = t - state.idleStartAt;
      if (durationMs > 1000) track("idle_end", { durationMs: durationMs });
      state.idleStartAt = null;
    }
    state.lastActivityAt = t;
  }

  function onClick(event) {
    markActivity();
    var target = event.target;
    var tag = target && target.tagName ? target.tagName.toLowerCase() : "";
    var text = "";
    if (tag === "button" || tag === "a") text = (target.textContent || "").trim().slice(0, 50);

    track("click", {
      x: event.clientX,
      y: event.clientY,
      button: event.button,
      tag: tag,
      text: text,
      id: target && target.id ? target.id : null,
      classList: target && target.className ? String(target.className).slice(0, 100) : null,
    });

    var tracked = findTrackedElement(target);
    if (tracked) {
      var name = tracked.getAttribute(state.cfg.trackAttr);
      var productId = tracked.getAttribute(state.cfg.productIdAttr);
      var extra = parseJsonSafe(tracked.getAttribute(state.cfg.eventPropsAttr)) || {};
      track("custom", { name: name, productId: productId || null, props: sanitizeObject(extra) });
      track("feature_used", { feature: name, productId: productId || null, source: "tracked_element" });
    }

    var rage = state.rage;
    var dist = Math.hypot(event.clientX - rage.x, event.clientY - rage.y);
    if (now() - rage.ts < 800 && dist < 20) rage.count += 1;
    else rage.count = 1;
    rage.ts = now();
    rage.x = event.clientX;
    rage.y = event.clientY;
    if (rage.count >= 3) {
      track("rage_click", { x: rage.x, y: rage.y, count: rage.count });
      rage.count = 0;
    }
  }

  function onScroll() {
    markActivity();
    var t = now();
    if (t - state.lastScrollAt < state.cfg.scrollThrottleMs) return;
    state.lastScrollAt = t;

    var doc = document.documentElement;
    var sy = window.scrollY || window.pageYOffset || 0;
    var scrollHeight = Math.max(doc.scrollHeight, doc.offsetHeight);
    var viewHeight = window.innerHeight || doc.clientHeight;
    var maxScroll = Math.max(1, scrollHeight - viewHeight);
    var depthPct = Math.max(0, Math.min(100, Math.round((sy / maxScroll) * 100)));

    if (depthPct > state.maxScrollDepth) state.maxScrollDepth = depthPct;

    var marks = state.cfg.scrollDepthMarks || [];
    for (var i = 0; i < marks.length; i++) {
      var mark = marks[i];
      if (depthPct >= mark && !state.scrollMarksHit[mark]) {
        state.scrollMarksHit[mark] = true;
        track("scroll_depth", { depthPct: mark, maxDepthPct: state.maxScrollDepth });
      }
    }
  }

  function hashError(msg, src, line, col) { return [msg, src, line, col].join("|"); }

  function onError(event) {
    try {
      var msg = event.message || "resource_error";
      var source = event.filename || (event.target && event.target.src) || null;
      var line = event.lineno || null;
      var col = event.colno || null;
      var hash = hashError(msg, source, line, col);
      state.errorCounts[hash] = (state.errorCounts[hash] || 0) + 1;
      if (state.errorCounts[hash] > 5) return;
      var stack = event.error && event.error.stack ? String(event.error.stack).slice(0, 2000) : null;
      track("js_error", { message: msg, source: source, line: line, col: col, stack: stack });
    } catch (_) {}
  }

  function onUnhandledRejection(event) {
    try {
      var reason = event.reason;
      var message = "unhandledrejection";
      var stack = null;
      if (reason && typeof reason === "object") {
        if (reason.message) message = String(reason.message);
        if (reason.stack) stack = String(reason.stack).slice(0, 2000);
      } else if (typeof reason === "string") { message = reason; }
      track("promise_rejection", { message: message, stack: stack });
    } catch (_) {}
  }

  function perfSummary() {
    try {
      var nav = performance.getEntriesByType("navigation");
      if (nav && nav.length > 0) {
        var n = nav[0];
        var ttfb = Math.round(n.responseStart);
        reportWebVital("TTFB", ttfb, {});
        return {
          type: "navigation",
          domContentLoaded: Math.round(n.domContentLoadedEventEnd),
          loadEventEnd: Math.round(n.loadEventEnd),
          duration: Math.round(n.duration),
          ttfb: ttfb,
          redirectCount: n.redirectCount || 0,
          transferSize: n.transferSize || 0,
          encodedBodySize: n.encodedBodySize || 0,
        };
      }
      return null;
    } catch (_) { return null; }
  }

  function featureForPath(path) {
    if (!path) return null;
    if (path.indexOf("/app/reading") === 0) return "reading";
    if (path.indexOf("/app/investing") === 0) return "investing";
    if (path.indexOf("/app/fitness") === 0) return "fitness";
    return null;
  }

  function onVisibilityChange() {
    if (document.visibilityState === "hidden") {
      finalizePendingVitals();
      var timeOnPage = now() - state.pageEntryAt;
      track("page_hide", { timeOnPageMs: timeOnPage, maxScrollDepth: state.maxScrollDepth });
      flush("page_hide");
    } else {
      track("page_show", { at: now() });
    }
  }

  function onPageLoad() {
    var feature = featureForPath(window.location.pathname || "");
    track("session_start", { at: now() });
    track("page_view", { name: "page_view", at: now() });
    if (feature) track("feature_used", { feature: feature, source: "page_load" });
    track("performance", { perf: perfSummary() });

    trackResourceSummary();
    flush("post_load");
  }

  function trackResourceSummary() {
    try {
      var resources = performance.getEntriesByType("resource");
      if (!resources || !resources.length) return;
      var byType = {};
      var totalTransfer = 0;
      for (var i = 0; i < resources.length; i++) {
        var r = resources[i];
        var type = r.initiatorType || "other";
        if (!byType[type]) byType[type] = { count: 0, totalDuration: 0, totalSize: 0 };
        byType[type].count++;
        byType[type].totalDuration += r.duration || 0;
        byType[type].totalSize += r.transferSize || 0;
        totalTransfer += r.transferSize || 0;
      }
      track("resource_summary", {
        totalResources: resources.length,
        totalTransferBytes: totalTransfer,
        byType: byType,
      });
    } catch (_) {}
  }

  function startIdleWatch() {
    window.setInterval(function () {
      var threshold = Number(state.cfg.idleThresholdMs || 30000);
      if (state.idleStartAt === null && now() - state.lastActivityAt >= threshold) {
        state.idleStartAt = now();
        track("idle_start", { idleStart: state.idleStartAt });
      }
    }, 5000);
  }

  function startFlushLoop() {
    window.setInterval(function () {
      if (!state.queue.length) return;
      if (now() - state.lastFlushAt >= state.cfg.flushIntervalMs) flush("interval");
    }, 500);
  }

  // ─── SPA navigation detection ───

  function watchNavigation() {
    var lastPath = window.location.pathname + window.location.search + window.location.hash;

    function checkNav() {
      var currentPath = window.location.pathname + window.location.search + window.location.hash;
      if (currentPath !== lastPath) {
        var timeOnPage = now() - state.pageEntryAt;
        track("page_exit", { path: lastPath, timeOnPageMs: timeOnPage, maxScrollDepth: state.maxScrollDepth });
        lastPath = currentPath;
        state.pageEntryAt = now();
        state.maxScrollDepth = 0;
        state.scrollMarksHit = {};
        track("page_view", { name: "page_view", at: now() });
        var feature = featureForPath(currentPath);
        if (feature) track("feature_used", { feature: feature, source: "navigation" });
      }
    }

    window.addEventListener("popstate", checkNav);
    var origPushState = history.pushState;
    var origReplaceState = history.replaceState;
    history.pushState = function () { origPushState.apply(this, arguments); checkNav(); };
    history.replaceState = function () { origReplaceState.apply(this, arguments); checkNav(); };
  }

  // ─── Init ───

  function init(cfg) {
    try {
      state.cfg = Object.assign({}, DEFAULTS, cfg || {});
      state.staticContext = getStaticContext();
      state.sid = getOrCreateSessionId();
      state.pageEntryAt = now();

      window.addEventListener("click", onClick, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("error", onError, true);
      window.addEventListener("unhandledrejection", onUnhandledRejection);
      document.addEventListener("visibilitychange", onVisibilityChange);

      if (document.readyState === "complete") onPageLoad();
      else window.addEventListener("load", onPageLoad, { once: true });

      startWebVitals();
      startIdleWatch();
      startFlushLoop();
      watchNavigation();
      debugLog("initialized", state.cfg);
    } catch (_) {}
  }

  window.__collector = {
    init: init,
    emit: function (type, data) { track(type, sanitizeObject(data || {})); },
    track: function (name, data) { track("custom", { name: name, props: sanitizeObject(data || {}) }); },
    flush: flush,
    getSessionId: function () { return state.sid; },
  };

  init(window.__COLLECTOR_CONFIG || {});
})();
