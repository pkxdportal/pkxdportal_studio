// Draws one magazine page as plain HTML, 1080 x 1350.
// The same function is used for the editor, page thumbnails, preview and PNG export,
// so what you see is exactly what gets saved.
// Only CSS that html2canvas understands is used (backgrounds instead of <img>, no object-fit).
import { tableHtml, chartSvg, chartColors } from "./datavis.js";
import { HEADER_H, FOOTER_H, resolveColor, resolveFont, rubricOf, pageSize } from "./model.js";
import { decorUrl, DECOR_PATTERNS } from "./decor.js";
import { cachedAssetUrl, assetUrl, store } from "./store.js";

const assetMeta = new Map();
// Width and height of a prepared picture (used to size photo frames to the picture).
export const assetSize = id => assetMeta.get(id) || null;
const staticMeta = new Map();

// Pictures shipped with the site (Portal badge, watermark, avatar samples).
// Paths are relative to the site root; creative.html lives there too.
export function staticUrl(path) { return /^(https?:|data:|blob:)/.test(path) ? path : new URL(path, document.baseURI).href; }
function loadStaticMeta(path) {
  if (staticMeta.has(path)) return Promise.resolve();
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => { staticMeta.set(path, { width: img.naturalWidth, height: img.naturalHeight }); resolve(); };
    img.onerror = () => resolve();
    img.src = staticUrl(path);
  });
}

// Text along a circle (avatars): item.arc is the bend of the whole line in degrees, minus bends it down.
let ruler = null;
function arcText(text, item, theme) {
  ruler = ruler || document.createElement("canvas").getContext("2d");
  const line = item.uppercase ? text.toUpperCase() : text, letters = [...line];
  ruler.font = `${item.italic ? "italic " : ""}${item.weight} ${item.size}px "${resolveFont(item.font, theme)}"`;
  const gap = Number(item.letterSpacing) || 0;
  const ends = letters.map((_, i) => ruler.measureText(letters.slice(0, i + 1).join("")).width + gap * i);
  const total = ends[ends.length - 1] || 1, bend = item.arc * Math.PI / 180, radius = total / bend;
  return letters.map((letter, i) => {
    const middle = (ends[i] + (i ? ends[i - 1] + gap : 0)) / 2 - total / 2, angle = middle / radius;
    const x = item.w / 2 + Math.sin(angle) * radius, y = item.h / 2 + radius - Math.cos(angle) * radius;
    return `<span style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:0;height:0;transform:rotate(${(angle * 180 / Math.PI).toFixed(2)}deg)"><span style="position:absolute;left:${-item.size}px;top:${-item.size / 2}px;width:${item.size * 2}px;height:${item.size}px;line-height:${item.size}px;text-align:center;letter-spacing:0;white-space:pre">${esc(letter)}</span></span>`;
  }).join("");
}

// Ring frame for avatars: an SVG circle with a two-colour gradient.
function ringUrl(item, theme) {
  const t = Math.max(1, Math.min(45, (item.thickness ?? 46) / Math.max(1, item.w) * 100));
  const c1 = resolveColor(item.color, theme), c2 = resolveColor(item.color2 || item.color, theme);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><ellipse cx="50" cy="50" rx="${50 - t / 2}" ry="${50 - t / 2}" fill="none" stroke="url(#g)" stroke-width="${t}"/></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

// Loads URLs and sizes of every picture an issue uses. Call before rendering.
export async function prepareAssets(issue) {
  const ids = new Set(), statics = new Set();
  if (issue.theme?.bgImage?.assetId) ids.add(issue.theme.bgImage.assetId);
  if (issue.theme?.bgSrc) statics.add(issue.theme.bgSrc);
  for (const page of issue.pages) {
    if (page.background?.assetId) ids.add(page.background.assetId);
    for (const item of page.elements) { if (item.assetId) ids.add(item.assetId); else if (item.src) statics.add(item.src); }
  }
  await Promise.all([...[...ids].map(prepareAsset), ...[...statics].map(loadStaticMeta)]);
}
export async function prepareAsset(id) {
  if (!id || assetMeta.has(id)) return;
  const asset = await store.getAsset(id);
  if (!asset) return;
  assetMeta.set(id, { width: asset.width, height: asset.height });
  await assetUrl(id);
}

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad2 = n => String(n).padStart(2, "0");

export function fillPlaceholders(text, issue, pageIndex) {
  const page = issue.pages[pageIndex];
  const rubric = page ? rubricOf(issue, page) : null;
  return String(text ?? "")
    .replace(/\{magazine\}/g, issue.magazine || "")
    .replace(/\{subtitle\}/g, issue.subtitle || "")
    .replace(/\{number\}/g, issue.number ?? "")
    .replace(/\{date\}/g, issue.date || "")
    .replace(/\{title\}/g, issue.title || "")
    .replace(/\{page\}/g, pad2(pageIndex + 1))
    .replace(/\{pages\}/g, pad2(issue.pages.length))
    .replace(/\{rubric\}/g, rubric ? `${rubric.emoji} ${rubric.name}` : "");
}

function backgroundCss(issue, page) {
  const t = issue.theme, c = t.colors, bg = page.background || { mode: "theme" };
  if (bg.mode === "color") return `background:${resolveColor(bg.color || "@bg", t)};`;
  if (bg.mode === "gradient") return `background:linear-gradient(${bg.angle ?? 160}deg, ${resolveColor(bg.color || "@bg", t)}, ${resolveColor(bg.color2 || "@bg2", t)});`;
  return `background:radial-gradient(circle at 85% 8%, ${hexA(c.primary, 0.38)}, transparent 42%), radial-gradient(circle at 8% 92%, ${hexA(c.secondary, 0.42)}, transparent 46%), linear-gradient(165deg, ${c.bg}, ${c.bg2});`;
}

// Own background picture: the page's picture (background "Картинка") or the project's
// common picture (Оформление → Свой фон). Drawn as a layer so its visibility can be set.
const FITS = { cover: "center/cover", contain: "center/contain", stretch: "center/100% 100%" };
function bgImageLayer(issue, page) {
  const bg = page.background || {}, common = issue.theme.bgImage;
  let src = null;
  if (bg.mode === "image" && bg.assetId && cachedAssetUrl(bg.assetId)) src = { ...bg, url: cachedAssetUrl(bg.assetId), opacity: bg.opacity ?? 1, dim: bg.dim ?? 0.35 };
  else if (bg.mode !== "image" && common?.assetId && !page.hideBgImage && cachedAssetUrl(common.assetId)) src = { ...common, url: cachedAssetUrl(common.assetId), opacity: common.opacity ?? 0.5, dim: common.dim ?? 0 };
  // picture that belongs to the look itself (rules cards)
  if (!src && issue.theme.bgSrc && !["image", "color", "gradient"].includes(bg.mode)) return `<div class="pc-bgimage" style="position:absolute;inset:0;pointer-events:none;background:url('${staticUrl(issue.theme.bgSrc)}') center/cover no-repeat"></div>`;
  if (!src) return "";
  const opacity = Math.max(0, Math.min(1, Number(src.opacity)));
  const dim = Math.max(0, Math.min(0.9, Number(src.dim) || 0));
  // position and zoom in pixels (html2canvas draws "cover" + percent positions unreliably)
  let place = FITS[src.fit] || FITS.cover;
  const meta = assetMeta.get(src.assetId), size = issue.size || { w: 1080, h: 1350 };
  if (meta && src.fit !== "stretch") {
    const base = src.fit === "contain" ? Math.min(size.w / meta.width, size.h / meta.height) : Math.max(size.w / meta.width, size.h / meta.height);
    const scale = base * (src.zoom || 1);
    place = `${src.posX ?? 50}% ${src.posY ?? 50}% / ${Math.round(meta.width * scale)}px ${Math.round(meta.height * scale)}px`;
  }
  const blur = Math.max(0, Math.min(40, Number(src.blur) || 0));
  return `<div class="pc-bgimage" style="position:absolute;inset:0;pointer-events:none;background:url('${src.url}') ${place} no-repeat;opacity:${opacity}${blur ? `;filter:blur(${blur}px);transform:scale(${(1 + blur * 4 / Math.min(size.w, size.h)).toFixed(3)})` : ""}"></div>`
    + (dim ? `<div class="pc-bgimage" style="position:absolute;inset:0;pointer-events:none;background:rgba(0,0,0,${dim})"></div>` : "");
}

export function hexA(hex, alpha) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${alpha})`;
}

// Theme decoration: a few shapes scattered in fixed, page-dependent places.
function decorLayer(issue, pageIndex, page) {
  const set = DECOR_PATTERNS[issue.theme.decor] || [];
  if (!set.length || page.background?.mode === "image" || page.hideDecor) return "";
  const spots = [[905, 140, 120], [-30, 520, 150], [960, 760, 110], [40, 1160, 90], [520, 1240, 70], [760, 380, 60]];
  const colors = ["primary", "accent", "secondary"];
  return spots.map(([x, y, s], i) => {
    const key = set[(i + pageIndex) % set.length];
    const color = issue.theme.colors[colors[(i + pageIndex) % 3]];
    return `<div class="pc-bgdecor" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;background-image:url('${decorUrl(key, color)}');opacity:${0.1 + (i % 3) * 0.04};transform:rotate(${(i * 37 + pageIndex * 19) % 360}deg)"></div>`;
  }).join("");
}

function headerHtml(issue, page, pageIndex) {
  const t = issue.theme, rubric = rubricOf(issue, page);
  return `<div class="pc-header" style="height:${HEADER_H}px">
    <div class="pc-header-brand" style="font-family:'${t.fonts.heading}';color:${t.colors.text}"><span style="color:${t.colors.primary}">${esc(issue.magazine.split(" ")[0] || "")}</span> ${esc(issue.magazine.split(" ").slice(1).join(" "))}</div>
    <div class="pc-header-issue" style="color:${t.colors.muted};font-family:'${t.fonts.body}'">№ ${esc(issue.number)} · ${esc(issue.date)}</div>
    ${rubric ? `<div class="pc-header-rubric" style="background:${rubric.color};font-family:'${t.fonts.body}'">${esc(rubric.emoji)} ${esc(rubric.name)}</div>` : ""}
    <div class="pc-header-line" style="background:linear-gradient(90deg, ${t.colors.primary}, ${t.colors.secondary}, transparent)"></div>
  </div>`;
}
function footerHtml(issue, pageIndex) {
  const t = issue.theme;
  return `<div class="pc-footer" style="height:${FOOTER_H}px;font-family:'${t.fonts.body}'">
    <span style="color:${t.colors.muted}">t.me/pkxdportal</span>
    <span class="pc-footer-num" style="background:${t.colors.primary};color:#fff">${pad2(pageIndex + 1)} / ${pad2(issue.pages.length)}</span>
  </div>`;
}

function textCss(item, theme) {
  const color = resolveColor(item.color, theme);
  const bg = item.bg ? resolveColor(item.bg, theme) : "transparent";
  const shadows = [];
  if (item.stroke) { const c = resolveColor("@bg", theme); shadows.push(`-3px -3px 0 ${c}`, `3px -3px 0 ${c}`, `-3px 3px 0 ${c}`, `3px 3px 0 ${c}`); }
  if (item.glow) { const g = resolveColor(item.glow, theme), r = item.glowSize ?? 24; shadows.push(`0 0 ${r}px ${g}`, `0 0 ${r * 2}px ${g}`); }
  if (item.shadow) shadows.push("0 4px 18px rgba(0,0,0,.55)", "0 2px 4px rgba(0,0,0,.4)");
  const justify = { top: "flex-start", middle: "center", bottom: "flex-end" }[item.valign] || "flex-start";
  const border = item.borderWidth ? `border:${item.borderWidth}px solid ${resolveColor(item.borderColor, theme)};` : "";
  return `${border}color:${color};background:${bg};font-family:'${resolveFont(item.font, theme)}';font-size:${item.size}px;font-weight:${item.weight};line-height:${item.lineHeight};letter-spacing:${item.letterSpacing}px;text-align:${item.align};${item.uppercase ? "text-transform:uppercase;" : ""}${item.italic ? "font-style:italic;" : ""}padding:${item.padding}px ${item.padding ? item.padding * 1.6 : 0}px;border-radius:${item.radius}px;justify-content:${justify};${shadows.length ? `text-shadow:${shadows.join(",")};` : ""}`;
}

// CSS filters of a picture: colour correction and glow around its outline.
function imageFilter(item, theme) {
  const parts = [];
  if ((item.brightness ?? 100) !== 100) parts.push(`brightness(${item.brightness}%)`);
  if ((item.contrast ?? 100) !== 100) parts.push(`contrast(${item.contrast}%)`);
  if ((item.saturate ?? 100) !== 100) parts.push(`saturate(${item.saturate}%)`);
  if (item.hue) parts.push(`hue-rotate(${item.hue}deg)`);
  if (item.blur) parts.push(`blur(${item.blur}px)`);
  // sticker outline: the same shadow on four sides follows the shape of a transparent picture
  if (item.outline) { const c = resolveColor(item.outlineColor || "#ffffff", theme), o = item.outline; parts.push(`drop-shadow(${o}px 0 0 ${c})`, `drop-shadow(-${o}px 0 0 ${c})`, `drop-shadow(0 ${o}px 0 ${c})`, `drop-shadow(0 -${o}px 0 ${c})`); }
  if (item.glow) parts.push(`drop-shadow(0 0 ${item.glowSize ?? 30}px ${resolveColor(item.glow, theme)})`);
  return parts.length ? `filter:${parts.join(" ")};` : "";
}

function imageCss(item, theme) {
  const url = item.assetId ? cachedAssetUrl(item.assetId) : item.src ? staticUrl(item.src) : "";
  const border = item.borderWidth ? `border:${item.borderWidth}px solid ${resolveColor(item.borderColor, theme)};` : "";
  const shadow = item.shadow && !item.outline ? "box-shadow:0 18px 40px rgba(0,0,0,.35);" : "";
  let bgSize = item.fit === "contain" ? "contain" : "cover";
  const meta = item.assetId ? assetMeta.get(item.assetId) : staticMeta.get(item.src);
  if (meta) {
    const innerW = item.w - 2 * (item.borderWidth || 0), innerH = item.h - 2 * (item.borderWidth || 0);
    const base = item.fit === "contain" ? Math.min(innerW / meta.width, innerH / meta.height) : Math.max(innerW / meta.width, innerH / meta.height);
    const scale = base * (item.zoom || 1);
    bgSize = `${Math.round(meta.width * scale)}px ${Math.round(meta.height * scale)}px`;
  }
  const background = url ? `background:url('${url}') ${item.posX}% ${item.posY}% / ${bgSize} no-repeat;` : item.role === "character" ? "" : `background:${hexA(theme.colors.surface, 0.85)};`;
  return `${background}border-radius:${item.shape === "circle" || item.shape === true ? "50%" : item.radius + "px"};${border}${shadow}${imageFilter(item, theme)}`;
}

function elementHtml(item, issue, pageIndex, mode) {
  const theme = issue.theme;
  const base = `left:${item.x}px;top:${item.y}px;width:${item.w}px;height:${item.h}px;opacity:${item.opacity};${item.rot ? `transform:rotate(${item.rot}deg);` : ""}`;
  const attrs = `class="pc-el pc-${item.type}${item.locked ? " is-locked" : ""}" data-id="${item.id}"`;
  if (item.hidden) return mode === "edit" ? `<div ${attrs} style="${base};display:none"></div>` : "";
  switch (item.type) {
    case "text": {
      const content = mode === "edit" && item._editing ? esc(item.text) : esc(fillPlaceholders(item.text, issue, pageIndex));
      if (item.arc && !(mode === "edit" && item._editing)) return `<div ${attrs} style="${base}${textCss(item, theme)}">${arcText(fillPlaceholders(item.text, issue, pageIndex).replace(/\s+/g, " ").trim(), item, theme)}</div>`;
      // list: every line gets a coloured dot, wrapped lines keep the indent
      if (item.bullets && !(mode === "edit" && item._editing)) {
        const dot = Math.round(item.size / 4), indent = Math.round(item.size * 0.66), color = resolveColor(item.bullets, theme);
        const lines = content.split("\n").map(line => `<div style="position:relative;padding-left:${indent}px;margin-bottom:${item.lineGap ?? 5}px;min-height:${item.lineHeight}em">${line ? `<span style="position:absolute;left:0;top:${(item.size * item.lineHeight / 2 - dot * 0.75).toFixed(1)}px;width:${dot}px;height:${dot}px;border-radius:50%;background:${color}"></span>` : ""}${line}</div>`).join("");
        return `<div ${attrs} style="${base}${textCss(item, theme)}"><div class="pc-text-inner">${lines}</div></div>`;
      }
      return `<div ${attrs} style="${base}${textCss(item, theme)}"><div class="pc-text-inner">${content}</div></div>`;
    }
    case "image": {
      const empty = item.assetId ? !cachedAssetUrl(item.assetId) : !item.src;
      const hint = empty && mode !== "export" ? `<div class="pc-img-hint" style="color:${theme.colors.muted};border-color:${hexA(theme.colors.muted, 0.45)}${item.role === "character" ? ";background:rgba(15,14,23,.72);color:#ffffff" : ""}"><span>🖼️</span>${esc(item.placeholder)}</div>` : "";
      return `<div ${attrs} style="${base}${imageCss(item, theme)}">${hint}</div>`;
    }
    case "shape": {
      const fill = resolveColor(item.fill, theme);
      let bg = item.fill2 ? `linear-gradient(${item.angle}deg, ${fill}, ${resolveColor(item.fill2, theme)})` : fill;
      if (item.shape === "stripes") { const a = item.stripeWidth ?? 26, b = a + (item.stripeGap ?? 70); bg = `repeating-linear-gradient(${item.angle}deg, ${fill} 0px, ${fill} ${a}px, transparent ${a}px, transparent ${b}px)`; }
      if (item.shape === "vignette") bg = `radial-gradient(ellipse at center, transparent 48%, ${fill} 100%)`;
      const radius = item.shape === "circle" ? "50%" : item.shape === "pill" ? "9999px" : item.radius + "px";
      const border = item.borderWidth ? `border:${item.borderWidth}px solid ${resolveColor(item.borderColor, theme)};` : "";
      // coloured strip along the left side of a card
      const edge = item.edge ? `<div style="position:absolute;left:0;top:${item.edgeGap ?? 14}px;bottom:${item.edgeGap ?? 14}px;width:${item.edgeWidth ?? 5}px;border-radius:0 99px 99px 0;background:${resolveColor(item.edge, theme)}${item.edgeGlow ? `;box-shadow:0 0 18px ${resolveColor(item.edgeGlow, theme)}` : ""}"></div>` : "";
      return `<div ${attrs} style="${base}background:${bg};border-radius:${radius};${border}${item.edge ? "overflow:hidden;" : ""}">${edge}</div>`;
    }
    case "ring":
      return `<div ${attrs} style="${base}background:url('${ringUrl(item, theme)}') center/100% 100% no-repeat;${item.glow ? `filter:drop-shadow(0 0 ${item.glow}px ${resolveColor(item.color, theme)});` : ""}"></div>`;
    case "decor":
      return `<div ${attrs} style="${base}background:url('${decorUrl(item.decor, resolveColor(item.color, theme))}') center/contain no-repeat"></div>`;
    case "credit": {
      const empty = !item.nick && !item.gameId;
      if (empty && mode === "export") return "";
      const id = item.gameId ? `<span class="pc-credit-id" style="opacity:.8"> · ID ${esc(item.gameId)}</span>` : "";
      const nick = empty ? `<b style="opacity:.55">ник ${esc(item.label || "автора")}</b>` : `<b>${esc(item.nick)}</b>`;
      return `<div ${attrs} style="${base}"><div class="pc-pill" style="background:${resolveColor(item.bg, theme)};color:${resolveColor(item.textColor, theme)};font-family:'${theme.fonts.body}';font-size:${item.size}px;height:100%;border-radius:${item.h / 2}px"><span class="pc-credit-icon">✦</span><span class="pc-credit-text">${nick}${id}</span></div></div>`;
    }
    case "link": {
      const shortUrl = String(item.url || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
      return `<div ${attrs} style="${base}"><div class="pc-pill pc-link" style="background:${resolveColor(item.bg, theme)};color:${resolveColor(item.color, theme)};font-family:'${theme.fonts.body}';font-size:${item.size}px;height:100%;border-radius:${Math.min(item.h / 2, 40)}px"><b>${esc(item.label)}</b>${shortUrl ? `<small style="font-size:${Math.round(item.size * 0.62)}px">${esc(shortUrl)}</small>` : ""}</div></div>`;
    }
    case "rubric": {
      const page = issue.pages[pageIndex], rubric = page && rubricOf(issue, page);
      return `<div ${attrs} style="${base}"><div class="pc-pill" style="background:${rubric ? rubric.color : theme.colors.surface};color:#111;font-family:'${theme.fonts.body}';font-size:${item.size}px;height:100%;border-radius:${item.h / 2}px;justify-content:center"><b>${rubric ? esc(rubric.emoji + " " + rubric.name) : "Рубрика не выбрана"}</b></div></div>`;
    }
    case "video": {
      const empty = !item.videoId;
      const hint = empty && mode !== "export" ? `<div class="pc-img-hint" style="color:${theme.colors.muted};border-color:${hexA(theme.colors.muted, 0.45)}"><span>🎬</span>${esc(item.placeholder || "Перетащи сюда видео")}</div>` : "";
      const badge = !empty && mode !== "export" ? `<div class="pc-video-badge">▶</div>` : "";
      return `<div ${attrs} style="${base}${imageCss(item, theme)}">${hint}${badge}</div>`;
    }
    case "table": {
      const surface = resolveColor(item.cellBg || "@surface", theme);
      const colors = { text: resolveColor(item.color, theme), muted: theme.colors.muted, head: resolveColor(item.headBg || "@primary", theme), headText: resolveColor(item.headColor || "#ffffff", theme), cell: hexA(surface, 0.92), cellAlt: hexA(surface, 0.62), line: hexA(theme.colors.muted, 0.18) };
      return `<div ${attrs} style="${base}">${tableHtml(item, colors, theme.fonts.body)}</div>`;
    }
    case "chart": {
      const colors = { text: resolveColor(item.color, theme), muted: theme.colors.muted, bg: theme.colors.bg, line: hexA(theme.colors.muted, 0.35) };
      return `<div ${attrs} style="${base}">${chartSvg(item, colors, chartColors(theme), theme.fonts.body)}</div>`;
    }
    case "toc": {
      const rows = issue.pages.map((page, i) => ({ page, i })).filter(({ page }) => !["cover", "toc"].includes(page.template));
      const size = Math.max(18, Math.min(item.size, Math.floor(item.h / Math.max(1, rows.length) / 1.9)));
      const list = rows.map(({ page, i }) => {
        const rubric = rubricOf(issue, page);
        const title = page.title || firstHeading(page, issue, i) || (rubric ? rubric.name : "Страница");
        return `<div class="pc-toc-row" style="font-size:${size}px;border-color:${hexA(theme.colors.muted, 0.25)}"><span class="pc-toc-num" style="color:${theme.colors.primary};font-family:'${theme.fonts.heading}'">${pad2(i + 1)}</span><span class="pc-toc-title" style="color:${resolveColor(item.color, theme)}">${esc(title)}</span>${rubric ? `<span class="pc-toc-rubric" style="background:${rubric.color}">${esc(rubric.emoji)} ${esc(rubric.name)}</span>` : ""}</div>`;
      }).join("");
      return `<div ${attrs} style="${base}font-family:'${theme.fonts.body}'">${list || `<div style="color:${theme.colors.muted};font-size:30px">Добавь страницы, и они появятся здесь.</div>`}</div>`;
    }
    default:
      return "";
  }
}

function firstHeading(page, issue, index) {
  const item = page.elements.find(e => e.type === "text" && e.font === "heading" && !e.hidden);
  if (!item) return "";
  const text = fillPlaceholders(item.text, issue, index).replace(/\s+/g, " ").trim();
  return text.length > 48 ? text.slice(0, 46) + "…" : text;
}

const WATERMARK_ON_IMAGE = new Set(["spoiler", "rules", "chests", "post"]);

// mode: "edit" (editor canvas), "view" (thumbnails / preview), "export" (PNG)
export function renderPage(issue, pageIndex, mode = "view") {
  const page = issue.pages[pageIndex];
  const root = document.createElement("div");
  root.className = "pc-page pc-mode-" + mode;
  const size = pageSize(issue);
  root.style.cssText = `width:${size.w}px;height:${size.h}px;${backgroundCss(issue, page)}`;
  root.dataset.pageId = page.id;
  // spoiler, rules and chest cards keep the watermark on an own background picture too
  const watermark = issue.theme.watermark && !page.hideDecor && (page.background?.mode !== "image" || WATERMARK_ON_IMAGE.has(issue.tool))
    ? `<div class="pc-watermark" style="${issue.theme.watermarkTop ? "opacity:.05;" : ""}background-image:url('${staticUrl("assets/portal-watermark.webp?v=2")}')"></div>` : "";
  root.innerHTML = bgImageLayer(issue, page) + (issue.theme.watermarkTop ? "" : watermark) + decorLayer(issue, pageIndex, page)
    + page.elements.map(item => elementHtml(item, issue, pageIndex, mode)).join("")
    + (page.showHeader ? headerHtml(issue, page, pageIndex) : "")
    + (page.showFooter ? footerHtml(issue, pageIndex) : "")
    + (issue.theme.watermarkTop ? watermark : "")
    // rounded card corners with a thin light line
    + (issue.theme.corners ? `<div class="pc-bgimage" style="position:absolute;inset:0;pointer-events:none;border-radius:42px;border:1px solid rgba(255,255,255,.13);box-shadow:0 0 0 30px ${resolveColor(issue.theme.corners, issue.theme)}"></div>` : "");
  return root;
}

// Re-renders a single element in place (fast path while dragging or typing).
export function renderElementInto(container, item, issue, pageIndex) {
  const old = container.querySelector(`.pc-el[data-id="${item.id}"]`);
  const holder = document.createElement("div");
  holder.innerHTML = elementHtml(item, issue, pageIndex, "edit");
  const fresh = holder.firstElementChild;
  if (old && fresh) old.replaceWith(fresh);
  return fresh;
}

export function fontsOf(issue) {
  const set = new Set([issue.theme.fonts.heading, issue.theme.fonts.body]);
  for (const page of issue.pages) for (const item of page.elements) if (item.type === "text") set.add(resolveFont(item.font, issue.theme));
  return [...set];
}

export async function ensureFonts(issue) {
  if (!document.fonts?.load) return;
  const loads = [];
  for (const family of fontsOf(issue)) for (const weight of [400, 700, 800]) loads.push(document.fonts.load(`${weight} 40px "${family}"`, "АаZz0").catch(() => null));
  await Promise.race([Promise.all(loads), new Promise(r => setTimeout(r, 4000))]);
  await document.fonts.ready;
}
