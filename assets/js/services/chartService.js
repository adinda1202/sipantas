import {
  THEME,
  CHART_COLORS,
  CHANGE_STATUS,
  MESSAGES,
} from "../data/constants.js";
import {
  formatRupiah,
  formatNumber,
} from "../utils/formatter.js";
import { isNonEmptyArray } from "../utils/helpers.js";

const MSG_ERROR =
  (MESSAGES.GENERAL && MESSAGES.GENERAL.ERROR) || "Terjadi kesalahan";

const MSG_INVALID_CANVAS =
  (MESSAGES.CHART && MESSAGES.CHART.INVALID_CANVAS) || MSG_ERROR;

const MSG_UNAVAILABLE =
  (MESSAGES.CHART && MESSAGES.CHART.UNAVAILABLE) || MSG_ERROR;

const MSG_CREATE_FAILED =
  (MESSAGES.CHART && MESSAGES.CHART.CREATE_FAILED) || MSG_ERROR;

const MSG_NOT_FOUND =
  (MESSAGES.CHART && MESSAGES.CHART.NOT_FOUND) || MSG_ERROR;

const MSG_EMPTY =
  (MESSAGES.CHART && MESSAGES.CHART.EMPTY) || "Belum ada data";

const registry = new Map();

function isValidPayload(payload) {
  if (!payload || typeof payload !== "object") {
    return false;
  }

  if (!isNonEmptyArray(payload.labels)) {
    return false;
  }

  if (!Array.isArray(payload.datasets)) {
    return false;
  }

  return true;
}

function destroyInstance(entry) {
  if (!entry || !entry.instance) {
    return;
  }

  try {
    if (typeof entry.instance.destroy === "function") {
      entry.instance.destroy();
    }
  } catch {
    return;
  }
}

function enforceRegistryLimit() {
  while (registry.size > CHART_REGISTRY_LIMIT) {
    let oldestId = null;
    let oldestTime = Infinity;

    for (const [id, entry] of registry.entries()) {
      if (entry && typeof entry.createdAt === "number" && entry.createdAt < oldestTime) {
        oldestTime = entry.createdAt;
        oldestId = id;
      }
    }

    if (oldestId === null) {
      break;
    }

    const entry = registry.get(oldestId);
    destroyInstance(entry);
    registry.delete(oldestId);
  }
}

function extractParsedValue(ctx) {
  if (!ctx || !ctx.parsed) {
    return 0;
  }

  if (typeof ctx.parsed === "number") {
    return ctx.parsed;
  }

  if (typeof ctx.parsed.y === "number") {
    return ctx.parsed.y;
  }

  if (typeof ctx.parsed.x === "number") {
    return ctx.parsed.x;
  }

  return 0;
}

export const CHART_TYPES = Object.freeze({
  LINE: "line",
  BAR: "bar",
  HORIZONTAL_BAR: "horizontalBar",
  DOUGHNUT: "doughnut",
});

export const CHART_DEFAULTS = Object.freeze({
  ANIMATION_DURATION: 400,
  POINT_RADIUS: 2,
  POINT_HOVER_RADIUS: 4,
  LINE_WIDTH: 2,
  BAR_RADIUS: 4,
  TENSION: 0.3,
  GRID_COLOR: THEME.border,
  FONT_FAMILY: "'Manrope', 'Plus Jakarta Sans', sans-serif",
  FONT_SIZE: 12,
  TITLE_SIZE: 13,
});

export const CHART_REGISTRY_LIMIT = 20;

export function isChartAvailable() {
  return typeof window !== "undefined" && typeof window.Chart === "function";
}

export function getChartLib() {
  if (!isChartAvailable()) {
    return null;
  }

  return window.Chart;
}

export function buildGlobalDefaults() {
  return {
    font: {
      family: CHART_DEFAULTS.FONT_FAMILY,
      size: CHART_DEFAULTS.FONT_SIZE,
    },
    color: THEME.text,
    animation: { duration: CHART_DEFAULTS.ANIMATION_DURATION },
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: THEME.text,
          font: { size: CHART_DEFAULTS.FONT_SIZE },
        },
      },
      tooltip: {
        backgroundColor: THEME.primary,
        titleColor: "#FFFFFF",
        bodyColor: "#FFFFFF",
      },
    },
  };
}

export function buildTooltipConfig(formatter) {
  const labelFormatter =
    typeof formatter === "function"
      ? formatter
      : (context) => {
          if (!context) {
            return "";
          }

          const val =
            context.formattedValue !== null && context.formattedValue !== undefined
              ? context.formattedValue
              : "";

          return String(val);
        };

  return {
    enabled: true,
    backgroundColor: THEME.primary,
    titleColor: "#FFFFFF",
    bodyColor: "#FFFFFF",
    padding: 10,
    cornerRadius: 4,
    displayColors: true,
    callbacks: { label: labelFormatter },
  };
}

export function buildLegendConfig(options) {
  const opts = options && typeof options === "object" ? options : {};
  const position = typeof opts.position === "string" ? opts.position : "top";
  const display = typeof opts.display === "boolean" ? opts.display : true;

  return {
    display,
    position,
    labels: {
      color: THEME.text,
      usePointStyle: true,
      boxWidth: 12,
      padding: 12,
    },
  };
}

export function buildAxisConfig(options) {
  const opts = options && typeof options === "object" ? options : {};
  const title = typeof opts.title === "string" ? opts.title : "";
  const beginAtZero =
    typeof opts.beginAtZero === "boolean" ? opts.beginAtZero : true;
  const grid = typeof opts.grid === "boolean" ? opts.grid : true;
  const ticks = typeof opts.ticks === "boolean" ? opts.ticks : true;
  const formatter =
    typeof opts.formatter === "function" ? opts.formatter : undefined;

  const tickConfig = {
    display: ticks,
    color: THEME.textMuted,
  };

  if (formatter) {
    tickConfig.callback = formatter;
  }

  return {
    title: {
      display: title !== "",
      text: title,
      color: THEME.text,
    },
    beginAtZero,
    grid: {
      display: grid,
      color: CHART_DEFAULTS.GRID_COLOR,
    },
    ticks: tickConfig,
  };
}

export function createChart(canvasId, config) {
  if (typeof canvasId !== "string" || canvasId === "") {
    return { ok: false, error: MSG_INVALID_CANVAS, data: null };
  }

  if (!isChartAvailable()) {
    return { ok: false, error: MSG_UNAVAILABLE, data: null };
  }

  if (typeof document === "undefined") {
    return { ok: false, error: MSG_INVALID_CANVAS, data: null };
  }

  const canvas =
    typeof document.getElementById === "function"
      ? document.getElementById(canvasId)
      : null;

  if (!canvas) {
    return { ok: false, error: MSG_INVALID_CANVAS, data: null };
  }

  if (registry.has(canvasId)) {
    const previous = registry.get(canvasId);
    destroyInstance(previous);
    registry.delete(canvasId);
  }

  if (!config || typeof config !== "object" || !config.type || !config.data) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  const validTypes = Object.values(CHART_TYPES);

  if (!validTypes.includes(config.type)) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  try {
    const ChartLib = getChartLib();
    const instance = new ChartLib(canvas, config);

    registry.set(canvasId, {
      instance,
      type: config.type,
      createdAt: Date.now(),
    });

    enforceRegistryLimit();

    return { ok: true, error: null, data: instance };
  } catch {
    return { ok: false, error: MSG_CREATE_FAILED, data: null };
  }
}

export function updateChart(canvasId, nextData) {
  if (!registry.has(canvasId)) {
    return { ok: false, error: MSG_NOT_FOUND, data: null };
  }

  if (
    !nextData ||
    typeof nextData !== "object" ||
    !Array.isArray(nextData.labels) ||
    !Array.isArray(nextData.datasets)
  ) {
    return { ok: false, error: MSG_ERROR, data: null };
  }

  const entry = registry.get(canvasId);

  if (!entry || !entry.instance) {
    return { ok: false, error: MSG_NOT_FOUND, data: null };
  }

  entry.instance.data.labels = nextData.labels;
  entry.instance.data.datasets = nextData.datasets;
  entry.instance.update();

  return { ok: true, error: null, data: entry.instance };
}

export function destroyChart(canvasId) {
  if (!registry.has(canvasId)) {
    return { ok: true, error: null, data: null };
  }

  const entry = registry.get(canvasId);
  destroyInstance(entry);
  registry.delete(canvasId);

  return { ok: true, error: null, data: null };
}

export function destroyAllCharts() {
  let destroyed = 0;

  for (const entry of registry.values()) {
    if (entry && entry.instance && typeof entry.instance.destroy === "function") {
      try {
        entry.instance.destroy();
        destroyed += 1;
      } catch {
        continue;
      }
    }
  }

  registry.clear();

  return { ok: true, error: null, data: { destroyed } };
}

export function getChart(canvasId) {
  const entry = registry.get(canvasId);
  return entry && entry.instance ? entry.instance : null;
}

export function getRegisteredChartIds() {
  return Array.from(registry.keys());
}

export function resizeChart(canvasId) {
  if (!registry.has(canvasId)) {
    return { ok: false, error: MSG_NOT_FOUND, data: null };
  }

  const entry = registry.get(canvasId);

  if (!entry || !entry.instance) {
    return { ok: false, error: MSG_NOT_FOUND, data: null };
  }

  try {
    entry.instance.resize();
    entry.instance.update("none");
    return { ok: true, error: null, data: entry.instance };
  } catch {
    return { ok: false, error: MSG_ERROR, data: null };
  }
}

export function clearChart(canvasId) {
  if (!registry.has(canvasId)) {
    return { ok: false, error: MSG_NOT_FOUND, data: null };
  }

  const entry = registry.get(canvasId);

  if (!entry || !entry.instance) {
    return { ok: false, error: MSG_NOT_FOUND, data: null };
  }

  entry.instance.data.labels = [];
  entry.instance.data.datasets = [];
  entry.instance.update();

  return { ok: true, error: null, data: entry.instance };
}

export function renderEmptyChart(canvasId, message) {
  if (typeof canvasId !== "string" || canvasId === "") {
    return { ok: false, error: MSG_INVALID_CANVAS, data: null };
  }

  if (typeof document === "undefined") {
    return { ok: false, error: MSG_INVALID_CANVAS, data: null };
  }

  if (registry.has(canvasId)) {
    const entry = registry.get(canvasId);
    destroyInstance(entry);
    registry.delete(canvasId);
  }

  const canvas =
    typeof document.getElementById === "function"
      ? document.getElementById(canvasId)
      : null;

  if (!canvas) {
    return { ok: false, error: MSG_INVALID_CANVAS, data: null };
  }

  const parent = canvas.parentElement;

  if (!parent) {
    return { ok: false, error: MSG_INVALID_CANVAS, data: null };
  }

  while (parent.firstChild) {
    parent.removeChild(parent.firstChild);
  }

  const div = document.createElement("div");
  div.className = "chart-empty";
  div.textContent =
    typeof message === "string" && message !== "" ? message : MSG_EMPTY;
  parent.appendChild(div);

  return { ok: true, error: null, data: null };
}

export function buildLineConfig(payload, options) {
  if (!isValidPayload(payload)) {
    return null;
  }

  const opts = options && typeof options === "object" ? options : {};
  const tension =
    typeof opts.tension === "number" ? opts.tension : CHART_DEFAULTS.TENSION;
  const showLegend =
    typeof opts.showLegend === "boolean" ? opts.showLegend : true;
  const title = typeof opts.title === "string" ? opts.title : "";
  const xTitle = typeof opts.xTitle === "string" ? opts.xTitle : "";
  const yTitle = typeof opts.yTitle === "string" ? opts.yTitle : "";
  const formatter =
    typeof opts.formatter === "function" ? opts.formatter : undefined;

  const datasets = payload.datasets.map((ds, i) => ({
    label: ds && ds.label ? ds.label : `Dataset ${i + 1}`,
    data: ds && Array.isArray(ds.data) ? ds.data : [],
    borderColor:
      (ds && ds.borderColor) || CHART_COLORS[i % CHART_COLORS.length],
    backgroundColor: (ds && ds.backgroundColor) || "transparent",
    borderWidth: CHART_DEFAULTS.LINE_WIDTH,
    pointRadius: CHART_DEFAULTS.POINT_RADIUS,
    pointHoverRadius: CHART_DEFAULTS.POINT_HOVER_RADIUS,
    tension,
    spanGaps: false,
    fill: false,
  }));

  return {
    type: CHART_TYPES.LINE,
    data: {
      labels: [...payload.labels],
      datasets,
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: buildLegendConfig({ display: showLegend }),
        tooltip: buildTooltipConfig(formatter),
        title: {
          display: title !== "",
          text: title,
          color: THEME.text,
          font: { size: CHART_DEFAULTS.TITLE_SIZE },
        },
      },
      scales: {
        x: buildAxisConfig({ title: xTitle }),
        y: buildAxisConfig({
          title: yTitle,
          beginAtZero: true,
          formatter: (v) => formatNumber(v),
        }),
      },
    },
  };
}

export function buildBarConfig(payload, options) {
  if (!isValidPayload(payload)) {
    return null;
  }

  const opts = options && typeof options === "object" ? options : {};
  const horizontal = opts.horizontal === true;
  const showLegend =
    typeof opts.showLegend === "boolean" ? opts.showLegend : true;
  const title = typeof opts.title === "string" ? opts.title : "";
  const xTitle = typeof opts.xTitle === "string" ? opts.xTitle : "";
  const yTitle = typeof opts.yTitle === "string" ? opts.yTitle : "";
  const formatter =
    typeof opts.formatter === "function" ? opts.formatter : undefined;

  const datasets = payload.datasets.map((ds, i) => ({
    label: ds && ds.label ? ds.label : `Dataset ${i + 1}`,
    data: ds && Array.isArray(ds.data) ? ds.data : [],
    backgroundColor:
      (ds && ds.backgroundColor) || CHART_COLORS[i % CHART_COLORS.length],
    borderColor:
      (ds && ds.borderColor) || CHART_COLORS[i % CHART_COLORS.length],
    borderRadius: CHART_DEFAULTS.BAR_RADIUS,
    borderWidth: 0,
  }));

  const config = {
    type: CHART_TYPES.BAR,
    data: {
      labels: [...payload.labels],
      datasets,
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: buildLegendConfig({ display: showLegend }),
        tooltip: buildTooltipConfig(formatter),
        title: {
          display: title !== "",
          text: title,
          color: THEME.text,
          font: { size: CHART_DEFAULTS.TITLE_SIZE },
        },
      },
      scales: {
        x: buildAxisConfig({ title: xTitle }),
        y: buildAxisConfig({
          title: yTitle,
          beginAtZero: true,
          formatter: (v) => formatNumber(v),
        }),
      },
    },
  };

  if (horizontal) {
    config.options.indexAxis = "y";
  }

  return config;
}

export function buildComparisonBarConfig(payload, options) {
  if (!isValidPayload(payload)) {
    return null;
  }

  const opts = options && typeof options === "object" ? options : {};
  const showLegend =
    typeof opts.showLegend === "boolean" ? opts.showLegend : true;
  const title = typeof opts.title === "string" ? opts.title : "";
  const xTitle = typeof opts.xTitle === "string" ? opts.xTitle : "";
  const yTitle = typeof opts.yTitle === "string" ? opts.yTitle : "";

  const datasets = payload.datasets.map((ds, i) => ({
    label: ds && ds.label ? ds.label : `Dataset ${i + 1}`,
    data: ds && Array.isArray(ds.data) ? ds.data : [],
    backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
    borderColor: CHART_COLORS[i % CHART_COLORS.length],
    borderRadius: CHART_DEFAULTS.BAR_RADIUS,
    borderWidth: 0,
  }));

  return {
    type: CHART_TYPES.BAR,
    data: {
      labels: [...payload.labels],
      datasets,
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: buildLegendConfig({ display: showLegend }),
        tooltip: buildTooltipConfig((ctx) => {
          const label =
            ctx && ctx.dataset && ctx.dataset.label
              ? ctx.dataset.label
              : "";
          const value = extractParsedValue(ctx);
          return `${label}: ${formatRupiah(value)}`;
        }),
        title: {
          display: title !== "",
          text: title,
          color: THEME.text,
          font: { size: CHART_DEFAULTS.TITLE_SIZE },
        },
      },
      scales: {
        x: buildAxisConfig({ title: xTitle }),
        y: buildAxisConfig({
          title: yTitle,
          beginAtZero: true,
          formatter: (v) => formatRupiah(v),
        }),
      },
    },
  };
}

export function buildChangeBarConfig(payload, options) {
  if (!isValidPayload(payload)) {
    return null;
  }

  const opts = options && typeof options === "object" ? options : {};
  const title = typeof opts.title === "string" ? opts.title : "";

  const naikColor =
    (CHANGE_STATUS && CHANGE_STATUS.NAIK && CHANGE_STATUS.NAIK.color) ||
    CHART_COLORS[0];
  const turunColor =
    (CHANGE_STATUS && CHANGE_STATUS.TURUN && CHANGE_STATUS.TURUN.color) ||
    CHART_COLORS[1];
  const tetapColor =
    (CHANGE_STATUS && CHANGE_STATUS.TETAP && CHANGE_STATUS.TETAP.color) ||
    CHART_COLORS[2];

  const orderedColors = [naikColor, turunColor, tetapColor];

  const datasets = payload.datasets.map((ds, i) => {
    const data = ds && Array.isArray(ds.data) ? ds.data : [];
    const colors = data.map(
      (_, idx) =>
        orderedColors[idx] || CHART_COLORS[idx % CHART_COLORS.length],
    );

    return {
      label: ds && ds.label ? ds.label : `Dataset ${i + 1}`,
      data,
      backgroundColor: colors,
      borderColor: colors,
      borderRadius: CHART_DEFAULTS.BAR_RADIUS,
      borderWidth: 0,
    };
  });

  return {
    type: CHART_TYPES.BAR,
    data: {
      labels: [...payload.labels],
      datasets,
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: buildLegendConfig({ display: false }),
        tooltip: buildTooltipConfig(),
        title: {
          display: title !== "",
          text: title,
          color: THEME.text,
          font: { size: CHART_DEFAULTS.TITLE_SIZE },
        },
      },
      scales: {
        x: buildAxisConfig({}),
        y: buildAxisConfig({
          beginAtZero: true,
          formatter: (v) => formatNumber(v),
        }),
      },
    },
  };
}