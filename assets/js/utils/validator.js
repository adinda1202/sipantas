import {
  VALIDATION_LIMITS,
  KATEGORI_KOMODITAS,
  STATUS,
  REPORT_TYPES,
  IMPORT_COLUMNS,
  IMPORT_LIMITS,
  FILE_TYPES,
  MESSAGES,
  SORT_OPTIONS,
  DATE_FORMAT,
  CURRENCY_FORMAT,
} from "../data/constants.js";

import { parseNumberInput, parseDateInput } from "./formatter.js";

const STATUS_VALUES = Object.freeze([STATUS.AKTIF.value, STATUS.NONAKTIF.value]);

const SORT_VALUES = Object.freeze(
  Object.values(SORT_OPTIONS).map((item) => item.value),
);

const DATE_FORMAT_VALUES = Object.freeze(
  Object.values(DATE_FORMAT).filter((item) => typeof item === "string"),
);

const FILE_TYPE_KEYS = Object.freeze(Object.keys(FILE_TYPES));

const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

function resultOf(errors, value) {
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value,
  };
}

export const RESULT_STATUS = Object.freeze({
  OK: "ok",
  ERROR: "error",
});

export function ok(value) {
  return { valid: true, errors: {}, value };
}

export function fail(errors, value) {
  const safeErrors = errors && typeof errors === "object" ? errors : {};
  return { valid: false, errors: safeErrors, value };
}

export function isValidResult(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  if (result.valid !== true) {
    return false;
  }

  const errors = result.errors || {};
  return Object.keys(errors).length === 0;
}

export function hasErrors(result) {
  return !isValidResult(result);
}

export function mergeResults(results) {
  if (!Array.isArray(results) || results.length === 0) {
    return ok({});
  }

  const errors = {};
  const value = {};
  let valid = true;

  for (const item of results) {
    if (!item || typeof item !== "object") {
      continue;
    }

    if (item.valid !== true) {
      valid = false;
    }

    if (item.errors && typeof item.errors === "object") {
      Object.assign(errors, item.errors);
    }

    if (item.value && typeof item.value === "object") {
      Object.assign(value, item.value);
    }
  }

  if (Object.keys(errors).length > 0) {
    valid = false;
  }

  return { valid, errors, value };
}

export function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

export function isInteger(value) {
  return Number.isInteger(value);
}

export function isPositiveInteger(value) {
  return isInteger(value) && value > 0;
}

export function isInRange(value, min, max) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return false;
  }

  return value >= min && value <= max;
}

export function isValidId(value, prefix) {
  if (typeof value !== "string" || value === "") {
    return false;
  }

  if (typeof prefix === "string" && prefix.length > 0) {
    return new RegExp(`^${prefix}-\\d{3,}$`).test(value);
  }

  return /^[A-Z]{2,}-\d{3,}$/.test(value);
}

export function isValidDateISO(value) {
  if (typeof value !== "string") {
    return false;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidUrl(value) {
  if (typeof value !== "string") {
    return false;
  }

  if (!value.startsWith("http://") && !value.startsWith("https://")) {
    return false;
  }

  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export function isDuplicate(values) {
  if (!Array.isArray(values)) {
    return false;
  }

  const seen = new Set();
  let count = 0;

  for (const item of values) {
    if (item === null || item === undefined) {
      continue;
    }

    const key = typeof item === "string" ? item.trim() : item;
    seen.add(key);
    count += 1;
  }

  return seen.size !== count;
}

export function validateRequired(data, fields) {
  const source = data && typeof data === "object" ? data : {};
  const list = Array.isArray(fields) ? fields : [];
  const errors = {};

  for (const field of list) {
    if (typeof field !== "string") {
      continue;
    }

    const value = source[field];

    if (value === null || value === undefined) {
      errors[field] = MESSAGES.VALIDATION.REQUIRED;
      continue;
    }

    if (typeof value === "string" && value.trim() === "") {
      errors[field] = MESSAGES.VALIDATION.REQUIRED;
    }
  }

  return resultOf(errors, { ...source });
}

export function validatePasar(input, context = {}) {
  const data = input && typeof input === "object" ? input : {};
  const existing = Array.isArray(context.existing) ? context.existing : [];
  const currentId = context.currentId ?? null;
  const errors = {};

  const nama = typeof data.nama === "string" ? data.nama.trim() : "";
  const alamat = typeof data.alamat === "string" ? data.alamat.trim() : "";
  const kecamatan = typeof data.kecamatan === "string" ? data.kecamatan.trim() : "";
  const status =
    typeof data.status === "string" && data.status.trim() !== ""
      ? data.status.trim()
      : STATUS.AKTIF.value;

  if (nama === "") {
    errors.nama = MESSAGES.VALIDATION.REQUIRED;
  } else if (
    nama.length < VALIDATION_LIMITS.NAMA_MIN ||
    nama.length > VALIDATION_LIMITS.NAMA_MAX
  ) {
    errors.nama = MESSAGES.VALIDATION.INVALID_RANGE;
  } else {
    const duplicate = existing.some(
      (item) =>
        item &&
        typeof item.nama === "string" &&
        item.nama.trim().toLowerCase() === nama.toLowerCase() &&
        item.id !== currentId,
    );

    if (duplicate) {
      errors.nama = MESSAGES.VALIDATION.DUPLICATE_DATA;
    }
  }

  if (alamat === "") {
    errors.alamat = MESSAGES.VALIDATION.REQUIRED;
  } else if (
    alamat.length < VALIDATION_LIMITS.ALAMAT_MIN ||
    alamat.length > VALIDATION_LIMITS.ALAMAT_MAX
  ) {
    errors.alamat = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (kecamatan === "") {
    errors.kecamatan = MESSAGES.VALIDATION.REQUIRED;
  } else if (
    kecamatan.length < VALIDATION_LIMITS.NAMA_MIN ||
    kecamatan.length > VALIDATION_LIMITS.NAMA_MAX
  ) {
    errors.kecamatan = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (!STATUS_VALUES.includes(status)) {
    errors.status = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  return resultOf(errors, { nama, alamat, kecamatan, status });
}

export function validateKomoditas(input, context = {}) {
  const data = input && typeof input === "object" ? input : {};
  const existing = Array.isArray(context.existing) ? context.existing : [];
  const satuanList = Array.isArray(context.satuanList) ? context.satuanList : [];
  const currentId = context.currentId ?? null;
  const errors = {};

  const nama = typeof data.nama === "string" ? data.nama.trim() : "";
  const kategori = typeof data.kategori === "string" ? data.kategori.trim() : "";
  const satuanId = typeof data.satuanId === "string" ? data.satuanId.trim() : "";
  const status =
    typeof data.status === "string" && data.status.trim() !== ""
      ? data.status.trim()
      : STATUS.AKTIF.value;

  if (nama === "") {
    errors.nama = MESSAGES.VALIDATION.REQUIRED;
  } else if (
    nama.length < VALIDATION_LIMITS.NAMA_MIN ||
    nama.length > VALIDATION_LIMITS.NAMA_MAX
  ) {
    errors.nama = MESSAGES.VALIDATION.INVALID_RANGE;
  } else {
    const duplicate = existing.some(
      (item) =>
        item &&
        typeof item.nama === "string" &&
        item.nama.trim().toLowerCase() === nama.toLowerCase() &&
        item.id !== currentId,
    );

    if (duplicate) {
      errors.nama = MESSAGES.VALIDATION.DUPLICATE_DATA;
    }
  }

  if (kategori === "") {
    errors.kategori = MESSAGES.VALIDATION.REQUIRED;
  } else if (!KATEGORI_KOMODITAS.includes(kategori)) {
    errors.kategori = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (satuanId === "") {
    errors.satuanId = MESSAGES.VALIDATION.REQUIRED;
  } else {
    const found = satuanList.some((item) =>
      typeof item === "string" ? item === satuanId : item && item.id === satuanId,
    );

    if (!found) {
      errors.satuanId = MESSAGES.VALIDATION.INVALID_RANGE;
    }
  }

  if (!STATUS_VALUES.includes(status)) {
    errors.status = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  return resultOf(errors, { nama, kategori, satuanId, status });
}

export function validateSatuan(input, context = {}) {
  const data = input && typeof input === "object" ? input : {};
  const existing = Array.isArray(context.existing) ? context.existing : [];
  const currentId = context.currentId ?? null;
  const errors = {};

  const nama = typeof data.nama === "string" ? data.nama.trim() : "";
  const simbol = typeof data.simbol === "string" ? data.simbol.trim() : "";
  const status =
    typeof data.status === "string" && data.status.trim() !== ""
      ? data.status.trim()
      : STATUS.AKTIF.value;

  if (nama === "") {
    errors.nama = MESSAGES.VALIDATION.REQUIRED;
  } else if (
    nama.length < VALIDATION_LIMITS.NAMA_MIN ||
    nama.length > VALIDATION_LIMITS.NAMA_MAX
  ) {
    errors.nama = MESSAGES.VALIDATION.INVALID_RANGE;
  } else {
    const duplicate = existing.some(
      (item) =>
        item &&
        typeof item.nama === "string" &&
        item.nama.trim().toLowerCase() === nama.toLowerCase() &&
        item.id !== currentId,
    );

    if (duplicate) {
      errors.nama = MESSAGES.VALIDATION.DUPLICATE_DATA;
    }
  }

  if (simbol === "") {
    errors.simbol = MESSAGES.VALIDATION.REQUIRED;
  } else if (
    simbol.length < 1 ||
    simbol.length > 10 ||
    /\s/.test(simbol)
  ) {
    errors.simbol = MESSAGES.VALIDATION.INVALID_RANGE;
  } else {
    const duplicate = existing.some(
      (item) =>
        item &&
        typeof item.simbol === "string" &&
        item.simbol.trim().toLowerCase() === simbol.toLowerCase() &&
        item.id !== currentId,
    );

    if (duplicate) {
      errors.simbol = MESSAGES.VALIDATION.DUPLICATE_DATA;
    }
  }

  if (!STATUS_VALUES.includes(status)) {
    errors.status = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  return resultOf(errors, { nama, simbol, status });
}

export function validateHarga(input, context = {}) {
  const data = input && typeof input === "object" ? input : {};
  const pasarList = Array.isArray(context.pasarList) ? context.pasarList : [];
  const komoditasList = Array.isArray(context.komoditasList) ? context.komoditasList : [];
  const satuanList = Array.isArray(context.satuanList) ? context.satuanList : [];
  const hargaList = Array.isArray(context.hargaList) ? context.hargaList : [];
  const currentId = context.currentId ?? null;
  const errors = {};

  const pasarId = typeof data.pasarId === "string" ? data.pasarId.trim() : "";
  const komoditasId =
    typeof data.komoditasId === "string" ? data.komoditasId.trim() : "";
  const satuanId = typeof data.satuanId === "string" ? data.satuanId.trim() : "";
  const catatan = typeof data.catatan === "string" ? data.catatan.trim() : "";

  const tanggalNormalized = parseDateInput(data.tanggal);
  const hargaNormalized =
    typeof data.harga === "number" ? data.harga : parseNumberInput(data.harga);

  if (pasarId === "") {
    errors.pasarId = MESSAGES.VALIDATION.REQUIRED;
  } else {
    const found = pasarList.some((item) =>
      typeof item === "string" ? item === pasarId : item && item.id === pasarId,
    );

    if (!found) {
      errors.pasarId = MESSAGES.VALIDATION.INVALID_RANGE;
    }
  }

  if (komoditasId === "") {
    errors.komoditasId = MESSAGES.VALIDATION.REQUIRED;
  } else {
    const found = komoditasList.some((item) =>
      typeof item === "string" ? item === komoditasId : item && item.id === komoditasId,
    );

    if (!found) {
      errors.komoditasId = MESSAGES.VALIDATION.INVALID_RANGE;
    }
  }

  if (satuanId === "") {
    errors.satuanId = MESSAGES.VALIDATION.REQUIRED;
  } else {
    const found = satuanList.some((item) =>
      typeof item === "string" ? item === satuanId : item && item.id === satuanId,
    );

    if (!found) {
      errors.satuanId = MESSAGES.VALIDATION.INVALID_RANGE;
    }
  }

  if (!tanggalNormalized || !isValidDateISO(tanggalNormalized)) {
    errors.tanggal = MESSAGES.VALIDATION.INVALID_DATE;
  }

  if (!isPositiveInteger(hargaNormalized)) {
    errors.harga = MESSAGES.VALIDATION.INVALID_NUMBER;
  } else if (
    hargaNormalized < VALIDATION_LIMITS.HARGA_MIN ||
    hargaNormalized > VALIDATION_LIMITS.HARGA_MAX
  ) {
    errors.harga = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (catatan.length > VALIDATION_LIMITS.CATATAN_MAX) {
    errors.catatan = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (komoditasId && satuanId && !errors.satuanId) {
    const komoditas = komoditasList.find(
      (item) => item && item.id === komoditasId,
    );

    if (
      komoditas &&
      typeof komoditas.satuanId === "string" &&
      komoditas.satuanId !== satuanId
    ) {
      errors.satuanId = MESSAGES.VALIDATION.INVALID_RANGE;
    }
  }

  if (
    pasarId &&
    komoditasId &&
    tanggalNormalized &&
    !errors.tanggal
  ) {
    const duplicate = hargaList.some(
      (item) =>
        item &&
        item.pasarId === pasarId &&
        item.komoditasId === komoditasId &&
        item.tanggal === tanggalNormalized &&
        item.id !== currentId,
    );

    if (duplicate) {
      errors.tanggal = MESSAGES.VALIDATION.DUPLICATE_HARGA;
    }
  }

  return resultOf(errors, {
    pasarId,
    komoditasId,
    tanggal: tanggalNormalized || "",
    harga: hargaNormalized,
    satuanId,
    catatan,
  });
}

export function validateLogin(input) {
  const data = input && typeof input === "object" ? input : {};
  const errors = {};

  const username = typeof data.username === "string" ? data.username.trim() : "";
  const password = typeof data.password === "string" ? data.password : "";

  if (username === "") {
    errors.username = MESSAGES.VALIDATION.REQUIRED;
  } else if (username.length < VALIDATION_LIMITS.USERNAME_MIN) {
    errors.username = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (password === "") {
    errors.password = MESSAGES.VALIDATION.REQUIRED;
  } else if (password.length < VALIDATION_LIMITS.PASSWORD_MIN) {
    errors.password = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  return resultOf(errors, { username, password });
}

export function validateImportFile(file) {
  const errors = {};
  const empty = { name: "", size: 0, extension: "" };

  if (
    !file ||
    typeof file !== "object" ||
    typeof file.name !== "string" ||
    typeof file.size !== "number"
  ) {
    errors.file = MESSAGES.IMPORT.INVALID_FILE;
    return { valid: false, errors, value: empty };
  }

  const name = file.name.trim();
  const size = file.size;
  const lowerName = name.toLowerCase();
  const extension = IMPORT_LIMITS.ALLOWED_EXTENSIONS.find((ext) =>
    lowerName.endsWith(ext),
  );

  if (!extension) {
    errors.file = MESSAGES.IMPORT.INVALID_FILE;
    return { valid: false, errors, value: { name, size, extension: "" } };
  }

  const maxBytes = IMPORT_LIMITS.MAX_FILE_SIZE_MB * 1024 * 1024;

  if (size <= 0 || size > maxBytes) {
    errors.file = MESSAGES.IMPORT.INVALID_FILE;
    return { valid: false, errors, value: { name, size, extension } };
  }

  return { valid: true, errors: {}, value: { name, size, extension } };
}

export function validateImportHeaders(headers) {
  const list = Array.isArray(headers) ? headers : [];
  const errors = {};
  const value = {};

  const normalized = list
    .filter((item) => typeof item === "string")
    .map((item) => item.trim());

  for (const column of IMPORT_COLUMNS) {
    const candidates = [column.header, ...(column.aliases || [])].map((item) =>
      String(item).trim().toLowerCase(),
    );

    const matched = normalized.find((header) =>
      candidates.includes(header.toLowerCase()),
    );

    if (matched) {
      value[column.key] = matched;
    } else if (column.required) {
      errors[column.key] = MESSAGES.IMPORT.INVALID_FILE;
    }
  }

  return resultOf(errors, value);
}

export function validateImportRow(row, context = {}) {
  const data = row && typeof row === "object" ? row : {};
  const pasarList = Array.isArray(context.pasarList) ? context.pasarList : [];
  const komoditasList = Array.isArray(context.komoditasList) ? context.komoditasList : [];
  const satuanList = Array.isArray(context.satuanList) ? context.satuanList : [];
  const errors = {};

  const trimStr = (value) => (typeof value === "string" ? value.trim() : "");

  const pasarName = trimStr(data.pasar);
  const komoditasName = trimStr(data.komoditas);
  const tanggalRaw = trimStr(data.tanggal);
  const satuanName = trimStr(data.satuan);
  const catatan = trimStr(data.catatan);

  const tanggalNormalized = parseDateInput(tanggalRaw);
  const hargaNormalized =
    typeof data.harga === "number" ? data.harga : parseNumberInput(data.harga);

  const pasarMatch = pasarList.find(
    (item) =>
      item &&
      typeof item.nama === "string" &&
      item.nama.trim().toLowerCase() === pasarName.toLowerCase(),
  );

  const komoditasMatch = komoditasList.find(
    (item) =>
      item &&
      typeof item.nama === "string" &&
      item.nama.trim().toLowerCase() === komoditasName.toLowerCase(),
  );

  const satuanTarget = satuanName.toLowerCase();
  const satuanMatch = satuanList.find((item) => {
    if (!item || typeof item !== "object") {
      return false;
    }

    const simbol =
      typeof item.simbol === "string" ? item.simbol.trim().toLowerCase() : "";
    const nama =
      typeof item.nama === "string" ? item.nama.trim().toLowerCase() : "";

    return simbol === satuanTarget || nama === satuanTarget;
  });

  if (pasarName === "") {
    errors.pasar = MESSAGES.VALIDATION.REQUIRED;
  } else if (!pasarMatch) {
    errors.pasar = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (komoditasName === "") {
    errors.komoditas = MESSAGES.VALIDATION.REQUIRED;
  } else if (!komoditasMatch) {
    errors.komoditas = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (!tanggalNormalized || !isValidDateISO(tanggalNormalized)) {
    errors.tanggal = MESSAGES.VALIDATION.INVALID_DATE;
  }

  if (!isPositiveInteger(hargaNormalized)) {
    errors.harga = MESSAGES.VALIDATION.INVALID_NUMBER;
  } else if (
    hargaNormalized < VALIDATION_LIMITS.HARGA_MIN ||
    hargaNormalized > VALIDATION_LIMITS.HARGA_MAX
  ) {
    errors.harga = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (satuanName === "") {
    errors.satuan = MESSAGES.VALIDATION.REQUIRED;
  } else if (!satuanMatch) {
    errors.satuan = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (catatan.length > VALIDATION_LIMITS.CATATAN_MAX) {
    errors.catatan = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  return resultOf(errors, {
    pasarId: pasarMatch ? pasarMatch.id : "",
    komoditasId: komoditasMatch ? komoditasMatch.id : "",
    tanggal: tanggalNormalized || "",
    harga: hargaNormalized,
    satuanId: satuanMatch ? satuanMatch.id : "",
    catatan,
  });
}

export function validateImportRows(rows, context = {}) {
  const hargaList = Array.isArray(context.hargaList) ? context.hargaList : [];
  const errors = {};

  if (!Array.isArray(rows) || rows.length === 0) {
    errors.rows = MESSAGES.IMPORT.EMPTY_FILE;
    return {
      valid: false,
      errors,
      value: {
        validRows: [],
        invalidRows: [],
        summary: { total: 0, valid: 0, invalid: 0, duplicate: 0 },
      },
    };
  }

  if (rows.length > IMPORT_LIMITS.MAX_ROWS) {
    errors.rows = MESSAGES.IMPORT.ROW_ERROR;
    return {
      valid: false,
      errors,
      value: {
        validRows: [],
        invalidRows: [],
        summary: {
          total: rows.length,
          valid: 0,
          invalid: rows.length,
          duplicate: 0,
        },
      },
    };
  }

  const validRows = [];
  const invalidRows = [];
  const seenKeys = new Set();
  let duplicateCount = 0;

  rows.forEach((row, index) => {
    const rowResult = validateImportRow(row, context);

    if (!rowResult.valid) {
      invalidRows.push({ index: index + 1, errors: rowResult.errors, raw: row });
      return;
    }

    const key = `${rowResult.value.pasarId}|${rowResult.value.komoditasId}|${rowResult.value.tanggal}`;

    if (seenKeys.has(key)) {
      invalidRows.push({
        index: index + 1,
        errors: { tanggal: MESSAGES.VALIDATION.DUPLICATE_HARGA },
        raw: row,
      });
      duplicateCount += 1;
      return;
    }

    const externalDuplicate = hargaList.some(
      (item) =>
        item &&
        item.pasarId === rowResult.value.pasarId &&
        item.komoditasId === rowResult.value.komoditasId &&
        item.tanggal === rowResult.value.tanggal,
    );

    if (externalDuplicate) {
      invalidRows.push({
        index: index + 1,
        errors: { tanggal: MESSAGES.VALIDATION.DUPLICATE_HARGA },
        raw: row,
      });
      duplicateCount += 1;
      return;
    }

    seenKeys.add(key);
    validRows.push(rowResult.value);
  });

  const summary = {
    total: rows.length,
    valid: validRows.length,
    invalid: invalidRows.length,
    duplicate: duplicateCount,
  };

  return {
    valid: invalidRows.length === 0,
    errors,
    value: { validRows, invalidRows, summary },
  };
}

export function validateFilter(filter) {
  const data = filter && typeof filter === "object" ? filter : {};
  const errors = {};
  const value = {};

  const keyword = typeof data.keyword === "string" ? data.keyword.trim() : "";

  if (keyword.length > VALIDATION_LIMITS.NAMA_MAX) {
    errors.keyword = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  value.keyword = keyword;

  const kategori = typeof data.kategori === "string" ? data.kategori.trim() : "";

  if (kategori !== "" && !KATEGORI_KOMODITAS.includes(kategori)) {
    errors.kategori = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  value.kategori = kategori;

  const status = typeof data.status === "string" ? data.status.trim() : "";

  if (status !== "" && !STATUS_VALUES.includes(status)) {
    errors.status = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  value.status = status;

  value.kecamatan =
    typeof data.kecamatan === "string" ? data.kecamatan.trim() : "";
  value.pasarId = typeof data.pasarId === "string" ? data.pasarId.trim() : "";
  value.komoditasId =
    typeof data.komoditasId === "string" ? data.komoditasId.trim() : "";

  const tanggalStart =
    typeof data.tanggalStart === "string" ? data.tanggalStart.trim() : "";

  if (tanggalStart !== "" && !isValidDateISO(tanggalStart)) {
    errors.tanggalStart = MESSAGES.VALIDATION.INVALID_DATE;
  }

  value.tanggalStart = tanggalStart;

  const tanggalEnd =
    typeof data.tanggalEnd === "string" ? data.tanggalEnd.trim() : "";

  if (tanggalEnd !== "" && !isValidDateISO(tanggalEnd)) {
    errors.tanggalEnd = MESSAGES.VALIDATION.INVALID_DATE;
  }

  value.tanggalEnd = tanggalEnd;

  const sort = typeof data.sort === "string" ? data.sort.trim() : "";

  if (sort !== "" && !SORT_VALUES.includes(sort)) {
    errors.sort = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  value.sort = sort;

  const page = data.page === undefined ? 1 : data.page;

  if (!isPositiveInteger(page)) {
    errors.page = MESSAGES.VALIDATION.INVALID_NUMBER;
    value.page = 1;
  } else {
    value.page = page;
  }

  const size = data.size === undefined ? 10 : data.size;

  if (!isPositiveInteger(size)) {
    errors.size = MESSAGES.VALIDATION.INVALID_NUMBER;
    value.size = 10;
  } else if (size > 100) {
    errors.size = MESSAGES.VALIDATION.INVALID_RANGE;
    value.size = 10;
  } else {
    value.size = size;
  }

  return resultOf(errors, value);
}

export function validateDateRange(startValue, endValue) {
  const errors = {};

  const start = typeof startValue === "string" ? startValue.trim() : "";
  const end = typeof endValue === "string" ? endValue.trim() : "";

  if (start !== "" && !isValidDateISO(start)) {
    errors.start = MESSAGES.VALIDATION.INVALID_DATE;
  }

  if (end !== "" && !isValidDateISO(end)) {
    errors.end = MESSAGES.VALIDATION.INVALID_DATE;
  }

  if (
    !errors.start &&
    !errors.end &&
    start !== "" &&
    end !== "" &&
    start > end
  ) {
    errors.range = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  return resultOf(errors, { start, end });
}

export function validateReportParams(params, context = {}) {
  const data = params && typeof params === "object" ? params : {};
  const pasarList = Array.isArray(context.pasarList) ? context.pasarList : [];
  const komoditasList = Array.isArray(context.komoditasList) ? context.komoditasList : [];
  const errors = {};

  const type = typeof data.type === "string" ? data.type.trim() : "";
  const reportDef = REPORT_TYPES.find((item) => item.id === type);

  const tanggalStart =
    typeof data.tanggalStart === "string" ? data.tanggalStart.trim() : "";
  const tanggalEnd =
    typeof data.tanggalEnd === "string" ? data.tanggalEnd.trim() : "";
  const pasarId = typeof data.pasarId === "string" ? data.pasarId.trim() : "";
  const komoditasId =
    typeof data.komoditasId === "string" ? data.komoditasId.trim() : "";
  const format = typeof data.format === "string" ? data.format.trim() : "";

  if (type === "" || !reportDef) {
    errors.type = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  if (reportDef && reportDef.requiresPeriode) {
    if (tanggalStart === "" || !isValidDateISO(tanggalStart)) {
      errors.tanggalStart = MESSAGES.VALIDATION.REQUIRED;
    }

    if (tanggalEnd === "" || !isValidDateISO(tanggalEnd)) {
      errors.tanggalEnd = MESSAGES.VALIDATION.REQUIRED;
    }

    if (
      tanggalStart !== "" &&
      tanggalEnd !== "" &&
      isValidDateISO(tanggalStart) &&
      isValidDateISO(tanggalEnd) &&
      tanggalStart > tanggalEnd
    ) {
      errors.periode = MESSAGES.VALIDATION.INVALID_RANGE;
    }
  } else {
    if (tanggalStart !== "" && !isValidDateISO(tanggalStart)) {
      errors.tanggalStart = MESSAGES.VALIDATION.INVALID_DATE;
    }

    if (tanggalEnd !== "" && !isValidDateISO(tanggalEnd)) {
      errors.tanggalEnd = MESSAGES.VALIDATION.INVALID_DATE;
    }
  }

  if (reportDef && reportDef.requiresPasar) {
    if (pasarId === "") {
      errors.pasarId = MESSAGES.VALIDATION.REQUIRED;
    } else {
      const found = pasarList.some((item) =>
        typeof item === "string" ? item === pasarId : item && item.id === pasarId,
      );

      if (!found) {
        errors.pasarId = MESSAGES.VALIDATION.INVALID_RANGE;
      }
    }
  }

  if (reportDef && reportDef.requiresKomoditas) {
    if (komoditasId === "") {
      errors.komoditasId = MESSAGES.VALIDATION.REQUIRED;
    } else {
      const found = komoditasList.some((item) =>
        typeof item === "string" ? item === komoditasId : item && item.id === komoditasId,
      );

      if (!found) {
        errors.komoditasId = MESSAGES.VALIDATION.INVALID_RANGE;
      }
    }
  }

  if (format === "" || !FILE_TYPE_KEYS.includes(format)) {
    errors.format = MESSAGES.VALIDATION.INVALID_RANGE;
  }

  return resultOf(errors, {
    type,
    tanggalStart,
    tanggalEnd,
    pasarId,
    komoditasId,
    format,
  });
}

export function validateSettings(input) {
  const data = input && typeof input === "object" ? input : {};
  const errors = {};
  const value = {};

  if (data.appName !== undefined) {
    const appName = typeof data.appName === "string" ? data.appName.trim() : "";

    if (
      appName.length < VALIDATION_LIMITS.NAMA_MIN ||
      appName.length > VALIDATION_LIMITS.NAMA_MAX
    ) {
      errors.appName = MESSAGES.VALIDATION.INVALID_RANGE;
    }

    value.appName = appName;
  }

  if (data.singkatan !== undefined) {
    const singkatan =
      typeof data.singkatan === "string" ? data.singkatan.trim() : "";

    if (
      singkatan.length < VALIDATION_LIMITS.NAMA_MIN ||
      singkatan.length > VALIDATION_LIMITS.NAMA_MAX
    ) {
      errors.singkatan = MESSAGES.VALIDATION.INVALID_RANGE;
    }

    value.singkatan = singkatan;
  }

  if (data.instansi !== undefined) {
    const instansi = typeof data.instansi === "string" ? data.instansi.trim() : "";

    if (
      instansi.length < VALIDATION_LIMITS.NAMA_MIN ||
      instansi.length > VALIDATION_LIMITS.ALAMAT_MAX
    ) {
      errors.instansi = MESSAGES.VALIDATION.INVALID_RANGE;
    }

    value.instansi = instansi;
  }

  if (data.alamatInstansi !== undefined) {
    const alamat =
      typeof data.alamatInstansi === "string" ? data.alamatInstansi.trim() : "";

    if (alamat.length > VALIDATION_LIMITS.ALAMAT_MAX) {
      errors.alamatInstansi = MESSAGES.VALIDATION.INVALID_RANGE;
    }

    value.alamatInstansi = alamat;
  }

  if (data.theme !== undefined) {
    const theme = data.theme;

    if (!theme || typeof theme !== "object") {
      errors.theme = MESSAGES.VALIDATION.INVALID_RANGE;
      value.theme = {};
    } else {
      const keys = ["primary", "secondary", "accent"];
      const normalized = {};
      let themeValid = true;

      for (const key of keys) {
        const color = typeof theme[key] === "string" ? theme[key].trim() : "";

        if (!HEX_COLOR_PATTERN.test(color)) {
          themeValid = false;
        }

        normalized[key] = color;
      }

      if (!themeValid) {
        errors.theme = MESSAGES.VALIDATION.INVALID_RANGE;
      }

      value.theme = normalized;
    }
  }

  if (data.formatTanggal !== undefined) {
    const formatTanggal =
      typeof data.formatTanggal === "string" ? data.formatTanggal.trim() : "";

    if (!DATE_FORMAT_VALUES.includes(formatTanggal)) {
      errors.formatTanggal = MESSAGES.VALIDATION.INVALID_RANGE;
    }

    value.formatTanggal = formatTanggal;
  }

  if (data.formatMataUang !== undefined) {
    const formatMataUang =
      typeof data.formatMataUang === "string" ? data.formatMataUang.trim() : "";

    if (formatMataUang !== CURRENCY_FORMAT.CURRENCY) {
      errors.formatMataUang = MESSAGES.VALIDATION.INVALID_RANGE;
    }

    value.formatMataUang = formatMataUang;
  }

  return resultOf(errors, value);
}