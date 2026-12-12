import {
  ROUTES,
  MENU_STRUCTURE,
  APP_INFO,
  MESSAGES,
} from "../data/constants.js";
import { isAuthenticated, getCurrentUser } from "./auth.js";
import { setRoute, getRouteId, setUI, getUI } from "./state.js";
import { destroyAllCharts } from "../services/chartService.js";
import {
  qs,
  qsa,
  createEl,
  clearChildren,
  setText,
  toggleClass,
  on,
  safeCall,
  isEmpty,
} from "../utils/helpers.js";

const NAV_MSG = (MESSAGES && MESSAGES.NAVIGATION) || {};
const GEN_MSG = (MESSAGES && MESSAGES.GENERAL) || {};
const GEN_ERR = GEN_MSG.ERROR || "Terjadi kesalahan";
const VALIDATION_REQUIRED =
  (MESSAGES && MESSAGES.VALIDATION && MESSAGES.VALIDATION.REQUIRED) || GEN_ERR;

const MSG = Object.freeze({
  ROUTE_NOT_FOUND: NAV_MSG.ROUTE_NOT_FOUND || GEN_ERR,
  ROUTE_NOT_CONFIGURED: NAV_MSG.ROUTE_NOT_CONFIGURED || GEN_ERR,
  INVALID_PARAMS: NAV_MSG.INVALID_PARAMS || GEN_ERR,
  INVALID_MODULE: NAV_MSG.INVALID_MODULE || GEN_ERR,
  LOAD_MODULE_FAILED: NAV_MSG.LOAD_MODULE_FAILED || GEN_ERR,
  MOUNT_FAILED: NAV_MSG.MOUNT_FAILED || GEN_ERR,
  AUTH_REQUIRED: NAV_MSG.AUTH_REQUIRED || GEN_ERR,
  PAGE_ROOT_MISSING: NAV_MSG.PAGE_ROOT_MISSING || GEN_ERR,
  BUSY: NAV_MSG.BUSY || GEN_ERR,
});

const moduleCache = new Map();

let currentStatus = "idle";
let activeModule = null;
let activeRouteId = null;
let listenerBound = false;
let handlingHashChange = false;
let onRouteChangeCallback = null;
let onErrorCallback = null;
let onLogoutRequestedCallback = null;
let defaultRouteId = "dashboard";
let navClickBound = false;

function ok(data) {
  return {
    ok: true,
    error: null,
    errors: {},
    data: data === undefined ? null : data,
  };
}

function err(error, errors) {
  return {
    ok: false,
    error: error || GEN_ERR,
    errors: errors || {},
    data: null,
  };
}

async function invokeMethodAsync(target, methodName, fallback, ...args) {
  if (!target || typeof target[methodName] !== "function") {
    return fallback;
  }

  try {
    return await target[methodName](...args);
  } catch {
    return fallback;
  }
}

function reportError(error) {
  if (typeof onErrorCallback === "function") {
    safeCall(() => onErrorCallback(error), null);
  }
}

export const NAVIGATION_EVENTS = Object.freeze({
  ROUTE_CHANGE: "navigation:route_change",
  ROUTE_BLOCKED: "navigation:route_blocked",
  MODULE_MOUNTED: "navigation:module_mounted",
  MODULE_UNMOUNTED: "navigation:module_unmounted",
  NAVIGATION_READY: "navigation:ready",
});

export const NAVIGATION_STATUS = Object.freeze({
  IDLE: "idle",
  LOADING: "loading",
  READY: "ready",
  ERROR: "error",
});

export const NAVIGATION_DEFAULTS = Object.freeze({
  FALLBACK_ROUTE_ID: "dashboard",
  LOGIN_ROUTE_ID: "login",
  ROUTE_PARAM_PATTERN: /:([a-zA-Z_][a-zA-Z0-9_]*)/g,
});

export const NAVIGATION_SELECTORS = Object.freeze({
  SIDEBAR_NAV: "#sidebar-nav",
  HEADER_TITLE: "#header-title",
  HEADER_SUBTITLE: "#header-subtitle",
  HEADER_META: "#header-meta",
  PAGE_ROOT: "#page-root",
});

export function getRouteById(routeId) {
  if (typeof routeId !== "string" || routeId === "") {
    return null;
  }

  if (!ROUTES || typeof ROUTES !== "object") {
    return null;
  }

  if (ROUTES[routeId]) {
    return ROUTES[routeId];
  }

  return (
    Object.values(ROUTES).find(
      (item) => item && item.id === routeId,
    ) || null
  );
}

export function parseHash(hash) {
  const safeHash = typeof hash === "string" ? hash : "";
  const stripped = safeHash.replace(/^#+/, "").replace(/^\/+/, "");

  let pathPart = stripped;
  let queryPart = "";

  const questionIdx = stripped.indexOf("?");

  if (questionIdx >= 0) {
    pathPart = stripped.substring(0, questionIdx);
    queryPart = stripped.substring(questionIdx + 1);
  }

  const segments = pathPart.split("/").filter((s) => s !== "");
  const routePath = "/" + segments.join("/");
  const query = {};

  if (queryPart !== "") {
    try {
      const params = new URLSearchParams(queryPart);

      for (const [key, value] of params.entries()) {
        query[key] = value;
      }
    } catch {
      void 0;
    }
  }

  return { routePath, segments, query, params: {} };
}

export function matchRoute(route, parsed) {
  if (!route || typeof route.path !== "string" || !parsed) {
    return { matched: false, params: {} };
  }

  const normalized = route.path.replace(/^#\/?/, "").replace(/^\/+/, "");
  const routePattern = "/" + normalized;
  const paramNames = [];
  const escaped = routePattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regexStr = escaped.replace(
    /:([a-zA-Z_][a-zA-Z0-9_]*)/g,
    (_, name) => {
      paramNames.push(name);
      return "([^/]+)";
    },
  );

  let regex;

  try {
    regex = new RegExp(`^${regexStr}$`);
  } catch {
    return { matched: false, params: {} };
  }

  const match = regex.exec(parsed.routePath);

  if (!match) {
    return { matched: false, params: {} };
  }

  const params = {};

  for (let i = 0; i < paramNames.length; i += 1) {
    try {
      params[paramNames[i]] = decodeURIComponent(match[i + 1]);
    } catch {
      params[paramNames[i]] = match[i + 1];
    }
  }

  return { matched: true, params };
}

export function resolveRoute(parsed) {
  if (!parsed || !ROUTES) {
    return null;
  }

  for (const route of Object.values(ROUTES)) {
    if (!route) {
      continue;
    }

    const result = matchRoute(route, parsed);

    if (result.matched) {
      return { route, params: result.params };
    }
  }

  return null;
}

export function getRouteByPath(hashPath) {
  if (isEmpty(hashPath)) {
    return null;
  }

  const parsed = parseHash(hashPath);
  const resolved = resolveRoute(parsed);

  return resolved ? resolved.route : null;
}

export function getActiveRoute() {
  return {
    id: activeRouteId,
    module:
      activeModule && typeof activeModule.id === "string"
        ? activeModule.id
        : null,
  };
}

export function getActiveModule() {
  return activeModule;
}

export function getRegisteredModules() {
  return Array.from(moduleCache.keys());
}

async function loadModule(route) {
  if (!route || typeof route.id !== "string") {
    return { ok: false, error: MSG.ROUTE_NOT_CONFIGURED, module: null };
  }

  if (moduleCache.has(route.id)) {
    return { ok: true, error: null, module: moduleCache.get(route.id).module };
  }

  let modulePath =
    typeof route.modulePath === "string" && route.modulePath !== ""
      ? route.modulePath
      : null;

  if (!modulePath) {
    modulePath = `../modules/${route.id.replace(/-/g, "")}.js`;
  }

  try {
    const imported = await import(modulePath);
    const mod =
      imported && imported.default ? imported.default : null;

    if (!mod || typeof mod.mount !== "function") {
      return { ok: false, error: MSG.INVALID_MODULE, module: null };
    }

    moduleCache.set(route.id, { module: mod, loadedAt: Date.now() });

    return { ok: true, error: null, module: mod };
  } catch {
    return { ok: false, error: MSG.LOAD_MODULE_FAILED, module: null };
  }
}

function closeSidebar() {
  if (typeof document === "undefined") {
    return ok(null);
  }

  const isOpen = getUI("sidebarOpen");
  const sidebar = document.getElementById("app-sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");

  if (sidebar && sidebar.classList) {
    sidebar.classList.remove("is-open");
  }

  if (backdrop && backdrop.classList) {
    backdrop.classList.remove("is-active");
  }

  if (isOpen !== false) {
    setUI("sidebarOpen", false);
  }

  return ok(null);
}

function renderSidebarActive(routeId) {
  if (typeof document === "undefined") {
    return ok(null);
  }

  const nav = qs(NAVIGATION_SELECTORS.SIDEBAR_NAV);

  if (!nav) {
    return ok(null);
  }

  const items = qsa("[data-route-id]", nav);

  for (const el of items) {
    toggleClass(el, "nav-item--active", false);
  }

  for (const el of items) {
    if (el.dataset && el.dataset.routeId === routeId) {
      toggleClass(el, "nav-item--active", true);
      break;
    }
  }

  return ok(null);
}

function renderHeader(route, module) {
  if (typeof document === "undefined") {
    return ok(null);
  }

  const titleEl = qs(NAVIGATION_SELECTORS.HEADER_TITLE);
  const subtitleEl = qs(NAVIGATION_SELECTORS.HEADER_SUBTITLE);
  const metaEl = qs(NAVIGATION_SELECTORS.HEADER_META);

  const title =
    (module && module.title) ||
    (route && route.label) ||
    APP_INFO.shortName;
  const subtitle =
    (module && module.subtitle) ||
    (route && route.subtitle) ||
    "";
  const meta = (module && module.meta) || "";

  if (titleEl) {
    setText(titleEl, title);
  }

  if (subtitleEl) {
    setText(subtitleEl, subtitle);
  }

  if (metaEl) {
    setText(metaEl, meta);
  }

  return ok(null);
}

function renderErrorState(root, message) {
  if (!root || typeof document === "undefined") {
    return ok(null);
  }

  clearChildren(root);

  const wrapper = createEl("div", { className: "empty-state" });
  const icon = createEl("div", { className: "empty-state-icon" });
  const titleEl = createEl("h3", {
    className: "empty-state-title",
    text: "Terjadi Kesalahan",
  });
  const msgEl = createEl("p", {
    className: "empty-state-message",
    text: typeof message === "string" && message !== "" ? message : GEN_ERR,
  });
  const actions = createEl("div", { className: "empty-state-actions" });
  const btn = createEl("button", {
    className: "btn btn--secondary",
    text: "Muat Ulang",
    attrs: { type: "button" },
    dataset: { action: "reload" },
  });

  btn.addEventListener("click", () => {
    reload();
  });

  actions.appendChild(btn);
  wrapper.appendChild(icon);
  wrapper.appendChild(titleEl);
  wrapper.appendChild(msgEl);
  wrapper.appendChild(actions);
  root.appendChild(wrapper);

  return ok(null);
}

function createNavItemEl(item) {
  if (!item || typeof item.routeId !== "string") {
    return null;
  }

  const route = getRouteById(item.routeId);
  const isLogout = item.routeId === "logout";
  const tag = isLogout ? "button" : "a";
  const attrs = isLogout
    ? { type: "button" }
    : { href: route ? route.path : `#/${item.routeId}` };

  const el = createEl(tag, {
    className: "nav-item",
    attrs,
    dataset: { routeId: item.routeId },
  });

  const icon = createEl("span", {
    className: "nav-item__icon",
    attrs: { "aria-hidden": "true" },
  });

  const label = createEl("span", {
    className: "nav-item__label",
    text: item.label || item.routeId,
  });

  el.appendChild(icon);
  el.appendChild(label);

  return el;
}

function handleNavClick(event) {
  if (!event || !event.target) {
    return;
  }

  const target = event.target;

  if (typeof target.closest !== "function") {
    return;
  }

  const item = target.closest("[data-route-id]");

  if (!item) {
    return;
  }

  const routeId = item.dataset ? item.dataset.routeId : "";

  if (routeId === "logout") {
    if (typeof onLogoutRequestedCallback === "function") {
      if (typeof event.preventDefault === "function") {
        event.preventDefault();
      }
      safeCall(() => onLogoutRequestedCallback(), null);
    }
    return;
  }

  if (typeof event.preventDefault === "function") {
    event.preventDefault();
  }

  navigate(routeId);
}

export function renderSidebar() {
  if (typeof document === "undefined") {
    return err(GEN_ERR);
  }

  const nav = qs(NAVIGATION_SELECTORS.SIDEBAR_NAV);

  if (!nav) {
    return err(GEN_ERR);
  }

  clearChildren(nav);

  let count = 0;
  const structure = Array.isArray(MENU_STRUCTURE) ? MENU_STRUCTURE : [];

  for (const entry of structure) {
    if (!entry) {
      continue;
    }

    if (Array.isArray(entry.children) && entry.children.length > 0) {
      const group = createEl("div", { className: "nav-group" });
      const groupLabel = createEl("div", {
        className: "nav-group__label",
        text: entry.label || "",
      });

      group.appendChild(groupLabel);

      for (const child of entry.children) {
        const el = createNavItemEl(child);

        if (el) {
          group.appendChild(el);
          count += 1;
        }
      }

      nav.appendChild(group);
    } else {
      const el = createNavItemEl(entry);

      if (el) {
        nav.appendChild(el);
        count += 1;
      }
    }
  }

  if (!navClickBound) {
    on(nav, "click", handleNavClick);
    navClickBound = true;
  }

  return ok({ rendered: count });
}

export async function initNavigation(options) {
  try {
    if (listenerBound) {
      await destroyNavigation();
    }

    const safeOptions =
      options && typeof options === "object" ? options : {};

    defaultRouteId =
      typeof safeOptions.defaultRouteId === "string" &&
      safeOptions.defaultRouteId !== ""
        ? safeOptions.defaultRouteId
        : NAVIGATION_DEFAULTS.FALLBACK_ROUTE_ID;

    onRouteChangeCallback =
      typeof safeOptions.onRouteChange === "function"
        ? safeOptions.onRouteChange
        : null;

    onErrorCallback =
      typeof safeOptions.onError === "function"
        ? safeOptions.onError
        : null;

    onLogoutRequestedCallback =
      typeof safeOptions.onLogoutRequested === "function"
        ? safeOptions.onLogoutRequested
        : null;

    renderSidebar();

    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("hashchange", handleHashChange);
      listenerBound = true;
    }

    await handleHashChange();

    currentStatus = NAVIGATION_STATUS.READY;

    return ok({ bound: true, activeRoute: activeRouteId });
  } catch {
    return err(GEN_ERR);
  }
}

export async function destroyNavigation() {
  try {
    if (typeof window !== "undefined" && window.removeEventListener) {
      window.removeEventListener("hashchange", handleHashChange);
    }

    listenerBound = false;

    if (activeModule) {
      await invokeMethodAsync(activeModule, "beforeLeave", null);
      await invokeMethodAsync(activeModule, "unmount", null);
    }

    activeModule = null;
    activeRouteId = null;
    currentStatus = NAVIGATION_STATUS.IDLE;

    return ok(null);
  } catch {
    return err(GEN_ERR);
  }
}

export function navigate(routeId, params, options) {
  try {
    const route = getRouteById(routeId);

    if (!route) {
      return err(MSG.ROUTE_NOT_FOUND);
    }

    const safeParams =
      params && typeof params === "object" ? params : {};
    const safeOptions =
      options && typeof options === "object" ? options : {};
    const paramList = Array.isArray(route.params) ? route.params : [];

    let target = route.path;
    const errorParams = {};

    for (const name of paramList) {
      const value = safeParams[name];

      if (value === undefined || value === null || value === "") {
        errorParams[name] = VALIDATION_REQUIRED;
        continue;
      }

      target = target.split(`:${name}`).join(
        encodeURIComponent(String(value)),
      );
    }

    if (Object.keys(errorParams).length > 0) {
      return err(MSG.INVALID_PARAMS, errorParams);
    }

    if (typeof window === "undefined") {
      return err(GEN_ERR);
    }

    const normalizedTarget = target.startsWith("#")
      ? target
      : `#${target}`;
    const currentHash = window.location.hash || "";

    if (currentHash === normalizedTarget && safeOptions.force !== true) {
      return ok({ unchanged: true });
    }

    if (safeOptions.replace === true) {
      const url =
        window.location.pathname +
        window.location.search +
        normalizedTarget;
      window.location.replace(url);
    } else {
      window.location.hash = normalizedTarget;
    }

    return ok({ hash: normalizedTarget });
  } catch {
    return err(GEN_ERR);
  }
}

export async function reload() {
  return handleHashChange();
}

export async function handleHashChange() {
  if (handlingHashChange) {
    return err(MSG.BUSY);
  }

  handlingHashChange = true;

  try {
    currentStatus = NAVIGATION_STATUS.LOADING;

    const hash =
      typeof window !== "undefined" && window.location
        ? window.location.hash || ""
        : "";

    const parsed = parseHash(hash);
    const loginPath = "/" + NAVIGATION_DEFAULTS.LOGIN_ROUTE_ID;

    if (parsed.routePath === loginPath) {
      if (isAuthenticated()) {
        if (
          typeof window !== "undefined" &&
          window.location &&
          typeof window.location.replace === "function"
        ) {
          const target = `#/${defaultRouteId}`;
          window.location.replace(
            window.location.pathname +
              window.location.search +
              target,
          );
        }
        return ok({ redirect: true });
      }

      currentStatus = NAVIGATION_STATUS.READY;

      if (typeof onRouteChangeCallback === "function") {
        safeCall(
          () =>
            onRouteChangeCallback({
              route: NAVIGATION_DEFAULTS.LOGIN_ROUTE_ID,
              params: {},
              module: null,
            }),
          null,
        );
      }

      return ok({ login: true });
    }

    const resolved = resolveRoute(parsed);

    if (!resolved) {
      if (
        typeof window !== "undefined" &&
        window.location &&
        typeof window.location.replace === "function"
      ) {
        window.location.replace(
          window.location.pathname +
            window.location.search +
            `#/${defaultRouteId}`,
        );
      }

      reportError(MSG.ROUTE_NOT_FOUND);

      return err(MSG.ROUTE_NOT_FOUND);
    }

    const route = resolved.route;
    const routeParams = resolved.params;

    if (route.requiresAuth !== false && !isAuthenticated()) {
      if (
        typeof window !== "undefined" &&
        window.location &&
        typeof window.location.replace === "function"
      ) {
        window.location.replace(
          window.location.pathname +
            window.location.search +
            `#/${NAVIGATION_DEFAULTS.LOGIN_ROUTE_ID}`,
        );
      }

      reportError(MSG.AUTH_REQUIRED);

      return err(MSG.AUTH_REQUIRED);
    }

    const previousId = getRouteId();

    setRoute({
      current: route.id,
      params: routeParams,
      previous: previousId || null,
    });

    destroyAllCharts();

    if (activeModule) {
      await invokeMethodAsync(activeModule, "beforeLeave", null);
      await invokeMethodAsync(activeModule, "unmount", null);
      activeModule = null;
    }

    const pageRoot = qs(NAVIGATION_SELECTORS.PAGE_ROOT);

    if (!pageRoot) {
      reportError(MSG.PAGE_ROOT_MISSING);
      return err(MSG.PAGE_ROOT_MISSING);
    }

    clearChildren(pageRoot);

    const modResult = await loadModule(route);

    if (!modResult.ok || !modResult.module) {
      renderErrorState(pageRoot, modResult.error || MSG.LOAD_MODULE_FAILED);
      reportError(modResult.error || MSG.LOAD_MODULE_FAILED);
      return err(modResult.error || MSG.LOAD_MODULE_FAILED);
    }

    const module = modResult.module;

    await invokeMethodAsync(module, "beforeMount", null, {
      params: routeParams,
      route,
    });

    try {
      await module.mount(pageRoot, { params: routeParams, route });
    } catch {
      renderErrorState(pageRoot, MSG.MOUNT_FAILED);
      reportError(MSG.MOUNT_FAILED);
      return err(MSG.MOUNT_FAILED);
    }

    activeModule = module;
    activeRouteId = route.id;

    renderSidebarActive(route.id);
    renderHeader(route, module);
    closeSidebar();

    currentStatus = NAVIGATION_STATUS.READY;

    if (typeof onRouteChangeCallback === "function") {
      safeCall(
        () =>
          onRouteChangeCallback({
            route: route.id,
            params: routeParams,
            module,
          }),
        null,
      );
    }

    return ok({ route: route.id, params: routeParams });
  } catch {
    currentStatus = NAVIGATION_STATUS.ERROR;
    reportError(GEN_ERR);
    return err(GEN_ERR);
  } finally {
    handlingHashChange = false;
  }
}

export async function handleRouteChange() {
  return handleHashChange();
}