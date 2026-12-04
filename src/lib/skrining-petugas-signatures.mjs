const signatureDataUrlPattern = /^data:image\/png;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;
const maxSignatureDataUrlLength = 200_000;

export function normalizePetugasName(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export function isValidPetugasSignature(value) {
  return typeof value === "string" &&
    value.length > "data:image/png;base64,".length &&
    value.length <= maxSignatureDataUrlLength &&
    signatureDataUrlPattern.test(value);
}

export function createPetugasSignatureUpsertQuery({ ruangan, nama_petugas, signature }) {
  const normalizedName = normalizePetugasName(nama_petugas);
  if (!ruangan || !normalizedName || !isValidPetugasSignature(signature)) {
    throw new Error("Nama petugas dan tanda tangan digital yang valid wajib diisi.");
  }

  return {
    sql: `INSERT INTO tanda_tangan_petugas_public
            (ruangan, nama_petugas, nama_petugas_key, signature_data)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(ruangan, nama_petugas_key) DO UPDATE SET
            nama_petugas = excluded.nama_petugas,
            signature_data = excluded.signature_data,
            updated_at = CURRENT_TIMESTAMP`,
    args: [
      ruangan,
      normalizedName,
      normalizedName.toLocaleUpperCase("id-ID"),
      signature,
    ],
  };
}
