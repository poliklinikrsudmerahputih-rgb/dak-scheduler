export const IMUT_MANUAL_GROUPS = Object.freeze([
  { key: "SPM", label: "Standar Pelayanan Minimal (SPM)" },
  { key: "INM", label: "Indikator Nasional Mutu (INM)" },
  { key: "IMP", label: "Indikator Mutu Prioritas (IMP)" }
]);

const referencePeriods = [
  { key: "2026-07", label: "Juli" },
  { key: "2026-08", label: "Agustus" },
  { key: "2026-09", label: "September" }
];

export const IMUT_MANUAL_INDICATORS = Object.freeze([
  {
    kelompok: "SPM",
    indikator_nama: "Pemberi pelayanan di klinik spesialis dokter spesialis",
    indikator_key: "pemberi pelayanan di klinik spesialis dokter spesialis",
    target: "100%",
    chart_label: "Pelayanan spesialis",
    references: { "2026-08": { numerator: "24", denominator: "24", capaian: "100%", keterangan: "Sesuai target" } }
  },
  {
    kelompok: "SPM",
    indikator_nama: "Ketersediaan pelayanan rawat jalan, minimal 4 spesialis dasar (anak, penyakit dalam, bedah, dan kebidanan)",
    indikator_key: "ketersediaan pelayanan rawat jalan, minimal 4 spesialis dasar (anak, penyakit dalam, bedah, dan kebidanan)",
    target: "100%",
    chart_label: "4 spesialis dasar",
    references: { "2026-08": { numerator: "4", denominator: "-", capaian: "100%", keterangan: "Sesuai target" } }
  },
  {
    kelompok: "SPM",
    indikator_nama: "Jam buka pelayanan sesuai ketentuan",
    indikator_key: "jam buka pelayanan sesuai ketentuan",
    target: "100%",
    chart_label: "Jam buka pelayanan",
    references: { "2026-08": { numerator: "24", denominator: "24", capaian: "100%", keterangan: "Sesuai target" } }
  },
  {
    kelompok: "SPM",
    indikator_nama: "Waktu tunggu di rawat jalan",
    indikator_key: "waktu tunggu di rawat jalan",
    target: "≤ 60 menit",
    chart_label: "Waktu tunggu (menit)",
    references: { "2026-08": { numerator: "9278", denominator: "128", capaian: "72,48 menit", keterangan: "Kurang dari target" } }
  },
  {
    kelompok: "SPM",
    indikator_nama: "Kepuasan pelanggan pada rawat jalan",
    indikator_key: "kepuasan pelanggan pada rawat jalan",
    target: "≥ 80%",
    chart_label: "Kepuasan pelanggan",
    references: { "2026-08": { numerator: "-", denominator: "-", capaian: "89,98%", keterangan: "Sesuai target" } }
  },
  {
    kelompok: "SPM",
    indikator_nama: "Penegakan diagnosis melalui pemeriksaan mikroskopis tuberkulosis",
    indikator_key: "penegakan diagnosis melalui pemeriksaan mikroskopis tuberkulosis",
    target: "≥ 60%",
    chart_label: "Diagnosis TB mikroskopis",
    references: { "2026-08": { numerator: "-", denominator: "-", capaian: "-", keterangan: "Capaian tidak dicantumkan; keterangan Excel menyebut sesuai target." } }
  },
  {
    kelompok: "SPM",
    indikator_nama: "Terlaksananya kegiatan pencatatan dan pelaporan TB",
    indikator_key: "terlaksananya kegiatan pencatatan dan pelaporan tb",
    target: "≥ 60%",
    chart_label: "Pencatatan dan pelaporan TB",
    references: { "2026-08": { numerator: "16", denominator: "16", capaian: "100%", keterangan: "Sesuai target" } }
  },
  {
    kelompok: "INM",
    indikator_nama: "Kepatuhan identifikasi pasien",
    indikator_key: "kepatuhan identifikasi pasien",
    target: "100%",
    chart_label: "Identifikasi pasien",
    references: {
      "2026-07": { numerator: "128", denominator: "128", capaian: "100%", keterangan: "Sesuai target" },
      "2026-08": { numerator: "128", denominator: "128", capaian: "100%", keterangan: "Sesuai target" },
      "2026-09": { numerator: "128", denominator: "128", capaian: "100%", keterangan: "Sesuai target" }
    }
  },
  {
    kelompok: "INM",
    indikator_nama: "Waktu tunggu rawat jalan",
    indikator_key: "waktu tunggu rawat jalan",
    target: "≥ 80%",
    chart_label: "Waktu tunggu <60 menit",
    references: {
      "2026-07": { numerator: "61", denominator: "128", capaian: "47,65%", keterangan: "Kurang dari target; dokter visit rawat inap, keterlambatan mulai praktik, jumlah pasien dan tindakan." },
      "2026-08": { numerator: "63", denominator: "128", capaian: "49,21%", keterangan: "Kurang dari target; dokter visit rawat inap, keterlambatan mulai praktik, jumlah pasien dan tindakan." },
      "2026-09": { numerator: "53", denominator: "128", capaian: "41,4%", keterangan: "Kurang dari target; dokter visit rawat inap, keterlambatan mulai praktik, jumlah pasien dan tindakan." }
    }
  },
  {
    kelompok: "INM",
    indikator_nama: "Kepuasan pasien dan keluarga",
    indikator_key: "kepuasan pasien dan keluarga",
    target: "≥ 76,61%",
    chart_label: "Kepuasan pasien",
    references: {
      "2026-07": { numerator: "-", denominator: "-", capaian: "89,98%", keterangan: "Sesuai target, pertahankan hasil capaian." },
      "2026-08": { numerator: "-", denominator: "-", capaian: "89,98%", keterangan: "Sesuai target, pertahankan hasil capaian." },
      "2026-09": { numerator: "-", denominator: "-", capaian: "89,98%", keterangan: "Sesuai target, pertahankan hasil capaian." }
    }
  },
  {
    kelompok: "IMP",
    indikator_nama: "Kepatuhan jam praktik dokter spesialis",
    indikator_key: "kepatuhan jam praktik dokter spesialis",
    target: "≥ 80%",
    chart_label: "Jam praktik dokter",
    references: {
      "2026-07": { numerator: "32", denominator: "128", capaian: "25,00%", keterangan: "Kurang dari target; dokter visit rawat inap dan terlambat memulai praktik." },
      "2026-08": { numerator: "34", denominator: "128", capaian: "26,56%", keterangan: "Kurang dari target; dokter visit rawat inap dan terlambat memulai praktik." },
      "2026-09": { numerator: "29", denominator: "128", capaian: "22,65%", keterangan: "Kurang dari target; dokter visit rawat inap dan terlambat memulai praktik." }
    }
  }
]);

export function getImutManualReferenceLabel(period) {
  const [year, month] = String(period || "").split("-");
  if (!year || !month) return "Referensi Excel · belum tersimpan";
  const monthName = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    timeZone: "UTC"
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
  return `Referensi Excel ${monthName} ${year} · belum tersimpan`;
}

export function getImutManualHistory(group) {
  const metrics = IMUT_MANUAL_INDICATORS
    .filter((indicator) => indicator.kelompok === group && !/menit/i.test(indicator.target))
    .map((indicator, index) => ({
      indikator_key: indicator.indikator_key,
      label: `${indicator.chart_label} · target ${indicator.target}`,
      target: parseReferenceValue(indicator.target),
      dataKey: `capaian${index}`
    }))
    .filter((metric) => referencePeriods.some((period) => {
      const indicator = IMUT_MANUAL_INDICATORS.find((item) => item.indikator_key === metric.indikator_key);
      return parseReferenceValue(indicator?.references?.[period.key]?.capaian) !== null;
    }));

  const data = referencePeriods.map((period) => {
    const point = { bulan: period.label };
    metrics.forEach((metric) => {
      const indicator = IMUT_MANUAL_INDICATORS.find((item) => item.indikator_key === metric.indikator_key);
      const value = parseReferenceValue(indicator?.references?.[period.key]?.capaian);
      point[metric.dataKey] = value === null ? null : value;
    });
    return point;
  }).filter((point) => metrics.some((metric) => point[metric.dataKey] !== null));

  return { metrics, data };
}

function parseReferenceValue(value) {
  const match = String(value ?? "").replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const number = Number(match[0]);
  return Math.abs(number) <= 1 ? number * 100 : number;
}

export function mergeImutManualIndicators(period, rows = []) {
  const savedByKey = new Map(rows.map((row) => [row.indikator_key, row]));
  const templateKeys = new Set(IMUT_MANUAL_INDICATORS.map((item) => item.indikator_key));

  const indicators = IMUT_MANUAL_INDICATORS.map((indicator) => {
    const saved = savedByKey.get(indicator.indikator_key);
    const reference = indicator.references?.[period] || null;
    const { references, chart_label: chartLabel, ...template } = indicator;
    return {
      id: null,
      ...template,
      numerator: "",
      denominator: "",
      capaian: "",
      keterangan: "",
      pic_nama: "",
      ...(reference || {}),
      ...(saved || {}),
      chart_label: chartLabel,
      is_template: !saved,
      is_reference: !saved && Boolean(reference),
      reference_period: !saved && reference ? period : null
    };
  });

  const customIndicators = rows
    .filter((row) => !templateKeys.has(row.indikator_key))
    .map((row) => ({
      ...row,
      kelompok: IMUT_MANUAL_GROUPS.some((group) => group.key === row.kelompok) ? row.kelompok : "INM",
      is_template: false,
      is_reference: false
    }));

  return [...indicators, ...customIndicators];
}

export function applyImutLiveResults(entries, automaticIndicators = [], rekap = []) {
  const liveByKey = new Map(automaticIndicators.map((indicator) => [indicator.key, indicator]));
  const liveTemplates = new Map([
    ["kepatuhan identifikasi pasien", "identifikasiPraTindakan"],
    ["waktu tunggu rawat jalan", "waktuTungguRawatJalan"],
    ["kepatuhan jam praktik dokter spesialis", "kepatuhanJamPraktik"]
  ]);
  const numberFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
  const waitingSamples = rekap.reduce((sum, row) => sum + (Number(row.sampelWaktuTunggu) || 0), 0);
  const waitingMinutes = rekap.reduce((sum, row) => sum + (Number(row.totalWaktuTunggu) || 0), 0);
  const liveWaiting = waitingSamples > 0
    ? {
      numerator: String(waitingMinutes),
      denominator: String(waitingSamples),
      capaian: `${numberFormat.format(waitingMinutes / waitingSamples)} menit`,
      is_live: true,
      is_reference: false
    }
    : null;

  return entries.map((entry) => {
    if (!entry.is_template) return entry;
    if (entry.indikator_key === "waktu tunggu di rawat jalan" && liveWaiting) {
      return { ...entry, ...liveWaiting };
    }

    const indicatorKey = liveTemplates.get(entry.indikator_key);
    const indicator = indicatorKey ? liveByKey.get(indicatorKey) : null;
    if (!indicator || !(Number(indicator.denominator) > 0) || indicator.capaian === null) return entry;

    return {
      ...entry,
      numerator: String(indicator.numerator),
      denominator: String(indicator.denominator),
      target: `${numberFormat.format(indicator.target)}%`,
      capaian: `${numberFormat.format(indicator.capaian)}%`,
      is_live: true,
      is_reference: false
    };
  });
}
