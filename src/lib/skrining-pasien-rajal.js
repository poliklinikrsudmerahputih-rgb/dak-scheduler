import { cookies } from "next/headers";
import { parseSessionValue } from "@/lib/session";

export { validateSkriningForm } from "@/lib/skrining-pasien-rajal-validation.mjs";

export async function getSkriningSession() {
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

export function parseSkriningRow(row) {
  const data = JSON.parse(row.data_json);
  return {
    id: Number(row.id),
    no_rm: String(row.no_rm || data.no_rm || ""),
    nama_pasien: row.nama_pasien,
    tanggal: row.tanggal,
    kategori: row.kategori,
    data,
    created_by: row.created_by || "",
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function parseSkriningId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
