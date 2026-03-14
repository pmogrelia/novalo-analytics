(function () {
  var currentChart = null;
  var currentCategory = null;
  var currentRole = "viewer";
  var currentAllowedSections = [];
  var currentUserId = null;
  var currentReportData = null;
  var currentSavedReport = null;
  var exportInFlight = false;
  var exportDefaultButtonText = "";
  var jsPdfLoaderPromise = null;
  var html2CanvasLoaderPromise = null;
  var REPORT_LABELS = { traffic: "Traffic Report", behavior: "Behavior Report", performance: "Performance Report" };

  function setStatus(t, type) {
    var status = document.getElementById("status-message");
    status.textContent = t;
    status.classList.remove("status-loading", "status-success", "status-error", "status-info");
    status.classList.add(type || "status-info");
  }
  function el(tag, text) { var c = document.createElement(tag); c.textContent = text; return c; }
  function shortDate(v) { if (!v) return "\u2014"; var d = new Date(v); return isNaN(d.getTime()) ? "\u2014" : d.toLocaleDateString(); }

  var roleHierarchy = { super_admin: 3, analyst: 2, viewer: 1 };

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
    var level = roleHierarchy[role] || 1;
    document.querySelectorAll("[data-min-role]").forEach(function (el) {
      var min = roleHierarchy[el.getAttribute("data-min-role")] || 1;
      el.style.display = level < min ? "none" : "";
    });
    document.querySelectorAll("[data-section]").forEach(function (el) {
      var section = (el.getAttribute("data-section") || "").toLowerCase();
      if (!section) return;
      if (!canAccessSection(role, allowedSections, section)) {
        el.style.display = "none";
      }
    });
    document.body.classList.add("role-ready");
  }

  function detectCategory() {
    var path = window.location.pathname;
    if (path.indexOf("/reports/traffic") === 0) return "traffic";
    if (path.indexOf("/reports/behavior") === 0) return "behavior";
    if (path.indexOf("/reports/performance") === 0) return "performance";
    return null;
  }

  function highlightNav() {
    var cat = currentCategory;
    document.querySelectorAll(".nav-link").forEach(function (link) {
      link.classList.remove("active");
      if (cat && link.getAttribute("data-cat") === cat) link.classList.add("active");
      if (!cat && link.getAttribute("data-cat") === "saved") link.classList.add("active");
    });
  }

  function renderBreadcrumb(items) {
    var root = document.getElementById("report-breadcrumb");
    if (!root) return;
    root.innerHTML = "";
    (items || []).forEach(function (item, i) {
      if (i > 0) {
        var sep = document.createElement("span");
        sep.className = "crumb-sep";
        sep.textContent = ">";
        root.appendChild(sep);
      }
      var part = document.createElement("span");
      if (i === items.length - 1) part.className = "crumb-current";
      part.textContent = item;
      root.appendChild(part);
    });
  }

  function renderCommentaryText(text) {
    var display = document.getElementById("commentary-display");
    if (!display) return;
    display.replaceChildren();
    if (!text) return;
    var block = document.createElement("blockquote");
    block.style.borderLeft = "3px solid var(--accent)";
    block.style.padding = "12px";
    block.style.color = "var(--muted)";
    block.style.whiteSpace = "pre-wrap";
    block.textContent = String(text);
    display.appendChild(block);
  }

  function setExportBanner(state, message) {
    var banner = document.getElementById("export-banner");
    var icon = document.getElementById("export-banner-icon");
    var text = document.getElementById("export-banner-text");
    var close = document.getElementById("export-banner-close");
    if (!banner || !icon || !text || !close) return;

    banner.className = "export-banner";
    if (!state || state === "idle") {
      banner.classList.remove("show");
      text.textContent = "";
      icon.innerHTML = "";
      close.style.display = "none";
      return;
    }

    banner.classList.add("show", "export-" + state);
    text.textContent = message || "";
    close.style.display = (state === "success" || state === "error") ? "" : "none";

    if (state === "preparing" || state === "server_pending") icon.innerHTML = "<span class=\"spinner\"></span>";
    else if (state === "client_fallback") icon.textContent = "!";
    else if (state === "success") icon.textContent = "\u2713";
    else if (state === "error") icon.textContent = "!";
    else icon.textContent = "i";
  }

  function getDateParams() {
    var sel = document.getElementById("range-select");
    var range = sel.value;
    if (range === "custom") {
      var from = document.getElementById("from-date").value;
      var to = document.getElementById("to-date").value;
      if (from && to) return "from=" + encodeURIComponent(from + "T00:00:00Z") + "&to=" + encodeURIComponent(to + "T23:59:59Z");
    }
    return "range=" + range;
  }

  function destroyChart() { if (currentChart && typeof currentChart.destroy === "function") currentChart.destroy(); currentChart = null; }

  function renderMetrics(metrics) {
    var container = document.getElementById("report-metrics");
    container.innerHTML = "";
    var keys = Object.keys(metrics || {});
    keys.forEach(function (key) {
      var card = document.createElement("article");
      card.className = "summary-card";
      var label = document.createElement("span");
      label.className = "summary-label";
      label.textContent = key.replace(/([A-Z])/g, " $1").replace(/^./, function (s) { return s.toUpperCase(); });
      var strong = document.createElement("strong");
      strong.textContent = String(metrics[key]);
      card.appendChild(label);
      card.appendChild(strong);
      container.appendChild(card);
    });
  }

  function renderChart(chartData) {
    destroyChart();
    var canvas = document.getElementById("report-chart");
    document.getElementById("chart-title").textContent = chartData.label || "Chart";
    document.getElementById("chart-subtitle").textContent = "";

    var data = chartData.data || [];
    if (chartData.type === "line") {
      currentChart = new Chart(canvas, {
        type: "line",
        data: {
          labels: data.map(function (r) { return r.day || r.label || ""; }),
          datasets: [{ label: chartData.label, data: data.map(function (r) { return r.visits || r.avgLoadMs || r.count || 0; }), borderColor: "#7dd3fc", backgroundColor: "rgba(125,211,252,0.18)", fill: true, tension: 0.3 }],
        },
        options: { responsive: true, maintainAspectRatio: true, aspectRatio: 2.2, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: "#97a3c0", autoSkip: true, maxTicksLimit: 10, maxRotation: 0, minRotation: 0 }, grid: { color: "rgba(148,163,184,0.08)" } }, y: { ticks: { color: "#97a3c0", precision: 0 }, grid: { color: "rgba(148,163,184,0.08)" } } } },
      });
    } else {
      currentChart = new Chart(canvas, {
        type: "bar",
        data: {
          labels: data.map(function (r) { return r.path || r.name || ""; }),
          datasets: [{ data: data.map(function (r) { return r.clicks || r.count || r.views || 0; }), backgroundColor: ["#60a5fa", "#34d399", "#f59e0b", "#a78bfa", "#fb7185", "#22d3ee", "#84cc16", "#e879f9", "#fbbf24", "#6366f1", "#f97316", "#14b8a6", "#ec4899", "#8b5cf6", "#06b6d4"], borderRadius: 8 }],
        },
        options: { responsive: true, maintainAspectRatio: true, aspectRatio: 2.0, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: "#97a3c0", autoSkip: true, maxTicksLimit: 8, maxRotation: 30, minRotation: 0, callback: function (value) { var label = this.getLabelForValue(value); if (typeof label !== "string") return label; return label.length > 14 ? label.slice(0, 13) + "\u2026" : label; } }, grid: { display: false } }, y: { ticks: { color: "#97a3c0", precision: 0 }, grid: { color: "rgba(148,163,184,0.08)" } } } },
      });
    }
  }

  function renderTable(tableData) {
    var thead = document.getElementById("report-thead");
    var tbody = document.getElementById("report-tbody");
    thead.innerHTML = "";
    tbody.innerHTML = "";

    document.getElementById("table-title").textContent = tableData.label || "Data";
    var headerRow = document.createElement("tr");
    (tableData.columns || []).forEach(function (col) { headerRow.appendChild(el("th", col)); });
    thead.appendChild(headerRow);

    (tableData.rows || []).forEach(function (row) {
      var tr = document.createElement("tr");
      var values = Object.values(row);
      values.forEach(function (v, i) {
        var td = el("td", String(v));
        if (i === 0) td.className = "mono";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  function vitalRating(metric, p75) {
    var thresholds = {
      LCP: { good: 2500, needs: 4000 },
      CLS: { good: 0.1, needs: 0.25 },
      FID: { good: 100, needs: 300 },
      TTFB: { good: 800, needs: 1800 },
      INP: { good: 200, needs: 500 },
    };
    var t = thresholds[metric];
    if (!t) return "";
    if (p75 <= t.good) return "";
    if (p75 <= t.needs) return "metric-warn";
    return "metric-danger";
  }

  function renderVitals(vitals) {
    var section = document.getElementById("vitals-section");
    var tbody = document.getElementById("vitals-tbody");
    if (!vitals || !vitals.length) { section.style.display = "none"; return; }
    section.style.display = "";
    tbody.innerHTML = "";
    vitals.forEach(function (v) {
      var tr = document.createElement("tr");
      tr.appendChild(el("td", v.metric));
      tr.appendChild(el("td", String(v.p50)));
      var p75 = el("td", String(v.p75));
      p75.className = vitalRating(v.metric, Number(v.p75));
      tr.appendChild(p75);
      tr.appendChild(el("td", String(v.samples)));
      tr.appendChild(el("td", String((v.ratings || {}).good || 0)));
      tr.appendChild(el("td", String((v.ratings || {}).needs_improvement || 0)));
      tr.appendChild(el("td", String((v.ratings || {}).poor || 0)));
      tbody.appendChild(tr);
    });
  }

  function renderErrors(errors) {
    var section = document.getElementById("errors-section");
    var tbody = document.getElementById("errors-tbody");
    if (!errors || !errors.topErrors || !errors.topErrors.length) { section.style.display = "none"; return; }
    section.style.display = "";
    tbody.innerHTML = "";
    errors.topErrors.forEach(function (e) {
      var tr = document.createElement("tr");
      var msg = el("td", e.message);
      msg.className = "mono";
      tr.appendChild(msg);
      var count = document.createElement("td");
      var badge = document.createElement("span");
      badge.className = "type-badge";
      badge.textContent = String(e.count);
      count.appendChild(badge);
      tr.appendChild(count);
      tbody.appendChild(tr);
    });
  }

  async function loadCategoryReport(category) {
    currentCategory = category;
    currentSavedReport = null;
    setStatus("Loading " + category + " report...", "status-loading");
    document.getElementById("report-view").style.display = "";
    document.getElementById("saved-view").style.display = "none";
    document.getElementById("filter-bar").style.display = "";
    document.getElementById("page-title").textContent = category.charAt(0).toUpperCase() + category.slice(1) + " Report";
    highlightNav();
    renderBreadcrumb(["Reports", REPORT_LABELS[category] || (category.charAt(0).toUpperCase() + category.slice(1))]);

    try {
      var res = await fetch("/api/analytics/reports/" + category + "?" + getDateParams());
      if (res.status === 401) { window.location.assign("/login"); return; }
      if (res.status === 403) { setStatus("You do not have permission to view this report category.", "status-error"); return; }
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "load_failed");

      currentReportData = data;
      if (data.dateRange && data.dateRange.from && data.dateRange.to) {
        document.getElementById("chart-subtitle").textContent =
          new Date(data.dateRange.from).toLocaleDateString() + " - " +
          new Date(data.dateRange.to).toLocaleDateString();
      }
      renderMetrics(data.metrics || {});
      if (data.chart) renderChart(data.chart);
      if (data.table) renderTable(data.table);

      if (category === "performance") {
        renderVitals(data.webVitals);
        renderErrors(data.errors);
      } else {
        document.getElementById("vitals-section").style.display = "none";
        document.getElementById("errors-section").style.display = "none";
      }

      var isAnalyst = (roleHierarchy[currentRole] || 0) >= 2;
      document.getElementById("commentary-editor").style.display = isAnalyst ? "" : "none";
      renderCommentaryText("");

      setStatus("Report loaded at " + new Date().toLocaleTimeString(), "status-success");
    } catch (err) {
      setStatus("Failed: " + (err instanceof Error ? err.message : "unknown"), "status-error");
    }
  }

  async function loadSavedReports() {
    currentCategory = null;
    currentSavedReport = null;
    setStatus("Loading saved reports...", "status-loading");
    document.getElementById("report-view").style.display = "none";
    document.getElementById("saved-view").style.display = "";
    document.getElementById("filter-bar").style.display = "none";
    document.getElementById("page-title").textContent = "Saved Reports";
    highlightNav();
    renderBreadcrumb(["Reports", "Saved"]);

    try {
      var res = await fetch("/api/analytics/reports");
      if (res.status === 401) { window.location.assign("/login"); return; }
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "load_failed");

      var tbody = document.getElementById("saved-tbody");
      tbody.innerHTML = "";
      (data.reports || []).forEach(function (r) {
        var tr = document.createElement("tr");
        tr.appendChild(el("td", r.title));
        tr.appendChild(el("td", r.category));
        var commentCell = el("td", (r.commentary || "").slice(0, 120) + ((r.commentary || "").length > 120 ? "..." : ""));
        tr.appendChild(commentCell);
        tr.appendChild(el("td", shortDate(r.created_at)));
        var actionCell = document.createElement("td");
        var openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "ghost-button";
        openBtn.textContent = "Open";
        openBtn.addEventListener("click", function () { openSavedReport(r.id); });
        actionCell.appendChild(openBtn);
        tr.appendChild(actionCell);
        tbody.appendChild(tr);
      });

      if (!data.reports || data.reports.length === 0) {
        var tr = document.createElement("tr");
        tr.appendChild(el("td", "No saved reports yet."));
        tr.appendChild(el("td", ""));
        tr.appendChild(el("td", ""));
        tr.appendChild(el("td", ""));
        tr.appendChild(el("td", ""));
        tbody.appendChild(tr);
      }

      setStatus("Loaded " + (data.reports || []).length + " saved reports", "status-success");
    } catch (err) {
      setStatus("Failed: " + (err instanceof Error ? err.message : "unknown"), "status-error");
    }
  }

  function renderSavedReportView(savedReport, reportData) {
    currentSavedReport = savedReport;
    currentCategory = reportData.category || savedReport.category || null;
    currentReportData = reportData;

    document.getElementById("saved-view").style.display = "none";
    document.getElementById("report-view").style.display = "";
    document.getElementById("filter-bar").style.display = "none";
    document.getElementById("page-title").textContent = savedReport.title || "Saved Report";
    highlightNav();
    renderBreadcrumb(["Reports", "Saved", savedReport.title || "Report"]);

    renderMetrics(reportData.metrics || {});
    if (reportData.chart) renderChart(reportData.chart);
    if (reportData.table) renderTable(reportData.table);

    if (currentCategory === "performance") {
      renderVitals(reportData.webVitals);
      renderErrors(reportData.errors);
    } else {
      document.getElementById("vitals-section").style.display = "none";
      document.getElementById("errors-section").style.display = "none";
    }

    document.getElementById("commentary-editor").style.display = "none";
    renderCommentaryText(savedReport.commentary || "");
  }

  async function openSavedReport(reportId) {
    setStatus("Loading saved report...", "status-loading");
    try {
      var viewRes = await fetch("/api/analytics/reports/" + reportId + "/view");
      if (viewRes.status === 401) { window.location.assign("/login"); return; }
      var viewPayload = await viewRes.json();
      if (!viewRes.ok) throw new Error(viewPayload.error || "saved_report_view_failed");

      var saved = viewPayload.saved_report || {};
      var data = viewPayload.report_data || {};
      renderSavedReportView(saved, data);
      setStatus("Loaded saved report: " + (saved.title || reportId), "status-success");
    } catch (err) {
      setStatus("Failed to open saved report: " + (err instanceof Error ? err.message : "unknown"), "status-error");
    }
  }

  async function saveReport() {
    var title = document.getElementById("report-title-input").value.trim();
    var commentary = document.getElementById("commentary-text").value.trim();
    if (!title) { alert("Please enter a report title."); return; }
    if (!currentCategory) return;

    try {
      var res = await fetch("/api/analytics/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title, category: currentCategory, commentary: commentary, config: currentReportData ? { dateRange: currentReportData.dateRange } : {} }),
      });
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "save_failed");
      setStatus("Report saved: " + title, "status-success");
      document.getElementById("report-title-input").value = "";
    } catch (err) {
      setStatus("Save failed: " + (err instanceof Error ? err.message : "unknown"), "status-error");
    }
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function openPdfErrorPage(code, reason, serverError, clientError) {
    var params = new URLSearchParams();
    if (code) params.set("code", String(code));
    if (reason) params.set("reason", String(reason));
    if (serverError) params.set("server", String(serverError));
    if (clientError) params.set("client", String(clientError));
    window.location.assign("/error/pdf" + (params.toString() ? "?" + params.toString() : ""));
  }

  function compactReason(v) {
    return String(v || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
  }

  function setExportButtonPending(isPending, text) {
    var btn = document.getElementById("export-pdf");
    if (!btn) return;
    if (!exportDefaultButtonText) exportDefaultButtonText = btn.textContent || "Export PDF";
    btn.disabled = !!isPending;
    btn.classList.toggle("is-loading", !!isPending);
    btn.setAttribute("aria-busy", isPending ? "true" : "false");
    btn.textContent = isPending ? (text || "Preparing PDF...") : exportDefaultButtonText;
  }

  function waitForUserDialogClose(maxWaitMs) {
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        window.removeEventListener("focus", onFocus, true);
        document.removeEventListener("visibilitychange", onVis, true);
        clearTimeout(timer);
        resolve();
      }
      function onFocus() { finish(); }
      function onVis() {
        if (document.visibilityState === "visible") finish();
      }
      window.addEventListener("focus", onFocus, true);
      document.addEventListener("visibilitychange", onVis, true);
      var timer = setTimeout(finish, Math.max(3000, maxWaitMs || 12000));
    });
  }

  function finishExportFlow(keepBanner) {
    setExportButtonPending(false);
    exportInFlight = false;
    if (!keepBanner) setExportBanner("idle", "");
  }

  function normalizeErrorMessage(err) {
    if (!err) return "unknown_error";
    if (typeof err === "string") return compactReason(err);
    if (err instanceof Error) return compactReason(err.message || "error");
    return compactReason(String(err));
  }

  function loadJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (jsPdfLoaderPromise) return jsPdfLoaderPromise;
    jsPdfLoaderPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
      s.async = true;
      s.onload = function () {
        if (window.jspdf && window.jspdf.jsPDF) {
          resolve(window.jspdf.jsPDF);
        } else {
          reject(new Error("jspdf_not_available"));
        }
      };
      s.onerror = function () { reject(new Error("jspdf_load_failed")); };
      document.head.appendChild(s);
    });
    return jsPdfLoaderPromise;
  }

  function loadHtml2Canvas() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (html2CanvasLoaderPromise) return html2CanvasLoaderPromise;
    html2CanvasLoaderPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";
      s.async = true;
      s.onload = function () {
        if (window.html2canvas) resolve(window.html2canvas);
        else reject(new Error("html2canvas_not_available"));
      };
      s.onerror = function () { reject(new Error("html2canvas_load_failed")); };
      document.head.appendChild(s);
    });
    return html2CanvasLoaderPromise;
  }

  function prettyLabel(key) {
    return String(key || "")
      .replace(/([A-Z])/g, " $1")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^./, function (s) { return s.toUpperCase(); });
  }

  async function generateClientSidePdfText(fileTitle, exportReport) {
    var JsPDF = await loadJsPdf();
    var doc = new JsPDF({ unit: "pt", format: "a4" });
    var x = 42;
    var y = 48;
    var lineHeight = 16;
    var pageW = doc.internal.pageSize.getWidth();
    var maxW = pageW - x * 2;

    function write(text, size, weight) {
      doc.setFont("helvetica", weight || "normal");
      doc.setFontSize(size);
      var lines = doc.splitTextToSize(String(text), maxW);
      doc.text(lines, x, y);
      y += lines.length * lineHeight + 4;
      if (y > 760) {
        doc.addPage();
        y = 48;
      }
    }

    write(exportReport.pageTitle || "Analytics Report", 19, "bold");
    write("Client-side fallback PDF (simplified)", 10, "normal");
    write("Generated: " + new Date(exportReport.generatedAt || Date.now()).toLocaleString(), 10, "normal");
    if (exportReport.dateRange && exportReport.dateRange.from && exportReport.dateRange.to) {
      write(
        "Range: " + new Date(exportReport.dateRange.from).toLocaleDateString() + " - " + new Date(exportReport.dateRange.to).toLocaleDateString(),
        10,
        "normal"
      );
    }

    write("Key Metrics", 13, "bold");
    Object.entries(exportReport.metrics || {}).forEach(function (entry) {
      write(prettyLabel(entry[0]) + ": " + String(entry[1]), 11, "normal");
    });

    write(exportReport.table && exportReport.table.label ? exportReport.table.label : "Data Table", 13, "bold");
    var columns = Array.isArray(exportReport.table && exportReport.table.columns) ? exportReport.table.columns : [];
    if (columns.length) write(columns.join(" | "), 10, "bold");
    var rows = Array.isArray(exportReport.table && exportReport.table.rows) ? exportReport.table.rows : [];
    rows.slice(0, 45).forEach(function (row) {
      var values = Object.values(row || {}).map(function (v) { return String(v); });
      write(values.join(" | "), 10, "normal");
    });

    if (exportReport.commentary) {
      write("Analyst Commentary", 13, "bold");
      write(String(exportReport.commentary), 10, "normal");
    }

    doc.save(fileTitle + "-client-fallback.pdf");
  }

  async function generateClientSidePdfCapture(fileTitle) {
    var reportRoot = document.getElementById("report-view");
    if (!reportRoot || reportRoot.style.display === "none") throw new Error("report_view_not_visible");

    var JsPDF = await loadJsPdf();
    var html2canvas = await loadHtml2Canvas();

    var canvas = await html2canvas(reportRoot, {
      backgroundColor: "#0b1020",
      scale: 1.4,
      useCORS: true,
      logging: false,
      scrollX: 0,
      scrollY: -window.scrollY,
      windowWidth: document.documentElement.scrollWidth,
      windowHeight: document.documentElement.scrollHeight,
    });

    var imgData = canvas.toDataURL("image/jpeg", 0.92);
    var pdf = new JsPDF({ unit: "pt", format: "a4" });
    var pageW = pdf.internal.pageSize.getWidth();
    var pageH = pdf.internal.pageSize.getHeight();
    var margin = 20;
    var renderW = pageW - margin * 2;
    var fullRenderH = canvas.height * (renderW / canvas.width);
    var remaining = fullRenderH;
    var yOffset = 0;

    // Slice tall captures across multiple pages.
    while (remaining > 0) {
      pdf.addImage(imgData, "JPEG", margin, margin - yOffset, renderW, fullRenderH, undefined, "FAST");
      remaining -= (pageH - margin * 2);
      yOffset += (pageH - margin * 2);
      if (remaining > 0) pdf.addPage();
    }
    pdf.save(fileTitle + "-client-fallback.pdf");
  }

  async function generateClientSidePdf(fileTitle, exportReport) {
    try {
      await generateClientSidePdfCapture(fileTitle);
    } catch (captureErr) {
      await generateClientSidePdfText(fileTitle, exportReport);
      setStatus("Server failed; generated simplified client PDF (capture unavailable).", "status-info");
      if (captureErr) console.warn("Client capture fallback failed; used text fallback.", captureErr);
    }
  }

  function printHtmlFallback(html, popupWin) {
    return new Promise(function (resolve, reject) {
      try {
        if (popupWin) {
          try {
            popupWin.document.open();
            popupWin.document.write(html);
            popupWin.document.close();
            popupWin.focus();
            popupWin.print();
            resolve();
          } catch (err) {
            reject(err);
          }
          return;
        }

        var iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.right = "0";
        iframe.style.bottom = "0";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        document.body.appendChild(iframe);

        iframe.onload = function () {
          try {
            var win = iframe.contentWindow;
            if (!win) throw new Error("print_window_unavailable");
            win.focus();
            win.print();
            setTimeout(function () {
              if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            }, 1000);
            resolve();
          } catch (err) {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            reject(err);
          }
        };

        var doc = iframe.contentDocument;
        if (!doc) throw new Error("print_document_unavailable");
        doc.open();
        doc.write(html);
        doc.close();
      } catch (err) {
        reject(err);
      }
    });
  }

  function buildExportHtml(chartImageDataUrl) {
    var title = document.getElementById("page-title").textContent;
    var metrics = document.getElementById("report-metrics").innerHTML;
    var tableTitle = document.getElementById("table-title").textContent;
    var thead = document.getElementById("report-thead").innerHTML;
    var tbody = document.getElementById("report-tbody").innerHTML;
    var commentary = document.getElementById("commentary-text").value || "";
    var chartTitle = document.getElementById("chart-title").textContent || "Chart";
    var chartBlock = chartImageDataUrl
      ? "<h2>" + escapeHtml(chartTitle) + "</h2><div class='chart-wrap'><img src='" + chartImageDataUrl + "' alt='Report chart image'></div>"
      : "";

    return "<!doctype html><html><head><meta charset='utf-8'><title>" + title + "</title><style>body{font-family:sans-serif;padding:30px;color:#1a1a2e}h1{color:#0b1020}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{padding:8px 12px;text-align:left;border-bottom:1px solid #ddd}th{background:#f0f4f8;font-weight:600}.metrics{display:flex;gap:20px;margin:20px 0}.metric{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px}.metric strong{font-size:1.5em;display:block;margin-top:4px}.chart-wrap{border:1px solid #e2e8f0;border-radius:12px;padding:12px;background:#fff}.chart-wrap img{max-width:100%;height:auto;display:block}.commentary{background:#f8fafc;border-left:4px solid #3b82f6;padding:16px;margin:20px 0}.footer{color:#94a3b8;font-size:0.85em;margin-top:40px}</style></head><body>"
      + "<h1>" + escapeHtml(title) + "</h1>"
      + "<p>Generated: " + new Date().toLocaleString() + "</p>"
      + "<div class='metrics'>" + metrics + "</div>"
      + chartBlock
      + "<h2>" + escapeHtml(tableTitle) + "</h2>"
      + "<table><thead>" + thead + "</thead><tbody>" + tbody + "</tbody></table>"
      + (commentary ? "<div class='commentary'><h3>Analyst Commentary</h3><p>" + escapeHtml(commentary).replace(/\n/g, "<br>") + "</p></div>" : "")
      + "<div class='footer'>Novalo Analytics Platform &mdash; dashboard.pmogrelia.dev</div>"
      + "</body></html>";
  }

  async function exportPdf() {
    if (exportInFlight) return;
    if (!currentCategory || !currentReportData) {
      openPdfErrorPage(400, "report_not_loaded");
      return;
    }

    exportInFlight = true;
    setExportButtonPending(true, "Preparing PDF...");
    setExportBanner("preparing", "Preparing PDF...");
    setStatus("Generating PDF...", "status-loading");
    var fileTitle = (currentCategory || "report") + "-" + new Date().toISOString().slice(0, 10);
    var exportReport = null;
    try {
      var chartImage = (currentChart && typeof currentChart.toBase64Image === "function")
        ? currentChart.toBase64Image()
        : "";
      var html = buildExportHtml(chartImage);
      exportReport = {
        category: currentCategory,
        pageTitle: document.getElementById("page-title").textContent || "Report",
        generatedAt: new Date().toISOString(),
        dateRange: currentReportData.dateRange || null,
        metrics: currentReportData.metrics || {},
        chart: currentReportData.chart || null,
        table: currentReportData.table || {},
        commentary: document.getElementById("commentary-text").value || "",
        chartTitle: document.getElementById("chart-title").textContent || "Chart",
        eventFrequency: currentReportData.eventFrequency || [],
        errors: currentReportData.errors || null,
        webVitals: currentReportData.webVitals || [],
      };
      var controller = new AbortController();
      var timeoutId = setTimeout(function () { controller.abort(); }, 12000);
      setExportBanner("server_pending", "Requesting server-side PDF generation...");
      var res = await fetch("/api/analytics/export/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Send structured report data so server can render PDF HTML (avoids raw HTML request blocks).
        body: JSON.stringify({ title: fileTitle, report: exportReport }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        var rawBody = await res.text().catch(function () { return ""; });
        var parsed = null;
        try { parsed = rawBody ? JSON.parse(rawBody) : null; } catch {}
        var serverReason = (parsed && parsed.error) ? parsed.error : (rawBody ? ("export_failed: " + compactReason(rawBody)) : ("export_failed_http_" + String(res.status)));

        alert("High-quality server PDF generation failed (" + serverReason + "). A simplified client-side PDF will now be generated.");
        setExportBanner("client_fallback", "Server failed (" + serverReason + "). Generating client-side fallback...");
        setStatus("Server PDF failed. Generating simplified client-side PDF...", "status-error");
        try {
          await generateClientSidePdf(fileTitle, exportReport || { pageTitle: fileTitle, generatedAt: new Date().toISOString(), metrics: {}, table: { columns: [], rows: [] } });
          await waitForUserDialogClose(15000);
          setExportBanner("success", "Client-side fallback PDF generated.");
          setStatus("Server failed, but a client-side fallback PDF was generated.", "status-success");
          finishExportFlow(true);
          return;
        } catch (clientErr) {
          setExportBanner("error", "Server and client PDF generation both failed.");
          finishExportFlow();
          openPdfErrorPage(res.status, "export_failed_both", serverReason, normalizeErrorMessage(clientErr));
          return;
        }
      }

      var blob = await res.blob();
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = fileTitle + ".pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      await waitForUserDialogClose(15000);
      setExportBanner("success", "Server PDF ready. Download started.");
      setStatus("PDF exported successfully", "status-success");
      finishExportFlow(true);
    } catch (err) {
      var serverReasonFromCatch = normalizeErrorMessage(err);
      alert("High-quality server PDF generation failed (" + serverReasonFromCatch + "). A simplified client-side PDF will now be generated.");
      setExportBanner("client_fallback", "Server failed (" + serverReasonFromCatch + "). Generating client-side fallback...");
      setStatus("Server PDF failed. Generating simplified client-side PDF...", "status-error");
      try {
        await generateClientSidePdf(fileTitle, exportReport || { pageTitle: fileTitle, generatedAt: new Date().toISOString(), metrics: {}, table: { columns: [], rows: [] } });
        await waitForUserDialogClose(15000);
        setExportBanner("success", "Client-side fallback PDF generated.");
        setStatus("Server failed, but a client-side fallback PDF was generated.", "status-success");
        finishExportFlow(true);
      } catch (clientErr) {
        setExportBanner("error", "Server and client PDF generation both failed.");
        finishExportFlow();
        openPdfErrorPage(500, "export_failed_both", serverReasonFromCatch, normalizeErrorMessage(clientErr));
      }
    }
  }

  // ─── Init ───

  async function init() {
    try {
      var res = await fetch("/api/auth/session");
      if (res.status === 401) { window.location.assign("/login"); return; }
      var session = await res.json();
      currentRole = session.user.role || "viewer";
      currentAllowedSections = normalizeAllowedSections(session.user.allowed_sections || []);
      currentUserId = session.user.id;
      document.getElementById("viewer-email").textContent = session.user.email || "";
      var badge = document.getElementById("viewer-role");
      if (badge) { badge.textContent = currentRole.replace("_", " "); badge.className = "role-badge role-" + currentRole; }
      applyRoleNav(currentRole, currentAllowedSections);
    } catch (_) {
      window.location.assign("/login");
      return;
    }

    var cat = detectCategory();
    if (cat) {
      if ((roleHierarchy[currentRole] || 0) < 2) {
        setStatus("Viewers can only access saved reports.", "status-info");
        loadSavedReports();
        return;
      }
      if (!canAccessSection(currentRole, currentAllowedSections, cat)) {
        var fallback = currentAllowedSections.length ? currentAllowedSections[0] : "";
        if (fallback) {
          setStatus("You only have access to " + fallback + " reports. Redirecting...", "status-info");
          window.history.replaceState({}, "", "/reports/" + fallback);
          loadCategoryReport(fallback);
          return;
        }
        setStatus("You do not have access to this report category.", "status-error");
        loadSavedReports();
        return;
      }
      loadCategoryReport(cat);
    } else {
      loadSavedReports();
    }
  }

  // Event listeners
  document.getElementById("range-select").addEventListener("change", function () {
    var custom = this.value === "custom";
    document.getElementById("from-label").style.display = custom ? "" : "none";
    document.getElementById("to-label").style.display = custom ? "" : "none";
    document.getElementById("from-date").style.display = custom ? "" : "none";
    document.getElementById("to-date").style.display = custom ? "" : "none";
  });

  document.getElementById("apply-filter").addEventListener("click", function () {
    if (currentCategory) loadCategoryReport(currentCategory);
  });

  document.getElementById("export-pdf").addEventListener("click", exportPdf);
  document.getElementById("export-banner-close").addEventListener("click", function () {
    setExportBanner("idle", "");
  });

  document.getElementById("save-report").addEventListener("click", saveReport);

  document.getElementById("save-commentary").addEventListener("click", function () {
    var text = document.getElementById("commentary-text").value.trim();
    renderCommentaryText(text);
  });

  document.getElementById("logout-button").addEventListener("click", async function () {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  });

  init();
})();
