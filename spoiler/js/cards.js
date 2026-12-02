// Picture cards of a spoiler post (for the "visual" styles): a cover + one card per news.
// Drawn on a canvas, so the PNG looks exactly the same in every browser.
import { assetUrl, db } from "../../bridge/storage.js";

export const CARD_THEMES = {
  portal: { name: "Портал", bg: "#1a0b2e", bg2: "#3a1452", primary: "#ff5cc8", accent: "#ffe36a", text: "#ffffff", muted: "#e2cdf5" },
  ice: { name: "Лёд", bg: "#071a33", bg2: "#123c66", primary: "#4fc3ff", accent: "#b5f4ff", text: "#ffffff", muted: "#cde8ff" },
  fire: { name: "Огонь", bg: "#1e0a0a", bg2: "#4a1410", primary: "#ff6a3d", accent: "#ffd166", text: "#ffffff", muted: "#ffd9c8" },
  neon: { name: "Неон", bg: "#04130d", bg2: "#0b3324", primary: "#39ff88", accent: "#f7ff4a", text: "#ffffff", muted: "#c8ffe3" },
  newyear: { name: "Новогоднее", bg: "#0b1d3a", bg2: "#123a6b", primary: "#ff3b5c", accent: "#ffe27a", text: "#ffffff", muted: "#bcd6ff" },
  light: { name: "Светлое", bg: "#fff5fb", bg2: "#e9e0ff", primary: "#b0279a", accent: "#6b4de6", text: "#1d1230", muted: "#5d4d78" }
};

const HEAD = '"Russo One", "Exo 2", sans-serif';
const BODY = '"Rubik", "Segoe UI", sans-serif';

async function loadImage(src) {
  const img = new Image();
  img.decoding = "async";
  await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = src; });
  return img;
}

async function imageOf(assetId) {
  const asset = assetId ? await db.getAsset(assetId) : null;
  if (!asset || !/^image\//.test(asset.mime)) return null;
  try { return await loadImage(await assetUrl(assetId)); } catch { return null; }
}

function wrap(ctx, text, maxWidth) {
  const out = [];
  for (const paragraph of String(text || "").split(/\n+/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { out.push(line); line = word; }
      else line = test;
    }
    if (line) out.push(line);
  }
  return out;
}

// Draws text that shrinks until it fits maxLines.
function fitText(ctx, text, { x, y, width, size, minSize = 26, maxLines, font, color, align = "left", lineHeight = 1.18 }) {
  let lines;
  for (;;) {
    ctx.font = `${size}px ${font}`;
    lines = wrap(ctx, text, width);
    if (lines.length <= maxLines || size <= minSize) break;
    size -= 4;
  }
  if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "") + "…"; }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  const ax = align === "center" ? x + width / 2 : x;
  lines.forEach((line, i) => ctx.fillText(line, ax, y + i * size * lineHeight));
  return y + lines.length * size * lineHeight;
}

function cover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale, sh = h / scale;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function background(ctx, W, H, t) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, t.bg2); g.addColorStop(1, t.bg);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.1, 10, W * 0.85, H * 0.1, W * 0.7);
  glow.addColorStop(0, t.primary + "55"); glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
}

let badge = null;
async function footer(ctx, W, H, t, label) {
  if (badge === null) badge = await loadImage("assets/portal-badge.png").catch(() => false);
  const y = H - 92;
  if (badge) ctx.drawImage(badge, 56, y, 52, 52);
  ctx.font = `30px ${HEAD}`; ctx.fillStyle = t.text; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("PK XD PORTAL", badge ? 124 : 56, y + 27);
  if (label) { ctx.textAlign = "right"; ctx.font = `26px ${BODY}`; ctx.fillStyle = t.muted; ctx.fillText(label, W - 56, y + 27); }
}

async function ensureFonts() {
  try { await Promise.all([document.fonts.load(`64px "Russo One"`, "АБВ"), document.fonts.load(`38px "Rubik"`, "АБВ")]); } catch { /* fonts are optional */ }
}

export function cardList(project) {
  const cards = [{ kind: "cover" }];
  project.blocks.forEach((block, index) => { if (block.kind === "news" && (block.title || block.text)) cards.push({ kind: "news", index }); });
  return cards;
}

export async function renderCard(project, style, card) {
  await ensureFonts();
  const [W, H] = String(style.visual.size || "1080x1350").split("x").map(Number);
  const t = CARD_THEMES[style.visual.theme] || CARD_THEMES.portal;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  background(ctx, W, H, t);
  const pad = 64;

  if (card.kind === "cover") {
    const firstImage = project.blocks.flatMap(b => b.media || []).map(m => m.asset)[0];
    const img = await imageOf(firstImage);
    if (img) {
      cover(ctx, img, 0, 0, W, H);
      const shade = ctx.createLinearGradient(0, H * 0.25, 0, H);
      shade.addColorStop(0, "rgba(0,0,0,0.05)"); shade.addColorStop(1, "rgba(0,0,0,0.85)");
      ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = t.primary; roundRect(ctx, pad, pad, 300, 64, 32); ctx.fill();
    ctx.font = `30px ${HEAD}`; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("СПОЙЛЕРЫ", pad + 150, pad + 33);
    const title = (project.emoji ? project.emoji + " " : "") + (project.title || "Спойлеры");
    ctx.font = `92px ${HEAD}`;
    const lines = Math.min(4, wrap(ctx, title.toLocaleUpperCase("ru"), W - pad * 2).length);
    const top = H - 150 - lines * 92 * 1.12 - (project.subtitle ? 70 : 0);
    const end = fitText(ctx, title.toLocaleUpperCase("ru"), { x: pad, y: top, width: W - pad * 2, size: 92, maxLines: 4, font: HEAD, color: img ? "#fff" : t.text, lineHeight: 1.12 });
    if (project.subtitle) fitText(ctx, project.subtitle, { x: pad, y: end + 14, width: W - pad * 2, size: 40, maxLines: 2, font: BODY, color: img ? "#f1e9ff" : t.muted });
    await footer(ctx, W, H, img ? { ...t, text: "#fff", muted: "#eee" } : t, "");
  } else {
    const block = project.blocks[card.index];
    const img = await imageOf((block.media || []).map(m => m.asset)[0]);
    let y = pad;
    if (img) {
      const ih = Math.round(H * 0.5);
      ctx.save(); roundRect(ctx, pad, y, W - pad * 2, ih, 36); ctx.clip(); cover(ctx, img, pad, y, W - pad * 2, ih); ctx.restore();
      y += ih + 44;
    } else y += 80;
    if (block.status && block.status !== "confirmed") {
      const label = style.labels[block.status] || "";
      ctx.font = `28px ${BODY}`;
      const w = ctx.measureText(label).width + 44;
      ctx.fillStyle = t.accent; roundRect(ctx, pad, y, w, 52, 26); ctx.fill();
      ctx.fillStyle = "#1a1020"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(label, pad + 22, y + 27);
      y += 74;
    }
    const title = (style.blocks.emoji && block.emoji ? block.emoji + " " : "") + (style.blocks.titleCase === "upper" ? String(block.title).toLocaleUpperCase("ru") : block.title);
    y = fitText(ctx, title, { x: pad, y, width: W - pad * 2, size: img ? 64 : 84, maxLines: 3, font: HEAD, color: t.primary });
    const room = H - 130 - (y + 24);
    const size = img ? 38 : 46;
    fitText(ctx, block.text, { x: pad, y: y + 24, width: W - pad * 2, size, minSize: 28, maxLines: Math.max(1, Math.floor(room / (size * 1.3))), font: BODY, color: t.text, lineHeight: 1.3 });
    await footer(ctx, W, H, t, project.title ? (project.title.length > 34 ? project.title.slice(0, 33) + "…" : project.title) : "");
  }
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("Не удалось создать PNG")), "image/png"));
}
