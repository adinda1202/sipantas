export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

export const rupiah = (value) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
}).format(Number(value) || 0);

export const dateText = (value) => {
  if (!value) return "-";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? esc(value) : new Intl.DateTimeFormat("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
  }).format(date);
};

export const todayISO = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export function notify(message, type = "success") {
  if (typeof document !== "undefined") {
    document.dispatchEvent(new CustomEvent("app:toast", {
      detail: { message: String(message || "Selesai"), type, duration: 3500 },
    }));
  }
}

export function pageHeader(title, subtitle, actions = "") {
  return `<div class="page__header"><div><h2 class="page__title">${esc(title)}</h2><p class="page__subtitle">${esc(subtitle || "")}</p></div><div class="page__actions">${actions}</div></div>`;
}

export function card(title, body, actions = "") {
  return `<section class="card"><div class="card-header"><div><h3 class="card-title">${esc(title)}</h3></div>${actions ? `<div class="card-actions">${actions}</div>` : ""}</div><div class="card-body">${body}</div></section>`;
}

export function stat(label, value, note = "") {
  return `<article class="stat-card"><div class="stat-label">${esc(label)}</div><div class="stat-value">${esc(value)}</div>${note ? `<div class="stat-foot">${esc(note)}</div>` : ""}</article>`;
}

export function table(headers, rows, emptyText = "Belum ada data.") {
  return `<div class="table-wrap"><table class="table table--striped"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.join("") : `<tr><td class="table-empty" colspan="${headers.length}">${esc(emptyText)}</td></tr>`}</tbody></table></div>`;
}

export function badge(status) {
  const value = String(status || "").toLowerCase();
  const tone = value === "aktif" || value === "turun" ? "success" : value === "naik" ? "danger" : value === "tetap" ? "neutral" : "warning";
  return `<span class="badge badge--${tone}">${esc(status || "-")}</span>`;
}

export function textField(label, name, value = "", options = {}) {
  const type = options.type || "text";
  const required = options.required === false ? "" : "required";
  const placeholder = options.placeholder ? `placeholder="${esc(options.placeholder)}"` : "";
  const min = options.min !== undefined ? `min="${esc(options.min)}"` : "";
  const max = options.max !== undefined ? `max="${esc(options.max)}"` : "";
  const step = options.step !== undefined ? `step="${esc(options.step)}"` : "";
  return `<div class="form-group"><label class="form-label" for="field-${esc(name)}">${esc(label)}</label><input class="input" id="field-${esc(name)}" name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${required} ${placeholder} ${min} ${max} ${step}></div>`;
}

export function selectField(label, name, options, value = "", emptyLabel = "Pilih...") {
  return `<div class="form-group"><label class="form-label" for="field-${esc(name)}">${esc(label)}</label><select class="select" id="field-${esc(name)}" name="${esc(name)}" required><option value="">${esc(emptyLabel)}</option>${options.map((item) => `<option value="${esc(item.value)}" ${String(item.value) === String(value) ? "selected" : ""}>${esc(item.label)}</option>`).join("")}</select></div>`;
}

export function toolbar(searchPlaceholder = "Cari data...") {
  return `<div class="filter-bar"><div class="filter-item"><input class="input" type="search" name="keyword" data-filter-keyword placeholder="${esc(searchPlaceholder)}"></div></div>`;
}

export function resultMessage(result, fallback = "Operasi gagal.") {
  if (result && result.ok) return result.data || null;
  const errors = result && result.errors ? Object.values(result.errors).filter(Boolean) : [];
  notify(errors[0] || (result && result.error) || fallback, "danger");
  return null;
}

export function bindRoot(root, event, handler) {
  root.addEventListener(event, handler);
  return () => root.removeEventListener(event, handler);
}

export function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function emptyState(message) {
  return `<div class="empty-state"><div class="empty-state-title">${esc(message)}</div></div>`;
}
