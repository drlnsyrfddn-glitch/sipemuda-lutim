const BASE_URL =
  "https://script.google.com/macros/s/AKfycbx39zYDkWJOAdM3jHsalXlee3ZQt4C0a8u0ifeFIpAPmE0phICPNau89SuH6FfnoUx5oA/exec";

const cards = document.getElementById("cards");
const infoBar = document.getElementById("infoBar");
const refreshBtn = document.getElementById("refreshBtn");

const searchInput = document.getElementById("searchInput");
const filterKec = document.getElementById("filterKec");
const filterJenis = document.getElementById("filterJenis");
const sortBy = document.getElementById("sortBy");

const statTotal = document.getElementById("statTotal");
const statUpdated = document.getElementById("statUpdated");

// pager
const pager = document.getElementById("pager");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const pagerRange = document.getElementById("pagerRange");
const pagerTotal = document.getElementById("pagerTotal");
const pageNowEl = document.getElementById("pageNow");
const pageMaxEl = document.getElementById("pageMax");

// LUTIM fixed
const DAFTAR_KECAMATAN = [
  "Angkona","Burau","Kalaena","Malili","Mangkutana","Nuha",
  "Tomoni","Tomoni Timur","Towuti","Wotu","Wasuponda"
];

let allRows = [];
let viewRows = [];

let page = 1;
const PAGE_SIZE = 12;

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

function showInfo(text, ok = true) {
  infoBar.textContent = text;
  infoBar.classList.remove("hidden");
  infoBar.className = "mt-4 rounded-2xl border px-4 py-3 text-sm font-semibold";
  if (ok) infoBar.classList.add("border-emerald-200","bg-emerald-50","text-emerald-800");
  else infoBar.classList.add("border-rose-200","bg-rose-50","text-rose-800");
}

async function apiPost(payload) {
  const res = await fetch(BASE_URL, { method: "POST", body: JSON.stringify(payload) });
  const text = await res.text();
  return JSON.parse(text);
}

function populateKecamatan() {
  filterKec.innerHTML = `<option value="">Semua Kecamatan</option>` +
    DAFTAR_KECAMATAN.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join("");
}

function populateJenis(rows) {
  const set = new Set();
  rows.forEach(r => {
    const j = String(r.jenis || "").trim();
    if (j) set.add(j);
  });
  const arr = Array.from(set).sort((a,b)=>a.localeCompare(b,"id"));
  filterJenis.innerHTML =
    `<option value="">Semua Jenis</option>` +
    arr.map(j => `<option value="${escapeHtml(j)}">${escapeHtml(j)}</option>`).join("");
}

function fmtDateId(value) {
  if (!value) return "—";
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString("id-ID", { day:"2-digit", month:"long", year:"numeric" });
  } catch {
    return String(value);
  }
}

function applyFilters() {
  const q = (searchInput.value || "").toLowerCase().trim();
  const kec = (filterKec.value || "").trim();
  const jenis = (filterJenis.value || "").trim();
  const sort = sortBy.value;

  viewRows = allRows.filter(r => {
    if (q) {
      const hay = [
        r.namaOrganisasi, r.noSK, r.kecamatan, r.jenis
      ].map(x => String(x || "").toLowerCase()).join(" | ");
      if (!hay.includes(q)) return false;
    }
    if (kec && String(r.kecamatan || "").trim() !== kec) return false;
    if (jenis && String(r.jenis || "").trim() !== jenis) return false;
    return true;
  });

  if (sort === "name") {
    viewRows.sort((a,b)=>String(a.namaOrganisasi||"").localeCompare(String(b.namaOrganisasi||""),"id"));
  } else if (sort === "kecamatan") {
    viewRows.sort((a,b)=>String(a.kecamatan||"").localeCompare(String(b.kecamatan||""),"id"));
  } else {
    viewRows.sort((a,b)=>{
      const ad = new Date(a.verifiedAt || a.createdAt || 0).getTime();
      const bd = new Date(b.verifiedAt || b.createdAt || 0).getTime();
      return (bd||0) - (ad||0);
    });
  }

  page = 1;
  renderPage();
  showInfo(`Menampilkan ${viewRows.length} organisasi terverifikasi.`, true);
}

function renderPage() {
  const total = viewRows.length;
  statTotal.textContent = total;

  if (!total) {
    cards.innerHTML = `
      <div class="rounded-2xl border bg-slate-50 p-5 text-sm text-slate-600">
        Tidak ada data yang cocok dengan filter.
      </div>
    `;
    pager.classList.add("hidden");
    return;
  }

  const maxPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (page > maxPage) page = maxPage;

  const start = (page - 1) * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, total);
  const slice = viewRows.slice(start, end);

  cards.innerHTML = slice.map(r => {
    const nama = escapeHtml(r.namaOrganisasi || "-");
    const noSK = escapeHtml(r.noSK || "-");
    const kec = escapeHtml(r.kecamatan || "-");
    const desa = escapeHtml(r.desa || "-");
    const jenis = escapeHtml(r.jenis || "-");
    const tahun = escapeHtml(r.tahunBerdiri || "-");
    const totalAnggota = escapeHtml(r.jumlahAnggota || "-");
    const verifiedBy = escapeHtml(r.verifiedBy || "-");
    const verifiedAt = fmtDateId(r.verifiedAt);

    return `
      <div class="rounded-3xl border bg-white p-5 shadow-sm hover:shadow-md transition">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs font-semibold text-slate-500">Nama Organisasi</p>
            <h3 class="mt-1 font-extrabold text-slate-900 truncate">${nama}</h3>
            <p class="mt-1 text-xs text-slate-600">
              <span class="font-semibold">No. SK/Akta:</span> ${noSK}
            </p>
          </div>

          <span class="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
            VERIFIED
          </span>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div class="rounded-2xl border bg-slate-50 p-3">
            <p class="text-xs font-semibold text-slate-500">Kecamatan</p>
            <p class="mt-1 font-semibold text-slate-900">${kec}</p>
          </div>
          <div class="rounded-2xl border bg-slate-50 p-3">
            <p class="text-xs font-semibold text-slate-500">Desa/Kelurahan</p>
            <p class="mt-1 font-semibold text-slate-900">${desa}</p>
          </div>
          <div class="rounded-2xl border bg-slate-50 p-3">
            <p class="text-xs font-semibold text-slate-500">Jenis</p>
            <p class="mt-1 font-semibold text-slate-900">${jenis}</p>
          </div>
          <div class="rounded-2xl border bg-slate-50 p-3">
            <p class="text-xs font-semibold text-slate-500">Tahun</p>
            <p class="mt-1 font-semibold text-slate-900">${tahun}</p>
          </div>
        </div>

        <div class="mt-3 text-xs text-slate-600">
          <p><span class="font-semibold">Anggota:</span> ${totalAnggota}</p>
          <p class="mt-1"><span class="font-semibold">Diverifikasi:</span> ${verifiedBy} • ${escapeHtml(verifiedAt)}</p>
        </div>

        <div class="mt-4 flex items-center justify-between">
          <a class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-extrabold text-white hover:bg-indigo-700"
             href="organisasi-detail.html?id=${encodeURIComponent(r.id)}">
            Detail
          </a>

          <a class="text-sm font-semibold text-slate-600 hover:underline"
             href="mailto:disparmudora@luwutimurkab.go.id?subject=Koreksi%20Data%20SIPEMUDA%20LUTIM&body=Halo%20Disparpora,%20saya%20ingin%20mengajukan%20koreksi%20data%20untuk%20organisasi:%20${encodeURIComponent(r.namaOrganisasi||"")}%0AKecamatan:%20${encodeURIComponent(r.kecamatan||"")}%0ANo.%20SK/Akta:%20${encodeURIComponent(r.noSK||"")}%0A%0ATerima%20kasih."
             class="rounded-xl border bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            Ajukan Koreksi
          </a>
        </div>
      </div>
    `;
  }).join("");

  // pager
  pager.classList.remove("hidden");
  pagerTotal.textContent = total;
  pagerRange.textContent = `${start + 1}–${end}`;
  pageNowEl.textContent = page;
  pageMaxEl.textContent = maxPage;

  prevBtn.disabled = page <= 1;
  nextBtn.disabled = page >= maxPage;
}

async function load() {
  try {
    cards.innerHTML = `<div class="rounded-2xl border bg-slate-50 p-5 text-sm text-slate-600">Memuat data...</div>`;
    showInfo("Memuat data organisasi terverifikasi...", true);

    // PENTING: pakai endpoint publik yang aman
    const data = await apiPost({ action: "listVerifiedPublic" });

    if (!data.ok) {
      cards.innerHTML = `<div class="rounded-2xl border bg-rose-50 p-5 text-sm text-rose-700 font-semibold">Gagal memuat data.</div>`;
      return showInfo(data.error || "Gagal memuat data.", false);
    }

    allRows = data.rows || [];
    statUpdated.textContent = new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });

    populateKecamatan();
    populateJenis(allRows);

    applyFilters();

  } catch (e) {
    console.error(e);
    showInfo("Koneksi bermasalah.", false);
    cards.innerHTML = `<div class="rounded-2xl border bg-rose-50 p-5 text-sm text-rose-700 font-semibold">Koneksi bermasalah.</div>`;
  }
}

refreshBtn?.addEventListener("click", load);
searchInput?.addEventListener("input", applyFilters);
filterKec?.addEventListener("change", applyFilters);
filterJenis?.addEventListener("change", applyFilters);
sortBy?.addEventListener("change", applyFilters);

prevBtn?.addEventListener("click", () => { page = Math.max(1, page - 1); renderPage(); });
nextBtn?.addEventListener("click", () => { page = page + 1; renderPage(); });

load();
