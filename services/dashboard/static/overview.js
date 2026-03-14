(function () {
  var viewerEmail = document.getElementById("viewer-email");
  var viewerRole = document.getElementById("viewer-role");
  var refreshButton = document.getElementById("refresh-button");
  var logoutButton = document.getElementById("logout-button");
  var statusMessage = document.getElementById("status-message");
  var eventsTableBody = document.getElementById("events-table-body");
  var sessionsTableBody = document.getElementById("sessions-table-body");
  var totalEvents = document.getElementById("total-events");
  var totalSessions = document.getElementById("total-sessions");
  var activeSessionsToday = document.getElementById("active-sessions-today");
  var actionsCompletedToday = document.getElementById("actions-completed-today");

  var dauChart = null;
  var funnelChart = null;

  function setStatus(text, type) {
    statusMessage.textContent = text;
    statusMessage.classList.remove("status-loading", "status-success", "status-error", "status-info");
    statusMessage.classList.add(type || "status-info");
  }
  function formatDateTime(v) { if (!v) return "\u2014"; var d = new Date(v); return isNaN(d.getTime()) ? "\u2014" : d.toLocaleString(); }
  function formatMs(v) { return typeof v === "number" ? v.toLocaleString() + " ms" : "0 ms"; }
  function shortId(v) { return v && typeof v === "string" ? v.slice(0, 8) : "\u2014"; }

  function el(tag, text) { var c = document.createElement(tag); c.textContent = text; return c; }

  function normalizeAllowedSections(value) {
    if (!Array.isArray(value)) return [];
    return value
      .filter(function (v) { return typeof v === "string"; })
      .map(function (v) { return v.trim().toLowerCase(); })
      .filter(Boolean);
  }

  function canAccessSection(role, allowedSections, section) {
    if (!section) return true;
    if (role === "super_admin") return true;
    if (role !== "analyst") return false;
    if (!allowedSections || allowedSections.length === 0) return true;
    return allowedSections.indexOf(section) !== -1;
  }

  function applyRoleNav(role, allowedSections) {
    var hierarchy = { super_admin: 3, analyst: 2, viewer: 1 };
    var level = hierarchy[role] || 1;
    document.querySelectorAll("[data-min-role]").forEach(function (link) {
      var min = hierarchy[link.getAttribute("data-min-role")] || 1;
      link.style.display = level < min ? "none" : "";
    });
    document.querySelectorAll("[data-section]").forEach(function (link) {
      var section = (link.getAttribute("data-section") || "").toLowerCase();
      if (!section) return;
      if (!canAccessSection(role, allowedSections, section)) link.style.display = "none";
    });
    document.body.classList.add("role-ready");
  }

  function renderEvents(events) {
    var rows = events.map(function (e) {
      var tr = document.createElement("tr");
      tr.appendChild(el("td", formatDateTime(e.occurred_at)));
      var typeCell = document.createElement("td");
      var badge = document.createElement("span");
      badge.className = "type-badge";
      badge.textContent = String(e.event_type || "\u2014");
      typeCell.appendChild(badge);
      tr.appendChild(typeCell);
      tr.appendChild(el("td", String(e.event_name || "\u2014")));
      var pathCell = el("td", String(e.page_path || "\u2014"));
      pathCell.className = "mono";
      tr.appendChild(pathCell);
      var sessionCell = el("td", shortId(e.session_id));
      sessionCell.className = "mono";
      tr.appendChild(sessionCell);
      return tr;
    });
    eventsTableBody.replaceChildren.apply(eventsTableBody, rows);
  }

  function renderSessions(sessions) {
    var rows = sessions.map(function (s) {
      var tr = document.createElement("tr");
      var sessionCell = el("td", shortId(s.session_id));
      sessionCell.className = "mono";
      tr.appendChild(sessionCell);
      var entryCell = el("td", String(s.entry_path || "\u2014"));
      entryCell.className = "mono";
      tr.appendChild(entryCell);
      var exitCell = el("td", String(s.exit_path || "\u2014"));
      exitCell.className = "mono";
      tr.appendChild(exitCell);
      tr.appendChild(el("td", String(s.total_events || 0)));
      var idleCell = el("td", formatMs(s.idle_ms || 0));
      if ((s.idle_ms || 0) > 8000) idleCell.className = "metric-warn";
      tr.appendChild(idleCell);
      return tr;
    });
    sessionsTableBody.replaceChildren.apply(sessionsTableBody, rows);
  }

  function destroyChart(c) { if (c && typeof c.destroy === "function") c.destroy(); }

  function renderCharts(dauRows, funnelRows) {
    destroyChart(dauChart);
    destroyChart(funnelChart);

    var dauLabels = dauRows.map(function (r) {
      var d = new Date(r.day);
      if (isNaN(d.getTime())) return "";
      return (d.getMonth() + 1) + "/" + d.getDate();
    });

    dauChart = new Chart(document.getElementById("dau-chart"), {
      type: "line",
      data: {
        labels: dauLabels,
        datasets: [{ label: "Active sessions", data: dauRows.map(function (r) { return Number(r.active_sessions || 0); }), borderColor: "#7dd3fc", backgroundColor: "rgba(125,211,252,0.18)", fill: true, tension: 0.3 }],
      },
      options: { responsive: true, maintainAspectRatio: true, aspectRatio: 2.35, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: "#97a3c0", autoSkip: true, maxTicksLimit: 8, maxRotation: 0, minRotation: 0 }, grid: { color: "rgba(148,163,184,0.08)" } }, y: { ticks: { color: "#97a3c0", precision: 0 }, grid: { color: "rgba(148,163,184,0.08)" } } } },
    });

    var latest = funnelRows.length ? funnelRows[funnelRows.length - 1] : {};
    funnelChart = new Chart(document.getElementById("funnel-chart"), {
      type: "bar",
      data: {
        labels: ["Page Views", "Feature Used", "Action Completed"],
        datasets: [{ data: [Number(latest.page_view || 0), Number(latest.feature_used || 0), Number(latest.action_completed || 0)], backgroundColor: ["#60a5fa", "#34d399", "#f59e0b"], borderRadius: 8 }],
      },
      options: { responsive: true, maintainAspectRatio: true, aspectRatio: 2.1, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: "#97a3c0", font: { size: 11 }, callback: function (value) { var label = this.getLabelForValue(value); return typeof label === "string" && label.length > 12 ? label.split(" ") : label; } }, grid: { display: false } }, y: { ticks: { color: "#97a3c0", precision: 0 }, grid: { color: "rgba(148,163,184,0.08)" } } } },
    });
  }

  async function loadData() {
    setStatus("Loading analytics...", "status-loading");
    try {
      var responses = await Promise.all([fetch("/api/auth/session"), fetch("/api/analytics/overview")]);
      if (responses[0].status === 401 || responses[1].status === 401) { window.location.assign("/login"); return; }
      var session = await responses[0].json();
      var overview = await responses[1].json();
      if (!responses[0].ok || !responses[1].ok) throw new Error(overview.error || session.error || "load_failed");

      viewerEmail.textContent = session.user.email || "Authenticated";
      if (viewerRole) {
        viewerRole.textContent = (session.user.role || "viewer").replace("_", " ");
        viewerRole.className = "role-badge role-" + (session.user.role || "viewer");
      }
      applyRoleNav(session.user.role || "viewer", normalizeAllowedSections(session.user.allowed_sections || []));

      totalEvents.textContent = String(overview.summary.totalEvents || 0);
      totalSessions.textContent = String(overview.summary.totalSessions || 0);
      activeSessionsToday.textContent = String(overview.summary.activeSessionsToday || 0);
      actionsCompletedToday.textContent = String(overview.summary.actionsCompletedToday || 0);
      renderEvents(overview.events || []);
      renderSessions(overview.sessions || []);
      renderCharts(overview.dau || [], overview.funnel || []);
      setStatus("Last refreshed at " + new Date().toLocaleTimeString(), "status-success");
    } catch (err) {
      setStatus("Failed: " + (err instanceof Error ? err.message : "unknown"), "status-error");
    }
  }

  refreshButton.addEventListener("click", loadData);
  logoutButton.addEventListener("click", async function () {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  });

  loadData();
})();
