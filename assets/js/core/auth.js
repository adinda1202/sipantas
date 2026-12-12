import { MESSAGES } from "../data/constants.js";
import { seedData } from "../data/seedData.js";
import { validateLogin } from "../utils/validator.js";
import { normalizeText, isEmpty, safeCall } from "../utils/helpers.js";
import {
  getSession,
  setSession,
  clearSession,
  isLoggedIn,
  patchSlice,
  STATE_SLICES,
} from "./state.js";
import {
  getSession as getPersistedSession,
  setSession as setPersistedSession,
  clearSession as clearPersistedSession,
} from "../services/storageService.js";

export const AUTH_EVENTS = Object.freeze({
  LOGIN_SUCCESS: "auth:login_success",
  LOGIN_FAILED: "auth:login_failed",
  LOGOUT: "auth:logout",
  RESTORED: "auth:restored",
  READY: "auth:ready",
});

export const AUTH_STATUS = Object.freeze({
  IDLE: "idle",
  RESTORING: "restoring",
  AUTHENTICATED: "authenticated",
  UNAUTHENTICATED: "unauthenticated",
});

export const AUTH_DEFAULTS = Object.freeze({
  DEFAULT_ROLE: "admin",
  LOGIN_FIELD: "username",
  PASSWORD_FIELD: "password",
});

let currentStatus = AUTH_STATUS.IDLE;
let loginSuccessCallback = null;
let logoutCallback = null;
let formRef = null;
let errorRef = null;
let submitRef = null;
let submitHandlerRef = null;

function errorResult(error) {
  return {
    ok: false,
    error: error || MESSAGES.GENERAL.ERROR,
    errors: {},
    data: null,
  };
}

function okResult(data) {
  return {
    ok: true,
    error: null,
    errors: {},
    data: data === undefined ? null : data,
  };
}

function handleLoginSubmit(event) {
  if (event && typeof event.preventDefault === "function") {
    event.preventDefault();
  }

  clearLoginError();

  const form = formRef;

  if (!form || !form.elements) {
    return;
  }

  const usernameField = form.elements[AUTH_DEFAULTS.LOGIN_FIELD];
  const passwordField = form.elements[AUTH_DEFAULTS.PASSWORD_FIELD];

  const username =
    usernameField && typeof usernameField.value === "string"
      ? usernameField.value
      : "";
  const password =
    passwordField && typeof passwordField.value === "string"
      ? passwordField.value
      : "";

  const result = login(username, password);

  if (!result.ok) {
    const fieldError =
      (result.errors && result.errors[AUTH_DEFAULTS.LOGIN_FIELD]) ||
      (result.errors && result.errors[AUTH_DEFAULTS.PASSWORD_FIELD]) ||
      "";

    showLoginError(fieldError !== "" ? fieldError : MESSAGES.AUTH.LOGIN_FAILED);
  }
}

export function initAuth(options) {
  try {
    const safeOptions = options && typeof options === "object" ? options : {};
    const autoRestore = safeOptions.autoRestore !== false;

    loginSuccessCallback =
      typeof safeOptions.onLoginSuccess === "function"
        ? safeOptions.onLoginSuccess
        : null;

    logoutCallback =
      typeof safeOptions.onLogout === "function"
        ? safeOptions.onLogout
        : null;

    currentStatus = AUTH_STATUS.RESTORING;

    if (autoRestore) {
      restoreSession();
    }

    bindLoginForm();

    const user = getCurrentUser();

    updateHeaderAvatar(user);

    currentStatus = isAuthenticated()
      ? AUTH_STATUS.AUTHENTICATED
      : AUTH_STATUS.UNAUTHENTICATED;

    return okResult({
      bound: true,
      restored: isAuthenticated(),
      user,
    });
  } catch {
    return errorResult(MESSAGES.GENERAL.ERROR);
  }
}

export function destroyAuth() {
  try {
    unbindLoginForm();
    loginSuccessCallback = null;
    logoutCallback = null;
    currentStatus = AUTH_STATUS.IDLE;
    return okResult(null);
  } catch {
    return errorResult(MESSAGES.GENERAL.ERROR);
  }
}

export function isAuthenticated() {
  return isLoggedIn();
}

export function getCurrentUser() {
  const session = getSession();

  if (!session || !session.user) {
    return null;
  }

  return session.user;
}

export function getAuthStatus() {
  return currentStatus;
}

export function hasRole(role) {
  if (typeof role !== "string" || role === "") {
    return false;
  }

  const user = getCurrentUser();

  if (!user) {
    return false;
  }

  return user.role === role;
}

export function isAdmin() {
  return hasRole(AUTH_DEFAULTS.DEFAULT_ROLE);
}

export function restoreSession() {
  try {
    currentStatus = AUTH_STATUS.RESTORING;

    const persisted = getPersistedSession();

    if (
      !persisted ||
      persisted.isLoggedIn !== true ||
      isEmpty(persisted.username)
    ) {
      clearSession();
      currentStatus = AUTH_STATUS.UNAUTHENTICATED;
      return okResult({ restored: false, user: null });
    }

    const akun = findAkunByUsername(persisted.username);

    if (!akun || akun.status !== "aktif") {
      clearPersistedSession();
      clearSession();
      currentStatus = AUTH_STATUS.UNAUTHENTICATED;
      return {
        ok: false,
        error: MESSAGES.AUTH.SESSION_INVALID,
        errors: {},
        data: { restored: false, user: null },
      };
    }

    const user = {
      username: akun.username,
      nama: akun.nama,
      role: akun.role,
    };

    setSession(user);

    if (typeof persisted.loginAt === "string" && persisted.loginAt !== "") {
      patchSlice(STATE_SLICES.SESSION, { loginAt: persisted.loginAt });
    }

    updateHeaderAvatar(user);

    currentStatus = AUTH_STATUS.AUTHENTICATED;

    return okResult({ restored: true, user });
  } catch {
    currentStatus = AUTH_STATUS.UNAUTHENTICATED;
    return {
      ok: false,
      error: MESSAGES.AUTH.SESSION_RESTORE_FAILED,
      errors: {},
      data: { restored: false, user: null },
    };
  }
}

export function login(username, password) {
  try {
    const validation = validateLogin(
      { username, password },
      { akun: seedData.akun },
    );

    if (!validation.valid) {
      return {
        ok: false,
        error: MESSAGES.AUTH.LOGIN_FAILED,
        errors: validation.errors,
        data: null,
      };
    }

    const akun = findAkunByUsername(username);

    if (!akun || akun.status !== "aktif" || akun.password !== password) {
      currentStatus = AUTH_STATUS.UNAUTHENTICATED;
      return {
        ok: false,
        error: MESSAGES.AUTH.LOGIN_FAILED,
        errors: {},
        data: null,
      };
    }

    const user = {
      username: akun.username,
      nama: akun.nama,
      role: akun.role,
    };

    setSession(user);

    const session = getSession();
    const loginAt =
      session && typeof session.loginAt === "string" ? session.loginAt : "";

    const persistResult = setPersistedSession({
      isLoggedIn: true,
      username: akun.username,
      loginAt,
    });

    if (!persistResult || persistResult.ok !== true) {
      clearSession();
      currentStatus = AUTH_STATUS.UNAUTHENTICATED;
      return {
        ok: false,
        error: MESSAGES.AUTH.PERSIST_FAILED,
        errors: {},
        data: null,
      };
    }

    updateHeaderAvatar(user);

    currentStatus = AUTH_STATUS.AUTHENTICATED;

    if (typeof loginSuccessCallback === "function") {
      safeCall(loginSuccessCallback, null, user);
    }

    return okResult({ user, loginAt });
  } catch {
    currentStatus = AUTH_STATUS.UNAUTHENTICATED;
    return errorResult(MESSAGES.GENERAL.ERROR);
  }
}

export function logout() {
  try {
    clearSession();
    clearPersistedSession();
    updateHeaderAvatar(null);
    currentStatus = AUTH_STATUS.UNAUTHENTICATED;

    if (typeof logoutCallback === "function") {
      safeCall(logoutCallback, null);
    }

    return okResult(null);
  } catch {
    return errorResult(MESSAGES.AUTH.LOGOUT_FAILED);
  }
}

export function bindLoginForm() {
  unbindLoginForm();

  if (typeof document === "undefined") {
    return errorResult(MESSAGES.AUTH.LOGIN_FORM_NOT_FOUND);
  }

  const form = document.getElementById("login-form");

  if (!form) {
    return errorResult(MESSAGES.AUTH.LOGIN_FORM_NOT_FOUND);
  }

  const errorEl = document.getElementById("login-error");
  const submitBtn = document.getElementById("login-submit");

  formRef = form;
  errorRef = errorEl;
  submitRef = submitBtn;
  submitHandlerRef = handleLoginSubmit;

  form.addEventListener("submit", submitHandlerRef);

  return okResult({ bound: true });
}

export function unbindLoginForm() {
  if (formRef && submitHandlerRef) {
    formRef.removeEventListener("submit", submitHandlerRef);
  }

  formRef = null;
  errorRef = null;
  submitRef = null;
  submitHandlerRef = null;

  return okResult(null);
}

export function showLoginError(message) {
  if (!errorRef && typeof document !== "undefined") {
    errorRef = document.getElementById("login-error");
  }

  if (!errorRef) {
    return okResult(null);
  }

  errorRef.textContent = typeof message === "string" ? message : "";
  errorRef.classList.remove("hidden");

  return okResult(null);
}

export function clearLoginError() {
  if (!errorRef && typeof document !== "undefined") {
    errorRef = document.getElementById("login-error");
  }

  if (!errorRef) {
    return okResult(null);
  }

  errorRef.textContent = "";
  errorRef.classList.add("hidden");

  return okResult(null);
}

export function updateHeaderAvatar(user) {
  if (typeof document === "undefined") {
    return errorResult(MESSAGES.GENERAL.ERROR);
  }

  const avatarEl = document.getElementById("header-avatar");

  if (!avatarEl) {
    return errorResult(MESSAGES.GENERAL.ERROR);
  }

  if (!user || isEmpty(user.nama)) {
    avatarEl.textContent = "A";
    return okResult(null);
  }

  const nama = String(user.nama).trim();
  const words = nama.split(/\s+/).filter((w) => w !== "");

  if (words.length === 0) {
    avatarEl.textContent = "A";
    return okResult(null);
  }

  let initials;

  if (words.length === 1) {
    initials = words[0].charAt(0).toUpperCase();
  } else {
    initials =
      words[0].charAt(0).toUpperCase() +
      words[words.length - 1].charAt(0).toUpperCase();
  }

  avatarEl.textContent = initials;

  return okResult(null);
}

export function findAkunByUsername(username) {
  if (typeof username !== "string" || username.trim() === "") {
    return null;
  }

  if (!seedData || !Array.isArray(seedData.akun)) {
    return null;
  }

  const needle = normalizeText(username);

  for (const akun of seedData.akun) {
    if (
      akun &&
      typeof akun.username === "string" &&
      normalizeText(akun.username) === needle
    ) {
      return akun;
    }
  }

  return null;
}

export function verifyCredentials(akun, password) {
  if (!akun || typeof akun !== "object") {
    return false;
  }

  if (typeof password !== "string") {
    return false;
  }

  return akun.password === password && akun.status === "aktif";
}