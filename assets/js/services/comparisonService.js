import { MESSAGES } from "../data/constants.js";
import {
  getPerbandinganHarga,
  getPerbandinganRingkasan,
  getGrafikPerbandingan,
  findHarga,
} from "./hargaService.js";
import { getAllPasar, getPasarOptions } from "./pasarService.js";
import {
  getKomoditasOptions,
  resolveKomoditasMeta,
} from "./komoditasService.js";
import { validateDateRange } from "../utils/validator.js";
import { sortBy } from "../utils/helpers.js";

const MSG_ERROR = MESSAGES.GENERAL.ERROR;

const MSG_INVALID_DATE =
  (MESSAGES.VALIDATION && MESSAGES.VALIDATION.INVALID_DATE) || MSG_ERROR;

const MSG_REQUIRED =
  (MESSAGES.VALIDATION && MESSAGES.VALIDATION.REQUIRED) || MSG_ERROR;

const MSG_INVALID_RANGE =
  (MESSAGES.VALIDATION && MESSAGES.VALIDATION.INVALID_RANGE) || MSG_ERROR;

const MS_PER_DAY = 86400000;

const MODE_VALUES = Object.freeze(["single_date", "range"]);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function daysBetween(startIso, endIso) {
  const start = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);
  const startTime = start.getTime();
  const endTime = end.getTime();

  if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) {
    return 0;
  }

  return Math.abs(Math.round((endTime - startTime) / MS_PER_DAY));
}

function buildTableRows(rows, ringkasan) {
  if (!Array.isArray(rows)) {
    return [];
  }

  const maxHarga =
    ringkasan && ringkasan.hargaTertinggi
      ? ringkasan.hargaTertinggi.harga
      : null;
  const minHarga =
    ringkasan && ringkasan.hargaTerendah
      ? ringkasan.hargaTerendah.harga
      : null;

  return rows.map((row) => ({
    pasarId: typeof row.pasarId === "string" ? row.pasarId : "",
    pasarNama: typeof row.pasarNama === "string" ? row.pasarNama : "",
    tanggal: typeof row.tanggal === "string" ? row.tanggal : "",
    harga: typeof row.harga === "number" ? row.harga : 0,
    satuanSimbol:
      typeof row.satuanSimbol === "string" ? row.satuanSimbol : "",
    isTertinggi: maxHarga !== null && row.harga === maxHarga,
    isTerendah: minHarga !== null && row.harga === minHarga,
  }));
}

function formatAngkaPlain(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) {
    return "0";
  }

  return String(n);
}

export const COMPARISON_LIMITS = Object.freeze({
  MIN_PASAR: 2,
  MAX_PASAR: 5,
  MAX_RANGE_DAYS: 90,
});

export const COMPARISON_MODE = Object.freeze({
  TANGGAL_TUNGGAL: "single_date",
  RENTANG: "range",
});

export const DEFAULT_COMPARISON_FILTER = Object.freeze({
  mode: COMPARISON_MODE.TANGGAL_TUNGGAL,
  komoditasId: "",
  pasarIds: [],
  tanggal: "",
  tanggalStart: "",
  tanggalEnd: "",
});

export function getComparisonDefaults() {
  return {
    ...DEFAULT_COMPARISON_FILTER,
    pasarIds: [],
  };
}

export function normalizeComparisonFilter(filter) {
  const safe = filter && typeof filter === "object" ? filter : {};

  const mode =
    typeof safe.mode === "string" && MODE_VALUES.includes(safe.mode)
      ? safe.mode
      : DEFAULT_COMPARISON_FILTER.mode;

  const komoditasId =
    typeof safe.komoditasId === "string" ? safe.komoditasId.trim() : "";
  const tanggal = typeof safe.tanggal === "string" ? safe.tanggal.trim() : "";
  const tanggalStart =
    typeof safe.tanggalStart === "string" ? safe.tanggalStart.trim() : "";
  const tanggalEnd =
    typeof safe.tanggalEnd === "string" ? safe.tanggalEnd.trim() : "";

  const rawIds = Array.isArray(safe.pasarIds) ? safe.pasarIds : [];
  const seen = new Set();
  const unique = [];

  for (const id of rawIds) {
    if (typeof id !== "string") {
      continue;
    }

    const trimmed = id.trim();

    if (trimmed === "" || seen.has(trimmed)) {
      continue;
    }

    seen.add(trimmed);
    unique.push(trimmed);
  }

  const normalized = {
    mode,
    komoditasId,
    pasarIds: unique,
    tanggal: "",
    tanggalStart: "",
    tanggalEnd: "",
  };

  if (mode === COMPARISON_MODE.TANGGAL_TUNGGAL) {
    normalized.tanggal = tanggal;
  } else {
    normalized.tanggalStart = tanggalStart;
    normalized.tanggalEnd = tanggalEnd;
  }

  return normalized;
}

export function validateComparisonFilter(filter) {
  const normalized = normalizeComparisonFilter(filter);
  const errors = {};

  if (normalized.komoditasId === "") {
    errors.komoditasId = MSG_REQUIRED;
  } else {
    const komoditasList = asArray(getKomoditasOptions());
    const found = komoditasList.some(
      (item) => item && item.value === normalized.komoditasId,
    );

    if (!found) {
      errors.komoditasId = MSG_REQUIRED;
    }
  }

  const allPasar = asArray(getAllPasar());
  const knownIds = normalized.pasarIds.filter((id) =>
    allPasar.some((pasar) => pasar && pasar.id === id),
  );

  if (knownIds.length < COMPARISON_LIMITS.MIN_PASAR) {
    errors.pasarIds = MSG_INVALID_RANGE;
  } else if (knownIds.length > COMPARISON_LIMITS.MAX_PASAR) {
    errors.pasarIds = MSG_INVALID_RANGE;
  }

  if (normalized.mode === COMPARISON_MODE.TANGGAL_TUNGGAL) {
    if (normalized.tanggal === "") {
      errors.tanggal = MSG_REQUIRED;
    } else {
      const dateCheck = validateDateRange(
        normalized.tanggal,
        normalized.tanggal,
      );

      if (!dateCheck.valid) {
        errors.tanggal = MSG_INVALID_DATE;
      }
    }
  } else {
    if (normalized.tanggalStart === "") {
      errors.tanggalStart = MSG_REQUIRED;
    }

    if (normalized.tanggalEnd === "") {
      errors.tanggalEnd = MSG_REQUIRED;
    }

    if (normalized.tanggalStart !== "" && normalized.tanggalEnd !== "") {
      const dateCheck = validateDateRange(
        normalized.tanggalStart,
        normalized.tanggalEnd,
      );

      if (!dateCheck.valid) {
        errors.tanggalStart = MSG_INVALID_DATE;
        errors.tanggalEnd = MSG_INVALID_DATE;
      } else {
        const diff = daysBetween(
          normalized.tanggalStart,
          normalized.tanggalEnd,
        );

        if (diff > COMPARISON_LIMITS.MAX_RANGE_DAYS) {
          errors.tanggalEnd = MSG_INVALID_RANGE;
        }
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    value: { ...normalized, pasarIds: knownIds },
  };
}

export function getKomoditasOptionsForComparison() {
  const options = asArray(getKomoditasOptions());

  const normalized = options.map((item) => ({
    value: typeof item.value === "string" ? item.value : "",
    label: typeof item.label === "string" ? item.label : "",
    satuanId: typeof item.satuanId === "string" ? item.satuanId : "",
    kategori: typeof item.kategori === "string" ? item.kategori : "",
  }));

  return sortBy(normalized, "label", "asc");
}

export function getPasarOptionsForComparison(excludeIds) {
  const excluded = new Set(
    Array.isArray(excludeIds)
      ? excludeIds.filter((id) => typeof id === "string" && id !== "")
      : [],
  );

  const options = asArray(getPasarOptions());

  const filtered = options
    .filter((item) => item && !excluded.has(item.value))
    .map((item) => ({
      value: typeof item.value === "string" ? item.value : "",
      label: typeof item.label === "string" ? item.label : "",
    }));

  return sortBy(filtered, "label", "asc");
}

export function getComparablePasarIds(komoditasId, filter) {
  if (typeof komoditasId !== "string" || komoditasId === "") {
    return [];
  }

  const meta = resolveKomoditasMeta(komoditasId);

  if (!meta.komoditas || typeof meta.komoditas.satuanId !== "string") {
    return [];
  }

  const komoditasSatuanId = meta.komoditas.satuanId;
  const safe = filter && typeof filter === "object" ? filter : {};
  const pasarIds = Array.isArray(safe.pasarIds) ? safe.pasarIds : [];

  if (pasarIds.length === 0) {
    return [];
  }

  const mode =
    typeof safe.mode === "string" && MODE_VALUES.includes(safe.mode)
      ? safe.mode
      : COMPARISON_MODE.TANGGAL_TUNGGAL;

  const comparisonFilter =
    mode === COMPARISON_MODE.RENTANG
      ? {
          komoditasId,
          pasarIds,
          tanggalStart:
            typeof safe.tanggalStart === "string" ? safe.tanggalStart : "",
          tanggalEnd:
            typeof safe.tanggalEnd === "string" ? safe.tanggalEnd : "",
        }
      : {
          komoditasId,
          pasarIds,
          tanggal: typeof safe.tanggal === "string" ? safe.tanggal : "",
        };

  const comparison = getPerbandinganHarga(comparisonFilter);
  const rows = asArray(comparison.rows);
  const comparable = [];

  for (const row of rows) {
    if (!row || typeof row.pasarId !== "string") {
      continue;
    }

    const entry = findHarga(row.pasarId, komoditasId, row.tanggal);

    if (entry && entry.satuanId === komoditasSatuanId) {
      comparable.push(row.pasarId);
    }
  }

  return comparable;
}

export function getUncomparablePasarIds(filter) {
  const safe = filter && typeof filter === "object" ? filter : {};
  const komoditasId =
    typeof safe.komoditasId === "string" ? safe.komoditasId.trim() : "";
  const pasarIds = Array.isArray(safe.pasarIds)
    ? safe.pasarIds.filter((id) => typeof id === "string" && id !== "")
    : [];

  if (komoditasId === "" || pasarIds.length === 0) {
    return [];
  }

  const comparable = new Set(getComparablePasarIds(komoditasId, safe));

  return pasarIds.filter((id) => !comparable.has(id));
}

export function isComparisonPossible(filter) {
  const safe = filter && typeof filter === "object" ? filter : {};
  const komoditasId =
    typeof safe.komoditasId === "string" ? safe.komoditasId.trim() : "";

  if (komoditasId === "") {
    return false;
  }

  return (
    getComparablePasarIds(komoditasId, safe).length >=
    COMPARISON_LIMITS.MIN_PASAR
  );
}

export function compareHarga(filter) {
  const validation = validateComparisonFilter(filter);

  if (!validation.valid) {
    return {
      ok: false,
      error: MSG_INVALID_RANGE,
      errors: validation.errors,
      data: null,
    };
  }

  const normalized = validation.value;

  const comparisonFilter =
    normalized.mode === COMPARISON_MODE.RENTANG
      ? {
          komoditasId: normalized.komoditasId,
          pasarIds: normalized.pasarIds,
          tanggalStart: normalized.tanggalStart,
          tanggalEnd: normalized.tanggalEnd,
        }
      : {
          komoditasId: normalized.komoditasId,
          pasarIds: normalized.pasarIds,
          tanggal: normalized.tanggal,
        };

  const ringkasan = getPerbandinganRingkasan(comparisonFilter);
  const rows = asArray(ringkasan.rows);

  if (rows.length < COMPARISON_LIMITS.MIN_PASAR) {
    return {
      ok: false,
      error: MSG_INVALID_RANGE,
      errors: { pasarIds: MSG_INVALID_RANGE },
      data: null,
    };
  }

  const meta = resolveKomoditasMeta(normalized.komoditasId);
  const uncomparablePasarIds = getUncomparablePasarIds(normalized);

  return {
    ok: true,
    error: null,
    errors: {},
    data: {
      rows,
      ringkasan: {
        hargaTertinggi: ringkasan.hargaTertinggi,
        hargaTerendah: ringkasan.hargaTerendah,
        selisih: ringkasan.selisih,
        persentase: ringkasan.persentase,
      },
      meta: {
        komoditasId: normalized.komoditasId,
        komoditasNama:
          meta.komoditas && typeof meta.komoditas.nama === "string"
            ? meta.komoditas.nama
            : "",
        satuanId:
          meta.komoditas && typeof meta.komoditas.satuanId === "string"
            ? meta.komoditas.satuanId
            : "",
        satuanSimbol:
          meta.satuan && typeof meta.satuan.simbol === "string"
            ? meta.satuan.simbol
            : "",
        mode: normalized.mode,
        tanggal:
          normalized.mode === COMPARISON_MODE.TANGGAL_TUNGGAL
            ? normalized.tanggal
            : "",
        tanggalStart:
          normalized.mode === COMPARISON_MODE.RENTANG
            ? normalized.tanggalStart
            : "",
        tanggalEnd:
          normalized.mode === COMPARISON_MODE.RENTANG
            ? normalized.tanggalEnd
            : "",
        pasarIds: [...normalized.pasarIds],
        jumlahPasar: rows.length,
        uncomparablePasarIds,
      },
    },
  };
}

export function compareRingkasan(filter) {
  const result = compareHarga(filter);

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    error: null,
    errors: {},
    data: result.data.ringkasan,
  };
}

export function compareTable(filter) {
  const result = compareHarga(filter);

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    error: null,
    errors: {},
    data: buildTableRows(result.data.rows, result.data.ringkasan),
  };
}

export function compareGrafik(filter) {
  const result = compareHarga(filter);

  if (!result.ok) {
    return result;
  }

  const normalized = normalizeComparisonFilter(filter);

  const grafikFilter =
    normalized.mode === COMPARISON_MODE.RENTANG
      ? {
          komoditasId: normalized.komoditasId,
          pasarIds: normalized.pasarIds,
          tanggalStart: normalized.tanggalStart,
          tanggalEnd: normalized.tanggalEnd,
        }
      : {
          komoditasId: normalized.komoditasId,
          pasarIds: normalized.pasarIds,
          tanggal: normalized.tanggal,
        };

  const grafik = getGrafikPerbandingan(grafikFilter);

  return {
    ok: true,
    error: null,
    errors: {},
    data: {
      labels: asArray(grafik.labels),
      datasets: asArray(grafik.datasets),
    },
  };
}

export function getRingkasanNaratif(result) {
  if (!result || !result.ok || !result.data) {
    return "";
  }

  const { rows, ringkasan, meta } = result.data;

  if (!Array.isArray(rows) || rows.length < 2) {
    return "";
  }

  if (!ringkasan || !ringkasan.hargaTertinggi || !ringkasan.hargaTerendah) {
    return "";
  }

  const komoditasLabel =
    meta && typeof meta.komoditasNama === "string" ? meta.komoditasNama : "";
  const satuanLabel =
    meta && typeof meta.satuanSimbol === "string" ? meta.satuanSimbol : "";

  let periodeLabel = "";

  if (meta && meta.mode === COMPARISON_MODE.RENTANG) {
    periodeLabel = `${meta.tanggalStart} s/d ${meta.tanggalEnd}`;
  } else if (meta) {
    periodeLabel = meta.tanggal;
  }

  const tertinggi = ringkasan.hargaTertinggi;
  const terendah = ringkasan.hargaTerendah;

  return `${komoditasLabel} (${satuanLabel}) pada ${periodeLabel}: harga tertinggi di ${tertinggi.pasarNama} (${formatAngkaPlain(tertinggi.harga)}), terendah di ${terendah.pasarNama} (${formatAngkaPlain(terendah.harga)}), selisih ${formatAngkaPlain(ringkasan.selisih)} (${formatAngkaPlain(ringkasan.persentase)}%).`;
}

export function getComparisonSummaryForReport(filter) {
  const result = compareHarga(filter);

  if (!result.ok) {
    return result;
  }

  const normalized = normalizeComparisonFilter(filter);
  const meta = resolveKomoditasMeta(normalized.komoditasId);

  const periode =
    normalized.mode === COMPARISON_MODE.RENTANG
      ? {
          mode: normalized.mode,
          tanggalStart: normalized.tanggalStart,
          tanggalEnd: normalized.tanggalEnd,
        }
      : {
          mode: normalized.mode,
          tanggal: normalized.tanggal,
        };

  return {
    ok: true,
    error: null,
    errors: {},
    data: {
      judul: "Perbandingan Harga Antar-Pasar",
      periode,
      komoditas: {
        id: normalized.komoditasId,
        nama:
          meta.komoditas && typeof meta.komoditas.nama === "string"
            ? meta.komoditas.nama
            : "",
        kategori:
          meta.komoditas && typeof meta.komoditas.kategori === "string"
            ? meta.komoditas.kategori
            : "",
      },
      satuanSimbol:
        meta.satuan && typeof meta.satuan.simbol === "string"
          ? meta.satuan.simbol
          : "",
      rows: buildTableRows(result.data.rows, result.data.ringkasan),
      ringkasan: result.data.ringkasan,
      naratif: getRingkasanNaratif(result),
    },
  };
}