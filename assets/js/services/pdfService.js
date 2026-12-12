import {
  APP_INFO,
  REPORT_TYPES,
  THEME,
  MESSAGES,
} from "../data/constants.js";
import {
  formatRupiah,
  formatDate,
  formatPeriod,
  formatPercent,
  formatNumber,
  formatChange,
  formatEmpty,
} from "../utils/formatter.js";
import { isNonEmptyArray } from "../utils/helpers.js";

const MSG_ERROR =
  (MESSAGES.GENERAL && MESSAGES.GENERAL.ERROR) || "Terjadi kesalahan";

const MSG_EXPORT_FAILED =
  (MESSAGES.REPORT && MESSAGES.REPORT.EXPORT_FAILED) || MSG_ERROR;

const MSG_PDF_UNAVAILABLE =
  (MESSAGES.REPORT && MESSAGES.REPORT.PDF_UNAVAILABLE) || MSG_EXPORT_FAILED;

const MSG_PDF_FAILED =
  (MESSAGES.REPORT && MESSAGES.REPORT.PDF_FAILED) || MSG_EXPORT_FAILED;

const MSG_INVALID_DATA =
  (MESSAGES.REPORT && MESSAGES.REPORT.INVALID_DATA) || MSG_ERROR;

function hexToRgb(hex) {
  if (typeof hex !== "string") {
    return [0, 0, 0];
  }

  const cleaned = hex.replace("#", "");

  if (cleaned.length !== 6) {
    return [0, 0, 0];
  }

  const r = Number.parseInt(cleaned.substring(0, 2), 16);
  const g = Number.parseInt(cleaned.substring(2, 4), 16);
  const b = Number.parseInt(cleaned.substring(4, 6), 16);

  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return [0, 0, 0];
  }

  return [r, g, b];
}

function timestampFile() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");
  const second = String(now.getSeconds()).padStart(2, "0");
  return `${year}${month}${day}${hour}${minute}${second}`;
}

function toSnakeUpper(value) {
  if (typeof value !== "string" || value === "") {
    return "LAPORAN";
  }

  return value
    .replace(/-/g, "_")
    .replace(/[^A-Za-z0-9_]/g, "")
    .toUpperCase();
}

function dateCompact(iso) {
  if (typeof iso !== "string") {
    return "ALL";
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());

  if (!match) {
    return "ALL";
  }

  return `${match[1]}${match[2]}${match[3]}`;
}

function formatCellValue(value) {
  if (value === null || value === undefined) {
    return "-";
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return "-";
    }

    return formatNumber(value);
  }

  if (typeof value === "string") {
    return value === "" ? "-" : value;
  }

  return String(value);
}

function formatSummaryValue(label, value) {
  const lowered = typeof label === "string" ? label.toLowerCase() : "";

  if (typeof value === "number" && Number.isFinite(value)) {
    if (lowered.includes("persen")) {
      return formatPercent(value / 100);
    }

    if (lowered.includes("harga") || lowered.includes("selisih")) {
      return formatRupiah(value);
    }

    return formatNumber(value);
  }

  return formatEmpty(value, "-");
}

function extractRingkasan(summary) {
  if (!summary) {
    return null;
  }

  if (Array.isArray(summary)) {
    return summary.filter((item) => item && typeof item === "object");
  }

  if (typeof summary !== "object") {
    return null;
  }

  const result = [];

  for (const key of Object.keys(summary)) {
    const val = summary[key];
    const label = `${key.charAt(0).toUpperCase()}${key.slice(1)}`;

    if (val && typeof val === "object" && !Array.isArray(val)) {
      if (typeof val.jumlah === "number") {
        result.push({ label, value: val.jumlah });
      }
    } else {
      result.push({ label, value: val });
    }
  }

  return result;
}

export const PDF_PAGE = Object.freeze({
  FORMAT: "a4",
  ORIENTATION: "portrait",
  UNIT: "mm",
  MARGIN: 15,
  MARGIN_TOP_HEADER: 12,
  MARGIN_BOTTOM_FOOTER: 15,
});

export const PDF_STYLE = Object.freeze({
  FONT: "helvetica",
  TITLE_SIZE: 16,
  SUBTITLE_SIZE: 11,
  BODY_SIZE: 9,
  TABLE_SIZE: 8,
  HEADER_SIZE: 10,
  FOOTER_SIZE: 8,
  LINE_HEIGHT: 5,
  COLOR_PRIMARY: THEME.primary,
  COLOR_TEXT: THEME.text,
  COLOR_MUTED: THEME.textMuted,
});

export const PDF_FOOTER_NOTE = Object.freeze({
  DISCLAIMER:
    "Dokumen ini dihasilkan oleh SIPANTAS dari data simulasi lokal dan bukan data harga pasar aktual.",
  GENERATED_BY: "SIPANTAS",
});

export function isPdfAvailable() {
  if (typeof window === "undefined" || !window) {
    return false;
  }

  const jspdf = window.jspdf;

  if (!jspdf || typeof jspdf.jsPDF !== "function") {
    return false;
  }

  const api = jspdf.jsPDF.API;

  if (!api || typeof api.autoTable !== "function") {
    return false;
  }

  return true;
}

export function getPdfLib() {
  if (!isPdfAvailable()) {
    return null;
  }

  return window.jspdf.jsPDF;
}

export function validateReportData(reportData) {
  const errors = {};

  if (!reportData || typeof reportData !== "object") {
    return {
      valid: false,
      errors: { root: MSG_INVALID_DATA },
      value: null,
    };
  }

  if (typeof reportData.type !== "string" || reportData.type === "") {
    errors.type = MSG_INVALID_DATA;
  } else {
    const known =
      Array.isArray(REPORT_TYPES) &&
      REPORT_TYPES.some((item) => item && item.id === reportData.type);

    if (!known) {
      errors.type = MSG_INVALID_DATA;
    }
  }

  if (typeof reportData.judul !== "string" || reportData.judul === "") {
    errors.judul = MSG_INVALID_DATA;
  }

  if (!isNonEmptyArray(reportData.columns)) {
    errors.columns = MSG_INVALID_DATA;
  } else {
    const badColumn = reportData.columns.some(
      (col) =>
        !col ||
        typeof col.key !== "string" ||
        typeof col.header !== "string",
    );

    if (badColumn) {
      errors.columns = MSG_INVALID_DATA;
    }
  }

  if (!Array.isArray(reportData.rows)) {
    errors.rows = MSG_INVALID_DATA;
  }

  if (!reportData.periode || typeof reportData.periode !== "object") {
    errors.periode = MSG_INVALID_DATA;
  } else {
    if (typeof reportData.periode.tanggalStart !== "string") {
      errors.periode = MSG_INVALID_DATA;
    }

    if (typeof reportData.periode.tanggalEnd !== "string") {
      errors.periode = MSG_INVALID_DATA;
    }
  }

  if (!reportData.meta || typeof reportData.meta !== "object") {
    errors.meta = MSG_INVALID_DATA;
  } else {
    if (typeof reportData.meta.dibuatOleh !== "string") {
      errors.meta = MSG_INVALID_DATA;
    }

    if (typeof reportData.meta.dibuatPada !== "string") {
      errors.meta = MSG_INVALID_DATA;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: reportData,
  };
}

export function buildFilename(reportType, reportData) {
  const safeType = toSnakeUpper(reportType);
  const periode =
    reportData && typeof reportData.periode === "object" && reportData.periode
      ? reportData.periode
      : {};
  const start = dateCompact(periode.tanggalStart);
  const end = dateCompact(periode.tanggalEnd);
  const timestamp = timestampFile();
  return `SIPANTAS_${safeType}_${start}_${end}_${timestamp}.pdf`;
}

export function buildHeader(doc, reportData) {
  const safe = reportData && typeof reportData === "object" ? reportData : {};
  const instansi =
    safe.instansi && typeof safe.instansi === "object" ? safe.instansi : {};
  const periode =
    safe.periode && typeof safe.periode === "object" ? safe.periode : {};

  const margin = PDF_PAGE.MARGIN;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = PDF_PAGE.MARGIN_TOP_HEADER;

  doc.setFont(PDF_STYLE.FONT, "bold");
  doc.setFontSize(PDF_STYLE.TITLE_SIZE);
  doc.setTextColor(PDF_STYLE.COLOR_PRIMARY);
  doc.text(String(APP_INFO.shortName || "SIPANTAS"), margin, y);

  y += PDF_STYLE.LINE_HEIGHT + 2;

  doc.setFont(PDF_STYLE.FONT, "normal");
  doc.setFontSize(PDF_STYLE.SUBTITLE_SIZE);
  doc.setTextColor(PDF_STYLE.COLOR_TEXT);
  doc.text(
    typeof instansi.nama === "string" ? instansi.nama : "",
    margin,
    y,
  );

  if (typeof instansi.alamat === "string" && instansi.alamat !== "") {
    y += PDF_STYLE.LINE_HEIGHT;
    doc.setFontSize(PDF_STYLE.BODY_SIZE);
    doc.setTextColor(PDF_STYLE.COLOR_MUTED);
    doc.text(instansi.alamat, margin, y);
  }

  y += PDF_STYLE.LINE_HEIGHT + 1;
  doc.setDrawColor(PDF_STYLE.COLOR_PRIMARY);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);

  y += PDF_STYLE.LINE_HEIGHT + 2;
  doc.setFont(PDF_STYLE.FONT, "bold");
  doc.setFontSize(PDF_STYLE.SUBTITLE_SIZE);
  doc.setTextColor(PDF_STYLE.COLOR_TEXT);

  const titleText = typeof safe.judul === "string" ? safe.judul : "";
  const titleLines = doc.splitTextToSize(titleText, pageWidth - margin * 2);

  for (const line of titleLines) {
    doc.text(line, pageWidth / 2, y, { align: "center" });
    y += PDF_STYLE.LINE_HEIGHT;
  }

  y += 1;
  doc.setFont(PDF_STYLE.FONT, "normal");
  doc.setFontSize(PDF_STYLE.BODY_SIZE);
  doc.setTextColor(PDF_STYLE.COLOR_MUTED);

  const periodeLabel =
    typeof periode.label === "string" && periode.label !== ""
      ? periode.label
      : formatPeriod(periode.tanggalStart, periode.tanggalEnd);

  doc.text(`Periode: ${periodeLabel}`, pageWidth / 2, y, {
    align: "center",
  });

  y += PDF_STYLE.LINE_HEIGHT + 2;
  return y;
}

export function buildFooter(doc) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = PDF_PAGE.MARGIN;

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    const footerY = pageHeight - PDF_PAGE.MARGIN_BOTTOM_FOOTER + 4;

    doc.setFont(PDF_STYLE.FONT, "normal");
    doc.setFontSize(PDF_STYLE.FOOTER_SIZE);
    doc.setTextColor(PDF_STYLE.COLOR_MUTED);

    doc.text(PDF_FOOTER_NOTE.GENERATED_BY, margin, footerY);
    doc.text(
      `Halaman ${page} dari ${totalPages}`,
      pageWidth - margin,
      footerY,
      { align: "right" },
    );

    const disclaimerY = footerY + 4;
    const disclaimerWidth = pageWidth - margin * 2;
    const lines = doc.splitTextToSize(
      PDF_FOOTER_NOTE.DISCLAIMER,
      disclaimerWidth,
    );

    let dy = disclaimerY;

    for (const line of lines) {
      doc.text(line, margin, dy);
      dy += 3;
    }
  }
}

export function buildRingkasanBox(doc, summary, y) {
  const entries = extractRingkasan(summary);

  if (!entries || entries.length === 0) {
    return y;
  }

  const margin = PDF_PAGE.MARGIN;
  const pageWidth = doc.internal.pageSize.getWidth();
  const boxWidth = pageWidth - margin * 2;
  const rowHeight = PDF_STYLE.LINE_HEIGHT + 1;
  const boxHeight = entries.length * rowHeight + 4;

  doc.setDrawColor(PDF_STYLE.COLOR_PRIMARY);
  doc.setLineWidth(0.2);
  doc.rect(margin, y, boxWidth, boxHeight);

  doc.setFont(PDF_STYLE.FONT, "normal");
  doc.setFontSize(PDF_STYLE.BODY_SIZE);
  doc.setTextColor(PDF_STYLE.COLOR_TEXT);

  let cursorY = y + 4;
  const labelX = margin + 3;
  const valueX = margin + boxWidth / 2;

  for (const entry of entries) {
    const label = typeof entry.label === "string" ? entry.label : "";
    doc.text(label, labelX, cursorY);
    doc.text(formatSummaryValue(label, entry.value), valueX, cursorY);
    cursorY += rowHeight;
  }

  return y + boxHeight;
}

export function buildTabelDinamis(doc, columns, rows, options) {
  const safeColumns = Array.isArray(columns) ? columns : [];
  const safeRows = Array.isArray(rows) ? rows : [];
  const safeOptions = options && typeof options === "object" ? options : {};

  const head = [
    safeColumns.map((col) =>
      col && typeof col.header === "string" ? col.header : "",
    ),
  ];

  const body = safeRows.map((row) => {
    const data = row && typeof row === "object" ? row : {};

    return safeColumns.map((col) => {
      const key = col && col.key;
      return formatCellValue(data[key]);
    });
  });

  const columnStyles = {};

  safeColumns.forEach((col, index) => {
    if (col && typeof col.width === "number" && col.width > 0) {
      columnStyles[index] = { cellWidth: col.width };
    }
  });

  const userDidDrawPage =
    typeof safeOptions.didDrawPage === "function"
      ? safeOptions.didDrawPage
      : null;

  const didDrawPage = (data) => {
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFont(PDF_STYLE.FONT, "normal");
    doc.setFontSize(PDF_STYLE.FOOTER_SIZE);
    doc.setTextColor(PDF_STYLE.COLOR_MUTED);
    doc.text(
      String(APP_INFO.shortName || "SIPANTAS"),
      pageWidth - PDF_PAGE.MARGIN,
      PDF_PAGE.MARGIN_TOP_HEADER,
      { align: "right" },
    );

    if (userDidDrawPage) {
      userDidDrawPage(data);
    }
  };

  const config = {
    head,
    body,
    theme: safeOptions.theme || "grid",
    styles: {
      font: PDF_STYLE.FONT,
      fontSize: PDF_STYLE.TABLE_SIZE,
      textColor: hexToRgb(PDF_STYLE.COLOR_TEXT),
      cellPadding: 2,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: hexToRgb(PDF_STYLE.COLOR_PRIMARY),
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: PDF_STYLE.HEADER_SIZE,
    },
    alternateRowStyles: {
      fillColor: [245, 247, 246],
    },
    columnStyles,
    didDrawPage,
    margin: {
      left: PDF_PAGE.MARGIN,
      right: PDF_PAGE.MARGIN,
      top: PDF_PAGE.MARGIN_TOP_HEADER + 10,
      bottom: PDF_PAGE.MARGIN_BOTTOM_FOOTER + 12,
    },
  };

  if (typeof safeOptions.startY === "number") {
    config.startY = safeOptions.startY;
  }

  doc.autoTable(config);

  if (doc.lastAutoTable && typeof doc.lastAutoTable.finalY === "number") {
    return doc.lastAutoTable.finalY;
  }

  return undefined;
}

export function buildTandaTangan(doc, meta) {
  const safeMeta = meta && typeof meta === "object" ? meta : {};
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = PDF_PAGE.MARGIN;

  let y = 0;

  if (doc.lastAutoTable && typeof doc.lastAutoTable.finalY === "number") {
    y = doc.lastAutoTable.finalY + 10;
  } else {
    y = pageHeight - PDF_PAGE.MARGIN_BOTTOM_FOOTER - 45;
  }

  if (y > pageHeight - PDF_PAGE.MARGIN_BOTTOM_FOOTER - 45) {
    doc.addPage();
    y = PDF_PAGE.MARGIN_TOP_HEADER + 20;
  }

  const blockX = pageWidth - margin - 60;

  doc.setFont(PDF_STYLE.FONT, "normal");
  doc.setFontSize(PDF_STYLE.BODY_SIZE);
  doc.setTextColor(PDF_STYLE.COLOR_TEXT);
  doc.text("Dibuat oleh,", blockX, y);

  y += 20;
  doc.setDrawColor(PDF_STYLE.COLOR_TEXT);
  doc.setLineWidth(0.2);
  doc.line(blockX, y, blockX + 50, y);

  y += 5;
  const nama =
    typeof safeMeta.dibuatOleh === "string" && safeMeta.dibuatOleh !== ""
      ? safeMeta.dibuatOleh
      : "-";

  doc.setFont(PDF_STYLE.FONT, "bold");
  doc.text(nama, blockX, y);

  y += PDF_STYLE.LINE_HEIGHT;
  const tanggal = safeMeta.dibuatPada
    ? formatDate(safeMeta.dibuatPada, "long")
    : "";

  doc.setFont(PDF_STYLE.FONT, "normal");
  doc.text(tanggal, blockX, y);
}

function renderPdf(reportData, config) {
  const PdfLib = getPdfLib();

  if (!PdfLib) {
    return {
      ok: false,
      error: MSG_PDF_UNAVAILABLE,
      errors: {},
      data: null,
    };
  }

  try {
    const doc = new PdfLib({
      orientation: PDF_PAGE.ORIENTATION,
      unit: PDF_PAGE.UNIT,
      format: PDF_PAGE.FORMAT,
    });

    const contentWidth =
      doc.internal.pageSize.getWidth() - PDF_PAGE.MARGIN * 2;

    let y = buildHeader(doc, reportData);

    if (reportData.ringkasan) {
      y = buildRingkasanBox(doc, reportData.ringkasan, y + 4);
    }

    if (
      typeof reportData.naratif === "string" &&
      reportData.naratif.trim() !== ""
    ) {
      doc.setFont(PDF_STYLE.FONT, "normal");
      doc.setFontSize(PDF_STYLE.BODY_SIZE);
      doc.setTextColor(PDF_STYLE.COLOR_TEXT);
      const lines = doc.splitTextToSize(reportData.naratif, contentWidth);

      for (const line of lines) {
        doc.text(line, PDF_PAGE.MARGIN, y);
        y += PDF_STYLE.LINE_HEIGHT;
      }

      y += 2;
    }

    const tableOptions = {
      startY: y + 4,
    };

    if (config && typeof config.didDrawPage === "function") {
      tableOptions.didDrawPage = config.didDrawPage;
    }

    buildTabelDinamis(
      doc,
      reportData.columns,
      reportData.rows,
      tableOptions,
    );

    buildTandaTangan(doc, reportData.meta);
    buildFooter(doc);

    const blob = doc.output("blob");
    const filename = buildFilename(reportData.type, reportData);

    return {
      ok: true,
      error: null,
      errors: {},
      data: {
        blob,
        filename,
        reportType: reportData.type,
        pageCount: doc.getNumberOfPages(),
        byteSize: blob.size,
      },
    };
  } catch {
    return {
      ok: false,
      error: MSG_PDF_FAILED,
      errors: {},
      data: null,
    };
  }
}

export function createPdfReport(reportData) {
  const validation = validateReportData(reportData);

  if (!validation.valid) {
    return {
      ok: false,
      error: MSG_EXPORT_FAILED,
      errors: validation.errors,
      data: null,
    };
  }

  if (!isPdfAvailable()) {
    return {
      ok: false,
      error: MSG_PDF_UNAVAILABLE,
      errors: {},
      data: null,
    };
  }

  const type = reportData.type;

  if (type === "laporan-perubahan") {
    return createPdfLaporanPerubahan(reportData);
  }

  if (type === "laporan-perbandingan") {
    return createPdfLaporanPerbandingan(reportData);
  }

  if (type === "laporan-periode") {
    return createPdfLaporanPeriode(reportData);
  }

  return createPdfLaporanHarga(reportData);
}

export function createPdfLaporanHarga(reportData) {
  const validation = validateReportData(reportData);

  if (!validation.valid) {
    return {
      ok: false,
      error: MSG_EXPORT_FAILED,
      errors: validation.errors,
      data: null,
    };
  }

  return renderPdf(reportData, {});
}

export function createPdfLaporanPerubahan(reportData) {
  const validation = validateReportData(reportData);

  if (!validation.valid) {
    return {
      ok: false,
      error: MSG_EXPORT_FAILED,
      errors: validation.errors,
      data: null,
    };
  }

  const rawRows = Array.isArray(reportData.rows) ? reportData.rows : [];

  const formattedRows = rawRows.map((row) => {
    if (!row || typeof row !== "object") {
      return row;
    }

    const formatted = { ...row };

    if (Object.prototype.hasOwnProperty.call(formatted, "hargaSebelum")) {
      formatted.hargaSebelum = formatRupiah(formatted.hargaSebelum);
    }

    if (Object.prototype.hasOwnProperty.call(formatted, "hargaTerbaru")) {
      formatted.hargaTerbaru = formatRupiah(formatted.hargaTerbaru);
    }

    if (Object.prototype.hasOwnProperty.call(formatted, "selisih")) {
      formatted.selisih = formatChange(formatted.selisih);
    }

    if (Object.prototype.hasOwnProperty.call(formatted, "persentase")) {
      formatted.persentase = formatPercent(
        typeof formatted.persentase === "number"
          ? formatted.persentase / 100
          : 0,
      );
    }

    return formatted;
  });

  const enriched = { ...reportData, rows: formattedRows };

  if (formattedRows.length === 0) {
    enriched.naratif =
      typeof enriched.naratif === "string" && enriched.naratif !== ""
        ? enriched.naratif
        : "Tidak ada data perubahan harga pada periode ini.";
  }

  return renderPdf(enriched, {});
}

export function createPdfLaporanPerbandingan(reportData) {
  const validation = validateReportData(reportData);

  if (!validation.valid) {
    return {
      ok: false,
      error: MSG_EXPORT_FAILED,
      errors: validation.errors,
      data: null,
    };
  }

  const rawRows = Array.isArray(reportData.rows) ? reportData.rows : [];

  const formattedRows = rawRows.map((row) => {
    if (!row || typeof row !== "object") {
      return row;
    }

    const formatted = { ...row };

    if (Object.prototype.hasOwnProperty.call(formatted, "harga")) {
      formatted.harga = formatRupiah(formatted.harga);
    }

    return formatted;
  });

  const enriched = { ...reportData, rows: formattedRows };

  if (formattedRows.length < 2) {
    enriched.naratif =
      typeof enriched.naratif === "string" && enriched.naratif !== ""
        ? enriched.naratif
        : "Perbandingan tidak dapat dilakukan karena data pasar kurang dari dua.";
  }

  return renderPdf(enriched, {});
}

export function createPdfLaporanPeriode(reportData) {
  const validation = validateReportData(reportData);

  if (!validation.valid) {
    return {
      ok: false,
      error: MSG_EXPORT_FAILED,
      errors: validation.errors,
      data: null,
    };
  }

  const enriched = { ...reportData };

  if (!Array.isArray(enriched.rows) || enriched.rows.length === 0) {
    enriched.naratif =
      typeof enriched.naratif === "string" && enriched.naratif !== ""
        ? enriched.naratif
        : "Tidak ada pencatatan harga pada periode ini.";
  }

  return renderPdf(enriched, {});
}

export function getSupportedReportTypes() {
  if (!Array.isArray(REPORT_TYPES)) {
    return [];
  }

  return REPORT_TYPES.map((item) => ({
    id: typeof item.id === "string" ? item.id : "",
    label: typeof item.label === "string" ? item.label : "",
  }));
}