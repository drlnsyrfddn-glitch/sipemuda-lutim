const BASE_URL =
  "https://script.google.com/macros/s/AKfycbx39zYDkWJOAdM3jHsalXlee3ZQt4C0a8u0ifeFIpAPmE0phICPNau89SuH6FfnoUx5oA/exec";

const token = localStorage.getItem("sipemuda_token");
const role = localStorage.getItem("sipemuda_role");
const username = localStorage.getItem("sipemuda_username");

if (!token || role !== "ADMIN") window.location.href = "login.html";

// ===== Elements
const elAdminName = document.getElementById("adminName");
const elLastUpdate = document.getElementById("lastUpdate");
const elScreenLastUpdate = document.getElementById("screenLastUpdate");
const elLogoutBtn = document.getElementById("logoutBtn");
const elExportPdfBtn = document.getElementById("exportPdfBtn");

const elStatTotal = document.getElementById("statTotal");
const elStatPending = document.getElementById("statPending");
const elStatVerified = document.getElementById("statVerified");
const elStatRejected = document.getElementById("statRejected");
const elStatOperator = document.getElementById("statOperator");

const elSearch = document.getElementById("searchInput");
const elFilterKec = document.getElementById("filterKecamatan");
const elRefreshVerifiedBtn = document.getElementById("refreshVerifiedBtn");
const elVerifiedTbody = document.getElementById("verifiedTbody");

const elRankingList = document.getElementById("rankingList");
const chartCanvas = document.getElementById("kecamatanChart");

const insightBox = document.getElementById("insightBox");

// PDF sections
const pdfArea = document.getElementById("pdfArea");
const kopModern = document.getElementById("kopModern");
const kopPdfClassic = document.getElementById("kopPdfClassic");
const pdfSignatureArea = document.getElementById("pdfSignatureArea");

// PDF meta
const pdfDocNo = document.getElementById("pdfDocNo");
const pdfPrintDate = document.getElementById("pdfPrintDate");
const pdfPrintedBy = document.getElementById("pdfPrintedBy");
const pdfSignatureDate = document.getElementById("pdfSignatureDate");

// QR container (signature only)
const pdfQrContainer = document.getElementById("pdfQrContainer");

// Org modal
const orgModal = document.getElementById("orgModal");
const orgModalClose = document.getElementById("orgModalClose");
const orgModalTitle = document.getElementById("orgModalTitle");
const orgModalSub = document.getElementById("orgModalSub");
const orgModalInfo = document.getElementById("orgModalInfo");
const orgModalIframe = document.getElementById("orgModalIframe");
const orgModalOpenDoc = document.getElementById("orgModalOpenDoc");

// User modal
const elOpenAddUserBtn = document.getElementById("openAddUserBtn");
const elUserTbody = document.getElementById("userTbody");

const userModal = document.getElementById("userModal");
const userModalClose = document.getElementById("userModalClose");
const userCancelBtn = document.getElementById("userCancelBtn");
const userForm = document.getElementById("userForm");

const userModalBadge = document.getElementById("userModalBadge");
const userModalTitle = document.getElementById("userModalTitle");
const userModalDesc = document.getElementById("userModalDesc");
const userFormMsg = document.getElementById("userFormMsg");

const userRowNumber = document.getElementById("userRowNumber");
const userUsername = document.getElementById("userUsername");
const userNamaLengkap = document.getElementById("userNamaLengkap");
const userRole = document.getElementById("userRole");
const userStatus = document.getElementById("userStatus");
const userPassword = document.getElementById("userPassword");

const userUsernameHint = document.getElementById("userUsernameHint");
const userSubmitBtn = document.getElementById("userSubmitBtn");

elAdminName.textContent = `Admin: ${username || "-"}`;

// Daftar kecamatan (0 tetap tampil)
const DAFTAR_KECAMATAN = [
  "Angkona","Burau","Kalaena","Malili","Mangkutana","Nuha",
  "Tomoni","Tomoni Timur","Towuti","Wotu","Wasuponda"
];

let allVerified = [];
let chartInstance = null;

// ===== Utils
async function apiPost(payload) {
  const res = await fetch(BASE_URL, { method: "POST", body: JSON.stringify(payload) });
  const text = await res.text();
  return JSON.parse(text);
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

function setLastUpdate() {
  const now = new Date();
  const s = now.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  elLastUpdate.textContent = s;
  elScreenLastUpdate.textContent = s;
}

function populateKecamatanFilter() {
  if (!elFilterKec || elFilterKec.dataset.ready === "1") return;
  DAFTAR_KECAMATAN.forEach(k => {
    const opt = document.createElement("option");
    opt.value = k;
    opt.textContent = k;
    elFilterKec.appendChild(opt);
  });
  elFilterKec.dataset.ready = "1";
}

function buildCountsPerKecamatan(rows) {
  const counts = {};
  DAFTAR_KECAMATAN.forEach(k => counts[k] = 0);
  rows.forEach(r => {
    const k = String(r.kecamatan || "").trim();
    if (counts.hasOwnProperty(k)) counts[k] += 1;
  });
  return counts;
}

function formatDateId(value) {
  if (!value) return "-";
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString("id-ID", { day:"2-digit", month:"long", year:"numeric" });
  } catch {
    return String(value);
  }
}

// ===== Hide/Show section yang tidak ikut PDF
function setNoPdfVisibility(isPdfMode) {
  const targets = document.querySelectorAll('[data-no-pdf="1"]');
  targets.forEach(el => {
    if (isPdfMode) el.classList.add("hidden");
    else el.classList.remove("hidden");
  });
}

// ===== PDF Meta + QR (Signature Only)
function pad2(n){ return String(n).padStart(2,"0"); }

function generateDocNumber() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const roman = ["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII"][month - 1];
  const daily = `${year}${pad2(month)}${pad2(now.getDate())}`;
  const seq = String(Math.floor(Math.random() * 9000) + 1000);
  return `800/SIPEMUDA-LUTIM/${roman}/${year}/${daily}-${seq}`;
}

function getPublicValidationUrl(docNo) {
  const url = new URL("organisasi.html", window.location.href);
  url.searchParams.set("doc", docNo);
  url.searchParams.set("ts", String(Date.now()));
  return url.toString();
}

function renderQrTo(container, url) {
  if (!container) return;
  container.innerHTML = "";
  new QRCode(container, {
    text: url,
    width: 96,
    height: 96,
    correctLevel: QRCode.CorrectLevel.M
  });
}

function updatePdfHeaderMetaAndQr() {
  const now = new Date();
  const docNo = generateDocNumber();

  pdfPrintedBy.textContent = username || "-";
  pdfPrintDate.textContent = now.toLocaleString("id-ID", { dateStyle:"long", timeStyle:"short" });
  pdfDocNo.textContent = docNo;
  pdfSignatureDate.textContent = now.toLocaleDateString("id-ID", { dateStyle: "long" });

  const publicUrl = getPublicValidationUrl(docNo);
  renderQrTo(pdfQrContainer, publicUrl);
}

function togglePdfMode(isPdf) {
  if (isPdf) {
    kopModern.classList.add("hidden");
    kopPdfClassic.classList.remove("hidden");
    pdfSignatureArea.classList.remove("hidden");
  } else {
    kopModern.classList.remove("hidden");
    kopPdfClassic.classList.add("hidden");
    pdfSignatureArea.classList.add("hidden");
    pdfQrContainer.innerHTML = "";
  }
}

// ===== Logout
elLogoutBtn.addEventListener("click", () => {
  localStorage.clear();
  window.location.href = "login.html";
});

// ===== Org Modal
function openOrgModal() {
  orgModal.classList.remove("hidden");
  document.body.classList.add("overflow-hidden");
}
function closeOrgModal() {
  orgModal.classList.add("hidden");
  document.body.classList.remove("overflow-hidden");
  orgModalIframe.src = "";
}
orgModalClose.addEventListener("click", closeOrgModal);
orgModal.addEventListener("click", (e) => { if (e.target === orgModal) closeOrgModal(); });

// ===== User Modal
function openUserModal() {
  userModal.classList.remove("hidden");
  document.body.classList.add("overflow-hidden");
}
function closeUserModal() {
  userModal.classList.add("hidden");
  document.body.classList.remove("overflow-hidden");
  userFormMsg.classList.add("hidden");
}
userModalClose.addEventListener("click", closeUserModal);
userCancelBtn.addEventListener("click", closeUserModal);
userModal.addEventListener("click", (e) => { if (e.target === userModal) closeUserModal(); });

// Esc close
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!orgModal.classList.contains("hidden")) closeOrgModal();
  if (!userModal.classList.contains("hidden")) closeUserModal();
});

async function showOrgDetail(orgId) {
  openOrgModal();
  orgModalTitle.textContent = "Memuat...";
  orgModalSub.textContent = "—";
  orgModalInfo.innerHTML = `<div class="rounded-2xl border bg-white p-4 text-sm text-slate-600">Memuat data...</div>`;
  orgModalIframe.src = "";
  orgModalOpenDoc.href = "#";

  try {
    const data = await apiPost({ action: "getOrg", id: orgId });
    if (!data.ok) {
      orgModalTitle.textContent = "Gagal memuat";
      orgModalSub.textContent = escapeHtml(data.error || "Error");
      orgModalInfo.innerHTML = `
        <div class="rounded-2xl border bg-rose-50 p-4 text-sm font-semibold text-rose-800 border-rose-200">
          ${escapeHtml(data.error || "Data tidak ditemukan")}
        </div>`;
      return;
    }

    const d = data.data || {};
    orgModalTitle.textContent = d.namaOrganisasi || "-";
    orgModalSub.textContent = `Status: ${d.status || "-"} • Diverifikasi oleh: ${d.verifiedBy || "-"} • ${formatDateId(d.verifiedAt)}`;

    const fileUrl = d.fileUrl ? String(d.fileUrl) : "";
    orgModalOpenDoc.href = fileUrl || "#";
    orgModalIframe.src = fileUrl || "";

    orgModalInfo.innerHTML = `
      <div class="grid gap-3">
        <div class="rounded-2xl border bg-white p-4">
          <p class="text-xs font-semibold text-slate-500">No. SK/Akta</p>
          <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.noSK || "-")}</p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">Jenis</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.jenis || "-")}</p>
          </div>
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">Tahun Berdiri</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.tahunBerdiri || "-")}</p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">Kecamatan</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.kecamatan || "-")}</p>
          </div>
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">Desa/Kelurahan</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.desa || "-")}</p>
          </div>
        </div>

        <div class="rounded-2xl border bg-white p-4">
          <p class="text-xs font-semibold text-slate-500">Alamat</p>
          <p class="mt-1 text-sm font-semibold text-slate-900 whitespace-pre-wrap">${escapeHtml(d.alamat || "-")}</p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">Ketua</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.ketua || "-")}</p>
          </div>
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">WhatsApp</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.whatsapp || "-")}</p>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">Laki-laki</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.jumlahLakiLaki || "-")}</p>
          </div>
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">Perempuan</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.jumlahPerempuan || "-")}</p>
          </div>
          <div class="rounded-2xl border bg-white p-4">
            <p class="text-xs font-semibold text-slate-500">Total</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">${escapeHtml(d.jumlahAnggota || "-")}</p>
          </div>
        </div>

        <div class="rounded-2xl border bg-white p-4">
          <p class="text-xs font-semibold text-slate-500">Program Kerja</p>
          <p class="mt-1 text-sm font-semibold text-slate-900 whitespace-pre-wrap">${escapeHtml(d.programKerja || "-")}</p>
        </div>
      </div>
    `;
  } catch (e) {
    orgModalTitle.textContent = "Koneksi bermasalah";
    orgModalSub.textContent = "—";
    orgModalInfo.innerHTML = `
      <div class="rounded-2xl border bg-rose-50 p-4 text-sm font-semibold text-rose-800 border-rose-200">
        Gagal memuat detail organisasi.
      </div>`;
  }
}

// ===== User management
function showFormMsg(ok, text) {
  userFormMsg.classList.remove("hidden");
  userFormMsg.textContent = text;
  userFormMsg.className = "rounded-2xl border px-4 py-3 text-sm font-semibold";
  if (ok) userFormMsg.classList.add("border-emerald-200","bg-emerald-50","text-emerald-800");
  else userFormMsg.classList.add("border-rose-200","bg-rose-50","text-rose-800");
}

function setUserModalMode(mode, user = null) {
  userForm.reset();
  userFormMsg.classList.add("hidden");

  if (mode === "add") {
    userModalBadge.textContent = "TAMBAH USER";
    userModalBadge.className = "inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800";
    userModalTitle.textContent = "Tambah User Baru";
    userModalDesc.textContent = "Buat akun admin/operator. Nama lengkap tampil sebagai verifikator.";
    userSubmitBtn.textContent = "Tambah User";

    userRowNumber.value = "";
    userUsername.readOnly = false;
    userUsername.classList.remove("bg-slate-100");
    userUsernameHint.classList.add("hidden");

    userStatus.value = "ACTIVE";
    userRole.value = "OPERATOR";
    userPassword.required = true;
    userPassword.value = "";
    userPassword.placeholder = "Password wajib diisi";
  }

  if (mode === "edit" && user) {
    userModalBadge.textContent = "EDIT USER";
    userModalBadge.className = "inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-800";
    userModalTitle.textContent = `Edit: ${user.username}`;
    userModalDesc.textContent = "Ubah role/status/nama. Password opsional.";
    userSubmitBtn.textContent = "Simpan Perubahan";

    userRowNumber.value = user._rowNumber;
    userUsername.value = user.username || "";
    userNamaLengkap.value = user.namaLengkap || "";
    userRole.value = (user.role || "OPERATOR").toUpperCase();
    userStatus.value = (user.status || "ACTIVE").toUpperCase();

    userUsername.readOnly = true;
    userUsername.classList.add("bg-slate-100");
    userUsernameHint.classList.remove("hidden");

    userPassword.required = false;
    userPassword.value = "";
    userPassword.placeholder = "Kosongkan jika tidak diubah";
  }

  openUserModal();
}

elOpenAddUserBtn.addEventListener("click", () => setUserModalMode("add"));

async function loadUsers() {
  const data = await apiPost({ action: "listUsers", token });
  if (!data.ok) {
    elUserTbody.innerHTML = `<tr><td colspan="5" class="px-5 py-7 text-rose-700 font-semibold">Gagal memuat user.</td></tr>`;
    return;
  }

  const users = data.users || [];
  if (users.length === 0) {
    elUserTbody.innerHTML = `<tr><td colspan="5" class="px-5 py-7 text-slate-500">Belum ada user.</td></tr>`;
    return;
  }

  elUserTbody.innerHTML = users.map(u => `
    <tr class="border-t">
      <td class="px-5 py-4 font-semibold text-slate-900">${escapeHtml(u.username)}</td>
      <td class="px-5 py-4">${escapeHtml(u.namaLengkap || "-")}</td>
      <td class="px-5 py-4">${escapeHtml(u.role || "-")}</td>
      <td class="px-5 py-4">${escapeHtml(u.status || "-")}</td>
      <td class="px-5 py-4">
        <div class="flex flex-wrap gap-2">
          <button class="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
            data-user-action="edit" data-row="${u._rowNumber}">
            Edit
          </button>
          <button class="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            data-user-action="delete" data-row="${u._rowNumber}" data-username="${escapeHtml(u.username)}">
            Hapus
          </button>
        </div>
      </td>
    </tr>
  `).join("");

  elUserTbody.querySelectorAll("button[data-user-action='edit']").forEach(btn => {
    btn.addEventListener("click", () => {
      const row = Number(btn.getAttribute("data-row"));
      const user = users.find(x => Number(x._rowNumber) === row);
      if (!user) return;
      setUserModalMode("edit", user);
    });
  });

  elUserTbody.querySelectorAll("button[data-user-action='delete']").forEach(btn => {
    btn.addEventListener("click", async () => {
      const row = Number(btn.getAttribute("data-row"));
      const uname = btn.getAttribute("data-username") || "";
      if (!confirm(`Yakin hapus user: ${uname}?`)) return;

      const resp = await apiPost({ action: "deleteUser", token, rowNumber: row });
      if (!resp.ok) alert(resp.error || "Gagal hapus user");

      await loadUsers();
      await loadOperatorCount();
    });
  });
}

// Submit user form
userForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const mode = userRowNumber.value ? "edit" : "add";
  const uname = userUsername.value.trim();
  const nama = userNamaLengkap.value.trim();
  const r = userRole.value;
  const st = userStatus.value;
  const pass = userPassword.value;

  if (!uname) return showFormMsg(false, "Username wajib diisi.");
  if (!nama) return showFormMsg(false, "Nama lengkap wajib diisi.");

  userSubmitBtn.disabled = true;
  userSubmitBtn.textContent = "Menyimpan...";

  try {
    if (mode === "add") {
      if (!pass) {
        showFormMsg(false, "Password wajib diisi untuk user baru.");
        return;
      }

      const resp = await apiPost({
        action: "addUser",
        token,
        username: uname,
        password: pass,
        role: r,
        namaLengkap: nama
      });

      if (!resp.ok) return showFormMsg(false, resp.error || "Gagal menambah user.");

      showFormMsg(true, "User berhasil ditambahkan.");
      await loadUsers();
      await loadOperatorCount();
      setTimeout(closeUserModal, 700);
    }

    if (mode === "edit") {
      const row = Number(userRowNumber.value);

      const payload = {
        action: "updateUser",
        token,
        rowNumber: row,
        role: r,
        status: st,
        namaLengkap: nama
      };

      if (pass && pass.trim()) payload.password = pass.trim();

      const resp = await apiPost(payload);
      if (!resp.ok) return showFormMsg(false, resp.error || "Gagal update user.");

      showFormMsg(true, "Perubahan user berhasil disimpan.");
      await loadUsers();
      await loadOperatorCount();
      setTimeout(closeUserModal, 700);
    }
  } catch (err) {
    console.error(err);
    showFormMsg(false, "Koneksi bermasalah.");
  } finally {
    userSubmitBtn.disabled = false;
    userSubmitBtn.textContent = (mode === "add") ? "Tambah User" : "Simpan Perubahan";
  }
});

// ===== KPI
async function loadStats() {
  const data = await apiPost({ action: "stats", token });
  if (!data.ok) return;

  elStatTotal.textContent = data.stats.total ?? 0;
  elStatPending.textContent = data.stats.pending ?? 0;
  elStatVerified.textContent = data.stats.verified ?? 0;
  elStatRejected.textContent = data.stats.rejected ?? 0;
}

async function loadOperatorCount() {
  const data = await apiPost({ action: "listUsers", token });
  if (!data.ok) {
    elStatOperator.textContent = "0";
    return;
  }

  const users = data.users || [];
  const activeOperators = users.filter(u =>
    String(u.role || "").toUpperCase() === "OPERATOR" &&
    String(u.status || "").toUpperCase() === "ACTIVE"
  );

  elStatOperator.textContent = activeOperators.length;
}

// ===== VERIFIED
async function loadVerified() {
  const data = await apiPost({ action: "listVerified" });
  if (!data.ok) {
    allVerified = [];
    renderVerifiedTable([]);
    renderChartAndRanking([]);
    renderInsights([]);
    return;
  }

  allVerified = data.rows || [];
  applyVerifiedFilters();
  renderChartAndRanking(allVerified);
  renderInsights(allVerified);
}

function applyVerifiedFilters() {
  const q = (elSearch?.value || "").toLowerCase().trim();
  const kec = (elFilterKec?.value || "").trim();

  let rows = allVerified;

  if (q) {
    rows = rows.filter(r =>
      String(r.namaOrganisasi || "").toLowerCase().includes(q) ||
      String(r.ketua || "").toLowerCase().includes(q) ||
      String(r.noSK || "").toLowerCase().includes(q)
    );
  }

  if (kec) rows = rows.filter(r => String(r.kecamatan || "").trim() === kec);

  renderVerifiedTable(rows);
}

function renderVerifiedTable(rows) {
  if (!rows || rows.length === 0) {
    elVerifiedTbody.innerHTML = `
      <tr><td colspan="6" class="px-5 py-7 text-slate-500">
        Tidak ada data untuk filter ini.
      </td></tr>`;
    return;
  }

  elVerifiedTbody.innerHTML = rows.map(r => {
    const id = r.id || "";
    const hasDoc = !!(r.fileUrl && String(r.fileUrl).trim());
    return `
      <tr class="border-t">
        <td class="px-5 py-4 font-semibold text-slate-900">${escapeHtml(r.namaOrganisasi)}</td>
        <td class="px-5 py-4">${escapeHtml(r.jenis)}</td>
        <td class="px-5 py-4">${escapeHtml(r.kecamatan)}</td>
        <td class="px-5 py-4">${escapeHtml(r.ketua)}</td>
        <td class="px-5 py-4">${escapeHtml(r.verifiedBy || "-")}</td>
        <td class="px-5 py-4">
          <div class="flex flex-wrap gap-2">
            <button class="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
              data-action="open" data-id="${escapeHtml(id)}">
              Detail
            </button>
            <button class="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              data-action="open" data-id="${escapeHtml(id)}" ${hasDoc ? "" : "disabled"}>
              Dokumen
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  elVerifiedTbody.querySelectorAll("button[data-action='open']").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      if (!id) return;
      await showOrgDetail(id);
    });
  });
}

function renderChartAndRanking(rows) {
  const counts = buildCountsPerKecamatan(rows);
  const labels = [...DAFTAR_KECAMATAN];
  const values = labels.map(k => counts[k]);

  if (chartCanvas) {
    const ctx = chartCanvas.getContext("2d");
    if (chartInstance) chartInstance.destroy();

    chartInstance = new Chart(ctx, {
      type: "bar",
      data: { labels, datasets: [{ label: "Jumlah Organisasi", data: values }] },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });
  }

  const arr = labels.map(k => ({ kecamatan: k, total: counts[k] }));
  arr.sort((a, b) => b.total - a.total);
  const max = Math.max(1, ...arr.map(x => x.total));

  elRankingList.innerHTML = arr.map((x, idx) => {
    const pct = Math.round((x.total / max) * 100);
    return `
      <div class="rounded-2xl border bg-white p-3">
        <div class="flex items-center justify-between">
          <p class="font-semibold text-slate-900">${idx + 1}. ${escapeHtml(x.kecamatan)}</p>
          <p class="text-sm font-extrabold text-slate-900">${x.total}</p>
        </div>
        <div class="mt-2 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div class="h-2 rounded-full bg-indigo-600" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }).join("");
}

// ===== INSIGHTS
function renderInsights(rows) {
  const counts = buildCountsPerKecamatan(rows);
  const labels = [...DAFTAR_KECAMATAN];

  const zeroKec = labels.filter(k => counts[k] === 0);
  const activeKec = labels.filter(k => counts[k] > 0);

  let topKec = "-";
  let topVal = 0;
  labels.forEach(k => {
    if (counts[k] > topVal) {
      topVal = counts[k];
      topKec = k;
    }
  });

  const coveragePct = Math.round((activeKec.length / labels.length) * 100);

  const rekom =
    zeroKec.length === labels.length
      ? "Belum ada data terverifikasi. Prioritaskan verifikasi pendaftaran masuk."
      : zeroKec.length > 0
        ? `Prioritaskan sosialisasi/pendataan pada: ${zeroKec.slice(0,3).join(", ")}${zeroKec.length > 3 ? " ..." : ""}`
        : "Seluruh kecamatan sudah memiliki minimal 1 organisasi terverifikasi.";

  insightBox.innerHTML = `
    <div class="rounded-xl bg-white border p-3">
      <p class="text-xs font-semibold text-slate-500">Kecamatan Terbanyak</p>
      <p class="mt-1 font-extrabold text-slate-900">${escapeHtml(topKec)} (${topVal})</p>
    </div>

    <div class="rounded-xl bg-white border p-3">
      <p class="text-xs font-semibold text-slate-500">Cakupan Wilayah Aktif</p>
      <p class="mt-1 font-extrabold text-slate-900">${activeKec.length} / ${labels.length} kecamatan (${coveragePct}%)</p>
    </div>

    <div class="rounded-xl bg-white border p-3">
      <p class="text-xs font-semibold text-slate-500">Kecamatan 0 Data</p>
      <p class="mt-1 font-extrabold text-slate-900">${zeroKec.length} kecamatan</p>
      <p class="text-xs text-slate-600 mt-1">${escapeHtml(zeroKec.slice(0,6).join(", ") || "-")}${zeroKec.length > 6 ? ", ..." : ""}</p>
    </div>

    <div class="rounded-xl bg-white border p-3">
      <p class="text-xs font-semibold text-slate-500">Rekomendasi Tindak Lanjut</p>
      <p class="mt-1 text-sm font-semibold text-slate-800">${escapeHtml(rekom)}</p>
    </div>
  `;
}

// ===== Events
elSearch?.addEventListener("input", applyVerifiedFilters);
elFilterKec?.addEventListener("change", applyVerifiedFilters);
elRefreshVerifiedBtn?.addEventListener("click", async () => {
  await loadVerified();
  setLastUpdate();
});

// ===== Export PDF Rekap Dashboard (Folio 8.5 x 13 in)
async function exportDashboardPDF() {
  try {
    elExportPdfBtn.disabled = true;
    elExportPdfBtn.textContent = "Menyiapkan PDF...";

    togglePdfMode(true);
    setNoPdfVisibility(true); // hide tabel2
    updatePdfHeaderMetaAndQr();

    await new Promise(r => setTimeout(r, 450));

    const canvas = await html2canvas(pdfArea, {
      scale: 1.35,
      useCORS: true,
      backgroundColor: "#ffffff"
    });

    // JPEG biar kecil
    const imgData = canvas.toDataURL("image/jpeg", 0.75);
    const { jsPDF } = window.jspdf;

    // 8.5 x 13 in => mm
    const pageW = 215.9;
    const pageH = 330.2;

    const pdf = new jsPDF({
      orientation: "p",
      unit: "mm",
      format: [pageW, pageH],
      compress: true
    });

    const imgProps = pdf.getImageProperties(imgData);
    const imgWidth = pageW;
    const imgHeight = (imgProps.height * imgWidth) / imgProps.width;

    let position = 0;
    let heightLeft = imgHeight;

    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight, undefined, "FAST");
    heightLeft -= pageH;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage([pageW, pageH], "p");
      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight, undefined, "FAST");
      heightLeft -= pageH;
    }

    const filename = `Rekap_Dashboard_SIPEMUDA_LUTIM_FOLIO_${new Date().toISOString().slice(0,10)}.pdf`;
    pdf.save(filename);

  } catch (e) {
    alert("Gagal export PDF. Coba ulang (atau cek koneksi/CDN).");
    console.error(e);
  } finally {
    setNoPdfVisibility(false);
    togglePdfMode(false);

    elExportPdfBtn.disabled = false;
    elExportPdfBtn.textContent = "Export PDF Rekap";
  }
}

elExportPdfBtn.addEventListener("click", exportDashboardPDF);

// ===== Init loaders
async function loadOperatorCount() {
  const data = await apiPost({ action: "listUsers", token });
  if (!data.ok) {
    elStatOperator.textContent = "0";
    return;
  }
  const users = data.users || [];
  const activeOperators = users.filter(u =>
    String(u.role || "").toUpperCase() === "OPERATOR" &&
    String(u.status || "").toUpperCase() === "ACTIVE"
  );
  elStatOperator.textContent = activeOperators.length;
}

async function init() {
  populateKecamatanFilter();
  setLastUpdate();
  togglePdfMode(false);

  await loadStats();
  await loadOperatorCount();
  await loadVerified();
  await loadUsers();
}

init();
