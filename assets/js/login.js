const BASE_URL =
  "https://script.google.com/macros/s/AKfycbx39zYDkWJOAdM3jHsalXlee3ZQt4C0a8u0ifeFIpAPmE0phICPNau89SuH6FfnoUx5oA/exec";

const form = document.getElementById("loginForm");
const msg = document.getElementById("loginMsg");

function setMsg(text, ok) {
  msg.textContent = text;
  msg.classList.remove("hidden");

  // reset classes
  msg.className = "rounded-2xl border px-4 py-3 text-sm font-semibold";

  if (ok) {
    msg.classList.add("border-emerald-200", "bg-emerald-50", "text-emerald-800");
  } else {
    msg.classList.add("border-rose-200", "bg-rose-50", "text-rose-800");
  }
}

function redirectByRole(role) {
  const r = String(role || "").toUpperCase();
  if (r === "ADMIN") return (window.location.href = "admin-dashboard.html");
  if (r === "OPERATOR") return (window.location.href = "operator-dashboard.html");
  // fallback
  window.location.href = "index.html";
}

// jika sudah login, langsung redirect
(() => {
  const token = localStorage.getItem("sipemuda_token");
  const role = localStorage.getItem("sipemuda_role");
  if (token && role) redirectByRole(role);
})();

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.classList.add("hidden");

  const fd = new FormData(form);
  const payload = {
    action: "login",
    username: String(fd.get("username") || "").trim(),
    password: String(fd.get("password") || "").trim()
  };

  try {
    const res = await fetch(BASE_URL, {
      method: "POST",
      body: JSON.stringify(payload) // jangan set application/json (hindari preflight)
    });

    const text = await res.text();
    const data = JSON.parse(text);

    if (data.ok) {
      localStorage.setItem("sipemuda_token", data.token);
      localStorage.setItem("sipemuda_username", data.username);
      localStorage.setItem("sipemuda_role", data.role);

      setMsg("Login berhasil. Mengarahkan...", true);
      setTimeout(() => redirectByRole(data.role), 400);
    } else {
      setMsg(data.error || "Login gagal.", false);
    }
  } catch (err) {
    console.error(err);
    setMsg("Koneksi bermasalah. Coba lagi.", false);
  }
});
