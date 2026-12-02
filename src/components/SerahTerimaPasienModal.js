"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import Image from "next/image";
import { consciousnessOptions, getGcsConsciousness, getGcsScore } from "@/lib/gcs.mjs";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";

const todayLocal = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const createEmptyForm = () => ({
  no_rm: "",
  nama_pasien: "",
  jenis_kelamin: "",
  tanggal_lahir: "",
  alamat: "",
  unit_asal: "",
  unit_tujuan: "",
  tanggal: todayLocal(),
  dokter_pengirim: "",
  petugas_tujuan: "",
  diagnosis: "",
  keluhan: "",
  kesadaran: "",
  gcs_e: "",
  gcs_m: "",
  gcs_v: "",
  tensi: "",
  nadi: "",
  suhu: "",
  rr: "",
  spo2: "",
  alergi: "",
  tindakan_radiologi: false,
  radiologi_detail: "",
  tindakan_fisioterapi: false,
  fisioterapi_detail: "",
  tindakan_hemodialisa: false,
  hemodialisa_detail: "",
  tindakan_kegawatdaruratan: false,
  kegawatdaruratan_detail: "",
  tindakan_lain: false,
  tindakan_lain_detail: "",
  alat_infus: false,
  alat_drainage: false,
  alat_nasal_canul: false,
  alat_spalk: false,
  alat_ngt: false,
  alat_lain: "",
  catatan_tambahan: "",
});

const formatDate = (value, emptyValue = "—") => {
  if (!value) return emptyValue;
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
};

function PrintCheck({ checked: isChecked }) {
  return <span className={`print-check${isChecked ? " print-check-checked" : ""}`} aria-hidden="true">{isChecked ? "✓" : ""}</span>;
}

function PrintValue({ value, className = "" }) {
  const hasValue = value !== "" && value !== null && value !== undefined;
  return <span className={`print-value${hasValue ? " print-value-filled" : ""} ${className}`}>{hasValue ? value : "\u00a0"}</span>;
}

function PrintCheckItem({ checked: isChecked, label, detail }) {
  return (
    <span className="print-check-item">
      <PrintCheck checked={isChecked} />
      <span>{label}</span>
      {detail !== undefined && <PrintValue value={detail} className="print-detail-value" />}
    </span>
  );
}

function PrintForm({ form }) {
  const consciousness = getGcsConsciousness(form);

  return (
    <div id="serah-terima-print-root">
      <table className="print-form-table">
        <colgroup><col /><col /></colgroup>
        <tbody>
          <tr>
            <td colSpan={2} className="print-header-cell">
              <div className="print-letterhead">
                <div className="print-emblem">
                  <Image src="/logo-kabupaten-magelang.png" alt="" width={60} height={80} unoptimized loading="eager" />
                </div>
                <div className="print-hospital">
                  <b>RSUD MERAH PUTIH</b>
                  <b>KABUPATEN MAGELANG</b>
                  <small>Jl. Raya Magelang - Yogyakarta KM. 5 Mungkidan,<br />Danurejo, Mertoyudan, Kab. Magelang</small>
                </div>
                <div className="print-identities">
                    <div><b>NO. RM</b><PrintValue value={form.no_rm} /><span className="print-sex"><PrintCheck checked={form.jenis_kelamin === "P"} /> P &nbsp; <PrintCheck checked={form.jenis_kelamin === "L"} /> L</span></div>
                  <div><b>NAMA</b><PrintValue value={form.nama_pasien} /></div>
                  <div><b>TGL. LAHIR</b><PrintValue value={formatDate(form.tanggal_lahir, "")} /></div>
                  <div className="print-address-row"><b>ALAMAT</b><PrintValue value={form.alamat} className="print-address-value" /></div>
                </div>
              </div>
            </td>
          </tr>
          <tr><th colSpan={2} className="print-title">SERAH TERIMA PASIEN ANTAR UNIT</th></tr>
          <tr>
            <td><div className="print-field-row"><b>Dari :</b><PrintValue value={form.unit_asal} /></div></td>
            <td><div className="print-field-row"><b>Dokter pengirim :</b><PrintValue value={form.dokter_pengirim} /></div></td>
          </tr>
          <tr>
            <td><div className="print-field-row"><b>Unit Tujuan :</b><PrintValue value={form.unit_tujuan} /></div></td>
            <td><div className="print-field-row"><b>Nama petugas unit tujuan yang dihubungi :</b><PrintValue value={form.petugas_tujuan} /></div></td>
          </tr>
          <tr><td colSpan={2}><div className="print-field-row"><b>Tanggal :</b><PrintValue value={formatDate(form.tanggal, "")} /></div></td></tr>
          <tr><td colSpan={2}><div className="print-field-row"><b>Diagnosis :</b><PrintValue value={form.diagnosis} /></div></td></tr>
          <tr><th colSpan={2} className="print-section-title">1. Pemeriksaan fisik</th></tr>
          <tr>
            <td colSpan={2}>
              <div className="print-exam-row"><span className="print-bullet">•</span><b>Keluhan</b><PrintValue value={form.keluhan} /></div>
            </td>
          </tr>
          <tr>
            <td colSpan={2}>
              <div className="print-exam-row print-consciousness">
                <span className="print-bullet">•</span><b>Kesadaran</b>
                <div className="print-options">{consciousnessOptions.map(option => <span key={option.value}><PrintCheck checked={consciousness === option.value} /> {option.value}</span>)}</div>
              </div>
            </td>
          </tr>
          <tr>
            <td colSpan={2}>
              <div className="print-exam-row"><span className="print-bullet">•</span><b>GCS</b><span>E: <PrintValue value={form.gcs_e} /></span><span>M: <PrintValue value={form.gcs_m} /></span><span>V: <PrintValue value={form.gcs_v} /></span><b>GCS SKOR :</b><PrintValue value={getGcsScore(form)} /></div>
            </td>
          </tr>
          <tr>
            <td colSpan={2}>
              <div className="print-exam-row"><span className="print-bullet">•</span><b>Tanda-Tanda Vital</b><span>Tensi: <PrintValue value={form.tensi} /></span><span>Nadi: <PrintValue value={form.nadi} /></span><span>Suhu: <PrintValue value={form.suhu} /></span><span>RR: <PrintValue value={form.rr} /></span><span>SpO2: <PrintValue value={form.spo2} /></span></div>
            </td>
          </tr>
          <tr>
            <td colSpan={2}>
              <div className="print-exam-row"><span className="print-bullet">•</span><b>Riwayat Alergi</b><PrintValue value={form.alergi} /></div>
            </td>
          </tr>
          <tr><th colSpan={2} className="print-section-title">2. Pemeriksaan diagnostik/Tindakan yang akan dilakukan</th></tr>
          <tr>
            <td><PrintCheckItem checked={form.tindakan_radiologi} label="Pemeriksaan radiologi" detail={form.radiologi_detail} /></td>
            <td><PrintCheckItem checked={form.tindakan_hemodialisa} label="HEMODIALISA" detail={form.hemodialisa_detail} /></td>
          </tr>
          <tr>
            <td><PrintCheckItem checked={form.tindakan_fisioterapi} label="Fisioterapi" detail={form.fisioterapi_detail} /></td>
            <td><PrintCheckItem checked={form.tindakan_kegawatdaruratan} label="Penanganan Kegawatdaruratan" detail={form.kegawatdaruratan_detail} /></td>
          </tr>
          <tr><td colSpan={2}><PrintCheckItem checked={form.tindakan_lain} label="Lain-lain" detail={form.tindakan_lain_detail} /></td></tr>
          <tr><th colSpan={2} className="print-section-title">3. Alat yang dipasang di pasien</th></tr>
          <tr>
            <td><PrintCheckItem checked={form.alat_infus} label="Infus/transfusi set" /></td>
            <td><PrintCheckItem checked={form.alat_drainage} label="Drainage" /></td>
          </tr>
          <tr>
            <td><PrintCheckItem checked={form.alat_nasal_canul} label="Nasal canul" /></td>
            <td><PrintCheckItem checked={Boolean(form.alat_lain)} label="Lain-lain :" detail={form.alat_lain} /></td>
          </tr>
          <tr>
            <td><PrintCheckItem checked={form.alat_spalk} label="Spalk" /></td>
            <td />
          </tr>
          <tr>
            <td><PrintCheckItem checked={form.alat_ngt} label="NGT" /></td>
            <td />
          </tr>
          <tr>
            <td colSpan={2} className="print-notes-cell"><b>Catatan tambahan :</b><div>{form.catatan_tambahan || "\u00a0"}</div></td>
          </tr>
          <tr className="print-signature-row">
            <td><b>Yang Menyerahkan Pasien</b><div className="print-signature-space" /><small>(tanda tangan dan nama terang)</small></td>
            <td><b>Yang menerima pasien</b><div className="print-signature-space" /><small>(tanda tangan dan nama terang)</small></td>
          </tr>
        </tbody>
      </table>
      <footer className="print-footer">
        <span>Berilah tanda <b>✓</b> pada <PrintCheck checked={false} /> yang sesuai<br />RJ/IGD/RI 17</span>
        <span>RM</span>
      </footer>
    </div>
  );
}

function CheckboxField({ label, checked: isChecked, onChange }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
      <input type="checkbox" checked={isChecked} onChange={onChange} className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500" />
      {label}
    </label>
  );
}

export default function SerahTerimaPasienModal({ onClose }) {
  const [form, setForm] = useState(createEmptyForm);
  const [savedForm, setSavedForm] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloadingWord, setIsDownloadingWord] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const formRef = useRef(null);

  const gcsScore = useMemo(() => getGcsScore(form), [form]);
  const gcsConsciousness = getGcsConsciousness(form);

  const loadRecords = useCallback(async (searchTerm = "") => {
    setLoadingRecords(true);
    setError("");
    try {
      const response = await fetch(`/api/serah-terima-pasien?search=${encodeURIComponent(searchTerm)}`);
      const result = await response.json();
      if (response.status === 401) {
        setAuthRequired(true);
        setRecords([]);
        return;
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal memuat arsip serah terima pasien.");
      }
      setAuthRequired(false);
      setRecords(Array.isArray(result.data) ? result.data : []);
    } catch (loadError) {
      setError(loadError.message || "Gagal memuat arsip serah terima pasien.");
    } finally {
      setLoadingRecords(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loadRecords, onClose]);

  const updateField = (field, value) => {
    setForm(current => {
      const next = { ...current, [field]: value };
      if (["gcs_e", "gcs_m", "gcs_v"].includes(field)) {
        next.kesadaran = getGcsConsciousness(next);
      }
      return next;
    });
    setIsDirty(true);
    setNotice("");
  };

  const startNewForm = () => {
    setForm(createEmptyForm());
    setSavedForm(null);
    setActiveId(null);
    setIsReadOnly(false);
    setIsDirty(false);
    setError("");
    setNotice("");
    formRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openRecord = (record, readOnly = true) => {
    const recordForm = { ...record.data, kesadaran: getGcsConsciousness(record.data) };
    setForm(recordForm);
    setSavedForm(recordForm);
    setActiveId(record.id);
    setIsReadOnly(readOnly);
    setIsDirty(false);
    setError("");
    setNotice("");
    formRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(activeId ? `/api/serah-terima-pasien/${activeId}` : "/api/serah-terima-pasien", {
        method: activeId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (response.status === 401) {
        setAuthRequired(true);
        throw new Error("Sesi login tidak valid. Silakan masuk kembali untuk menyimpan data.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal menyimpan data serah terima.");
      }

      setActiveId(result.data.id);
      const saved = { ...result.data.data, kesadaran: getGcsConsciousness(result.data.data) };
      setForm(saved);
      setSavedForm(saved);
      setIsReadOnly(false);
      setIsDirty(false);
      setNotice("Data serah terima pasien berhasil disimpan.");
      await loadRecords(search);
    } catch (saveError) {
      setError(saveError.message || "Gagal menyimpan data serah terima.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (record) => {
    if (!window.confirm(`Hapus dokumen serah terima pasien ${record.nama_pasien} (No. RM ${record.no_rm})?`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/serah-terima-pasien/${record.id}`, { method: "DELETE" });
      const result = await response.json();
      if (response.status === 401) {
        setAuthRequired(true);
        throw new Error("Sesi login tidak valid. Silakan masuk kembali.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal menghapus dokumen.");
      }
      if (activeId === record.id) startNewForm();
      setNotice("Dokumen berhasil dihapus.");
      await loadRecords(search);
    } catch (deleteError) {
      setError(deleteError.message || "Gagal menghapus dokumen.");
    }
  };

  const handlePrint = async () => {
    if (!activeId || isDirty) {
      setError("Simpan perubahan terlebih dahulu sebelum mencetak.");
      return;
    }
    const printRoot = document.getElementById("serah-terima-print-root");
    if (!printRoot) {
      setError("Form cetak tidak tersedia. Muat ulang halaman lalu coba kembali.");
      return;
    }

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setError("Jendela cetak diblokir browser. Izinkan pop-up lalu coba kembali.");
      return;
    }

    setError("");
    try {
      const printCopy = printRoot.cloneNode(true);
      printCopy.style.setProperty("display", "block", "important");
      printCopy.style.setProperty("position", "static", "important");
      printCopy.style.setProperty("width", "190mm", "important");
      printCopy.style.setProperty("margin", "0 auto", "important");
      printCopy.style.setProperty("visibility", "visible", "important");
      printCopy.querySelectorAll("img").forEach(image => {
        image.src = image.src;
      });

      const printStyles = Array.from(document.querySelectorAll("style"))
        .filter(style => style.textContent.includes("#serah-terima-print-root"))
        .map(style => style.outerHTML)
        .join("");
      printWindow.document.open();
      printWindow.document.write(`<!doctype html>
        <html lang="id">
          <head>
            <meta charset="utf-8">
            <title>Serah Terima Pasien Antar Unit</title>
            ${printStyles}
            <style>
              @page { size: A4 portrait; margin: 8mm 9mm; }
              html, body { margin: 0; padding: 0; background: #fff; }
              #serah-terima-print-root, #serah-terima-print-root * { visibility: visible !important; }
              #serah-terima-print-root { display: block !important; position: static !important; width: 190mm !important; margin: 0 auto !important; }
            </style>
          </head>
          <body>${printCopy.outerHTML}</body>
        </html>`);
      printWindow.document.close();

      await Promise.all(Array.from(printWindow.document.images, image => {
        if (image.complete) {
          return image.naturalWidth > 0
            ? Promise.resolve()
            : Promise.reject(new Error("Logo rumah sakit gagal dimuat untuk cetak."));
        }
        return new Promise((resolve, reject) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", () => reject(new Error("Logo rumah sakit gagal dimuat untuk cetak.")), { once: true });
        });
      }));
      await new Promise(resolve => printWindow.requestAnimationFrame(() => printWindow.requestAnimationFrame(resolve)));
      printWindow.onafterprint = () => printWindow.close();
      printWindow.focus();
      printWindow.print();
    } catch (printError) {
      printWindow.close();
      setError(printError.message || "Gagal menyiapkan tampilan cetak.");
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeId || isDirty) {
      setError("Simpan perubahan terlebih dahulu sebelum mengunduh PDF.");
      return;
    }
    const printRoot = document.getElementById("serah-terima-print-root");
    if (!printRoot) {
      setError("Form cetak tidak tersedia. Muat ulang halaman lalu coba kembali.");
      return;
    }

    const previousStyle = printRoot.getAttribute("style");
    setError("");
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const filename = String(form.no_rm || form.nama_pasien || activeId)
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
        .slice(0, 60);
      printRoot.style.setProperty("display", "block", "important");
      printRoot.style.setProperty("position", "fixed", "important");
      printRoot.style.setProperty("top", "0", "important");
      printRoot.style.setProperty("left", "0", "important");
      printRoot.style.setProperty("z-index", "-1", "important");
      printRoot.style.setProperty("width", "190mm", "important");
      await printRoot.querySelector("img")?.decode();
      const bounds = printRoot.getBoundingClientRect();
      const canvas = await html2canvas(printRoot, {
        backgroundColor: "#ffffff",
        scale: 3,
        useCORS: true,
        windowWidth: Math.ceil(bounds.width),
      });
      if (!canvas.width || !canvas.height) {
        throw new Error("Form tidak berhasil dirender. Silakan coba kembali.");
      }

      const margin = 7;
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const fitScale = Math.min(
        (pageWidth - margin * 2) / canvas.width,
        (pageHeight - margin * 2) / canvas.height,
      );
      const imageWidth = canvas.width * fitScale;
      const imageHeight = canvas.height * fitScale;
      const imageData = canvas.toDataURL("image/png");
      pdf.addImage(imageData, "PNG", (pageWidth - imageWidth) / 2, (pageHeight - imageHeight) / 2, imageWidth, imageHeight);
      pdf.save(`serah-terima-pasien-${filename}.pdf`);
    } catch (downloadError) {
      setError(downloadError.message || "Gagal membuat PDF.");
    } finally {
      if (previousStyle === null) printRoot.removeAttribute("style");
      else printRoot.setAttribute("style", previousStyle);
    }
  };

  const handleDownloadWord = async () => {
    if (!form.no_rm || !form.nama_pasien || !form.diagnosis) {
      setError("Lengkapi No. RM, nama pasien, dan diagnosis sebelum mengunduh Word.");
      return;
    }
    setIsDownloadingWord(true);
    setError("");
    try {
      const { downloadSerahTerimaPasienWord } = await import("@/lib/exportSerahTerimaPasien");
      await downloadSerahTerimaPasienWord(form);
    } catch (downloadError) {
      setError(downloadError.message || "Gagal membuat dokumen Word.");
    } finally {
      setIsDownloadingWord(false);
    }
  };

  const cancelEdit = () => {
    if (savedForm) {
      setForm(savedForm);
      setIsReadOnly(true);
      setIsDirty(false);
      setError("");
      setNotice("");
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[10080] flex items-center justify-center bg-slate-950/70 p-2 backdrop-blur-sm sm:p-4"
        onMouseDown={event => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="serah-terima-title"
          className="max-h-[96dvh] w-full max-w-7xl overflow-hidden rounded-2xl bg-slate-50 shadow-2xl sm:rounded-3xl"
        >
          <div className="flex items-start justify-between gap-4 bg-gradient-to-r from-slate-950 to-emerald-900 px-4 py-4 text-white sm:px-6">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-white/10 p-2 text-emerald-200"><FileText size={22} /></span>
              <div>
                <h2 id="serah-terima-title" className="text-sm font-black sm:text-lg">Serah Terima Pasien Antar Unit</h2>
                <p className="mt-1 text-[10px] text-slate-300 sm:text-xs">Isi, simpan, buka arsip, lalu cetak atau unduh PDF.</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Tutup form serah terima" className="rounded-xl p-2 text-slate-200 hover:bg-white/10 hover:text-white">
              <X size={20} />
            </button>
          </div>

          <div className="grid max-h-[calc(96dvh-4.5rem)] overflow-y-auto lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.75fr)]">
            <div ref={formRef} className="min-w-0 p-3 sm:p-5">
              {authRequired ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                  <p className="font-bold">Login diperlukan untuk mengakses data pasien.</p>
                  <a href="/login" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex rounded-lg bg-amber-800 px-4 py-2 text-xs font-bold text-white hover:bg-amber-900">
                    Masuk ke akun
                  </a>
                </div>
              ) : (
                <>
                  {error && <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"><AlertCircle size={16} className="shrink-0" />{error}</p>}
                  {notice && <p role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800"><CheckCircle2 size={16} />{notice}</p>}

                  <form onSubmit={handleSave} className="space-y-4">
                    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          <h3 className="text-xs font-black uppercase tracking-wide text-slate-800">Identitas pasien &amp; tujuan</h3>
                          {activeId && <p className="mt-1 text-[10px] font-semibold text-slate-500">Dokumen #{activeId} · {isReadOnly ? "Mode lihat" : isDirty ? "Perubahan belum disimpan" : "Tersimpan"}</p>}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {isReadOnly && <button type="button" onClick={() => setIsReadOnly(false)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[10px] font-bold text-blue-800"><Edit3 size={13} /> Ubah</button>}
                          {activeId && !isReadOnly && <button type="button" onClick={cancelEdit} className="rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-600">Batal edit</button>}
                          <button type="button" onClick={startNewForm} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-[10px] font-bold text-white"><Plus size={13} /> Form baru</button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="text-[10px] font-bold uppercase text-slate-500">No. Rekam Medis *
                          <input required disabled={isReadOnly} maxLength={80} value={form.no_rm} onChange={event => updateField("no_rm", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <div className="text-[10px] font-bold uppercase text-slate-500">Jenis kelamin
                          <div className="mt-2 flex gap-4">
                            {["P", "L"].map(value => (
                              <label key={value} className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                                <input type="radio" name="jenis_kelamin" value={value} disabled={isReadOnly} checked={form.jenis_kelamin === value} onChange={() => updateField("jenis_kelamin", value)} />
                                {value === "P" ? "Perempuan (P)" : "Laki-laki (L)"}
                              </label>
                            ))}
                          </div>
                        </div>
                        <label className="text-[10px] font-bold uppercase text-slate-500">Nama pasien *
                          <input required disabled={isReadOnly} maxLength={200} value={form.nama_pasien} onChange={event => updateField("nama_pasien", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500">Tanggal lahir
                          <input type="date" disabled={isReadOnly} value={form.tanggal_lahir} onChange={event => updateField("tanggal_lahir", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500 sm:col-span-2">Alamat
                          <textarea disabled={isReadOnly} rows={2} maxLength={1000} value={form.alamat} onChange={event => updateField("alamat", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500">Dari unit *
                          <input required disabled={isReadOnly} maxLength={160} value={form.unit_asal} onChange={event => updateField("unit_asal", event.target.value)} placeholder="Contoh: Poliklinik Penyakit Dalam" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500">Unit tujuan *
                          <input required disabled={isReadOnly} maxLength={160} value={form.unit_tujuan} onChange={event => updateField("unit_tujuan", event.target.value)} placeholder="Contoh: Bangsal / IGD" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500">Tanggal serah terima *
                          <input required type="date" disabled={isReadOnly} value={form.tanggal} onChange={event => updateField("tanggal", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500">Dokter pengirim
                          <input disabled={isReadOnly} maxLength={200} value={form.dokter_pengirim} onChange={event => updateField("dokter_pengirim", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500 sm:col-span-2">Nama petugas unit tujuan yang dihubungi
                          <input disabled={isReadOnly} maxLength={200} value={form.petugas_tujuan} onChange={event => updateField("petugas_tujuan", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500 sm:col-span-2">Diagnosis *
                          <textarea required disabled={isReadOnly} rows={2} maxLength={2000} value={form.diagnosis} onChange={event => updateField("diagnosis", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                      </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <h3 className="mb-3 border-b border-slate-100 pb-3 text-xs font-black uppercase tracking-wide text-slate-800">1. Pemeriksaan fisik</h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="text-[10px] font-bold uppercase text-slate-500 sm:col-span-2">Keluhan
                          <textarea disabled={isReadOnly} rows={2} maxLength={2000} value={form.keluhan} onChange={event => updateField("keluhan", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        {[
                          ["gcs_e", "GCS E (1–4)", 4],
                          ["gcs_m", "GCS M (1–6)", 6],
                          ["gcs_v", "GCS V (1–5)", 5],
                        ].map(([field, label, max]) => (
                          <label key={field} className="text-[10px] font-bold uppercase text-slate-500">{label}
                            <input type="number" min="1" max={max} disabled={isReadOnly} value={form[field]} onChange={event => updateField(field, event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                          </label>
                        ))}
                        <div className="flex items-end rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-900">GCS Skor: {gcsScore || "—"}</div>
                        <fieldset className="rounded-xl border border-slate-200 px-3 py-2 sm:col-span-2">
                          <legend className="px-1 text-[10px] font-bold uppercase text-slate-500">Kesadaran otomatis dari GCS</legend>
                          <div className="flex flex-wrap gap-x-5 gap-y-2">
                            {consciousnessOptions.map(option => (
                              <label key={option.value} className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                                <input type="checkbox" checked={gcsConsciousness === option.value} disabled className="h-4 w-4 accent-emerald-700" />
                                {option.value} ({option.range})
                              </label>
                            ))}
                          </div>
                          <p className="mt-1 text-[10px] text-slate-500">
                            {gcsScore
                              ? "Centang dihitung otomatis dari skor total GCS; skor E, M, dan V tetap dicatat."
                              : "Isi GCS E, M, dan V yang valid untuk menentukan kategori."}
                          </p>
                        </fieldset>
                        {[
                          ["tensi", "Tensi", "mmHg"],
                          ["nadi", "Nadi", "x/menit"],
                          ["suhu", "Suhu", "°C"],
                          ["rr", "RR", "x/menit"],
                          ["spo2", "SpO2", "%"],
                        ].map(([field, label, unit]) => (
                          <label key={field} className="text-[10px] font-bold uppercase text-slate-500">{label} ({unit})
                            <input disabled={isReadOnly} maxLength={40} value={form[field]} onChange={event => updateField(field, event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                          </label>
                        ))}
                        <label className="text-[10px] font-bold uppercase text-slate-500 sm:col-span-2">Riwayat alergi
                          <textarea disabled={isReadOnly} rows={2} maxLength={1000} value={form.alergi} onChange={event => updateField("alergi", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                      </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <h3 className="mb-3 border-b border-slate-100 pb-3 text-xs font-black uppercase tracking-wide text-slate-800">2. Pemeriksaan diagnostik / tindakan</h3>
                      <div className="space-y-3">
                        {[
                          ["tindakan_radiologi", "Pemeriksaan radiologi", "radiologi_detail", "Jenis pemeriksaan radiologi"],
                          ["tindakan_fisioterapi", "Fisioterapi", "fisioterapi_detail", "Keterangan fisioterapi"],
                          ["tindakan_hemodialisa", "Hemodialisa", "hemodialisa_detail", "Keterangan hemodialisa"],
                          ["tindakan_kegawatdaruratan", "Penanganan kegawatdaruratan", "kegawatdaruratan_detail", "Keterangan penanganan"],
                          ["tindakan_lain", "Lain-lain", "tindakan_lain_detail", "Keterangan tindakan lain"],
                        ].map(([checkField, label, detailField, placeholder]) => (
                          <div key={checkField} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(12rem,0.65fr)_minmax(0,1.35fr)] sm:items-center">
                            <CheckboxField label={label} checked={form[checkField]} onChange={event => updateField(checkField, event.target.checked)} />
                            <input disabled={isReadOnly} maxLength={500} value={form[detailField]} onChange={event => updateField(detailField, event.target.value)} placeholder={placeholder} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <h3 className="mb-3 border-b border-slate-100 pb-3 text-xs font-black uppercase tracking-wide text-slate-800">3. Alat yang dipasang &amp; catatan</h3>
                      <div className="flex flex-wrap gap-x-5 gap-y-3">
                        {[
                          ["alat_infus", "Infus / transfusi set"],
                          ["alat_drainage", "Drainage"],
                          ["alat_nasal_canul", "Nasal canul"],
                          ["alat_spalk", "Spalk"],
                          ["alat_ngt", "NGT"],
                        ].map(([field, label]) => (
                          <CheckboxField key={field} label={label} checked={form[field]} onChange={event => updateField(field, event.target.checked)} />
                        ))}
                      </div>
                      <label className="mt-4 block text-[10px] font-bold uppercase text-slate-500">Alat lain-lain
                        <input disabled={isReadOnly} maxLength={500} value={form.alat_lain} onChange={event => updateField("alat_lain", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                      </label>
                      <label className="mt-3 block text-[10px] font-bold uppercase text-slate-500">Catatan tambahan
                        <textarea disabled={isReadOnly} rows={3} maxLength={3000} value={form.catatan_tambahan} onChange={event => updateField("catatan_tambahan", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                      </label>
                    </section>

                    {!isReadOnly && (
                      <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
                        <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-60">
                          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                          {isSaving ? "Menyimpan..." : activeId ? "Simpan perubahan" : "Simpan dokumen"}
                        </button>
                      </div>
                    )}
                    {isReadOnly && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" onClick={handlePrint} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100"><Printer size={16} /> Cetak</button>
                        <button type="button" onClick={handleDownloadPdf} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-xs font-bold text-white hover:bg-blue-800"><Download size={16} /> Unduh PDF</button>
                        <button type="button" disabled={isDownloadingWord} onClick={handleDownloadWord} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">{isDownloadingWord ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Unduh Word</button>
                      </div>
                    )}
                    {!isReadOnly && activeId && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" disabled={!activeId || isDirty} onClick={handlePrint} title={isDirty ? "Simpan perubahan sebelum mencetak" : "Cetak dokumen"} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"><Printer size={16} /> Cetak</button>
                        <button type="button" disabled={!activeId || isDirty} onClick={handleDownloadPdf} title={isDirty ? "Simpan perubahan sebelum mengunduh" : "Unduh PDF"} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-xs font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} /> Unduh PDF</button>
                        <button type="button" disabled={!activeId || isDirty || isDownloadingWord} onClick={handleDownloadWord} title={isDirty ? "Simpan perubahan sebelum mengunduh" : "Unduh Word"} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{isDownloadingWord ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Unduh Word</button>
                      </div>
                    )}
                  </form>
                </>
              )}
            </div>

            <aside className="border-t border-slate-200 bg-white p-3 sm:p-5 lg:border-l lg:border-t-0">
              <div className="mb-3">
                <h3 className="text-xs font-black uppercase tracking-wide text-slate-800">Arsip dokumen</h3>
                <p className="mt-1 text-[10px] text-slate-500">Cari pasien yang sudah pernah disimpan.</p>
              </div>
              <form onSubmit={event => { event.preventDefault(); void loadRecords(search); }} className="mb-3 flex gap-2">
                <label className="sr-only" htmlFor="serah-terima-search">Cari pasien atau No. RM</label>
                <input id="serah-terima-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nama pasien / No. RM" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-emerald-500" />
                <button type="submit" aria-label="Cari arsip" className="rounded-xl bg-slate-900 px-3 text-white hover:bg-slate-700"><Search size={16} /></button>
              </form>

              {loadingRecords ? (
                <p className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-500"><Loader2 size={16} className="animate-spin" /> Memuat arsip...</p>
              ) : records.length > 0 ? (
                <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
                  {records.map(record => (
                    <article key={record.id} className={`rounded-xl border p-3 ${activeId === record.id ? "border-emerald-300 bg-emerald-50/60" : "border-slate-200 bg-slate-50"}`}>
                      <p className="truncate text-xs font-black text-slate-800">{record.nama_pasien}</p>
                      <p className="mt-1 text-[10px] font-semibold text-slate-500">No. RM {record.no_rm} · {formatDate(record.tanggal_serah_terima)}</p>
                      <p className="mt-1 truncate text-[10px] text-slate-500">{record.data.unit_asal} → {record.data.unit_tujuan}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => openRecord(record, true)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[9px] font-bold text-slate-700"><FileText size={12} /> Buka</button>
                        <button type="button" onClick={() => openRecord(record, false)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[9px] font-bold text-blue-800"><Edit3 size={12} /> Edit</button>
                        <button type="button" onClick={() => void handleDelete(record)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-[9px] font-bold text-red-700"><Trash2 size={12} /> Hapus</button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                  {search ? "Tidak ada dokumen yang sesuai dengan pencarian." : "Belum ada dokumen tersimpan."}
                </p>
              )}
            </aside>
          </div>
        </section>
      </div>

      <PrintForm form={form} />
      <style jsx global>{`
        #serah-terima-print-root {
          display: none;
          box-sizing: border-box;
          color: #111;
          font-family: "Times New Roman", serif;
          font-size: 8.5pt;
          line-height: 1.15;
          background: #fff;
        }
        .print-form-table {
          width: 100%;
          border: 0.7pt solid #222;
          border-collapse: collapse;
          table-layout: fixed;
          font: inherit;
        }
        .print-form-table th,
        .print-form-table td {
          border: 0.55pt solid #333;
          padding: 1mm 1.5mm;
          vertical-align: top;
          font-weight: normal;
        }
        .print-header-cell {
          padding: 0 !important;
        }
        .print-letterhead {
          display: grid;
          grid-template-columns: 11% 49% 40%;
          min-height: 19mm;
          align-items: stretch;
        }
        .print-emblem {
          display: grid;
          place-items: center;
          border-right: 0.55pt solid #333;
          padding: 1mm;
        }
        .print-emblem img {
          width: 10mm;
          height: 15mm;
          object-fit: contain;
        }
        .print-hospital {
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          border-right: 0.55pt solid #333;
          padding: 1mm;
          text-align: center;
        }
        .print-hospital b {
          font-size: 9.5pt;
        }
        .print-hospital small {
          margin-top: 0.5mm;
          font-size: 6pt;
          line-height: 1.05;
        }
        .print-identities {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 0.4mm;
          padding: 0.8mm 1.2mm;
          font-size: 7pt;
        }
        .print-identities > div {
          display: flex;
          align-items: baseline;
          gap: 1mm;
          min-height: 3.5mm;
          white-space: nowrap;
          min-width: 0;
        }
        .print-identities > div > b {
          min-width: 13mm;
          font-weight: normal;
        }
        .print-identities .print-value {
          min-width: 5mm;
        }
        .print-address-row {
          align-items: flex-start !important;
          white-space: normal !important;
        }
        .print-identities .print-address-value {
          min-width: 0;
          max-width: calc(100% - 14mm);
          white-space: normal;
          overflow-wrap: anywhere;
          line-height: 1.15;
        }
        .print-sex {
          display: inline-flex;
          align-items: center;
          gap: 0.5mm;
        }
        .print-value {
          display: inline-block;
          min-width: 12mm;
          min-height: 3.5mm;
          flex: 1 1 auto;
          box-sizing: border-box;
          padding-bottom: 0.6mm;
          background-image: repeating-linear-gradient(to right, #555 0 0.25mm, transparent 0.25mm 1mm);
          background-repeat: repeat-x;
          background-position: left bottom;
          background-size: auto 0.25mm;
          vertical-align: bottom;
          overflow-wrap: anywhere;
        }
        .print-value-filled {
          background-image: none;
        }
        .print-field-row {
          display: flex;
          align-items: baseline;
          gap: 1mm;
          min-height: 3.3mm;
        }
        .print-field-row .print-value {
          min-width: 8mm;
        }
        .print-title {
          padding: 0.8mm !important;
          text-align: center;
          font-size: 9pt;
          font-weight: bold !important;
        }
        .print-section-title {
          padding: 0.8mm 1.5mm !important;
          text-align: left;
          font-size: 8pt;
          font-weight: normal !important;
        }
        .print-check {
          display: inline-grid;
          width: 2.2mm;
          height: 2.2mm;
          flex: 0 0 2.2mm;
          place-items: center;
          border: 0.55pt solid #222;
          font-family: Arial, sans-serif;
          font-size: 6pt;
          line-height: 1;
          vertical-align: -0.3mm;
        }
        .print-check-checked {
          font-weight: bold;
        }
        .print-exam-row {
          display: flex;
          min-height: 4mm;
          align-items: baseline;
          gap: 1.5mm;
        }
        .print-bullet {
          width: 3mm;
          flex: 0 0 3mm;
          text-align: center;
        }
        .print-consciousness {
          align-items: center;
        }
        .print-options {
          display: flex;
          flex: 1;
          justify-content: space-between;
          gap: 1mm;
        }
        .print-options > span {
          white-space: nowrap;
        }
        .print-check-item {
          display: grid;
          width: 100%;
          min-height: 4mm;
          grid-template-columns: 2.2mm auto minmax(8mm, 1fr);
          align-items: baseline;
          gap: 1mm;
        }
        .print-check-item > .print-check {
          align-self: center;
        }
        .print-detail-value {
          min-width: 5mm;
        }
        .print-notes-cell {
          height: 80mm;
          vertical-align: top !important;
        }
        .print-notes-cell > div {
          margin-top: 1mm;
          white-space: pre-wrap;
        }
        .print-signature-row > td {
          height: 27mm;
          padding: 1mm 4mm !important;
          text-align: center;
        }
        .print-signature-row > td > b {
          font-weight: normal;
        }
        .print-signature-space {
          height: 15mm;
          border-bottom: 0.45pt dotted #333;
        }
        .print-signature-row small {
          font-size: 6pt;
        }
        .print-footer {
          display: flex;
          justify-content: space-between;
          margin: 2mm 1mm 0;
          font-size: 6pt;
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 9mm;
          }
          html,
          body {
            margin: 0 !important;
          }
          body * {
            visibility: hidden !important;
          }
          #serah-terima-print-root,
          #serah-terima-print-root * {
            visibility: visible !important;
          }
          #serah-terima-print-root {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            display: block !important;
            width: 190mm !important;
            box-sizing: border-box !important;
          }
          .print-form-table tr,
          .print-form-table,
          .print-signature-row,
          .print-notes-cell {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>
    </>
  );
}
