export function normalizeManualIndicatorKey(value) {
  return String(value || "")
    .trim()
    .normalize("NFKC")
    .toLocaleLowerCase("id-ID")
    .replace(/\s+/g, " ");
}

export function parseManualNumber(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (text === "-") return text;
  if (!/^\d+(?:[.,]\d+)?$/.test(text)) return null;
  return text.replace(",", ".");
}

export function validateManualFields(body) {
  const indicatorName = String(body?.indikator_nama || "").trim();
  const kelompok = String(body?.kelompok || "INM").trim().toUpperCase();
  const numerator = parseManualNumber(body?.numerator);
  const denominator = parseManualNumber(body?.denominator);
  const target = String(body?.target || "").trim();
  const achievement = String(body?.capaian || "").trim();
  const picName = String(body?.pic_nama || "").trim();
  const note = String(body?.keterangan || "").trim();

  if (!indicatorName || indicatorName.length > 160) return { error: "Nama indikator wajib diisi (maksimal 160 karakter)." };
  if (!["SPM", "INM", "IMP"].includes(kelompok)) return { error: "Kelompok indikator harus SPM, INM, atau IMP." };
  if (numerator === null || denominator === null) return { error: "Numerator dan denominator harus angka positif atau tanda -." };
  if (!target || target.length > 80) return { error: "Target wajib diisi (maksimal 80 karakter)." };
  if (!achievement || achievement.length > 80) return { error: "Capaian wajib diisi (maksimal 80 karakter)." };
  if (!picName || picName.length > 120) return { error: "Nama PIC wajib diisi (maksimal 120 karakter)." };
  if (note.length > 1000) return { error: "Keterangan maksimal 1000 karakter." };

  return {
    indikator_nama: indicatorName,
    indikator_key: normalizeManualIndicatorKey(indicatorName),
    kelompok,
    numerator,
    denominator,
    target,
    capaian: achievement,
    pic_nama: picName,
    keterangan: note
  };
}

export function isValidManualPicPin(value) {
  return /^\d{6,12}$/.test(String(value || ""));
}
