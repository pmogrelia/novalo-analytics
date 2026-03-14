(function () {
  function setStatus(t, type) {
    var status = document.getElementById("status-message");
    status.textContent = t;
    status.classList.remove("status-loading", "status-success", "status-error", "status-info");
    status.classList.add(type || "status-info");
  }
  function el(tag, text) { var c = document.createElement(tag); c.textContent = text; return c; }
  function shortDate(v) { if (!v) return "\u2014"; var d = new Date(v); return isNaN(d.getTime()) ? "\u2014" : d.toLocaleDateString(); }

  var allSections = ["traffic", "behavior", "performance"];

  function createRoleSelect(currentRole, userId) {
    var select = document.createElement("select");
    select.className = "role-select";
    ["viewer", "analyst", "super_admin"].forEach(function (role) {
      var opt = document.createElement("option");
      opt.value = role;
      opt.textContent = role.replace("_", " ");
      if (role === currentRole) opt.selected = true;
      select.appendChild(opt);
    });
    select.addEventListener("change", function () {
      updateUser(userId, { role: select.value });
    });
    return select;
  }

  function renderSummary(users) {
    var total = users.length;
    var superAdmins = users.filter(function (u) { return u.role === "super_admin"; }).length;
    var analysts = users.filter(function (u) { return u.role === "analyst"; }).length;
    var viewers = users.filter(function (u) { return u.role === "viewer"; }).length;
    var totalEl = document.getElementById("total-users");
    var superEl = document.getElementById("super-admin-count");
    var analystEl = document.getElementById("analyst-count");
    var viewerEl = document.getElementById("viewer-count");
    if (totalEl) totalEl.textContent = String(total);
    if (superEl) superEl.textContent = String(superAdmins);
    if (analystEl) analystEl.textContent = String(analysts);
    if (viewerEl) viewerEl.textContent = String(viewers);
  }

  function createSectionChecks(currentSections, userId) {
    var container = document.createElement("div");
    container.className = "section-checks";
    allSections.forEach(function (sec) {
      var label = document.createElement("label");
      label.style.marginRight = "10px";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = (currentSections || []).includes(sec);
      cb.addEventListener("change", function () {
        var checked = [];
        container.querySelectorAll("input[type=checkbox]").forEach(function (c) {
          if (c.checked) checked.push(c.dataset.section);
        });
        updateUser(userId, { allowed_sections: checked });
      });
      cb.dataset.section = sec;
      label.appendChild(cb);
      label.appendChild(document.createTextNode(" " + sec));
      container.appendChild(label);
    });
    return container;
  }

  async function updateUser(userId, updates) {
    try {
      var res = await fetch("/api/analytics/users/" + userId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "update_failed");
      setStatus("User updated: " + (data.user?.email || userId), "status-success");
    } catch (err) {
      setStatus("Update failed: " + (err instanceof Error ? err.message : "unknown"), "status-error");
    }
  }

  async function deleteUser(userId, email) {
    if (!confirm("Delete user " + email + "? This cannot be undone.")) return;
    try {
      var res = await fetch("/api/analytics/users/" + userId, { method: "DELETE" });
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "delete_failed");
      setStatus("User deleted: " + email, "status-success");
      loadUsers();
    } catch (err) {
      setStatus("Delete failed: " + (err instanceof Error ? err.message : "unknown"), "status-error");
    }
  }

  async function loadUsers() {
    setStatus("Loading users...", "status-loading");
    try {
      var res = await fetch("/api/analytics/users");
      if (res.status === 401) { window.location.assign("/login"); return; }
      if (res.status === 403) { setStatus("You do not have permission to manage users.", "status-error"); return; }
      var data = await res.json();
      if (!res.ok) throw new Error(data.error || "load_failed");

      var tbody = document.getElementById("users-tbody");
      tbody.innerHTML = "";
      renderSummary(data.users || []);
      (data.users || []).forEach(function (user) {
        var tr = document.createElement("tr");
        tr.appendChild(el("td", user.email));
        var roleCell = document.createElement("td");
        roleCell.appendChild(createRoleSelect(user.role, user.id));
        tr.appendChild(roleCell);
        var secCell = document.createElement("td");
        secCell.appendChild(createSectionChecks(user.allowed_sections, user.id));
        tr.appendChild(secCell);
        tr.appendChild(el("td", shortDate(user.created_at)));
        var actCell = document.createElement("td");
        var delBtn = document.createElement("button");
        delBtn.className = "ghost-button danger-button";
        delBtn.textContent = "Delete";
        delBtn.addEventListener("click", function () { deleteUser(user.id, user.email); });
        actCell.appendChild(delBtn);
        tr.appendChild(actCell);
        tbody.appendChild(tr);
      });

      setStatus("Loaded " + (data.users || []).length + " users", "status-success");
    } catch (err) {
      setStatus("Failed: " + (err instanceof Error ? err.message : "unknown"), "status-error");
    }
  }

  async function init() {
    try {
      var res = await fetch("/api/auth/session");
      if (res.status === 401) { window.location.assign("/login"); return; }
      var session = await res.json();
      document.getElementById("viewer-email").textContent = session.user.email || "";
      var badge = document.getElementById("viewer-role");
      if (badge) { badge.textContent = (session.user.role || "viewer").replace("_", " "); badge.className = "role-badge role-" + session.user.role; }
      if (session.user.role !== "super_admin") {
        setStatus("Access denied: super admin role required.", "status-error");
        return;
      }
    } catch (_) {
      window.location.assign("/login");
      return;
    }
    loadUsers();
  }

  document.getElementById("refresh-users").addEventListener("click", loadUsers);
  document.getElementById("logout-button").addEventListener("click", async function () {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  });

  init();
})();
