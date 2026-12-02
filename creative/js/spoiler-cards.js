// Spoiler cards: PK XD spoilers as picture cards on the journal engine (creative.html?tool=spoiler).
// Every card is an ordinary page, so text, photos and decorations stay editable like in the journal.
// Text elements carry a "role" (title, text, subtitle, intro, author, eyebrow, status) and, on a card with
// two news, "news: 2" for the second one. Pages carry a "spoiler" note, so the Telegram post text can be
// collected back from the cards after any edits.
// Photos keep their own proportions: relayoutSpoilerPage() sizes every photo frame to its picture and puts
// the title and the text right under the photos.
import { el, newPage } from "./model.js";

const BADGE = "assets/portal-badge.png";
const M = 60;
const TOP = 140;
const GAP = 24;
const DEFAULT_EYEBROW = "СПОЙЛЕРЫ PK XD";
const STATUS_LABEL = { rumor: "⚠️ СЛУХ", teaser: "👀 НАМЁК" };
const EMOJI_RE = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍|\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator})*)\s*/u;

const txt = (text, x, y, w, h, extra = {}) => el("text", { name: "Текст", text, x, y, w, h, font: "body", size: 34, weight: 500, color: "@text", lineHeight: 1.3, ...extra });
const photo = (x, y, w, h, extra = {}) => el("image", { name: "Фото", role: "photo", x, y, w, h, radius: 32, shadow: true, placeholder: "Перетащи сюда фото", ...extra });

/* ---------- text size estimates ---------- */
const CHAR = { body: 0.53, heading: 0.62, upper: 0.74 };
// Greedy word wrap with an average letter width: close enough to place the next element.
function linesOf(text, w, size, font = "body") {
  const perLine = Math.max(6, Math.floor(w / (size * (CHAR[font] || CHAR.body))));
  let lines = 0;
  for (const part of String(text || "").split("\n")) {
    let line = 0;
    lines++;
    for (const word of part.split(/\s+/).filter(Boolean)) {
      const len = [...word].length;
      if (line && line + 1 + len > perLine) { lines++; line = 0; }
      line = line ? line + 1 + len : len;
      while (line > perLine) { lines++; line -= perLine; }
    }
  }
  return Math.max(1, lines);
}
const textHeight = (text, w, size, lineHeight, font) => Math.ceil(linesOf(text, w, size, font) * size * lineHeight) + 6;

// Font size so that the text fits its box (rough estimate, the editor can always change it).
export function fitSize(text, w, h, max, min = 22, lineHeight = 1.3, font = "body") {
  for (let size = max; size > min; size -= 2) if (textHeight(text, w, size, lineHeight, font) <= h) return size;
  return min;
}

// "🎄 Зимний парк" -> { emoji: "🎄", title: "Зимний парк" }
export function splitEmoji(title) {
  const t = String(title || "").trim();
  const m = t.match(EMOJI_RE);
  return m && m[0].length < t.length ? { emoji: m[1], title: t.slice(m[0].length).trim() } : { emoji: "", title: t };
}
const withEmoji = (emoji, title) => [emoji, title].filter(Boolean).join(" ");

function frame(size, eyebrow = DEFAULT_EYEBROW) {
  const W = size.w, H = size.h;
  return [
    el("image", { name: "Значок Портала", src: BADGE, x: M, y: 44, w: 64, h: 64, fit: "contain", radius: 0, shadow: false }),
    txt(eyebrow, 140, 52, W - 360, 48, { name: "Надзаголовок", role: "eyebrow", size: 26, weight: 800, color: "@primary", letterSpacing: 4, valign: "middle", lineHeight: 1 }),
    txt("{page} / {pages}", W - 200, 52, 140, 48, { name: "Номер карточки", size: 24, weight: 800, align: "center", valign: "middle", bg: "@surface", radius: 24, padding: 4, lineHeight: 1 }),
    txt("t.me/pkxdportal", W - 380, H - 78, 320, 40, { name: "Канал", size: 24, weight: 800, align: "right", color: "@muted" })
  ];
}

// One news: status chip, title (with its emoji), text. n = 1 or 2 (second news on a shared card).
function newsTexts(d, n = 1) {
  const label = STATUS_LABEL[d.status] || "";
  const extra = n > 1 ? { news: n } : {};
  return [
    txt(label || "СЛУХ", M, 0, 230, 50, { name: n > 1 ? "Метка 2" : "Метка (слух / намёк)", role: "status", ...extra, size: 24, weight: 800, align: "center", valign: "middle", bg: "@accent", color: "#1a1020", radius: 25, padding: 4, lineHeight: 1, hidden: !label }),
    txt(withEmoji(d.emoji, d.title ?? "Заголовок новости"), M, 0, 0, 0, { name: n > 1 ? "Заголовок 2" : "Заголовок", role: "title", ...extra, font: "heading", weight: 400, color: "@primary", lineHeight: 1.1 }),
    txt(d.text ?? "Коротко: что добавят или изменят.", M, 0, 0, 0, { name: n > 1 ? "Текст 2" : "Текст новости", role: "text", ...extra, size: 36 })
  ];
}

/* ---------- card templates ---------- */
export const SPOILER_TEMPLATES = [
  { id: "spoiler-cover", name: "Обложка", icon: "📰", hint: "Фото, «Спойлеры», главный заголовок", build: (p, s, o) => cover(p, s, o.data || {}) },
  { id: "spoiler-news", name: "Новость с фото", icon: "🖼️", hint: "Фото сверху, заголовок и текст", build: (p, s, o) => news(p, s, o.data || {}, 1) },
  { id: "spoiler-news2", name: "Новость · 2 фото", icon: "🧱", hint: "Два фото рядом, заголовок и текст", build: (p, s, o) => news(p, s, o.data || {}, 2) },
  { id: "spoiler-text", name: "Новость без фото", icon: "📝", hint: "Крупный заголовок и текст", build: (p, s, o) => textCard(p, s, o.data || {}) },
  { id: "spoiler-text2", name: "Две новости без фото", icon: "🗒️", hint: "Две короткие новости на одной карточке", build: (p, s, o) => textCard(p, s, o.data || {}, o.data?.second || {}) },
  { id: "spoiler-quote", name: "Цитата", icon: "💬", hint: "Слова персонажа или разработчиков", build: (p, s, o) => quote(p, s, o.data || {}) },
  { id: "spoiler-gallery", name: "Галерея · 4 фото", icon: "🗂️", hint: "Четыре фото и подпись", build: (p, s, o) => gallery(p, s, o.data || {}) },
  { id: "spoiler-final", name: "Финал", icon: "💌", hint: "Следите за новостями в канале", build: (p, s) => final(p, s) },
  { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая карточка", build: () => {} }
];

function cover(page, size, d) {
  const W = size.w;
  const title = d.title ?? "Спойлеры обновления";
  page.elements.push(
    el("image", { name: "Значок Портала", src: BADGE, x: M, y: 44, w: 64, h: 64, fit: "contain", radius: 0, shadow: false }),
    txt("PK XD PORTAL", 140, 52, 520, 48, { name: "Название канала", size: 28, weight: 800, letterSpacing: 6, valign: "middle", lineHeight: 1 }),
    photo(M, TOP, W - 2 * M, 500, { name: "Фото обложки", placeholder: d.photoHint || "Главное фото обложки", assetId: d.photos?.[0] || null, slot: 1 }),
    txt("СПОЙЛЕРЫ", M, 0, 300, 60, { name: "Метка", role: "label", size: 30, weight: 800, align: "center", valign: "middle", bg: "@primary", color: "#ffffff", radius: 30, padding: 4, lineHeight: 1, letterSpacing: 4 }),
    txt(title, M, 0, W - 2 * M, 0, { name: "Главный заголовок", role: "title", font: "heading", weight: 400, uppercase: true, lineHeight: 1.05 }),
    txt(d.subtitle ?? "Что показали разработчики", M, 0, W - 2 * M, 0, { name: "Подзаголовок", role: "subtitle", size: 36, weight: 700, color: "@accent" }),
    txt(d.intro ?? "", M, 0, W - 2 * M, 0, { name: "Вступление", role: "intro", size: 28, weight: 500, color: "@muted", hidden: !d.intro })
  );
}

function news(page, size, d, count) {
  page.elements.push(...frame(size, d.eyebrow));
  for (let i = 0; i < count; i++) page.elements.push(photo(M, TOP, 400, 300, { assetId: d.photos?.[i] || null, placeholder: d.photoHints?.[i] || (count > 1 ? `Фото ${i + 1}` : "Перетащи сюда фото"), slot: i + 1 }));
  page.elements.push(...newsTexts(d));
}

function textCard(page, size, d, second = null) {
  page.elements.push(...frame(size, d.eyebrow), ...newsTexts(d));
  if (second) page.elements.push(el("shape", { name: "Разделитель", role: "divider", x: M, y: 0, w: 160, h: 8, fill: "@primary", radius: 4 }), ...newsTexts(second, 2));
}

function quote(page, size, d) {
  const W = size.w, H = size.h;
  page.elements.push(...frame(size, d.eyebrow),
    txt("“", M - 10, 120, 300, 300, { name: "Кавычка", font: "heading", size: 360, color: "@primary", lineHeight: 1, opacity: 0.85 }));
  const text = d.text ?? "Текст цитаты";
  const hasPhoto = !!d.photos?.[0];
  const textH = H - (hasPhoto ? 760 : 620);
  page.elements.push(txt(text, M, 390, W - 2 * M, textH, { name: "Цитата", role: "text", font: "heading", weight: 400, lineHeight: 1.2, size: fitSize(text, W - 2 * M, textH, 64, 30, 1.2, "heading") }));
  if (hasPhoto) page.elements.push(photo(M, H - 330, 200, 200, { assetId: d.photos[0], shape: "circle", radius: 100, borderWidth: 6, borderColor: "@primary" }));
  page.elements.push(txt(d.author ? "— " + d.author : "— Автор", hasPhoto ? M + 230 : M, H - 280, W - 2 * M - (hasPhoto ? 230 : 0), 90, { name: "Автор цитаты", role: "author", size: 40, weight: 800, color: "@accent", valign: "middle" }));
}

function gallery(page, size, d) {
  page.elements.push(...frame(size, d.eyebrow));
  for (let i = 0; i < 4; i++) page.elements.push(photo(M, TOP, 300, 300, { assetId: d.photos?.[i] || null, placeholder: d.photoHints?.[i] || `Фото ${i + 1}`, slot: i + 1, radius: 28 }));
  const caption = d.caption ?? "";
  page.elements.push(txt(caption, M, 0, size.w - 2 * M, 0, { name: "Подпись", role: "text", size: 34, color: "@muted", hidden: !caption }));
}

function final(page, size) {
  const W = size.w, H = size.h;
  page.elements.push(
    el("image", { name: "Значок Портала", src: BADGE, x: W / 2 - 110, y: H * 0.22, w: 220, h: 220, fit: "contain", radius: 0, shadow: false }),
    txt("Следите за новостями", M, H * 0.22 + 260, W - 2 * M, 200, { name: "Заголовок", font: "heading", size: 80, weight: 400, align: "center", lineHeight: 1.05 }),
    txt("Все спойлеры и обновления PK XD — в канале", M, H * 0.22 + 470, W - 2 * M, 100, { name: "Текст", size: 36, align: "center", color: "@muted" }),
    txt("t.me/pkxdportal", W / 2 - 260, H * 0.22 + 600, 520, 84, { name: "Канал", size: 40, weight: 800, align: "center", valign: "middle", bg: "@primary", color: "#ffffff", radius: 42, padding: 6, lineHeight: 1 })
  );
}

/* ---------- layout: photos in their own proportions, text right under the title ---------- */
const DEFAULT_RATIO = 4 / 3;
const ratioOf = (item, sizeOf) => {
  const s = item.assetId ? sizeOf(item.assetId) : null;
  return s && s.width > 0 && s.height > 0 ? s.width / s.height : DEFAULT_RATIO;
};

// Puts photos in one row with the same height, in their own proportions, centered. Returns the row height.
function photoRow(photos, ratios, y, maxW, maxH, W) {
  const sum = ratios.reduce((a, b) => a + b, 0);
  const h = Math.max(80, Math.min(maxH, (maxW - GAP * (photos.length - 1)) / sum));
  const total = sum * h + GAP * (photos.length - 1);
  let x = (W - total) / 2;
  photos.forEach((p, i) => {
    Object.assign(p, { x: Math.round(x), y: Math.round(y), w: Math.round(ratios[i] * h), h: Math.round(h), fit: "cover", posX: 50, posY: 50, zoom: 1 });
    x += ratios[i] * h + GAP;
  });
  return Math.round(h);
}

// Photos one under another, same width. Returns the total height.
function photoColumn(photos, ratios, y, maxW, maxH, W) {
  const w = Math.max(80, Math.min(maxW, (maxH - GAP * (photos.length - 1)) / ratios.reduce((a, r) => a + 1 / r, 0)));
  photos.forEach((p, i) => {
    Object.assign(p, { x: Math.round((W - w) / 2), y: Math.round(y), w: Math.round(w), h: Math.round(w / ratios[i]), fit: "cover", posX: 50, posY: 50, zoom: 1 });
    y += w / ratios[i] + GAP;
  });
  return Math.round(photos.reduce((a, p) => a + p.h, 0) + GAP * (photos.length - 1));
}

// Two or more photos: side by side, or one under another when that makes them bigger (wide screenshots).
function photoBlock(photos, ratios, y, maxW, maxH, W) {
  if (photos.length < 2) return photoRow(photos, ratios, y, maxW, maxH, W);
  const sum = ratios.reduce((a, b) => a + b, 0);
  const rowH = Math.min(maxH, (maxW - GAP * (photos.length - 1)) / sum);
  const rowArea = ratios.reduce((a, r) => a + r * rowH * rowH, 0);
  const colW = Math.min(maxW, (maxH - GAP * (photos.length - 1)) / ratios.reduce((a, r) => a + 1 / r, 0));
  const colArea = ratios.reduce((a, r) => a + colW * colW / r, 0);
  return colArea > rowArea * 1.25 ? photoColumn(photos, ratios, y, maxW, maxH, W) : photoRow(photos, ratios, y, maxW, maxH, W);
}

const byRole = (page, role, n = 1) => page.elements.find(e => e.role === role && (e.news || 1) === n);
const photosOf = page => page.elements.filter(e => e.type === "image" && e.role === "photo").sort((a, b) => (a.slot || 0) - (b.slot || 0));

// Places one news (chip, title, text) from y down to at most "bottom". Returns where it ended.
function placeNews(page, n, y, bottom, W, { titleMax = 66, textMax = 40, fillDown = true } = {}) {
  const chip = byRole(page, "status", n), title = byRole(page, "title", n), text = byRole(page, "text", n);
  const w = W - 2 * M;
  if (chip && !chip.hidden) { Object.assign(chip, { x: M, y }); y += chip.h + 18; }
  if (title) {
    const avail = Math.max(120, Math.min(260, (bottom - y) * 0.45));
    title.size = fitSize(title.text, w, avail, titleMax, 36, title.lineHeight || 1.1, "heading");
    Object.assign(title, { x: M, y, w, h: textHeight(title.text, w, title.size, title.lineHeight || 1.1, "heading") });
    y += title.h + 12;
  }
  if (text && !text.hidden) {
    text.size = fitSize(text.text, w, Math.max(60, bottom - y), textMax, 22, text.lineHeight || 1.3);
    const need = textHeight(text.text, w, text.size, text.lineHeight || 1.3);
    Object.assign(text, { x: M, y, w, h: fillDown ? Math.max(need, bottom - y) : need });
    y += need;
  }
  return y;
}

// sizeOf(assetId) -> { width, height } of the picture, or null when unknown.
export function relayoutSpoilerPage(page, size, sizeOf = () => null) {
  const kind = page.spoiler?.kind;
  const W = size.w, H = size.h, bottom = H - 110;
  const photos = photosOf(page);
  if (kind === "spoiler-cover") {
    const label = byRole(page, "label"), title = byRole(page, "title"), sub = byRole(page, "subtitle"), intro = byRole(page, "intro");
    const textNeed = 60 + 20 + 220 + 70 + (intro && !intro.hidden ? 90 : 0);
    let y = TOP;
    if (photos[0]) y += photoRow([photos[0]], [ratioOf(photos[0], sizeOf)], TOP, W - 2 * M, H - 60 - TOP - textNeed - 40, W) + 36;
    if (label) { Object.assign(label, { x: M, y }); y += label.h + 18; }
    const w = W - 2 * M;
    if (title) {
      const font = title.uppercase ? "upper" : "heading";
      title.size = fitSize(title.text, w, Math.max(110, H - 60 - y - 140), 96, 44, 1.05, font);
      Object.assign(title, { x: M, y, w, h: textHeight(title.text, w, title.size, 1.05, font) });
      y += title.h + 10;
    }
    for (const item of [sub, intro]) {
      if (!item || item.hidden) continue;
      Object.assign(item, { x: M, y, w, h: textHeight(item.text, w, item.size, item.lineHeight || 1.3) });
      y += item.h + 8;
    }
    return page;
  }
  if (kind === "spoiler-news" || kind === "spoiler-news2") {
    let y = TOP;
    const withPictures = photos.filter(p => p.assetId);
    if (photos.length) {
      // the text needs room too: photos get what is left, at most 60% of the card
      const text = byRole(page, "text"), title = byRole(page, "title");
      const textNeed = 70 + textHeight(title?.text, W - 2 * M, 60, 1.1, "heading") + Math.min(420, textHeight(text?.text, W - 2 * M, 34, 1.3));
      const maxH = Math.max(320, Math.min(Math.round(H * 0.6), bottom - TOP - textNeed - 40));
      y += photoBlock(photos, photos.map(p => ratioOf(p, sizeOf)), TOP, W - 2 * M, maxH, W) + 34;
    }
    placeNews(page, 1, y, bottom, W, { titleMax: withPictures.length > 1 ? 60 : 66 });
    return page;
  }
  if (kind === "spoiler-text" || kind === "spoiler-text2") {
    const two = !!byRole(page, "title", 2) || !!byRole(page, "text", 2);
    const divider = page.elements.find(e => e.role === "divider");
    let y;
    if (!two) y = placeNews(page, 1, 170, bottom, W, { titleMax: 80, textMax: 46, fillDown: false });
    else {
      const half = Math.round((bottom - 170) / 2);
      y = placeNews(page, 1, 170, 170 + half - 40, W, { titleMax: 62, textMax: 38, fillDown: false }) + 40;
      if (divider) { Object.assign(divider, { x: M, y }); y += divider.h + 40; }
      y = placeNews(page, 2, y, bottom, W, { titleMax: 62, textMax: 38, fillDown: false });
    }
    // short news: the block stands in the middle of the card, not stuck to the top
    const shift = Math.max(0, Math.round((bottom - y) / 2) - 40);
    if (shift) page.elements.filter(e => ["status", "title", "text", "divider"].includes(e.role)).forEach(e => { e.y += shift; });
    return page;
  }
  if (kind === "spoiler-gallery") {
    const caption = byRole(page, "text");
    const capH = caption && !caption.hidden ? textHeight(caption.text, W - 2 * M, caption.size, caption.lineHeight || 1.3) + 24 : 0;
    const avail = bottom - TOP - capH;
    const rows = photos.length > 2 ? [photos.slice(0, 2), photos.slice(2)] : [photos];
    let y = TOP;
    for (const row of rows) if (row.length) y += photoRow(row, row.map(p => ratioOf(p, sizeOf)), y, W - 2 * M, (avail - GAP * (rows.length - 1)) / rows.length, W) + GAP;
    if (capH) Object.assign(caption, { x: M, y, w: W - 2 * M, h: capH - 24 });
    return page;
  }
  return page;
}

export function buildSpoilerPage(templateId, size, data = null, sizeOf = () => null) {
  const page = newPage(templateId);
  page.showHeader = false;
  page.showFooter = false;
  const tpl = SPOILER_TEMPLATES.find(t => t.id === templateId);
  if (tpl) tpl.build(page, size, { data: data || {} });
  page.spoiler = { kind: templateId, status: data?.status || "confirmed" };
  page.title = data?.title ? String(data.title).slice(0, 40) : tpl?.name || "";
  return relayoutSpoilerPage(page, size, sizeOf);
}

/* ---------- AI file (spoiler content) -> cards ---------- */
const SHORT_NEWS = 260;
const isShort = b => b && b.kind === "news" && !(b.media || []).length && String(b.title || "").length + String(b.text || "").length <= SHORT_NEWS;

// photoOf(assetRef) -> creative assetId or null; hintOf(assetRef) -> description for an empty frame;
// sizeOf(creative assetId) -> { width, height }.
export function pagesFromSpoiler(content, size, { photoOf = () => null, hintOf = () => "", sizeOf = () => null } = {}) {
  const pages = [];
  const build = (id, data) => pages.push(buildSpoilerPage(id, size, data, sizeOf));
  const allPhotos = content.blocks.flatMap(b => b.media || []).map(m => m.asset);
  const firstPhoto = allPhotos.find(a => photoOf(a));
  build("spoiler-cover", {
    title: withEmoji(content.emoji, content.title), subtitle: content.subtitle || "", intro: content.intro || "",
    photos: [firstPhoto ? photoOf(firstPhoto) : null], photoHint: firstPhoto ? "" : hintOf(allPhotos[0]) || "Главное фото обложки"
  });
  let eyebrow = DEFAULT_EYEBROW;
  const photosFor = list => list.map(a => photoOf(a));
  const hintsFor = list => list.map(a => hintOf(a) || "Перетащи сюда фото");
  const newsData = b => ({ eyebrow, emoji: b.emoji || "", title: b.title, text: b.text || "", status: b.status || "confirmed" });
  const blocks = content.blocks;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const media = (b.media || []).map(m => m.asset);
    if (b.kind === "heading") { eyebrow = String(b.title || DEFAULT_EYEBROW).toLocaleUpperCase("ru"); continue; }
    if (b.kind === "news") {
      if (!media.length && isShort(b) && isShort(blocks[i + 1])) {
        build("spoiler-text2", { ...newsData(b), second: newsData(blocks[i + 1]) });
        i++;
        continue;
      }
      const data = { ...newsData(b), photos: photosFor(media.slice(0, 2)), photoHints: hintsFor(media.slice(0, 2)) };
      build(media.length >= 2 ? "spoiler-news2" : media.length ? "spoiler-news" : "spoiler-text", data);
      for (let k = 2; k < media.length; k += 4) build("spoiler-gallery", { eyebrow, photos: photosFor(media.slice(k, k + 4)), photoHints: hintsFor(media.slice(k, k + 4)), caption: "" });
    } else if (b.kind === "text") {
      build("spoiler-text", { eyebrow, emoji: "", title: "", text: b.text });
    } else if (b.kind === "quote") {
      build("spoiler-quote", { eyebrow, text: b.text, author: b.author || "" });
    } else if (b.kind === "media") {
      for (let k = 0; k < media.length; k += 4) build("spoiler-gallery", { eyebrow, photos: photosFor(media.slice(k, k + 4)), photoHints: hintsFor(media.slice(k, k + 4)), caption: k === 0 ? b.caption || "" : "" });
    }
  }
  build("spoiler-final");
  return pages;
}

/* ---------- cards -> post text ---------- */
const roleText = (page, role, n = 1) => {
  const item = page.elements.find(e => e.type === "text" && e.role === role && (e.news || 1) === n && !e.hidden);
  return item ? String(item.text || "").trim() : "";
};

function newsFromPage(page, n) {
  const raw = roleText(page, "title", n), text = roleText(page, "text", n);
  const split = splitEmoji(raw);
  const emoji = split.emoji || roleText(page, "emoji", n); // older cards had the emoji as its own element
  const chip = roleText(page, "status", n);
  const status = !chip ? "confirmed" : /НАМ[ЁЕ]К|ТИЗЕР/i.test(chip) ? "teaser" : "rumor";
  if (split.title) return { kind: "news", emoji, title: split.title, text, status };
  if (text) return { kind: "text", text };
  return null;
}

// Collects the spoiler content (same shape as the AI file) from the cards, in card order.
export function spoilerFromIssue(issue) {
  const extra = issue.spoiler || {};
  const content = { title: issue.title || "Спойлеры", subtitle: "", intro: "", sources: extra.sources || [], hashtags: extra.hashtags || "", blocks: [] };
  let eyebrow = DEFAULT_EYEBROW;
  issue.pages.forEach((page, index) => {
    const kind = page.spoiler?.kind || page.template;
    if (kind === "spoiler-cover" && index === 0) {
      const title = roleText(page, "title");
      if (title) content.title = title;
      content.subtitle = roleText(page, "subtitle");
      content.intro = roleText(page, "intro");
      return;
    }
    const pageEyebrow = roleText(page, "eyebrow");
    if (pageEyebrow && pageEyebrow !== eyebrow) {
      eyebrow = pageEyebrow;
      if (pageEyebrow !== DEFAULT_EYEBROW) content.blocks.push({ kind: "heading", title: pageEyebrow.charAt(0) + pageEyebrow.slice(1).toLocaleLowerCase("ru") });
    }
    const text = roleText(page, "text");
    if (kind === "spoiler-quote") { if (text) content.blocks.push({ kind: "quote", text, author: roleText(page, "author").replace(/^—\s*/, "") }); return; }
    if (kind === "spoiler-gallery") { if (text) content.blocks.push({ kind: "text", text }); return; }
    if (kind === "spoiler-final") return;
    const found = [newsFromPage(page, 1), newsFromPage(page, 2)].filter(Boolean);
    if (found.length) { content.blocks.push(...found); return; }
    // own cards: every visible text without a role, in order
    const loose = page.elements.filter(e => e.type === "text" && !e.hidden && !e.role && !/\{page\}|t\.me\/pkxdportal|PK XD PORTAL/.test(e.text || "")).map(e => String(e.text || "").trim()).filter(Boolean);
    if (loose.length) content.blocks.push({ kind: "text", text: loose.join("\n") });
  });
  for (const link of extra.links || []) content.blocks.push({ kind: "link", ...link });
  return content;
}
