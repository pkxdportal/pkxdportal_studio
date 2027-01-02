// Ordinary posts from an AI file: every page is a stack of blocks (heading, text, list, photos, quote,
// table, chart, link) under the Portal badge. The AI decides how many pages there are; this module only
// places the blocks so that they fit the page. Everything stays an ordinary editable element.
// The same stacking is used for extra pages of a Creative Portal issue and for table/chart spoiler cards.
import { el, newPage } from "./model.js";
import { textHeight } from "./spoiler-cards.js";
import { toNumber } from "./datavis.js";
import { READY_PAGES } from "./templates-post.js";

const BADGE = "assets/portal-badge.png";
const M = 60, GAP = 28;
const RATIO = 4 / 3;

const txt = (text, x, y, w, h, extra = {}) => el("text", { name: "Текст", text, x, y, w, h, font: "body", size: 36, weight: 500, color: "@text", lineHeight: 1.3, ...extra });
const withEmoji = (emoji, title) => [emoji, title].filter(Boolean).join(" ");

export function postFrame(size, { counter = false } = {}) {
  const W = size.w, H = size.h;
  return [
    el("image", { name: "Значок Портала", src: BADGE, x: M, y: 44, w: 64, h: 64, fit: "contain", radius: 0, shadow: false }),
    txt("PK XD PORTAL", 140, 52, 520, 48, { name: "Название канала", size: 28, weight: 800, letterSpacing: 6, valign: "middle", lineHeight: 1 }),
    counter ? txt("{page} / {pages}", W - 200, 52, 140, 48, { name: "Номер страницы", size: 24, weight: 800, align: "center", valign: "middle", bg: "@surface", radius: 24, padding: 4, lineHeight: 1 }) : null,
    txt("t.me/pkxdportal", W - 380, H - 78, 320, 40, { name: "Канал", size: 24, weight: 800, align: "right", color: "@muted" })
  ].filter(Boolean);
}

export const cleanRows = rows => (Array.isArray(rows) ? rows : []).filter(Array.isArray).slice(0, 30).map(r => r.slice(0, 8).map(c => String(c ?? "").slice(0, 120)));
export const cleanData = data => (Array.isArray(data) ? data : []).slice(0, 20).map(d => ({ label: String(d?.label ?? "").slice(0, 60), value: toNumber(d?.value) }));

// Rough height of a table: every row as high as its tallest cell.
function tableHeight(rows, w, size) {
  if (!rows.length) return 80;
  const cols = Math.max(...rows.map(r => r.length)) || 1;
  const pad = Math.round(size * 0.45);
  const colW = w / cols - pad * 2.6;
  return rows.reduce((sum, row) => sum + Math.max(...row.map(c => textHeight(c || " ", colW, size, 1.2, "body") - 6), size * 1.2) + pad * 2 + 1, 0) + 4;
}

// One block -> { items, need, flex, min }. "flex" blocks (photos, charts) take the free space.
function measure(block, w, scale, photoOf, sizeOf, hintOf, videoOf) {
  const s = v => Math.round(v * scale);
  switch (block.kind) {
    case "heading": {
      const size = s(block.big ? 76 : 58), text = withEmoji(block.emoji, block.title || "");
      const h = textHeight(text, w, size, 1.08, "heading");
      return { items: [txt(text, M, 0, w, h, { name: "Заголовок", font: "heading", weight: 400, size, lineHeight: 1.08, color: block.big ? "@text" : "@primary" })], need: h };
    }
    case "text": {
      const size = s(36), h = textHeight(block.text || "", w, size, 1.32);
      return { items: [txt(block.text || "", M, 0, w, h, { size, lineHeight: 1.32, color: "@muted" })], need: h };
    }
    case "list": {
      const size = s(36), text = (block.items || []).map(i => "• " + i).join("\n");
      const h = textHeight(text, w, size, 1.4);
      return { items: [txt(text, M, 0, w, h, { name: "Список", size, lineHeight: 1.4 })], need: h };
    }
    case "quote": {
      const size = s(44), text = "«" + (block.text || "") + "»";
      const th = textHeight(text, w - 40, size, 1.2, "heading");
      const items = [el("shape", { name: "Полоска цитаты", x: M, y: 0, w: 8, h: th, fill: "@primary", radius: 4 }), txt(text, M + 32, 0, w - 32, th, { name: "Цитата", font: "heading", weight: 400, size, lineHeight: 1.2 })];
      let need = th;
      if (block.author) { const ah = s(44); items.push(txt("— " + block.author, M + 32, th + 8, w - 32, ah, { name: "Автор цитаты", size: s(32), weight: 800, color: "@accent" })); need += ah + 8; }
      return { items, need };
    }
    case "link": {
      const size = s(32), text = withEmoji(block.emoji || "🔗", block.title || block.url || "");
      const h = textHeight(text, w, size, 1.25) + 8;
      return { items: [txt(text, M, 0, w, h, { name: "Ссылка", size, weight: 800, color: "@accent", lineHeight: 1.25 })], need: h };
    }
    case "table": {
      const rows = cleanRows(block.rows), size = s(rows.length > 10 ? 26 : 30);
      const h = tableHeight(rows, w, size);
      return { items: [el("table", { name: "Таблица", x: M, y: 0, w, h, rows, header: block.header !== false, size })], need: h };
    }
    case "chart": {
      const data = cleanData(block.data), want = Math.min(620, Math.max(320, w * 0.6));
      return { items: [el("chart", { name: "Диаграмма", x: M, y: 0, w, h: want, chart: block.chart || "bar", data, unit: block.unit || "", size: s(28) })], need: Math.round(want * 0.6), flex: want, min: 260 };
    }
    case "photos": {
      const refs = (block.media || []).map(m => m.asset).slice(0, 4);
      if (!refs.length) return null;
      const photos = refs.map(ref => {
        const vid = videoOf(ref);
        if (vid) {
          const sz = sizeOf(vid.posterId);
          return { item: el("video", { name: "Видео", role: "photo", x: M, y: 0, w: 100, h: 100, radius: 28, videoId: vid.videoId, assetId: vid.posterId }), ratio: sz && sz.width > 0 ? sz.width / sz.height : 16 / 9 };
        }
        const id = photoOf(ref), sz = id ? sizeOf(id) : null;
        return { item: el("image", { name: "Фото", role: "photo", x: M, y: 0, w: 100, h: 100, radius: 28, assetId: id, placeholder: hintOf(ref) || "Перетащи сюда фото" }), ratio: sz && sz.width > 0 ? sz.width / sz.height : RATIO };
      });
      const sum = photos.reduce((a, p) => a + p.ratio, 0);
      const want = (w - GAP * (photos.length - 1)) / sum;
      const caption = block.caption ? txt(block.caption, M, 0, w, 0, { name: "Подпись", size: s(28), color: "@muted", align: "center" }) : null;
      const capH = caption ? textHeight(block.caption, w, s(28), 1.3) + 10 : 0;
      return { photos, caption, capH, items: [], need: capH + Math.min(want, 200), flex: want + capH, min: 200 + capH };
    }
    default: return null;
  }
}

// Places the blocks between top and bottom. Text shrinks a little when it does not fit.
export function stackBlocks(page, blocks, size, top, bottom, { photoOf = () => null, sizeOf = () => null, hintOf = () => "", videoOf = () => null } = {}) {
  const w = size.w - 2 * M, avail = bottom - top;
  let parts = [], scale = 1;
  for (let round = 0; round < 6; round++) {
    parts = blocks.map(b => measure(b, w, scale, photoOf, sizeOf, hintOf, videoOf)).filter(Boolean);
    const fixed = parts.reduce((a, p) => a + (p.flex ? p.min : p.need), 0) + GAP * Math.max(0, parts.length - 1);
    if (fixed <= avail || scale < 0.5) break;
    scale *= 0.9;
  }
  const fixed = parts.reduce((a, p) => a + (p.flex ? 0 : p.need), 0) + GAP * Math.max(0, parts.length - 1);
  const flexParts = parts.filter(p => p.flex);
  const free = Math.max(0, avail - fixed);
  const wantSum = flexParts.reduce((a, p) => a + p.flex, 0);
  const k = wantSum > free ? free / wantSum : 1;
  const flexH = p => Math.max(60, p.flex * k);
  let used = fixed + flexParts.reduce((a, p) => a + flexH(p), 0);
  let y = top + Math.max(0, Math.round((avail - used) / 3)); // short pages: a bit lower than the very top
  for (const p of parts) {
    if (p.photos) {
      const h = Math.max(40, flexH(p) - p.capH);
      const sum = p.photos.reduce((a, q) => a + q.ratio, 0);
      const rowH = Math.min(h, (w - GAP * (p.photos.length - 1)) / sum);
      let x = M + (w - (sum * rowH + GAP * (p.photos.length - 1))) / 2;
      for (const q of p.photos) {
        Object.assign(q.item, { x: Math.round(x), y: Math.round(y + (h - rowH) / 2), w: Math.round(q.ratio * rowH), h: Math.round(rowH) });
        x += q.ratio * rowH + GAP;
        page.elements.push(q.item);
      }
      y += h;
      if (p.caption) { Object.assign(p.caption, { y: Math.round(y + 10), h: p.capH }); page.elements.push(p.caption); y += p.capH; }
    } else if (p.flex) {
      const h = Math.round(flexH(p));
      p.items.forEach(i => { i.y = Math.round(y); i.h = h; });
      page.elements.push(...p.items);
      y += h;
    } else {
      p.items.forEach(i => { i.y = Math.round(y + i.y); });
      page.elements.push(...p.items);
      y += p.need;
    }
    y += GAP;
  }
  return page;
}

// A ready page (choice, chat, dialog, rate) takes a whole page, so its neighbours move to their own pages.
function splitReady(src) {
  const out = [];
  let rest = [];
  const flush = () => { if (rest.length) out.push({ title: src.title, blocks: rest }); rest = []; };
  for (const b of src.blocks || []) {
    if (!READY_PAGES[b.kind]) { rest.push(b); continue; }
    // a heading right before "choice" or "rate" is the title of that page
    const last = rest.at(-1), own = (b.kind === "choice" || b.kind === "rate") && !b.title && last?.kind === "heading";
    if (own) rest.pop();
    flush();
    out.push({ title: src.title, blocks: [own ? { ...b, title: last.title } : b] });
  }
  flush();
  return out;
}

// AI post content -> pages. size = { w, h }.
export function pagesFromPost(content, size, opts = {}) {
  const pages = (content.pages || []).flatMap(splitReady);
  const multi = pages.length > 1;
  const pic = ref => ({ assetId: opts.photoOf?.(ref) || null, hint: opts.hintOf?.(ref) || "" });
  return pages.map((src, index) => {
    const page = newPage("post-ai");
    page.showHeader = false;
    page.showFooter = false;
    const ready = src.blocks.length === 1 && READY_PAGES[src.blocks[0].kind];
    if (ready) {
      const b = src.blocks[0];
      ready(page, size, b, pic);
      page.title = String(b.title || b.name || `Страница ${index + 1}`).slice(0, 40);
      return page;
    }
    page.elements.push(...postFrame(size, { counter: multi }));
    const blocks = (src.blocks || []).map((b, i) => (b.kind === "heading" && i === 0 && index === 0 ? { ...b, big: true } : b));
    stackBlocks(page, blocks, size, 150, size.h - 110, opts);
    const first = blocks.find(b => b.kind === "heading");
    page.title = String(src.title || first?.title || `Страница ${index + 1}`).slice(0, 40);
    return page;
  });
}

// Spoiler card with a table or a chart: eyebrow frame comes from spoiler-cards, the rest is stacked here.
export function dataBlocksFor(block) {
  const out = [];
  if (block.title) out.push({ kind: "heading", emoji: block.emoji || "", title: block.title });
  if (block.text) out.push({ kind: "text", text: block.text });
  out.push(block.kind === "table" ? { kind: "table", rows: block.rows, header: block.header } : { kind: "chart", chart: block.chart, data: block.data, unit: block.unit });
  return out;
}
