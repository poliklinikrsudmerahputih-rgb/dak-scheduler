"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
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
  Share2,
  Trash2,
  X,
} from "lucide-react";
import {
  skriningCategories,
  skriningFollowUps,
  skriningSymptoms,
  shouldOpenSerahTerima,
} from "@/lib/skrining-pasien-rajal-validation.mjs";
import { renderFormImage } from "@/lib/renderFormImage";
import ArchivePinSettings from "@/components/ArchivePinSettings";
import ArchivePinUnlock from "@/components/ArchivePinUnlock";

const categoryColors = {
  MERAH: "#ff0000",
  ORANGE: "#ffb900",
  KUNING: "#ffff00",
  HIJAU: "#8bcf45",
};
const printColorStyle = {
  printColorAdjust: "exact",
  WebkitPrintColorAdjust: "exact",
};
const maxScreeningPdfSize = 5_000_000;
const pdfImageQualities = [0.82, 0.68, 0.54, 0.4, 0.3];

const todayLocal = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const timeLocal = () => new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
}).format(new Date());

const createEmptyForm = (useCurrentDateTime = true) => ({
  no_rm: "",
  nama_pasien: "",
  jenis_kelamin: "",
  tanggal_lahir: "",
  tanggal: useCurrentDateTime ? todayLocal() : "",
  jam: useCurrentDateTime ? timeLocal() : "",
  kategori: "",
  gejala: Object.fromEntries(
    Object.values(skriningSymptoms).flatMap(options => options.map(([key]) => [key, false]))
  ),
  tindak_lanjut: "",
  petugas_skrining: "",
  ttd_petugas_skrining: "",
});

const formatDate = value => {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
};

const getSymptomLabels = form => (skriningSymptoms[form.kategori] || [])
  .filter(([key]) => form.gejala?.[key])
  .map(([, label]) => label);

export function ScreeningPrintContent({ form }) {
  const border = { border: "1px solid #222", padding: "5px 7px", verticalAlign: "top" };
  const bodyText = { fontFamily: "Arial, sans-serif", fontSize: "11pt", lineHeight: 1.4 };
  const option = (checked, label) => (
    <div key={label} style={{ display: "flex", gap: 5, margin: "2px 0" }}>
      <span style={{ display: "inline-block", width: 13, height: 13, border: "1px solid #111", textAlign: "center", lineHeight: "12px", flexShrink: 0 }}>
        {checked ? "✓" : ""}
      </span>
      <span>{label}</span>
    </div>
  );
  const idLine = (label, value) => (
    <div key={label} style={{ display: "grid", gridTemplateColumns: "105px 10px 1fr", marginBottom: 8 }}>
      <span>{label}</span><span>:</span><span style={{ borderBottom: "1px dotted #222", minHeight: 18 }}>{value || "\u00a0"}</span>
    </div>
  );

  return (
    <div className="skrining-print-content" style={{ width: "280mm", color: "#111", background: "#fff", padding: "1mm", boxSizing: "border-box", ...printColorStyle }}>
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", ...bodyText }}>
        <colgroup><col style={{ width: "50%" }} /><col style={{ width: "50%" }} /></colgroup>
        <tbody>
          <tr>
            <td style={{ ...border, height: 125, verticalAlign: "middle" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Image src="/logo-rsud-merah-putih.png" alt="Logo RSUD Merah Putih" width={75} height={75} unoptimized />
                <div style={{ flex: 1, textAlign: "center", fontWeight: 700 }}>
                  <div>DINAS KESEHATAN KABUPATEN MAGELANG</div>
                  <div style={{ marginTop: 16 }}>RSUD MERAH PUTIH KABUPATEN MAGELANG</div>
                  <div>Jln. Magelang-Yogyakarta KM 5 Mungkidan 56172</div>
                  <div style={{ marginTop: 8 }}>Telp. 0293-3202654</div>
                  <div style={{ fontSize: "9pt" }}>Website. https://rsudmerahputih.magelangkab.go.id</div>
                </div>
              </div>
            </td>
            <td rowSpan={2} style={{ ...border, padding: "12px 10px", verticalAlign: "top" }}>
              {idLine("Nama Pasien", form.nama_pasien)}
              {idLine("Jenis Kelamin", form.jenis_kelamin === "L" ? "L" : form.jenis_kelamin === "P" ? "P" : "")}
              {idLine("Tanggal Lahir", formatDate(form.tanggal_lahir))}
            </td>
          </tr>
          <tr>
            <th style={{ ...border, height: 35, textAlign: "center", fontSize: "12pt", background: "#d9d9d9", ...printColorStyle }}>
              CHECKLIST SKRINING PASIEN RAWAT JALAN
            </th>
          </tr>
        </tbody>
      </table>
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", ...bodyText }}>
        <tbody>
          <tr>
            <td style={{ ...border, width: "50%" }}>Tanggal : {formatDate(form.tanggal)}</td>
            <td style={{ ...border, width: "50%" }}>Jam : {form.jam || ""}</td>
          </tr>
        </tbody>
      </table>
      <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", ...bodyText }}>
        <colgroup>
          <col style={{ width: "16%" }} />
          {skriningCategories.map(category => <col key={category} style={{ width: "21%" }} />)}
        </colgroup>
        <tbody>
          <tr>
            <th style={{ ...border, textAlign: "center", verticalAlign: "middle" }}>KATEGORI</th>
            {skriningCategories.map(category => (
              <th key={category} style={{ ...border, height: 38, textAlign: "center", verticalAlign: "middle", backgroundColor: categoryColors[category], fontSize: "12pt", ...printColorStyle }}>
                {category}
              </th>
            ))}
          </tr>
          <tr style={{ height: 188 }}>
            <th style={{ ...border, textAlign: "left", verticalAlign: "top" }}>Tanda dan<br />Gejala</th>
            {skriningCategories.map(category => (
              <td key={category} style={border}>
                {(skriningSymptoms[category] || []).map(([key, label]) => option(form.kategori === category && form.gejala?.[key], label))}
              </td>
            ))}
          </tr>
          <tr style={{ height: 78 }}>
            <th style={{ ...border, textAlign: "left", verticalAlign: "top" }}>TINDAK LANJUT</th>
            {skriningCategories.map(category => (
              <td key={category} style={border}>
                {option(form.kategori === category, skriningFollowUps[category])}
              </td>
            ))}
          </tr>
          <tr style={{ height: 125 }}>
            <td colSpan={5} style={{ ...border, padding: "12px 20px", verticalAlign: "top" }}>
              <div style={{ display: "flex", justifyContent: "space-between", height: "100%" }}>
                <b style={{ fontStyle: "italic" }}>Beri tanda √ pada kotak yang tersedia</b>
                <div style={{ width: "42%", textAlign: "center", paddingTop: 8 }}>
                  Petugas yang melakukan Skrining
                  {form.ttd_petugas_skrining && (
                    <Image
                      src={form.ttd_petugas_skrining}
                      alt="Tanda tangan petugas skrining"
                      width={120}
                      height={55}
                      unoptimized
                      style={{ display: "block", objectFit: "contain", margin: "8px auto 0" }}
                    />
                  )}
                  <div style={{ marginTop: form.ttd_petugas_skrining ? 8 : 70, borderBottom: "1px solid #222" }}>({form.petugas_skrining || "\u00a0"})</div>
                </div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function ScreeningPrintForm({ form, printRootRef }) {
  return (
    <div ref={printRootRef} id="skrining-print-root" style={{ display: "none" }}>
      <ScreeningPrintContent form={form} />
    </div>
  );
}

export default function SkriningPasienRajalModal({
  onClose,
  onOpenSerahTerima,
  publicMode = false,
}) {
  const [form, setForm] = useState(() => createEmptyForm(false));
  const [savedForm, setSavedForm] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [hasArchiveAccess, setHasArchiveAccess] = useState(false);
  const [pendingArchiveExport, setPendingArchiveExport] = useState(null);
  const [archiveRooms, setArchiveRooms] = useState([]);
  const [archiveRoom, setArchiveRoom] = useState("");
  const [archivePinRoom, setArchivePinRoom] = useState("");
  const [loadingRooms, setLoadingRooms] = useState(publicMode);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [isLookingUpIdentity, setIsLookingUpIdentity] = useState(false);
  const [isLoadingPetugasSignature, setIsLoadingPetugasSignature] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloadingWord, setIsDownloadingWord] = useState(false);
  const [isDownloadingImage, setIsDownloadingImage] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [archivePinRequired, setArchivePinRequired] = useState(false);
  const [whatsappShareUrl, setWhatsappShareUrl] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const printRootRef = useRef(null);
  const signatureCanvasRef = useRef(null);
  const isDrawingSignatureRef = useRef(false);

  const selectedSymptoms = useMemo(() => getSymptomLabels(form), [form]);

  useEffect(() => {
    setForm(current => ({
      ...current,
      tanggal: current.tanggal || todayLocal(),
      jam: current.jam || timeLocal(),
    }));
  }, []);

  const loadRecords = useCallback(async (searchTerm = "") => {
    setLoadingRecords(true);
    setError("");
    try {
      const response = await fetch(`/api/skrining-pasien-rajal?search=${encodeURIComponent(searchTerm)}`);
      const result = await response.json();
      if (response.status === 401) {
        if (!publicMode) setAuthRequired(true);
        setArchivePinRequired(true);
        setHasArchiveAccess(false);
        setRecords([]);
        return;
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal memuat arsip skrining pasien.");
      }
      setAuthRequired(false);
      setArchivePinRequired(false);
      setHasArchiveAccess(true);
      setRecords(Array.isArray(result.data) ? result.data : []);
    } catch (loadError) {
      setArchivePinRequired(false);
      setHasArchiveAccess(false);
      setError(loadError.message || "Gagal memuat arsip skrining pasien.");
    } finally {
      setLoadingRecords(false);
    }
  }, [publicMode]);

  useEffect(() => {
    let cancelled = false;
    if (publicMode) {
      fetch("/api/skrining-pasien-rajal/public")
        .then(async response => {
          const result = await response.json();
          if (!response.ok || !result.success || !Array.isArray(result.data?.rooms)) {
            throw new Error(result.error || "Gagal memuat daftar ruangan.");
          }
          if (!cancelled) {
            const rooms = result.data.rooms.filter(room => typeof room === "string" && room.trim());
            setArchiveRooms(rooms);
            if (rooms.length === 1) {
              setArchiveRoom(rooms[0]);
              setArchivePinRoom(rooms[0]);
            } else {
              setArchivePinRoom(current => rooms.includes(current) ? current : "");
            }
          }
        })
        .catch(loadError => {
          if (!cancelled) setError(loadError.message || "Gagal memuat daftar ruangan.");
        })
        .finally(() => {
          if (!cancelled) setLoadingRooms(false);
        });
    }
    void loadRecords();
    return () => { cancelled = true; };
  }, [loadRecords, publicMode]);

  useEffect(() => {
    const handleKeyDown = event => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const updateField = (field, value) => {
    setForm(current => ({ ...current, [field]: value }));
    setIsDirty(true);
    setNotice("");
  };

  const handleArchiveRoomChange = value => {
    setArchiveRoom(value);
    setForm(current => ({
      ...current,
      nama_pasien: "",
      jenis_kelamin: "",
      tanggal_lahir: "",
      ttd_petugas_skrining: "",
    }));
    setIsDirty(true);
    setNotice("");
  };

  const handleIdentityLookup = async () => {
    const noRm = form.no_rm.trim();
    if (!noRm) return;
    if (publicMode && !archiveRoom) {
      setNotice("Pilih ruangan arsip sebelum mencari identitas berdasarkan No. RM.");
      return;
    }

    setIsLookingUpIdentity(true);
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
        }));
        setIsDirty(true);
        setNotice("Identitas pasien ditemukan berdasarkan No. RM.");
        setError("");
      } else {
        setNotice("No. RM belum tersimpan di ruangan ini. Lengkapi identitas pasien.");
      }
    } catch (lookupError) {
      setError(lookupError.message || "Gagal mencari identitas pasien.");
    } finally {
      setIsLookingUpIdentity(false);
    }
  };

  const handlePetugasNameChange = value => {
    setForm(current => ({
      ...current,
      petugas_skrining: value,
      ttd_petugas_skrining: current.petugas_skrining === value ? current.ttd_petugas_skrining : "",
    }));
    setIsDirty(true);
    setNotice("");
  };

  const loadPetugasSignature = async () => {
    const namaPetugas = form.petugas_skrining.trim().replace(/\s+/g, " ");
    if (!namaPetugas || (publicMode && !archiveRoom)) return;
    setIsLoadingPetugasSignature(true);
    try {
      const ruangan = publicMode ? archiveRoom : "";
      const response = await fetch(
        `/api/skrining-pasien-rajal/tanda-tangan?ruangan=${encodeURIComponent(ruangan)}&nama_petugas=${encodeURIComponent(namaPetugas)}`
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal memuat tanda tangan petugas.");
      }
      if (result.data?.signature) {
        setForm(current => current.petugas_skrining.trim().replace(/\s+/g, " ").toLocaleUpperCase("id-ID") === namaPetugas.toLocaleUpperCase("id-ID")
          && !current.ttd_petugas_skrining
          ? { ...current, ttd_petugas_skrining: result.data.signature }
          : current);
        setIsDirty(true);
        setNotice("Tanda tangan tersimpan ditemukan untuk nama petugas ini.");
      }
    } catch (signatureError) {
      setError(signatureError.message || "Gagal memuat tanda tangan petugas.");
    } finally {
      setIsLoadingPetugasSignature(false);
    }
  };

  useEffect(() => {
    const canvas = signatureCanvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!form.ttd_petugas_skrining) return;
    const image = new window.Image();
    image.onload = () => context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.src = form.ttd_petugas_skrining;
    return () => { image.onload = null; };
  }, [form.ttd_petugas_skrining]);

  const handleSignaturePointerDown = event => {
    if (isReadOnly) return;
    const canvas = signatureCanvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    event.preventDefault();
    const bounds = canvas.getBoundingClientRect();
    const scaleX = canvas.width / bounds.width;
    context.strokeStyle = "#0f172a";
    context.lineWidth = Math.max(2, scaleX * 2);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo((event.clientX - bounds.left) * scaleX, (event.clientY - bounds.top) * (canvas.height / bounds.height));
    context.lineTo((event.clientX - bounds.left) * scaleX + 0.1, (event.clientY - bounds.top) * (canvas.height / bounds.height) + 0.1);
    context.stroke();
    isDrawingSignatureRef.current = true;
    canvas.setPointerCapture(event.pointerId);
  };

  const handleSignaturePointerMove = event => {
    if (!isDrawingSignatureRef.current) return;
    const canvas = signatureCanvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const bounds = canvas.getBoundingClientRect();
    context.lineTo(
      (event.clientX - bounds.left) * (canvas.width / bounds.width),
      (event.clientY - bounds.top) * (canvas.height / bounds.height),
    );
    context.stroke();
  };

  const finishSignatureDrawing = () => {
    const canvas = signatureCanvasRef.current;
    if (!canvas || !isDrawingSignatureRef.current) return;
    isDrawingSignatureRef.current = false;
    updateField("ttd_petugas_skrining", canvas.toDataURL("image/png"));
  };

  const updateSymptom = (key, value) => {
    setForm(current => ({ ...current, gejala: { ...current.gejala, [key]: value } }));
    setIsDirty(true);
    setNotice("");
  };

  const selectCategory = category => {
    setForm(current => ({
      ...current,
      kategori: category,
      tindak_lanjut: skriningFollowUps[category],
      gejala: Object.fromEntries(
        Object.keys(current.gejala).map(key => [key, skriningSymptoms[category].some(([symptomKey]) => symptomKey === key) ? current.gejala[key] : false])
      ),
    }));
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
    setWhatsappShareUrl("");
  };

  const openRecord = (record, readOnly = true) => {
    const recordForm = { ...createEmptyForm(), ...record.data };
    setForm(recordForm);
    setSavedForm(recordForm);
    setActiveId(record.id);
    setIsReadOnly(readOnly);
    setIsDirty(false);
    setError("");
    setNotice("");
    setWhatsappShareUrl("");
  };

  const handleSave = async event => {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const endpoint = publicMode
        ? "/api/skrining-pasien-rajal/public"
        : activeId
          ? `/api/skrining-pasien-rajal/${activeId}`
          : "/api/skrining-pasien-rajal";
      const response = await fetch(endpoint, {
        method: publicMode ? "POST" : activeId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(publicMode ? { ...form, archiveRoom } : form),
      });
      const result = await response.json();
      if (response.status === 401) {
        setAuthRequired(true);
        throw new Error("Sesi login tidak valid. Silakan masuk kembali untuk menyimpan data.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal menyimpan skrining pasien.");
      }

      const isNewScreening = !activeId;
      const saved = { ...result.data, id: result.data.id };
      setForm(saved);
      setSavedForm(saved);
      setActiveId(saved.id);
      setIsReadOnly(true);
      setIsDirty(false);
      setNotice("Checklist skrining berhasil disimpan.");
      if (!publicMode || hasArchiveAccess) await loadRecords(search);

      if (isNewScreening && shouldOpenSerahTerima(saved.kategori)) {
        onOpenSerahTerima?.(saved, publicMode ? archiveRoom : "");
      }
    } catch (saveError) {
      setError(saveError.message || "Gagal menyimpan skrining pasien.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async record => {
    if (!window.confirm(`Hapus checklist skrining pasien ${record.nama_pasien}?`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/skrining-pasien-rajal/${record.id}`, { method: "DELETE" });
      const result = await response.json();
      if (response.status === 401) {
        setAuthRequired(true);
        throw new Error("Sesi login tidak valid. Silakan masuk kembali.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal menghapus dokumen.");
      }
      if (activeId === record.id) startNewForm();
      setNotice("Checklist berhasil dihapus.");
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
    const printRoot = document.getElementById("skrining-print-root");
    if (!printRoot) {
      setError("Form cetak tidak tersedia. Muat ulang halaman lalu coba kembali.");
      return;
    }
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setError("Jendela cetak diblokir browser. Izinkan pop-up lalu coba kembali.");
      return;
    }

    try {
      const printCopy = printRoot.cloneNode(true);
      printCopy.style.setProperty("display", "block", "important");
      printCopy.style.setProperty("margin", "0 auto", "important");
      const styles = Array.from(document.styleSheets)
        .filter(stylesheet => !stylesheet.href || new URL(stylesheet.href).origin === window.location.origin)
        .flatMap(stylesheet => Array.from(stylesheet.cssRules))
        .map(rule => rule.cssText)
        .join("\n");
      printWindow.document.open();
      printWindow.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Checklist Skrining Pasien Rawat Jalan</title><style>${styles}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}@page{size:A4 landscape;margin:8mm}html,body{margin:0;padding:0;background:#fff}</style></head><body>${printCopy.outerHTML}</body></html>`);
      printWindow.document.close();
      await Promise.all(Array.from(printWindow.document.images, image => {
        if (image.complete) return image.naturalWidth ? Promise.resolve() : Promise.reject(new Error("Logo rumah sakit gagal dimuat untuk cetak."));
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

  const createPdfBlob = useCallback(async (exportForm, exportId) => {
    const printRoot = printRootRef.current;
    if (!printRoot) {
      throw new Error("Form cetak tidak tersedia. Muat ulang halaman lalu coba kembali.");
    }
    const previousStyle = printRoot.getAttribute("style");
    try {
      printRoot.style.setProperty("display", "block", "important");
      printRoot.style.setProperty("position", "fixed", "important");
      printRoot.style.setProperty("top", "0", "important");
      printRoot.style.setProperty("left", "0", "important");
      printRoot.style.setProperty("z-index", "-1", "important");
      printRoot.style.setProperty("width", "280mm", "important");
      await Promise.all(Array.from(printRoot.querySelectorAll("img"), image => image.decode()));
      const safeName = String(exportForm.nama_pasien || exportId).replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").slice(0, 60);
      const filename = `skrining-pasien-rajal-${safeName}.pdf`;
      const margin = 7;
      const windowWidth = Math.ceil(printRoot.getBoundingClientRect().width);

      for (const renderScale of [2, 1.5, 1]) {
        const canvas = await html2canvas(printRoot, {
          backgroundColor: "#ffffff",
          scale: renderScale,
          useCORS: true,
          windowWidth,
        });
        if (!canvas.width || !canvas.height) {
          throw new Error("Form tidak berhasil dirender. Silakan coba kembali.");
        }

        for (const quality of pdfImageQualities) {
          const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
          const pageWidth = pdf.internal.pageSize.getWidth();
          const pageHeight = pdf.internal.pageSize.getHeight();
          const scale = Math.min((pageWidth - margin * 2) / canvas.width, (pageHeight - margin * 2) / canvas.height);
          const width = canvas.width * scale;
          const height = canvas.height * scale;
          pdf.addImage(canvas.toDataURL("image/jpeg", quality), "JPEG", (pageWidth - width) / 2, (pageHeight - height) / 2, width, height);
          const blob = pdf.output("blob");
          if (blob.size <= maxScreeningPdfSize) return { blob, filename };
        }
      }

      throw new Error("PDF tidak dapat dikompresi hingga batas 5 MB. Coba unduh kembali.");
    } finally {
      if (previousStyle === null) printRoot.removeAttribute("style");
      else printRoot.setAttribute("style", previousStyle);
    }
  }, [printRootRef]);

  const createImageBlob = useCallback(async (exportForm, exportId, format) => {
    const printRoot = printRootRef.current;
    if (!printRoot) {
      throw new Error("Form cetak tidak tersedia. Muat ulang halaman lalu coba kembali.");
    }
    const previousStyle = printRoot.getAttribute("style");
    try {
      printRoot.style.setProperty("display", "block", "important");
      printRoot.style.setProperty("position", "fixed", "important");
      printRoot.style.setProperty("top", "0", "important");
      printRoot.style.setProperty("left", "0", "important");
      printRoot.style.setProperty("z-index", "-1", "important");
      printRoot.style.setProperty("width", "280mm", "important");
      const blob = await renderFormImage(printRoot, format);
      const safeName = String(exportForm.nama_pasien || exportId).replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-").slice(0, 60);
      return { blob, filename: `skrining-pasien-rajal-${safeName}.${format === "jpeg" ? "jpg" : "png"}` };
    } finally {
      if (previousStyle === null) printRoot.removeAttribute("style");
      else printRoot.setAttribute("style", previousStyle);
    }
  }, [printRootRef]);

  const downloadPdfBlob = useCallback((blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  useEffect(() => {
    if (!pendingArchiveExport) return;
    let cancelled = false;
    const frame = window.requestAnimationFrame(async () => {
      try {
        const { id, form: exportForm, format } = pendingArchiveExport;
        const { blob, filename } = format === "pdf"
          ? await createPdfBlob(exportForm, id)
          : await createImageBlob(exportForm, id, format);
        if (!cancelled) downloadPdfBlob(blob, filename);
      } catch (downloadError) {
        if (!cancelled) setError(downloadError.message || "Gagal mengunduh arsip.");
      } finally {
        if (!cancelled) setPendingArchiveExport(null);
      }
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [createImageBlob, createPdfBlob, downloadPdfBlob, pendingArchiveExport]);

  const handleArchiveExport = (record, format) => {
    setError("");
    setPendingArchiveExport({ id: record.id, form: { ...createEmptyForm(), ...record.data }, format });
  };

  const handleDownloadPdf = async () => {
    setError("");
    setWhatsappShareUrl("");
    if (!activeId || isDirty) {
      setError("Simpan perubahan terlebih dahulu sebelum mengunduh PDF.");
      return;
    }
    try {
      const { blob, filename } = await createPdfBlob(form, activeId);
      downloadPdfBlob(blob, filename);
    } catch (downloadError) {
      setError(downloadError.message || "Gagal membuat PDF.");
    }
  };

  const handleDownloadImage = async format => {
    setError("");
    if (!activeId || isDirty) {
      setError("Simpan perubahan terlebih dahulu sebelum mengunduh gambar.");
      return;
    }
    setIsDownloadingImage(true);
    try {
      const { blob, filename } = await createImageBlob(form, activeId, format);
      downloadPdfBlob(blob, filename);
    } catch (downloadError) {
      setError(downloadError.message || "Gagal mengunduh gambar.");
    } finally {
      setIsDownloadingImage(false);
    }
  };

  const handleSharePdfWhatsApp = async () => {
    setError("");
    setNotice("");
    setWhatsappShareUrl("");
    if (!activeId || isDirty) {
      setError("Simpan perubahan terlebih dahulu sebelum mengunduh PDF.");
      return;
    }
    try {
      const { blob, filename } = await createPdfBlob(form, activeId);
      const file = new File([blob], filename, { type: "application/pdf" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Dokumen Skrining Pasien",
          text: "Dokumen skrining pasien rawat jalan untuk Pokja AKP.",
        });
        setNotice("Menu berbagi selesai. Pastikan PDF dikirim ke grup Pokja AKP melalui WhatsApp.");
        return;
      }

      downloadPdfBlob(blob, filename);
      setWhatsappShareUrl(`https://wa.me/?text=${encodeURIComponent("Dokumen skrining pasien rawat jalan untuk Pokja AKP.")}`);
      setNotice("PDF sudah diunduh. Buka WhatsApp dan lampirkan file PDF tersebut ke grup Pokja AKP.");
    } catch (shareError) {
      if (shareError.name === "AbortError") return;
      setError(shareError.message || "Gagal menyiapkan PDF untuk dibagikan.");
    }
  };

  const handleDownloadWord = async () => {
    if (!activeId || isDirty) {
      setError("Simpan perubahan terlebih dahulu sebelum mengunduh Word.");
      return;
    }
    setIsDownloadingWord(true);
    setError("");
    try {
      const { downloadSkriningPasienRajalWord } = await import("@/lib/exportSkriningPasienRajal");
      await downloadSkriningPasienRajalWord(form);
    } catch (downloadError) {
      setError(downloadError.message || "Gagal membuat dokumen Word.");
    } finally {
      setIsDownloadingWord(false);
    }
  };

  const inputStyle = "mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 disabled:bg-slate-100";
  const showArchive = !publicMode || hasArchiveAccess || archivePinRequired || loadingRecords;

  return (
    <>
      <div
        className="fixed inset-0 z-[10080] flex items-center justify-center bg-slate-950/70 p-2 backdrop-blur-sm sm:p-4"
        onMouseDown={event => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <section role="dialog" aria-modal="true" aria-labelledby="skrining-title" className="max-h-[96dvh] w-full max-w-7xl overflow-hidden rounded-2xl bg-slate-50 shadow-2xl">
          <header className="flex items-start justify-between gap-4 bg-gradient-to-r from-slate-950 to-teal-900 px-4 py-4 text-white sm:px-6">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-white/10 p-2 text-teal-200"><FileText size={22} /></span>
              <div>
                <h2 id="skrining-title" className="text-sm font-black sm:text-lg">Checklist Skrining Pasien Rawat Jalan</h2>
                <p className="mt-1 text-[10px] text-slate-300 sm:text-xs">Isi skrining awal, simpan arsip, lalu cetak atau unduh PDF.</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Tutup form skrining" className="rounded-xl p-2 text-slate-200 hover:bg-white/10 hover:text-white"><X size={20} /></button>
          </header>

          <div className={`grid max-h-[calc(96dvh-4.5rem)] overflow-y-auto ${showArchive ? "lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.75fr)]" : ""}`}>
            <main className="min-w-0 p-3 sm:p-5">
              {authRequired && (
                <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Sesi login tidak valid. <a href="/login" target="_blank" rel="noopener noreferrer" className="font-bold underline">Masuk ke akun</a> untuk mengakses arsip.
                </div>
              )}
              {publicMode && !loadingRecords && archivePinRequired && (
                <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Untuk membuka arsip tanpa login, masukkan PIN ruangan pada panel arsip. Minta PIN kepada pengelola ruangan.
                </div>
              )}
              {error && <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"><AlertCircle size={16} className="shrink-0" />{error}</p>}
              {notice && (
                <div role="status" className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 size={16} />
                  <span>{notice}</span>
                  {whatsappShareUrl && <a href={whatsappShareUrl} target="_blank" rel="noopener noreferrer" className="font-black underline">Buka WhatsApp</a>}
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {activeId && <p className="text-[10px] font-semibold text-slate-500">Dokumen #{activeId} · {isReadOnly ? "Mode lihat" : isDirty ? "Perubahan belum disimpan" : "Tersimpan"}</p>}
                  <div className="ml-auto flex gap-2">
                    {isReadOnly && !publicMode && <button type="button" onClick={() => setIsReadOnly(false)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[10px] font-bold text-blue-800"><Edit3 size={13} /> Ubah</button>}
                    {activeId && !isReadOnly && <button type="button" onClick={() => { setForm(savedForm); setIsReadOnly(true); setIsDirty(false); setError(""); }} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-600">Batal edit</button>}
                    <button type="button" onClick={startNewForm} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-[10px] font-bold text-white"><Plus size={13} /> Form baru</button>
                  </div>
                </div>

                {publicMode && (
                  <label className="block text-xs font-bold text-slate-700">Simpan arsip ke ruangan *
                    <select required disabled={isReadOnly || loadingRooms || archiveRooms.length === 0} value={archiveRoom} onChange={event => handleArchiveRoomChange(event.target.value)} className={inputStyle}>
                      <option value="">{loadingRooms ? "Memuat daftar ruangan..." : "Pilih ruangan arsip"}</option>
                      {archiveRooms.map(room => <option key={room} value={room}>{room}</option>)}
                    </select>
                  </label>
                )}

                <label className="block text-xs font-bold text-slate-700">
                  No. Rekam Medis * <span className="font-normal text-slate-500">(untuk menyambungkan identitas; tidak dicetak pada lembar)</span>
                  <input
                    required
                    disabled={isReadOnly}
                    maxLength={80}
                    value={form.no_rm}
                    onChange={event => updateField("no_rm", event.target.value)}
                    onBlur={() => void handleIdentityLookup()}
                    aria-busy={isLookingUpIdentity}
                    className={inputStyle}
                  />
                </label>

                <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
                  <div className="min-w-[880px] text-xs text-slate-900">
                    <table className="w-full table-fixed border-collapse">
                      <colgroup><col className="w-1/2" /><col className="w-1/2" /></colgroup>
                    <tbody>
                      <tr>
                        <td className="h-32 border border-slate-300 p-3">
                          <div className="flex items-center gap-3">
                            <Image src="/logo-rsud-merah-putih.png" alt="Logo RSUD Merah Putih" width={54} height={54} unoptimized />
                            <div className="flex-1 text-center text-[10px] font-bold leading-relaxed sm:text-xs">
                              <div>DINAS KESEHATAN KABUPATEN MAGELANG</div>
                              <div className="mt-2">RSUD MERAH PUTIH KABUPATEN MAGELANG</div>
                              <div>Jln. Magelang-Yogyakarta KM 5 Mungkidan 56172</div>
                              <div className="mt-1">Telp. 0293-3202654</div>
                              <div>Website. https://rsudmerahputih.magelangkab.go.id</div>
                            </div>
                          </div>
                        </td>
                        <td rowSpan={2} className="border border-slate-300 p-3 align-top">
                          <label className="mb-2 block text-xs font-semibold">Nama Pasien
                            <input required disabled={isReadOnly} maxLength={200} value={form.nama_pasien} onChange={event => updateField("nama_pasien", event.target.value)} className={inputStyle} />
                          </label>
                          <fieldset className="mb-2">
                            <legend className="text-xs font-semibold">Jenis Kelamin</legend>
                            <div className="mt-1 flex gap-4">
                              {["L", "P"].map(value => (
                                <label key={value} className="inline-flex items-center gap-2">
                                  <input required type="radio" name="skrining-jenis-kelamin" value={value} disabled={isReadOnly} checked={form.jenis_kelamin === value} onChange={() => updateField("jenis_kelamin", value)} />
                                  {value}
                                </label>
                              ))}
                              <span className="italic">(lingkari salah satu)</span>
                            </div>
                          </fieldset>
                          <label className="block text-xs font-semibold">Tanggal Lahir
                            <input type="date" disabled={isReadOnly} value={form.tanggal_lahir} onChange={event => updateField("tanggal_lahir", event.target.value)} className={inputStyle} />
                          </label>
                        </td>
                      </tr>
                      <tr>
                        <th className="border border-slate-300 bg-slate-200 p-2 text-center text-sm font-black">CHECKLIST SKRINING PASIEN RAWAT JALAN</th>
                      </tr>
                    </tbody>
                  </table>
                  <table className="w-full table-fixed border-collapse">
                    <tbody>
                      <tr>
                        <td className="w-1/2 border border-slate-300 p-2">
                          <label className="font-semibold">Tanggal :
                            <input required type="date" disabled={isReadOnly} value={form.tanggal} onChange={event => updateField("tanggal", event.target.value)} className="ml-2 border-b border-dotted border-slate-700 bg-transparent px-1 py-1 outline-none disabled:text-slate-500" />
                          </label>
                        </td>
                        <td className="w-1/2 border border-slate-300 p-2">
                          <label className="font-semibold">Jam :
                            <input required type="time" disabled={isReadOnly} value={form.jam} onChange={event => updateField("jam", event.target.value)} className="ml-2 border-b border-dotted border-slate-700 bg-transparent px-1 py-1 outline-none disabled:text-slate-500" />
                          </label>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <table className="w-full table-fixed border-collapse">
                    <colgroup>
                      <col style={{ width: "16%" }} />
                      {skriningCategories.map(category => <col key={category} style={{ width: "21%" }} />)}
                    </colgroup>
                    <tbody>
                      <tr>
                        <th className="border border-slate-300 p-2 text-center font-black">KATEGORI</th>
                        {skriningCategories.map(category => (
                          <th key={category} style={{ backgroundColor: categoryColors[category], ...printColorStyle }} className="border border-slate-300 p-2 text-center text-sm font-black">
                            <label className="inline-flex cursor-pointer items-center justify-center gap-1">
                              <input required type="radio" name="skrining-kategori" disabled={isReadOnly} checked={form.kategori === category} onChange={() => selectCategory(category)} className="accent-slate-900" />
                              {category}
                            </label>
                          </th>
                        ))}
                      </tr>
                      <tr className="h-52">
                        <th className="border border-slate-300 p-3 text-left align-top font-black">Tanda dan<br />Gejala</th>
                        {skriningCategories.map(category => (
                          <td key={category} className="border border-slate-300 p-2 align-top">
                            <div className="space-y-2">
                              {skriningSymptoms[category].map(([key, label]) => (
                                <label key={key} className={`flex items-start gap-2 leading-5 ${form.kategori !== category ? "text-slate-400" : "text-slate-800"}`}>
                                  <input type="checkbox" disabled={isReadOnly || form.kategori !== category} checked={form.gejala[key]} onChange={event => updateSymptom(key, event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-slate-900" />
                                  <span>{label}</span>
                                </label>
                              ))}
                            </div>
                          </td>
                        ))}
                      </tr>
                      <tr className="h-24">
                        <th className="border border-slate-300 p-3 text-left align-top font-black">TINDAK LANJUT</th>
                        {skriningCategories.map(category => (
                          <td key={category} className="border border-slate-300 p-2 align-top">
                            <label className="flex items-start gap-2 leading-5">
                              <input type="checkbox" checked={form.kategori === category} disabled className="mt-1 h-4 w-4 shrink-0 accent-slate-900" />
                              <span>{skriningFollowUps[category]}</span>
                            </label>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td colSpan={5} className="border border-slate-300 p-4">
                          <div className="flex min-h-32 justify-between gap-4">
                            <b className="text-xs italic">Beri tanda √ pada kotak yang tersedia</b>
                            <div className="flex w-[42%] flex-col items-center text-center text-xs">
                              <span className="font-semibold">Tanda tangan digital *</span>
                              <canvas
                                ref={signatureCanvasRef}
                                width={600}
                                height={160}
                                aria-label="Area tanda tangan digital petugas skrining"
                                onPointerDown={handleSignaturePointerDown}
                                onPointerMove={handleSignaturePointerMove}
                                onPointerUp={finishSignatureDrawing}
                                onPointerCancel={finishSignatureDrawing}
                                style={{ cursor: isReadOnly ? "not-allowed" : "crosshair" }}
                                className={`mt-2 h-auto w-full touch-none border-b border-slate-700 bg-white ${isReadOnly ? "cursor-not-allowed" : "cursor-crosshair"}`}
                              />
                              <div className="mt-1 flex w-full items-center justify-between gap-2">
                                <span>( tanda tangan digital )</span>
                                <button
                                  type="button"
                                  disabled={isReadOnly || !form.ttd_petugas_skrining}
                                  onClick={() => updateField("ttd_petugas_skrining", "")}
                                  className="text-[10px] font-semibold text-red-700 disabled:opacity-50"
                                >
                                  Hapus ttd
                                </button>
                              </div>
                              <label htmlFor="skrining-petugas-name" className="mt-3 w-full text-center font-semibold">
                                Nama petugas yang melakukan skrining *
                                <input
                                  id="skrining-petugas-name"
                                  required
                                  disabled={isReadOnly}
                                  maxLength={160}
                                  value={form.petugas_skrining}
                                  onChange={event => handlePetugasNameChange(event.target.value)}
                                  onBlur={() => void loadPetugasSignature()}
                                  aria-busy={isLoadingPetugasSignature}
                                  className="mt-1 w-full border-b border-slate-700 bg-transparent px-1 py-2 text-center outline-none disabled:text-slate-500"
                                />
                              </label>
                              {isLoadingPetugasSignature && <span className="mt-1 text-[10px]">Memeriksa tanda tangan tersimpan...</span>}
                            </div>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  </div>
                </div>

                {selectedSymptoms.length > 0 && (
                  <p className="text-[10px] text-slate-500">Gejala terpilih: {selectedSymptoms.join(", ")}</p>
                )}
                {!isReadOnly && (
                  <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
                    <button type="submit" disabled={isSaving || (publicMode && (!archiveRoom || loadingRooms))} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-xs font-black text-white hover:bg-teal-800 disabled:opacity-60">
                      {isSaving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                      {isSaving ? "Menyimpan..." : activeId ? "Simpan perubahan" : "Simpan skrining"}
                    </button>
                  </div>
                )}
                {isReadOnly && (
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" onClick={handlePrint} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-100"><Printer size={16} /> Cetak</button>
                    <button type="button" onClick={handleDownloadPdf} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-xs font-bold text-white hover:bg-blue-800"><Download size={16} /> Unduh PDF</button>
                    <button type="button" disabled={isDownloadingImage} onClick={() => handleDownloadImage("jpeg")} className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:cursor-wait disabled:opacity-60"><Download size={16} /> Unduh JPG</button>
                    <button type="button" disabled={isDownloadingImage} onClick={() => handleDownloadImage("png")} className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:cursor-wait disabled:opacity-60"><Download size={16} /> Unduh PNG</button>
                    {!publicMode && <button type="button" onClick={handleSharePdfWhatsApp} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-800"><Share2 size={16} /> Bagikan PDF ke WA</button>}
                    <button type="button" disabled={isDownloadingWord} onClick={handleDownloadWord} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-xs font-bold text-white hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60">
                      {isDownloadingWord ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Unduh Word
                    </button>
                  </div>
                )}
              </form>
            </main>

            {showArchive && (
              <aside className="border-t border-slate-200 bg-white p-3 sm:p-5 lg:border-l lg:border-t-0">
                <h3 className="text-xs font-black uppercase tracking-wide text-slate-800">Arsip skrining</h3>
                <p className="mt-1 text-[10px] text-slate-500">Cari dan buka dokumen skrining yang sudah disimpan.</p>
                {!publicMode && <ArchivePinSettings type="skrining" title="Skrining pasien" />}
                {publicMode && !hasArchiveAccess ? (
                  loadingRecords || loadingRooms ? (
                    <p className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-500"><Loader2 size={16} className="animate-spin" /> Memeriksa akses arsip...</p>
                  ) : archivePinRequired ? (
                    <ArchivePinUnlock
                      type="skrining"
                      rooms={archiveRooms}
                      room={archivePinRoom}
                      onRoomChange={setArchivePinRoom}
                      onUnlocked={() => loadRecords(search)}
                    />
                  ) : (
                    <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-[10px] text-red-800">
                      Arsip tidak dapat dimuat. Coba muat ulang atau hubungi pengelola.
                    </p>
                  )
                ) : (
                  <>
                <form onSubmit={event => { event.preventDefault(); void loadRecords(search); }} className="my-3 flex gap-2">
                  <label className="sr-only" htmlFor="skrining-search">Cari nama pasien</label>
                  <input id="skrining-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nama pasien" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-500" />
                  <button type="submit" aria-label="Cari arsip" className="rounded-xl bg-slate-900 px-3 text-white hover:bg-slate-700"><Search size={16} /></button>
                </form>
                {loadingRecords ? (
                  <p className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-500"><Loader2 size={16} className="animate-spin" /> Memuat arsip...</p>
                ) : records.length > 0 ? (
                  <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
                    {records.map(record => (
                      <article key={record.id} className={`rounded-xl border p-3 ${activeId === record.id ? "border-teal-300 bg-teal-50/60" : "border-slate-200 bg-slate-50"}`}>
                        <p className="truncate text-xs font-black text-slate-800">{record.nama_pasien}</p>
                        <p className="mt-1 text-[10px] font-semibold text-slate-500">No. RM {record.no_rm} · {formatDate(record.tanggal)} · Kategori {record.kategori}</p>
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
                  <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">{search ? "Tidak ada dokumen sesuai pencarian." : "Belum ada dokumen tersimpan."}</p>
                )}
                  </>
                )}
              </aside>
            )}
          </div>
        </section>
      </div>
      <ScreeningPrintForm form={pendingArchiveExport?.form || form} printRootRef={printRootRef} />
    </>
  );
}
