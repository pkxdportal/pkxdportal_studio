// Small UI helpers shared by the home page and the editor.
import { withIcon, signIcon } from "./icons.js";
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "style") node.style.cssText = value;
    else if (key === "html") node.innerHTML = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else if (key === "dataset") Object.assign(node.dataset, value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  // the sign in front of a button label becomes an icon (icons.js)
  const hasIcon = tag === "button" || (tag === "a" && /\bpc-btn\b/.test(node.className));
  for (const child of children.flat().flatMap(c => hasIcon && typeof c === "string" ? withIcon(c) : [c])) if (child !== null && child !== undefined && child !== false) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}

// Display assets live outside the issue data, so older projects and exports stay unchanged.
export function themeCard(t, selected, onclick) {
  const { bg, bg2, primary, secondary, accent, text } = t.colors;
  const picture = h("img", { alt: "", draggable: "false",
    src: "assets/themes/" + t.id + ".webp",
    onerror: e => e.currentTarget.replaceWith(h("span", { class: "pc-theme-fallback" }, t.emoji)) });
  return h("button", {
    type: "button", class: "pc-theme-card" + (selected ? " on" : ""),
    dataset: { theme: t.id }, "aria-pressed": String(selected), onclick,
    style: `--t-bg:${bg};--t-sky:${bg2};--t-a:${primary};--t-b:${secondary};--t-c:${accent};color:${text}`
  },
    h("span", { class: "pc-theme-art", "aria-hidden": "true" }, picture),
    h("span", { class: "pc-theme-label" }, h("b", {}, t.name),
      h("i", { "aria-hidden": "true" }, ...[primary, secondary, accent].map(color => h("em", { style: "background:" + color }))),
    ),
    h("span", { class: "pc-theme-check", "aria-hidden": "true" }, signIcon("✓"))
  );
}

// Moves the tick without drawing the cards again: no flicker, and the keyboard focus stays where it was.
export function selectTheme(grid, id) {
  for (const card of $$(".pc-theme-card", grid)) {
    const on = card.dataset.theme === id;
    card.classList.toggle("on", on);
    card.setAttribute("aria-pressed", String(on));
  }
}

export const homeLogo = () => h("a", { class: "pc-home-brand", href: "index.html" }, h("img", { class: "pc-home-badge", src: "assets/portal-badge.png", alt: "" }), h("span", { class: "ui-logo" }, "PK XD ", h("span", {}, "PORTAL")));

let toastTimer = null;
export function toast(message, kind = "ok") {
  let box = document.getElementById("pcToast");
  if (!box) { box = h("div", { id: "pcToast", class: "pc-toast", role: "status", "aria-live": "polite" }); document.body.appendChild(box); }
  box.textContent = message;
  box.className = "pc-toast show " + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("show"), kind === "error" ? 5200 : 2600);
}

// A modal dialog. Resolves with the value passed to close(), or null when dismissed.
export function modal(title, build, { wide = false } = {}) {
  return new Promise(resolve => {
    const dialog = h("dialog", { class: "pc-modal" + (wide ? " wide" : "") });
    const close = value => { dialog.close(); dialog.remove(); resolve(value ?? null); };
    const body = h("div", { class: "pc-modal-body" });
    dialog.append(h("div", { class: "pc-modal-head" }, h("h2", {}, title), h("button", { class: "pc-icon-btn", type: "button", "aria-label": "Закрыть", onclick: () => close(null) }, "✕")), body);
    dialog.addEventListener("cancel", event => { event.preventDefault(); close(null); });
    document.body.appendChild(dialog);
    build(body, close);
    dialog.showModal();
  });
}

export async function confirmBox(text, okLabel = "Да", danger = false) {
  return modal("Подтверди", (body, close) => {
    body.append(h("p", {}, text), h("div", { class: "pc-row end" },
      h("button", { class: "pc-btn", type: "button", onclick: () => close(false) }, "Отмена"),
      h("button", { class: "pc-btn " + (danger ? "danger" : "primary"), type: "button", onclick: () => close(true), autofocus: true }, okLabel)));
  });
}

// iPhone/iPad (and Android) only know common extensions. A filter with an own extension such as
// ".pkxdp" makes the phone grey out the file in «Файлы», so it can't be picked at all. On phones the
// filter is dropped when it names any extension; the file is checked by its content after picking.
export const isPhoneLike = () => {
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
};

export function phoneSafeAccept(accept, phone = isPhoneLike()) {
  if (!accept || !phone) return accept;
  return accept.split(",").some(part => part.trim().startsWith(".")) ? "" : accept;
}

export function pickFile(accept = "image/*", multiple = false) {
  return new Promise(resolve => {
    const filter = phoneSafeAccept(accept);
    const input = h("input", { type: "file", style: "display:none", multiple });
    if (filter) input.accept = filter;
    input.addEventListener("change", () => { resolve(multiple ? [...input.files] : input.files[0] || null); input.remove(); });
    input.addEventListener("cancel", () => { resolve(multiple ? [] : null); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}

export function formatTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" }) + " " + d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " КБ";
  return (bytes / 1024 / 1024).toFixed(1).replace(".", ",") + " МБ";
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const area = h("textarea", { style: "position:fixed;left:-9999px" });
    area.value = text; document.body.appendChild(area); area.select();
    const ok = document.execCommand("copy"); area.remove(); return ok;
  }
}

// Renders a page and shrinks it to a box of the given width (for thumbnails).
export function scaledPage(pageNode, width, pageWidth = parseFloat(pageNode.style.width) || 1080, pageHeight = parseFloat(pageNode.style.height) || 1350) {
  const scale = width / pageWidth;
  const box = h("div", { class: "pc-thumb", style: `width:${width}px;height:${Math.round(pageHeight * scale)}px` });
  pageNode.style.transform = `scale(${scale})`;
  pageNode.style.transformOrigin = "0 0";
  box.appendChild(pageNode);
  return box;
}

// Right-click menu. items: [{ label, icon, hint, danger, disabled, action }] or "-" for a divider.
let openMenu = null;
export function closeContextMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } }
export function contextMenu(x, y, items) {
  closeContextMenu();
  const menu = h("div", { class: "pc-ctx", role: "menu" });
  for (const item of items) {
    if (!item) continue;
    if (item === "-") { if (menu.lastChild && !menu.lastChild.classList.contains("pc-ctx-sep")) menu.append(h("div", { class: "pc-ctx-sep" })); continue; }
    menu.append(h("button", { type: "button", role: "menuitem", class: item.danger ? "danger" : "", disabled: item.disabled, onclick: () => { closeContextMenu(); item.action(); } },
      h("span", { class: "pc-ctx-icon" }, signIcon(item.icon)), h("span", {}, item.label), item.hint ? h("kbd", {}, item.hint) : null));
  }
  if (menu.lastChild?.classList.contains("pc-ctx-sep")) menu.lastChild.remove();
  document.body.append(menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 6)) + "px";
  menu.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 6)) + "px";
  openMenu = menu;
  menu.querySelector("button:not([disabled])")?.focus();
  return menu;
}
document.addEventListener("pointerdown", e => { if (openMenu && !openMenu.contains(e.target)) closeContextMenu(); }, true);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeContextMenu(); }, true);
window.addEventListener("blur", closeContextMenu);
window.addEventListener("resize", closeContextMenu);
