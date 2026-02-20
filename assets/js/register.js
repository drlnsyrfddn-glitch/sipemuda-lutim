const BASE_URL =
  "https://script.google.com/macros/s/AKfycbx39zYDkWJOAdM3jHsalXlee3ZQt4C0a8u0ifeFIpAPmE0phICPNau89SuH6FfnoUx5oA/exec";

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2MB

const form = document.getElementById("registerForm");
const loadingEl = document.getElementById("loading");
const fileInput = document.getElementById("dokumen");

// ===== WOW MODAL ELEMENTS =====
const toastWrap = document.getElementById("toastWrap");
const toastClose = document.getElementById("toastClose");
const toastTitle = document.getElementById("toastTitle");
const toastDesc = document.getElementById("toastDesc");
const toastLink = document.getElementById("toastLink");
const toastOpen = document.getElementById("toastOpen");
const toastCopy = document.getElementById("toastCopy");

function setLoading(isLoading, text) {
  if (!loadingEl) return;
  loadingEl.textContent = text || "Mengirim data... mohon tunggu.";
  loadingEl.classList.toggle("hidden", !isLoading);
}

function openToast({ title, desc, url }) {
  if (!toastWrap) {
    // fallback
    alert(`${title}\n${desc}\n${url || ""}`);
    return;
  }

  toastTitle.textContent = title || "Berhasil";
  toastDesc.textContent = desc || "";
  toastLink.textContent = url || "-";
  toastOpen.href = url || "#";

  toastWrap.classList.remove("hidden");
  document.body.classList.add("overflow-hidden");
}

function closeToast() {
  if (!toastWrap) return;
  toastWrap.classList.add("hidden");
  document.body.classList.remove("overflow-hidden");
}

toastClose?.addEventListener("click", closeToast);
toastWrap?.addEventListener("click", (e) => {
  if (e.target === toastWrap) closeToast();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && toastWrap && !toastWrap.classList.contains("hidden")) closeToast();
});

toastCopy?.addEventListener("click", async () => {
  try {
    const text = toastLink?.textContent || "";
    if (!text || text === "-") return;
    await navigator.clipboard.writeText(text);
    toastCopy.textContent = "Tersalin ✓";
    setTimeout(() => (toastCopy.textContent = "Salin Link"), 1200);
  } catch {
    // fallback
    prompt("Salin link ini:", toastLink.textContent);
  }
});

function toInt(value) {
  const n = parseInt(String(value || "").replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}

function normalizePhone(value) {
  return String(value || "").trim().replace(/\s+/g, "");
}

function getVal(name) {
  const el = form?.querySelector(`[name="${name}"]`);
  return el ? String(el.value || "").trim() : "";
}

function validatePdf(file) {
  if (!file) return "Dokumen PDF wajib diupload.";
  if (file.type !== "application/pdf") return "Dokumen harus PDF.";
  if (file.size > MAX_FILE_BYTES) return "Ukuran file melebihi 2MB.";
  return "";
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.onload = () => {
      const result = reader.result; // data:application/pdf;base64,xxxx
      const base64 = String(result).split(",")[1] || "";
      resolve(base64);
    };
    reader.readAsDataURL(file);
  });
}

form?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const namaOrganisasi = getVal("namaOrganisasi");
  const jenis = getVal("jenis");
  const noSK = getVal("noSK");
  const kecamatan = getVal("kecamatan");
  const desa = getVal("desa");
  const alamat = getVal("alamat");
  const tahunBerdiri = getVal("tahunBerdiri");
  const ketua = getVal("ketua");
  const whatsapp = normalizePhone(getVal("whatsapp"));
  const email = getVal("email");
  const programKerja = getVal("programKerja");

  const jumlahLakiLaki = toInt(getVal("jumlahLakiLaki"));
  const jumlahPerempuan = toInt(getVal("jumlahPerempuan"));
  const jumlahAnggota = jumlahLakiLaki + jumlahPerempuan;

  const file = fileInput?.files?.[0];

  if (!namaOrganisasi) return openToast({ title: "Gagal", desc: "Nama organisasi wajib diisi." });
  if (!jenis) return openToast({ title: "Gagal", desc: "Jenis organisasi wajib dipilih." });
  if (!noSK) return openToast({ title: "Gagal", desc: "No. SK/Akta wajib diisi." });
  if (!kecamatan) return openToast({ title: "Gagal", desc: "Kecamatan wajib dipilih." });
  if (!desa) return openToast({ title: "Gagal", desc: "Desa/Kelurahan wajib diisi." });
  if (!alamat) return openToast({ title: "Gagal", desc: "Alamat wajib diisi." });
  if (!tahunBerdiri) return openToast({ title: "Gagal", desc: "Tahun berdiri wajib diisi." });
  if (!ketua) return openToast({ title: "Gagal", desc: "Nama ketua wajib diisi." });
  if (!whatsapp) return openToast({ title: "Gagal", desc: "Nomor WhatsApp wajib diisi." });
  if (!programKerja) return openToast({ title: "Gagal", desc: "Program kerja wajib diisi." });

  if (jumlahAnggota <= 0) return openToast({ title: "Gagal", desc: "Total anggota harus lebih dari 0." });

  const fileErr = validatePdf(file);
  if (fileErr) return openToast({ title: "Gagal", desc: fileErr });

  try {
    setLoading(true, "Mengunggah dokumen & menyimpan data...");

    const fileBase64 = await readFileAsBase64(file);

    const payload = {
      action: "register",
      namaOrganisasi,
      jenis,
      noSK,
      kecamatan,
      desa,
      alamat,
      tahunBerdiri,
      jumlahLakiLaki,
      jumlahPerempuan,
      jumlahAnggota,
      programKerja,
      ketua,
      whatsapp,
      email,
      fileBase64,
      fileMimeType: file.type,
      fileOriginalName: file.name
    };

    const res = await fetch(BASE_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });

    const text = await res.text();
    const data = JSON.parse(text);

    if (!data.ok) throw new Error(data.error || "Gagal menyimpan data.");

    form.reset();
    setLoading(false);

    openToast({
      title: "Pendaftaran berhasil",
      desc: "Status: PENDING. Data akan diverifikasi operator.",
      url: data.fileUrl || ""
    });

  } catch (err) {
    console.error(err);
    setLoading(false);
    openToast({
      title: "Gagal mengirim",
      desc: err.message || String(err)
    });
  }
});
