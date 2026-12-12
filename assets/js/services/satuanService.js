import {
  STATUS,
  MESSAGES,
  SORT_OPTIONS,
  PAGINATION,
} from "../data/constants.js";
import {
  getSatuan,
  setSatuan,
  getKomoditas,
  getHarga,
} from "./storageService.js";
import { generateSatuanId } from "../utils/idGenerator.js";
import { validateSatuan } from "../utils/validator.js";
import {
  normalizeText,
  sortBy,
  paginate,
  findById,
  findIndexById,
} from "../utils/helpers.js";

const SORT_OPTIONS_LIST = Object.freeze(Object.values(SORT_OPTIONS));

const FALLBACK_SORT_VALUE = "nama_asc";

const MSG_ERROR = MESSAGES.GENERAL.ERROR;

const MSG_SAVE_FAILED =
  (MESSAGES.CRUD && MESSAGES.CRUD.SAVE_FAILED) || MSG_ERROR;

const MSG_VALIDATION_FAILED =
  (MESSAGES.CRUD && MESSAGES.CRUD.VALIDATION_FAILED) || MSG_ERROR;

const MSG_NOT_FOUND =
  (MESSAGES.CRUD && MESSAGES.CRUD.NOT_FOUND) || MSG_ERROR;

const MSG_REFERENCED_SATUAN =
  (MESSAGES.CRUD && MESSAGES.CRUD.REFERENCED_SATUAN) || MSG_ERROR;

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function cloneRecord(item) {
  if (item === null || typeof item !== "object") {
    return item;
  }

  return { ...item };
}

function storageFailure(message) {
  return {
    ok: false,
    error: message || MSG_ERROR,
    errors: {},
    data: null,
  };
}

function resolveSortEntry(sortValue) {
  const requested =
    typeof sortValue === "string" && sortValue !== ""
      ? sortValue
      : FALLBACK_SORT_VALUE;

  const found = SORT_OPTIONS_LIST.find((item) => item.value === requested);

  if (found) {
    return { field: found.field || "nama", direction: found.direction || "asc" };
  }

  return { field: "nama", direction: "asc" };
}

export const SATUAN_STATUS = Object.freeze({
  AKTIF: STATUS.AKTIF.value,
  NONAKTIF: STATUS.NONAKTIF.value,
});

export const DEFAULT_SATUAN_FILTER = Object.freeze({
  keyword: "",
  status: "",
  sort: FALLBACK_SORT_VALUE,
  page: PAGINATION.DEFAULT_PAGE,
  size: PAGINATION.DEFAULT_SIZE,
});

export function getAllSatuan() {
  const list = asArray(getSatuan());
  const cloned = list.map(cloneRecord);
  return sortBy(cloned, "nama", "asc");
}

export function getSatuanById(id) {
  if (typeof id !== "string" || id === "") {
    return null;
  }

  const list = asArray(getSatuan());
  const found = findById(list, id);

  return found ? cloneRecord(found) : null;
}

export function getSatuanAktif() {
  return getAllSatuan().filter((item) => item.status === SATUAN_STATUS.AKTIF);
}

export function getSatuanBySimbol(simbol) {
  if (typeof simbol !== "string" || simbol.trim() === "") {
    return null;
  }

  const needle = simbol.trim().toLowerCase();
  const list = asArray(getSatuan());

  for (const item of list) {
    if (
      item &&
      typeof item.simbol === "string" &&
      item.simbol.trim().toLowerCase() === needle
    ) {
      return cloneRecord(item);
    }
  }

  return null;
}

export function searchSatuan(keyword) {
  if (typeof keyword !== "string" || keyword.trim() === "") {
    return getAllSatuan();
  }

  const needle = normalizeText(keyword);

  return getAllSatuan().filter(
    (item) =>
      normalizeText(item.nama).includes(needle) ||
      normalizeText(item.simbol).includes(needle),
  );
}

export function filterSatuan(filter = {}) {
  const safe = filter && typeof filter === "object" ? filter : {};
  let filtered = getAllSatuan();

  if (typeof safe.keyword === "string" && safe.keyword.trim() !== "") {
    const needle = normalizeText(safe.keyword);
    filtered = filtered.filter(
      (item) =>
        normalizeText(item.nama).includes(needle) ||
        normalizeText(item.simbol).includes(needle),
    );
  }

  if (typeof safe.status === "string" && safe.status.trim() !== "") {
    const target = safe.status.trim();
    filtered = filtered.filter((item) => item.status === target);
  }

  const sortValue =
    typeof safe.sort === "string" && safe.sort !== ""
      ? safe.sort
      : FALLBACK_SORT_VALUE;

  return sortSatuan(filtered, sortValue);
}

export function sortSatuan(list, sortValue) {
  if (!Array.isArray(list)) {
    return [];
  }

  const entry = resolveSortEntry(sortValue);

  return sortBy(list, entry.field, entry.direction);
}

export function paginateSatuan(list, page, size) {
  const safeList = Array.isArray(list) ? list : [];
  const safePage =
    Number.isInteger(page) && page >= 1 ? page : PAGINATION.DEFAULT_PAGE;
  const safeSize =
    Number.isInteger(size) && size >= 1 ? size : PAGINATION.DEFAULT_SIZE;

  return paginate(safeList, safePage, safeSize);
}

export function getStatistikSatuan() {
  const list = asArray(getSatuan());
  let aktif = 0;
  let nonaktif = 0;
  let digunakan = 0;
  let tidakDigunakan = 0;

  for (const item of list) {
    if (!item || typeof item.id !== "string") {
      continue;
    }

    if (item.status === SATUAN_STATUS.AKTIF) {
      aktif += 1;
    } else if (item.status === SATUAN_STATUS.NONAKTIF) {
      nonaktif += 1;
    }

    if (isSatuanUsed(item.id)) {
      digunakan += 1;
    } else {
      tidakDigunakan += 1;
    }
  }

  return {
    total: list.length,
    aktif,
    nonaktif,
    digunakan,
    tidakDigunakan,
  };
}

export function getSatuanOptions(filter = {}) {
  const safe = filter && typeof filter === "object" ? filter : {};
  const includeId =
    typeof safe.includeId === "string" && safe.includeId !== ""
      ? safe.includeId
      : null;

  const list = getAllSatuan().filter(
    (item) =>
      item.status === SATUAN_STATUS.AKTIF ||
      (includeId !== null && item.id === includeId),
  );

  return list.map((item) => ({
    value: item.id,
    label: item.nama,
    simbol: item.simbol,
  }));
}

export function resolveSatuanMeta(id) {
  const empty = { satuan: null, label: "" };

  if (typeof id !== "string" || id === "") {
    return empty;
  }

  const list = asArray(getSatuan());
  const found = findById(list, id);

  if (!found) {
    return empty;
  }

  const nama = typeof found.nama === "string" ? found.nama : "";
  const simbol = typeof found.simbol === "string" ? found.simbol : "";
  let label = "";

  if (nama !== "" && simbol !== "") {
    label = `${nama} (${simbol})`;
  } else if (nama !== "") {
    label = nama;
  } else if (simbol !== "") {
    label = simbol;
  }

  return {
    satuan: cloneRecord(found),
    label,
  };
}

export function createSatuan(input) {
  const list = asArray(getSatuan());
  const result = validateSatuan(input, { existing: list, currentId: null });

  if (!result.valid) {
    return {
      ok: false,
      error: MSG_VALIDATION_FAILED,
      errors: result.errors,
      data: null,
    };
  }

  const id = generateSatuanId(list);
  const now = new Date().toISOString();
  const record = {
    id,
    nama: result.value.nama,
    simbol: result.value.simbol,
    status: result.value.status,
    createdAt: now,
    updatedAt: now,
  };

  const writeResult = setSatuan(list.concat([record]));

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function updateSatuan(id, input) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MSG_NOT_FOUND);
  }

  const list = asArray(getSatuan());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MSG_NOT_FOUND);
  }

  const result = validateSatuan(input, { existing: list, currentId: id });

  if (!result.valid) {
    return {
      ok: false,
      error: MSG_VALIDATION_FAILED,
      errors: result.errors,
      data: null,
    };
  }

  const existing = list[index];
  const record = {
    id: existing.id,
    nama: result.value.nama,
    simbol: result.value.simbol,
    status: result.value.status,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  const nextList = list.slice();
  nextList[index] = record;

  const writeResult = setSatuan(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function deleteSatuan(id) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MSG_NOT_FOUND);
  }

  const list = asArray(getSatuan());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MSG_NOT_FOUND);
  }

  if (isSatuanUsed(id)) {
    return storageFailure(MSG_REFERENCED_SATUAN);
  }

  const nextList = list.filter((item) => item && item.id !== id);
  const writeResult = setSatuan(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: null };
}

export function toggleStatusSatuan(id) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MSG_NOT_FOUND);
  }

  const list = asArray(getSatuan());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MSG_NOT_FOUND);
  }

  const existing = list[index];
  const nextStatus =
    existing.status === SATUAN_STATUS.AKTIF
      ? SATUAN_STATUS.NONAKTIF
      : SATUAN_STATUS.AKTIF;

  const record = {
    ...existing,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };

  const nextList = list.slice();
  nextList[index] = record;

  const writeResult = setSatuan(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function isSatuanUsedByKomoditas(id) {
  return countKomoditasBySatuan(id) > 0;
}

export function isSatuanUsedByHarga(id) {
  return countHargaBySatuan(id) > 0;
}

export function isSatuanUsed(id) {
  return isSatuanUsedByKomoditas(id) || isSatuanUsedByHarga(id);
}

export function countKomoditasBySatuan(id) {
  if (typeof id !== "string" || id === "") {
    return 0;
  }

  const list = asArray(getKomoditas());
  let count = 0;

  for (const item of list) {
    if (item && item.satuanId === id) {
      count += 1;
    }
  }

  return count;
}

export function countHargaBySatuan(id) {
  if (typeof id !== "string" || id === "") {
    return 0;
  }

  const list = asArray(getHarga());
  let count = 0;

  for (const item of list) {
    if (item && item.satuanId === id) {
      count += 1;
    }
  }

  return count;
}

export function canDeleteSatuan(id) {
  if (typeof id !== "string" || id === "") {
    return false;
  }

  return !isSatuanUsed(id);
}