import { APP_INFO, MESSAGES } from "../data/constants.js";
import {
  isPlainObject,
  clone,
  deepFreeze,
  safeCall,
} from "../utils/helpers.js";

const GENERAL_ERROR =
  MESSAGES && MESSAGES.GENERAL ? MESSAGES.GENERAL.ERROR : "Terjadi kesalahan";

const REFERENCE_KEYS = Object.freeze([
  "pasarList",
  "komoditasList",
  "satuanList",
]);

function makeDefaultState() {
  return {
    route: { current: "", params: {}, previous: null },
    session: { user: null, isLoggedIn: false, loginAt: null },
    ui: {
      sidebarOpen: false,
      sidebarCollapsed: false,
      modal: { open: false, name: null, payload: null },
      loading: {},
    },
    filters: {},
    references: {
      pasarList: [],
      komoditasList: [],
      satuanList: [],
    },
    cache: {},
    meta: {
      initialized: false,
      lastUpdated: null,
      appName: "",
      version: "",
    },
  };
}

const store = makeDefaultState();

const subscribers = new Set();

let subscriberCounter = 0;

export const STATE_SLICES = Object.freeze({
  ROUTE: "route",
  SESSION: "session",
  UI: "ui",
  FILTERS: "filters",
  REFERENCES: "references",
  CACHE: "cache",
  META: "meta",
});

export const STATE_DEFAULTS = deepFreeze(makeDefaultState());

export const STATE_EVENTS = Object.freeze({
  INIT: "init",
  SET: "set",
  PATCH: "patch",
  RESET: "reset",
  RESET_ALL: "reset_all",
});

function isValidSlice(name) {
  return Object.values(STATE_SLICES).includes(name);
}

function resultError() {
  return { ok: false, error: GENERAL_ERROR, data: null };
}

function resultOk(data) {
  return { ok: true, error: null, data };
}

export function getState() {
  return Object.freeze({
    route: clone(store.route),
    session: clone(store.session),
    ui: clone(store.ui),
    filters: clone(store.filters),
    references: clone(store.references),
    cache: clone(store.cache),
    meta: clone(store.meta),
  });
}

export function getSlice(sliceName) {
  if (!isValidSlice(sliceName)) {
    return null;
  }

  return clone(store[sliceName]);
}

export function setSlice(sliceName, value) {
  if (!isValidSlice(sliceName)) {
    return resultError();
  }

  if (!isPlainObject(value)) {
    return resultError();
  }

  const previous = store[sliceName];
  store[sliceName] = { ...value };

  notify(sliceName, {
    slice: sliceName,
    event: STATE_EVENTS.SET,
    previous,
    next: store[sliceName],
  });

  return resultOk(getSlice(sliceName));
}

export function patchSlice(sliceName, partial) {
  if (!isValidSlice(sliceName)) {
    return resultError();
  }

  if (!isPlainObject(partial)) {
    return resultError();
  }

  const previous = store[sliceName];
  store[sliceName] = { ...previous, ...partial };

  notify(sliceName, {
    slice: sliceName,
    event: STATE_EVENTS.PATCH,
    previous,
    next: store[sliceName],
  });

  return resultOk(getSlice(sliceName));
}

export function resetSlice(sliceName) {
  if (!isValidSlice(sliceName)) {
    return resultError();
  }

  const previous = store[sliceName];
  store[sliceName] = makeDefaultState()[sliceName];

  notify(sliceName, {
    slice: sliceName,
    event: STATE_EVENTS.RESET,
    previous,
    next: store[sliceName],
  });

  return resultOk(getSlice(sliceName));
}

export function resetAll() {
  const fresh = makeDefaultState();

  for (const key of Object.keys(fresh)) {
    store[key] = fresh[key];
  }

  notify(null, {
    slice: null,
    event: STATE_EVENTS.RESET_ALL,
    previous: null,
    next: null,
  });

  return resultOk(getState());
}

export function getPath(path, fallback = null) {
  if (typeof path !== "string" || path === "") {
    return fallback;
  }

  const segments = path.split(".");
  let current = store;

  for (const segment of segments) {
    if (
      current === null ||
      current === undefined ||
      typeof current !== "object"
    ) {
      return fallback;
    }

    if (!Object.prototype.hasOwnProperty.call(current, segment)) {
      return fallback;
    }

    current = current[segment];
  }

  if (current === undefined) {
    return fallback;
  }

  if (Array.isArray(current)) {
    return [...current];
  }

  if (current !== null && typeof current === "object") {
    return { ...current };
  }

  return current;
}

export function setPath(path, value) {
  if (typeof path !== "string" || path === "") {
    return resultError();
  }

  const segments = path.split(".");

  if (segments.length === 0) {
    return resultError();
  }

  const firstSlice = segments[0];

  if (!isValidSlice(firstSlice)) {
    return resultError();
  }

  let current = store;

  for (let i = 0; i < segments.length - 1; i += 1) {
    const segment = segments[i];

    if (
      current[segment] === null ||
      current[segment] === undefined ||
      typeof current[segment] !== "object"
    ) {
      current[segment] = {};
    }

    current = current[segment];
  }

  const lastSegment = segments[segments.length - 1];
  const previous = current[lastSegment];
  current[lastSegment] = value;

  notify(firstSlice, {
    slice: firstSlice,
    event: STATE_EVENTS.SET,
    previous,
    next: value,
  });

  return resultOk(value);
}

export function hasPath(path) {
  if (typeof path !== "string" || path === "") {
    return false;
  }

  const segments = path.split(".");
  let current = store;

  for (const segment of segments) {
    if (
      current === null ||
      current === undefined ||
      typeof current !== "object"
    ) {
      return false;
    }

    if (!Object.prototype.hasOwnProperty.call(current, segment)) {
      return false;
    }

    current = current[segment];
  }

  return current !== undefined;
}

export function subscribe(callback, options) {
  if (typeof callback !== "function") {
    return () => {};
  }

  subscriberCounter += 1;

  const sliceFilter =
    options &&
    typeof options === "object" &&
    typeof options.slice === "string" &&
    options.slice !== ""
      ? options.slice
      : null;

  const entry = {
    id: subscriberCounter,
    callback,
    slice: sliceFilter,
  };

  subscribers.add(entry);

  return function unsubscribeHandle() {
    return subscribers.delete(entry);
  };
}

export function unsubscribe(handle) {
  if (typeof handle !== "function") {
    return false;
  }

  try {
    const result = handle();
    return result === true;
  } catch {
    return false;
  }
}

export function getSubscriberCount() {
  return subscribers.size;
}

export function notify(sliceName, change) {
  const entries = Array.from(subscribers);
  const snapshotValue = getState();
  const isResetAll = change && change.event === STATE_EVENTS.RESET_ALL;
  let notified = 0;

  for (const entry of entries) {
    const matches =
      isResetAll || !entry.slice || entry.slice === sliceName;

    if (!matches) {
      continue;
    }

    notified += 1;
    safeCall(() => entry.callback(snapshotValue, change));
  }

  return resultOk({ notified });
}

export function setRoute(route) {
  if (
    !route ||
    typeof route !== "object" ||
    Array.isArray(route) ||
    typeof route.current !== "string"
  ) {
    return resultError();
  }

  const next = {
    current: route.current,
    params: isPlainObject(route.params) ? { ...route.params } : {},
    previous: store.route.current || null,
  };

  return setSlice(STATE_SLICES.ROUTE, next);
}

export function getRoute() {
  return clone(store.route);
}

export function getRouteId() {
  return typeof store.route.current === "string"
    ? store.route.current
    : "";
}

export function setSession(user) {
  if (user === null || user === undefined) {
    return setSlice(STATE_SLICES.SESSION, {
      user: null,
      isLoggedIn: false,
      loginAt: null,
    });
  }

  if (!isPlainObject(user) || typeof user.username !== "string") {
    return resultError();
  }

  const next = {
    user: {
      username: user.username,
      nama: typeof user.nama === "string" ? user.nama : "",
      role: typeof user.role === "string" ? user.role : "",
    },
    isLoggedIn: true,
    loginAt: new Date().toISOString(),
  };

  return setSlice(STATE_SLICES.SESSION, next);
}

export function getSession() {
  return clone(store.session);
}

export function isLoggedIn() {
  return (
    store.session.isLoggedIn === true && store.session.user !== null
  );
}

export function clearSession() {
  return setSession(null);
}

export function setFilter(moduleKey, filter) {
  if (typeof moduleKey !== "string" || moduleKey === "") {
    return resultError();
  }

  if (!isPlainObject(filter)) {
    return resultError();
  }

  const previous = store.filters[moduleKey] || null;
  store.filters[moduleKey] = { ...filter };

  notify(STATE_SLICES.FILTERS, {
    slice: STATE_SLICES.FILTERS,
    event: STATE_EVENTS.SET,
    previous,
    next: store.filters[moduleKey],
  });

  return resultOk({ ...filter });
}

export function getFilter(moduleKey) {
  if (typeof moduleKey !== "string" || moduleKey === "") {
    return null;
  }

  const filter = store.filters[moduleKey];

  if (!filter || typeof filter !== "object") {
    return null;
  }

  return { ...filter };
}

export function clearFilter(moduleKey) {
  if (typeof moduleKey !== "string" || moduleKey === "") {
    return resultError();
  }

  if (!Object.prototype.hasOwnProperty.call(store.filters, moduleKey)) {
    return resultOk(null);
  }

  const previous = store.filters[moduleKey];
  delete store.filters[moduleKey];

  notify(STATE_SLICES.FILTERS, {
    slice: STATE_SLICES.FILTERS,
    event: STATE_EVENTS.SET,
    previous,
    next: null,
  });

  return resultOk(null);
}

export function clearAllFilters() {
  store.filters = {};

  notify(STATE_SLICES.FILTERS, {
    slice: STATE_SLICES.FILTERS,
    event: STATE_EVENTS.RESET,
    previous: null,
    next: {},
  });

  return resultOk(null);
}

export function setReference(key, list) {
  if (!REFERENCE_KEYS.includes(key)) {
    return resultError();
  }

  if (!Array.isArray(list)) {
    return resultError();
  }

  const previous = store.references[key];
  store.references[key] = [...list];

  notify(STATE_SLICES.REFERENCES, {
    slice: STATE_SLICES.REFERENCES,
    event: STATE_EVENTS.SET,
    previous,
    next: store.references[key],
  });

  return resultOk([...list]);
}

export function getReference(key) {
  if (!REFERENCE_KEYS.includes(key)) {
    return [];
  }

  const list = store.references[key];

  if (!Array.isArray(list)) {
    return [];
  }

  return [...list];
}

export function clearReference(key) {
  if (!REFERENCE_KEYS.includes(key)) {
    return resultError();
  }

  const previous = store.references[key];
  store.references[key] = [];

  notify(STATE_SLICES.REFERENCES, {
    slice: STATE_SLICES.REFERENCES,
    event: STATE_EVENTS.SET,
    previous,
    next: [],
  });

  return resultOk([]);
}

export function clearAllReferences() {
  store.references = {
    pasarList: [],
    komoditasList: [],
    satuanList: [],
  };

  notify(STATE_SLICES.REFERENCES, {
    slice: STATE_SLICES.REFERENCES,
    event: STATE_EVENTS.RESET,
    previous: null,
    next: store.references,
  });

  return resultOk(null);
}

export function setUI(key, value) {
  if (typeof key !== "string" || key === "") {
    return resultError();
  }

  if (key === "modal") {
    if (!isPlainObject(value)) {
      return resultError();
    }

    if (
      typeof value.open !== "boolean" ||
      !Object.prototype.hasOwnProperty.call(value, "name") ||
      !Object.prototype.hasOwnProperty.call(value, "payload")
    ) {
      return resultError();
    }
  }

  const previous = store.ui[key];
  store.ui[key] = value;

  notify(STATE_SLICES.UI, {
    slice: STATE_SLICES.UI,
    event: STATE_EVENTS.SET,
    previous,
    next: value,
  });

  return resultOk(value);
}

export function getUI(key) {
  if (typeof key !== "string" || key === "") {
    return clone(store.ui);
  }

  const value = store.ui[key];

  if (Array.isArray(value)) {
    return [...value];
  }

  if (value !== null && typeof value === "object") {
    return { ...value };
  }

  return value;
}

export function setLoading(scope, flag) {
  if (typeof scope !== "string" || scope === "") {
    return resultError();
  }

  const previous = store.ui.loading[scope];
  store.ui.loading[scope] = flag === true;

  notify(STATE_SLICES.UI, {
    slice: STATE_SLICES.UI,
    event: STATE_EVENTS.SET,
    previous,
    next: { scope, value: flag === true },
  });

  return resultOk({ ...store.ui.loading });
}

export function isLoading(scope) {
  if (typeof scope !== "string" || scope === "") {
    return false;
  }

  return store.ui.loading[scope] === true;
}

export function markInitialized() {
  store.meta.initialized = true;
  store.meta.appName = APP_INFO.shortName;
  store.meta.version = APP_INFO.version;
  store.meta.lastUpdated = new Date().toISOString();

  notify(STATE_SLICES.META, {
    slice: STATE_SLICES.META,
    event: STATE_EVENTS.SET,
    previous: null,
    next: { ...store.meta },
  });

  return resultOk(getMeta());
}

export function isInitialized() {
  return store.meta.initialized === true;
}

export function touchLastUpdated(isoString) {
  const iso =
    typeof isoString === "string" && isoString !== ""
      ? isoString
      : new Date().toISOString();

  const previous = store.meta.lastUpdated;
  store.meta.lastUpdated = iso;

  notify(STATE_SLICES.META, {
    slice: STATE_SLICES.META,
    event: STATE_EVENTS.SET,
    previous,
    next: { lastUpdated: iso },
  });

  return resultOk({ lastUpdated: iso });
}

export function getMeta() {
  return clone(store.meta);
}

export function snapshot() {
  return getState();
}