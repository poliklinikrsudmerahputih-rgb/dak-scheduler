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
import {
  skriningCategories,
  skriningFollowUps,
  skriningSymptoms,
} from "./skrining-pasien-rajal-validation.mjs";

const { saveAs } = FileSaver;
const pageWidth = 16838;
const pageHeight = 11906;
const pageMargin = 510;
const contentWidth = pageWidth - pageMargin * 2;
const columnWidths = [
  Math.round(contentWidth * 0.16),
  ...Array.from({ length: 3 }, () => Math.round(contentWidth * 0.21)),
  contentWidth - Math.round(contentWidth * 0.16) - Math.round(contentWidth * 0.21) * 3,
];
const border = { style: BorderStyle.SINGLE, size: 5, color: "222222" };
const borders = { top: border, bottom: border, left: border, right: border };
const colors = { MERAH: "FF0000", ORANGE: "FFB900", KUNING: "FFFF00", HIJAU: "8BCF45" };

function paragraph(text, options = {}) {
  return new Paragraph({
    alignment: options.alignment || AlignmentType.LEFT,
    spacing: { before: 0, after: options.after || 0, line: options.line || 220 },
    children: Array.isArray(text) ? text : [new TextRun({
        text: String(text ?? ""),
        bold: Boolean(options.bold),
        italics: Boolean(options.italics),
        font: "Arial",
        size: options.size || 18,
      })],
  });
}

function cell(children, width, options = {}) {
  const content = Array.isArray(children) ? children : [children];
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    ...(options.columnSpan ? { columnSpan: options.columnSpan } : {}),
    ...(options.fill ? { shading: { fill: options.fill } } : {}),
    verticalAlign: options.verticalAlign || VerticalAlign.CENTER,
    margins: options.margins || { top: 80, bottom: 80, left: 100, right: 100 },
    borders,
    children: content,
  });
}

function row(cells, options = {}) {
  return new TableRow({
    cantSplit: true,
    ...(options.height ? { height: { value: options.height, rule: HeightRule.ATLEAST } } : {}),
    children: cells,
  });
}

function checked(value, text) {
  return `${value ? "☒" : "☐"} ${text}`;
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function safeFilename(value) {
  return String(value || "pasien")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .trim()
    .slice(0, 60) || "pasien";
}

function getSignatureImageRun(signatureDataUrl) {
  const base64 = String(signatureDataUrl || "").match(/^data:image\/png;base64,(.+)$/)?.[1];
  if (!base64) return null;
  const data = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
  return new ImageRun({ data, transformation: { width: 120, height: 36 } });
}

export async function downloadSkriningPasienRajalWord(form) {
  if (!form?.nama_pasien || !form?.petugas_skrining || !form?.kategori) {
    throw new Error("Simpan formulir skrining sebelum mengunduh Word.");
  }
  const logoResponse = await fetch("/logo-rsud-merah-putih.png");
  if (!logoResponse.ok) throw new Error("Logo rumah sakit gagal dimuat untuk dokumen Word.");
  const logoData = new Uint8Array(await logoResponse.arrayBuffer());
  const patientWidth = Math.round(contentWidth / 2);
  const leftHeaderWidth = contentWidth - patientWidth;
  const logoWidth = 1100;
  const hospitalWidth = leftHeaderWidth - logoWidth;
  const matrixWidths = [
    Math.round(contentWidth * 0.16),
    ...Array.from({ length: 3 }, () => Math.round(contentWidth * 0.21)),
    contentWidth - Math.round(contentWidth * 0.16) - Math.round(contentWidth * 0.21) * 3,
  ];
  const signatureImage = getSignatureImageRun(form.ttd_petugas_skrining);
  const headerTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: [logoWidth, hospitalWidth, patientWidth],
    rows: [
      row([
        cell(new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new ImageRun({ data: logoData, transformation: { width: 58, height: 58 } })],
        }), logoWidth),
        cell([
          paragraph("DINAS KESEHATAN KABUPATEN MAGELANG", { alignment: AlignmentType.CENTER, bold: true, size: 16 }),
          paragraph("RSUD MERAH PUTIH KABUPATEN MAGELANG", { alignment: AlignmentType.CENTER, bold: true, size: 16, after: 120 }),
          paragraph("Jln. Magelang-Yogyakarta KM 5 Mungkidan 56172", { alignment: AlignmentType.CENTER, size: 13 }),
          paragraph("Telp. 0293-3202654", { alignment: AlignmentType.CENTER, size: 13 }),
          paragraph("Website. https://rsudmerahputih.magelangkab.go.id", { alignment: AlignmentType.CENTER, size: 12 }),
        ], hospitalWidth),
        cell([
          paragraph([
            new TextRun({ text: "Nama Pasien      : ", bold: true }),
            new TextRun(form.nama_pasien),
          ]),
          paragraph(`Jenis Kelamin    : ${form.jenis_kelamin} (lingkari salah satu)`),
          paragraph(`Tanggal Lahir      : ${formatDate(form.tanggal_lahir)}`),
        ], patientWidth, { verticalAlign: VerticalAlign.TOP }),
      ]),
      row([
        cell(
          paragraph("CHECKLIST SKRINING PASIEN RAWAT JALAN", { alignment: AlignmentType.CENTER, bold: true, size: 20 }),
          leftHeaderWidth,
          { fill: "D9D9D9", columnSpan: 2 },
        ),
        cell(paragraph(" "), patientWidth, { fill: "FFFFFF" }),
      ]),
    ],
  });

  const dateTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: [patientWidth, contentWidth - patientWidth],
    rows: [
      row([
        cell(paragraph(`Tanggal : ${formatDate(form.tanggal)}`), patientWidth),
        cell(paragraph(`Jam : ${form.jam || ""}`), contentWidth - patientWidth),
      ]),
    ],
  });

  const matrixRows = [
    row([
      cell(paragraph("KATEGORI", { alignment: AlignmentType.CENTER, bold: true, size: 19 }), matrixWidths[0]),
      ...skriningCategories.map((category, index) => cell(
        paragraph(category, { alignment: AlignmentType.CENTER, bold: true, size: 19 }),
        matrixWidths[index + 1],
        { fill: colors[category] },
      )),
    ]),
    row([
      cell(paragraph("Tanda dan\nGejala", { bold: true }), matrixWidths[0], { verticalAlign: VerticalAlign.TOP }),
      ...skriningCategories.map((category, index) => cell(
        (skriningSymptoms[category] || []).map(([key, label]) => paragraph(
          checked(form.kategori === category && form.gejala?.[key], label),
          { size: 17, after: 45 },
        )),
        matrixWidths[index + 1],
        { verticalAlign: VerticalAlign.TOP },
      )),
    ], { height: 3000 }),
    row([
      cell(paragraph("TINDAK LANJUT", { bold: true }), matrixWidths[0]),
      ...skriningCategories.map((category, index) => cell(
        paragraph(checked(form.kategori === category, skriningFollowUps[category]), { size: 17 }),
        matrixWidths[index + 1],
        { verticalAlign: VerticalAlign.TOP },
      )),
    ], { height: 1200 }),
    row([
      cell([
        paragraph("Beri tanda √ pada kotak yang tersedia", { bold: true, italics: true }),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph(" "),
        paragraph("Tanda tangan digital petugas skrining", { alignment: AlignmentType.RIGHT }),
        signatureImage
          ? new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [signatureImage],
            })
          : paragraph(" "),
        paragraph(`(${form.petugas_skrining})`, { alignment: AlignmentType.RIGHT, after: 40 }),
      ], contentWidth, { columnSpan: 5, verticalAlign: VerticalAlign.TOP }),
    ], { height: 2100 }),
  ];
  const matrixTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: matrixWidths,
    rows: matrixRows,
  });
  const document = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: 18 },
          paragraph: { spacing: { line: 220, after: 0 } },
        },
      },
    },
    sections: [{
      properties: {
        page: {
          size: { width: pageWidth, height: pageHeight, orientation: PageOrientation.LANDSCAPE },
          margin: { top: pageMargin, right: pageMargin, bottom: pageMargin, left: pageMargin },
        },
      },
      children: [
        headerTable,
        paragraph(" ", { line: 80 }),
        dateTable,
        matrixTable,
      ],
    }],
  });

  const blob = await Packer.toBlob(document);
  saveAs(blob, `skrining-pasien-rajal-${safeFilename(form.nama_pasien)}.docx`);
  return blob;
}
