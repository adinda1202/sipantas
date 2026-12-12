import { APP_INFO, MESSAGES } from "./data/constants.js";
import { initStorage } from "./services/storageService.js";
import {
  initAuth,
  destroyAuth,
  logout as authLogout,
  isAuthenticated,
  getCurrentUser,
} from "./core/auth.js";
import {
  initNavigation,
  destroyNavigation,
  navigate,
} from "./core/navigation.js";
import {
  markInitialized,
  setUI,
  getUI,
} from "./core/state.js";
import {
  qs,
  clearChildren,
  on,
  safeCall,
  isEmpty,
} from "./utils/helpers.js";

const APP_MSG = (MESSAGES && MESSAGES.APP) || {};
const GENERAL_MSG = (MESSAGES && MESSAGES.GENERAL) || {};
const GEN_ERR = GENERAL_MSG.ERROR || "Terjadi kesalahan";

function getAppMsg(key) {
  const value = APP_MSG[key];
  return typeof value === "string" && value !== "" ? value : GEN_ERR;
}

let currentStatus = "idle";
let bootstrapped = false;
let boundListeners = [];
let modalOpen = false;
let toastIdCounter = 0;
let resizeDebounceTimer = null;

function okResult(data) {
  return {
    ok: true,
    error: null,
    data: data === undefined ? null : data,
  };
}

function errResult(error) {
  return {
    ok: false,
    error: error || GEN_ERR,
    data: null,
  };
}

function handleResize() {
  if (resizeDebounceTimer !== null) {
    clearTimeout(resizeDebounceTimer);
  }

  resizeDebounceTimer = setTimeout(() => {
    resizeDebounceTimer = null;

    try {
      if (typeof window !== "undefined" && window.innerWidth > 1024) {
        if (getUI("sidebarOpen") === true) {
          closeSidebar();
        }
      }
    } catch {
      void 0;
    }
  }, 150);
}

function handleKeydown(event) {
  if (!event || event.key !== "Escape") {
    return;
  }

  if (modalOpen) {
    closeModal();
  } else {
    closeSidebar();
  }
}

function handleGlobalError(event) {
  try {
    const msg =
      event && typeof event.message === "string"
        ? event.message
        : GEN_ERR;
    showToast({ message: msg, type: "danger", duration: 6000 });
  } catch {
    void 0;
  }
}

function handleUnhandledRejection(event) {
  try {
    let msg = GEN_ERR;

    if (event && event.reason) {
      if (typeof event.reason === "string") {
        msg = event.reason;
      } else if (
        event.reason &&
        typeof event.reason.message === "string"
      ) {
        msg = event.reason.message;
      }
    }

    showToast({ message: msg, type: "danger", duration: 6000 });
  } catch {
    void 0;
  }
}

function handleModalBackdropClick(event) {
  if (event && event.target === event.currentTarget) {
    closeModal();
  }
}

function handleToastEvent(event) {
  if (!event || !event.detail) {
    return;
  }

  showToast(event.detail);
}

function handleModalEvent(event) {
  if (!event || !event.detail) {
    return;
  }

  openModal(event.detail);
}

export const APP_STATUS = Object.freeze({
  IDLE: "idle",
  BOOTING: "booting",
  READY: "ready",
  ERROR: "error",
});

export const APP_EVENTS = Object.freeze({
  BOOT_START: "app:boot_start",
  BOOT_COMPLETE: "app:boot_complete",
  VIEW_LOGIN: "app:view_login",
  VIEW_APP: "app:view_app",
  LOGIN_SUCCESS: "app:login_success",
  LOGOUT: "app:logout",
  MODAL_OPEN: "app:modal_open",
  MODAL_CLOSE: "app:modal_close",
  TOAST: "app:toast",
});

export const APP_SELECTORS = Object.freeze({
  BOOT_SCREEN: "#boot-screen",
  LOGIN_VIEW: "#login-view",
  APP_SHELL: "#app-shell",
  APP_SIDEBAR: "#app-sidebar",
  SIDEBAR_TOGGLE: "#sidebar-toggle",
  SIDEBAR_BACKDROP: "#sidebar-backdrop",
  TOAST_STACK: "#toast-stack",
  MODAL_BACKDROP: "#modal-backdrop",
  MODAL_TITLE: "#modal-title",
  MODAL_BODY: "#modal-body",
  MODAL_FOOTER: "#modal-footer",
  MODAL_CLOSE: "#modal-close",
});

export async function bootstrap() {
  if (bootstrapped) {
    return errResult(getAppMsg("ALREADY_BOOTED"));
  }

  currentStatus = APP_STATUS.BOOTING;

  try {
    let storageResult = null;

    try {
      storageResult = initStorage();
    } catch {
      storageResult = null;
    }

    if (!storageResult || storageResult.initialized === false) {
      renderBootError(getAppMsg("STORAGE_FAILED"));
      currentStatus = APP_STATUS.ERROR;
      return errResult(getAppMsg("STORAGE_FAILED"));
    }

    let authResult = null;

    try {
      authResult = await initAuth({
        autoRestore: false,
        onLoginSuccess: handleLoginSuccess,
        onLogout: handleLogout,
      });
    } catch {
      authResult = null;
    }

    if (!authResult || authResult.ok !== true) {
      renderBootError(getAppMsg("AUTH_FAILED"));
      currentStatus = APP_STATUS.ERROR;
      return errResult(getAppMsg("AUTH_FAILED"));
    }

    let navResult = null;

    try {
      navResult = await initNavigation({
        defaultRouteId: "dashboard",
        onLogoutRequested: handleLogout,
        onRouteChange: handleRouteChange,
      });
    } catch {
      navResult = null;
    }

    if (!navResult || navResult.ok !== true) {
      renderBootError(getAppMsg("NAVIGATION_FAILED"));
      currentStatus = APP_STATUS.ERROR;
      return errResult(getAppMsg("NAVIGATION_FAILED"));
    }

    markInitialized();

    bindGlobalListeners();

    if (isAuthenticated()) {
      showAppView();
      navigate("dashboard", {}, { replace: true });
    } else {
      showLoginView();
    }

    const bootEl = qs(APP_SELECTORS.BOOT_SCREEN);

    if (bootEl && typeof bootEl.remove === "function") {
      bootEl.remove();
    }

    bootstrapped = true;
    currentStatus = APP_STATUS.READY;

    return okResult({
      bootedAt: Date.now(),
      view: isAuthenticated() ? "app" : "login",
    });
  } catch {
    renderBootError(getAppMsg("BOOT_FAILED"));
    currentStatus = APP_STATUS.ERROR;
    return errResult(getAppMsg("BOOT_FAILED"));
  }
}

export function destroyApp() {
  try {
    for (const cleanup of boundListeners) {
      safeCall(cleanup, null);
    }

    boundListeners = [];

    safeCall(destroyNavigation, null);
    safeCall(destroyAuth, null);

    if (resizeDebounceTimer !== null) {
      clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = null;
    }

    bootstrapped = false;
    currentStatus = APP_STATUS.IDLE;

    return okResult(null);
  } catch {
    return errResult(GEN_ERR);
  }
}

export function isBootstrapped() {
  return bootstrapped;
}

export function getAppStatus() {
  return currentStatus;
}

export function showLoginView() {
  if (typeof document === "undefined") {
    return errResult(GEN_ERR);
  }

  const loginView = qs(APP_SELECTORS.LOGIN_VIEW);
  const appShell = qs(APP_SELECTORS.APP_SHELL);

  if (!loginView || !appShell) {
    return errResult(GEN_ERR);
  }

  loginView.classList.remove("hidden");
  appShell.classList.add("hidden");
  document.body.classList.remove("no-scroll");
  setUI("sidebarOpen", false);

  const loginForm = qs("#login-form");

  if (loginForm && typeof loginForm.reset === "function") {
    try {
      loginForm.reset();
    } catch {
      void 0;
    }
  }

  setTimeout(() => {
    try {
      const usernameEl = qs("#login-username");

      if (usernameEl && typeof usernameEl.focus === "function") {
        usernameEl.focus();
      }
    } catch {
      void 0;
    }
  }, 0);

  document.dispatchEvent(
    new CustomEvent(APP_EVENTS.VIEW_LOGIN, { detail: {} }),
  );

  return okResult({ view: "login" });
}

export function showAppView() {
  if (typeof document === "undefined") {
    return errResult(GEN_ERR);
  }

  const loginView = qs(APP_SELECTORS.LOGIN_VIEW);
  const appShell = qs(APP_SELECTORS.APP_SHELL);

  if (!loginView || !appShell) {
    return errResult(GEN_ERR);
  }

  loginView.classList.add("hidden");
  appShell.classList.remove("hidden");

  document.dispatchEvent(
    new CustomEvent(APP_EVENTS.VIEW_APP, { detail: {} }),
  );

  return okResult({ view: "app" });
}

export function handleLoginSuccess(user) {
  try {
    showAppView();
    navigate("dashboard", {}, { replace: true });

    if (typeof document !== "undefined") {
      document.dispatchEvent(
        new CustomEvent(APP_EVENTS.LOGIN_SUCCESS, {
          detail: { user },
        }),
      );
    }

    return okResult({ user });
  } catch {
    return errResult(GEN_ERR);
  }
}

export function handleLogout() {
  try {
    if (isAuthenticated()) {
      authLogout();
      return okResult(null);
    }

    showLoginView();

    if (typeof window !== "undefined" && window.location) {
      try {
        if (window.location.hash !== "#/login") {
          const target =
            window.location.pathname +
            window.location.search +
            "#/login";
          window.location.replace(target);
        }
      } catch {
        void 0;
      }
    }

    setUI("sidebarOpen", false);
    closeModal();

    if (typeof document !== "undefined") {
      document.dispatchEvent(
        new CustomEvent(APP_EVENTS.LOGOUT, { detail: {} }),
      );
    }

    return okResult(null);
  } catch {
    return errResult(GEN_ERR);
  }
}

export function handleRouteChange(context) {
  try {
    closeSidebar();

    const routeId =
      context && typeof context.route === "string"
        ? context.route
        : "";

    if (routeId !== "login" && !isAuthenticated()) {
      showLoginView();
    }

    if (routeId === "login" && isAuthenticated()) {
      showAppView();
    }

    return okResult(null);
  } catch {
    return errResult(GEN_ERR);
  }
}

export function openSidebar() {
  if (
    typeof window !== "undefined" &&
    typeof window.innerWidth === "number" &&
    window.innerWidth > 1024
  ) {
    return errResult(getAppMsg("SIDEBAR_DESKTOP_ONLY"));
  }

  if (typeof document === "undefined") {
    return errResult(GEN_ERR);
  }

  const sidebar = qs(APP_SELECTORS.APP_SIDEBAR);
  const backdrop = qs(APP_SELECTORS.SIDEBAR_BACKDROP);
  const toggle = qs(APP_SELECTORS.SIDEBAR_TOGGLE);

  if (!sidebar || !backdrop) {
    return errResult(GEN_ERR);
  }

  sidebar.classList.add("is-open");
  backdrop.classList.add("is-active");

  if (toggle && typeof toggle.setAttribute === "function") {
    toggle.setAttribute("aria-expanded", "true");
  }

  document.body.classList.add("no-scroll");
  setUI("sidebarOpen", true);

  return okResult({ open: true });
}

export function closeSidebar() {
  if (typeof document === "undefined") {
    return okResult({ open: false });
  }

  const sidebar = qs(APP_SELECTORS.APP_SIDEBAR);
  const backdrop = qs(APP_SELECTORS.SIDEBAR_BACKDROP);
  const toggle = qs(APP_SELECTORS.SIDEBAR_TOGGLE);

  if (sidebar) {
    sidebar.classList.remove("is-open");
  }

  if (backdrop) {
    backdrop.classList.remove("is-active");
  }

  if (toggle && typeof toggle.setAttribute === "function") {
    toggle.setAttribute("aria-expanded", "false");
  }

  if (!modalOpen) {
    document.body.classList.remove("no-scroll");
  }

  setUI("sidebarOpen", false);

  return okResult({ open: false });
}

export function toggleSidebar() {
  const isOpen = getUI("sidebarOpen") === true;

  if (isOpen) {
    return closeSidebar();
  }

  return openSidebar();
}

export function openModal(options) {
  if (typeof document === "undefined") {
    return errResult(GEN_ERR);
  }

  const safeOptions =
    options && typeof options === "object" ? options : {};

  const backdrop = qs(APP_SELECTORS.MODAL_BACKDROP);
  const titleEl = qs(APP_SELECTORS.MODAL_TITLE);
  const bodyEl = qs(APP_SELECTORS.MODAL_BODY);
  const footerEl = qs(APP_SELECTORS.MODAL_FOOTER);

  if (!backdrop || !titleEl || !bodyEl || !footerEl) {
    return errResult(GEN_ERR);
  }

  titleEl.textContent =
    typeof safeOptions.title === "string" ? safeOptions.title : "";

  clearChildren(bodyEl);
  clearChildren(footerEl);

  const body = safeOptions.body;

  if (body instanceof Node) {
    bodyEl.appendChild(body);
  } else if (typeof body === "string") {
    bodyEl.innerHTML = body;
  }

  const footer = safeOptions.footer;

  if (footer instanceof Node) {
    footerEl.appendChild(footer);
  } else if (typeof footer === "string") {
    footerEl.innerHTML = footer;
  }

  backdrop.classList.add("is-open");

  if (typeof backdrop.setAttribute === "function") {
    backdrop.setAttribute("aria-hidden", "false");
  }

  document.body.classList.add("no-scroll");
  modalOpen = true;

  setTimeout(() => {
    try {
      const closeBtn = qs(APP_SELECTORS.MODAL_CLOSE);

      if (closeBtn && typeof closeBtn.focus === "function") {
        closeBtn.focus();
      }
    } catch {
      void 0;
    }
  }, 0);

  document.dispatchEvent(
    new CustomEvent(APP_EVENTS.MODAL_OPEN, {
      detail: { options: safeOptions },
    }),
  );

  return okResult(null);
}

export function closeModal() {
  if (typeof document === "undefined") {
    return okResult(null);
  }

  const backdrop = qs(APP_SELECTORS.MODAL_BACKDROP);
  const bodyEl = qs(APP_SELECTORS.MODAL_BODY);
  const footerEl = qs(APP_SELECTORS.MODAL_FOOTER);

  if (!backdrop) {
    return okResult(null);
  }

  backdrop.classList.remove("is-open");

  if (typeof backdrop.setAttribute === "function") {
    backdrop.setAttribute("aria-hidden", "true");
  }

  if (bodyEl) {
    clearChildren(bodyEl);
  }

  if (footerEl) {
    clearChildren(footerEl);
  }

  modalOpen = false;

  if (getUI("sidebarOpen") !== true) {
    document.body.classList.remove("no-scroll");
  }

  document.dispatchEvent(
    new CustomEvent(APP_EVENTS.MODAL_CLOSE, { detail: {} }),
  );

  return okResult(null);
}

export function showToast(options) {
  if (typeof document === "undefined") {
    return errResult(GEN_ERR);
  }

  const safeOptions =
    options && typeof options === "object" ? options : {};

  const stack = qs(APP_SELECTORS.TOAST_STACK);

  if (!stack) {
    return errResult(GEN_ERR);
  }

  const allowedTypes = ["success", "warning", "danger", "info"];
  const type = allowedTypes.includes(safeOptions.type)
    ? safeOptions.type
    : "info";
  const message =
    typeof safeOptions.message === "string" ? safeOptions.message : "";
  const duration =
    typeof safeOptions.duration === "number"
      ? safeOptions.duration
      : 4000;

  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.id = `toast-${++toastIdCounter}`;

  if (typeof toast.setAttribute === "function") {
    toast.setAttribute("role", type === "danger" ? "alert" : "status");
  }

  const msgEl = document.createElement("span");
  msgEl.className = "toast-message";
  msgEl.textContent = message;

  const closeBtn = document.createElement("button");
  closeBtn.className = "toast-close";
  closeBtn.type = "button";
  closeBtn.textContent = "×";

  if (typeof closeBtn.setAttribute === "function") {
    closeBtn.setAttribute("aria-label", "Tutup notifikasi");
  }

  let timeoutId = null;

  const remove = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }

    if (toast.parentNode) {
      toast.parentNode.removeChild(toast);
    }
  };

  closeBtn.addEventListener("click", remove);

  toast.appendChild(msgEl);
  toast.appendChild(closeBtn);
  stack.appendChild(toast);

  if (duration > 0) {
    timeoutId = setTimeout(remove, duration);
  }

  document.dispatchEvent(
    new CustomEvent(APP_EVENTS.TOAST, {
      detail: { message, type },
    }),
  );

  return okResult({ id: toast.id });
}

function bindGlobalListeners() {
  if (typeof window !== "undefined") {
    boundListeners.push(on(window, "resize", handleResize));
    boundListeners.push(on(window, "error", handleGlobalError));
    boundListeners.push(
      on(window, "unhandledrejection", handleUnhandledRejection),
    );
  }

  if (typeof document !== "undefined") {
    boundListeners.push(on(document, "keydown", handleKeydown));

    const toggle = qs(APP_SELECTORS.SIDEBAR_TOGGLE);

    if (toggle) {
      boundListeners.push(on(toggle, "click", toggleSidebar));
    }

    const backdrop = qs(APP_SELECTORS.SIDEBAR_BACKDROP);

    if (backdrop) {
      boundListeners.push(on(backdrop, "click", closeSidebar));
    }

    const modalClose = qs(APP_SELECTORS.MODAL_CLOSE);

    if (modalClose) {
      boundListeners.push(on(modalClose, "click", closeModal));
    }

    const modalBackdrop = qs(APP_SELECTORS.MODAL_BACKDROP);

    if (modalBackdrop) {
      boundListeners.push(
        on(modalBackdrop, "click", handleModalBackdropClick),
      );
    }

    boundListeners.push(on(document, "sipantas:toast", handleToastEvent));
    boundListeners.push(on(document, "sipantas:modal", handleModalEvent));
    boundListeners.push(on(document, "sipantas:logout", handleLogout));
  }
}

function renderBootError(message) {
  if (typeof document === "undefined") {
    return okResult(null);
  }

  let bootEl = qs(APP_SELECTORS.BOOT_SCREEN);

  if (!bootEl) {
    bootEl = qs(APP_SELECTORS.LOGIN_VIEW);
  }

  if (!bootEl) {
    return errResult(GEN_ERR);
  }

  const msg =
    typeof message === "string" && message !== "" ? message : GEN_ERR;

  bootEl.classList.remove("hidden");
  clearChildren(bootEl);

  const wrapper = document.createElement("div");
  wrapper.className = "login-page";

  const shell = document.createElement("div");
  shell.className = "login-shell";

  const card = document.createElement("div");
  card.className = "login-card";

  const brand = document.createElement("div");
  brand.className = "login-brand";
  brand.textContent = (APP_INFO && APP_INFO.shortName) || "SIPANTAS";

  const alert = document.createElement("div");
  alert.className = "alert alert--danger";

  const msgEl = document.createElement("p");
  msgEl.className = "alert-message";
  msgEl.textContent = msg;

  alert.appendChild(msgEl);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn--primary btn--block";
  btn.textContent = "Muat Ulang";

  if (typeof btn.setAttribute === "function") {
    btn.setAttribute("data-action", "reload");
  }

  btn.addEventListener("click", () => {
    try {
      window.location.reload();
    } catch {
      void 0;
    }
  });

  card.appendChild(brand);
  card.appendChild(alert);
  card.appendChild(btn);
  shell.appendChild(card);
  wrapper.appendChild(shell);
  bootEl.appendChild(wrapper);

  return okResult(null);
}

function handleDomReady() {
  bootstrap();
  return okResult(null);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    on(document, "DOMContentLoaded", handleDomReady, { once: true });
  } else {
    handleDomReady();
  }
}
