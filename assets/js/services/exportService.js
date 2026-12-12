import {
  APP_INFO,
  MESSAGES,
  FILE_TYPES,
} from "../data/constants.js";
import { exportAll } from "./storageService.js";
import {
  formatRupiah,
  formatDate,
  formatEmpty,
} from "../utils/formatter.js";

const MSG_ERROR =
  (MESSAGES.GENERAL && MESSAGES.GENERAL.ERROR) || "Terjadi kesalahan";

const MSG_EXPORT_FAILED =
  (MESSAGES.EXPORT && MESSAGES.EXPORT.FAILED) || MSG_ERROR;

const MSG_BUILD_FAILED =
  (MESSAGES.EXPORT && MESSAGES.EXPORT.BUILD_FAILED) || MSG_EXPORT_FAILED;

const MSG_XLSX_UNAVAILABLE =
  (MESSAGES.EXPORT && MESSAGES.EXPORT.XLSX_UNAVAILABLE) || MSG_EXPORT_FAILED;

const MSG_DOM_UNAVAILABLE =
  (MESSAGES.EXPORT && MESSAGES.EXPORT.DOM_UNAVAILABLE) || MSG_EXPORT_FAILED;

const MSG_INVALID_PAYLOAD =
  (MESSAGES.EXPORT && MESSAGES.EXPORT.INVALID_PAYLOAD) || MSG_EXPORT_FAILED;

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

function sanitizeSheetName(name) {
  if (typeof name !== "string" || name === "") {
    return EXPORT_DEFAULTS.SHEET_NAME;
  }

  const cleaned = name.replace(/[\[\]:*?/\\]/g, " ").trim();

  if (cleaned === "") {
    return EXPORT_DEFAULTS.SHEET_NAME;
  }

  return cleaned.length > 31 ? cleaned.substring(0, 31) : cleaned;
}

function sanitizeFilenamePart(value) {
  if (typeof value !== "string" || value === "") {
    return "EXPORT";
  }

  return value.replace(/[^A-Za-z0-9_-]/g, "").toUpperCase() || "EXPORT";
}

function cellValueForSheet(value, type) {
  if (value === null || value === undefined) {
    if (type === "number" || type === "currency") {
      return 0;
    }

    return "";
  }

  if (type === "number") {
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }

  if (type === "currency") {
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }

  if (type === "date") {
    return typeof value === "string" && value !== ""
      ? formatDate(value, "iso") || ""
      : "";
  }

  return formatEmpty(value, "");
}

function cellValueForCsv(value, type) {
  if (value === null || value === undefined) {
    if (type === "number" || type === "currency") {
      return "0";
    }

    return "";
  }

  if (type === "currency") {
    return typeof value === "number" && Number.isFinite(value)
      ? formatRupiah(value, { withPrefix: false })
      : "0";
  }

  if (type === "number") {
    return typeof value === "number" && Number.isFinite(value)
      ? String(value)
      : "0";
  }

  if (type === "date") {
    return typeof value === "string" && value !== ""
      ? formatDate(value, "iso") || ""
      : "";
  }

  return formatEmpty(value, "");
}

function escapeCsvCell(text) {
  const str = String(text);

  if (
    str.indexOf(EXPORT_DEFAULTS.CSV_DELIMITER) !== -1 ||
    str.indexOf("\"") !== -1 ||
    str.indexOf("\r") !== -1 ||
    str.indexOf("\n") !== -1
  ) {
    return `"${str.replace(/"/g, "\"\"")}"`;
  }

  return str;
}

function columnsLookValid(columns) {
  if (!Array.isArray(columns) || columns.length === 0) {
    return false;
  }

  return columns.every(
    (col) =>
      col &&
      typeof col === "object" &&
      typeof col.key === "string" &&
      typeof col.header === "string",
  );
}

function getLaporanExtraSheet(reportData) {
  if (!reportData || typeof reportData !== "object") {
    return null;
  }

  const ringkasan = reportData.ringkasan;

  if (!ringkasan || typeof ringkasan !== "object") {
    return null;
  }

  const rows = [];

  for (const key of Object.keys(ringkasan)) {
    const val = ringkasan[key];

    if (val === null || val === undefined) {
      continue;
    }

    if (typeof val === "object") {
      if (typeof val.pasarNama === "string" && typeof val.harga === "number") {
        rows.push({
          label: `${key} - ${val.pasarNama}`,
          value: val.harga,
        });
      } else if (typeof val.jumlah === "number") {
        rows.push({ label: key, value: val.jumlah });
      }
      continue;
    }

    rows.push({ label: key, value: val });
  }

  if (rows.length === 0) {
    return null;
  }

  return {
    name: EXPORT_SHEET_NAMES.RINGKASAN,
    columns: [
      { key: "label", header: "Ringkasan", type: "text" },
      { key: "value", header: "Nilai", type: "number" },
    ],
    rows,
  };
}

export const EXPORT_FORMATS = Object.freeze({
  XLSX: "xlsx",
  CSV: "csv",
  JSON: "json",
});

export const EXPORT_DEFAULTS = Object.freeze({
  SHEET_NAME: "Data",
  SHEET_NAME_HARGA: "Data Harga",
  SHEET_NAME_LAPORAN: "Laporan",
  SHEET_NAME_META: "Meta",
  FILENAME_PREFIX: "SIPANTAS",
  MAX_ROWS_PER_SHEET: 5000,
  CSV_DELIMITER: ",",
  CSV_LINE_BREAK: "\r\n",
});

export const EXPORT_SHEET_NAMES = Object.freeze({
  HARGA: "Data Harga",
  PERUBAHAN: "Perubahan Harga",
  PERBANDINGAN: "Perbandingan Pasar",
  RINGKASAN: "Ringkasan",
  PASAR: "Data Pasar",
  KOMODITAS: "Data Komoditas",
  SATUAN: "Data Satuan",
  PENGATURAN: "Pengaturan",
  META: "Meta",
});

export function isExportAvailable() {
  if (typeof window === "undefined" || !window) {
    return false;
  }

  const xlsx = window.XLSX;

  if (!xlsx) {
    return false;
  }

  if (!xlsx.utils || typeof xlsx.utils !== "object") {
    return false;
  }

  if (typeof xlsx.write !== "function") {
    return false;
  }

  return true;
}

export function getExportLib() {
  if (!isExportAvailable()) {
    return null;
  }

  return window.XLSX;
}

export function validateExportPayload(payload) {
  const errors = {};

  if (!payload || typeof payload !== "object") {
    return {
      valid: false,
      errors: { root: MSG_INVALID_PAYLOAD },
      value: null,
    };
  }

  if (typeof payload.type !== "string" || payload.type === "") {
    errors.type = MSG_INVALID_PAYLOAD;
  }

  if (typeof payload.title !== "string" || payload.title === "") {
    errors.title = MSG_INVALID_PAYLOAD;
  }

  if (!columnsLookValid(payload.columns)) {
    errors.columns = MSG_INVALID_PAYLOAD;
  }

  if (!Array.isArray(payload.rows)) {
    errors.rows = MSG_INVALID_PAYLOAD;
  }

  if (
    payload.meta !== undefined &&
    payload.meta !== null &&
    typeof payload.meta !== "object"
  ) {
    errors.meta = MSG_INVALID_PAYLOAD;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: payload,
  };
}

export function buildFilename(payload) {
  const safe = payload && typeof payload === "object" ? payload : {};
  const typePart = sanitizeFilenamePart(safe.type);
  const format =
    typeof safe.format === "string" && safe.format !== ""
      ? safe.format
      : EXPORT_FORMATS.XLSX;
  const timestamp = timestampFile();
  return `${EXPORT_DEFAULTS.FILENAME_PREFIX}_${typePart}_${timestamp}.${format}`;
}

export function buildWorksheet(columns, rows) {
  if (!columnsLookValid(columns)) {
    return null;
  }

  const lib = getExportLib();

  if (!lib || !lib.utils || typeof lib.utils.aoa_to_sheet !== "function") {
    return null;
  }

  const safeRows = Array.isArray(rows) ? rows : [];
  const header = columns.map((col) => col.header);
  const aoa = [header];

  for (const row of safeRows) {
    const data = row && typeof row === "object" ? row : {};
    const line = columns.map((col) =>
      cellValueForSheet(data[col.key], col.type),
    );
    aoa.push(line);
  }

  try {
    const ws = lib.utils.aoa_to_sheet(aoa);

    const widths = columns.map((col, idx) => {
      let maxLen =
        typeof col.header === "string" ? col.header.length : 10;

      for (const row of safeRows) {
        const data = row && typeof row === "object" ? row : {};
        const cellText = String(cellValueForSheet(data[col.key], col.type) ?? "");
        if (cellText.length > maxLen) {
          maxLen = cellText.length;
        }
      }

      return { wch: Math.max(10, Math.min(40, maxLen + 2)) };
    });

    ws["!cols"] = widths;

    return ws;
  } catch {
    return null;
  }
}

export function buildWorkbook(sheets) {
  const lib = getExportLib();

  if (!lib || !lib.utils) {
    return null;
  }

  const safeSheets = Array.isArray(sheets) ? sheets : [];
  let wb = null;

  try {
    wb = lib.utils.book_new();

    for (const sheet of safeSheets) {
      if (!sheet || typeof sheet !== "object") {
        continue;
      }

      const ws = buildWorksheet(sheet.columns, sheet.rows);

      if (!ws) {
        continue;
      }

      const name = sanitizeSheetName(sheet.name);
      lib.utils.book_append_sheet(wb, ws, name);
    }

    return wb;
  } catch {
    return null;
  }
}

export function buildExcelBlob(sheets) {
  const lib = getExportLib();

  if (!lib) {
    return null;
  }

  const wb = buildWorkbook(sheets);

  if (!wb) {
    return null;
  }

  try {
    const arrayBuffer = lib.write(wb, { bookType: "xlsx", type: "array" });
    return new Blob([arrayBuffer], { type: FILE_TYPES.EXCEL.mime });
  } catch {
    return null;
  }
}

export function buildCsvString(columns, rows) {
  if (!columnsLookValid(columns)) {
    return "";
  }

  const safeRows = Array.isArray(rows) ? rows : [];
  const lines = [];
  const headerLine = columns
    .map((col) => escapeCsvCell(col.header))
    .join(EXPORT_DEFAULTS.CSV_DELIMITER);
  lines.push(headerLine);

  for (const row of safeRows) {
    const data = row && typeof row === "object" ? row : {};
    const line = columns
      .map((col) => escapeCsvCell(cellValueForCsv(data[col.key], col.type)))
      .join(EXPORT_DEFAULTS.CSV_DELIMITER);
    lines.push(line);
  }

  return `\uFEFF${lines.join(EXPORT_DEFAULTS.CSV_LINE_BREAK)}`;
}

export function buildCsvBlob(columns, rows) {
  try {
    const csv = buildCsvString(columns, rows);
    return new Blob([csv], {
      type: `${FILE_TYPES.CSV.mime};charset=utf-8`,
    });
  } catch {
    return null;
  }
}

export function buildJsonBlob(payload) {
  try {
    const json = JSON.stringify(payload, null, 2);

    if (json === undefined) {
      return null;
    }

    return new Blob([json], { type: "application/json;charset=utf-8" });
  } catch {
    return null;
  }
}

export function buildHargaExport(hargaRows, meta) {
  const columns = [
    { key: "id", header: "ID", type: "text" },
    { key: "tanggal", header: "Tanggal", type: "date" },
    { key: "pasarNama", header: "Pasar", type: "text" },
    { key: "kecamatan", header: "Kecamatan", type: "text" },
    { key: "komoditasNama", header: "Komoditas", type: "text" },
    { key: "kategori", header: "Kategori", type: "text" },
    { key: "harga", header: "Harga", type: "currency" },
    { key: "satuanSimbol", header: "Satuan", type: "text" },
    { key: "catatan", header: "Catatan", type: "text" },
  ];

  const safeMeta =
    meta && typeof meta === "object"
      ? meta
      : { dibuatOleh: "", dibuatPada: "", seedVersion: "" };

  return {
    type: "harga",
    title: "Data Harga Pangan",
    columns,
    rows: Array.isArray(hargaRows) ? hargaRows : [],
    meta: safeMeta,
  };
}

export function buildLaporanExport(reportData) {
  if (!reportData || typeof reportData !== "object") {
    return null;
  }

  const primary = {
    type: typeof reportData.type === "string" ? reportData.type : "laporan",
    title:
      typeof reportData.judul === "string" ? reportData.judul : "Laporan",
    columns: Array.isArray(reportData.columns) ? reportData.columns : [],
    rows: Array.isArray(reportData.rows) ? reportData.rows : [],
    meta:
      reportData.meta && typeof reportData.meta === "object"
        ? reportData.meta
        : { dibuatOleh: "", dibuatPada: "", seedVersion: "" },
  };

  return {
    primary,
    extra: getLaporanExtraSheet(reportData),
  };
}

export function buildBackupExport() {
  try {
    const data = exportAll();

    if (!data || typeof data !== "object") {
      return null;
    }

    return {
      appName: APP_INFO.shortName,
      version: APP_INFO.version,
      meta: data.meta || {},
      pasar: Array.isArray(data.pasar) ? data.pasar : [],
      komoditas: Array.isArray(data.komoditas) ? data.komoditas : [],
      satuan: Array.isArray(data.satuan) ? data.satuan : [],
      harga: Array.isArray(data.harga) ? data.harga : [],
      pengaturan:
        data.pengaturan && typeof data.pengaturan === "object"
          ? data.pengaturan
          : {},
    };
  } catch {
    return null;
  }
}

export function downloadBlob(blob, filename) {
  if (typeof document === "undefined" || !document) {
    return { ok: false, error: MSG_DOM_UNAVAILABLE, data: null };
  }

  if (!(blob instanceof Blob)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  if (typeof filename !== "string" || filename === "") {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  try {
    const a = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);
    a.href = objectUrl;
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 0);

    return { ok: true, error: null, data: { blob, filename } };
  } catch {
    return { ok: false, error: MSG_ERROR, data: null };
  }
}

export function downloadExcel(payload) {
  const validation = validateExportPayload(payload);

  if (!validation.valid) {
    return {
      ok: false,
      error: MSG_BUILD_FAILED,
      errors: validation.errors,
      data: null,
    };
  }

  if (!isExportAvailable()) {
    return {
      ok: false,
      error: MSG_XLSX_UNAVAILABLE,
      errors: {},
      data: null,
    };
  }

  const blob = buildExcelBlob([
    {
      name: EXPORT_SHEET_NAMES.HARGA,
      columns: payload.columns,
      rows: payload.rows,
    },
  ]);

  if (!blob) {
    return { ok: false, error: MSG_BUILD_FAILED, errors: {}, data: null };
  }

  const filename = buildFilename({ ...payload, format: EXPORT_FORMATS.XLSX });
  const download = downloadBlob(blob, filename);

  if (!download.ok) {
    return { ok: false, error: download.error, errors: {}, data: null };
  }

  return {
    ok: true,
    error: null,
    errors: {},
    data: {
      blob,
      filename,
      format: EXPORT_FORMATS.XLSX,
      byteSize: blob.size,
    },
  };
}

export function downloadCsv(payload) {
  const validation = validateExportPayload(payload);

  if (!validation.valid) {
    return {
      ok: false,
      error: MSG_BUILD_FAILED,
      errors: validation.errors,
      data: null,
    };
  }

  const blob = buildCsvBlob(payload.columns, payload.rows);

  if (!blob) {
    return { ok: false, error: MSG_BUILD_FAILED, errors: {}, data: null };
  }

  const filename = buildFilename({ ...payload, format: EXPORT_FORMATS.CSV });
  const download = downloadBlob(blob, filename);

  if (!download.ok) {
    return { ok: false, error: download.error, errors: {}, data: null };
  }

  return {
    ok: true,
    error: null,
    errors: {},
    data: {
      blob,
      filename,
      format: EXPORT_FORMATS.CSV,
      byteSize: blob.size,
    },
  };
}

export function downloadBackup() {
  const payload = buildBackupExport();

  if (!payload) {
    return { ok: false, error: MSG_BUILD_FAILED, errors: {}, data: null };
  }

  const blob = buildJsonBlob(payload);

  if (!blob) {
    return { ok: false, error: MSG_BUILD_FAILED, errors: {}, data: null };
  }

  const filename = buildFilename({
    type: "backup",
    format: EXPORT_FORMATS.JSON,
  });
  const download = downloadBlob(blob, filename);

  if (!download.ok) {
    return { ok: false, error: download.error, errors: {}, data: null };
  }

  return {
    ok: true,
    error: null,
    errors: {},
    data: {
      blob,
      filename,
      format: EXPORT_FORMATS.JSON,
      byteSize: blob.size,
    },
  };
}

export function downloadReport(reportData, format) {
  const safeFormat = typeof format === "string" ? format : "";

  if (safeFormat !== EXPORT_FORMATS.XLSX && safeFormat !== EXPORT_FORMATS.CSV) {
    return {
      ok: false,
      error: MSG_ERROR,
      errors: { format: MSG_ERROR },
      data: null,
    };
  }

  const built = buildLaporanExport(reportData);

  if (!built) {
    return { ok: false, error: MSG_BUILD_FAILED, errors: {}, data: null };
  }

  let blob = null;

  if (safeFormat === EXPORT_FORMATS.XLSX) {
    if (!isExportAvailable()) {
      return {
        ok: false,
        error: MSG_XLSX_UNAVAILABLE,
        errors: {},
        data: null,
      };
    }

    const sheets = [
      {
        name: EXPORT_SHEET_NAMES.LAPORAN,
        columns: built.primary.columns,
        rows: built.primary.rows,
      },
    ];

    if (built.extra) {
      sheets.push(built.extra);
    }

    blob = buildExcelBlob(sheets);
  } else {
    blob = buildCsvBlob(built.primary.columns, built.primary.rows);
  }

  if (!blob) {
    return { ok: false, error: MSG_BUILD_FAILED, errors: {}, data: null };
  }

  const filename = buildFilename({
    type: built.primary.type,
    format: safeFormat,
  });
  const download = downloadBlob(blob, filename);

  if (!download.ok) {
    return { ok: false, error: download.error, errors: {}, data: null };
  }

  return {
    ok: true,
    error: null,
    errors: {},
    data: {
      blob,
      filename,
      format: safeFormat,
      byteSize: blob.size,
    },
  };
}