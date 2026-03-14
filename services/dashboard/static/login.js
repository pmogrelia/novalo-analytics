(function () {
  const form = document.getElementById("login-form");
  const submitButton = document.getElementById("submit-button");
  const errorMessage = document.getElementById("error-message");

  if (!form || !submitButton || !errorMessage) {
    return;
  }

  function setMessage(text, type) {
    errorMessage.textContent = text || "";
    errorMessage.classList.remove("status-loading", "status-success", "status-error", "status-info");
    if (type) errorMessage.classList.add(type);
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    setMessage("", "");
    submitButton.disabled = true;
    submitButton.textContent = "Signing in...";

    const formData = new FormData(form);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = await response.json().catch(function () {
        return {};
      });

      if (!response.ok) {
        setMessage(payload.error || "Unable to sign in.", "status-error");
        return;
      }

      setMessage("Authenticated. Redirecting...", "status-success");
      window.location.assign("/overview");
    } catch (_) {
      setMessage("Network error. Try again.", "status-error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Sign in";
    }
  });
})();
