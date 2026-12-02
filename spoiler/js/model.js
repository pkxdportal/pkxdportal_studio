// Spoiler project in the browser: content (same fields as the AI file) + a few service fields.
import { SCHEMA, BLOCK } from "../../bridge/types/spoiler.js";

export const SERVICE_KEYS = ["id", "type", "createdAt", "updatedAt", "styleId", "missing", "origin"];
export const CONTENT_KEYS = Object.keys(SCHEMA);

export const BLOCK_KINDS = {
  news: { label: "Новость", icon: "📰", hasTitle: true, hasEmoji: true },
  heading: { label: "Заголовок раздела", icon: "🔠", hasTitle: true, hasEmoji: true },
  text: { label: "Текст", icon: "📝" },
  quote: { label: "Цитата", icon: "💬" },
  media: { label: "Фото / видео", icon: "🖼" },
  link: { label: "Ссылка", icon: "🔗", hasTitle: true, hasEmoji: true },
  divider: { label: "Разделитель", icon: "➖" }
};

export const STATUS = { confirmed: "✅ Подтверждено", rumor: "⚠️ Слух", teaser: "👀 Намёк" };

export function blockId() {
  const r = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  return "b" + Date.now().toString(36).slice(-4) + r.slice(0, 4);
}

export function newBlock(kind = "news", from = {}) {
  const block = { id: blockId(), kind };
  const keep = (key, fallback = "") => { block[key] = from[key] ?? fallback; };
  const fields = BLOCK.variants[kind].fields;
  for (const key of Object.keys(fields)) {
    if (key === "media") keep("media", []);
    else if (key === "status") keep("status", "confirmed");
    else keep(key, "");
  }
  // when the kind changes, carry text over to where it fits
  if (!block.text && "text" in fields && from.caption) block.text = from.caption;
  if (!block.caption && "caption" in fields && from.text) block.caption = from.text.slice(0, 300);
  return block;
}

export function newProject({ title = "", styleId = "classic" } = {}) {
  return {
    id: null, type: "spoiler", createdAt: Date.now(), updatedAt: Date.now(), styleId, missing: {}, origin: "manual",
    title, emoji: "", subtitle: "", intro: "", original: { language: "", title: "" },
    sources: [], blocks: [newBlock("news")], hashtags: "", notes: ""
  };
}

// Drops empty texts, empty lists and empty objects (the file stays short and readable).
function prune(value) {
  if (Array.isArray(value)) return value.map(prune).filter(v => v !== undefined);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const p = prune(v);
      if (p === undefined || p === "" || (Array.isArray(p) && !p.length) || (p && typeof p === "object" && !Array.isArray(p) && !Object.keys(p).length)) continue;
      out[k] = p;
    }
    return out;
  }
  return value;
}

// The part of a project that goes into a file (no service fields, no empty values).
export function contentOf(project) {
  const out = {};
  for (const key of CONTENT_KEYS) if (key !== "style") out[key] = JSON.parse(JSON.stringify(project[key] ?? ""));
  const clean = prune(out);
  clean.blocks = (project.blocks || []).map(b => fileBlock({ kind: b.kind, ...prune(b) })).filter(Boolean);
  if (!clean.title) clean.title = "Без заголовка";
  if (project.styleId) clean.style = project.styleId;
  return clean;
}

// A half-filled block from the editor becomes a valid block of the file (or is left out),
// so a project saved to a file always opens again.
function fileBlock(b) {
  const media = b.media || [];
  switch (b.kind) {
    case "news":
      if (b.title) return b;
      if (b.text) return { kind: "text", text: b.text };
      return media.length ? { kind: "media", media } : null;
    case "heading": return b.title ? b : null;
    case "text": case "quote": return b.text ? b : null;
    case "media": return media.length ? b : (b.caption ? { kind: "text", text: b.caption } : null);
    case "link": return b.url ? b : null;
    default: return b;
  }
}

export function assetIdsOf(project) {
  const ids = [];
  for (const b of project.blocks || []) for (const m of b.media || []) if (m.asset && !ids.includes(m.asset)) ids.push(m.asset);
  return ids;
}

// Fill missing service fields of a project read from the database.
export function normalizeProject(p) {
  p.type = "spoiler";
  p.missing = p.missing || {};
  p.original = p.original || { language: "", title: "" };
  p.sources = Array.isArray(p.sources) ? p.sources : [];
  p.blocks = Array.isArray(p.blocks) ? p.blocks : [];
  for (const b of p.blocks) { b.id = b.id || blockId(); if (b.media) b.media = b.media.filter(m => m && m.asset); }
  for (const key of ["title", "emoji", "subtitle", "intro", "hashtags", "notes"]) p[key] = p[key] || "";
  return p;
}
