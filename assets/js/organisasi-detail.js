const BASE_URL =
  "https://script.google.com/macros/s/AKfycbx39zYDkWJOAdM3jHsalXlee3ZQt4C0a8u0ifeFIpAPmE0phICPNau89SuH6FfnoUx5oA/exec";

const topEl = document.getElementById("top");
const ctaEmailDetail = document.getElementById("ctaEmailDetail");

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

function getIdFromQuery() {
  const url = new URL(window.location.href);
  return url.searchParams.get("id") || "";
}

async function apiPost(payload) {
  const res = await fetch(BASE_URL, { method: "POST", body: JSON.stringify(payload) });
  const text = await res.text();
  return JSON.parse(text);
}

function formatDateId(value) {
  if (!value) return "—";
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString("id-ID", { day:"2-digit", month:"long", year:"numeric" });
  } catch {
    return String(value);
  }
}

function card(label, value) {
  const v = (value === null || value === undefined || value === "") ? "-" : value;
  return `
    <div class="rounded-2xl border bg-white p-4">
      <p class="text-xs font-semibold text-slate-500">${escapeHtml(label)}</p>
      <p class="mt-1 text-sm font-semibold text-slate-900 whitespace-pre-wrap">${escapeHtml(v)}</p>
    </div>
  `;
}

async function load() {
  const id = getIdFromQuery();
  if (!id) {
    topEl.innerHTML = `<p class="text-rose-700 font-semibold">ID tidak valid.</p>`;
    return;
  }

  topEl.innerHTML = `<p class="text-slate-500">Memuat detail...</p>`;

  try {
    // PENTING: pakai endpoint publik yang aman
    const data = await apiPost({ action: "getOrgPublic", id });

    if (!data.ok) {
      topEl.innerHTML = `
        <div class="rounded-3xl border bg-white p-6">
          <p class="text-rose-700 font-semibold">${escapeHtml(data.error || "Data tidak ditemukan")}</p>
          <a href="organisasi.html"
             class="mt-4 inline-flex rounded-xl border bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            ← Kembali ke daftar
          </a>
        </div>
      `;
      return;
    }

    const d = data.data || {};

    const verifiedBy = d.verifiedBy ? String(d.verifiedBy) : "-";
    const verifiedAt = d.verifiedAt ? formatDateId(d.verifiedAt) : "—";

    // set email body for koreksi
    const mailBody =
      `Halo Disparpora,%0A%0A` +
      `Saya ingin mengajukan koreksi data organisasi terverifikasi berikut:%0A` +
      `Nama Organisasi: ${encodeURIComponent(d.namaOrganisasi || "")}%0A` +
      `Kecamatan: ${encodeURIComponent(d.kecamatan || "")}%0A` +
      `No. SK/Akta: ${encodeURIComponent(d.noSK || "")}%0A%0A` +
      `Catatan Koreksi:%0A- ...%0A%0A` +
      `Terima kasih.`;

    ctaEmailDetail.href =
      `mailto:disparmudora@luwutimurkab.go.id?subject=Koreksi%20Data%20SIPEMUDA%20LUTIM&body=${mailBody}`;

    topEl.innerHTML = `
      <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div class="min-w-0">
          <p class="text-xs font-semibold text-slate-500">Organisasi Terverifikasi</p>
          <h2 class="mt-1 text-2xl md:text-3xl font-extrabold text-slate-900 truncate">
            ${escapeHtml(d.namaOrganisasi || "-")}
          </h2>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
              VERIFIED
            </span>
            <span class="inline-flex items-center rounded-full border bg-white px-3 py-1 text-xs font-semibold text-slate-700">
              Diverifikasi oleh: <b class="ml-1">${escapeHtml(verifiedBy)}</b>
            </span>
            <span class="inline-flex items-center rounded-full border bg-white px-3 py-1 text-xs font-semibold text-slate-700">
              Tanggal: <b class="ml-1">${escapeHtml(verifiedAt)}</b>
            </span>
          </div>

          ${d.noSK ? `
            <p class="mt-3 text-sm text-slate-600">
              <span class="font-semibold">No. SK/Akta:</span> ${escapeHtml(d.noSK)}
            </p>` : ""}
        </div>

        <div class="flex flex-wrap gap-2">
          <a href="organisasi.html"
             class="rounded-xl border bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            ← Kembali
          </a>
        </div>
      </div>

      <div class="mt-6 grid gap-4 md:grid-cols-2">
        ${card("Jenis", d.jenis)}
        ${card("Kecamatan", d.kecamatan)}
        ${card("Desa/Kelurahan", d.desa)}
        ${card("Tahun Berdiri", d.tahunBerdiri)}
        ${card("Total Anggota", d.jumlahAnggota)}
        ${card("Program Kerja", d.programKerja)}
      </div>

      <div class="mt-6 rounded-2xl border bg-slate-50 p-4">
        <p class="text-sm font-extrabold text-slate-900">Catatan Keamanan</p>
        <p class="mt-1 text-sm text-slate-600">
          Informasi kontak, alamat detail, dan dokumen pendukung tidak ditampilkan pada halaman publik.
        </p>
      </div>
    `;

  } catch (e) {
    console.error(e);
    topEl.innerHTML = `
      <div class="rounded-3xl border bg-white p-6">
        <p class="text-rose-700 font-semibold">Koneksi bermasalah.</p>
        <a href="organisasi.html"
           class="mt-4 inline-flex rounded-xl border bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
          ← Kembali ke daftar
        </a>
      </div>
    `;
  }
}

load();
