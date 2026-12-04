import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  PageOrientation,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType
} from "docx";
import { saveAs } from "file-saver";
import { jsPDF } from "jspdf";

const pageWidth = 16838;
const pageHeight = 11906;
const pageMargin = 500;
const contentWidth = pageWidth - pageMargin * 2;
const border = { style: BorderStyle.SINGLE, size: 5, color: "333333" };
const borders = { top: border, bottom: border, left: border, right: border };
const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
const sampleColumnWidths = [500, 2500, 1500, 7500, 1000, 1000, 1838];
const numberFormat = new Intl.NumberFormat("id-ID");

function paragraph(text, options = {}) {
  const runs = Array.isArray(text)
    ? text
    : [new TextRun({
        text: String(text ?? ""),
        bold: Boolean(options.bold),
        font: "Arial",
        size: options.size || 16
      })];

  return new Paragraph({
    alignment: options.alignment || AlignmentType.LEFT,
    spacing: { before: options.before || 0, after: options.after ?? 60, line: 220 },
    children: runs
  });
}

function cell(content, width, options = {}) {
  const children = Array.isArray(content) ? content : [paragraph(content, {
    alignment: options.alignment || AlignmentType.CENTER,
    bold: options.bold,
    size: options.size || 14,
    after: 0
  })];

  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    margins: { top: 65, bottom: 65, left: 70, right: 70 },
    verticalAlign: VerticalAlign.CENTER,
    borders: options.noBorders ? noBorders : borders,
    ...(options.shading ? { shading: { type: ShadingType.CLEAR, fill: options.shading } } : {}),
    children
  });
}

function formatDate(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(value || "—");
}

function formatPeriod(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})$/);
  if (!match) return String(value || "—");
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" })
    .format(new Date(Number(match[1]), Number(match[2]) - 1, 1));
}

function pdfText(value) {
  return String(value ?? "")
    .replace(/[—–]/g, "-")
    .replace(/≥/g, ">=")
    .replace(/·/g, " - ");
}

function formatSampleSource(indicator, sample) {
  if (indicator?.source === "attendance") {
    return `Jadwal ${sample.jam_jadwal_master || "—"}; hadir ${sample.jam_hadir_aktual || "—"}; terlambat ${Number(sample.menit_terlambat) || 0} menit`;
  }
  if (indicator?.source === "identification") {
    return `Identifikasi: ${sample.identifikasi_pra_tindakan || "—"}`;
  }
  return `Waktu tunggu: ${Number(sample.waktu_tunggu_menit) || 0} menit`;
}

function safeFilename(value) {
  return String(value || "validasi-imut")
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "validasi-imut";
}

function assertCompleteReport(report) {
  if (
    report?.validation?.status !== "submitted" ||
    !Array.isArray(report.samples) ||
    report.samples.length === 0
  ) {
    throw new Error("Hasil validasi yang sudah dikirim belum tersedia untuk diunduh.");
  }
}

async function fetchLogoDataUrl() {
  const logoResponse = await fetch("/logo-kabupaten-magelang.png");
  if (!logoResponse.ok) {
    throw new Error("Logo rumah sakit gagal dimuat untuk dokumen validasi.");
  }
  const blob = await logoResponse.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Logo rumah sakit gagal dibaca."));
    reader.readAsDataURL(blob);
  });
}

function buildPdfReport(report, logoData) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const tableWidth = pageWidth - margin * 2;
  const columnWidths = [10, 42, 26, 110, 24, 24, 25];
  const headers = ["No", "Tanggal / petugas", "No. RM", "Data sumber", "Pengumpul", "Validator", "Sesuai?"];
  const fontFamily = "helvetica";

  const addPageHeading = () => {
    pdf.addImage(logoData, "PNG", margin, 8, 14, 18);
    pdf.setFont(fontFamily, "bold");
    pdf.setFontSize(11);
    pdf.text("PEMERINTAH KABUPATEN MAGELANG", pageWidth / 2, 11, { align: "center" });
    pdf.setFontSize(13);
    pdf.text("RUMAH SAKIT UMUM DAERAH MERAH PUTIH", pageWidth / 2, 17, { align: "center" });
    pdf.setFont(fontFamily, "normal");
    pdf.setFontSize(8);
    pdf.text("Jl. Raya Magelang - Yogyakarta KM. 5 Mungkidan, Danurejo, Mertoyudan, Kab. Magelang", pageWidth / 2, 22, { align: "center" });
    pdf.setFont(fontFamily, "bold");
    pdf.setFontSize(12);
    pdf.text("FORMULIR VALIDASI DATA INDIKATOR MUTU", pageWidth / 2, 34, { align: "center" });
    pdf.setFont(fontFamily, "normal");
    pdf.setFontSize(9);
    pdf.text(pdfText(`Periode: ${formatPeriod(report.period)} | Indikator: ${report.indicator?.label || report.validation.indikator_nama}`), margin, 41);
    pdf.text(
      `Populasi: ${numberFormat.format(Number(report.population) || 0)} | Target sampel: ${numberFormat.format(Number(report.target) || 0)} | Metode: Simple random sampling`,
      margin,
      47
    );
    pdf.setFont(fontFamily, "bold");
    pdf.text(
      pdfText(`MCA Agreement: ${report.mca.matches}/${report.mca.total} = ${report.mca.agreement}% | ${report.mca.isValid ? `Memenuhi ambang >= ${report.threshold}%` : `Belum memenuhi ambang < ${report.threshold}%`}`),
      margin,
      53
    );
  };

  const addTableHeading = (top) => {
    pdf.setFont(fontFamily, "bold");
    pdf.setFontSize(7.5);
    pdf.setFillColor(222, 231, 242);
    let x = margin;
    headers.forEach((header, index) => {
      pdf.rect(x, top, columnWidths[index], 8, "FD");
      const lines = pdf.splitTextToSize(header, columnWidths[index] - 2);
      pdf.text(lines, x + columnWidths[index] / 2, top + 3, { align: "center" });
      x += columnWidths[index];
    });
    return top + 8;
  };

  addPageHeading();
  let y = addTableHeading(58);
  pdf.setFont(fontFamily, "normal");
  pdf.setFontSize(7.5);

  for (let index = 0; index < report.samples.length; index += 1) {
    const sample = report.samples[index];
    const dateAndDoctor = `${formatDate(sample.tanggal)}\n${sample.nama_dokter || "-"} - ${sample.klinik || "-"}`;
    const source = formatSampleSource(report.indicator, sample);
    const values = [
      String(index + 1),
      dateAndDoctor,
      String(sample.no_rm || "-"),
      source,
      String(sample.collector_code || "-"),
      String(sample.validator_code || "-"),
      sample.collector_code === sample.validator_code ? "Sesuai" : "Tidak sesuai"
    ];
    const wrapped = values.map((value, column) => pdf.splitTextToSize(pdfText(value), columnWidths[column] - 2));
    const rowHeight = Math.max(8, ...wrapped.map((lines) => lines.length * 3.5 + 2));

    if (y + rowHeight > pageHeight - 22) {
      pdf.addPage();
      addPageHeading();
      y = addTableHeading(58);
      pdf.setFont(fontFamily, "normal");
      pdf.setFontSize(7.5);
    }

    let x = margin;
    wrapped.forEach((lines, column) => {
      if (index % 2 === 1) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(x, y, columnWidths[column], rowHeight, "F");
      }
      pdf.rect(x, y, columnWidths[column], rowHeight);
      pdf.text(lines, x + 1, y + 3.5);
      x += columnWidths[column];
    });
    y += rowHeight;
  }

  const justificationLines = pdf.splitTextToSize(
    pdfText(`Justifikasi: ${report.validation.justifikasi || "-"}`),
    tableWidth
  );
  const signatureBlockHeight = 29;
  if (y + justificationLines.length * 4 + signatureBlockHeight + 10 > pageHeight - 8) {
    pdf.addPage();
    addPageHeading();
    y = 58;
  }
  y += 6;
  pdf.setFont(fontFamily, "bold");
  pdf.setFontSize(8);
  pdf.text(justificationLines, margin, y);
  y += justificationLines.length * 4 + 8;
  pdf.setFont(fontFamily, "normal");
  pdf.text(
    pdfText(`Keterangan: E = numerator; D = denominator; B = eksklusi. Tanggal validasi: ${formatDate(String(report.validation.submitted_at || "").slice(0, 10))}`),
    margin,
    y
  );
  y += 12;
  const signatureWidth = tableWidth / 2;
  pdf.text("Petugas pengumpul data", margin + signatureWidth / 2, y, { align: "center" });
  pdf.text("Validator Karu / Koordinator", margin + signatureWidth * 1.5, y, { align: "center" });
  y += 13;
  pdf.setFont(fontFamily, "bold");
  pdf.text(pdfText(report.validation.dibuat_oleh_nama || "(................................)"), margin + signatureWidth / 2, y, { align: "center" });
  pdf.text(pdfText(report.validation.validator_nama || "(................................)"), margin + signatureWidth * 1.5, y, { align: "center" });
  pdf.setFont(fontFamily, "normal");
  if (report.validation.validator_role) {
    pdf.text(pdfText(report.validation.validator_role), margin + signatureWidth * 1.5, y + 4, { align: "center" });
  }

  return pdf;
}

export async function downloadImutValidationPdf(report) {
  assertCompleteReport(report);
  const logoData = await fetchLogoDataUrl();
  const pdf = buildPdfReport(report, logoData);
  pdf.save(`validasi-imut-${safeFilename(report.period)}-${safeFilename(report.indicator?.key)}.pdf`);
}

export async function downloadImutValidationWord(report) {
  assertCompleteReport(report);
  const logoResponse = await fetch("/logo-kabupaten-magelang.png");
  if (!logoResponse.ok) {
    throw new Error("Logo rumah sakit gagal dimuat untuk dokumen Word.");
  }
  const logoData = new Uint8Array(await logoResponse.arrayBuffer());
  const headerWidths = [1250, 9000, contentWidth - 10250];
  const header = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: headerWidths,
    rows: [
      new TableRow({
        children: [
          cell([
            paragraph([
              new ImageRun({ data: logoData, transformation: { width: 42, height: 54 } })
            ], { alignment: AlignmentType.CENTER, after: 0 })
          ], headerWidths[0], { noBorders: true }),
          cell([
            paragraph("PEMERINTAH KABUPATEN MAGELANG", {
              alignment: AlignmentType.CENTER,
              bold: true,
              size: 17,
              after: 15
            }),
            paragraph("RUMAH SAKIT UMUM DAERAH MERAH PUTIH", {
              alignment: AlignmentType.CENTER,
              bold: true,
              size: 22,
              after: 15
            }),
            paragraph("Jl. Raya Magelang - Yogyakarta KM. 5 Mungkidan, Danurejo, Mertoyudan, Kab. Magelang", {
              alignment: AlignmentType.CENTER,
              size: 12,
              after: 0
            })
          ], headerWidths[1], { noBorders: true }),
          cell([
            paragraph("FORM VALIDASI IMUT", {
              alignment: AlignmentType.CENTER,
              bold: true,
              size: 16,
              after: 40
            }),
            paragraph(formatPeriod(report.period), {
              alignment: AlignmentType.CENTER,
              size: 14,
              after: 0
            })
          ], headerWidths[2], { noBorders: true })
        ]
      })
    ]
  });

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      "No",
      "Tanggal / Petugas",
      "No. RM",
      "Data sumber",
      "Kode pengumpul",
      "Kode validator",
      "Kesesuaian"
    ].map((title, index) => cell(title, sampleColumnWidths[index], {
      bold: true,
      size: 13,
      shading: "D9E2F3"
    }))
  });
  const sampleRows = report.samples.map((sample, index) => new TableRow({
    cantSplit: true,
    children: [
      cell(String(index + 1), sampleColumnWidths[0]),
      cell([
        paragraph(formatDate(sample.tanggal), { alignment: AlignmentType.LEFT, size: 13, after: 20 }),
        paragraph(`${sample.nama_dokter || "—"} · ${sample.klinik || "—"}`, {
          alignment: AlignmentType.LEFT,
          size: 12,
          after: 0
        })
      ], sampleColumnWidths[1]),
      cell(sample.no_rm || "—", sampleColumnWidths[2]),
      cell(formatSampleSource(report.indicator, sample), sampleColumnWidths[3], {
        alignment: AlignmentType.LEFT,
        size: 13
      }),
      cell(sample.collector_code || "—", sampleColumnWidths[4]),
      cell(sample.validator_code || "—", sampleColumnWidths[5]),
      cell(
        sample.collector_code === sample.validator_code ? "Sesuai" : "Tidak sesuai",
        sampleColumnWidths[6]
      )
    ]
  }));
  const sampleTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: sampleColumnWidths,
    rows: [headerRow, ...sampleRows]
  });

  const signatureWidths = [contentWidth / 2, contentWidth / 2];
  const signatureCell = (title, name, role = "") => cell([
    paragraph(title, { alignment: AlignmentType.CENTER, size: 14, after: 80 }),
    paragraph(" ", { alignment: AlignmentType.CENTER, after: 400 }),
    paragraph(name || "(........................................)", {
      alignment: AlignmentType.CENTER,
      bold: true,
      size: 14,
      after: 20
    }),
    paragraph(role || " ", { alignment: AlignmentType.CENTER, size: 12, after: 0 })
  ], signatureWidths[0], { noBorders: true });
  const signatureTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: signatureWidths,
    rows: [new TableRow({
      children: [
        signatureCell("Petugas pengumpul data", report.validation.dibuat_oleh_nama),
        signatureCell(
          "Validator Karu / Koordinator",
          report.validation.validator_nama,
          report.validation.validator_role
        )
      ]
    })]
  });

  const resultStatus = report.mca.isValid
    ? `Memenuhi ambang validasi (≥ ${report.threshold}%)`
    : `Belum memenuhi ambang validasi (< ${report.threshold}%)`;
  const document = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: 16 },
          paragraph: { spacing: { line: 220 } }
        }
      }
    },
    sections: [{
      properties: {
        page: {
          size: { width: pageWidth, height: pageHeight, orientation: PageOrientation.LANDSCAPE },
          margin: { top: pageMargin, right: pageMargin, bottom: pageMargin, left: pageMargin }
        }
      },
      children: [
        header,
        paragraph("FORMULIR VALIDASI DATA INDIKATOR MUTU", {
          alignment: AlignmentType.CENTER,
          bold: true,
          size: 20,
          before: 180,
          after: 140
        }),
        paragraph(`Indikator: ${report.indicator?.label || report.validation.indikator_nama}`, { bold: true }),
        paragraph(`Periode: ${formatPeriod(report.period)}    Populasi: ${numberFormat.format(Number(report.population) || 0)}    Target sampel: ${numberFormat.format(Number(report.target) || 0)}    Metode: Simple random sampling`),
        paragraph(`MCA Agreement: ${report.mca.matches}/${report.mca.total} = ${report.mca.agreement}%    Status: ${resultStatus}`, {
          bold: true,
          after: 80
        }),
        paragraph(`Justifikasi: ${report.validation.justifikasi || "—"}`, { after: 100 }),
        sampleTable,
        paragraph("Keterangan: E = numerator; D = denominator; B = eksklusi. Data dinyatakan sesuai jika kode validator sama dengan kode pengumpul data.", {
          size: 12,
          before: 100,
          after: 60
        }),
        paragraph(`Tanggal validasi: ${formatDate(String(report.validation.submitted_at || "").slice(0, 10))}`, {
          size: 12,
          after: 30
        }),
        signatureTable
      ]
    }]
  });

  const blob = await Packer.toBlob(document);
  saveAs(blob, `validasi-imut-${safeFilename(report.period)}-${safeFilename(report.indicator?.key)}.docx`);
  return blob;
}
