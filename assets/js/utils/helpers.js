function toISOFromAny(value) {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) {
      return "";
    }

    const isUtcMidnight =
      value.getUTCHours() === 0 &&
      value.getUTCMinutes() === 0 &&
      value.getUTCSeconds() === 0 &&
      value.getUTCMilliseconds() === 0;

    if (isUtcMidnight) {
      const uy = value.getUTCFullYear();
      const um = String(value.getUTCMonth() + 1).padStart(2, "0");
      const ud = String(value.getUTCDate()).padStart(2, "0");
      return `${uy}-${um}-${ud}`;
    }

    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function parseToUTC(value) {
  const iso = toISOFromAny(value);

  if (!iso) {
    return null;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function toISODateString(utcDate) {
  const year = utcDate.getUTCFullYear();
  const month = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utcDate.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toKeyFn(keyOrFn) {
  if (typeof keyOrFn === "function") {
    return keyOrFn;
  }

  return (item) => {
    if (item === null || item === undefined) {
      return undefined;
    }
    if (typeof item !== "object") {
      return undefined;
    }
    return item[keyOrFn];
  };
}

function hasDocument() {
  return typeof document !== "undefined" && document !== null;
}

export const ARRAY_DEFAULTS = Object.freeze({
  PAGE: 1,
  SIZE: 10,
  MAX_SIZE: 100,
});

export function isEmpty(value) {
  if (value === null || value === undefined) {
    return true;
  }

  if (typeof value === "string") {
    return value.trim() === "";
  }

  if (Array.isArray(value)) {
    return value.length === 0;
  }

  if (typeof value === "object") {
    return Object.keys(value).length === 0;
  }

  return false;
}

export function isPlainObject(value) {
  if (value === null || typeof value !== "object") {
    return false;
  }

  if (Array.isArray(value)) {
    return false;
  }

  const proto = Object.getPrototypeOf(value);

  return proto === Object.prototype || proto === null;
}

export function isNonEmptyArray(value) {
  return Array.isArray(value) && value.length > 0;
}

export function clone(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    return [...value];
  }

  if (value instanceof Date) {
    return new Date(value.getTime());
  }

  return { ...value };
}

export function deepFreeze(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }

  if (Object.isFrozen(value)) {
    return value;
  }

  Object.freeze(value);

  for (const key of Object.keys(value)) {
    deepFreeze(value[key]);
  }

  return value;
}

export function pick(source, keys) {
  if (!source || typeof source !== "object" || !Array.isArray(keys)) {
    return {};
  }

  const result = {};

  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      result[key] = source[key];
    }
  }

  return result;
}

export function omit(source, keys) {
  if (!source || typeof source !== "object") {
    return {};
  }

  const exclude = new Set(Array.isArray(keys) ? keys : []);
  const result = {};

  for (const key of Object.keys(source)) {
    if (!exclude.has(key)) {
      result[key] = source[key];
    }
  }

  return result;
}

export function assignDefined(target, source) {
  if (!target || typeof target !== "object") {
    return target;
  }

  if (!source || typeof source !== "object") {
    return target;
  }

  for (const key of Object.keys(source)) {
    if (source[key] !== undefined) {
      target[key] = source[key];
    }
  }

  return target;
}

export function getByPath(source, path, fallback) {
  if (!source || typeof source !== "object") {
    return fallback;
  }

  if (typeof path !== "string" || path === "") {
    return fallback;
  }

  const segments = path.split(".");
  let current = source;

  for (const segment of segments) {
    if (current === null || current === undefined || typeof current !== "object") {
      return fallback;
    }

    if (!Object.prototype.hasOwnProperty.call(current, segment)) {
      return fallback;
    }

    current = current[segment];
  }

  return current === undefined ? fallback : current;
}

export function setByPath(target, path, value) {
  if (!target || typeof target !== "object") {
    return target;
  }

  if (typeof path !== "string" || path === "") {
    return target;
  }

  const segments = path.split(".");
  let current = target;

  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index];

    if (
      current[segment] === null ||
      current[segment] === undefined ||
      typeof current[segment] !== "object"
    ) {
      current[segment] = {};
    }

    current = current[segment];
  }

  current[segments[segments.length - 1]] = value;

  return target;
}

export function groupBy(items, keyOrFn) {
  if (!Array.isArray(items)) {
    return {};
  }

  const getKey = toKeyFn(keyOrFn);
  const result = {};

  for (const item of items) {
    const key = getKey(item);

    if (key === null || key === undefined) {
      continue;
    }

    const keyStr = String(key);

    if (!result[keyStr]) {
      result[keyStr] = [];
    }

    result[keyStr].push(item);
  }

  return result;
}

export function keyBy(items, keyOrFn) {
  if (!Array.isArray(items)) {
    return {};
  }

  const getKey = toKeyFn(keyOrFn);
  const result = {};

  for (const item of items) {
    const key = getKey(item);

    if (key === null || key === undefined) {
      continue;
    }

    result[String(key)] = item;
  }

  return result;
}

export function uniqueBy(items, keyOrFn) {
  if (!Array.isArray(items)) {
    return [];
  }

  const getKey = toKeyFn(keyOrFn);
  const seen = new Set();
  const result = [];

  for (const item of items) {
    const key = getKey(item);

    if (key === null || key === undefined) {
      result.push(item);
      continue;
    }

    const keyStr = String(key);

    if (!seen.has(keyStr)) {
      seen.add(keyStr);
      result.push(item);
    }
  }

  return result;
}

export function sortBy(items, keyOrFn, direction = "asc") {
  if (!Array.isArray(items)) {
    return [];
  }

  const getKey = toKeyFn(keyOrFn);
  const dir = direction === "desc" ? -1 : 1;

  return items
    .map((item, index) => ({ item, index, key: getKey(item) }))
    .sort((a, b) => {
      const aNull = a.key === null || a.key === undefined;
      const bNull = b.key === null || b.key === undefined;

      if (aNull && bNull) {
        return a.index - b.index;
      }

      if (aNull) {
        return 1;
      }

      if (bNull) {
        return -1;
      }

      if (a.key < b.key) {
        return -1 * dir;
      }

      if (a.key > b.key) {
        return 1 * dir;
      }

      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

export function sortByMultiple(items, specs) {
  if (!Array.isArray(items)) {
    return [];
  }

  if (!Array.isArray(specs)) {
    return [...items];
  }

  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      for (const spec of specs) {
        if (!spec || typeof spec !== "object") {
          continue;
        }

        const getKey = toKeyFn(spec.key);
        const dir = spec.direction === "desc" ? -1 : 1;
        const av = getKey(a.item);
        const bv = getKey(b.item);
        const aNull = av === null || av === undefined;
        const bNull = bv === null || bv === undefined;

        if (aNull && bNull) {
          continue;
        }

        if (aNull) {
          return 1;
        }

        if (bNull) {
          return -1;
        }

        if (av < bv) {
          return -1 * dir;
        }

        if (av > bv) {
          return 1 * dir;
        }
      }

      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

export function filterBy(items, predicateOrMap) {
  if (!Array.isArray(items)) {
    return [];
  }

  if (typeof predicateOrMap === "function") {
    return items.filter(predicateOrMap);
  }

  if (predicateOrMap && typeof predicateOrMap === "object") {
    const entries = Object.entries(predicateOrMap);

    return items.filter((item) => {
      if (!item || typeof item !== "object") {
        return false;
      }

      return entries.every(([key, expected]) => {
        const actual = item[key];

        if (typeof actual === "string" && typeof expected === "string") {
          return actual.trim().toLowerCase() === expected.trim().toLowerCase();
        }

        return actual === expected;
      });
    });
  }

  return [...items];
}

export function findById(items, id) {
  if (!Array.isArray(items)) {
    return null;
  }

  for (const item of items) {
    if (item && item.id === id) {
      return item;
    }
  }

  return null;
}

export function findIndexById(items, id) {
  if (!Array.isArray(items)) {
    return -1;
  }

  for (let index = 0; index < items.length; index += 1) {
    if (items[index] && items[index].id === id) {
      return index;
    }
  }

  return -1;
}

export function pluck(items, key) {
  if (!Array.isArray(items)) {
    return [];
  }

  const result = [];

  for (const item of items) {
    if (
      item !== null &&
      item !== undefined &&
      typeof item === "object" &&
      Object.prototype.hasOwnProperty.call(item, key)
    ) {
      result.push(item[key]);
    }
  }

  return result;
}

export function sumBy(items, keyOrFn) {
  if (!Array.isArray(items)) {
    return 0;
  }

  const getKey = toKeyFn(keyOrFn);
  let total = 0;

  for (const item of items) {
    const value = getKey(item);

    if (typeof value === "number" && Number.isFinite(value)) {
      total += value;
    }
  }

  return total;
}

export function minBy(items, keyOrFn) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  const getKey = toKeyFn(keyOrFn);
  let best = items[0];
  let bestValue = getKey(best);

  for (let index = 1; index < items.length; index += 1) {
    const value = getKey(items[index]);

    if (value < bestValue) {
      bestValue = value;
      best = items[index];
    }
  }

  return best;
}

export function maxBy(items, keyOrFn) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  const getKey = toKeyFn(keyOrFn);
  let best = items[0];
  let bestValue = getKey(best);

  for (let index = 1; index < items.length; index += 1) {
    const value = getKey(items[index]);

    if (value > bestValue) {
      bestValue = value;
      best = items[index];
    }
  }

  return best;
}

export function chunk(items, size) {
  if (!Array.isArray(items) || !Number.isInteger(size) || size < 1) {
    return [];
  }

  const result = [];

  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }

  return result;
}

export function paginate(items, page, size) {
  if (!Array.isArray(items)) {
    return {
      data: [],
      page: ARRAY_DEFAULTS.PAGE,
      size: ARRAY_DEFAULTS.SIZE,
      total: 0,
      totalPages: 0,
    };
  }

  const safePage =
    Number.isInteger(page) && page >= 1 ? page : ARRAY_DEFAULTS.PAGE;
  const safeSize =
    Number.isInteger(size) && size >= 1 && size <= ARRAY_DEFAULTS.MAX_SIZE
      ? size
      : ARRAY_DEFAULTS.SIZE;

  const total = items.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / safeSize);
  const start = (safePage - 1) * safeSize;
  const data = items.slice(start, start + safeSize);

  return {
    data,
    page: safePage,
    size: safeSize,
    total,
    totalPages,
  };
}

export function countBy(items, keyOrFn) {
  if (!Array.isArray(items)) {
    return {};
  }

  const getKey = toKeyFn(keyOrFn);
  const result = {};

  for (const item of items) {
    const key = getKey(item);

    if (key === null || key === undefined) {
      continue;
    }

    const keyStr = String(key);
    result[keyStr] = (result[keyStr] || 0) + 1;
  }

  return result;
}

export function range(start, end, step = 1) {
  if (
    typeof start !== "number" ||
    typeof end !== "number" ||
    typeof step !== "number" ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(step) ||
    step === 0
  ) {
    return [];
  }

  const result = [];

  if (step > 0) {
    for (let value = start; value < end; value += step) {
      result.push(value);
    }
  } else {
    for (let value = start; value > end; value += step) {
      result.push(value);
    }
  }

  return result;
}

export function clamp(value, min, max) {
  let lo = min;
  let hi = max;

  if (lo > hi) {
    const temp = lo;
    lo = hi;
    hi = temp;
  }

  if (value < lo) {
    return lo;
  }

  if (value > hi) {
    return hi;
  }

  return value;
}

export function roundTo(value, digits = 2) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return 0;
  }

  const safeDigits = Number.isInteger(digits) ? digits : 2;
  const factor = Math.pow(10, safeDigits);

  return Math.round(value * factor) / factor;
}

export function normalizeText(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function slugify(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

export function capitalizeWords(value) {
  if (typeof value !== "string" || value.trim() === "") {
    return "";
  }

  return value
    .split(/\s+/)
    .map((word) => {
      if (word === "") {
        return word;
      }

      return `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`;
    })
    .join(" ");
}

export function todayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function toISODate(value) {
  const parsed = parseToUTC(value);
  return parsed ? toISODateString(parsed) : "";
}

export function addDays(value, days) {
  const parsed = parseToUTC(value);

  if (!parsed || typeof days !== "number" || !Number.isFinite(days)) {
    return "";
  }

  const next = new Date(parsed.getTime() + days * 86400000);
  return toISODateString(next);
}

export function diffInDays(startValue, endValue) {
  const start = parseToUTC(startValue);
  const end = parseToUTC(endValue);

  if (!start || !end) {
    return 0;
  }

  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

export function isSameDay(a, b) {
  const aISO = toISODate(a);
  const bISO = toISODate(b);

  if (!aISO || !bISO) {
    return false;
  }

  return aISO === bISO;
}

export function isBefore(a, b) {
  const aISO = toISODate(a);
  const bISO = toISODate(b);

  if (!aISO || !bISO) {
    return false;
  }

  return aISO < bISO;
}

export function isAfter(a, b) {
  const aISO = toISODate(a);
  const bISO = toISODate(b);

  if (!aISO || !bISO) {
    return false;
  }

  return aISO > bISO;
}

export function isWithinRange(value, startValue, endValue) {
  const valueISO = toISODate(value);

  if (!valueISO) {
    return false;
  }

  const start = startValue ? toISODate(startValue) : "";
  const end = endValue ? toISODate(endValue) : "";

  if (start && valueISO < start) {
    return false;
  }

  if (end && valueISO > end) {
    return false;
  }

  return true;
}

export function getStartOfMonth(value) {
  const parsed = parseToUTC(value);

  if (!parsed) {
    return "";
  }

  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth();
  const start = new Date(Date.UTC(year, month, 1));

  return toISODateString(start);
}

export function getEndOfMonth(value) {
  const parsed = parseToUTC(value);

  if (!parsed) {
    return "";
  }

  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth();
  const end = new Date(Date.UTC(year, month + 1, 0));

  return toISODateString(end);
}

export function getMonthRange(value) {
  return {
    start: getStartOfMonth(value),
    end: getEndOfMonth(value),
  };
}

export function sortDatesAsc(values) {
  if (!Array.isArray(values)) {
    return [];
  }

  return [...values].sort((a, b) => {
    if (a < b) {
      return -1;
    }

    if (a > b) {
      return 1;
    }

    return 0;
  });
}

export function sortDatesDesc(values) {
  if (!Array.isArray(values)) {
    return [];
  }

  return [...values].sort((a, b) => {
    if (a < b) {
      return 1;
    }

    if (a > b) {
      return -1;
    }

    return 0;
  });
}

export function safeParseJSON(text, fallback = null) {
  if (typeof text !== "string") {
    return fallback;
  }

  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function safeStringifyJSON(value, fallback = null) {
  try {
    const result = JSON.stringify(value);
    return result === undefined ? fallback : result;
  } catch {
    return fallback;
  }
}

export function safeCall(fn, fallback = null) {
  if (typeof fn !== "function") {
    return fallback;
  }

  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function debounce(fn, delay = 300) {
  let timer = null;

  function debounced(...args) {
    if (timer !== null) {
      clearTimeout(timer);
    }

    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, delay);
  }

  debounced.cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  return debounced;
}

export function throttle(fn, delay = 300) {
  let waiting = false;
  let pendingArgs = null;
  let timer = null;

  function throttled(...args) {
    if (!waiting) {
      waiting = true;
      fn(...args);
      timer = setTimeout(() => {
        waiting = false;
        timer = null;

        if (pendingArgs) {
          const nextArgs = pendingArgs;
          pendingArgs = null;
          throttled(...nextArgs);
        }
      }, delay);
    } else {
      pendingArgs = args;
    }
  }

  throttled.cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }

    waiting = false;
    pendingArgs = null;
  };

  return throttled;
}

export function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function nextFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 16);
    }
  });
}

export function qs(selector, root) {
  if (!hasDocument()) {
    return null;
  }

  const scope = root || document;

  if (!scope || typeof scope.querySelector !== "function") {
    return null;
  }

  return scope.querySelector(selector);
}

export function qsa(selector, root) {
  if (!hasDocument()) {
    return [];
  }

  const scope = root || document;

  if (!scope || typeof scope.querySelectorAll !== "function") {
    return [];
  }

  return Array.from(scope.querySelectorAll(selector));
}

export function createEl(tag, options = {}) {
  if (!hasDocument()) {
    return null;
  }

  const element = document.createElement(tag);

  if (options.className) {
    element.className = options.className;
  }

  if (options.id) {
    element.id = options.id;
  }

  if (options.text !== undefined && options.text !== null) {
    element.textContent = String(options.text);
  }

  if (options.attrs && typeof options.attrs === "object") {
    for (const [key, value] of Object.entries(options.attrs)) {
      if (value !== null && value !== undefined) {
        element.setAttribute(key, String(value));
      }
    }
  }

  if (options.dataset && typeof options.dataset === "object") {
    for (const [key, value] of Object.entries(options.dataset)) {
      if (value !== null && value !== undefined) {
        element.dataset[key] = String(value);
      }
    }
  }

  if (Array.isArray(options.children)) {
    for (const child of options.children) {
      if (child) {
        element.appendChild(child);
      }
    }
  }

  return element;
}

export function clearChildren(element) {
  if (!element) {
    return;
  }

  if (typeof element.textContent !== "undefined") {
    element.textContent = "";
    return;
  }

  if (typeof element.innerHTML !== "undefined") {
    element.innerHTML = "";
  }
}

export function setText(element, text) {
  if (!element || typeof element.textContent === "undefined") {
    return;
  }

  element.textContent = text === null || text === undefined ? "" : String(text);
}

export function setAttr(element, attrs) {
  if (!element || typeof element.setAttribute !== "function") {
    return;
  }

  if (!attrs || typeof attrs !== "object") {
    return;
  }

  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined) {
      continue;
    }

    element.setAttribute(key, String(value));
  }
}

export function toggleClass(element, className, force) {
  if (!element || !element.classList) {
    return;
  }

  if (typeof force === "boolean") {
    element.classList.toggle(className, force);
    return;
  }

  element.classList.toggle(className);
}

export function on(target, event, handler, options) {
  if (
    !target ||
    typeof target.addEventListener !== "function" ||
    typeof handler !== "function"
  ) {
    return () => {};
  }

  target.addEventListener(event, handler, options);

  return () => {
    target.removeEventListener(event, handler, options);
  };
}

export function off(target, event, handler, options) {
  if (!target || typeof target.removeEventListener !== "function") {
    return;
  }

  target.removeEventListener(event, handler, options);
}

export function delegate(root, event, selector, handler) {
  if (
    !root ||
    typeof root.addEventListener !== "function" ||
    typeof handler !== "function"
  ) {
    return () => {};
  }

  const listener = (eventObject) => {
    const target = eventObject.target;

    if (!target || typeof target.closest !== "function") {
      return;
    }

    const matched = target.closest(selector);

    if (matched && root.contains(matched)) {
      handler(eventObject, matched);
    }
  };

  root.addEventListener(event, listener);

  return () => {
    root.removeEventListener(event, listener);
  };
}