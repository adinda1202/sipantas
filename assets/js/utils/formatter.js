import { DATE_FORMAT, CURRENCY_FORMAT, CHANGE_STATUS } from "../data/constants.js";

const NUMBER_FORMATTER = new Intl.NumberFormat(CURRENCY_FORMAT.LOCALE, {
  minimumFractionDigits: CURRENCY_FORMAT.MIN_FRACTION_DIGITS,
  maximumFractionDigits: CURRENCY_FORMAT.MAX_FRACTION_DIGITS,
});

const CURRENCY_FORMATTER = new Intl.NumberFormat(CURRENCY_FORMAT.LOCALE, {
  style: "currency",
  currency: CURRENCY_FORMAT.CURRENCY,
  minimumFractionDigits: CURRENCY_FORMAT.MIN_FRACTION_DIGITS,
  maximumFractionDigits: CURRENCY_FORMAT.MAX_FRACTION_DIGITS,
});

const DATE_FORMATTER_SHORT = new Intl.DateTimeFormat(DATE_FORMAT.LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: DATE_FORMAT.TIMEZONE,
});

const DATE_FORMATTER_SHORT_MONTH = new Intl.DateTimeFormat(DATE_FORMAT.LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: DATE_FORMAT.TIMEZONE,
});

const DATE_FORMATTER_LONG = new Intl.DateTimeFormat(DATE_FORMAT.LOCALE, {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: DATE_FORMAT.TIMEZONE,
});

const DATE_FORMATTER_MONTH_YEAR = new Intl.DateTimeFormat(DATE_FORMAT.LOCALE, {
  month: "long",
  year: "numeric",
  timeZone: DATE_FORMAT.TIMEZONE,
});

const DATE_FORMATTER_TIME = new Intl.DateTimeFormat(DATE_FORMAT.LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: DATE_FORMAT.TIMEZONE,
});

const numberFormatterCache = new Map();

function getNumberFormatter(minimumFractionDigits, maximumFractionDigits) {
  const key = `${minimumFractionDigits}:${maximumFractionDigits}`;

  if (!numberFormatterCache.has(key)) {
    numberFormatterCache.set(
      key,
      new Intl.NumberFormat(CURRENCY_FORMAT.LOCALE, {
        minimumFractionDigits,
        maximumFractionDigits,
      }),
    );
  }

  return numberFormatterCache.get(key);
}

function toCalendarDate(value) {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) {
      return null;
    }

    return new Date(
      Date.UTC(
        value.getFullYear(),
        value.getMonth(),
        value.getDate(),
        12,
        0,
        0,
      ),
    );
  }

  const iso = parseDateInput(value);

  if (!iso) {
    return null;
  }

  const [year, month, day] = iso.split("-").map((part) => Number(part));

  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

function getDatePart(parts, type) {
  const part = parts.find((item) => item.type === type);
  return part ? part.value : "";
}

export const FORMAT_OPTIONS = Object.freeze({
  dateStyle: Object.freeze([
    "short",
    "long",
    "iso",
    "month-year",
    "short-month",
  ]),
  emptyFallback: "—",
  truncateEllipsis: "…",
  compactUnits: Object.freeze([
    Object.freeze({ value: 1, simbol: "" }),
    Object.freeze({ value: 1000, simbol: "rb" }),
    Object.freeze({ value: 1000000, simbol: "jt" }),
    Object.freeze({ value: 1000000000, simbol: "M" }),
    Object.freeze({ value: 1000000000000, simbol: "T" }),
  ]),
});

export function formatRupiah(value, options = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const withPrefix = options.withPrefix !== false;
  const sign = options.sign === true;

  if (withPrefix) {
    let formatted = CURRENCY_FORMATTER.format(value).replace(/\s/g, "");

    if (sign && value > 0) {
      formatted = `+${formatted}`;
    }

    return formatted;
  }

  const absolute = Math.abs(value);
  const formatted = NUMBER_FORMATTER.format(absolute);

  if (value < 0) {
    return `-${formatted}`;
  }

  if (sign && value > 0) {
    return `+${formatted}`;
  }

  return formatted;
}

export function formatRupiahCompact(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const absolute = Math.abs(value);
  let unit = FORMAT_OPTIONS.compactUnits[0];

  for (let index = FORMAT_OPTIONS.compactUnits.length - 1; index >= 0; index -= 1) {
    if (absolute >= FORMAT_OPTIONS.compactUnits[index].value) {
      unit = FORMAT_OPTIONS.compactUnits[index];
      break;
    }
  }

  const scaled = absolute / unit.value;
  const truncated = Math.trunc(scaled * 10) / 10;
  let numberText = String(truncated).replace(".", ",");

  if (numberText === "-0") {
    numberText = "0";
  }

  const sign = value < 0 ? "-" : "";

  return `${sign}${numberText}${unit.simbol}`;
}

export function formatNumber(value, options = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "0";
  }

  const minDigits = Math.max(0, Math.trunc(options.minDigits ?? 0));
  const maxDigits = Math.max(minDigits, Math.trunc(options.maxDigits ?? 0));
  const formatter = getNumberFormatter(minDigits, maxDigits);

  return formatter.format(value);
}

export function formatDecimal(value, digits = 2) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "0";
  }

  const safeDigits = Math.max(0, Math.trunc(digits));
  const formatter = getNumberFormatter(safeDigits, safeDigits);

  return formatter.format(value);
}

export function formatPercent(value, digits = 2) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const safeDigits = Math.max(0, Math.trunc(digits));
  const formatter = getNumberFormatter(safeDigits, safeDigits);

  return `${formatter.format(value * 100)}%`;
}

export function formatChange(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  return formatRupiah(value, { sign: true });
}

export function formatChangeLabel(status) {
  if (typeof status !== "string" || status.trim() === "") {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const entry = Object.values(CHANGE_STATUS).find(
    (item) => item.value === status,
  );

  if (entry) {
    return entry.label;
  }

  return formatTitleCase(status);
}

export function formatDate(value, style = FORMAT_OPTIONS.dateStyle[0]) {
  const safeStyle = FORMAT_OPTIONS.dateStyle.includes(style)
    ? style
    : FORMAT_OPTIONS.dateStyle[0];
  const iso = parseDateInput(value);

  if (!iso) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  if (safeStyle === "iso") {
    return iso;
  }

  const date = toCalendarDate(value);

  if (!date) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  if (safeStyle === "month-year") {
    const parts = DATE_FORMATTER_MONTH_YEAR.formatToParts(date);
    const month = getDatePart(parts, "month");
    const year = getDatePart(parts, "year");

    if (!month || !year) {
      return FORMAT_OPTIONS.emptyFallback;
    }

    return `${month} ${year}`;
  }

  if (safeStyle === "short") {
    const parts = DATE_FORMATTER_SHORT.formatToParts(date);
    const day = getDatePart(parts, "day");
    const month = getDatePart(parts, "month");
    const year = getDatePart(parts, "year");

    if (!day || !month || !year) {
      return FORMAT_OPTIONS.emptyFallback;
    }

    return `${day}-${month}-${year}`;
  }

  if (safeStyle === "short-month") {
    const parts = DATE_FORMATTER_SHORT_MONTH.formatToParts(date);
    const day = getDatePart(parts, "day");
    const month = getDatePart(parts, "month");
    const year = getDatePart(parts, "year");

    if (!day || !month || !year) {
      return FORMAT_OPTIONS.emptyFallback;
    }

    return `${day} ${month} ${year}`;
  }

  const parts = DATE_FORMATTER_LONG.formatToParts(date);
  const day = getDatePart(parts, "day");
  const month = getDatePart(parts, "month");
  const year = getDatePart(parts, "year");

  if (!day || !month || !year) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  return `${day} ${month} ${year}`;
}

export function formatTime(value) {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) {
      return FORMAT_OPTIONS.emptyFallback;
    }

    const parts = DATE_FORMATTER_TIME.formatToParts(value);
    const hour = getDatePart(parts, "hour");
    const minute = getDatePart(parts, "minute");

    if (!hour || !minute) {
      return FORMAT_OPTIONS.emptyFallback;
    }

    return `${hour}:${minute}`;
  }

  if (typeof value !== "string") {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(trimmed);

  if (!match) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  return `${match[4]}:${match[5]}`;
}

export function formatDateTime(value) {
  const date = formatDate(value, "short");
  const time = formatTime(value);

  if (date === FORMAT_OPTIONS.emptyFallback || time === FORMAT_OPTIONS.emptyFallback) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  return `${date} • ${time}`;
}

export function formatPeriod(startValue, endValue) {
  const start = parseDateInput(startValue);
  const end = parseDateInput(endValue);

  if (!start && !end) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  if (start && !end) {
    return `${formatDate(start, "short-month")} – sekarang`;
  }

  if (!start && end) {
    return formatDate(end, "short-month");
  }

  if (start === end) {
    return formatDate(start, "long");
  }

  if (end < start) {
    return `${formatDate(end, "short-month")} – ${formatDate(start, "short-month")}`;
  }

  return `${formatDate(start, "short-month")} – ${formatDate(end, "short-month")}`;
}

export function formatMonthYear(value) {
  if (typeof value !== "string") {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const trimmed = value.trim();
  let iso = "";

  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    iso = parseDateInput(`${trimmed}-01`);
  } else {
    iso = parseDateInput(trimmed);
  }

  if (!iso) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const date = toCalendarDate(iso);

  if (!date) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const parts = DATE_FORMATTER_MONTH_YEAR.formatToParts(date);
  const month = getDatePart(parts, "month");
  const year = getDatePart(parts, "year");

  if (!month || !year) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  return `${month} ${year}`;
}

export function formatSatuan(satuan) {
  if (typeof satuan === "string") {
    const trimmed = satuan.trim();
    return trimmed === "" ? FORMAT_OPTIONS.emptyFallback : trimmed;
  }

  if (satuan && typeof satuan === "object") {
    if (typeof satuan.simbol === "string" && satuan.simbol.trim() !== "") {
      return satuan.simbol.trim();
    }

    if (typeof satuan.nama === "string" && satuan.nama.trim() !== "") {
      return satuan.nama.trim();
    }
  }

  return FORMAT_OPTIONS.emptyFallback;
}

export function formatTitleCase(text) {
  if (typeof text !== "string" || text.trim() === "") {
    return FORMAT_OPTIONS.emptyFallback;
  }

  return text
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (word === "") {
        return word;
      }

      return `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`;
    })
    .join(" ");
}

export function formatTruncate(text, maxLength = 40) {
  if (text === null || text === undefined) {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const str = String(text);

  if (str.trim() === "") {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const safeMax = Math.trunc(maxLength);

  if (safeMax <= FORMAT_OPTIONS.truncateEllipsis.length) {
    return FORMAT_OPTIONS.truncateEllipsis;
  }

  if (str.length <= safeMax) {
    return str;
  }

  const cutLength = safeMax - FORMAT_OPTIONS.truncateEllipsis.length;
  let cut = str.slice(0, cutLength);
  const lastSpace = cut.lastIndexOf(" ");

  if (lastSpace > 0) {
    cut = cut.slice(0, lastSpace);
  }

  return `${cut.trimEnd()}${FORMAT_OPTIONS.truncateEllipsis}`;
}

export function formatInitials(text) {
  if (typeof text !== "string" || text.trim() === "") {
    return FORMAT_OPTIONS.emptyFallback;
  }

  const words = text.trim().split(/\s+/);

  if (words.length === 1) {
    return words[0].charAt(0).toUpperCase();
  }

  return `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}`.toUpperCase();
}

export function formatEmpty(value, fallback = FORMAT_OPTIONS.emptyFallback) {
  if (value === null || value === undefined) {
    return fallback;
  }

  if (typeof value === "string" && value.trim() === "") {
    return fallback;
  }

  return value;
}

export function parseNumberInput(input) {
  if (typeof input === "number") {
    return Number.isFinite(input) ? Math.trunc(input) : 0;
  }

  if (typeof input !== "string") {
    return 0;
  }

  let text = input.trim();

  if (text === "") {
    return 0;
  }

  text = text.replace(/rp/gi, "").replace(/\s/g, "");

  if (!/^[0-9.,]+$/.test(text) || !/\d/.test(text)) {
    return 0;
  }

  const hasDot = text.includes(".");
  const hasComma = text.includes(",");
  let normalized = text;

  if (hasDot && hasComma) {
    const lastDot = text.lastIndexOf(".");
    const lastComma = text.lastIndexOf(",");

    if (lastComma > lastDot) {
      normalized = text.replace(/\./g, "").replace(/,/g, ".");
    } else {
      normalized = text.replace(/,/g, "");
    }
  } else if (hasComma) {
    if (/^\d{1,3}(,\d{3})+$/.test(text)) {
      normalized = text.replace(/,/g, "");
    } else {
      normalized = text.replace(/,/g, ".");
    }
  } else if (hasDot) {
    if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
      normalized = text.replace(/\./g, "");
    } else {
      const parts = text.split(".");

      if (parts.length > 2) {
        normalized = `${parts.slice(0, -1).join("")}.${parts[parts.length - 1]}`;
      }
    }
  }

  const number = Number(normalized);

  if (!Number.isFinite(number)) {
    return 0;
  }

  return Math.trunc(number);
}

export function parseDateInput(input) {
  if (input instanceof Date) {
    if (!Number.isFinite(input.getTime())) {
      return "";
    }

    const year = input.getFullYear();
    const month = String(input.getMonth() + 1).padStart(2, "0");
    const day = String(input.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  if (typeof input !== "string") {
    return "";
  }

  const text = input.trim();

  if (text === "") {
    return "";
  }

  let year = 0;
  let month = 0;
  let day = 0;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    const localMatch = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(text);

    if (!localMatch) {
      return "";
    }

    day = Number(localMatch[1]);
    month = Number(localMatch[2]);
    year = Number(localMatch[3]);
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return "";
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "";
  }

  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}