/***********************
 * SIPEMUDA LUTIM - FULL FINAL (Nama Lengkap Verifikator)
 ***********************/

const SPREADSHEET_ID = "1Ju75-tMYOgcCsb06LoTJu6z9U8UTSP7-havSTyXLzDs";
const SHEET_NAME = "Registrations";
const USERS_SHEET = "Users";

const FOLDER_ID = "15JFYj52OsNj4wRNFN097jFFigq3bLJqa";
const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2MB

/***********************
 * ENTRY
 ***********************/
function doGet() {
  return json_({ ok: true, message: "SIPEMUDA LUTIM API Running" });
}

function doPost(e) {
  try {
    const payload = parseJson_(e);
    const action = (payload.action || "").toLowerCase();

    // PUBLIC
    if (action === "register") return handleRegister_(payload);

    // public (legacy)
    if (action === "listverified") return handleListVerified_(payload);
    if (action === "getorg") return handleGetOrg_(payload); // VERIFIED only (legacy)

    // PUBLIC SAFE (NEW)
    if (action === "listverifiedpublic") return handleListVerifiedPublic_(payload);
    if (action === "getorgpublic") return handleGetOrgPublic_(payload);

    // AUTH
    if (action === "login") return handleLogin_(payload);

    // OPERATOR
    if (action === "listpending") return handleListPending_(payload);
    if (action === "verify") return handleVerify_(payload);
    if (action === "reject") return handleReject_(payload);

    // ADMIN
    if (action === "stats") return handleStats_(payload);
    if (action === "listusers") return handleListUsers_(payload);
    if (action === "adduser") return handleAddUser_(payload);
    if (action === "updateuser") return handleUpdateUser_(payload);
    if (action === "deleteuser") return handleDeleteUser_(payload);

    return json_({ ok: false, error: "Unknown action" });

  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/***********************
 * REGISTER (match header Registrations)
 ***********************/
function handleRegister_(payload) {

  const required = [
    "namaOrganisasi","jenis","noSK","kecamatan","desa","alamat",
    "tahunBerdiri","jumlahLakiLaki","jumlahPerempuan",
    "jumlahAnggota","programKerja",
    "ketua","whatsapp",
    "fileBase64","fileMimeType","fileOriginalName"
  ];

  for (const key of required) {
    if (!payload[key] || String(payload[key]).trim() === "") {
      return json_({ ok:false, error:"Field wajib kosong: "+key });
    }
  }

  if (payload.fileMimeType !== "application/pdf") {
    return json_({ ok:false, error:"Dokumen harus PDF" });
  }

  const bytes = Utilities.base64Decode(payload.fileBase64);
  if (bytes.length > MAX_FILE_BYTES) {
    return json_({ ok:false, error:"File melebihi 2MB" });
  }

  const createdAt = new Date();
  const id = generateId_();

  const safeName = sanitize_(payload.namaOrganisasi);
  const fileName = `SIPEMUDA_LUTIM_${safeName}_${createdAt.getFullYear()}.pdf`;

  const folder = DriveApp.getFolderById(FOLDER_ID);
  const blob = Utilities.newBlob(bytes, "application/pdf", fileName);
  const file = folder.createFile(blob);

  file.setName(fileName);
  // agar bisa dipreview iframe (internal modal)
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const fileId = file.getId();
  const fileUrl = `https://drive.google.com/file/d/${fileId}/preview`;

  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);

  sh.appendRow([
    id,                               // id
    createdAt,                        // createdAt
    payload.namaOrganisasi,           // namaOrganisasi
    payload.jenis,                    // jenis
    payload.noSK,                     // noSK
    payload.kecamatan,                // kecamatan
    payload.desa,                     // desa
    payload.alamat,                   // alamat
    payload.tahunBerdiri,             // tahunBerdiri
    payload.jumlahLakiLaki,           // jumlahLakiLaki
    payload.jumlahPerempuan,          // jumlahPerempuan
    payload.jumlahAnggota,            // jumlahAnggota
    payload.programKerja,             // programKerja
    payload.ketua,                    // ketua
    payload.whatsapp,                 // whatsapp
    payload.email || "",              // email
    fileName,                         // fileName
    fileId,                           // fileId
    fileUrl,                          // fileUrl
    "PENDING",                        // status
    "",                               // verifiedAt
    "",                               // verifiedBy (nama)
    ""                                // catatan
  ]);

  return json_({ ok:true, id, status:"PENDING", fileUrl });
}

/***********************
 * PUBLIC - LIST VERIFIED (legacy: full fields)
 ***********************/
function handleListVerified_() {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return json_({ ok: true, rows: [] });

  const header = values[0].map(h => String(h).trim());
  const idxStatus = header.indexOf("status");

  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const status = String(values[i][idxStatus] || "").toUpperCase();
    if (status !== "VERIFIED") continue;

    const obj = {};
    header.forEach((h, j) => (obj[h] = values[i][j]));
    rows.push(obj);
  }

  return json_({ ok: true, rows });
}

/***********************
 * PUBLIC SAFE - LIST VERIFIED (NO fileUrl/wa/email/alamat)
 ***********************/
function handleListVerifiedPublic_() {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return json_({ ok: true, rows: [] });

  const header = values[0].map(h => String(h).trim());
  const idxStatus = header.indexOf("status");

  // ambil hanya field aman
  const SAFE_FIELDS = [
    "id","createdAt","namaOrganisasi","jenis","noSK","kecamatan","desa",
    "tahunBerdiri","jumlahAnggota","programKerja",
    "status","verifiedAt","verifiedBy"
  ];

  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const status = String(values[i][idxStatus] || "").toUpperCase();
    if (status !== "VERIFIED") continue;

    const objAll = {};
    header.forEach((h, j) => (objAll[h] = values[i][j]));

    const safe = {};
    SAFE_FIELDS.forEach(k => safe[k] = objAll[k]);
    rows.push(safe);
  }

  return json_({ ok: true, rows });
}

/***********************
 * PUBLIC - GET ORG DETAIL (legacy: full fields, VERIFIED only)
 ***********************/
function handleGetOrg_(payload) {
  const id = String(payload.id || "").trim();
  if (!id) return json_({ ok: false, error: "id wajib" });

  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return json_({ ok: false, error: "Data kosong" });

  const header = values[0].map(h => String(h).trim());
  const idxId = header.indexOf("id");
  const idxStatus = header.indexOf("status");

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idxId] || "").trim() === id) {
      const status = String(values[i][idxStatus] || "").toUpperCase();
      if (status !== "VERIFIED") return json_({ ok: false, error: "Data belum terverifikasi" });

      const obj = {};
      header.forEach((h, j) => (obj[h] = values[i][j]));
      return json_({ ok: true, data: obj });
    }
  }

  return json_({ ok: false, error: "Data tidak ditemukan" });
}

/***********************
 * PUBLIC SAFE - GET ORG DETAIL (NO fileUrl/wa/email/alamat)
 ***********************/
function handleGetOrgPublic_(payload) {
  const id = String(payload.id || "").trim();
  if (!id) return json_({ ok: false, error: "id wajib" });

  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return json_({ ok: false, error: "Data kosong" });

  const header = values[0].map(h => String(h).trim());
  const idxId = header.indexOf("id");
  const idxStatus = header.indexOf("status");

  const SAFE_FIELDS = [
    "id","createdAt","namaOrganisasi","jenis","noSK","kecamatan","desa",
    "tahunBerdiri","jumlahAnggota","programKerja",
    "status","verifiedAt","verifiedBy"
  ];

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idxId] || "").trim() === id) {
      const status = String(values[i][idxStatus] || "").toUpperCase();
      if (status !== "VERIFIED") return json_({ ok: false, error: "Data belum terverifikasi" });

      const objAll = {};
      header.forEach((h, j) => (objAll[h] = values[i][j]));

      const safe = {};
      SAFE_FIELDS.forEach(k => safe[k] = objAll[k]);

      return json_({ ok: true, data: safe });
    }
  }

  return json_({ ok: false, error: "Data tidak ditemukan" });
}

/***********************
 * LOGIN
 ***********************/
function handleLogin_(payload){
  const username = String(payload.username || "").trim();
  const password = String(payload.password || "").trim();

  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(USERS_SHEET);
  const data = sh.getDataRange().getValues();
  const header = data[0].map(h => String(h).trim());

  const idxUser = header.indexOf("username");
  const idxPass = header.indexOf("password");
  const idxRole = header.indexOf("role");
  const idxStatus = header.indexOf("status");

  for(let i=1;i<data.length;i++){
    const row = data[i];
    if(row[idxUser]==username &&
       row[idxPass]==password &&
       String(row[idxStatus]).toUpperCase()=="ACTIVE"){

      const role = String(row[idxRole]).toUpperCase();
      const token = createToken_(username,role);
      return json_({ ok:true, token, username, role });
    }
  }

  return json_({ ok:false, error:"Login gagal" });
}

/***********************
 * OPERATOR
 ***********************/
function handleListPending_(payload){
  requireAuth_(payload,"OPERATOR");

  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const values = sh.getDataRange().getValues();
  const header = values[0];
  const idxStatus = header.indexOf("status");

  const rows=[];
  for(let i=1;i<values.length;i++){
    if(String(values[i][idxStatus]).toUpperCase()=="PENDING"){
      const obj={};
      header.forEach((h,j)=>obj[h]=values[i][j]);
      obj._rowNumber=i+1;
      rows.push(obj);
    }
  }

  return json_({ ok:true, rows });
}

function handleVerify_(payload){
  const auth=requireAuth_(payload,"OPERATOR");
  const displayName = getUserDisplayName_(auth.username) || auth.username;
  return updateStatus_(payload.rowNumber,"VERIFIED",displayName,"");
}

function handleReject_(payload){
  const auth=requireAuth_(payload,"OPERATOR");
  const displayName = getUserDisplayName_(auth.username) || auth.username;
  return updateStatus_(payload.rowNumber,"REJECTED",displayName,payload.reason||"");
}

/***********************
 * Save verifiedBy as namaLengkap (preferred)
 ***********************/
function getUserDisplayName_(username) {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(USERS_SHEET);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return "";

  const header = values[0].map(h => String(h).trim());
  const idxUser = header.indexOf("username");
  const idxNama = header.indexOf("namaLengkap");
  const idxStatus = header.indexOf("status");

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[idxUser] || "").trim() === username &&
        String(row[idxStatus] || "").toUpperCase() === "ACTIVE") {
      if (idxNama >= 0) {
        return String(row[idxNama] || "").trim();
      }
      return "";
    }
  }
  return "";
}

function updateStatus_(rowNumber,status,verifiedBy,reason){
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const header = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(h => String(h).trim());

  const colStatus = header.indexOf("status")+1;
  const colVerifiedAt = header.indexOf("verifiedAt")+1;
  const colVerifiedBy = header.indexOf("verifiedBy")+1;
  const colCatatan = header.indexOf("catatan")+1;

  sh.getRange(rowNumber,colStatus).setValue(status);
  if(colVerifiedAt>0) sh.getRange(rowNumber,colVerifiedAt).setValue(new Date());
  if(colVerifiedBy>0) sh.getRange(rowNumber,colVerifiedBy).setValue(verifiedBy);
  if(colCatatan>0 && reason) sh.getRange(rowNumber,colCatatan).setValue(reason);

  return json_({ ok:true });
}

/***********************
 * ADMIN
 ***********************/
function handleStats_(payload){
  requireAuth_(payload,"ADMIN");

  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  const values = sh.getDataRange().getValues();
  const header = values[0];
  const idxStatus = header.indexOf("status");

  let pending=0,verified=0,rejected=0;
  for(let i=1;i<values.length;i++){
    const s=String(values[i][idxStatus]).toUpperCase();
    if(s=="PENDING") pending++;
    if(s=="VERIFIED") verified++;
    if(s=="REJECTED") rejected++;
  }

  return json_({ ok:true, stats:{ total: values.length-1, pending, verified, rejected }});
}

function handleListUsers_(payload){
  requireAuth_(payload,"ADMIN");

  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(USERS_SHEET);
  const values = sh.getDataRange().getValues();
  const header = values[0];

  const users=[];
  for(let i=1;i<values.length;i++){
    const obj={};
    header.forEach((h,j)=>obj[h]=values[i][j]);
    obj._rowNumber=i+1;
    users.push(obj);
  }

  return json_({ ok:true, users });
}

function handleAddUser_(payload){
  requireAuth_(payload,"ADMIN");
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(USERS_SHEET);
  const header = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
  const hasNama = header.indexOf("namaLengkap") >= 0;

  if (hasNama) {
    sh.appendRow([payload.username, payload.password, payload.role, "ACTIVE", payload.namaLengkap || ""]);
  } else {
    sh.appendRow([payload.username, payload.password, payload.role, "ACTIVE"]);
  }

  return json_({ ok:true });
}

function handleUpdateUser_(payload){
  requireAuth_(payload,"ADMIN");

  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(USERS_SHEET);
  const header = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(h => String(h).trim());

  const colPass = header.indexOf("password")+1;
  const colRole = header.indexOf("role")+1;
  const colStatus = header.indexOf("status")+1;
  const colNama = header.indexOf("namaLengkap")+1;

  if(payload.password) sh.getRange(payload.rowNumber,colPass).setValue(payload.password);
  if(payload.role) sh.getRange(payload.rowNumber,colRole).setValue(payload.role);
  if(payload.status) sh.getRange(payload.rowNumber,colStatus).setValue(payload.status);
  if(colNama>0 && payload.namaLengkap !== undefined) sh.getRange(payload.rowNumber,colNama).setValue(payload.namaLengkap);

  return json_({ ok:true });
}

function handleDeleteUser_(payload){
  requireAuth_(payload,"ADMIN");
  SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(USERS_SHEET).deleteRow(payload.rowNumber);
  return json_({ ok:true });
}

/***********************
 * AUTH
 ***********************/
function createToken_(username,role){
  const exp=Date.now()+12*60*60*1000;
  const raw=`${username}|${role}|${exp}|${Utilities.getUuid()}`;
  return Utilities.base64EncodeWebSafe(raw);
}

function requireAuth_(payload,requiredRole){
  const decoded=Utilities.newBlob(
    Utilities.base64DecodeWebSafe(payload.token)
  ).getDataAsString();

  const parts=decoded.split("|");
  const role=parts[1];
  const exp=Number(parts[2]);

  if(Date.now()>exp) throw new Error("Token expired");
  if(requiredRole && role!=requiredRole) throw new Error("Forbidden");

  return { username:parts[0], role };
}

/***********************
 * HELPERS
 ***********************/
function parseJson_(e){
  return JSON.parse(e.postData.contents);
}

function json_(obj){
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function generateId_(){
  return "OKP-"+Date.now();
}

function sanitize_(s){
  return String(s)
    .replace(/\s+/g,"_")
    .replace(/[^a-zA-Z0-9_]/g,"")
    .slice(0,60);
}
