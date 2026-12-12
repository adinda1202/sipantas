import {
  MESSAGES,
  SORT_OPTIONS,
  PAGINATION,
  CHANGE_STATUS,
} from "../data/constants.js";
import {
  getHarga,
  setHarga,
  getPasar,
  getKomoditas,
  getSatuan,
} from "./storageService.js";
import { generateHargaId } from "../utils/idGenerator.js";
import {
  validateHarga,
  validateDateRange,
} from "../utils/validator.js";
import {
  normalizeText,
  sortBy,
  paginate,
  findById,
  findIndexById,
  groupBy,
  keyBy,
  uniqueBy,
  maxBy,
  minBy,
  isWithinRange,
  sortDatesAsc,
} from "../utils/helpers.js";

const MSG_ERROR = MESSAGES.GENERAL.ERROR;

const MSG_SAVE_FAILED =
  (MESSAGES.CRUD && MESSAGES.CRUD.SAVE_FAILED) || MSG_ERROR;

const MSG_VALIDATION_FAILED =
  (MESSAGES.CRUD && MESSAGES.CRUD.VALIDATION_FAILED) || MSG_ERROR;

const MSG_NOT_FOUND =
  (MESSAGES.CRUD && MESSAGES.CRUD.NOT_FOUND) || MSG_ERROR;

const MSG_DUPLICATE_HARGA =
  (MESSAGES.VALIDATION && MESSAGES.VALIDATION.DUPLICATE_HARGA) || MSG_ERROR;

const SORT_OPTIONS_LIST = Object.freeze(Object.values(SORT_OPTIONS));

const SORT_FIELD_MAP = Object.freeze({
  tanggal: "tanggal",
  harga: "harga",
  komoditas: "komoditasNama",
  pasar: "pasarNama",
  nama: "komoditasNama",
});

const PERSEN_FACTOR = 100;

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

function round2(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }

  return Math.round(value * PERSEN_FACTOR) / PERSEN_FACTOR;
}

function safeString(value) {
  return typeof value === "string" ? value : "";
}

function safeNumber(value, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readReferenceMaps() {
  const pasarList = asArray(getPasar());
  const komoditasList = asArray(getKomoditas());
  const satuanList = asArray(getSatuan());

  return {
    pasarById: keyBy(pasarList, "id"),
    komoditasById: keyBy(komoditasList, "id"),
    satuanById: keyBy(satuanList, "id"),
  };
}

function buildEnriched(record, pasar, komoditas, satuan) {
  return {
    id: safeString(record.id),
    tanggal: safeString(record.tanggal),
    harga: safeNumber(record.harga, 0),
    catatan: safeString(record.catatan),
    createdAt: safeString(record.createdAt),
    updatedAt: safeString(record.updatedAt),
    pasarId: safeString(record.pasarId),
    pasarNama: pasar && typeof pasar.nama === "string" ? pasar.nama : "",
    kecamatan:
      pasar && typeof pasar.kecamatan === "string" ? pasar.kecamatan : "",
    komoditasId: safeString(record.komoditasId),
    komoditasNama:
      komoditas && typeof komoditas.nama === "string" ? komoditas.nama : "",
    kategori:
      komoditas && typeof komoditas.kategori === "string"
        ? komoditas.kategori
        : "",
    satuanId: safeString(record.satuanId),
    satuanSimbol:
      satuan && typeof satuan.simbol === "string" ? satuan.simbol : "",
    satuanNama: satuan && typeof satuan.nama === "string" ? satuan.nama : "",
  };
}

function sortHargaDefault(list) {
  const cloned = list.map(cloneRecord);

  cloned.sort((a, b) => {
    if (a.tanggal !== b.tanggal) {
      return a.tanggal > b.tanggal ? -1 : 1;
    }

    if (a.id !== b.id) {
      return a.id > b.id ? -1 : 1;
    }

    return 0;
  });

  return cloned;
}

export const DEFAULT_HARGA_FILTER = Object.freeze({
  keyword: "",
  pasarId: "",
  komoditasId: "",
  kecamatan: "",
  kategori: "",
  tanggalStart: "",
  tanggalEnd: "",
  sort: SORT_OPTIONS.HARGA_TANGGAL.value,
  page: PAGINATION.DEFAULT_PAGE,
  size: PAGINATION.DEFAULT_SIZE,
});

export const CHANGE_DIRECTION = Object.freeze({
  UP: CHANGE_STATUS.NAIK.value,
  DOWN: CHANGE_STATUS.TURUN.value,
  FLAT: CHANGE_STATUS.TETAP.value,
});

export function getAllHarga() {
  const list = asArray(getHarga());
  return sortHargaDefault(list);
}

export function getHargaById(id) {
  if (typeof id !== "string" || id === "") {
    return null;
  }

  const list = asArray(getHarga());
  const found = findById(list, id);

  return found ? cloneRecord(found) : null;
}

export function getHargaByPasar(pasarId) {
  if (typeof pasarId !== "string" || pasarId === "") {
    return [];
  }

  const list = getAllHarga().filter((item) => item.pasarId === pasarId);
  return sortHargaDefault(list);
}

export function getHargaByKomoditas(komoditasId) {
  if (typeof komoditasId !== "string" || komoditasId === "") {
    return [];
  }

  const list = getAllHarga().filter(
    (item) => item.komoditasId === komoditasId,
  );
  return sortHargaDefault(list);
}

export function getHargaByPeriode(startDate, endDate) {
  const start = typeof startDate === "string" ? startDate.trim() : "";
  const end = typeof endDate === "string" ? endDate.trim() : "";

  if (start === "" && end === "") {
    return getAllHarga().slice().sort((a, b) => {
      if (a.tanggal < b.tanggal) {
        return -1;
      }

      if (a.tanggal > b.tanggal) {
        return 1;
      }

      return 0;
    });
  }

  const range = validateDateRange(start, end);
  const startBound = range.valid ? range.value.start : start;
  const endBound = range.valid ? range.value.end : end;

  let lower = startBound;
  let upper = endBound;

  if (lower && upper && lower > upper) {
    const temp = lower;
    lower = upper;
    upper = temp;
  }

  const list = getAllHarga().filter((item) =>
    isWithinRange(item.tanggal, lower, upper),
  );

  return list.sort((a, b) => {
    if (a.tanggal < b.tanggal) {
      return -1;
    }

    if (a.tanggal > b.tanggal) {
      return 1;
    }

    return 0;
  });
}

export function getHargaTerbaru(limit = 10) {
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 10;
  const list = getAllHarga();

  const sorted = list.slice().sort((a, b) => {
    if (a.createdAt !== b.createdAt) {
      return a.createdAt > b.createdAt ? -1 : 1;
    }

    if (a.tanggal !== b.tanggal) {
      return a.tanggal > b.tanggal ? -1 : 1;
    }

    return 0;
  });

  return enrichHargaList(sorted.slice(0, safeLimit));
}

export function searchHarga(keyword) {
  if (typeof keyword !== "string" || keyword.trim() === "") {
    return enrichHargaList(getAllHarga());
  }

  const needle = normalizeText(keyword);

  const matched = getAllHarga().filter((item) => {
    const pasar = findById(asArray(getPasar()), item.pasarId);
    const komoditas = findById(asArray(getKomoditas()), item.komoditasId);

    const haystack = [
      pasar && typeof pasar.nama === "string" ? pasar.nama : "",
      pasar && typeof pasar.kecamatan === "string" ? pasar.kecamatan : "",
      komoditas && typeof komoditas.nama === "string" ? komoditas.nama : "",
      komoditas && typeof komoditas.kategori === "string"
        ? komoditas.kategori
        : "",
      typeof item.catatan === "string" ? item.catatan : "",
    ];

    return haystack.some((text) => normalizeText(text).includes(needle));
  });

  return enrichHargaList(matched);
}

export function filterHarga(filter = {}) {
  const safe = filter && typeof filter === "object" ? filter : {};
  let list = enrichHargaList(getAllHarga());

  if (typeof safe.keyword === "string" && safe.keyword.trim() !== "") {
    const needle = normalizeText(safe.keyword);
    list = list.filter(
      (item) =>
        normalizeText(item.pasarNama).includes(needle) ||
        normalizeText(item.komoditasNama).includes(needle) ||
        normalizeText(item.kecamatan).includes(needle) ||
        normalizeText(item.kategori).includes(needle) ||
        normalizeText(item.catatan).includes(needle),
    );
  }

  if (typeof safe.pasarId === "string" && safe.pasarId.trim() !== "") {
    const target = safe.pasarId.trim();
    list = list.filter((item) => item.pasarId === target);
  }

  if (typeof safe.komoditasId === "string" && safe.komoditasId.trim() !== "") {
    const target = safe.komoditasId.trim();
    list = list.filter((item) => item.komoditasId === target);
  }

  if (typeof safe.kecamatan === "string" && safe.kecamatan.trim() !== "") {
    const target = normalizeText(safe.kecamatan);
    list = list.filter((item) => normalizeText(item.kecamatan) === target);
  }

  if (typeof safe.kategori === "string" && safe.kategori.trim() !== "") {
    const target = normalizeText(safe.kategori);
    list = list.filter((item) => normalizeText(item.kategori) === target);
  }

  const tanggalStart =
    typeof safe.tanggalStart === "string" ? safe.tanggalStart.trim() : "";
  const tanggalEnd =
    typeof safe.tanggalEnd === "string" ? safe.tanggalEnd.trim() : "";

  if (tanggalStart !== "" || tanggalEnd !== "") {
    const range = validateDateRange(tanggalStart, tanggalEnd);
    const start = range.valid ? range.value.start : tanggalStart;
    const end = range.valid ? range.value.end : tanggalEnd;

    list = list.filter((item) => isWithinRange(item.tanggal, start, end));
  }

  const sortValue =
    typeof safe.sort === "string" && safe.sort !== ""
      ? safe.sort
      : SORT_OPTIONS.HARGA_TANGGAL.value;

  return sortHarga(list, sortValue);
}

export function sortHarga(list, sortValue) {
  if (!Array.isArray(list)) {
    return [];
  }

  const requested =
    typeof sortValue === "string" && sortValue !== ""
      ? sortValue
      : SORT_OPTIONS.HARGA_TANGGAL.value;

  const entry =
    SORT_OPTIONS_LIST.find((item) => item.value === requested) ||
    SORT_OPTIONS.HARGA_TANGGAL;

  const field = SORT_FIELD_MAP[entry.field] || entry.field || "tanggal";

  return sortBy(list, field, entry.direction);
}

export function paginateHarga(list, page, size) {
  const safeList = Array.isArray(list) ? list : [];
  const safePage =
    Number.isInteger(page) && page >= 1 ? page : PAGINATION.DEFAULT_PAGE;
  const safeSize =
    Number.isInteger(size) && size >= 1 ? size : PAGINATION.DEFAULT_SIZE;

  return paginate(safeList, safePage, safeSize);
}

export function getStatistikHarga() {
  const list = getAllHarga();

  const pasarUnik = new Set(
    list.map((item) => item.pasarId).filter(Boolean),
  ).size;
  const komoditasUnik = new Set(
    list.map((item) => item.komoditasId).filter(Boolean),
  ).size;
  const tanggalUnik = new Set(
    list.map((item) => item.tanggal).filter(Boolean),
  ).size;

  const hargaTertinggi = list.length > 0 ? maxBy(list, "harga") : null;
  const hargaTerendah = list.length > 0 ? minBy(list, "harga") : null;

  let sum = 0;

  for (const item of list) {
    sum += safeNumber(item.harga, 0);
  }

  const rataRata = list.length > 0 ? Math.round(sum / list.length) : 0;

  return {
    total: list.length,
    pasarUnik,
    komoditasUnik,
    tanggalUnik,
    hargaTertinggi,
    hargaTerendah,
    rataRata,
  };
}

export function enrichHarga(record) {
  if (!record || typeof record !== "object") {
    return null;
  }

  const maps = readReferenceMaps();
  const pasar = maps.pasarById[record.pasarId];
  const komoditas = maps.komoditasById[record.komoditasId];
  const satuan = maps.satuanById[record.satuanId];

  return buildEnriched(record, pasar, komoditas, satuan);
}

export function enrichHargaList(list) {
  if (!Array.isArray(list)) {
    return [];
  }

  const maps = readReferenceMaps();
  const result = [];

  for (const item of list) {
    if (!item || typeof item !== "object") {
      continue;
    }

    const pasar = maps.pasarById[item.pasarId];
    const komoditas = maps.komoditasById[item.komoditasId];
    const satuan = maps.satuanById[item.satuanId];

    result.push(buildEnriched(item, pasar, komoditas, satuan));
  }

  return result;
}

export function findHarga(pasarId, komoditasId, tanggal) {
  if (
    typeof pasarId !== "string" ||
    pasarId === "" ||
    typeof komoditasId !== "string" ||
    komoditasId === "" ||
    typeof tanggal !== "string" ||
    tanggal.trim() === ""
  ) {
    return null;
  }

  const normalizedTanggal = tanggal.trim();
  const list = asArray(getHarga());

  for (const item of list) {
    if (!item) {
      continue;
    }

    if (item.pasarId !== pasarId) {
      continue;
    }

    if (item.komoditasId !== komoditasId) {
      continue;
    }

    if (item.tanggal !== normalizedTanggal) {
      continue;
    }

    return cloneRecord(item);
  }

  return null;
}

export function isDuplicateHarga(pasarId, komoditasId, tanggal, excludeId) {
  if (
    typeof pasarId !== "string" ||
    pasarId === "" ||
    typeof komoditasId !== "string" ||
    komoditasId === "" ||
    typeof tanggal !== "string" ||
    tanggal.trim() === ""
  ) {
    return false;
  }

  const normalizedTanggal = tanggal.trim();
  const exclusion = typeof excludeId === "string" ? excludeId : null;
  const list = asArray(getHarga());

  for (const item of list) {
    if (!item) {
      continue;
    }

    if (item.pasarId !== pasarId) {
      continue;
    }

    if (item.komoditasId !== komoditasId) {
      continue;
    }

    if (item.tanggal !== normalizedTanggal) {
      continue;
    }

    if (exclusion && item.id === exclusion) {
      continue;
    }

    return true;
  }

  return false;
}

export function createHarga(input) {
  const list = asArray(getHarga());
  const pasarList = asArray(getPasar());
  const komoditasList = asArray(getKomoditas());
  const satuanList = asArray(getSatuan());

  const result = validateHarga(input, {
    pasarList,
    komoditasList,
    satuanList,
    hargaList: list,
    currentId: null,
  });

  if (!result.valid) {
    return {
      ok: false,
      error: MSG_VALIDATION_FAILED,
      errors: result.errors,
      data: null,
    };
  }

  const duplicate = isDuplicateHarga(
    result.value.pasarId,
    result.value.komoditasId,
    result.value.tanggal,
  );

  if (duplicate) {
    return {
      ok: false,
      error: MSG_VALIDATION_FAILED,
      errors: { tanggal: MSG_DUPLICATE_HARGA },
      data: null,
    };
  }

  const id = generateHargaId(list);
  const now = new Date().toISOString();
  const record = {
    id,
    pasarId: result.value.pasarId,
    komoditasId: result.value.komoditasId,
    tanggal: result.value.tanggal,
    harga: result.value.harga,
    satuanId: result.value.satuanId,
    catatan: result.value.catatan,
    createdAt: now,
    updatedAt: now,
  };

  const writeResult = setHarga(list.concat([record]));

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function updateHarga(id, input) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MSG_NOT_FOUND);
  }

  const list = asArray(getHarga());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MSG_NOT_FOUND);
  }

  const pasarList = asArray(getPasar());
  const komoditasList = asArray(getKomoditas());
  const satuanList = asArray(getSatuan());

  const result = validateHarga(input, {
    pasarList,
    komoditasList,
    satuanList,
    hargaList: list,
    currentId: id,
  });

  if (!result.valid) {
    return {
      ok: false,
      error: MSG_VALIDATION_FAILED,
      errors: result.errors,
      data: null,
    };
  }

  const duplicate = isDuplicateHarga(
    result.value.pasarId,
    result.value.komoditasId,
    result.value.tanggal,
    id,
  );

  if (duplicate) {
    return {
      ok: false,
      error: MSG_VALIDATION_FAILED,
      errors: { tanggal: MSG_DUPLICATE_HARGA },
      data: null,
    };
  }

  const existing = list[index];
  const record = {
    id: existing.id,
    pasarId: result.value.pasarId,
    komoditasId: result.value.komoditasId,
    tanggal: result.value.tanggal,
    harga: result.value.harga,
    satuanId: result.value.satuanId,
    catatan: result.value.catatan,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  const nextList = list.slice();
  nextList[index] = record;

  const writeResult = setHarga(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: cloneRecord(record) };
}

export function deleteHarga(id) {
  if (typeof id !== "string" || id === "") {
    return storageFailure(MSG_NOT_FOUND);
  }

  const list = asArray(getHarga());
  const index = findIndexById(list, id);

  if (index === -1) {
    return storageFailure(MSG_NOT_FOUND);
  }

  const nextList = list.filter((item) => item && item.id !== id);
  const writeResult = setHarga(nextList);

  if (!writeResult.ok) {
    return storageFailure(writeResult.error);
  }

  return { ok: true, error: null, errors: {}, data: null };
}

export function upsertHarga(input) {
  const safe = input && typeof input === "object" ? input : {};
  const pasarId = typeof safe.pasarId === "string" ? safe.pasarId : "";
  const komoditasId =
    typeof safe.komoditasId === "string" ? safe.komoditasId : "";
  const tanggal = typeof safe.tanggal === "string" ? safe.tanggal.trim() : "";

  const existing = findHarga(pasarId, komoditasId, tanggal);

  if (existing) {
    const result = updateHarga(existing.id, input);

    if (!result.ok) {
      return result;
    }

    return {
      ok: true,
      error: null,
      errors: {},
      data: { ...cloneRecord(result.data), mode: "update", id: result.data.id },
    };
  }

  const result = createHarga(input);

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    error: null,
    errors: {},
    data: { ...cloneRecord(result.data), mode: "create", id: result.data.id },
  };
}

export function getRiwayatHarga(filters = {}) {
  const safe = filters && typeof filters === "object" ? filters : {};

  const pasarId = typeof safe.pasarId === "string" ? safe.pasarId.trim() : "";
  const komoditasId =
    typeof safe.komoditasId === "string" ? safe.komoditasId.trim() : "";
  const tanggalStart =
    typeof safe.tanggalStart === "string" ? safe.tanggalStart.trim() : "";
  const tanggalEnd =
    typeof safe.tanggalEnd === "string" ? safe.tanggalEnd.trim() : "";

  let list = getAllHarga();

  if (pasarId !== "") {
    list = list.filter((item) => item.pasarId === pasarId);
  }

  if (komoditasId !== "") {
    list = list.filter((item) => item.komoditasId === komoditasId);
  }

  if (tanggalStart !== "" || tanggalEnd !== "") {
    list = list.filter((item) =>
      isWithinRange(item.tanggal, tanggalStart, tanggalEnd),
    );
  }

  const enriched = enrichHargaList(list);

  enriched.sort((a, b) => {
    if (a.pasarId !== b.pasarId) {
      return a.pasarId < b.pasarId ? -1 : 1;
    }

    if (a.komoditasId !== b.komoditasId) {
      return a.komoditasId < b.komoditasId ? -1 : 1;
    }

    if (a.tanggal !== b.tanggal) {
      return a.tanggal < b.tanggal ? -1 : 1;
    }

    return 0;
  });

  return enriched;
}

export function getPerubahanHarga(filters = {}) {
  const safe = filters && typeof filters === "object" ? filters : {};
  const enriched = filterHarga(safe);

  const groups = {};

  for (const item of enriched) {
    const key = `${item.pasarId}|${item.komoditasId}|${item.satuanId}`;

    if (!groups[key]) {
      groups[key] = [];
    }

    groups[key].push(item);
  }

  const rows = [];

  for (const key of Object.keys(groups)) {
    const items = groups[key];

    if (items.length < 2) {
      continue;
    }

    const sorted = sortBy(items, "tanggal", "asc");
    const before = sorted[sorted.length - 2];
    const after = sorted[sorted.length - 1];

    const selisih = after.harga - before.harga;
    const persentase =
      before.harga > 0 ? round2((selisih / before.harga) * 100) : 0;

    let status = CHANGE_DIRECTION.FLAT;

    if (selisih > 0) {
      status = CHANGE_DIRECTION.UP;
    } else if (selisih < 0) {
      status = CHANGE_DIRECTION.DOWN;
    }

    rows.push({
      pasarId: before.pasarId,
      pasarNama: before.pasarNama,
      komoditasId: before.komoditasId,
      komoditasNama: before.komoditasNama,
      satuanId: before.satuanId,
      satuanSimbol: before.satuanSimbol,
      tanggalSebelum: before.tanggal,
      tanggalTerbaru: after.tanggal,
      hargaSebelum: before.harga,
      hargaTerbaru: after.harga,
      selisih,
      persentase,
      status,
    });
  }

  return sortBy(rows, "tanggalTerbaru", "desc");
}

export function getRingkasanPerubahan(filters = {}) {
  const rows = getPerubahanHarga(filters);

  const naik = rows
    .filter((item) => item.status === CHANGE_DIRECTION.UP)
    .sort((a, b) => b.persentase - a.persentase);

  const turun = rows
    .filter((item) => item.status === CHANGE_DIRECTION.DOWN)
    .sort((a, b) => a.persentase - b.persentase);

  const tetap = rows.filter((item) => item.status === CHANGE_DIRECTION.FLAT);

  return {
    naik,
    turun,
    tetap,
    total: rows.length,
  };
}

export function getPerbandinganHarga(filters = {}) {
  const safe = filters && typeof filters === "object" ? filters : {};
  const komoditasId =
    typeof safe.komoditasId === "string" ? safe.komoditasId.trim() : "";
  const pasarIds = Array.isArray(safe.pasarIds)
    ? safe.pasarIds.filter((id) => typeof id === "string" && id !== "")
    : [];

  if (komoditasId === "" || pasarIds.length < 2) {
    return { rows: [], excludedSatuan: [] };
  }

  let list = getAllHarga().filter(
    (item) =>
      item.komoditasId === komoditasId && pasarIds.includes(item.pasarId),
  );

  const tanggal = typeof safe.tanggal === "string" ? safe.tanggal.trim() : "";

  if (tanggal !== "") {
    list = list.filter((item) => item.tanggal === tanggal);
  } else {
    const start =
      typeof safe.tanggalStart === "string" ? safe.tanggalStart.trim() : "";
    const end =
      typeof safe.tanggalEnd === "string" ? safe.tanggalEnd.trim() : "";

    if (start !== "" || end !== "") {
      list = list.filter((item) => isWithinRange(item.tanggal, start, end));
    }
  }

  const byPasar = groupBy(list, "pasarId");
  const latestPerPasar = {};

  for (const pid of Object.keys(byPasar)) {
    const sorted = sortBy(byPasar[pid], "tanggal", "desc");
    latestPerPasar[pid] = sorted[0];
  }

  const latestList = Object.values(latestPerPasar);

  if (latestList.length === 0) {
    return { rows: [], excludedSatuan: [] };
  }

  const satuanCounts = {};

  for (const item of latestList) {
    satuanCounts[item.satuanId] = (satuanCounts[item.satuanId] || 0) + 1;
  }

  const satuanIds = Object.keys(satuanCounts);
  const excludedSatuan = [];

  if (satuanIds.length > 1) {
    let majority = null;
    let maxCount = 0;

    for (const sid of satuanIds) {
      if (satuanCounts[sid] > maxCount) {
        maxCount = satuanCounts[sid];
        majority = sid;
      }
    }

    for (const sid of satuanIds) {
      if (sid !== majority) {
        excludedSatuan.push(sid);
      }
    }
  }

  const acceptedSatuan = satuanIds.filter(
    (sid) => !excludedSatuan.includes(sid),
  );

  const filtered = latestList.filter((item) =>
    acceptedSatuan.includes(item.satuanId),
  );

  const enriched = enrichHargaList(filtered);

  const rows = enriched
    .map((item) => ({
      pasarId: item.pasarId,
      pasarNama: item.pasarNama,
      tanggal: item.tanggal,
      harga: item.harga,
      satuanSimbol: item.satuanSimbol,
    }))
    .sort((a, b) => {
      if (a.pasarNama < b.pasarNama) {
        return -1;
      }

      if (a.pasarNama > b.pasarNama) {
        return 1;
      }

      return 0;
    });

  return { rows, excludedSatuan };
}

export function getPerbandinganRingkasan(filters = {}) {
  const comparison = getPerbandinganHarga(filters);
  const rows = comparison.rows;

  if (rows.length < 2) {
    return {
      rows: [],
      hargaTertinggi: null,
      hargaTerendah: null,
      selisih: 0,
      persentase: 0,
    };
  }

  const tertinggi = maxBy(rows, "harga");
  const terendah = minBy(rows, "harga");

  const selisih = tertinggi.harga - terendah.harga;
  const persentase =
    terendah.harga > 0 ? round2((selisih / terendah.harga) * 100) : 0;

  return {
    rows,
    hargaTertinggi: {
      pasarNama: tertinggi.pasarNama,
      harga: tertinggi.harga,
      tanggal: tertinggi.tanggal,
    },
    hargaTerendah: {
      pasarNama: terendah.pasarNama,
      harga: terendah.harga,
      tanggal: terendah.tanggal,
    },
    selisih,
    persentase,
  };
}

export function getGrafikPerkembangan(filters = {}) {
  const safe = filters && typeof filters === "object" ? filters : {};
  const list = filterHarga(safe);

  if (list.length === 0) {
    return { labels: [], datasets: [] };
  }

  const dates = sortDatesAsc(uniqueBy(list.map((item) => item.tanggal), (t) => t));
  const byPasar = groupBy(list, "pasarId");
  const datasets = [];

  for (const pasarId of Object.keys(byPasar)) {
    const items = byPasar[pasarId];
    const firstItem = items[0];
    const byDate = {};

    for (const item of items) {
      byDate[item.tanggal] = item.harga;
    }

    datasets.push({
      label: firstItem.pasarNama || pasarId,
      data: dates.map((d) => (byDate[d] !== undefined ? byDate[d] : null)),
    });
  }

  return { labels: dates, datasets };
}

export function getGrafikPerbandingan(filters = {}) {
  const safe = filters && typeof filters === "object" ? filters : {};
  const komoditasId =
    typeof safe.komoditasId === "string" ? safe.komoditasId.trim() : "";
  const pasarIds = Array.isArray(safe.pasarIds)
    ? safe.pasarIds.filter((id) => typeof id === "string" && id !== "")
    : [];

  if (komoditasId === "" || pasarIds.length < 2) {
    return { labels: [], datasets: [] };
  }

  let list = getAllHarga().filter(
    (item) =>
      item.komoditasId === komoditasId && pasarIds.includes(item.pasarId),
  );

  const tanggal = typeof safe.tanggal === "string" ? safe.tanggal.trim() : "";

  if (tanggal !== "") {
    list = list.filter((item) => item.tanggal === tanggal);
  } else {
    const start =
      typeof safe.tanggalStart === "string" ? safe.tanggalStart.trim() : "";
    const end =
      typeof safe.tanggalEnd === "string" ? safe.tanggalEnd.trim() : "";

    if (start !== "" || end !== "") {
      list = list.filter((item) => isWithinRange(item.tanggal, start, end));
    }
  }

  const enriched = enrichHargaList(list);

  if (enriched.length === 0) {
    return { labels: [], datasets: [] };
  }

  const pasarNames = {};

  for (const item of enriched) {
    pasarNames[item.pasarId] = item.pasarNama;
  }

  const orderedPasarIds = pasarIds.filter((pid) => pasarNames[pid]);
  const labels = orderedPasarIds.map((pid) => pasarNames[pid]);
  const dates = sortDatesAsc(uniqueBy(enriched.map((item) => item.tanggal), (t) => t));

  const datasets = dates.map((date) => {
    const byPasar = {};

    for (const item of enriched) {
      if (item.tanggal === date) {
        byPasar[item.pasarId] = item.harga;
      }
    }

    return {
      label: date,
      data: orderedPasarIds.map((pid) =>
        byPasar[pid] !== undefined ? byPasar[pid] : null,
      ),
    };
  });

  return { labels, datasets };
}

export function getGrafikPerubahan(filters = {}) {
  const ringkasan = getRingkasanPerubahan(filters);

  return {
    labels: ["Naik", "Turun", "Tetap"],
    datasets: [
      {
        label: "Jumlah Komoditas",
        data: [ringkasan.naik.length, ringkasan.turun.length, ringkasan.tetap.length],
      },
    ],
  };
}

export function getHargaTerakhirPerPasar(komoditasId) {
  if (typeof komoditasId !== "string" || komoditasId === "") {
    return [];
  }

  const pasarList = asArray(getPasar());
  const satuanList = asArray(getSatuan());
  const satuanById = keyBy(satuanList, "id");
  const activePasar = pasarList.filter(
    (item) => item && item.status === "aktif",
  );

  const hargaList = getAllHarga();
  const byPasar = groupBy(
    hargaList.filter((item) => item.komoditasId === komoditasId),
    "pasarId",
  );

  const result = activePasar.map((pasar) => {
    const items = byPasar[pasar.id] || [];

    if (items.length === 0) {
      return {
        pasarId: pasar.id,
        pasarNama: typeof pasar.nama === "string" ? pasar.nama : "",
        tanggal: "",
        harga: null,
        satuanId: null,
        satuanSimbol: "",
      };
    }

    const sorted = sortBy(items, "tanggal", "desc");
    const latest = sorted[0];
    const satuan = satuanById[latest.satuanId];

    return {
      pasarId: pasar.id,
      pasarNama: typeof pasar.nama === "string" ? pasar.nama : "",
      tanggal: safeString(latest.tanggal),
      harga: safeNumber(latest.harga, 0),
      satuanId: safeString(latest.satuanId),
      satuanSimbol: satuan && typeof satuan.simbol === "string" ? satuan.simbol : "",
    };
  });

  result.sort((a, b) => {
    if (a.pasarNama < b.pasarNama) {
      return -1;
    }

    if (a.pasarNama > b.pasarNama) {
      return 1;
    }

    return 0;
  });

  return result;
}

export function getKomoditasDenganPerubahan(periode) {
  const safe = periode && typeof periode === "object" ? periode : {};
  const ringkasan = getRingkasanPerubahan(safe);

  const naik = uniqueBy(
    ringkasan.naik.map((item) => item.komoditasId),
    (id) => id,
  );
  const turun = uniqueBy(
    ringkasan.turun.map((item) => item.komoditasId),
    (id) => id,
  );
  const tetap = uniqueBy(
    ringkasan.tetap.map((item) => item.komoditasId),
    (id) => id,
  );

  return { naik, turun, tetap };
}

export function getWaktuPembaruanTerakhir() {
  const list = getAllHarga();

  if (list.length === 0) {
    return "";
  }

  let maxUpdated = "";
  let maxCreated = "";

  for (const item of list) {
    if (
      typeof item.updatedAt === "string" &&
      item.updatedAt !== "" &&
      item.updatedAt > maxUpdated
    ) {
      maxUpdated = item.updatedAt;
    }

    if (
      typeof item.createdAt === "string" &&
      item.createdAt !== "" &&
      item.createdAt > maxCreated
    ) {
      maxCreated = item.createdAt;
    }
  }

  return maxUpdated || maxCreated || "";
}