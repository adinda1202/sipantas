import {
  STORAGE_KEYS,
  SESSION_KEYS,
  APP_INFO,
  MESSAGES,
} from "../data/constants.js";
import { seedData } from "../data/seedData.js";
import { safeParseJSON, safeStringifyJSON } from "../utils/helpers.js";

const PROBE_KEY = "__sipantas_probe__";
const STORAGE_PREFIX = "sipantas_";

const MSG_ERROR = MESSAGES.GENERAL.ERROR;
const MSG_STORAGE_UNAVAILABLE =
  MESSAGES.GENERAL.STORAGE_UNAVAILABLE || MESSAGES.GENERAL.ERROR;
const MSG_QUOTA_EXCEEDED =
  MESSAGES.GENERAL.QUOTA_EXCEEDED || MESSAGES.GENERAL.ERROR;

function getLocalStorage() {
  if (typeof window === "undefined" || !window || !window.localStorage) {
    return null;
  }

  return window.localStorage;
}

function isObject(value) {
  return (
    value !== null && typeof value === "object" && !Array.isArray(value)
  );
}

export const STORAGE_STATUS = Object.freeze({
  OK: "ok",
  UNAVAILABLE: "unavailable",
  QUOTA_EXCEEDED: "quota_exceeded",
  PARSE_ERROR: "parse_error",
  WRITE_ERROR: "write_error",
  NOT_INITIALIZED: "not_initialized",
});

export const STORAGE_ENTITIES = Object.freeze([
  "pasar",
  "komoditas",
  "satuan",
  "harga",
  "pengaturan",
]);

export function isStorageAvailable() {
  const storage = getLocalStorage();

  if (!storage) {
    return false;
  }

  try {
    storage.setItem(PROBE_KEY, "1");
    storage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function getStorageInfo() {
  const storage = getLocalStorage();

  if (!storage) {
    return {
      available: false,
      seedVersion: null,
      keyCount: 0,
      approximateBytes: 0,
      keys: [],
    };
  }

  try {
    const keys = [];
    let approximateBytes = 0;

    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);

      if (typeof key === "string" && key.startsWith(STORAGE_PREFIX)) {
        keys.push(key);
        const value = storage.getItem(key);
        approximateBytes += key.length + (typeof value === "string" ? value.length : 0);
      }
    }

    return {
      available: true,
      seedVersion: getSeedVersion(),
      keyCount: keys.length,
      approximateBytes,
      keys,
    };
  } catch {
    return {
      available: false,
      seedVersion: null,
      keyCount: 0,
      approximateBytes: 0,
      keys: [],
    };
  }
}

export function readRaw(key) {
  if (typeof key !== "string" || key === "") {
    return null;
  }

  const storage = getLocalStorage();

  if (!storage) {
    return null;
  }

  try {
    const value = storage.getItem(key);
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

export function writeRaw(key, value) {
  if (typeof key !== "string" || key === "" || typeof value !== "string") {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  const storage = getLocalStorage();

  if (!storage) {
    return { ok: false, error: MSG_STORAGE_UNAVAILABLE, data: null };
  }

  try {
    storage.setItem(key, value);
    return { ok: true, error: null, data: value };
  } catch (error) {
    const name = error && error.name ? error.name : "";

    if (name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED") {
      return { ok: false, error: MSG_QUOTA_EXCEEDED, data: null };
    }

    return { ok: false, error: MSG_ERROR, data: null };
  }
}

export function removeRaw(key) {
  if (typeof key !== "string" || key === "") {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  const storage = getLocalStorage();

  if (!storage) {
    return { ok: false, error: MSG_STORAGE_UNAVAILABLE, data: null };
  }

  try {
    storage.removeItem(key);
    return { ok: true, error: null, data: null };
  } catch {
    return { ok: false, error: MSG_ERROR, data: null };
  }
}

export function readJSON(key, fallback = null) {
  const raw = readRaw(key);

  if (raw === null || raw === "") {
    return fallback;
  }

  return safeParseJSON(raw, fallback);
}

export function writeJSON(key, value) {
  const serialized = safeStringifyJSON(value, null);

  if (serialized === null) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  const result = writeRaw(key, serialized);

  return { ok: result.ok, error: result.error, data: value };
}

export function getSeedVersion() {
  const value = readJSON(STORAGE_KEYS.seedVersion, null);
  return typeof value === "string" ? value : null;
}

export function setSeedVersion(version) {
  if (typeof version !== "string" || version === "") {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  return writeJSON(STORAGE_KEYS.seedVersion, version);
}

export function initStorage() {
  if (!isStorageAvailable()) {
    return {
      initialized: false,
      seeded: false,
      reset: false,
      migrated: false,
      available: false,
      error: MSG_STORAGE_UNAVAILABLE,
    };
  }

  const currentVersion = getSeedVersion();
  const targetVersion =
    seedData && seedData.meta && typeof seedData.meta.seedVersion === "string"
      ? seedData.meta.seedVersion
      : null;

  const freshInstall = currentVersion === null;
  const migrated =
    currentVersion !== null &&
    targetVersion !== null &&
    currentVersion !== targetVersion;

  let needsSeed = freshInstall || migrated;

  if (!needsSeed) {
    for (const entity of STORAGE_ENTITIES) {
      const key = STORAGE_KEYS[entity];

      if (!key) {
        continue;
      }

      const existing = readRaw(key);

      if (existing === null || existing === "") {
        needsSeed = true;
        break;
      }
    }
  }

  if (!needsSeed) {
    return {
      initialized: true,
      seeded: false,
      reset: false,
      migrated: false,
      available: true,
      error: null,
    };
  }

  let seeded = false;

  for (const entity of STORAGE_ENTITIES) {
    const key = STORAGE_KEYS[entity];

    if (!key) {
      continue;
    }

    const existing = readRaw(key);

    if (existing !== null && existing !== "") {
      continue;
    }

    const seedValue = seedData ? seedData[entity] : undefined;

    if (seedValue === undefined) {
      continue;
    }

    const write = writeJSON(key, seedValue);

    if (write.ok) {
      seeded = true;
    }
  }

  if (targetVersion) {
    setSeedVersion(targetVersion);
  }

  return {
    initialized: true,
    seeded,
    reset: false,
    migrated,
    available: true,
    error: null,
  };
}

export function resetToSeed() {
  if (!isStorageAvailable()) {
    return {
      ok: false,
      error: MSG_STORAGE_UNAVAILABLE,
      data: { seeded: false },
    };
  }

  for (const entity of STORAGE_ENTITIES) {
    const key = STORAGE_KEYS[entity];

    if (key) {
      removeRaw(key);
    }
  }

  removeRaw(STORAGE_KEYS.seedVersion);

  let seeded = false;

  for (const entity of STORAGE_ENTITIES) {
    const key = STORAGE_KEYS[entity];

    if (!key) {
      continue;
    }

    const seedValue = seedData ? seedData[entity] : undefined;

    if (seedValue === undefined) {
      continue;
    }

    const write = writeJSON(key, seedValue);

    if (write.ok) {
      seeded = true;
    }
  }

  const targetVersion =
    seedData && seedData.meta && typeof seedData.meta.seedVersion === "string"
      ? seedData.meta.seedVersion
      : null;

  if (targetVersion) {
    setSeedVersion(targetVersion);
  }

  return { ok: true, error: null, data: { seeded } };
}

export function clearAll() {
  const storage = getLocalStorage();

  if (!storage) {
    return {
      ok: false,
      error: MSG_STORAGE_UNAVAILABLE,
      data: { removed: 0 },
    };
  }

  try {
    const keys = [];

    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);

      if (typeof key === "string" && key.startsWith(STORAGE_PREFIX)) {
        keys.push(key);
      }
    }

    let removed = 0;

    for (const key of keys) {
      const result = removeRaw(key);

      if (result.ok) {
        removed += 1;
      }
    }

    return { ok: true, error: null, data: { removed } };
  } catch {
    return { ok: false, error: MSG_ERROR, data: { removed: 0 } };
  }
}

export function getPasar() {
  const data = readJSON(STORAGE_KEYS.pasar, []);
  return Array.isArray(data) ? data : [];
}

export function setPasar(list) {
  if (!Array.isArray(list)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  return writeJSON(STORAGE_KEYS.pasar, list);
}

export function getKomoditas() {
  const data = readJSON(STORAGE_KEYS.komoditas, []);
  return Array.isArray(data) ? data : [];
}

export function setKomoditas(list) {
  if (!Array.isArray(list)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  return writeJSON(STORAGE_KEYS.komoditas, list);
}

export function getSatuan() {
  const data = readJSON(STORAGE_KEYS.satuan, []);
  return Array.isArray(data) ? data : [];
}

export function setSatuan(list) {
  if (!Array.isArray(list)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  return writeJSON(STORAGE_KEYS.satuan, list);
}

export function getHarga() {
  const data = readJSON(STORAGE_KEYS.harga, []);
  return Array.isArray(data) ? data : [];
}

export function setHarga(list) {
  if (!Array.isArray(list)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  return writeJSON(STORAGE_KEYS.harga, list);
}

export function getPengaturan() {
  const data = readJSON(STORAGE_KEYS.pengaturan, {});
  return isObject(data) ? data : {};
}

export function setPengaturan(value) {
  if (!isObject(value)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  return writeJSON(STORAGE_KEYS.pengaturan, value);
}

export function getSession() {
  const isLoggedInRaw = readJSON(SESSION_KEYS.isLoggedIn, null);
  const usernameRaw = readJSON(SESSION_KEYS.username, null);
  const loginAtRaw = readJSON(SESSION_KEYS.loginAt, null);

  if (
    isLoggedInRaw === null &&
    usernameRaw === null &&
    loginAtRaw === null
  ) {
    return null;
  }

  return {
    isLoggedIn: isLoggedInRaw === true,
    username: typeof usernameRaw === "string" ? usernameRaw : "",
    loginAt: typeof loginAtRaw === "string" ? loginAtRaw : "",
  };
}

export function setSession(value) {
  if (!isObject(value)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  if (
    typeof value.isLoggedIn !== "boolean" ||
    typeof value.username !== "string" ||
    typeof value.loginAt !== "string"
  ) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  const writeLoggedIn = writeJSON(SESSION_KEYS.isLoggedIn, value.isLoggedIn);

  if (!writeLoggedIn.ok) {
    return { ok: false, error: writeLoggedIn.error, data: null };
  }

  const writeUsername = writeJSON(SESSION_KEYS.username, value.username);

  if (!writeUsername.ok) {
    return { ok: false, error: writeUsername.error, data: null };
  }

  const writeLoginAt = writeJSON(SESSION_KEYS.loginAt, value.loginAt);

  if (!writeLoginAt.ok) {
    return { ok: false, error: writeLoginAt.error, data: null };
  }

  return { ok: true, error: null, data: value };
}

export function clearSession() {
  removeRaw(SESSION_KEYS.isLoggedIn);
  removeRaw(SESSION_KEYS.username);
  removeRaw(SESSION_KEYS.loginAt);

  return { ok: true, error: null, data: null };
}

export function exportAll() {
  return {
    meta: {
      appName: APP_INFO.name,
      seedVersion:
        seedData && seedData.meta && typeof seedData.meta.seedVersion === "string"
          ? seedData.meta.seedVersion
          : null,
      exportedAt: new Date().toISOString(),
    },
    pasar: getPasar(),
    komoditas: getKomoditas(),
    satuan: getSatuan(),
    harga: getHarga(),
    pengaturan: getPengaturan(),
  };
}

export function importAll(payload) {
  if (!isObject(payload)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  if (
    !Array.isArray(payload.pasar) ||
    !Array.isArray(payload.komoditas) ||
    !Array.isArray(payload.satuan) ||
    !Array.isArray(payload.harga)
  ) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  if (!isObject(payload.pengaturan)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  const imported = [];

  const writePasar = setPasar(payload.pasar);

  if (!writePasar.ok) {
    return { ok: false, error: writePasar.error, data: null };
  }

  imported.push("pasar");

  const writeKomoditas = setKomoditas(payload.komoditas);

  if (!writeKomoditas.ok) {
    return { ok: false, error: writeKomoditas.error, data: null };
  }

  imported.push("komoditas");

  const writeSatuan = setSatuan(payload.satuan);

  if (!writeSatuan.ok) {
    return { ok: false, error: writeSatuan.error, data: null };
  }

  imported.push("satuan");

  const writeHarga = setHarga(payload.harga);

  if (!writeHarga.ok) {
    return { ok: false, error: writeHarga.error, data: null };
  }

  imported.push("harga");

  const writePengaturan = setPengaturan(payload.pengaturan);

  if (!writePengaturan.ok) {
    return { ok: false, error: writePengaturan.error, data: null };
  }

  imported.push("pengaturan");

  return { ok: true, error: null, data: { imported } };
}