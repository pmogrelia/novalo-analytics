(function () {
  const form = document.getElementById("signup-form");
  const submitButton = document.getElementById("submit-button");
  const statusMessage = document.getElementById("status-message");

  if (!form || !submitButton || !statusMessage) {
    return;
  }

  function setMessage(text, type) {
    statusMessage.textContent = text || "";
    statusMessage.classList.remove("status-loading", "status-success", "status-error", "status-info");
    if (type) statusMessage.classList.add(type);
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    setMessage("", "");
    submitButton.disabled = true;
    submitButton.textContent = "Creating account...";

    const formData = new FormData(form);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, password: password, confirmPassword: confirmPassword }),
      });

      const payload = await response.json().catch(function () {
        return {};
      });

      if (!response.ok) {
        setMessage(payload.error || "Unable to create account.", "status-error");
        return;
      }

      if (payload.requiresEmailConfirmation) {
        setMessage(payload.message || "Account created. Confirm your email before signing in.", "status-info");
        submitButton.textContent = "Account created";
        return;
      }

      setMessage("Account created. Redirecting...", "status-success");
      window.location.assign("/overview");
    } catch (_) {
      setMessage("Network error. Try again.", "status-error");
    } finally {
      submitButton.disabled = false;
      if (submitButton.textContent !== "Account created") {
        submitButton.textContent = "Create account";
      }
    }
  });
})();
