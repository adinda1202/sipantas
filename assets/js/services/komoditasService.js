import {
  STATUS,
  MESSAGES,
  SORT_OPTIONS,
  PAGINATION,
  KATEGORI_KOMODITAS,
} from "../data/constants.js";
import {
  getKomoditas,
  setKomoditas,
  getHarga,
  getSatuan,
} from "./storageService.js";
import { generateKomoditasId } from "../utils/idGenerator.js";
import { validateKomoditas } from "../utils/validator.js";
import {
  normalizeText,
  sortBy,
  paginate,
  findById,
  findIndexById,
  groupBy,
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

function matchesKategori(value, target) {
  if (typeof value !== "string" || typeof target !== "string") {
    return false;
  }

  return value.trim().toLowerCase() === target.trim().toLowerCase();
}

export const KOMODITAS_STATUS = Object.freeze({
  AKTIF: STATUS.AKTIF.value,
  NONAKTIF: STATUS.NONAKTIF.value,
});

export const DEFAULT_KOMODITAS_FILTER = Object.freeze({
  keyword: "",
  kategori: "",
  satuanId: "",
  status: "",
  sort: SORT_OPTIONS.KOMODITAS_NAMA.value,
  page: PAGINATION.DEFAULT_PAGE,
  size: PAGINATION.DEFAULT_SIZE,
});

export function getAllKomoditas() {
  const list = asArray(getKomoditas());
  const cloned = list.map(cloneRecord);
  return sortBy(cloned, "nama", "asc");
}

export function getKomoditasById(id) {
  if (typeof id !== "string" || id === "") {
    return null;
  }

  const list = asArray(getKomoditas());
  const found = findById(list, id);

  return found ? cloneRecord(found) : null;
}

export function getKomoditasAktif() {
  return getAllKomoditas().filter(
    (item) => item.status === KOMODITAS_STATUS.AKTIF,
  );
}

export function searchKomoditas(keyword) {
  if (typeof keyword !== "string" || keyword.trim() === "") {
    return getAllKomoditas();
  }

  const needle = normalizeText(keyword);

  return getAllKomoditas().filter(
    (item) =>
      normalizeText(item.nama).includes(needle) ||
      normalizeText(item.kategori).includes(needle),
  );
}

export function filterKomoditas(filter = {}) {
  const safe = filter && typeof filter === "object" ? filter : {};
  let filtered = getAllKomoditas();

  if (typeof safe.keyword === "string" && safe.keyword.trim() !== "") {
    const needle = normalizeText(safe.keyword);
    filtered = filtered.filter(
      (item) =>
        normalizeText(item.nama).includes(needle) ||
        normalizeText(item.kategori).includes(needle),
    );
  }

  if (typeof safe.kategori === "string" && safe.kategori.trim() !== "") {
    filtered = filtered.filter((item) =>
      matchesKategori(item.kategori, safe.kategori),
    );
  }

  if (typeof safe.satuanId === "string" && safe.satuanId.trim() !== "") {
    const target = safe.satuanId.trim();
    filtered = filtered.filter((item) => item.satuanId === target);
  }

  if (typeof safe.status === "string" && safe.status.trim() !== "") {
    const target = safe.status.trim();
    filtered = filtered.filter((item) => item.status === target);
  }

  const sortValue =
    typeof safe.sort === "string" && safe.sort !== ""
      ? safe.sort
      : SORT_OPTIONS.KOMODITAS_NAMA.value;

  return sortKomoditas(filtered, sortValue);
}

export function sortKomoditas(list, sortValue) {
  if (!Array.isArray(list)) {
    return [];
  }

  const requested =
    typeof sortValue === "string" && sortValue !== ""
      ? sortValue
      : SORT_OPTIONS.KOMODITAS_NAMA.value;

  const entry =
    Object.values(SORT_OPTIONS).find((item) => item.value === requested) ||
    SORT_OPTIONS.KOMODITAS_NAMA;

  return sortBy(list, "nama", entry.direction);
}

export function paginateKomoditas(list, page, size) {
  const safeList = Array.isArray(list) ? list : [];
  const safePage =
    Number.isInteger(page) && page >= 1 ? page : PAGINATION.DEFAULT_PAGE;
  const safeSize =
    Number.isInteger(size) && size >= 1 ? size : PAGINATION.DEFAULT_SIZE;

  return paginate(safeList, safePage, safeSize);
}

export function getDaftarKategori(options = {}) {
  const includeEmpty = options && options.includeEmpty === true;
  const list = asArray(getKomoditas());
  const used = new Set();

  for (const item of list) {
    if (!item || typeof item.kategori !== "string") {
      continue;
    }

    const trimmed = item.kategori.trim();

    if (trimmed !== "") {
      used.add(trimmed.toLowerCase());
    }
  }

  if (includeEmpty) {
    return [...KATEGORI_KOMODITAS].sort((a, b) => {
      if (a < b) {
        return -1;
      }

      if (a > b) {
        return 1;
      }

      return 0;
    });
  }

  return KATEGORI_KOMODITAS.filter((kategori) =>
    used.has(kategori.toLowerCase()),
  ).sort((a, b) => {
    if (a < b) {
      return -1;
    }

    if (a > b) {
      return 1;
    }

    return 0;
  });
}

export function getStatistikKomoditas() {
  const list = asArray(getKomoditas());
  let aktif = 0;
  let nonaktif = 0;

  for (const item of list) {
    if (item && item.status === KOMODITAS_STATUS.AKTIF) {
      aktif += 1;
    } else if (item && item.status === KOMODITAS_STATUS.NONAKTIF) {
      nonaktif += 1;
    }
  }

  const grouped = groupBy(list, "kategori");
  const perKategori = {};

  for (const key of Object.keys(grouped)) {
    perKategori[key] = grouped[key].length;
  }

  return {
    total: list.length,
    aktif,
    nonaktif,
    kategori: getDaftarKategori().length,
    perKategori,
  };
}

export function getKomoditasByKategori(kategori) {
  if (typeof kategori !== "string" || kategori.trim() === "") {
    return [];
  }

  return getAllKomoditas().filter((item) =>
    matchesKategori(item.kategori, kategori),
  );
}

export function getKomoditasBySatuan(satuanId) {
  if (typeof satuanId !== "string" || satuanId === "") {
    return [];
  }

  return getAllKomoditas().filter((item) => item.satuanId === satuanId);
}

export function getKomoditasOptions(filter = {}) {
  const safe = filter && typeof filter === "object" ? filter : {};
  let list = getKomoditasAktif();

  if (typeof safe.kategori === "string" && safe.kategori.trim() !== "") {
    list = list.filter((item) => matchesKategori(item.kategori, safe.kategori));
  }

  return list.map((item) => ({
    value: item.id,
    label: item.nama,
    kategori: item.kategori,
    satuanId: item.satuanId,
  }));
}

export function resolveKomoditasMeta(id) {
  const empty = { komoditas: null, satuan: null, kategoriLabel: "" };

  if (typeof id !== "string" || id === "") {
    return empty;
  }

  const list = asArray(getKomoditas());
  const komoditas = findById(list, id);

  if (!komoditas) {
    return empty;
  }

  const satuanList = asArray(getSatuan());
  const satuan = satuanList.find(
    (item) => item && item.id === komoditas.satuanId,
  );

  return {
    komoditas: cloneRecord(komoditas),
    satuan: satuan ? cloneRecord(satuan) : null,
    kategoriLabel:
      typeof komoditas.kategori === "string" ? komoditas.kategori : "",
  };
}

export function createKomoditas(input) {
  const list = asArray(getKomoditas());
  const satuanList = asArray(getSatuan());
  const result = validateKomoditas(input, {
    existing: list,
    satuanList,
    currentId: null,
  });

  if (!result.valid) {
    return {
      ok: false,
      error: MESSAGES.CRUD.SAVE_FAILED,
      errors: result.errors,
      data: null,
    };
  }

  const id = generateKomoditasId(list);
  const now = new Date().toISOString();
  const record = {
    id,
    nama: result.value.nama,
    kategori: result.value.kategori,
    satuanId: result.value.satuanId,
    status: result.value.status,
    createdAt: now,
    updatedAt: now,
  };

  const writeResult = setKomoditas(list.concat([record]));

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function updateKomoditas(id, input) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const list = asArray(getKomoditas());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const satuanList = asArray(getSatuan());
  const result = validateKomoditas(input, {
    existing: list,
    satuanList,
    currentId: id,
  });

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
    kategori: result.value.kategori,
    satuanId: result.value.satuanId,
    status: result.value.status,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  const nextList = list.slice();
  nextList[index] = record;

  const writeResult = setKomoditas(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function deleteKomoditas(id) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const list = asArray(getKomoditas());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  if (isKomoditasUsedByHarga(id)) {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const nextList = list.filter((item) => item && item.id !== id);
  const writeResult = setKomoditas(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: null };
}

export function toggleStatusKomoditas(id) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const list = asArray(getKomoditas());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MESSAGES.GENERAL.ERROR);
  }

  const existing = list[index];
  const nextStatus =
    existing.status === KOMODITAS_STATUS.AKTIF
      ? KOMODITAS_STATUS.NONAKTIF
      : KOMODITAS_STATUS.AKTIF;

  const record = {
    ...existing,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };

  const nextList = list.slice();
  nextList[index] = record;

  const writeResult = setKomoditas(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function isKomoditasUsedByHarga(id) {
  return countHargaByKomoditas(id) > 0;
}

export function countHargaByKomoditas(id) {
  if (typeof id !== "string" || id === "") {
    return 0;
  }

  const list = asArray(getHarga());
  let count = 0;

  for (const item of list) {
    if (item && item.komoditasId === id) {
      count += 1;
    }
  }

  return count;
}

export function canDeleteKomoditas(id) {
  if (typeof id !== "string" || id === "") {
    return false;
  }

  return !isKomoditasUsedByHarga(id);
}