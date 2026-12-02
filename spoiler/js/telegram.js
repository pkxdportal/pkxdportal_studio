// Turns a spoiler project + style into Telegram messages.
// One document model (paragraphs of formatted runs) is written out as Telegram HTML,
// MarkdownV2 (for bots), plain text and the in-page preview, so all of them always match.

import { normalizeStyle } from "./templates.js";

export const LIMIT_TEXT = 4096;
export const LIMIT_CAPTION = 1024;
export const ALBUM_MAX = 10;

const SAFE_URL = /^(https?:\/\/|tg:\/\/)[^\s<>"]+$/i;
export const safeUrl = url => SAFE_URL.test(String(url || "").trim()) ? String(url).trim() : "";

const run = (text, fmt = {}) => ({ text: String(text ?? ""), ...fmt });
const para = (runs, opts = {}) => ({ runs: runs.filter(r => r && r.text), quote: !!opts.quote, gap: !!opts.gap });
const caseOf = (text, mode) => mode === "upper" ? String(text).toLocaleUpperCase("ru") : String(text);
const lines = text => String(text || "").split(/\n+/).map(s => s.trim()).filter(Boolean);

/* ---------- document ---------- */

function headerParas(project, st) {
  const out = [];
  if (project.title) {
    const emoji = st.title.emoji && project.emoji ? project.emoji + " " : "";
    out.push(para([run(st.title.prefix), run(emoji + caseOf(project.title, st.title.case), { b: st.title.bold }), run(st.title.suffix)]));
  }
  if (project.subtitle) out.push(para([run(project.subtitle, { i: st.subtitleItalic })]));
  lines(project.intro).forEach((l, i) => out.push(para([run(l)], { gap: i === 0 && out.length > 0 })));
  return out;
}

function captionParas(media, st) {
  if (st.captions === "hidden") return [];
  return (media || []).filter(m => m.caption).map(m => para([run((st.blocks.emoji ? "📸 " : "") + m.caption, { i: st.captions === "italic" })]));
}

export function blockParas(block, st) {
  const emoji = st.blocks.emoji && block.emoji ? block.emoji + " " : "";
  const title = block.title ? caseOf(block.title, st.blocks.titleCase) + (st.blocks.titleSuffix || "") : "";
  const out = [];
  switch (block.kind) {
    case "heading":
      if (title) out.push(para([run(emoji + title, { b: true })]));
      break;
    case "news": {
      const hasLabel = block.status && block.status !== "confirmed" && st.labels[block.status];
      const label = hasLabel ? [run(st.labels[block.status], { i: true }), run(" ")] : [];
      const text = lines(block.text);
      if (st.blocks.inline) {
        out.push(para([run(emoji), run(title, { b: st.blocks.titleBold }), title && (text.length || hasLabel) ? run(" — ") : null, ...label, run(text[0] || "")]));
        text.slice(1).forEach(l => out.push(para([run(l)])));
      } else {
        if (title) out.push(para([run(emoji), run(title, { b: st.blocks.titleBold })]));
        text.forEach((l, i) => out.push(para([...(i === 0 ? label : []), run(l)])));
        if (!text.length && hasLabel) out.push(para(label));
      }
      out.push(...captionParas(block.media, st));
      break;
    }
    case "text":
      lines(block.text).forEach(l => out.push(para([run(l)])));
      break;
    case "quote": {
      const text = lines(block.text);
      const author = block.author ? "— " + block.author : "";
      if (st.quote === "blockquote") {
        text.forEach(l => out.push(para([run(l)], { quote: true })));
        if (author) out.push(para([run(author, { i: true })], { quote: true }));
      } else {
        const body = "«" + text.join(" ") + "»";
        out.push(para([run(body, { i: st.quote === "italic" }), author ? run(" " + author) : null]));
      }
      break;
    }
    case "media":
      if (block.caption && st.captions !== "hidden") out.push(para([run(block.caption, { i: st.captions === "italic" })]));
      else out.push(...captionParas(block.media, st));
      break;
    case "link": {
      const url = safeUrl(block.url);
      if (!url) break;
      if (st.links === "url") out.push(para([run(emoji + (block.title ? block.title + ": " : "")), run(url)]));
      else out.push(para([run(emoji), run(block.title || url, { url })]));
      break;
    }
    case "divider":
      out.push(para([run(st.blocks.divider || "• • •")]));
      break;
  }
  return out;
}

function footerParas(project, st) {
  const out = [];
  const sources = (project.sources || []).filter(s => s.name || s.url);
  if (st.sources.show && sources.length) {
    const runs = [run(st.sources.prefix ? st.sources.prefix + " " : "")];
    sources.forEach((s, i) => {
      if (i) runs.push(run(", "));
      const url = safeUrl(s.url);
      runs.push(run(s.name || url, url ? { url } : {}));
    });
    out.push(para(runs));
  }
  const tags = (project.hashtags || st.hashtags || "").trim();
  if (tags) out.push(para([run(tags)]));
  if (st.signature) out.push(para([run(st.signature, { b: st.signatureStyle === "bold", i: st.signatureStyle === "italic" })]));
  if (out.length) out[0].gap = true;
  return out;
}

// Joins block paragraph groups with the style's spacing and dividers.
function joinGroups(groups, st, startGap = false) {
  const doc = [];
  groups.forEach((group, i) => {
    if (!group.paras.length) return;
    const first = doc.length === 0;
    const explicitDivider = group.kind === "divider";
    if (!first && st.blocks.divider && !explicitDivider && group.kind !== "text" && doc.lastKind && doc.lastKind !== "divider" && doc.lastKind !== "heading") {
      doc.push(para([run(st.blocks.divider)], { gap: st.blocks.gap }));
    }
    group.paras.forEach((p, k) => {
      const copy = { ...p };
      if (k === 0) copy.gap = first ? startGap : (st.blocks.gap || group.kind === "heading" || explicitDivider);
      doc.push(copy);
    });
    doc.lastKind = group.kind;
  });
  delete doc.lastKind;
  return doc;
}

/* ---------- serializers ---------- */

export const escapeHtml = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = s => escapeHtml(s).replace(/"/g, "&quot;");

function runHtml(r) {
  let t = escapeHtml(r.text);
  if (r.code) t = `<code>${t}</code>`;
  if (r.s) t = `<s>${t}</s>`;
  if (r.u) t = `<u>${t}</u>`;
  if (r.i) t = `<i>${t}</i>`;
  if (r.b) t = `<b>${t}</b>`;
  if (r.url) t = `<a href="${escapeAttr(r.url)}">${t}</a>`;
  return t;
}

function serialize(doc, { runFn, quoteWrap, lineFn = s => s }) {
  const out = [];
  let i = 0;
  while (i < doc.length) {
    const p = doc[i];
    if (out.length && p.gap) out.push("");
    if (p.quote) {
      const group = [];
      while (i < doc.length && doc[i].quote) { group.push(doc[i].runs.map(runFn).join("")); i++; }
      out.push(quoteWrap(group));
      continue;
    }
    out.push(lineFn(p.runs.map(runFn).join("")));
    i++;
  }
  return out.join("\n");
}

export const toHtml = doc => serialize(doc, { runFn: runHtml, quoteWrap: g => `<blockquote>${g.join("\n")}</blockquote>` });
export const toPlain = doc => serialize(doc, { runFn: r => r.text, quoteWrap: g => g.join("\n") });

const MD_SPECIAL = /[_*[\]()~`>#+\-=|{}.!\\]/g;
const mdEscape = s => String(s).replace(MD_SPECIAL, "\\$&");
function runMd(r) {
  let t = mdEscape(r.text);
  if (r.code) t = "`" + String(r.text).replace(/[`\\]/g, "\\$&") + "`";
  if (r.s) t = `~${t}~`;
  if (r.u) t = `__${t}__`;
  if (r.i) t = `_${t}_`;
  if (r.b) t = `*${t}*`;
  if (r.url) t = `[${t}](${String(r.url).replace(/[)\\]/g, "\\$&")})`;
  return t;
}
export const toMarkdownV2 = doc => serialize(doc, { runFn: runMd, quoteWrap: g => g.map(l => ">" + l).join("\n") });

export const docLength = doc => toPlain(doc).length;

// Splits a document into parts that fit the limit, at paragraph boundaries.
export function splitDoc(doc, limit) {
  const parts = [];
  let current = [];
  for (const p of doc) {
    const next = [...current, p];
    if (current.length && docLength(next) > limit) {
      parts.push(current);
      current = [{ ...p, gap: false }];
    } else current = next;
  }
  if (current.length) parts.push(current);
  // a single huge paragraph: cut by characters
  return parts.flatMap(part => {
    if (docLength(part) <= limit) return [part];
    const text = toPlain(part);
    const out = [];
    for (let i = 0; i < text.length; i += limit) out.push([para([run(text.slice(i, i + limit))])]);
    return out;
  });
}

/* ---------- messages ---------- */

function makeMessage(media, doc) {
  const plain = toPlain(doc);
  const limit = media.length ? LIMIT_CAPTION : LIMIT_TEXT;
  return { media, doc, plain, html: toHtml(doc), markdown: toMarkdownV2(doc), length: plain.length, limit, tooLong: plain.length > limit };
}

function albums(media) {
  const out = [];
  for (let i = 0; i < media.length; i += ALBUM_MAX) out.push(media.slice(i, i + ALBUM_MAX));
  return out;
}

const textMessages = doc => doc.length ? splitDoc(doc, LIMIT_TEXT).map(part => makeMessage([], part)) : [];

function withMedia(media, doc) {
  if (!media.length) return textMessages(doc);
  const groups = albums(media);
  if (groups.length === 1 && docLength(doc) <= LIMIT_CAPTION) return [makeMessage(media, doc)];
  return [...groups.map(g => makeMessage(g, [])), ...textMessages(doc)];
}

const mediaOf = block => (block.media || []).filter(m => m && m.asset).map(m => ({ asset: m.asset, caption: m.caption || "" }));

/**
 * Builds the post. Returns { messages, warnings }.
 * Each message: { media: [{asset, caption}], doc, plain, html, markdown, length, limit, tooLong }
 */
export function buildPost(project, styleInput) {
  const st = normalizeStyle(styleInput);
  const header = headerParas(project, st);
  const blocks = (project.blocks || []).map(b => ({ kind: b.kind, paras: blockParas(b, st), media: mediaOf(b) }));
  const footer = footerParas(project, st);
  const allMedia = blocks.flatMap(b => b.media);
  let messages;

  if (st.media === "per-block") {
    const sections = [{ media: [], groups: [] }];
    for (const b of blocks) {
      if (b.media.length) sections.push({ media: b.media, groups: [b] });
      else if (sections[sections.length - 1].media.length) sections.push({ media: [], groups: [b] });
      else sections[sections.length - 1].groups.push(b);
    }
    const docs = sections.map((s, i) => {
      const body = joinGroups(s.groups, st, i === 0 && header.length > 0);
      return { media: s.media, doc: i === 0 ? [...header, ...body] : body };
    }).filter(s => s.media.length || s.doc.length);
    const last = docs[docs.length - 1];
    if (last && docLength([...last.doc, ...footer]) <= (last.media.length ? LIMIT_CAPTION : LIMIT_TEXT)) last.doc = [...last.doc, ...footer];
    else if (footer.length) docs.push({ media: [], doc: footer.map((p, i) => i === 0 ? { ...p, gap: false } : p) });
    messages = docs.flatMap(s => withMedia(s.media, s.doc));
  } else {
    const doc = [...header, ...joinGroups(blocks, st, header.length > 0), ...footer];
    if (st.media === "none" || !allMedia.length) messages = textMessages(doc);
    else if (st.media === "separate") messages = [...albums(allMedia).map(g => makeMessage(g, [])), ...textMessages(doc)];
    else messages = withMedia(allMedia, doc);
  }
  const warnings = [];
  if (messages.length > 1) warnings.push(`Публикация получится из ${messages.length} сообщений.`);
  return { messages, warnings, style: st };
}

// Everything as one text (for copying the whole post at once).
export function joinMessages(messages, format) {
  const key = format === "html" ? "html" : format === "markdown" ? "markdown" : "plain";
  const texts = messages.map(m => m[key]).filter(Boolean);
  return texts.join("\n\n");
}
