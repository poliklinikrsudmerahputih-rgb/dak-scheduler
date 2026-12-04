import { cookies } from "next/headers";
import { parseSessionValue } from "@/lib/session";
import { getVerifiedSession } from "@/lib/verified-session";

const textLimits = {
  no_rm: 80,
  nama_pasien: 200,
  tanggal_lahir: 10,
  alamat: 1000,
  unit_asal: 160,
  unit_tujuan: 160,
  dokter_pengirim: 200,
  petugas_tujuan: 200,
  nama_perawat: 160,
  nama_perawat_penerima: 160,
  tanggal: 10,
  diagnosis: 2000,
  keluhan: 2000,
  gcs_e: 2,
  gcs_m: 2,
  gcs_v: 2,
  tensi: 40,
  nadi: 40,
  suhu: 40,
  rr: 40,
  spo2: 40,
  alergi: 1000,
  radiologi_detail: 500,
  fisioterapi_detail: 500,
  hemodialisa_detail: 500,
  kegawatdaruratan_detail: 500,
  tindakan_lain_detail: 500,
  alat_lain: 500,
  catatan_tambahan: 3000,
};

const booleanFields = [
  "tindakan_radiologi",
  "tindakan_fisioterapi",
  "tindakan_hemodialisa",
  "tindakan_kegawatdaruratan",
  "tindakan_lain",
  "alat_infus",
  "alat_drainage",
  "alat_nasal_canul",
  "alat_spalk",
  "alat_ngt",
];
const maxSignatureDataUrlLength = 200_000;
const signatureDataUrlPattern = /^data:image\/png;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;
const digitalSignatureRoles = [
  {
    nameField: "nama_perawat",
    signatureField: "ttd_perawat",
    confirmationField: "konfirmasi_perawat",
    roleName: "petugas yang menyerahkan",
  },
  {
    nameField: "nama_perawat_penerima",
    signatureField: "ttd_perawat_penerima",
    confirmationField: "konfirmasi_perawat_penerima",
    roleName: "petugas yang menerima",
  },
];

const isValidDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export async function getSerahTerimaSession() {
  const sessionCookie = (await cookies()).get("session_dak_pro");
  const session = parseSessionValue(sessionCookie);
  const ruangan = typeof session?.ruangan === "string"
    ? session.ruangan.trim().toUpperCase()
    : "";
  if (!ruangan) return null;

  return {
    ruangan,
    nama: String(session?.nama || session?.username || "").trim(),
  };
}

export async function getSerahTerimaUserSession() {
  const session = await getVerifiedSession();
  const id = Number(session?.id);
  const ruangan = typeof session?.ruangan === "string"
    ? session.ruangan.trim().toUpperCase()
    : "";
  if (!Number.isSafeInteger(id) || id <= 0 || !ruangan) return null;

  return {
    id,
    ruangan,
    nama: String(session?.nama || session?.username || "").trim(),
  };
}

export function validateSerahTerimaForm(input, { requireDigitalSignatures = true } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Data formulir tidak valid." };
  }

  const form = {};
  for (const [field, maxLength] of Object.entries(textLimits)) {
    const value = input[field];
    if (value !== undefined && typeof value !== "string") {
      return { error: `Kolom ${field} harus berupa teks.` };
    }
    form[field] = String(value || "").trim();
    if (form[field].length > maxLength) {
      return { error: `Kolom ${field} melebihi batas ${maxLength} karakter.` };
    }
  }

  for (const field of booleanFields) {
    form[field] = input[field] === true;
  }

  for (const { nameField, signatureField, confirmationField, roleName } of digitalSignatureRoles) {
    if (input[confirmationField] !== undefined && typeof input[confirmationField] !== "boolean") {
      return { error: `Konfirmasi tanda tangan ${roleName} harus berupa pilihan ya atau tidak.` };
    }
    form[confirmationField] = input[confirmationField] === true;

    if (input[signatureField] !== undefined && typeof input[signatureField] !== "string") {
      return { error: `Tanda tangan ${roleName} harus berupa gambar PNG.` };
    }
    form[signatureField] = String(input[signatureField] || "");
    if (
      form[signatureField] &&
      (form[signatureField].length > maxSignatureDataUrlLength || !signatureDataUrlPattern.test(form[signatureField]))
    ) {
      return { error: `Format tanda tangan ${roleName} tidak valid atau ukurannya terlalu besar.` };
    }
    if (
      (requireDigitalSignatures && (!form[nameField] || !form[signatureField] || !form[confirmationField])) ||
      (form[signatureField] && (!form[nameField] || !form[confirmationField]))
    ) {
      return { error: `Nama, tanda tangan digital, dan persetujuan ${roleName} wajib diisi.` };
    }
  }

  const gender = String(input.jenis_kelamin || "").trim().toUpperCase();
  if (!["", "P", "L"].includes(gender)) {
    return { error: "Jenis kelamin harus P atau L." };
  }
  form.jenis_kelamin = gender;

  const consciousnessOptions = ["", "Compos Mentis", "Apatis", "Somnolen", "Soporcoma", "Coma"];
  const consciousness = String(input.kesadaran || "").trim();
  if (!consciousnessOptions.includes(consciousness)) {
    return { error: "Pilihan kesadaran tidak valid." };
  }
  form.kesadaran = consciousness;

  for (const [field, min, max] of [["gcs_e", 1, 4], ["gcs_m", 1, 6], ["gcs_v", 1, 5]]) {
    if (form[field] && (!/^\d+$/.test(form[field]) || Number(form[field]) < min || Number(form[field]) > max)) {
      return { error: `Nilai ${field.toUpperCase()} harus antara ${min} dan ${max}.` };
    }
  }

  if (!form.no_rm || !form.nama_pasien || !form.unit_asal || !form.unit_tujuan || !form.diagnosis) {
    return { error: "No. RM, nama pasien, unit asal, unit tujuan, dan diagnosis wajib diisi." };
  }
  if (!isValidDate(form.tanggal)) {
    return { error: "Tanggal serah terima harus valid." };
  }
  if (form.tanggal_lahir && !isValidDate(form.tanggal_lahir)) {
    return { error: "Tanggal lahir harus valid." };
  }

  return { value: form };
}

export function parseSerahTerimaRow(row) {
  return {
    id: Number(row.id),
    no_rm: row.no_rm,
    nama_pasien: row.nama_pasien,
    tanggal_serah_terima: row.tanggal_serah_terima,
    data: JSON.parse(row.data_json),
    created_by: row.created_by || "",
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function parseSerahTerimaId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
