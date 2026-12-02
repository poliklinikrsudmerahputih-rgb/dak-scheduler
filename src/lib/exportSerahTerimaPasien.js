import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  PageOrientation,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import FileSaver from "file-saver";
import { consciousnessOptions, getGcsConsciousness, getGcsScore } from "./gcs.mjs";

const { saveAs } = FileSaver;

const pageWidth = 11906;
const pageHeight = 16838;
const pageMargin = 510;
const contentWidth = pageWidth - pageMargin * 2;
const columnWidths = [Math.floor(contentWidth / 2), Math.ceil(contentWidth / 2)];
const border = { style: BorderStyle.SINGLE, size: 6, color: "222222" };
const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const borders = { top: border, bottom: border, left: border, right: border };
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

function paragraph(text, options = {}) {
  const runs = Array.isArray(text) ? text : [new TextRun({
    text: String(text ?? ""),
    bold: Boolean(options.bold),
    font: options.font || "Times New Roman",
    size: options.size || 17,
  })];
  return new Paragraph({
    alignment: options.alignment || AlignmentType.LEFT,
    spacing: { before: options.before || 0, after: options.after || 0, line: options.line || 220 },
    ...(options.border ? { border: options.border } : {}),
    children: runs,
  });
}

function cell(children, width, options = {}) {
  const content = Array.isArray(children) ? children : [children];
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    ...(options.columnSpan ? { columnSpan: options.columnSpan } : {}),
    verticalAlign: options.verticalAlign || VerticalAlign.CENTER,
    margins: options.margins || { top: 45, bottom: 45, left: 80, right: 80 },
    borders: options.borders || borders,
    children: content,
  });
}

function row(cells, options = {}) {
  return new TableRow({
    cantSplit: true,
    ...(options.height ? { height: { value: options.height, rule: options.heightRule || HeightRule.ATLEAST } } : {}),
    children: cells,
  });
}

function fullRow(text, options = {}) {
  return row([cell(
    paragraph(text, options),
    contentWidth,
    { columnSpan: 2, verticalAlign: options.verticalAlign, margins: options.margins },
  )], options);
}

function splitRow(left, right, options = {}) {
  return row([
    cell(paragraph(left, options.leftOptions || options), columnWidths[0], options.leftCellOptions),
    cell(paragraph(right, options.rightOptions || options), columnWidths[1], options.rightCellOptions),
  ]);
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function check(checked, label) {
  return `${checked ? "☒" : "☐"} ${label}`;
}

function safeFilename(value) {
  return String(value || "pasien")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .trim()
    .slice(0, 80) || "pasien";
}

export async function downloadSerahTerimaPasienWord(form) {
  if (!form || !form.no_rm || !form.nama_pasien || !form.diagnosis) {
    throw new Error("Data formulir belum lengkap. Buka kembali arsip sebelum mengunduh Word.");
  }
  const logoResponse = await fetch("/logo-kabupaten-magelang.png");
  if (!logoResponse.ok) {
    throw new Error("Logo rumah sakit gagal dimuat untuk dokumen Word.");
  }
  const logoData = new Uint8Array(await logoResponse.arrayBuffer());
  const headerWidths = [1200, 5400, contentWidth - 6600];
  const headerTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: headerWidths,
    rows: [
      row([
        cell(paragraph([
          new ImageRun({ data: logoData, transformation: { width: 42, height: 56 } }),
        ], { alignment: AlignmentType.CENTER }), headerWidths[0], {
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: border },
        }),
        cell([
          paragraph("RSUD MERAH PUTIH", { alignment: AlignmentType.CENTER, bold: true, size: 20 }),
          paragraph("KABUPATEN MAGELANG", { alignment: AlignmentType.CENTER, bold: true, size: 18 }),
          paragraph("Jl. Raya Magelang - Yogyakarta KM. 5 Mungkidan,", { alignment: AlignmentType.CENTER, size: 12 }),
          paragraph("Danurejo, Mertoyudan, Kab. Magelang", { alignment: AlignmentType.CENTER, size: 12 }),
        ], headerWidths[1], {
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: border },
        }),
        cell([
          paragraph([
            new TextRun({ text: "NO. RM   ", bold: true }),
            new TextRun(String(form.no_rm || "")),
            new TextRun(`   ${check(form.jenis_kelamin === "P", "P")}  ${check(form.jenis_kelamin === "L", "L")}`),
          ], { size: 14 }),
          paragraph([new TextRun({ text: "NAMA       ", bold: true }), new TextRun(String(form.nama_pasien || ""))], { size: 14 }),
          paragraph([new TextRun({ text: "TGL. LAHIR ", bold: true }), new TextRun(formatDate(form.tanggal_lahir))], { size: 14 }),
          paragraph([new TextRun({ text: "ALAMAT    ", bold: true }), new TextRun(String(form.alamat || ""))], { size: 14 }),
        ], headerWidths[2], { borders: noBorders }),
      ]),
    ],
  });

  const blankNoteLines = Array.from({ length: 14 }, () => paragraph(" ", { line: 250 }));
  const getSignatureBytes = value => {
    const data = /^data:image\/png;base64,((?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4}))$/.exec(value || "")?.[1];
    return data && data.length <= 200_000
      ? Uint8Array.from(atob(data), character => character.charCodeAt(0))
      : null;
  };
  const signatureCell = (label, signatureBytes, name) => {
    const children = [paragraph(label, { alignment: AlignmentType.CENTER })];
    if (signatureBytes) {
      children.push(
        paragraph([
          new ImageRun({ data: signatureBytes, transformation: { width: 180, height: 45 } }),
        ], { alignment: AlignmentType.CENTER, line: 280 }),
        paragraph(name || "", { alignment: AlignmentType.CENTER, bold: true, size: 14 }),
        paragraph("Tanda tangan digital · persetujuan dikonfirmasi", { alignment: AlignmentType.CENTER, size: 11 }),
      );
    } else {
      children.push(
        ...Array.from({ length: 4 }, () => paragraph(" ", { line: 220 })),
        paragraph(" ", {
          border: { bottom: { style: BorderStyle.DOTTED, size: 5, color: "333333" } },
          line: 220,
        }),
        paragraph("(tanda tangan dan nama terang)", { alignment: AlignmentType.CENTER, size: 14 }),
      );
    }
    return cell(children, columnWidths[0], {
      verticalAlign: VerticalAlign.TOP,
      margins: { top: 80, bottom: 50, left: 150, right: 150 },
    });
  };

  const totalGcs = getGcsScore(form);
  const consciousness = getGcsConsciousness(form);
  const senderSignature = getSignatureBytes(form.ttd_perawat);
  const receiverSignature = getSignatureBytes(form.ttd_perawat_penerima);

  const formRows = [
    row([cell(headerTable, contentWidth, { columnSpan: 2, margins: { top: 40, bottom: 40, left: 40, right: 40 } })]),
    fullRow("SERAH TERIMA PASIEN ANTAR UNIT", { alignment: AlignmentType.CENTER, bold: true, size: 20 }),
    splitRow(`Dari : ${form.unit_asal || ""}`, `Dokter pengirim : ${form.dokter_pengirim || ""}`),
    splitRow(`Unit Tujuan : ${form.unit_tujuan || ""}`, `Nama petugas unit tujuan yang dihubungi : ${form.petugas_tujuan || ""}`),
    fullRow(`Tanggal : ${formatDate(form.tanggal)}`),
    fullRow(`Diagnosis : ${form.diagnosis || ""}`),
    fullRow("1. Pemeriksaan fisik", { bold: true }),
    fullRow(`•  Keluhan : ${form.keluhan || ""}`),
    fullRow(`•  Kesadaran : ${consciousnessOptions.map(option => check(consciousness === option.value, option.value)).join("   ")}`),
    fullRow(`•  GCS : E : ${form.gcs_e || ""}   M : ${form.gcs_m || ""}   V : ${form.gcs_v || ""}   GCS SKOR : ${totalGcs}`),
    fullRow(`•  Tanda-Tanda Vital : Tensi : ${form.tensi || ""}   Nadi : ${form.nadi || ""}   Suhu : ${form.suhu || ""}   RR : ${form.rr || ""}   SPO2 : ${form.spo2 || ""}`),
    fullRow(`•  Riwayat Alergi : ${form.alergi || ""}`),
    fullRow("2. Pemeriksaan diagnostik/Tindakan yang akan dilakukan", { bold: true }),
    splitRow(
      check(form.tindakan_radiologi, `Pemeriksaan radiologi : ${form.radiologi_detail || ""}`),
      check(form.tindakan_hemodialisa, `HEMODIALISA : ${form.hemodialisa_detail || ""}`),
    ),
    splitRow(
      check(form.tindakan_fisioterapi, `Fisioterapi : ${form.fisioterapi_detail || ""}`),
      check(form.tindakan_kegawatdaruratan, `Penanganan Kegawatdaruratan : ${form.kegawatdaruratan_detail || ""}`),
    ),
    fullRow(check(form.tindakan_lain, `Lain-lain : ${form.tindakan_lain_detail || ""}`)),
    fullRow("3. Alat yang dipasang di pasien", { bold: true }),
    splitRow(check(form.alat_infus, "Infus/transfusi set"), check(form.alat_drainage, "Drainage")),
    splitRow(check(form.alat_nasal_canul, "Nasal canul"), check(Boolean(form.alat_lain), `Lain-lain : ${form.alat_lain || ""}`)),
    splitRow(check(form.alat_spalk, "Spalk"), ""),
    splitRow(check(form.alat_ngt, "NGT"), ""),
    row([cell([
      paragraph("Catatan tambahan :", { bold: true }),
      ...(form.catatan_tambahan
        ? String(form.catatan_tambahan).split(/\r?\n/).map(line => paragraph(line, { line: 240 }))
        : []),
      ...blankNoteLines,
    ], contentWidth, {
      columnSpan: 2,
      verticalAlign: VerticalAlign.TOP,
      margins: { top: 90, bottom: 90, left: 120, right: 120 },
    })], { height: 4300 }),
    row([
      signatureCell("Yang Menyerahkan Pasien", senderSignature, form.nama_perawat),
      signatureCell("Yang menerima pasien", receiverSignature, form.nama_perawat_penerima),
    ], { height: 1500 }),
  ];

  const formTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths,
    rows: formRows,
  });
  const footerTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths,
    rows: [
      row([
        cell(paragraph([
          new TextRun("Berilah tanda "),
          new TextRun({ text: "✓", bold: true }),
          new TextRun(" pada ☐ yang sesuai"),
        ], { size: 12 }), columnWidths[0], { borders: noBorders }),
        cell(paragraph("RM", { alignment: AlignmentType.RIGHT, size: 12 }), columnWidths[1], { borders: noBorders }),
      ]),
      row([
        cell(paragraph("RJ/IGD/RI 17", { size: 12 }), columnWidths[0], { borders: noBorders }),
        cell(paragraph("", { size: 12 }), columnWidths[1], { borders: noBorders }),
      ]),
    ],
  });

  const document = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 17 },
          paragraph: { spacing: { line: 220, after: 0 } },
        },
      },
    },
    sections: [{
      properties: {
        page: {
          size: { width: pageWidth, height: pageHeight, orientation: PageOrientation.PORTRAIT },
          margin: { top: pageMargin, right: pageMargin, bottom: pageMargin, left: pageMargin },
        },
      },
      children: [formTable, paragraph(" ", { line: 100 }), footerTable],
    }],
  });

  const blob = await Packer.toBlob(document);
  saveAs(blob, `serah-terima-pasien-${safeFilename(form.no_rm || form.nama_pasien)}.docx`);
  return blob;
}
