import {
  STATUS,
  MESSAGES,
  SORT_OPTIONS,
  PAGINATION,
} from "../data/constants.js";
import { getPasar, setPasar, getHarga } from "./storageService.js";
import { generatePasarId } from "../utils/idGenerator.js";
import { validatePasar } from "../utils/validator.js";
import {
  normalizeText,
  sortBy,
  paginate,
  findById,
  findIndexById,
} from "../utils/helpers.js";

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
    error: message || MESSAGES.GENERAL.ERROR,
    errors: {},
    data: null,
  };
}

export const PASAR_STATUS = Object.freeze({
  AKTIF: STATUS.AKTIF.value,
  NONAKTIF: STATUS.NONAKTIF.value,
});

export const DEFAULT_PASAR_FILTER = Object.freeze({
  keyword: "",
  kecamatan: "",
  status: "",
  sort: SORT_OPTIONS.PASAR_NAMA.value,
  page: PAGINATION.DEFAULT_PAGE,
  size: PAGINATION.DEFAULT_SIZE,
});

export function getAllPasar() {
  const list = asArray(getPasar());
  const cloned = list.map(cloneRecord);
  return sortBy(cloned, "nama", "asc");
}

export function getPasarById(id) {
  if (typeof id !== "string" || id === "") {
    return null;
  }

  const list = asArray(getPasar());
  const found = findById(list, id);

  return found ? cloneRecord(found) : null;
}

export function getPasarAktif() {
  return getAllPasar().filter((item) => item.status === PASAR_STATUS.AKTIF);
}

export function searchPasar(keyword) {
  if (typeof keyword !== "string" || keyword.trim() === "") {
    return getAllPasar();
  }

  const needle = normalizeText(keyword);

  return getAllPasar().filter(
    (item) =>
      normalizeText(item.nama).includes(needle) ||
      normalizeText(item.alamat).includes(needle) ||
      normalizeText(item.kecamatan).includes(needle),
  );
}

export function filterPasar(filter = {}) {
  const safe = filter && typeof filter === "object" ? filter : {};
  let filtered = getAllPasar();

  if (typeof safe.keyword === "string" && safe.keyword.trim() !== "") {
    const needle = normalizeText(safe.keyword);
    filtered = filtered.filter(
      (item) =>
        normalizeText(item.nama).includes(needle) ||
        normalizeText(item.alamat).includes(needle) ||
        normalizeText(item.kecamatan).includes(needle),
    );
  }

  if (typeof safe.kecamatan === "string" && safe.kecamatan.trim() !== "") {
    const target = normalizeText(safe.kecamatan);
    filtered = filtered.filter(
      (item) => normalizeText(item.kecamatan) === target,
    );
  }

  if (typeof safe.status === "string" && safe.status.trim() !== "") {
    const target = safe.status.trim();
    filtered = filtered.filter((item) => item.status === target);
  }

  const sortValue =
    typeof safe.sort === "string" && safe.sort !== ""
      ? safe.sort
      : SORT_OPTIONS.PASAR_NAMA.value;

  return sortPasar(filtered, sortValue);
}

export function sortPasar(list, sortValue) {
  if (!Array.isArray(list)) {
    return [];
  }

  const requested =
    typeof sortValue === "string" && sortValue !== ""
      ? sortValue
      : SORT_OPTIONS.PASAR_NAMA.value;

  const entry =
    Object.values(SORT_OPTIONS).find((item) => item.value === requested) ||
    SORT_OPTIONS.PASAR_NAMA;

  return sortBy(list, "nama", entry.direction);
}

export function paginatePasar(list, page, size) {
  const safeList = Array.isArray(list) ? list : [];
  const safePage =
    Number.isInteger(page) && page >= 1 ? page : PAGINATION.DEFAULT_PAGE;
  const safeSize =
    Number.isInteger(size) && size >= 1 ? size : PAGINATION.DEFAULT_SIZE;

  return paginate(safeList, safePage, safeSize);
}

export function getDaftarKecamatan() {
  const list = asArray(getPasar());
  const seen = new Map();

  for (const item of list) {
    if (!item || typeof item.kecamatan !== "string") {
      continue;
    }

    const trimmed = item.kecamatan.trim();

    if (trimmed === "") {
      continue;
    }

    const key = trimmed.toLowerCase();

    if (!seen.has(key)) {
      seen.set(key, trimmed);
    }
  }

  return Array.from(seen.values()).sort((a, b) => {
    if (a < b) {
      return -1;
    }

    if (a > b) {
      return 1;
    }

    return 0;
  });
}

export function getStatistikPasar() {
  const list = asArray(getPasar());
  let aktif = 0;
  let nonaktif = 0;

  for (const item of list) {
    if (item && item.status === PASAR_STATUS.AKTIF) {
      aktif += 1;
    } else if (item && item.status === PASAR_STATUS.NONAKTIF) {
      nonaktif += 1;
    }
  }

  return {
    total: list.length,
    aktif,
    nonaktif,
    kecamatan: getDaftarKecamatan().length,
  };
}

export function createPasar(input) {
  const list = asArray(getPasar());
  const result = validatePasar(input, { existing: list, currentId: null });

  if (!result.valid) {
    return {
      ok: false,
      error: MESSAGES.CRUD.SAVE_FAILED,
      errors: result.errors,
      data: null,
    };
  }

  const id = generatePasarId(list);
  const now = new Date().toISOString();
  const record = {
    id,
    nama: result.value.nama,
    alamat: result.value.alamat,
    kecamatan: result.value.kecamatan,
    status: result.value.status,
    createdAt: now,
    updatedAt: now,
  };

  const writeResult = setPasar(list.concat([record]));

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function updatePasar(id, input) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const list = asArray(getPasar());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const result = validatePasar(input, { existing: list, currentId: id });

  if (!result.valid) {
    return {
      ok: false,
      error: MESSAGES.CRUD.SAVE_FAILED,
      errors: result.errors,
      data: null,
    };
  }

  const existing = list[index];
  const record = {
    id: existing.id,
    nama: result.value.nama,
    alamat: result.value.alamat,
    kecamatan: result.value.kecamatan,
    status: result.value.status,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  const nextList = list.slice();
  nextList[index] = record;

  const writeResult = setPasar(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function deletePasar(id) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const list = asArray(getPasar());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  if (isPasarUsedByHarga(id)) {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const nextList = list.filter((item) => item && item.id !== id);
  const writeResult = setPasar(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: null };
}

export function toggleStatusPasar(id) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const list = asArray(getPasar());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const existing = list[index];
  const nextStatus =
    existing.status === PASAR_STATUS.AKTIF
      ? PASAR_STATUS.NONAKTIF
      : PASAR_STATUS.AKTIF;

  const record = {
    ...existing,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };

  const nextList = list.slice();
  nextList[index] = record;

  const writeResult = setPasar(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function isPasarUsedByHarga(id) {
  return countHargaByPasar(id) > 0;
}

export function countHargaByPasar(id) {
  if (typeof id !== "string" || id === "") {
    return 0;
  }

  const list = asArray(getHarga());
  let count = 0;

  for (const item of list) {
    if (item && item.pasarId === id) {
      count += 1;
    }
  }

  return count;
}

export function canDeletePasar(id) {
  if (typeof id !== "string" || id === "") {
    return false;
  }

  return !isPasarUsedByHarga(id);
}

export function getPasarOptions() {
  return getPasarAktif().map((item) => ({
    value: item.id,
    label: item.nama,
  }));
}