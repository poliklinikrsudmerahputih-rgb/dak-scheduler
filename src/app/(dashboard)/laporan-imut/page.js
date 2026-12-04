"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import useSWR from "swr";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Printer,
  Loader2,
  RefreshCw
} from "lucide-react";
import {
  applyImutSampleLimits,
  IMUT_REPORT_TARGETS,
  sumImutCounts
} from "@/lib/imut-indicators";
import {
  calculateMcaAgreement,
  IMUT_MCA_VALID_THRESHOLD,
  IMUT_VALIDATION_INDICATORS,
  IMUT_VALIDATOR_CODES
} from "@/lib/imut-validation.mjs";
import {
  downloadImutValidationPdf,
  downloadImutValidationWord
} from "@/lib/exportImutValidation.mjs";
import ImutManualInputPanel from "@/components/ImutManualInputPanel";
import ImutManualGroupSummary from "@/components/ImutManualGroupSummary";

const numberFormat = new Intl.NumberFormat("id-ID");
const percentFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

function getTodayJakarta() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

async function fetchImutReport(url) {
  const response = await fetch(url, { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "Gagal memuat laporan IMUT.");
  }
  return result;
}

async function fetchValidationReport(url) {
  const response = await fetch(url, { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || "Gagal memuat validasi IMUT.");
    error.status = response.status;
    throw error;
  }
  return result;
}

async function postValidation(body) {
  const response = await fetch("/api/imut-validasi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "Gagal menyimpan validasi IMUT.");
  }
  return result;
}

function SampleValue({ values, total }) {
  return (
    <span>
      {numberFormat.format(values[0])} / {numberFormat.format(values[1])}
      <span className="ml-1 text-[10px] text-slate-500">
        ({numberFormat.format(total)} sampel)
      </span>
    </span>
  );
}

function formatSampleSource(indicator, sample) {
  if (indicator.source === "attendance") {
    return `Jadwal ${sample.jam_jadwal_master || "-"} · Hadir ${sample.jam_hadir_aktual || "-"} · Terlambat ${Number(sample.menit_terlambat) || 0} menit`;
  }
  if (indicator.source === "identification") {
    return `Identifikasi: ${sample.identifikasi_pra_tindakan || "-"}`;
  }
  return `Waktu tunggu: ${Number(sample.waktu_tunggu_menit) || 0} menit`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function openValidationPrint(report) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    throw new Error("Jendela cetak diblokir browser. Izinkan pop-up lalu coba lagi.");
  }

  const rows = report.samples.map((sample, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(sample.tanggal)}<br>${escapeHtml(sample.nama_dokter)} - ${escapeHtml(sample.klinik)}</td>
      <td>${escapeHtml(sample.no_rm || "—")}</td>
      <td>${escapeHtml(formatSampleSource(report.indicator, sample))}</td>
      <td>${escapeHtml(sample.collector_code)}</td>
      <td>${escapeHtml(sample.validator_code)}</td>
      <td>${sample.collector_code === sample.validator_code ? "Sesuai" : "Tidak sesuai"}</td>
    </tr>
  `).join("");
  const status = report.mca.isValid
    ? `Memenuhi ambang ≥${report.threshold}%`
    : `Belum memenuhi ambang <${report.threshold}%`;

  printWindow.document.write(`<!doctype html>
    <html lang="id">
      <head>
        <meta charset="utf-8">
        <title>Validasi IMUT ${escapeHtml(report.period)}</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          body { color: #111827; font: 10px Arial, sans-serif; margin: 0; }
          .header { align-items: center; border-bottom: 2px solid #111827; display: flex; gap: 12px; padding-bottom: 8px; }
          .header img { height: 54px; object-fit: contain; width: 42px; }
          .hospital { flex: 1; text-align: center; }
          .hospital strong { display: block; font-size: 15px; margin-bottom: 3px; }
          h1 { font-size: 15px; margin: 14px 0 8px; text-align: center; }
          .meta { line-height: 1.6; margin-bottom: 8px; }
          .result { background: #eef6f5; border: 1px solid #7ba8a3; font-weight: bold; margin-bottom: 8px; padding: 7px; }
          table { border-collapse: collapse; table-layout: fixed; width: 100%; }
          th, td { border: 1px solid #333; overflow-wrap: anywhere; padding: 5px; text-align: left; vertical-align: top; }
          th { background: #dce7f2; text-align: center; }
          th:nth-child(1) { width: 4%; }
          th:nth-child(2) { width: 16%; }
          th:nth-child(3) { width: 8%; }
          th:nth-child(4) { width: 42%; }
          th:nth-child(5), th:nth-child(6) { width: 8%; }
          th:nth-child(7) { width: 14%; }
          .note { margin-top: 8px; }
          .signatures { display: grid; grid-template-columns: 1fr 1fr; margin-top: 26px; text-align: center; }
          .signature-space { height: 48px; }
          .signatures strong { display: block; }
          @media print { tr { break-inside: avoid; } thead { display: table-header-group; } }
        </style>
      </head>
      <body>
        <header class="header">
          <img src="${window.location.origin}/logo-kabupaten-magelang.png" alt="">
          <div class="hospital">
            <strong>PEMERINTAH KABUPATEN MAGELANG</strong>
            <strong>RUMAH SAKIT UMUM DAERAH MERAH PUTIH</strong>
            <span>Jl. Raya Magelang - Yogyakarta KM. 5 Mungkidan, Danurejo, Mertoyudan, Kab. Magelang</span>
          </div>
        </header>
        <h1>FORMULIR VALIDASI DATA INDIKATOR MUTU</h1>
        <div class="meta">
          <div><b>Periode:</b> ${escapeHtml(report.period)} &nbsp; <b>Indikator:</b> ${escapeHtml(report.indicator.label)}</div>
          <div><b>Populasi:</b> ${numberFormat.format(Number(report.population) || 0)} &nbsp; <b>Target sampel:</b> ${numberFormat.format(Number(report.target) || 0)} &nbsp; <b>Metode:</b> Simple random sampling</div>
        </div>
        <div class="result">MCA Agreement: ${report.mca.matches}/${report.mca.total} = ${report.mca.agreement}% &nbsp; ${status}</div>
        <table>
          <thead><tr>
            <th>No</th><th>Tanggal / Petugas</th><th>No. RM</th><th>Data sumber</th>
            <th>Kode pengumpul</th><th>Kode validator</th><th>Kesesuaian</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p><b>Justifikasi:</b> ${escapeHtml(report.validation.justifikasi)}</p>
        <p class="note">Keterangan: E = numerator; D = denominator; B = eksklusi. Kesesuaian dinilai jika kode validator sama dengan kode pengumpul data.</p>
        <div class="signatures">
          <div>Petugas pengumpul data<div class="signature-space"></div><strong>${escapeHtml(report.validation.dibuat_oleh_nama)}</strong></div>
          <div>Validator Karu / Koordinator<div class="signature-space"></div><strong>${escapeHtml(report.validation.validator_nama)}</strong>${report.validation.validator_role ? `<div>${escapeHtml(report.validation.validator_role)}</div>` : ""}</div>
        </div>
      </body>
    </html>`);
  printWindow.document.close();
  printWindow.focus();
  window.setTimeout(() => printWindow.print(), 400);
}

function ValidationPanel() {
  const [month, setMonth] = useState(() => getTodayJakarta().slice(0, 7));
  const [indicatorKey, setIndicatorKey] = useState(IMUT_VALIDATION_INDICATORS[0].key);
  const [validatorCodes, setValidatorCodes] = useState({});
  const [justification, setJustification] = useState("");
  const [actionError, setActionError] = useState("");
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState("");
  const [year, monthNumber] = month.split("-");
  const indicator = IMUT_VALIDATION_INDICATORS.find((item) => item.key === indicatorKey);
  const validationUrl = month && indicator
    ? `/api/imut-validasi?bulan=${encodeURIComponent(monthNumber)}&tahun=${encodeURIComponent(year)}&indikator=${encodeURIComponent(indicatorKey)}`
    : null;
  const {
    data,
    error,
    isLoading,
    mutate
  } = useSWR(validationUrl, fetchValidationReport, {
    revalidateOnFocus: true,
    dedupingInterval: 30000
  });
  const validation = data?.validasi;
  const samples = useMemo(() => (
    Array.isArray(data?.sampel) ? data.sampel : []
  ), [data?.sampel]);
  const isSubmitted = validation?.status === "submitted";

  useEffect(() => {
    setValidatorCodes(Object.fromEntries(
      samples.map((sample) => [sample.id, sample.validator_code || ""])
    ));
    setJustification(validation?.justifikasi || "");
    setActionError("");
  }, [data, samples, validation]);

  const evaluatedSamples = samples.map((sample) => ({
    ...sample,
    validator_code: validatorCodes[sample.id] ?? sample.validator_code ?? ""
  }));
  const mca = calculateMcaAgreement(evaluatedSamples);
  const allSamplesEvaluated = samples.length > 0 && mca.completed === samples.length;
  const exportReport = {
    period: data?.periode || month,
    indicator,
    population: data?.populasi,
    target: data?.target_sampel,
    validation,
    samples,
    mca,
    threshold: IMUT_MCA_VALID_THRESHOLD
  };

  const handleCreateSample = async () => {
    setCreating(true);
    setActionError("");
    try {
      await postValidation({
        action: "buat_sampel",
        bulan: monthNumber,
        tahun: year,
        indikator: indicatorKey
      });
      await mutate();
    } catch (requestError) {
      setActionError(requestError.message || "Gagal membuat sampel validasi.");
    } finally {
      setCreating(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!allSamplesEvaluated || justification.trim().length < 3) return;

    setSubmitting(true);
    setActionError("");
    try {
      await postValidation({
        action: "kirim_hasil",
        validasi_id: validation.id,
        justifikasi: justification,
        sampel: evaluatedSamples.map((sample) => ({
          id: sample.id,
          validator_code: sample.validator_code
        }))
      });
      await mutate();
    } catch (requestError) {
      setActionError(requestError.message || "Gagal mengirim hasil validasi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    setActionError("");
    try {
      openValidationPrint(exportReport);
    } catch (requestError) {
      setActionError(requestError.message || "Gagal membuka hasil cetak validasi.");
    }
  };

  const handleDownload = async (format) => {
    setExporting(format);
    setActionError("");
    try {
      if (format === "pdf") {
        await downloadImutValidationPdf(exportReport);
      } else {
        await downloadImutValidationWord(exportReport);
      }
    } catch (requestError) {
      setActionError(requestError.message || `Gagal mengunduh dokumen ${format.toUpperCase()}.`);
    } finally {
      setExporting("");
    }
  };

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
        <h2 className="text-base font-black text-amber-950">Validasi Karu / Koordinator</h2>
        <p className="mt-1 text-xs leading-5 text-amber-900">
          Pilih sampel acak dari input IMUT, lalu cocokkan kode pengumpul data dengan hasil telaah validator:
          E = numerator, D = denominator, B = eksklusi. Data sampel dan identitas validator menggunakan sesi akun utama DAK-PRO.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-bold text-slate-600">
          Periode validasi
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          />
        </label>
        <label className="grid gap-1 text-xs font-bold text-slate-600">
          Indikator yang divalidasi
          <select
            value={indicatorKey}
            onChange={(event) => setIndicatorKey(event.target.value)}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            {IMUT_VALIDATION_INDICATORS.map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </label>
      </section>

      {error?.status === 401 ? (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Sesi akun utama DAK-PRO tidak terdeteksi. Buka validasi saat sesi akun utama aktif.
        </p>
      ) : error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {error.message || "Gagal memuat data validasi."}
        </p>
      ) : isLoading && !data ? (
        <div className="grid min-h-32 place-items-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-500">
          <span className="inline-flex items-center gap-2"><Loader2 className="animate-spin" size={18} /> Memuat sampel validasi...</span>
        </div>
      ) : data ? (
        <>
          {actionError && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
              {actionError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <article className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">Populasi data pengumpul</p>
              <p className="mt-2 text-xl font-black text-slate-900">{Number(data.populasi).toLocaleString("id-ID")}</p>
            </article>
            <article className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">Target sampel validasi · rasio 48/128</p>
              <p className="mt-2 text-xl font-black text-slate-900">{Number(data.target_sampel).toLocaleString("id-ID")}</p>
            </article>
            <article className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">Metode</p>
              <p className="mt-2 text-sm font-black text-slate-900">Simple random sampling</p>
            </article>
          </div>

          {!validation && data.target_sampel > 0 && (
            <button
              type="button"
              onClick={handleCreateSample}
              disabled={creating}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 text-sm font-bold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating && <Loader2 className="animate-spin" size={16} />}
              Ambil {Number(data.target_sampel).toLocaleString("id-ID")} Sampel Acak
            </button>
          )}
          {!validation && data.target_sampel === 0 && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Belum ada input yang dapat dijadikan sampel validasi pada periode ini.
            </p>
          )}

          {validation && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                <div>
                  <h3 className="text-sm font-black text-slate-900">{validation.indikator_nama}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Periode {validation.periode || data.periode} · {samples.length} sampel · dibuat oleh {validation.dibuat_oleh_nama}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex w-fit rounded-full px-3 py-1 text-[10px] font-black ${
                    isSubmitted ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                  }`}>
                    {isSubmitted ? "Validasi terkirim" : "Draft validasi"}
                  </span>
                  {isSubmitted && (
                    <>
                      <button
                        type="button"
                        onClick={handlePrint}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        title="Cetak atau pilih Simpan sebagai PDF"
                      >
                        <Printer size={15} /> Cetak
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownload("pdf")}
                        disabled={Boolean(exporting)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-bold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Download size={15} /> {exporting === "pdf" ? "Menyiapkan PDF..." : "Unduh PDF"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownload("word")}
                        disabled={Boolean(exporting)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Download size={15} /> {exporting === "word" ? "Menyiapkan Word..." : "Unduh Word"}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isSubmitted && (
                <div className={`m-4 grid grid-cols-1 gap-3 rounded-lg border p-4 sm:grid-cols-3 ${
                  mca.isValid ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"
                }`}>
                  <p className="text-xs font-bold text-slate-700">Data cocok: {mca.matches}/{mca.total}</p>
                  <p className="text-xs font-bold text-slate-700">MCA Agreement: {mca.agreement}%</p>
                  <p className={`text-xs font-black ${mca.isValid ? "text-emerald-800" : "text-red-800"}`}>
                    {mca.isValid ? `Valid (≥${IMUT_MCA_VALID_THRESHOLD}%)` : `Belum valid (<${IMUT_MCA_VALID_THRESHOLD}%)`}
                  </p>
                  <p className="text-xs leading-5 text-slate-700 sm:col-span-3">
                    {mca.isValid
                      ? "Kesepakatan data memenuhi ambang MCA; data dapat digunakan sesuai hasil telaah validator."
                      : "Kesepakatan belum memenuhi ambang MCA; telusuri perbedaan pencatatan dan lakukan tindak lanjut sebelum data digunakan."}
                  </p>
                  <p className="text-[11px] text-slate-600 sm:col-span-3">
                    Validator: {validation.validator_nama || "—"}{validation.validator_role ? ` · ${validation.validator_role}` : ""}
                    {" · "}Justifikasi: {validation.justifikasi}
                  </p>
                </div>
              )}

              {!isSubmitted && (
                <div className="m-4 rounded-lg border border-blue-200 bg-blue-50/70 p-4">
                  <p className="text-xs font-bold text-slate-800">
                    Pratinjau kecocokan: {mca.matches}/{mca.total}
                    {mca.agreement !== null ? ` · MCA ${mca.agreement}%` : ` · ${mca.completed}/${mca.total} sampel telah dinilai`}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600">Hasil final dinilai valid jika MCA Agreement ≥{IMUT_MCA_VALID_THRESHOLD}%.</p>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] border-collapse text-left text-xs">
                  <thead className="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-600">
                    <tr>
                      <th scope="col" className="border-b border-slate-200 px-3 py-3">No</th>
                      <th scope="col" className="border-b border-slate-200 px-3 py-3">Tanggal / Petugas</th>
                      <th scope="col" className="border-b border-slate-200 px-3 py-3">No. RM</th>
                      <th scope="col" className="border-b border-slate-200 px-3 py-3">Data sumber</th>
                      <th scope="col" className="border-b border-slate-200 px-3 py-3">Pengumpul Data 1</th>
                      <th scope="col" className="border-b border-slate-200 px-3 py-3">Validator</th>
                      <th scope="col" className="border-b border-slate-200 px-3 py-3">Match</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluatedSamples.map((sample, index) => {
                      const matched = sample.validator_code
                        ? sample.validator_code === sample.collector_code
                        : null;
                      return (
                        <tr key={sample.id} className="odd:bg-white even:bg-slate-50/70">
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-700">{index + 1}</td>
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-700">
                            <span className="block font-semibold">{sample.tanggal}</span>
                            <span className="text-[10px] text-slate-500">{sample.nama_dokter} · {sample.klinik}</span>
                          </td>
                          <td className="border-b border-slate-100 px-3 py-3 font-semibold text-slate-700">{sample.no_rm || "—"}</td>
                          <td className="border-b border-slate-100 px-3 py-3 text-slate-700">{formatSampleSource(indicator, sample)}</td>
                          <td className="border-b border-slate-100 px-3 py-3 text-center font-black text-slate-800">{sample.collector_code}</td>
                          <td className="border-b border-slate-100 px-3 py-3">
                            {isSubmitted ? (
                              <span className="font-black text-slate-800">{sample.validator_code}</span>
                            ) : (
                              <select
                                aria-label={`Kode validator sampel ${index + 1}`}
                                value={sample.validator_code}
                                onChange={(event) => setValidatorCodes((current) => ({
                                  ...current,
                                  [sample.id]: event.target.value
                                }))}
                                className="h-9 rounded-md border border-slate-300 bg-white px-2 font-bold text-slate-800"
                              >
                                <option value="">Pilih</option>
                                {IMUT_VALIDATOR_CODES.map((code) => <option key={code} value={code}>{code}</option>)}
                              </select>
                            )}
                          </td>
                          <td className="border-b border-slate-100 px-3 py-3">
                            <span className={`rounded-full px-2 py-1 text-[10px] font-black ${
                              matched === null ? "bg-slate-100 text-slate-500" : matched ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                            }`}>
                              {matched === null ? "—" : matched ? "Ya" : "Tidak"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {samples.length === 0 && (
                      <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">Sampel validasi belum tersedia.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {!isSubmitted && (
                <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-200 p-4 sm:p-5">
                  <label className="grid gap-1 text-xs font-bold text-slate-600">
                    Justifikasi validasi
                    <textarea
                      value={justification}
                      onChange={(event) => setJustification(event.target.value)}
                      maxLength={1000}
                      required
                      rows={3}
                      placeholder="Contoh: validasi rutin untuk memastikan kesesuaian data input."
                      className="rounded-lg border border-slate-300 bg-white p-3 text-sm font-normal text-slate-800"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={submitting || !allSamplesEvaluated || justification.trim().length < 3}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 text-sm font-bold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="animate-spin" size={16} />}
                    Kirim Hasil Validasi
                  </button>
                </form>
              )}
            </section>
          )}
        </>
      ) : null}
    </section>
  );
}

export default function LaporanImutPage() {
  const [, startTransition] = useTransition();
  const [today] = useState(getTodayJakarta);
  const [activeTab, setActiveTab] = useState("laporan");
  const [periodType, setPeriodType] = useState("bulanan");
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [selectedQuarter, setSelectedQuarter] = useState(
    Math.ceil(Number(today.slice(5, 7)) / 3)
  );
  const [selectedYear, setSelectedYear] = useState(Number(today.slice(0, 4)));

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "manual") {
      const month = params.get("bulan");
      const monthMatch = month?.match(/^(\d{4})-(\d{2})$/);
      startTransition(() => {
        setActiveTab("manual");
        if (
          monthMatch
          && Number(monthMatch[1]) >= 2000
          && Number(monthMatch[2]) >= 1
          && Number(monthMatch[2]) <= 12
        ) {
          setSelectedMonth(month);
        }
      });
    }
  }, [startTransition]);

  const reportUrl = useMemo(() => {
    const params = new URLSearchParams({
      tipe: periodType,
      tanggal_hari_ini: today
    });

    if (periodType === "harian") {
      params.set("tanggal", selectedDate);
    } else if (periodType === "bulanan") {
      const [year, month] = selectedMonth.split("-");
      params.set("bulan", String(Number(month)));
      params.set("tahun", year);
    } else if (periodType === "triwulan") {
      params.set("triwulan", String(selectedQuarter));
      params.set("tahun", String(selectedYear));
    } else {
      params.set("tahun", String(selectedYear));
    }

    return `/api/analisis-imut?${params}`;
  }, [periodType, selectedDate, selectedMonth, selectedQuarter, selectedYear, today]);

  const {
    data,
    error,
    isLoading,
    mutate
  } = useSWR(reportUrl, fetchImutReport, {
    revalidateOnFocus: true,
    refreshInterval: 60000,
    dedupingInterval: 30000
  });
  const manualReportMonth = periodType === "bulanan" ? selectedMonth : today.slice(0, 7);
  const [manualYear, manualMonthNumber] = manualReportMonth.split("-");
  const {
    data: manualReport,
    error: manualReportError,
    isLoading: manualReportLoading
  } = useSWR(
    activeTab === "laporan"
      ? `/api/imut-manual?bulan=${encodeURIComponent(manualMonthNumber)}&tahun=${encodeURIComponent(manualYear)}`
      : null,
    fetchImutReport,
    { revalidateOnFocus: true, dedupingInterval: 30000 }
  );

  const rekap = Array.isArray(data?.rekap) ? data.rekap : [];
  const manualEntries = Array.isArray(manualReport?.data) ? manualReport.data : [];
  const indicators = applyImutSampleLimits(
    Array.isArray(data?.indikatorMutu) ? data.indikatorMutu : [],
    rekap
  );
  const totals = sumImutCounts(rekap);
  const totalVisits = rekap.reduce(
    (total, row) => total + (Number(row.kunjungan) || 0),
    0
  );

  return (
    <main className="space-y-5 pb-10">
      <header className="rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950 p-5 text-white shadow-lg sm:p-7">
        <Link
          href="/view-jadwal"
          className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-emerald-200 transition hover:text-white"
        >
          <ArrowLeft size={16} /> Kembali ke Pusat Informasi Poliklinik
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">
              Submenu · Pusat Informasi Poliklinik
            </p>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">
              Hasil Input IMUT &amp; Capaian Mutu
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Rekap jumlah input, numerator, denominator, dan capaian indikator mutu rawat jalan.
              Data yang ditampilkan berupa agregat tanpa identitas pasien.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void mutate()}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/20"
          >
            <RefreshCw size={16} /> Muat ulang
          </button>
        </div>
      </header>

      <nav aria-label="Submenu hasil IMUT" role="tablist" className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        {[
          { id: "laporan", label: "Hasil Input & Capaian Mutu" },
          { id: "validasi", label: "Validasi Karu / Koordinator" },
          { id: "manual", label: "Input IMUT Manual" }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-10 rounded-lg px-4 text-xs font-black transition ${
              activeTab === tab.id
                ? "bg-teal-800 text-white"
                : "text-slate-600 hover:bg-teal-50 hover:text-teal-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "laporan" && (
      <section
        aria-label="Filter periode laporan"
        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="grid gap-1 text-xs font-bold text-slate-600">
          Periode laporan
          <select
            value={periodType}
            onChange={(event) => setPeriodType(event.target.value)}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          >
            <option value="harian">Harian</option>
            <option value="bulanan">Bulanan</option>
            <option value="triwulan">Triwulan</option>
            <option value="tahunan">Tahunan</option>
          </select>
        </label>

        {periodType === "harian" && (
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            Tanggal
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            />
          </label>
        )}
        {periodType === "bulanan" && (
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            Bulan
            <input
              type="month"
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            />
          </label>
        )}
        {(periodType === "triwulan" || periodType === "tahunan") && (
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            Tahun
            <input
              type="number"
              min="2000"
              max="9999"
              value={selectedYear}
              onChange={(event) => setSelectedYear(Number(event.target.value))}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            />
          </label>
        )}
        {periodType === "triwulan" && (
          <label className="grid gap-1 text-xs font-bold text-slate-600">
            Triwulan
            <select
              value={selectedQuarter}
              onChange={(event) => setSelectedQuarter(Number(event.target.value))}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
            >
              <option value={1}>Triwulan 1 · Jan–Mar</option>
              <option value={2}>Triwulan 2 · Apr–Jun</option>
              <option value={3}>Triwulan 3 · Jul–Sep</option>
              <option value={4}>Triwulan 4 · Okt–Des</option>
            </select>
          </label>
        )}
        <p className="flex items-end gap-2 pb-2 text-xs font-semibold text-slate-500">
          <CalendarDays size={15} className="shrink-0" />
          Data diperbarui otomatis setiap menit.
        </p>
      </section>
      )}

      {activeTab === "validasi" ? (
        <ValidationPanel />
      ) : activeTab === "manual" ? (
        <ImutManualInputPanel initialMonth={selectedMonth} />
      ) : (
      <>
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {error.message || "Gagal memuat laporan IMUT."}
        </p>
      )}
      {isLoading && !data && (
        <div className="grid min-h-40 place-items-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-500">
          <span className="inline-flex items-center gap-2">
            <Loader2 className="animate-spin" size={18} /> Memuat hasil input IMUT...
          </span>
        </div>
      )}

      {data && (
        <>
          <section aria-label="Ringkasan input IMUT" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Total kunjungan pasien", value: totalVisits },
              { label: "Sampel IMUT 1 · Kehadiran", value: totals.sampelKehadiran },
              { label: "Sampel IMUT 2 · Identifikasi", value: totals.sampelIdentifikasi },
              { label: "Sampel IMUT 3 · Waktu tunggu", value: totals.sampelWaktuTunggu }
            ].map((item) => (
              <article key={item.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{item.label}</p>
                <p className="mt-2 text-2xl font-black text-slate-900">{numberFormat.format(item.value)}</p>
              </article>
            ))}
          </section>

          <section className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-800">
                <ClipboardCheck size={19} />
              </span>
              <div>
                <h2 className="text-sm font-black text-slate-900">Target Pengumpulan dan Validasi</h2>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  Target validasi mengikuti rasio laporan 48/128 dari target PIC; angka materi PMKP tahun 2022
                  tidak digunakan sebagai capaian periode berjalan.
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <p className="rounded-lg border border-blue-100 bg-white p-3 text-xs font-bold text-slate-700">
                Target pengumpulan data · PIC: {numberFormat.format(IMUT_REPORT_TARGETS.targetPIC)} sampel
              </p>
              <p className="rounded-lg border border-blue-100 bg-white p-3 text-xs font-bold text-slate-700">
                Target validasi: {numberFormat.format(IMUT_REPORT_TARGETS.targetValidasi)} sampel
              </p>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
              <div>
                <h2 className="text-base font-black text-slate-900">Capaian SPM, INM &amp; IMP</h2>
                <p className="mt-1 text-xs text-slate-500">Capaian per kelompok indikator · periode {manualReportMonth}.</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("manual")}
                className="inline-flex min-h-9 items-center rounded-lg bg-teal-800 px-3 text-xs font-bold text-white hover:bg-teal-900"
              >
                Input IMUT Manual
              </button>
            </div>
            {manualReportError ? (
              <p role="alert" className="p-4 text-sm text-red-700">{manualReportError.message || "Gagal memuat capaian IMUT manual."}</p>
            ) : manualReportLoading ? (
              <p className="p-4 text-sm text-slate-500">Memuat capaian IMUT manual...</p>
            ) : manualEntries.length ? (
              <div className="p-3 sm:p-4">
                <ImutManualGroupSummary
                  entries={manualEntries}
                  automaticIndicators={periodType === "bulanan" ? indicators : []}
                  rekap={periodType === "bulanan" ? rekap : []}
                />
              </div>
            ) : (
              <p className="p-6 text-center text-sm text-slate-500">Belum ada capaian IMUT manual pada periode ini.</p>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
              <h2 className="text-base font-black text-slate-900">Capaian Mutu</h2>
              <p className="mt-1 text-xs text-slate-500">
                Numerator ÷ denominator × 100; status dibandingkan dengan target indikator.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead className="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">Indikator mutu</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">Target</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">Numerator / denominator</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">Capaian</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {indicators.map((indicator) => {
                    const hasSamples = Number(indicator.denominator) > 0 && indicator.capaian !== null;
                    const achieved = hasSamples && Number(indicator.capaian) >= Number(indicator.target);
                    return (
                      <tr key={indicator.key} className="odd:bg-white even:bg-slate-50/70">
                        <th scope="row" className="border-b border-slate-100 px-4 py-3 font-bold text-slate-800">
                          {indicator.nama}
                        </th>
                        <td className="border-b border-slate-100 px-4 py-3 text-slate-700">{indicator.target}%</td>
                        <td className="border-b border-slate-100 px-4 py-3 text-slate-700">
                          {numberFormat.format(indicator.numerator)} / {numberFormat.format(indicator.denominator)}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-3 font-bold text-slate-800">
                          {hasSamples ? `${percentFormat.format(indicator.capaian)}%` : "—"}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-3">
                          <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-black ${
                            !hasSamples
                              ? "bg-slate-100 text-slate-600"
                              : achieved
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-800"
                          }`}>
                            {hasSamples && achieved && <CheckCircle2 size={12} />}
                            {!hasSamples ? "Belum ada sampling" : achieved ? "Tercapai" : "Belum tercapai"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {indicators.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">Belum ada indikator pada periode ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
              <h2 className="text-base font-black text-slate-900">Hasil Input IMUT per Poliklinik</h2>
              <p className="mt-1 text-xs text-slate-500">Jumlah sampel dan hasil input yang tersimpan pada periode terpilih.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] border-collapse text-left text-xs">
                <thead className="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">Poliklinik</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">Kunjungan</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">IMUT 1 · Tepat / terlambat</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">IMUT 2 · Ya / tidak</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">IMUT 3 · &lt;60 / =60 / &gt;60 mnt</th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">Rata-rata tunggu</th>
                  </tr>
                </thead>
                <tbody>
                  {rekap.map((row) => (
                    <tr key={row.klinik} className="odd:bg-white even:bg-slate-50/70">
                      <th scope="row" className="border-b border-slate-100 px-4 py-3 font-bold text-slate-800">{row.klinik}</th>
                      <td className="border-b border-slate-100 px-4 py-3 text-slate-700">{numberFormat.format(Number(row.kunjungan) || 0)}</td>
                      <td className="border-b border-slate-100 px-4 py-3 text-slate-700">
                        <SampleValue values={[Number(row.tepatWaktu) || 0, Number(row.terlambat) || 0]} total={Number(row.sampelKehadiran) || 0} />
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3 text-slate-700">
                        <SampleValue values={[Number(row.identifikasiYa) || 0, Number(row.identifikasiTidak) || 0]} total={Number(row.sampelIdentifikasi) || 0} />
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3 text-slate-700">
                        {numberFormat.format(Number(row.waktuKurang60) || 0)} / {numberFormat.format(Number(row.waktuTepat60) || 0)} / {numberFormat.format(Number(row.waktuLebih60) || 0)}
                        <span className="ml-1 text-[10px] text-slate-500">({numberFormat.format(Number(row.sampelWaktuTunggu) || 0)} sampel)</span>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-3 text-slate-700">
                        {row.rataRataWaktuTunggu === null || row.rataRataWaktuTunggu === undefined
                          ? "—"
                          : `${numberFormat.format(Number(row.rataRataWaktuTunggu) || 0)} menit`}
                      </td>
                    </tr>
                  ))}
                  {rekap.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">Belum ada hasil input IMUT pada periode ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-500">
            {data.aiInsight || "Ringkasan belum tersedia."} Data diperbarui otomatis setiap menit dan hanya menampilkan rekap agregat.
          </p>
        </>
      )}
      </>
      )}
    </main>
  );
}
