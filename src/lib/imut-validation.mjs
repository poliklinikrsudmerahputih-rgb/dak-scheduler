export const IMUT_VALIDATOR_CODES = Object.freeze(["E", "D", "B"]);
export const IMUT_MCA_VALID_THRESHOLD = 80;

export const IMUT_VALIDATION_INDICATORS = Object.freeze([
  {
    key: "kepatuhanJamPraktik",
    label: "Kepatuhan Jam Praktik / Keterlambatan Dokter",
    source: "attendance",
  },
  {
    key: "keterlambatanDokter",
    label: "Keterlambatan Dokter (> 15 Menit)",
    source: "attendance",
  },
  {
    key: "identifikasiPraTindakan",
    label: "Identifikasi Pasien Pra-Tindakan",
    source: "identification",
  },
  {
    key: "waktuTungguRawatJalan",
    label: "Waktu Tunggu Rawat Jalan (< 60 Menit)",
    source: "waiting_time",
  },
]);

export function getImutValidationSampleSize(population, targetPIC, targetValidation) {
  const total = Math.max(0, Math.floor(Number(population) || 0));
  const picTarget = Math.max(0, Math.floor(Number(targetPIC) || 0));
  const validationTarget = Math.max(0, Math.floor(Number(targetValidation) || 0));
  if (!total || !picTarget || !validationTarget) return 0;

  const picSampleTarget = Math.min(total, picTarget);
  const proportionalTarget = Math.round(picSampleTarget * validationTarget / picTarget);
  return Math.min(total, Math.max(1, proportionalTarget));
}

export function calculateMcaAgreement(rows = []) {
  const total = rows.length;
  const completedRows = rows.filter(
    (row) => IMUT_VALIDATOR_CODES.includes(row.validator_code)
  );
  const matches = completedRows.filter(
    (row) => row.collector_code === row.validator_code
  ).length;
  const isComplete = total > 0 && completedRows.length === total;
  const agreement = isComplete
    ? Math.round(matches / total * 1000) / 10
    : null;

  return {
    total,
    completed: completedRows.length,
    matches,
    agreement,
    isValid: agreement !== null && agreement >= IMUT_MCA_VALID_THRESHOLD,
  };
}
