"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import Image from "next/image";
import Link from "next/link";
import { consciousnessOptions, getGcsConsciousness, getGcsScore } from "@/lib/gcs.mjs";
import { renderFormImage } from "@/lib/renderFormImage";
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
import { ScreeningPrintContent } from "@/components/SkriningPasienRajalModal";
import ArchivePinSettings from "@/components/ArchivePinSettings";
import ArchivePinUnlock from "@/components/ArchivePinUnlock";

const todayLocal = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const createEmptyForm = (useCurrentDate = true) => ({
  no_rm: "",
  nama_pasien: "",
  jenis_kelamin: "",
  tanggal_lahir: "",
  alamat: "",
  unit_asal: "",
  unit_tujuan: "",
  tanggal: useCurrentDate ? todayLocal() : "",
  dokter_pengirim: "",
  petugas_tujuan: "",
  nama_perawat: "",
  ttd_perawat: "",
  konfirmasi_perawat: false,
  nama_perawat_penerima: "",
  ttd_perawat_penerima: "",
  konfirmasi_perawat_penerima: false,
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

function DigitalSignatureSection({
  form,
  updateField,
  isReadOnly,
  required,
  signatureProfile,
  signatureProfileError,
  isSavingSignature,
  onSaveSignature,
  nameField,
  signatureField,
  confirmationField,
  heading,
  description,
}) {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const name = form[nameField] || "";
  const signature = form[signatureField] || "";
  const confirmed = form[confirmationField] === true;
  const canSavePersonalSignature = Boolean(
    signatureProfile?.nama &&
    signature &&
    confirmed &&
    name.trim().toLocaleUpperCase("id-ID") === signatureProfile.nama.trim().toLocaleUpperCase("id-ID") &&
    signature !== signatureProfile.signature
  );
  const helpId = `${signatureField}-help`;

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!signature) return;

    const signatureImage = new window.Image();
    signatureImage.onload = () => context.drawImage(signatureImage, 0, 0, canvas.width, canvas.height);
    signatureImage.src = signature;
    return () => {
      signatureImage.onload = null;
    };
  }, [signature]);

  const resetSignature = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    updateField(signatureField, "");
    updateField(confirmationField, false);
  };

  const handleNameChange = value => {
    if (signature) resetSignature();
    updateField(nameField, value);
  };

  const handlePointerDown = event => {
    if (isReadOnly) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    const scaleX = canvas.width / bounds.width;
    const x = (event.clientX - bounds.left) * scaleX;
    const y = (event.clientY - bounds.top) * (canvas.height / bounds.height);
    context.strokeStyle = "#0f172a";
    context.lineWidth = Math.max(2, scaleX * 2);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 0.1, y + 0.1);
    context.stroke();
    isDrawingRef.current = true;
    if (confirmed) updateField(confirmationField, false);
    canvas.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = event => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    context.lineTo(
      (event.clientX - bounds.left) * (canvas.width / bounds.width),
      (event.clientY - bounds.top) * (canvas.height / bounds.height),
    );
    context.stroke();
  };

  const finishDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas || !isDrawingRef.current) return;
    isDrawingRef.current = false;
    updateField(signatureField, canvas.toDataURL("image/png"));
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-2 border-b border-slate-100 pb-3 text-xs font-black uppercase tracking-wide text-slate-800">{heading}</h3>
      <p id={helpId} className="mb-3 text-xs text-slate-600">{description}</p>
      <label htmlFor={`${signatureField}-name`} className="block text-[10px] font-bold uppercase text-slate-500">
        Nama SDM / perawat / bidan *
        <input
          id={`${signatureField}-name`}
          required={required}
          disabled={isReadOnly}
          maxLength={160}
          value={name}
          onChange={event => handleNameChange(event.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100"
        />
      </label>
      {signatureProfile?.signature && !isReadOnly && (
        <label className="mt-3 block text-[10px] font-bold uppercase text-slate-500">
          Gunakan tanda tangan tersimpan untuk akun Anda
          <select
            defaultValue=""
            onChange={event => {
              if (event.target.value !== "saved") return;
              handleNameChange(signatureProfile.nama);
              updateField(signatureField, signatureProfile.signature);
              updateField(confirmationField, false);
              event.target.value = "";
            }}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800"
          >
            <option value="">Pilih nama Anda</option>
            <option value="saved">{signatureProfile.nama}</option>
          </select>
        </label>
      )}
      <div className="mt-3">
        <p className="mb-1 text-[10px] font-bold uppercase text-slate-500">Gambar tanda tangan *</p>
        <canvas
          ref={canvasRef}
          width={720}
          height={180}
          aria-label={`Area untuk menggambar tanda tangan digital: ${heading}`}
          aria-describedby={helpId}
          aria-disabled={isReadOnly}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrawing}
          onPointerCancel={finishDrawing}
          className={`h-auto w-full rounded-xl border border-dashed border-slate-400 bg-white touch-none ${isReadOnly ? "cursor-not-allowed" : "cursor-crosshair"}`}
        />
        <button
          type="button"
          disabled={isReadOnly || !signature}
          onClick={resetSignature}
          className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Hapus tanda tangan
        </button>
      </div>
      <label className="mt-3 flex items-start gap-2 text-xs font-medium text-slate-700">
        <input
          type="checkbox"
          required={required}
          disabled={isReadOnly}
          checked={confirmed}
          onChange={event => updateField(confirmationField, event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
        />
        Saya menyatakan tanda tangan digital ini milik saya dan informasi serah terima telah saya periksa.
      </label>
      {canSavePersonalSignature && (
        <button
          type="button"
          disabled={isSavingSignature}
          onClick={() => onSaveSignature(signature)}
          className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
        >
          {isSavingSignature ? "Menyimpan tanda tangan..." : "Simpan tanda tangan saya untuk berikutnya"}
        </button>
      )}
      {signatureProfileError && (
        <p role="alert" className="mt-2 text-[10px] font-semibold text-amber-700">{signatureProfileError}</p>
      )}
      <p className="mt-2 text-[10px] text-slate-500">
        Tanda tangan tersimpan hanya untuk akun Anda. Akun lain harus membuat dan menyimpan tanda tangannya sendiri.
      </p>
    </section>
  );
}

function PrintForm({ form, screeningForm }) {
  const consciousness = getGcsConsciousness(form);

  return (
    <div id="serah-terima-print-root" style={{ display: "none" }}>
      {screeningForm && (
        <div
          className="serah-terima-print-page screening-print-page"
          style={{ width: "280mm", margin: "0 auto", pageBreakAfter: "always", breakAfter: "page" }}
        >
          <ScreeningPrintContent form={screeningForm} />
        </div>
      )}
      <div className="serah-terima-print-page handover-print-page" style={{ width: "190mm", margin: "0 auto" }}>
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
            <td>
              <b>Yang Menyerahkan Pasien</b>
              {form.ttd_perawat ? (
                <>
                  <Image className="print-signature-image" src={form.ttd_perawat} alt="Tanda tangan digital perawat" width={720} height={180} unoptimized />
                  <strong className="print-signature-name">{form.nama_perawat}</strong>
                  <small>Tanda tangan digital · persetujuan dikonfirmasi</small>
                </>
              ) : (
                <>
                  <div className="print-signature-space" />
                  <small>(tanda tangan dan nama terang)</small>
                </>
              )}
            </td>
            <td>
              <b>Yang menerima pasien</b>
              {form.ttd_perawat_penerima ? (
                <>
                  <Image className="print-signature-image" src={form.ttd_perawat_penerima} alt="Tanda tangan digital perawat penerima" width={720} height={180} unoptimized />
                  <strong className="print-signature-name">{form.nama_perawat_penerima}</strong>
                  <small>Tanda tangan digital · persetujuan dikonfirmasi</small>
                </>
              ) : (
                <>
                  <div className="print-signature-space" />
                  <small>(tanda tangan dan nama terang)</small>
                </>
              )}
            </td>
          </tr>
        </tbody>
        </table>
        <footer className="print-footer">
          <span>Berilah tanda <b>✓</b> pada <PrintCheck checked={false} /> yang sesuai<br />RJ/IGD/RI 17</span>
          <span>RM</span>
        </footer>
      </div>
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

export default function SerahTerimaPasienModal({
  onClose,
  publicMode = false,
  initialData = null,
  initialArchiveRoom = "",
  attachedScreening = null,
}) {
  const [form, setForm] = useState(() => ({ ...createEmptyForm(false), ...(initialData || {}) }));
  const [savedForm, setSavedForm] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [hasArchiveAccess, setHasArchiveAccess] = useState(false);
  const [archivePinRequired, setArchivePinRequired] = useState(false);
  const [pendingArchiveExport, setPendingArchiveExport] = useState(null);
  const [archiveExportOnly, setArchiveExportOnly] = useState(false);
  const [archiveRooms, setArchiveRooms] = useState([]);
  const [archiveRoom, setArchiveRoom] = useState(initialArchiveRoom);
  const [archivePinRoom, setArchivePinRoom] = useState("");
  const [masterUnits, setMasterUnits] = useState([]);
  const [masterDoctors, setMasterDoctors] = useState([]);
  const [manualUnitAsal, setManualUnitAsal] = useState(false);
  const [manualDokterPengirim, setManualDokterPengirim] = useState(false);
  const [loadingPublicOptions, setLoadingPublicOptions] = useState(publicMode);
  const [publicOptionsError, setPublicOptionsError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloadingWord, setIsDownloadingWord] = useState(false);
  const [isDownloadingImage, setIsDownloadingImage] = useState(false);
  const [isDownloadingScreeningWord, setIsDownloadingScreeningWord] = useState(false);
  const [isLookingUpPatient, setIsLookingUpPatient] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [signatureProfile, setSignatureProfile] = useState(null);
  const [isLoadingSignatureProfile, setIsLoadingSignatureProfile] = useState(!publicMode);
  const [isSavingSignature, setIsSavingSignature] = useState(false);
  const [signatureProfileError, setSignatureProfileError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const formRef = useRef(null);

  const gcsScore = useMemo(() => getGcsScore(form), [form]);
  const gcsConsciousness = getGcsConsciousness(form);
  const doctorsForUnit = useMemo(
    () => masterDoctors.filter(doctor => doctor.klinik.toUpperCase() === form.unit_asal.trim().toUpperCase()),
    [form.unit_asal, masterDoctors]
  );

  useEffect(() => {
    setForm(current => ({
      ...current,
      tanggal: current.tanggal || todayLocal(),
    }));
  }, []);

  const loadRecords = useCallback(async (searchTerm = "") => {
    setLoadingRecords(true);
    setError("");
    try {
      const response = await fetch(`/api/serah-terima-pasien?search=${encodeURIComponent(searchTerm)}`);
      const result = await response.json();
      if (response.status === 401) {
        if (!publicMode) setAuthRequired(true);
        setArchivePinRequired(true);
        setHasArchiveAccess(false);
        setRecords([]);
        return;
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal memuat arsip serah terima pasien.");
      }
      setAuthRequired(false);
      setArchivePinRequired(false);
      setHasArchiveAccess(true);
      setRecords(Array.isArray(result.data) ? result.data : []);
    } catch (loadError) {
      setArchivePinRequired(false);
      setHasArchiveAccess(false);
      setError(loadError.message || "Gagal memuat arsip serah terima pasien.");
    } finally {
      setLoadingRecords(false);
    }
  }, [publicMode]);

  const loadPublicOptions = useCallback(async () => {
    setLoadingPublicOptions(true);
    setPublicOptionsError("");
    try {
      const response = await fetch("/api/serah-terima-pasien/public");
      const result = await response.json();
      const options = result.data;
      if (
        !response.ok ||
        !result.success ||
        !Array.isArray(options?.rooms) ||
        !Array.isArray(options?.units) ||
        !Array.isArray(options?.doctors)
      ) {
        throw new Error(result.error || "Gagal memuat data unit dan dokter.");
      }

      const rooms = options.rooms.filter(room => typeof room === "string" && room.trim());
      const units = options.units.filter(unit => typeof unit === "string" && unit.trim());
      const doctors = options.doctors.filter(doctor =>
        typeof doctor?.nama_dokter === "string" &&
        doctor.nama_dokter.trim() &&
        typeof doctor?.klinik === "string" &&
        doctor.klinik.trim()
      );
      setArchiveRooms(rooms);
      setArchiveRoom(current => current && rooms.includes(current) ? current : rooms.length === 1 ? rooms[0] : "");
      setArchivePinRoom(current => current && rooms.includes(current) ? current : rooms.length === 1 ? rooms[0] : "");
      setMasterUnits(units);
      setMasterDoctors(doctors);
      if (rooms.length === 0) setPublicOptionsError("Belum ada ruangan akun yang terdaftar.");
    } catch (loadError) {
      setPublicOptionsError(loadError.message || "Gagal memuat data unit dan dokter.");
    } finally {
      setLoadingPublicOptions(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords();
    if (publicMode) void loadPublicOptions();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loadPublicOptions, loadRecords, onClose, publicMode]);

  useEffect(() => {
    if (publicMode) return;
    let cancelled = false;
    fetch("/api/serah-terima-pasien/tanda-tangan")
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error || "Gagal memuat tanda tangan tersimpan.");
        }
        if (!cancelled) setSignatureProfile(result.data);
      })
      .catch(loadError => {
        if (!cancelled) setSignatureProfileError(loadError.message || "Gagal memuat tanda tangan tersimpan.");
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSignatureProfile(false);
      });
    return () => { cancelled = true; };
  }, [publicMode]);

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

  const savePersonalSignature = async signature => {
    setIsSavingSignature(true);
    setSignatureProfileError("");
    try {
      const response = await fetch("/api/serah-terima-pasien/tanda-tangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signature }),
      });
      const result = await response.json();
      if (response.status === 401) {
        setAuthRequired(true);
        throw new Error("Sesi login tidak valid. Silakan masuk kembali.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal menyimpan tanda tangan.");
      }
      setSignatureProfile(result.data);
      setNotice("Tanda tangan pribadi tersimpan untuk penggunaan berikutnya.");
    } catch (saveError) {
      setSignatureProfileError(saveError.message || "Gagal menyimpan tanda tangan.");
    } finally {
      setIsSavingSignature(false);
    }
  };

  const handlePatientIdentityLookup = useCallback(async () => {
    const noRm = form.no_rm.trim();
    if (!noRm) return;
    if (publicMode && !archiveRoom) {
      setError("Pilih ruangan arsip sebelum mencari identitas pasien berdasarkan No. RM.");
      return;
    }
    setIsLookingUpPatient(true);
    try {
      const endpoint = publicMode
        ? `/api/pasien-identitas/public?ruangan=${encodeURIComponent(archiveRoom)}&no_rm=${encodeURIComponent(noRm)}`
        : `/api/pasien-identitas?no_rm=${encodeURIComponent(noRm)}`;
      const response = await fetch(endpoint);
      const result = await response.json();
      if (response.status === 401) {
        setAuthRequired(true);
        throw new Error("Sesi login tidak valid. Silakan masuk kembali.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal mencari identitas pasien.");
      }
      if (result.data) {
        setForm(current => ({
          ...current,
          nama_pasien: result.data.nama_pasien,
          jenis_kelamin: result.data.jenis_kelamin,
          tanggal_lahir: result.data.tanggal_lahir,
          alamat: result.data.alamat || current.alamat,
        }));
        setIsDirty(true);
        setNotice("Identitas pasien ditemukan berdasarkan No. RM.");
        setError("");
      } else {
        setNotice("No. RM belum tersimpan di ruangan ini. Lengkapi identitas pasien dan alamat.");
      }
    } catch (lookupError) {
      setError(lookupError.message || "Gagal mencari identitas pasien.");
    } finally {
      setIsLookingUpPatient(false);
    }
  }, [archiveRoom, form.no_rm, publicMode]);

  useEffect(() => {
    if (publicMode && initialData?.no_rm && archiveRoom) {
      void handlePatientIdentityLookup();
    }
  }, [archiveRoom, handlePatientIdentityLookup, initialData?.no_rm, publicMode]);

  const handleUnitAsalSelection = value => {
    const manual = value === "__manual__";
    setManualUnitAsal(manual);
    setManualDokterPengirim(manual);
    updateField("unit_asal", manual ? "" : value);
    updateField("dokter_pengirim", "");
  };

  const handleDokterPengirimSelection = value => {
    const manual = value === "__manual__";
    setManualDokterPengirim(manual);
    updateField("dokter_pengirim", manual ? "" : value);
  };

  const startNewForm = () => {
    setForm(createEmptyForm());
    setManualUnitAsal(false);
    setManualDokterPengirim(false);
    setSavedForm(null);
    setActiveId(null);
    setIsReadOnly(false);
    setIsDirty(false);
    setError("");
    setNotice("");
    formRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openRecord = (record, readOnly = true) => {
    const recordForm = {
      ...createEmptyForm(),
      ...record.data,
      nama_perawat: record.data.nama_perawat || "",
      ttd_perawat: record.data.ttd_perawat || "",
      konfirmasi_perawat: record.data.konfirmasi_perawat === true,
      nama_perawat_penerima: record.data.nama_perawat_penerima || "",
      ttd_perawat_penerima: record.data.ttd_perawat_penerima || "",
      konfirmasi_perawat_penerima: record.data.konfirmasi_perawat_penerima === true,
      kesadaran: getGcsConsciousness(record.data),
    };
    setForm(recordForm);
    setSavedForm(recordForm);
    setActiveId(record.id);
    setIsReadOnly(readOnly);
    setIsDirty(false);
    setError("");
    setNotice("");
    formRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleArchiveExport = (record, format) => {
    setArchiveExportOnly(true);
    setPendingArchiveExport({ id: record.id, format });
    openRecord(record, true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (
      !activeId &&
      (
        !form.nama_perawat.trim() ||
        !form.ttd_perawat ||
        !form.konfirmasi_perawat ||
        !form.nama_perawat_penerima.trim() ||
        !form.ttd_perawat_penerima ||
        !form.konfirmasi_perawat_penerima
      )
    ) {
      setError("Lengkapi nama, tanda tangan digital, dan persetujuan petugas yang menyerahkan serta menerima pasien.");
      return;
    }
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        publicMode
          ? "/api/serah-terima-pasien/public"
          : activeId
            ? `/api/serah-terima-pasien/${activeId}`
            : "/api/serah-terima-pasien",
        {
          method: publicMode ? "POST" : activeId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(publicMode ? { ...form, archiveRoom } : form),
        }
      );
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
      setIsReadOnly(publicMode);
      setIsDirty(false);
      setNotice(publicMode
        ? `Dokumen tersimpan ke arsip ${archiveRoom}. Arsip dapat dibuka dengan login ruangan atau PIN yang diatur pengelola.`
        : "Data serah terima pasien berhasil disimpan.");
      if (!publicMode || hasArchiveAccess) await loadRecords(search);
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
      printCopy.style.setProperty("width", "auto", "important");
      printCopy.style.setProperty("margin", "0 auto", "important");
      printCopy.style.setProperty("visibility", "visible", "important");
      printCopy.querySelectorAll("img").forEach(image => {
        image.src = image.src;
      });

      const printStyles = Array.from(document.styleSheets)
        .filter(stylesheet => !stylesheet.href || new URL(stylesheet.href).origin === window.location.origin)
        .flatMap(stylesheet => Array.from(stylesheet.cssRules))
        .map(rule => rule.cssText)
        .join("\n");
      printWindow.document.open();
      printWindow.document.write(`<!doctype html>
        <html lang="id">
          <head>
            <meta charset="utf-8">
            <title>${attachedScreening ? "Skrining dan Serah Terima Pasien" : "Serah Terima Pasien Antar Unit"}</title>
            <style>${printStyles}</style>
            <style>
              @page handover-portrait { size: A4 portrait; margin: 8mm 9mm; }
              @page screening-landscape { size: A4 landscape; margin: 8mm; }
              .serah-terima-print-page.screening-print-page { page: screening-landscape; }
              .serah-terima-print-page.handover-print-page { page: handover-portrait; }
              html, body { margin: 0; padding: 0; background: #fff; }
              #serah-terima-print-root, #serah-terima-print-root * { visibility: visible !important; }
              #serah-terima-print-root { display: block !important; position: static !important; width: auto !important; margin: 0 auto !important; }
            </style>
          </head>
          <body class="serah-terima-print">${printCopy.outerHTML}</body>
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

  const handleDownloadPdf = useCallback(async () => {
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
    const screeningForm = archiveExportOnly ? null : attachedScreening;
    setError("");
    try {
      const filename = String(form.no_rm || form.nama_pasien || activeId)
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
        .slice(0, 60);
      printRoot.style.setProperty("display", "block", "important");
      printRoot.style.setProperty("position", "fixed", "important");
      printRoot.style.setProperty("top", "0", "important");
      printRoot.style.setProperty("left", "0", "important");
      printRoot.style.setProperty("z-index", "-1", "important");
      printRoot.style.setProperty("width", "280mm", "important");
      await Promise.all(Array.from(printRoot.querySelectorAll("img"), image => image.decode()));
      const pages = Array.from(printRoot.querySelectorAll(".serah-terima-print-page"));
      if (pages.length === 0) throw new Error("Halaman cetak tidak tersedia. Muat ulang halaman lalu coba kembali.");

      const getPageOrientation = page => page.classList.contains("screening-print-page") ? "landscape" : "portrait";
      const pdf = new jsPDF({ orientation: getPageOrientation(pages[0]), unit: "mm", format: "a4" });
      const margin = 7;
      for (const [index, page] of pages.entries()) {
        const bounds = page.getBoundingClientRect();
        const canvas = await html2canvas(page, {
          backgroundColor: "#ffffff",
          scale: 3,
          useCORS: true,
          windowWidth: Math.ceil(bounds.width),
        });
        if (!canvas.width || !canvas.height) {
          throw new Error("Form tidak berhasil dirender. Silakan coba kembali.");
        }
        if (index > 0) pdf.addPage("a4", getPageOrientation(page));
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const fitScale = Math.min(
          (pageWidth - margin * 2) / canvas.width,
          (pageHeight - margin * 2) / canvas.height,
        );
        const imageWidth = canvas.width * fitScale;
        const imageHeight = canvas.height * fitScale;
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", (pageWidth - imageWidth) / 2, (pageHeight - imageHeight) / 2, imageWidth, imageHeight);
      }
      pdf.save(`serah-terima-pasien-${filename}${screeningForm ? "-skrining" : ""}.pdf`);
    } catch (downloadError) {
      setError(downloadError.message || "Gagal membuat PDF.");
    } finally {
      if (previousStyle === null) printRoot.removeAttribute("style");
      else printRoot.setAttribute("style", previousStyle);
    }
  }, [activeId, archiveExportOnly, attachedScreening, form, isDirty]);

  const handleDownloadImage = useCallback(async format => {
    if (!activeId || isDirty) {
      setError("Simpan perubahan terlebih dahulu sebelum mengunduh gambar.");
      return;
    }
    const printRoot = document.getElementById("serah-terima-print-root");
    const printPage = printRoot?.querySelector(".handover-print-page");
    if (!printRoot || !printPage) {
      setError("Form cetak tidak tersedia. Muat ulang halaman lalu coba kembali.");
      return;
    }

    const previousStyle = printRoot.getAttribute("style");
    setError("");
    setIsDownloadingImage(true);
    try {
      printRoot.style.setProperty("display", "block", "important");
      printRoot.style.setProperty("position", "fixed", "important");
      printRoot.style.setProperty("top", "0", "important");
      printRoot.style.setProperty("left", "0", "important");
      printRoot.style.setProperty("z-index", "-1", "important");
      printRoot.style.setProperty("width", "280mm", "important");
      const blob = await renderFormImage(printPage, format);
      const safeName = String(form.no_rm || form.nama_pasien || activeId)
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
        .slice(0, 60);
      const filename = `serah-terima-pasien-${safeName}.${format === "jpeg" ? "jpg" : "png"}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (downloadError) {
      setError(downloadError.message || "Gagal mengunduh gambar.");
    } finally {
      if (previousStyle === null) printRoot.removeAttribute("style");
      else printRoot.setAttribute("style", previousStyle);
      setIsDownloadingImage(false);
    }
  }, [activeId, form, isDirty]);

  useEffect(() => {
    if (!pendingArchiveExport || activeId !== pendingArchiveExport.id || !isReadOnly) return;
    let cancelled = false;
    const frame = window.requestAnimationFrame(async () => {
      try {
        if (pendingArchiveExport.format === "pdf") await handleDownloadPdf();
        else await handleDownloadImage(pendingArchiveExport.format);
      } finally {
        if (!cancelled) {
          setPendingArchiveExport(null);
          setArchiveExportOnly(false);
        }
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [activeId, handleDownloadPdf, handleDownloadImage, isReadOnly, pendingArchiveExport]);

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

  const handleDownloadScreeningWord = async () => {
    if (!attachedScreening) return;
    setIsDownloadingScreeningWord(true);
    setError("");
    try {
      const { downloadSkriningPasienRajalWord } = await import("@/lib/exportSkriningPasienRajal");
      await downloadSkriningPasienRajalWord(attachedScreening);
    } catch (downloadError) {
      setError(downloadError.message || "Gagal mengunduh Word skrining.");
    } finally {
      setIsDownloadingScreeningWord(false);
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

  const showArchive = !publicMode || hasArchiveAccess || archivePinRequired || loadingRecords;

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

          {publicMode && (
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 sm:px-6">
              <span>Gunakan hanya jika berwenang menangani data pasien. Arsip widget memerlukan PIN dari pengelola ruangan.</span>
              <Link href="/arsip-serah-terima-pasien" className="shrink-0 font-bold text-emerald-800 underline">
                Atur PIN / buka arsip
              </Link>
            </div>
          )}

          {publicMode && archivePinRequired && (
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:px-6">
              Masukkan PIN ruangan pada panel arsip untuk melihat dokumen.
            </div>
          )}

          <div className={`grid overflow-y-auto ${showArchive ? `${publicMode ? "max-h-[calc(96dvh-7rem)]" : "max-h-[calc(96dvh-4.5rem)]"} lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.75fr)]` : "max-h-[calc(96dvh-7rem)]"}`}>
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
                          {isReadOnly && !publicMode && <button type="button" onClick={() => setIsReadOnly(false)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[10px] font-bold text-blue-800"><Edit3 size={13} /> Ubah</button>}
                          {activeId && !isReadOnly && <button type="button" onClick={cancelEdit} className="rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-bold text-slate-600">Batal edit</button>}
                          <button type="button" onClick={startNewForm} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-[10px] font-bold text-white"><Plus size={13} /> Form baru</button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {publicMode && (
                          <div>
                            <label htmlFor="serah-terima-archive-room" className="text-[10px] font-bold uppercase text-slate-500">Simpan arsip ke ruangan *</label>
                            <select
                              id="serah-terima-archive-room"
                              required
                              disabled={isReadOnly || loadingPublicOptions || archiveRooms.length === 0}
                              value={archiveRoom}
                              onChange={event => {
                                setArchiveRoom(event.target.value);
                                setForm(current => ({
                                  ...current,
                                  nama_pasien: "",
                                  jenis_kelamin: "",
                                  tanggal_lahir: "",
                                  alamat: "",
                                }));
                              }}
                              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100"
                            >
                              <option value="">{loadingPublicOptions ? "Memuat ruangan..." : "Pilih ruangan"}</option>
                              {archiveRooms.map(room => <option key={room} value={room}>{room}</option>)}
                            </select>
                            {publicOptionsError && (
                              <p role="alert" className="mt-1 text-[10px] font-semibold text-red-700">
                                {publicOptionsError}{" "}
                                <button type="button" onClick={() => void loadPublicOptions()} disabled={loadingPublicOptions} className="underline disabled:opacity-50">
                                  Coba lagi
                                </button>
                              </p>
                            )}
                          </div>
                        )}
                        <label className="text-[10px] font-bold uppercase text-slate-500">No. Rekam Medis *
                          <input required disabled={isReadOnly} maxLength={80} value={form.no_rm} onChange={event => updateField("no_rm", event.target.value)} onBlur={() => void handlePatientIdentityLookup()} aria-busy={isLookingUpPatient} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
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
                        <label className="text-[10px] font-bold uppercase text-slate-500 sm:col-span-2">Alamat (salin dari e-RM bila belum tersimpan)
                          <textarea disabled={isReadOnly} rows={2} maxLength={1000} value={form.alamat} onChange={event => updateField("alamat", event.target.value)} placeholder="Salin alamat pasien dari e-RM" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                          <span className="mt-1 block font-normal normal-case">Alamat akan tersimpan bersama No. RM untuk kunjungan berikutnya di ruangan yang sama.</span>
                        </label>
                        {publicMode ? (
                          <div>
                            <label htmlFor="serah-terima-unit-asal" className="text-[10px] font-bold uppercase text-slate-500">Dari unit *</label>
                            <select
                              id="serah-terima-unit-asal"
                              required
                              disabled={isReadOnly || loadingPublicOptions}
                              value={manualUnitAsal ? "__manual__" : form.unit_asal}
                              onChange={event => handleUnitAsalSelection(event.target.value)}
                              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100"
                            >
                              <option value="">{loadingPublicOptions ? "Memuat unit..." : "Pilih unit dari master dokter"}</option>
                              {masterUnits.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                              <option value="__manual__">Input unit/ruangan manual</option>
                            </select>
                            {manualUnitAsal && (
                              <input
                                required
                                disabled={isReadOnly}
                                maxLength={160}
                                value={form.unit_asal}
                                onChange={event => updateField("unit_asal", event.target.value)}
                                placeholder="Masukkan nama unit/ruangan"
                                aria-label="Nama unit atau ruangan manual"
                                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100"
                              />
                            )}
                          </div>
                        ) : (
                          <label className="text-[10px] font-bold uppercase text-slate-500">Dari unit *
                            <input required disabled={isReadOnly} maxLength={160} value={form.unit_asal} onChange={event => updateField("unit_asal", event.target.value)} placeholder="Contoh: Poliklinik Penyakit Dalam" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                          </label>
                        )}
                        <label className="text-[10px] font-bold uppercase text-slate-500">Unit tujuan *
                          <input required disabled={isReadOnly} maxLength={160} value={form.unit_tujuan} onChange={event => updateField("unit_tujuan", event.target.value)} placeholder="Contoh: Bangsal / IGD" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-slate-500">Tanggal serah terima *
                          <input required type="date" disabled={isReadOnly} value={form.tanggal} onChange={event => updateField("tanggal", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                        </label>
                        {publicMode ? (
                          <div>
                            <label htmlFor="serah-terima-dokter-pengirim" className="text-[10px] font-bold uppercase text-slate-500">Dokter pengirim</label>
                            {!manualUnitAsal && doctorsForUnit.length > 0 && !manualDokterPengirim ? (
                              <select
                                id="serah-terima-dokter-pengirim"
                                disabled={isReadOnly || !form.unit_asal}
                                value={form.dokter_pengirim}
                                onChange={event => handleDokterPengirimSelection(event.target.value)}
                                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100"
                              >
                                <option value="">Pilih dokter dari master</option>
                                {doctorsForUnit.map((doctor, index) => (
                                  <option key={`${doctor.nama_dokter}-${index}`} value={doctor.nama_dokter}>{doctor.nama_dokter}</option>
                                ))}
                                <option value="__manual__">Input dokter manual</option>
                              </select>
                            ) : (
                              <input
                                id="serah-terima-dokter-pengirim"
                                disabled={isReadOnly || (!manualUnitAsal && !form.unit_asal)}
                                maxLength={200}
                                value={form.dokter_pengirim}
                                onChange={event => updateField("dokter_pengirim", event.target.value)}
                                placeholder={manualUnitAsal || form.unit_asal ? "Masukkan nama dokter" : "Pilih Dari unit terlebih dahulu"}
                                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100"
                              />
                            )}
                          </div>
                        ) : (
                          <label className="text-[10px] font-bold uppercase text-slate-500">Dokter pengirim
                            <input disabled={isReadOnly} maxLength={200} value={form.dokter_pengirim} onChange={event => updateField("dokter_pengirim", event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-emerald-500 disabled:bg-slate-100" />
                          </label>
                        )}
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

                    <DigitalSignatureSection
                      form={form}
                      updateField={updateField}
                      isReadOnly={isReadOnly}
                      required={!activeId}
                      signatureProfile={signatureProfile}
                      signatureProfileError={signatureProfileError}
                      isSavingSignature={isSavingSignature || isLoadingSignatureProfile}
                      onSaveSignature={savePersonalSignature}
                      nameField="nama_perawat"
                      signatureField="ttd_perawat"
                      confirmationField="konfirmasi_perawat"
                      heading="Tanda tangan digital petugas yang menyerahkan"
                      description="Tanda tangan ini mengisi kolom “Yang Menyerahkan Pasien” pada dokumen cetak."
                    />
                    <DigitalSignatureSection
                      form={form}
                      updateField={updateField}
                      isReadOnly={isReadOnly}
                      required={!activeId}
                      signatureProfile={signatureProfile}
                      signatureProfileError={signatureProfileError}
                      isSavingSignature={isSavingSignature || isLoadingSignatureProfile}
                      onSaveSignature={savePersonalSignature}
                      nameField="nama_perawat_penerima"
                      signatureField="ttd_perawat_penerima"
                      confirmationField="konfirmasi_perawat_penerima"
                      heading="Tanda tangan digital petugas yang menerima"
                      description="Tanda tangan ini mengisi kolom “Yang menerima pasien” pada dokumen cetak."
                    />

                    {!isReadOnly && (
                      <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
                        <button type="submit" disabled={isSaving || (publicMode && (!archiveRoom || loadingPublicOptions))} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-60">
                          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                          {isSaving ? "Menyimpan..." : activeId ? "Simpan perubahan" : "Simpan dokumen"}
                        </button>
                      </div>
                    )}
                    {isReadOnly && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" onClick={handlePrint} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100"><Printer size={16} /> {attachedScreening ? "Cetak Pasien + Skrining" : "Cetak"}</button>
                        <button type="button" disabled={isDownloadingImage} onClick={() => handleDownloadImage("jpeg")} className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:cursor-wait disabled:opacity-60"><Download size={16} /> Unduh JPG</button>
                        <button type="button" disabled={isDownloadingImage} onClick={() => handleDownloadImage("png")} className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:cursor-wait disabled:opacity-60"><Download size={16} /> Unduh PNG</button>
                        <button type="button" onClick={handleDownloadPdf} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-xs font-bold text-white hover:bg-blue-800"><Download size={16} /> {attachedScreening ? "Unduh PDF Gabungan" : "Unduh PDF"}</button>
                        {attachedScreening && (
                          <button type="button" disabled={isDownloadingScreeningWord} onClick={handleDownloadScreeningWord} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-xs font-bold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60">
                            {isDownloadingScreeningWord ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Word Skrining
                          </button>
                        )}
                        <button type="button" disabled={isDownloadingWord} onClick={handleDownloadWord} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">{isDownloadingWord ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Unduh Word</button>
                      </div>
                    )}
                    {!isReadOnly && activeId && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" disabled={!activeId || isDirty} onClick={handlePrint} title={isDirty ? "Simpan perubahan sebelum mencetak" : "Cetak dokumen"} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"><Printer size={16} /> {attachedScreening ? "Cetak Pasien + Skrining" : "Cetak"}</button>
                        <button type="button" disabled={!activeId || isDirty || isDownloadingImage} onClick={() => handleDownloadImage("jpeg")} title={isDirty ? "Simpan perubahan sebelum mengunduh" : "Unduh JPG"} className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} /> Unduh JPG</button>
                        <button type="button" disabled={!activeId || isDirty || isDownloadingImage} onClick={() => handleDownloadImage("png")} title={isDirty ? "Simpan perubahan sebelum mengunduh" : "Unduh PNG"} className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} /> Unduh PNG</button>
                        <button type="button" disabled={!activeId || isDirty} onClick={handleDownloadPdf} title={isDirty ? "Simpan perubahan sebelum mengunduh" : "Unduh PDF"} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-xs font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16} /> {attachedScreening ? "Unduh PDF Gabungan" : "Unduh PDF"}</button>
                        {attachedScreening && (
                          <button type="button" disabled={!activeId || isDirty || isDownloadingScreeningWord} onClick={handleDownloadScreeningWord} title={isDirty ? "Simpan perubahan sebelum mengunduh" : "Unduh Word skrining"} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-xs font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">
                            {isDownloadingScreeningWord ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Word Skrining
                          </button>
                        )}
                        <button type="button" disabled={!activeId || isDirty || isDownloadingWord} onClick={handleDownloadWord} title={isDirty ? "Simpan perubahan sebelum mengunduh" : "Unduh Word"} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{isDownloadingWord ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Unduh Word</button>
                      </div>
                    )}
                  </form>
                </>
              )}
            </div>

            {showArchive && <aside className="border-t border-slate-200 bg-white p-3 sm:p-5 lg:border-l lg:border-t-0">
              <div className="mb-3">
                <h3 className="text-xs font-black uppercase tracking-wide text-slate-800">Arsip dokumen</h3>
                <p className="mt-1 text-[10px] text-slate-500">Cari pasien yang sudah pernah disimpan.</p>
              </div>
              {!publicMode && <ArchivePinSettings type="serah-terima" title="Serah terima pasien" />}
              {publicMode && !hasArchiveAccess ? (
                loadingRecords || loadingPublicOptions ? (
                  <p className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-500"><Loader2 size={16} className="animate-spin" /> Memeriksa akses arsip...</p>
                ) : archivePinRequired ? (
                  <ArchivePinUnlock
                    type="serah-terima"
                    rooms={archiveRooms}
                    room={archivePinRoom}
                    onRoomChange={setArchivePinRoom}
                    onUnlocked={() => loadRecords(search)}
                  />
                ) : (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-[10px] text-red-800">
                    Arsip tidak dapat dimuat. Coba muat ulang atau hubungi pengelola.
                  </p>
                )
              ) : (
                <>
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
                        {["jpeg", "png", "pdf"].map(format => (
                          <button
                            key={format}
                            type="button"
                            disabled={Boolean(pendingArchiveExport)}
                            onClick={() => handleArchiveExport(record, format)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[9px] font-bold uppercase text-blue-800 disabled:cursor-wait disabled:opacity-60"
                          >
                            {pendingArchiveExport?.id === record.id && pendingArchiveExport.format === format
                              ? <Loader2 size={12} className="animate-spin" />
                              : <Download size={12} />}
                            {format === "jpeg" ? "JPG" : format === "png" ? "PNG" : "PDF"}
                          </button>
                        ))}
                        {!publicMode && <button type="button" onClick={() => openRecord(record, false)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[9px] font-bold text-blue-800"><Edit3 size={12} /> Edit</button>}
                        {!publicMode && <button type="button" onClick={() => void handleDelete(record)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-[9px] font-bold text-red-700"><Trash2 size={12} /> Hapus</button>}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                  {search ? "Tidak ada dokumen yang sesuai dengan pencarian." : "Belum ada dokumen tersimpan."}
                </p>
              )}
                </>
              )}
            </aside>}
          </div>
        </section>
      </div>

      <PrintForm form={form} screeningForm={archiveExportOnly ? null : attachedScreening} />
    </>
  );
}
