import { turso } from "@/lib/turso";

export async function getRegisteredRuangan(requestedRuangan) {
  const normalizedRuangan = String(requestedRuangan || "").trim().toUpperCase();
  if (!normalizedRuangan) return null;

  const result = await turso.execute({
    sql: `SELECT DISTINCT UPPER(TRIM(ruangan)) AS ruangan
          FROM users
          WHERE UPPER(TRIM(ruangan)) = ?
          LIMIT 1`,
    args: [normalizedRuangan],
  });
  return String(result.rows[0]?.ruangan || "").trim() || null;
}
export async function getPasienIdentity(ruangan, noRm) {
  const normalizedNoRm = String(noRm || "").trim().toLocaleUpperCase("id-ID");
  const result = await turso.execute({
    sql: `SELECT no_rm, nama_pasien, jenis_kelamin, tanggal_lahir, alamat
          FROM pasien_identitas
          WHERE UPPER(TRIM(ruangan)) = ? AND UPPER(TRIM(no_rm)) = ?
          LIMIT 1`,
    args: [ruangan, normalizedNoRm],
  });
  const row = result.rows[0];
  if (!row) return null;
  return {
    no_rm: String(row.no_rm || ""),
    nama_pasien: String(row.nama_pasien || ""),
    jenis_kelamin: String(row.jenis_kelamin || ""),
    tanggal_lahir: String(row.tanggal_lahir || ""),
    alamat: String(row.alamat || ""),
  };
}

export function createPasienIdentityUpsertQuery({
  ruangan,
  no_rm,
  nama_pasien,
  jenis_kelamin,
  tanggal_lahir,
  alamat,
}, onlyIfDocumentExists) {
  if (!no_rm) throw new Error("No. RM pasien wajib diisi untuk menyimpan identitas.");
  const normalizedNoRm = String(no_rm).trim().toLocaleUpperCase("id-ID");
  const documentTables = {
    screening: "skrining_pasien_rajal",
    handover: "serah_terima_pasien",
  };
  const documentType = onlyIfDocumentExists?.type;
  const documentTable = Object.hasOwn(documentTables, documentType)
    ? documentTables[documentType]
    : null;
  if (
    onlyIfDocumentExists !== undefined &&
    (!documentTable || !Number.isSafeInteger(onlyIfDocumentExists.id) || onlyIfDocumentExists.id <= 0)
  ) {
    throw new Error("Dokumen sumber untuk sinkronisasi identitas tidak valid.");
  }
  const insertSql = documentTable
    ? `INSERT INTO pasien_identitas
         (ruangan, no_rm, nama_pasien, jenis_kelamin, tanggal_lahir, alamat)
       SELECT ?, ?, ?, ?, ?, ?
       WHERE EXISTS (
         SELECT 1 FROM ${documentTable} WHERE id = ? AND UPPER(TRIM(ruangan)) = ?
       )`
    : `INSERT INTO pasien_identitas
         (ruangan, no_rm, nama_pasien, jenis_kelamin, tanggal_lahir, alamat)
       VALUES (?, ?, ?, ?, ?, ?)`;
  return {
    sql: `${insertSql}
          ON CONFLICT(ruangan, no_rm) DO UPDATE SET
            nama_pasien = excluded.nama_pasien,
            jenis_kelamin = excluded.jenis_kelamin,
            tanggal_lahir = CASE WHEN excluded.tanggal_lahir = '' THEN pasien_identitas.tanggal_lahir ELSE excluded.tanggal_lahir END,
            alamat = CASE WHEN excluded.alamat = '' THEN pasien_identitas.alamat ELSE excluded.alamat END,
            updated_at = CURRENT_TIMESTAMP`,
    args: [
      ruangan,
      normalizedNoRm,
      nama_pasien,
      jenis_kelamin || "",
      tanggal_lahir || "",
      alamat || "",
      ...(documentTable ? [onlyIfDocumentExists.id, ruangan] : []),
    ],
  };
}
