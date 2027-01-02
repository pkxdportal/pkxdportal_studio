// Export: PNG pages, ZIP archives, project files and the authors list.
import { creditsText, clone, pageSize } from "./model.js";
import { toolOf } from "./tools.js";
import { renderPage, prepareAssets, ensureFonts, fontsOf } from "./render.js";
import { store, cachedAssetUrl } from "./store.js";
import { writePackage } from "../../bridge/format.js";
import { fileSlug } from "../../bridge/names.js";
import { spoilerPost } from "./spoiler-post.js";
import { videoFilesOf, hasVideo, canRecordVideo, recordPageVideo } from "./video.js";

/* ---------- tiny ZIP (no compression: PNG/WebP are already compressed) ---------- */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  return table;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function dosTime(date = new Date()) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  };
}

// files: [{ name, data: Uint8Array | Blob | string }]
export async function makeZip(files) {
  const encoder = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  const { time, date } = dosTime();
  for (const file of files) {
    const data = typeof file.data === "string" ? encoder.encode(file.data) : file.data instanceof Blob ? new Uint8Array(await file.data.arrayBuffer()) : file.data;
    const name = encoder.encode(file.name);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true); local.setUint16(10, time, true); local.setUint16(12, date, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true); entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true); entry.setUint16(12, time, true); entry.setUint16(14, date, true);
    entry.setUint32(16, crc, true); entry.setUint32(20, data.length, true); entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true); entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
}

export function download(blob, filename) {
  // inside Telegram downloads do not work: pwa.js offers «Поделиться» or the browser
  if (window.PKXDApp?.inTelegram) { window.PKXDApp.saveFile(blob, filename); return; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function safeName(text) {
  return fileSlug(text, "vypusk");
}
const FILE_PREFIX = { magazine: "portal-creative", rules: "pkxd-pravila", chests: "pkxd-sunduki", avatar: "pkxd-avatarka", spoiler: "pkxd-spoilery", post: "pkxd-post" };
export function issueBaseName(issue) {
  const tool = toolOf(issue).id;
  const tail = tool === "magazine" ? String(issue.number) : issue.title || issue.date || "";
  return `${FILE_PREFIX[tool]}-${safeName(tail) || "1"}`;
}

/* ---------- PNG ---------- */
let stage = null;
function exportStage() {
  if (stage) return stage;
  stage = document.createElement("div");
  stage.setAttribute("aria-hidden", "true");
  stage.style.cssText = `position:fixed;left:-5000px;top:0;width:2000px;height:2000px;overflow:hidden;pointer-events:none;z-index:-1`;
  document.body.appendChild(stage);
  return stage;
}

// PNG of one page. The browser itself draws the page (SVG foreignObject), so the picture
// matches the editor exactly. Pictures and fonts are embedded into the page first.
// If that fails (very old browser), html2canvas is used as a backup.
export async function renderPagePng(issue, pageIndex) {
  await prepareAssets(issue);
  await ensureFonts(issue);
  try {
    return await nativePng(issue, pageIndex);
  } catch (err) {
    console.warn("Native export failed, using html2canvas", err);
    return html2canvasPng(issue, pageIndex);
  }
}

const dataUrlCache = new Map();
const blobToDataUrl = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});
async function assetDataUrl(id) {
  if (!dataUrlCache.has(id)) {
    const asset = await store.getAsset(id);
    dataUrlCache.set(id, asset ? await blobToDataUrl(asset.blob) : "");
  }
  return dataUrlCache.get(id);
}

// Styles of the magazine page (rules from creative.css), read once.
let pageCss = null;
function pageStyles() {
  if (pageCss !== null) return pageCss;
  const parts = [];
  for (const sheet of document.styleSheets) {
    if (!sheet.href || !sheet.href.includes("creative.css")) continue;
    try { for (const rule of sheet.cssRules) if (rule.type === 1 && /\.pc-(page|el|text|image|img|pill|credit|link|toc|header|footer|bgdecor|bgimage|watermark)/.test(rule.selectorText)) parts.push(rule.cssText); } catch { /* not readable */ }
  }
  pageCss = parts.join("\n");
  return pageCss;
}

// Google Fonts used by the page, embedded as data URLs (latin + cyrillic only), cached.
let fontSheet = null;
const fontFaceCache = new Map();
async function fontFaces(families) {
  if (fontSheet === null) {
    const link = [...document.querySelectorAll('link[rel="stylesheet"]')].find(l => l.href.includes("fonts.googleapis.com"));
    fontSheet = link ? await fetch(link.href).then(r => r.ok ? r.text() : "").catch(() => "") : "";
  }
  const out = [];
  const blocks = fontSheet.split(/(?=\/\*[^*]*\*\/\s*@font-face)/);
  for (const block of blocks) {
    const subset = /\/\*\s*([\w-]+)\s*\*\//.exec(block)?.[1];
    const family = /font-family:\s*'([^']+)'/.exec(block)?.[1];
    if (!family || !families.includes(family) || !["latin", "cyrillic"].includes(subset)) continue;
    const face = block.slice(block.indexOf("@font-face"));
    const url = /url\(([^)]+)\)/.exec(face)?.[1];
    if (!url) continue;
    if (!fontFaceCache.has(url)) {
      fontFaceCache.set(url, fetch(url).then(r => r.ok ? r.blob() : null).then(b => b ? blobToDataUrl(b) : "").catch(() => ""));
    }
    const data = await fontFaceCache.get(url);
    if (data) out.push(face.replace(url, `"${data}"`));
  }
  return out.join("\n");
}

const xmlText = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Site pictures (badge, watermark, samples) must be embedded too, the SVG image cannot load them.
const staticCache = new Map();
async function inlineSiteUrls(markup) {
  const base = location.href.split("#")[0].replace(/[^/]*$/, "");
  const urls = new Set();
  for (const m of markup.matchAll(/url\((?:&quot;|'|")?([^'")&]+)/g)) if (m[1].startsWith(base)) urls.add(m[1]);
  for (const url of urls) {
    if (!staticCache.has(url)) staticCache.set(url, fetch(url).then(r => r.ok ? r.blob() : null).then(b => b ? blobToDataUrl(b) : "").catch(() => ""));
    const data = await staticCache.get(url);
    if (data) markup = markup.split(url).join(data);
  }
  return markup;
}

const IS_WEBKIT = typeof navigator !== "undefined" && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
  (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|OPR|Android/.test(navigator.userAgent)));
async function nativePng(issue, pageIndex) {
  const { w: PAGE_W, h: PAGE_H } = pageSize(issue);
  const page = renderPage(issue, pageIndex, "export");
  // swap temporary blob: links for embedded pictures
  let markup = new XMLSerializer().serializeToString(page);
  const ids = new Set();
  if (issue.theme?.bgImage?.assetId) ids.add(issue.theme.bgImage.assetId);
  for (const p of issue.pages) {
    if (p.background?.assetId) ids.add(p.background.assetId);
    for (const item of p.elements) if (item.assetId) ids.add(item.assetId);
  }
  for (const id of ids) {
    const blobUrl = cachedAssetUrl(id);
    if (blobUrl && markup.includes(blobUrl)) markup = markup.split(blobUrl).join(await assetDataUrl(id));
  }
  markup = await inlineSiteUrls(markup);
  const css = (await fontFaces(fontsOf(issue))) + "\n" + pageStyles();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_W}" height="${PAGE_H}"><foreignObject x="0" y="0" width="${PAGE_W}" height="${PAGE_H}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${PAGE_W}px;height:${PAGE_H}px"><style>${xmlText(css)}</style>${markup}</div></foreignObject></svg>`;
  // a data: link (not blob:) keeps the canvas exportable in Chrome
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  {
    const img = new Image();
    img.decoding = "sync";
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error("SVG did not load")); img.src = url; });
    await img.decode?.().catch(() => {});
    // give embedded fonts and pictures a moment to settle
    await new Promise(r => setTimeout(r, 150));
    const canvas = document.createElement("canvas");
    canvas.width = PAGE_W; canvas.height = PAGE_H;
    const ctx = canvas.getContext("2d");
    // Safari and every browser on iPhone (also Telegram there) load the pictures inside such an SVG only
    // after the first drawing: the first PNG came out without the photos. Draw again until they are there.
    const rounds = IS_WEBKIT ? 4 : 1;
    for (let i = 0; i < rounds; i++) {
      ctx.clearRect(0, 0, PAGE_W, PAGE_H);
      ctx.drawImage(img, 0, 0, PAGE_W, PAGE_H);
      if (i < rounds - 1) await new Promise(r => setTimeout(r, 250));
    }
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Не удалось создать PNG.")), "image/png"));
  }
}

async function html2canvasPng(issue, pageIndex) {
  const { w: PAGE_W, h: PAGE_H } = pageSize(issue);
  if (typeof window.html2canvas !== "function") throw new Error("Не загрузилась библиотека для картинок (html2canvas). Обнови страницу.");
  const holder = exportStage();
  holder.innerHTML = "";
  const page = renderPage(issue, pageIndex, "export");
  page.classList.add("pc-h2c");
  holder.appendChild(page);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const canvas = await window.html2canvas(page, { width: PAGE_W, height: PAGE_H, scale: 1, backgroundColor: null, useCORS: true, logging: false, windowWidth: PAGE_W, windowHeight: PAGE_H, scrollX: 0, scrollY: 0 });
  holder.innerHTML = "";
  const out = canvas.width === PAGE_W && canvas.height === PAGE_H ? canvas : resize(canvas, PAGE_W, PAGE_H);
  return new Promise((resolve, reject) => out.toBlob(blob => blob ? resolve(blob) : reject(new Error("Не удалось создать PNG.")), "image/png"));
}
function resize(canvas, PAGE_W, PAGE_H) {
  const out = document.createElement("canvas");
  out.width = PAGE_W; out.height = PAGE_H;
  out.getContext("2d").drawImage(canvas, 0, 0, PAGE_W, PAGE_H);
  return out;
}

export function pageFileName(issue, index) {
  return `${issueBaseName(issue)}-${String(index + 1).padStart(2, "0")}.png`;
}

export async function exportAllPages(issue, onProgress = () => {}) {
  const files = [];
  for (let i = 0; i < issue.pages.length; i++) {
    onProgress(i, issue.pages.length);
    files.push({ name: pageFileName(issue, i), data: await renderPagePng(issue, i) });
  }
  onProgress(issue.pages.length, issue.pages.length);
  return files;
}

// Whole issue for publishing: all PNG pages + text with authors and links.
// Pages with a video become ready video cards (the clip plays inside its frame) instead of PNG.
// onRecord(pageIndex, seconds, total) shows the recording; signal stops it.
export async function exportIssueZip(issue, onProgress, { onRecord = () => {}, signal = null } = {}) {
  const files = await exportAllPages(issue, onProgress);
  const canRecord = canRecordVideo();
  let recorded = 0;
  if (canRecord) for (let i = 0; i < issue.pages.length; i++) {
    if (!hasVideo(issue.pages[i])) continue;
    const { blob, ext } = await recordPageVideo(issue, i, { signal, onProgress: (t, total, note) => onRecord(i, t, total, note) });
    const name = pageFileName(issue, i);
    const at = files.findIndex(f => f.name === name);
    files.splice(at, 1, { name: name.replace(/\.png$/i, "." + ext), data: blob });
    recorded++;
  }
  if (toolOf(issue).features.credits) files.push({ name: "avtory-i-ssylki.txt", data: creditsText(issue) });
  if (toolOf(issue).features.postText) {
    const post = spoilerPost(issue);
    files.push({ name: "tekst-posta.txt", data: post.plain }, { name: "tekst-posta-telegram-html.txt", data: post.html });
  }
  // a browser that cannot record: the original videos go next to the pictures
  if (!canRecord) files.push(...await videoFilesOf(issue, issueBaseName(issue)));
  return makeZip(files);
}

/* ---------- project files (for editing later or on another computer) ---------- */
function assetIdsOf(value, ids = new Set()) {
  if (!value || typeof value !== "object") return ids;
  if (typeof value.assetId === "string") ids.add(value.assetId);
  if (typeof value.originalAssetId === "string") ids.add(value.originalAssetId);
  if (typeof value.videoId === "string") ids.add(value.videoId);
  for (const child of Object.values(value)) assetIdsOf(child, ids);
  return ids;
}

// Project file in the common Studio format (.pkxdp, see bridge/format.js). Import goes through
// AI section (bridge/ui.js -> bridge-adapter.js), which also reads the old project ZIP (project.json + images/).
export async function exportPackage(issue) {
  const data = clone(issue);
  const assets = [];
  for (const id of assetIdsOf(data)) {
    const asset = await store.getAsset(id);
    if (asset) assets.push({ id, blob: asset.blob, mime: asset.type || asset.blob.type, name: asset.name });
  }
  let preview = null;
  try { if (issue.pages.length) preview = await renderPagePng(issue, 0); } catch { /* preview is optional */ }
  return writePackage({ type: "creative-issue", title: issue.title || (issue.number ? "№ " + issue.number : ""), project: data, assets, preview });
}
