import {
  IMPORT_COLUMNS,
  IMPORT_LIMITS,
  MESSAGES,
} from "../data/constants.js";
import { upsertHarga } from "./hargaService.js";
import {
  validateImportFile,
  validateImportRow,
  validateImportRows,
} from "../utils/validator.js";
import { isEmpty } from "../utils/helpers.js";

const IMPORT_MSG = MESSAGES.IMPORT || {};
const GENERAL_MSG = MESSAGES.GENERAL || {};
const MSG_ERROR = GENERAL_MSG.ERROR || "Terjadi kesalahan";
const MSG_INVALID_FILE = IMPORT_MSG.INVALID_FILE || MSG_ERROR;
const MSG_EMPTY_FILE = IMPORT_MSG.EMPTY_FILE || MSG_ERROR;
const MSG_ROW_ERROR = IMPORT_MSG.ROW_ERROR || MSG_ERROR;
const MSG_INVALID_HEADER = IMPORT_MSG.INVALID_HEADER || MSG_ERROR;
const MSG_EMPTY = IMPORT_MSG.EMPTY || MSG_EMPTY_FILE;
const MSG_TOO_MANY_ROWS = IMPORT_MSG.TOO_MANY_ROWS || MSG_ROW_ERROR;
const MSG_XLSX_UNAVAILABLE = IMPORT_MSG.XLSX_UNAVAILABLE || MSG_ERROR;
const MSG_READ_FAILED = IMPORT_MSG.READ_FAILED || MSG_ERROR;
const MSG_STOPPED_ON_DUPLICATE =
  IMPORT_MSG.STOPPED_ON_DUPLICATE || MSG_ERROR;

const STRATEGY_VALUES = Object.freeze(["skip", "overwrite", "stop"]);

function isRowEmpty(row) {
  if (!Array.isArray(row)) {
    return true;
  }

  return row.every((cell) => isEmpty(cell));
}

function getExtension(name) {
  if (typeof name !== "string") {
    return "";
  }

  const idx = name.lastIndexOf(".");

  if (idx === -1) {
    return "";
  }

  return name.substring(idx).toLowerCase();
}

function parseCsvText(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  let i = 0;
  const len = text.length;

  while (i < len) {
    const c = text[i];

    if (inQuotes) {
      if (c === "\"") {
        if (text[i + 1] === "\"") {
          cell += "\"";
          i += 2;
          continue;
        }

        inQuotes = false;
        i += 1;
        continue;
      }

      cell += c;
      i += 1;
      continue;
    }

    if (c === "\"") {
      inQuotes = true;
      i += 1;
      continue;
    }

    if (c === ",") {
      row.push(cell);
      cell = "";
      i += 1;
      continue;
    }

    if (c === "\r") {
      if (text[i + 1] === "\n") {
        i += 1;
      }

      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i += 1;
      continue;
    }

    if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i += 1;
      continue;
    }

    cell += c;
    i += 1;
  }

  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function escapeCsv(text) {
  const str = String(text === null || text === undefined ? "" : text);

  if (
    str.indexOf(",") !== -1 ||
    str.indexOf("\"") !== -1 ||
    str.indexOf("\r") !== -1 ||
    str.indexOf("\n") !== -1
  ) {
    return `"${str.replace(/"/g, "\"\"")}"`;
  }

  return str;
}

function isCsvString(text) {
  return typeof text === "string" && text.length > 0;
}

export const IMPORT_PHASE = Object.freeze({
  PARSE: "parse",
  PREVIEW: "preview",
  VALIDATE: "validate",
  DUPLICATE: "duplicate",
  CONFIRM: "confirm",
  SAVE: "save",
  DONE: "done",
  FAILED: "failed",
});

export const IMPORT_SOURCE = Object.freeze({
  EXCEL: "excel",
  CSV: "csv",
});

export const IMPORT_DEFAULTS = Object.freeze({
  HEADER_ROW_INDEX: 0,
  MAX_PREVIEW_ROWS: 50,
});

export function isImportAvailable() {
  if (typeof window === "undefined" || !window) {
    return false;
  }

  const xlsx = window.XLSX;

  if (!xlsx) {
    return false;
  }

  return typeof xlsx.read === "function";
}

export function getImportLib() {
  if (!isImportAvailable()) {
    return null;
  }

  return window.XLSX;
}

export function detectFileKind(file) {
  if (!file || typeof file !== "object" || typeof file.name !== "string") {
    return null;
  }

  const ext = getExtension(file.name);

  if (ext === ".xlsx" || ext === ".xls") {
    return IMPORT_SOURCE.EXCEL;
  }

  if (ext === ".csv") {
    return IMPORT_SOURCE.CSV;
  }

  return null;
}

export function normalizeHeaderRow(headers) {
  if (!Array.isArray(headers)) {
    return [];
  }

  const trimmed = headers.map((h) =>
    typeof h === "string" ? h.trim() : String(h === null || h === undefined ? "" : h).trim(),
  );

  let end = trimmed.length;

  while (end > 0 && trimmed[end - 1] === "") {
    end -= 1;
  }

  return trimmed.slice(0, end);
}

export function mapHeadersToColumns(rawHeaders) {
  const mapping = {};
  const missing = [];
  const usedIndices = new Set();
  const headers = Array.isArray(rawHeaders) ? rawHeaders : [];
  const columns = Array.isArray(IMPORT_COLUMNS) ? IMPORT_COLUMNS : [];

  for (const column of columns) {
    if (!column || typeof column.key !== "string") {
      continue;
    }

    const candidates = [column.header, ...(column.aliases || [])]
      .filter((h) => typeof h === "string")
      .map((h) => h.trim().toLowerCase());

    let matchedIndex = -1;

    for (let i = 0; i < headers.length; i += 1) {
      if (usedIndices.has(i)) {
        continue;
      }

      const header = typeof headers[i] === "string" ? headers[i].trim().toLowerCase() : "";

      if (header !== "" && candidates.includes(header)) {
        matchedIndex = i;
        break;
      }
    }

    if (matchedIndex >= 0) {
      mapping[column.key] = matchedIndex;
      usedIndices.add(matchedIndex);
    } else if (column.required) {
      missing.push(column.key);
    }
  }

  const extra = [];

  for (let i = 0; i < headers.length; i += 1) {
    if (!usedIndices.has(i) && typeof headers[i] === "string" && headers[i].trim() !== "") {
      extra.push(headers[i]);
    }
  }

  return { mapping, missing, extra };
}

export function buildPreview(parsedRows, context) {
  try {
    const rows = Array.isArray(parsedRows) ? parsedRows : [];

    if (rows.length === 0) {
      return {
        ok: false,
        error: MSG_EMPTY_FILE,
        errors: { rows: MSG_EMPTY_FILE },
        data: null,
      };
    }

    const header = normalizeHeaderRow(rows[0] || []);
    const mapResult = mapHeadersToColumns(header);

    if (mapResult.missing.length > 0) {
      return {
        ok: false,
        error: MSG_INVALID_HEADER,
        errors: { headers: MSG_INVALID_HEADER },
        data: null,
      };
    }

    const dataRows = rows.slice(1).filter((row) => !isRowEmpty(row));

    const rowsAsObjects = dataRows.map((row) => {
      const obj = {};

      for (const key of Object.keys(mapResult.mapping)) {
        const idx = mapResult.mapping[key];
        const val = row[idx];
        obj[key] = val === null || val === undefined ? "" : val;
      }

      return obj;
    });

    const validation = validateImportRows(rowsAsObjects, context || {});
    const value = validation && validation.value ? validation.value : null;
    const validRows = value && Array.isArray(value.validRows) ? value.validRows : [];
    const invalidRows =
      value && Array.isArray(value.invalidRows) ? value.invalidRows : [];
    const summary =
      value && value.summary
        ? value.summary
        : { total: dataRows.length, valid: 0, invalid: 0, duplicate: 0 };

    const combined = [];
    let vIdx = 0;
    let iIdx = 0;

    for (let i = 0; i < dataRows.length; i += 1) {
      const idx = i + 1;

      if (iIdx < invalidRows.length && invalidRows[iIdx].index === idx) {
        combined.push({
          index: idx,
          raw: dataRows[i],
          value: null,
          errors: invalidRows[iIdx].errors || {},
          isValid: false,
        });
        iIdx += 1;
      } else if (vIdx < validRows.length) {
        combined.push({
          index: idx,
          raw: dataRows[i],
          value: validRows[vIdx],
          errors: {},
          isValid: true,
        });
        vIdx += 1;
      } else {
        combined.push({
          index: idx,
          raw: dataRows[i],
          value: null,
          errors: {},
          isValid: false,
        });
      }
    }

    const previewRows = combined.slice(0, IMPORT_DEFAULTS.MAX_PREVIEW_ROWS);

    return {
      ok: true,
      error: null,
      errors: {},
      data: {
        header,
        mapping: mapResult.mapping,
        missing: mapResult.missing,
        extra: mapResult.extra,
        totalRows: dataRows.length,
        validCount: summary.valid,
        invalidCount: summary.invalid,
        duplicateCount: summary.duplicate,
        previewRows,
        rows: combined,
        validation: {
          validRows,
          invalidRows,
          summary,
        },
      },
    };
  } catch {
    return {
      ok: false,
      error: MSG_ERROR,
      errors: {},
      data: null,
    };
  }
}

export function splitValidInvalid(rowsWithValidation) {
  const valid = [];
  const invalid = [];
  const list = Array.isArray(rowsWithValidation) ? rowsWithValidation : [];

  for (const row of list) {
    if (!row || typeof row !== "object") {
      continue;
    }

    const hasErrors = row.errors && typeof row.errors === "object" && Object.keys(row.errors).length > 0;

    if (hasErrors) {
      invalid.push(row);
    } else {
      valid.push(row);
    }
  }

  return { valid, invalid };
}

export function summarizePreview(preview) {
  if (!preview || typeof preview !== "object") {
    return {
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      duplicateCount: 0,
      missingHeaders: [],
      extraHeaders: [],
    };
  }

  return {
    totalRows: typeof preview.totalRows === "number" ? preview.totalRows : 0,
    validCount: typeof preview.validCount === "number" ? preview.validCount : 0,
    invalidCount:
      typeof preview.invalidCount === "number" ? preview.invalidCount : 0,
    duplicateCount:
      typeof preview.duplicateCount === "number" ? preview.duplicateCount : 0,
    missingHeaders: Array.isArray(preview.missing) ? [...preview.missing] : [],
    extraHeaders: Array.isArray(preview.extra) ? [...preview.extra] : [],
  };
}

export async function readFileAsRows(file) {
  try {
    if (!file || typeof file !== "object") {
      return {
        ok: false,
        error: MSG_INVALID_FILE,
        errors: {},
        data: null,
      };
    }

    if (typeof file.name !== "string" || typeof file.size !== "number") {
      return {
        ok: false,
        error: MSG_INVALID_FILE,
        errors: {},
        data: null,
      };
    }

    if (typeof file.arrayBuffer !== "function" && typeof file.slice !== "function") {
      return {
        ok: false,
        error: MSG_INVALID_FILE,
        errors: {},
        data: null,
      };
    }

    const fileValidation = validateImportFile(file);

    if (!fileValidation || !fileValidation.valid) {
      return {
        ok: false,
        error: MSG_INVALID_FILE,
        errors: fileValidation && fileValidation.errors ? fileValidation.errors : {},
        data: null,
      };
    }

    const kind = detectFileKind(file);

    if (kind === null) {
      return {
        ok: false,
        error: MSG_INVALID_FILE,
        errors: {},
        data: null,
      };
    }

    let rows = [];
    let sheetName = "";

    if (kind === IMPORT_SOURCE.EXCEL) {
      if (!isImportAvailable()) {
        return {
          ok: false,
          error: MSG_XLSX_UNAVAILABLE,
          errors: {},
          data: null,
        };
      }

      if (typeof file.arrayBuffer !== "function") {
        return {
          ok: false,
          error: MSG_INVALID_FILE,
          errors: {},
          data: null,
        };
      }

      const buffer = await file.arrayBuffer();
      const lib = getImportLib();
      const wb = lib.read(new Uint8Array(buffer), { type: "array" });
      const names = Array.isArray(wb.SheetNames) ? wb.SheetNames : [];
      sheetName = names.length > 0 ? names[0] : "";
      const ws = sheetName ? wb.Sheets[sheetName] : null;

      if (!ws) {
        return {
          ok: false,
          error: MSG_EMPTY_FILE,
          errors: {},
          data: null,
        };
      }

      rows = lib.utils.sheet_to_json(ws, {
        header: 1,
        raw: true,
        defval: "",
      });
    } else if (kind === IMPORT_SOURCE.CSV) {
      let text = "";

      if (typeof file.text === "function") {
        text = await file.text();
      } else if (typeof file.arrayBuffer === "function") {
        const buffer = await file.arrayBuffer();
        text = new TextDecoder("utf-8").decode(buffer);
      }

      if (!isCsvString(text)) {
        return {
          ok: false,
          error: MSG_EMPTY_FILE,
          errors: {},
          data: null,
        };
      }

      if (text.charCodeAt(0) === 0xfeff) {
        text = text.substring(1);
      }

      if (isImportAvailable()) {
        const lib = getImportLib();
        const wb = lib.read(text, { type: "string" });
        const names = Array.isArray(wb.SheetNames) ? wb.SheetNames : [];
        sheetName = names.length > 0 ? names[0] : "";
        const ws = sheetName ? wb.Sheets[sheetName] : null;

        if (ws) {
          rows = lib.utils.sheet_to_json(ws, {
            header: 1,
            raw: true,
            defval: "",
          });
        }
      }

      if (!Array.isArray(rows) || rows.length === 0) {
        rows = parseCsvText(text);
      }
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return {
        ok: false,
        error: MSG_EMPTY_FILE,
        errors: {},
        data: null,
      };
    }

    const filtered = rows.filter((row) => !isRowEmpty(row));

    if (filtered.length === 0) {
      return {
        ok: false,
        error: MSG_EMPTY_FILE,
        errors: {},
        data: null,
      };
    }

    if (filtered.length - 1 > IMPORT_LIMITS.MAX_ROWS) {
      return {
        ok: false,
        error: MSG_TOO_MANY_ROWS,
        errors: {},
        data: null,
      };
    }

    return {
      ok: true,
      error: null,
      errors: {},
      data: {
        kind,
        rows: filtered,
        rowCount: filtered.length - 1,
        sheetName,
      },
    };
  } catch {
    return {
      ok: false,
      error: MSG_READ_FAILED,
      errors: {},
      data: null,
    };
  }
}

export async function prepareImport(file, context) {
  try {
    if (
      !context ||
      typeof context !== "object" ||
      !Array.isArray(context.pasarList) ||
      !Array.isArray(context.komoditasList) ||
      !Array.isArray(context.satuanList) ||
      !Array.isArray(context.hargaList)
    ) {
      return {
        ok: false,
        error: MSG_ERROR,
        errors: {},
        data: null,
      };
    }

    const readResult = await readFileAsRows(file);

    if (!readResult.ok) {
      return readResult;
    }

    const previewResult = buildPreview(readResult.data.rows, context);

    if (!previewResult.ok) {
      return previewResult;
    }

    return {
      ok: true,
      error: null,
      errors: {},
      data: {
        ...previewResult.data,
        kind: readResult.data.kind,
        source:
          file && typeof file.name === "string" ? file.name : "",
      },
    };
  } catch {
    return {
      ok: false,
      error: MSG_ERROR,
      errors: {},
      data: null,
    };
  }
}

export async function executeImport(preview, options) {
  try {
    const safeOptions = options && typeof options === "object" ? options : {};
    const requestedStrategy =
      typeof safeOptions.strategy === "string" ? safeOptions.strategy : "skip";
    const strategy = STRATEGY_VALUES.includes(requestedStrategy)
      ? requestedStrategy
      : "skip";

    if (!preview || typeof preview !== "object") {
      return {
        ok: false,
        error: MSG_ERROR,
        errors: {},
        data: null,
      };
    }

    if (!preview.validation || !Array.isArray(preview.validation.validRows)) {
      return {
        ok: false,
        error: MSG_ERROR,
        errors: {},
        data: null,
      };
    }

    const validEntries = Array.isArray(preview.rows)
      ? preview.rows.filter((entry) => entry && entry.isValid === true)
      : [];

    const summary =
      preview.validation.summary && typeof preview.validation.summary === "object"
        ? preview.validation.summary
        : { duplicate: 0 };

    const result = {
      created: 0,
      updated: 0,
      skipped:
        typeof summary.duplicate === "number" ? summary.duplicate : 0,
      failed: 0,
      total: validEntries.length,
      failures: [],
      items: [],
      strategy,
    };

    for (const entry of validEntries) {
      if (!entry.value) {
        continue;
      }

      const upsertResult = upsertHarga(entry.value);

      if (!upsertResult || !upsertResult.ok) {
        result.failed += 1;
        result.failures.push({
          index: entry.index,
          errors:
            upsertResult && upsertResult.errors
              ? upsertResult.errors
              : { general: MSG_ERROR },
          raw: entry.raw,
        });
        result.items.push({
          index: entry.index,
          id: "",
          mode: "",
          ok: false,
        });
        continue;
      }

      const mode =
        upsertResult.data && typeof upsertResult.data.mode === "string"
          ? upsertResult.data.mode
          : "create";
      const id =
        upsertResult.data && typeof upsertResult.data.id === "string"
          ? upsertResult.data.id
          : "";

      if (mode === "update") {
        if (strategy === "stop") {
          return {
            ok: false,
            error: MSG_STOPPED_ON_DUPLICATE,
            errors: {},
            data: result,
          };
        }

        result.updated += 1;
      } else {
        result.created += 1;
      }

      result.items.push({
        index: entry.index,
        id,
        mode,
        ok: true,
      });
    }

    return {
      ok: true,
      error: null,
      errors: {},
      data: result,
    };
  } catch {
    return {
      ok: false,
      error: MSG_ERROR,
      errors: {},
      data: null,
    };
  }
}

export async function importFile(file, context, options) {
  try {
    const prep = await prepareImport(file, context);

    if (!prep.ok) {
      return prep;
    }

    const exec = await executeImport(prep.data, options);

    return {
      ok: exec.ok,
      error: exec.error,
      errors: exec.errors,
      data: {
        preview: prep.data,
        result: exec.data,
      },
    };
  } catch {
    return {
      ok: false,
      error: MSG_ERROR,
      errors: {},
      data: null,
    };
  }
}

export function buildImportReport(result) {
  const empty = {
    total: 0,
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    successRate: 0,
    finishedAt: "",
  };

  if (!result || typeof result !== "object" || !result.data) {
    return empty;
  }

  let summary = null;

  if (
    typeof result.data.created === "number" ||
    typeof result.data.updated === "number"
  ) {
    summary = result.data;
  } else if (result.data.result && typeof result.data.result === "object") {
    summary = result.data.result;
  }

  if (!summary) {
    return empty;
  }

  const total = typeof summary.total === "number" ? summary.total : 0;
  const created = typeof summary.created === "number" ? summary.created : 0;
  const updated = typeof summary.updated === "number" ? summary.updated : 0;
  const skipped = typeof summary.skipped === "number" ? summary.skipped : 0;
  const failed = typeof summary.failed === "number" ? summary.failed : 0;

  const successRate =
    total > 0
      ? Math.round(((created + updated) / total) * 10000) / 100
      : 0;

  return {
    total,
    created,
    updated,
    skipped,
    failed,
    successRate,
    finishedAt: new Date().toISOString(),
  };
}

export function buildErrorRowsCsv(result) {
  if (!result || typeof result !== "object" || !result.data) {
    return "";
  }

  let summary = null;

  if (Array.isArray(result.data.failures)) {
    summary = result.data;
  } else if (
    result.data.result &&
    Array.isArray(result.data.result.failures)
  ) {
    summary = result.data.result;
  }

  if (!summary || summary.failures.length === 0) {
    return "";
  }

  const header = [
    "Baris",
    "Pasar",
    "Komoditas",
    "Tanggal",
    "Harga",
    "Satuan",
    "Catatan",
    "Kesalahan",
  ];

  const lines = [header.map(escapeCsv).join(",")];

  for (const failure of summary.failures) {
    const raw =
      failure && failure.raw && typeof failure.raw === "object"
        ? failure.raw
        : {};
    const errors =
      failure && failure.errors && typeof failure.errors === "object"
        ? failure.errors
        : {};
    const errorText = Object.keys(errors)
      .map((key) => `${key}: ${errors[key]}`)
      .join("; ");

    const line = [
      failure && typeof failure.index === "number" ? failure.index : "",
      raw.pasar !== undefined ? raw.pasar : "",
      raw.komoditas !== undefined ? raw.komoditas : "",
      raw.tanggal !== undefined ? raw.tanggal : "",
      raw.harga !== undefined ? raw.harga : "",
      raw.satuan !== undefined ? raw.satuan : "",
      raw.catatan !== undefined ? raw.catatan : "",
      errorText,
    ];

    lines.push(line.map(escapeCsv).join(","));
  }

  return `\uFEFF${lines.join("\r\n")}`;
}