// assets/js/operator.js (PRO UPGRADE)

const BASE_URL =
  "https://script.google.com/macros/s/AKfycbx39zYDkWJOAdM3jHsalXlee3ZQt4C0a8u0ifeFIpAPmE0phICPNau89SuH6FfnoUx5oA/exec";

const token = localStorage.getItem("sipemuda_token");
const role = localStorage.getItem("sipemuda_role");
const username = localStorage.getItem("sipemuda_username");

// ===== Guards
function redirectIfNotOperator() {
  if (!token || role !== "OPERATOR") window.location.href = "login.html";
}
redirectIfNotOperator();

// ===== Elements
const tbody = document.getElementById("pendingTbody");
const statusBar = document.getElementById("statusBar");
const refreshBtn = document.getElementById("refreshBtn");
const logoutBtn = document.getElementById("logoutBtn");
const operatorName = document.getElementById("operatorName");
const lastRefresh = document.getElementById("lastRefresh");

const kpiPending = document.getElementById("kpiPending");
const kpiProcessedToday = document.getElementById("kpiProcessedToday");
const kpiVerifiedToday = document.getElementById("kpiVerifiedToday");
const kpiRejectedToday = document.getElementById("kpiRejectedToday");

const tabPending = document.getElementById("tabPending");
const tabHistory = document.getElementById("tabHistory");
const pendingSection = document.getElementById("pendingSection");
const historySection = document.getElementById("historySection");
const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const searchInput = document.getElementById("searchInput");
const filterKecamatan = document.getElementById("filterKecamatan");
const filterJenis = document.getElementById("filterJenis");
const sortBy = document.getElementById("sortBy");

// Toast
const toastWrap = document.getElementById("toastWrap");

// Review modal
const reviewModal = document.getElementById("reviewModal");
const reviewClose = document.getElementById("reviewClose");
const reviewTitle = document.getElementById("reviewTitle");
const reviewSub = document.getElementById("reviewSub");
const reviewCards = document.getElementById("reviewCards");
const reviewNote = document.getElementById("reviewNote");
const reviewFrame = document.getElementById("reviewFrame");
const btnApprove = document.getElementById("btnApprove");
const btnReject = document.getElementById("btnReject");
const btnOpenNew = document.getElementById("btnOpenNew");
const docHint = document.getElementById("docHint");

// ===== Data state
const DAFTAR_KECAMATAN = [
  "Angkona","Burau","Kalaena","Malili","Mangkutana","Nuha",
  "Tomoni","Tomoni Timur","Towuti","Wotu","Wasuponda"
];

let allRows = [];
let filteredRows = [];
let currentReview = null;

// ===== Utils
function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

function nowIdDate() {
  const d = new Date();
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
}

function nowIdDateTime() {
  const d = new Date();
  return d.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
}

async function apiPost(payload) {
  const res = await fetch(BASE_URL, {
    method: "POST",
    body: JSON.stringify(payload) // jangan set application/json (hindari preflight)
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Response server tidak valid: " + text.slice(0, 120));
  }
}

function showStatus(text, success = true) {
  statusBar.textContent = text;
  statusBar.classList.remove("hidden");
  statusBar.className = "rounded-2xl border px-4 py-3 text-sm font-semibold";

  if (success) {
    statusBar.classList.add("border-emerald-200", "bg-emerald-50", "text-emerald-800");
  } else {
    statusBar.classList.add("border-rose-200", "bg-rose-50", "text-rose-800");
  }
}

function toast(message, type = "info") {
  const el = document.createElement("div");
  el.className = "rounded-2xl border bg-white shadow-lg px-4 py-3 text-sm font-semibold flex items-start gap-2";
  let badge = "ℹ️";
  if (type === "success") badge = "✅";
  if (type === "error") badge = "❌";
  if (type === "warn") badge = "⚠️";

  el.innerHTML = `<span class="mt-[1px]">${badge}</span><div class="text-slate-800">${escapeHtml(message)}</div>`;
  toastWrap.appendChild(el);

  setTimeout(() => {
    el.classList.add("opacity-0", "translate-y-1");
    el.style.transition = "all .25s ease";
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function logout() {
  localStorage.removeItem("sipemuda_token");
  localStorage.removeItem("sipemuda_role");
  localStorage.removeItem("sipemuda_username");
  window.location.href = "login.html";
}

// ===== Local counters (monitoring operator)
function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function getCounterKey() {
  return `sipemuda_operator_counters_${username || "unknown"}_${getTodayKey()}`;
}

function readCounters() {
  try {
    return JSON.parse(localStorage.getItem(getCounterKey()) || "{}");
  } catch {
    return {};
  }
}

function writeCounters(c) {
  localStorage.setItem(getCounterKey(), JSON.stringify(c));
}

function incCounter(kind) {
  const c = readCounters();
  c.processed = Number(c.processed || 0) + 1;
  if (kind === "verified") c.verified = Number(c.verified || 0) + 1;
  if (kind === "rejected") c.rejected = Number(c.rejected || 0) + 1;
  writeCounters(c);
  renderCounters();
}

function renderCounters() {
  const c = readCounters();
  kpiProcessedToday.textContent = Number(c.processed || 0);
  kpiVerifiedToday.textContent = Number(c.verified || 0);
  kpiRejectedToday.textContent = Number(c.rejected || 0);
}

// ===== Local history (last actions)
function getHistoryKey() {
  return `sipemuda_operator_history_${username || "unknown"}`;
}
function readHistory() {
  try {
    return JSON.parse(localStorage.getItem(getHistoryKey()) || "[]");
  } catch {
    return [];
  }
}
function writeHistory(arr) {
  localStorage.setItem(getHistoryKey(), JSON.stringify(arr.slice(0, 40)));
}
function pushHistory(item) {
  const arr = readHistory();
  arr.unshift(item);
  writeHistory(arr);
  renderHistory();
}
function renderHistory() {
  const arr = readHistory();
  if (!arr.length) {
    historyList.innerHTML = `
      <div class="rounded-2xl border bg-slate-50 p-4 text-sm text-slate-600">
        Belum ada riwayat.
      </div>
    `;
    return;
  }

  historyList.innerHTML = arr.map(h => {
    const badge =
      h.action === "VERIFIED"
        ? `<span class="rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 text-xs font-extrabold">VERIFIED</span>`
        : `<span class="rounded-full bg-rose-100 text-rose-800 px-3 py-1 text-xs font-extrabold">REJECTED</span>`;

    return `
      <div class="rounded-2xl border bg-white p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="font-extrabold text-slate-900 truncate">${escapeHtml(h.namaOrganisasi || "-")}</p>
            <p class="text-xs text-slate-500 mt-1">${escapeHtml(h.kecamatan || "-")} • ${escapeHtml(h.jenis || "-")}</p>
            ${h.note ? `<p class="text-xs text-slate-600 mt-2"><span class="font-semibold">Catatan:</span> ${escapeHtml(h.note)}</p>` : ""}
          </div>
          <div class="text-right space-y-2">
            ${badge}
            <p class="text-xs text-slate-500">${escapeHtml(h.at || "-")}</p>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

// ===== Tabs
function setActiveTab(tab) {
  if (tab === "pending") {
    tabPending.className = "rounded-xl px-4 py-2 text-sm font-extrabold bg-slate-900 text-white";
    tabHistory.className = "rounded-xl px-4 py-2 text-sm font-extrabold border bg-white hover:bg-slate-50";
    pendingSection.classList.remove("hidden");
    historySection.classList.add("hidden");
  } else {
    tabHistory.className = "rounded-xl px-4 py-2 text-sm font-extrabold bg-slate-900 text-white";
    tabPending.className = "rounded-xl px-4 py-2 text-sm font-extrabold border bg-white hover:bg-slate-50";
    pendingSection.classList.add("hidden");
    historySection.classList.remove("hidden");
  }
}

tabPending.addEventListener("click", () => setActiveTab("pending"));
tabHistory.addEventListener("click", () => setActiveTab("history"));

clearHistoryBtn.addEventListener("click", () => {
  if (!confirm("Bersihkan riwayat lokal di browser ini?")) return;
  localStorage.removeItem(getHistoryKey());
  renderHistory();
  toast("Riwayat dibersihkan.", "success");
});

// ===== Filter population
function populateFilters(rows) {
  // kecamatan fixed (LUTIM)
  filterKecamatan.innerHTML = `<option value="">Semua Kecamatan</option>` + DAFTAR_KECAMATAN
    .map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join("");

  // jenis from data
  const jenisSet = new Set(rows.map(r => String(r.jenis || "").trim()).filter(Boolean));
  const jenisArr = Array.from(jenisSet).sort((a,b) => a.localeCompare(b));
  filterJenis.innerHTML = `<option value="">Semua Jenis</option>` + jenisArr
    .map(j => `<option value="${escapeHtml(j)}">${escapeHtml(j)}</option>`).join("");
}

// ===== Apply filters
function applyFilters() {
  const q = (searchInput.value || "").toLowerCase().trim();
  const kec = (filterKecamatan.value || "").trim();
  const jenis = (filterJenis.value || "").trim();
  const sort = sortBy.value;

  filteredRows = allRows
    .filter(r => {
      if (q) {
        const hay = [
          r.namaOrganisasi, r.ketua, r.noSK, r.kecamatan, r.jenis
        ].map(x => String(x || "").toLowerCase()).join(" | ");
        if (!hay.includes(q)) return false;
      }
      if (kec && String(r.kecamatan || "").trim() !== kec) return false;
      if (jenis && String(r.jenis || "").trim() !== jenis) return false;
      return true;
    });

  if (sort === "name") {
    filteredRows.sort((a,b) => String(a.namaOrganisasi||"").localeCompare(String(b.namaOrganisasi||""), "id"));
  } else if (sort === "kecamatan") {
    filteredRows.sort((a,b) => String(a.kecamatan||"").localeCompare(String(b.kecamatan||""), "id"));
  } else {
    // newest: pakai createdAt jika ada, kalau tidak pakai rowNumber desc
    filteredRows.sort((a,b) => {
      const ad = new Date(a.createdAt || 0).getTime();
      const bd = new Date(b.createdAt || 0).getTime();
      if (ad && bd && ad !== bd) return bd - ad;
      return Number(b._rowNumber || 0) - Number(a._rowNumber || 0);
    });
  }

  renderRows(filteredRows);
  kpiPending.textContent = String(filteredRows.length);
}

// ===== Table render
function renderRows(rows) {
  if (!rows || rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="px-5 py-6 text-slate-500">
          Tidak ada data PENDING untuk filter ini.
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const rowNumber = Number(r._rowNumber);
    const nama = escapeHtml(r.namaOrganisasi);
    const jenis = escapeHtml(r.jenis);
    const kec = escapeHtml(r.kecamatan);
    const ketua = escapeHtml(r.ketua);
    const fileUrl = String(r.fileUrl || "");

    const docCell = fileUrl
      ? `<button class="text-indigo-700 font-semibold hover:underline"
            data-review="${rowNumber}">
            Review & Verifikasi
         </button>
         <div class="text-xs text-slate-500 mt-1">PDF tersedia</div>`
      : `<span class="text-slate-400">-</span>`;

    return `
      <tr class="border-t">
        <td class="px-5 py-4">
          <div class="font-semibold text-slate-900">${nama}</div>
          <div class="text-xs text-slate-500 mt-1">${escapeHtml(r.noSK || "-")}</div>
        </td>
        <td class="px-5 py-4">${jenis}</td>
        <td class="px-5 py-4">${kec}</td>
        <td class="px-5 py-4">${ketua}</td>
        <td class="px-5 py-4">${docCell}</td>
        <td class="px-5 py-4">
          <div class="flex flex-wrap gap-2">
            <button data-review="${rowNumber}"
              class="rounded-xl border bg-white px-3 py-2 text-xs font-extrabold hover:bg-slate-50">
              Detail
            </button>

            <button data-verify="${rowNumber}"
              class="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-emerald-700">
              Verifikasi
            </button>

            <button data-reject="${rowNumber}"
              class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100">
              Tolak
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  // bind actions
  tbody.querySelectorAll("button[data-review]").forEach(btn => {
    btn.addEventListener("click", () => {
      const rn = Number(btn.dataset.review);
      const row = allRows.find(x => Number(x._rowNumber) === rn);
      if (!row) return;
      openReviewModal(row);
    });
  });

  tbody.querySelectorAll("button[data-verify]").forEach(btn => {
    btn.addEventListener("click", () => verifyRow(Number(btn.dataset.verify)));
  });

  tbody.querySelectorAll("button[data-reject]").forEach(btn => {
    btn.addEventListener("click", () => rejectRow(Number(btn.dataset.reject)));
  });
}

// ===== Review modal
function openReviewModal(row) {
  currentReview = row;
  reviewTitle.textContent = row.namaOrganisasi || "-";
  reviewSub.textContent = `${row.kecamatan || "-"} • ${row.jenis || "-"} • Ketua: ${row.ketua || "-"}`;

  const fileUrl = String(row.fileUrl || "");
  const created = row.createdAt ? nowIdDateTime(new Date(row.createdAt)) : (row.createdAt || "-");

  // Cards ringkas (kiri)
  reviewCards.innerHTML = `
    <div class="rounded-2xl border bg-white p-4">
      <p class="text-xs font-semibold text-slate-500">No. SK/Akta</p>
      <p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHtml(row.noSK || "-")}</p>
    </div>
    <div class="rounded-2xl border bg-white p-4">
      <p class="text-xs font-semibold text-slate-500">Tahun Berdiri</p>
      <p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHtml(row.tahunBerdiri || "-")}</p>
    </div>
    <div class="rounded-2xl border bg-white p-4">
      <p class="text-xs font-semibold text-slate-500">Desa/Kelurahan</p>
      <p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHtml(row.desa || "-")}</p>
    </div>
    <div class="rounded-2xl border bg-white p-4">
      <p class="text-xs font-semibold text-slate-500">Alamat</p>
      <p class="mt-1 text-sm font-semibold text-slate-900 whitespace-pre-wrap">${escapeHtml(row.alamat || "-")}</p>
    </div>
    <div class="rounded-2xl border bg-white p-4">
      <p class="text-xs font-semibold text-slate-500">Kontak</p>
      <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(row.whatsapp || "-")}</p>
      <p class="text-xs text-slate-600 mt-1">${escapeHtml(row.email || "-")}</p>
    </div>
    <div class="rounded-2xl border bg-white p-4">
      <p class="text-xs font-semibold text-slate-500">Anggota</p>
      <p class="mt-1 text-sm font-semibold text-slate-900">
        L: ${escapeHtml(row.jumlahLakiLaki || "-")} • P: ${escapeHtml(row.jumlahPerempuan || "-")} • Total: ${escapeHtml(row.jumlahAnggota || "-")}
      </p>
    </div>
    <div class="rounded-2xl border bg-white p-4 md:col-span-2">
      <p class="text-xs font-semibold text-slate-500">Program Kerja</p>
      <p class="mt-1 text-sm font-semibold text-slate-900 whitespace-pre-wrap">${escapeHtml(row.programKerja || "-")}</p>
    </div>
  `;

  reviewNote.value = "";

  if (fileUrl) {
    reviewFrame.src = fileUrl;
    btnOpenNew.href = fileUrl;
    docHint.textContent = "PDF tersedia";
  } else {
    reviewFrame.src = "";
    btnOpenNew.href = "#";
    docHint.textContent = "Tidak ada PDF";
  }

  // enable/disable approve/reject if no pdf? (opsional)
  const canAct = true; // tetap boleh, karena ada kasus input tanpa pdf (jika kamu izinkan)
  btnApprove.disabled = !canAct;
  btnReject.disabled = !canAct;

  reviewModal.classList.remove("hidden");
  document.body.classList.add("overflow-hidden");
}

function closeReviewModal() {
  reviewModal.classList.add("hidden");
  document.body.classList.remove("overflow-hidden");
  reviewFrame.src = "";
  currentReview = null;
}

reviewClose.addEventListener("click", closeReviewModal);
reviewModal.addEventListener("click", (e) => { if (e.target === reviewModal) closeReviewModal(); });

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !reviewModal.classList.contains("hidden")) closeReviewModal();
});

// ===== Actions
async function loadPending() {
  showStatus("Memuat data...", true);

  try {
    const data = await apiPost({ action: "listPending", token });

    if (!data.ok) {
      showStatus(data.error || "Gagal memuat data", false);

      const msg = String(data.error || "").toLowerCase();
      if (msg.includes("token") || msg.includes("forbidden") || msg.includes("unauthorized")) logout();
      return;
    }

    allRows = data.rows || [];
    populateFilters(allRows);

    applyFilters(); // render table + kpi pending
    showStatus(`Berhasil memuat ${allRows.length} data PENDING.`, true);

    const lr = `Terakhir refresh: ${nowIdDateTime()}`;
    lastRefresh.textContent = lr;

  } catch (err) {
    console.error(err);
    showStatus("Koneksi bermasalah.", false);
    toast("Koneksi bermasalah saat memuat data.", "error");
  }
}

function setBusy(button, busy) {
  if (!button) return;
  button.disabled = !!busy;
  if (busy) button.classList.add("opacity-70");
  else button.classList.remove("opacity-70");
}

async function verifyRow(rowNumber) {
  const row = allRows.find(r => Number(r._rowNumber) === rowNumber);
  const nama = row?.namaOrganisasi || "data ini";

  if (!confirm(`Verifikasi ${nama}?`)) return;

  try {
    setBusy(btnApprove, true);
    const data = await apiPost({ action: "verify", token, rowNumber });

    if (data.ok) {
      showStatus("Data berhasil diverifikasi.", true);
      toast(`Berhasil verifikasi: ${nama}`, "success");

      incCounter("verified");
      pushHistory({
        action: "VERIFIED",
        at: nowIdDateTime(),
        namaOrganisasi: row?.namaOrganisasi,
        kecamatan: row?.kecamatan,
        jenis: row?.jenis,
        note: (reviewNote?.value || "").trim()
      });

      closeReviewModal();
      await loadPending();
    } else {
      showStatus(data.error || "Gagal verifikasi.", false);
      toast(data.error || "Gagal verifikasi.", "error");
    }
  } catch (err) {
    console.error(err);
    showStatus("Koneksi bermasalah saat verifikasi.", false);
    toast("Koneksi bermasalah saat verifikasi.", "error");
  } finally {
    setBusy(btnApprove, false);
  }
}

async function rejectRow(rowNumber) {
  const row = allRows.find(r => Number(r._rowNumber) === rowNumber);
  const nama = row?.namaOrganisasi || "data ini";

  // Jika modal sedang terbuka dan item sama, ambil catatan dari modal
  let note = "";
  if (currentReview && Number(currentReview._rowNumber) === rowNumber) {
    note = (reviewNote.value || "").trim();
    if (note.length < 3) {
      toast("Catatan wajib diisi untuk penolakan (min 3 karakter).", "warn");
      reviewNote.focus();
      return;
    }
  } else {
    // fallback kalau reject dari tabel langsung
    note = (prompt("Alasan penolakan (wajib):") || "").trim();
    if (note.length < 3) {
      toast("Penolakan butuh alasan (min 3 karakter).", "warn");
      return;
    }
  }

  if (!confirm(`Tolak ${nama}?`)) return;

  try {
    setBusy(btnReject, true);
    const data = await apiPost({ action: "reject", token, rowNumber, reason: note });

    if (data.ok) {
      showStatus("Data berhasil ditolak.", true);
      toast(`Ditolak: ${nama}`, "success");

      incCounter("rejected");
      pushHistory({
        action: "REJECTED",
        at: nowIdDateTime(),
        namaOrganisasi: row?.namaOrganisasi,
        kecamatan: row?.kecamatan,
        jenis: row?.jenis,
        note
      });

      closeReviewModal();
      await loadPending();
    } else {
      showStatus(data.error || "Gagal menolak.", false);
      toast(data.error || "Gagal menolak.", "error");
    }
  } catch (err) {
    console.error(err);
    showStatus("Koneksi bermasalah saat menolak.", false);
    toast("Koneksi bermasalah saat menolak.", "error");
  } finally {
    setBusy(btnReject, false);
  }
}

// ===== Bind modal action buttons
btnApprove.addEventListener("click", () => {
  if (!currentReview) return;
  verifyRow(Number(currentReview._rowNumber));
});

btnReject.addEventListener("click", () => {
  if (!currentReview) return;
  rejectRow(Number(currentReview._rowNumber));
});

// ===== Events
operatorName.textContent = `Login sebagai: ${username || "-"}`;
refreshBtn.addEventListener("click", loadPending);
logoutBtn.addEventListener("click", logout);

searchInput.addEventListener("input", applyFilters);
filterKecamatan.addEventListener("change", applyFilters);
filterJenis.addEventListener("change", applyFilters);
sortBy.addEventListener("change", applyFilters);

// ===== Init
function init() {
  renderCounters();
  renderHistory();
  setActiveTab("pending");
  loadPending();
}
init();
