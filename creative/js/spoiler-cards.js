// Spoiler cards: PK XD spoilers as picture cards on the journal engine (creative.html?tool=spoiler).
// Every card is an ordinary page, so text, photos and decorations stay editable like in the journal.
// Text elements carry a "role" (title, text, subtitle, author, eyebrow, status) and pages a "spoiler"
// note, so the Telegram post text can be collected back from the cards after any edits.
import { el, newPage } from "./model.js";

const BADGE = "assets/portal-badge.png";
const M = 60;
const DEFAULT_EYEBROW = "СПОЙЛЕРЫ PK XD";
const STATUS_LABEL = { rumor: "⚠️ СЛУХ", teaser: "👀 НАМЁК" };

const txt = (text, x, y, w, h, extra = {}) => el("text", { name: "Текст", text, x, y, w, h, font: "body", size: 34, weight: 500, color: "@text", lineHeight: 1.3, ...extra });
const photo = (x, y, w, h, extra = {}) => el("image", { name: "Фото", role: "photo", x, y, w, h, radius: 36, shadow: true, placeholder: "Перетащи сюда фото", ...extra });

// Font size so that the text fits its box (rough estimate, the editor can always change it).
export function fitSize(text, w, h, max, min = 22, lineHeight = 1.3) {
  const t = String(text || "");
  for (let size = max; size > min; size -= 2) {
    const perLine = Math.max(8, Math.floor(w / (size * 0.53)));
    const lines = t.split("\n").reduce((n, part) => n + Math.max(1, Math.ceil(part.length / perLine)), 0);
    if (lines * size * lineHeight <= h) return size;
  }
  return min;
}

function frame(size, eyebrow = DEFAULT_EYEBROW) {
  const W = size.w, H = size.h;
  return [
    el("image", { name: "Значок Портала", src: BADGE, x: M, y: 44, w: 64, h: 64, fit: "contain", radius: 0, shadow: false }),
    txt(eyebrow, 140, 52, W - 360, 48, { name: "Надзаголовок", role: "eyebrow", size: 26, weight: 800, color: "@primary", letterSpacing: 4, valign: "middle", lineHeight: 1 }),
    txt("{page} / {pages}", W - 200, 52, 140, 48, { name: "Номер карточки", size: 24, weight: 800, align: "center", valign: "middle", bg: "@surface", radius: 24, padding: 4, lineHeight: 1 }),
    txt("t.me/pkxdportal", W - 380, H - 78, 320, 40, { name: "Канал", size: 24, weight: 800, align: "right", color: "@muted" })
  ];
}

function statusChip(status, x, y) {
  const label = STATUS_LABEL[status] || "";
  return txt(label || "СЛУХ", x, y, 230, 50, { name: "Метка (слух / намёк)", role: "status", size: 24, weight: 800, align: "center", valign: "middle", bg: "@accent", color: "#1a1020", radius: 25, padding: 4, lineHeight: 1, hidden: !label });
}

function titleAndText(page, size, top, d) {
  const W = size.w, bottom = size.h - 110;
  let y = top;
  page.elements.push(statusChip(d.status, M, y));
  if (STATUS_LABEL[d.status]) y += 70;
  const title = d.title ?? "Заголовок новости";
  const titleH = 150;
  page.elements.push(txt(title, M, y, W - 2 * M, titleH, { name: "Заголовок", role: "title", font: "heading", weight: 400, color: "@primary", lineHeight: 1.08, size: fitSize(title, W - 2 * M, titleH, 66, 36, 1.08) }));
  y += titleH + 16;
  const text = d.text ?? "Коротко: что добавят или изменят.";
  page.elements.push(txt(text, M, y, W - 2 * M, bottom - y, { name: "Текст новости", role: "text", size: fitSize(text, W - 2 * M, bottom - y, 40, 22) }));
}

/* ---------- card templates ---------- */
export const SPOILER_TEMPLATES = [
  { id: "spoiler-cover", name: "Обложка", icon: "📰", hint: "Большое фото, «Спойлеры», главный заголовок", build: (p, s, o) => cover(p, s, o.data || {}) },
  { id: "spoiler-news", name: "Новость с фото", icon: "🖼️", hint: "Фото сверху, заголовок и текст", build: (p, s, o) => news(p, s, o.data || {}, 1) },
  { id: "spoiler-news2", name: "Новость · 2 фото", icon: "🧱", hint: "Два фото рядом, заголовок и текст", build: (p, s, o) => news(p, s, o.data || {}, 2) },
  { id: "spoiler-text", name: "Новость без фото", icon: "📝", hint: "Крупный заголовок и текст", build: (p, s, o) => textCard(p, s, o.data || {}) },
  { id: "spoiler-quote", name: "Цитата", icon: "💬", hint: "Слова персонажа или разработчиков", build: (p, s, o) => quote(p, s, o.data || {}) },
  { id: "spoiler-gallery", name: "Галерея · 4 фото", icon: "🗂️", hint: "Четыре фото сеткой и подпись", build: (p, s, o) => gallery(p, s, o.data || {}) },
  { id: "spoiler-final", name: "Финал", icon: "💌", hint: "Следите за новостями в канале", build: (p, s) => final(p, s) },
  { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая карточка", build: () => {} }
];

function cover(page, size, d) {
  const W = size.w, H = size.h;
  const title = d.title ?? "Спойлеры обновления";
  page.elements.push(
    photo(0, 0, W, H, { name: "Фото обложки", radius: 0, shadow: false, placeholder: d.photoHint || "Главное фото обложки", assetId: d.photos?.[0] || null }),
    el("shape", { name: "Затемнение", x: 0, y: Math.round(H * 0.42), w: W, h: Math.round(H * 0.58), fill: "rgba(0,0,0,0)", fill2: "@bg", angle: 180, radius: 0 }),
    el("image", { name: "Значок Портала", src: BADGE, x: M, y: 50, w: 76, h: 76, fit: "contain", radius: 0, shadow: false }),
    txt("PK XD PORTAL", 152, 64, 520, 48, { name: "Название канала", size: 32, weight: 800, letterSpacing: 6, shadow: true, valign: "middle", lineHeight: 1 }),
    txt("СПОЙЛЕРЫ", M, H - 600, 330, 64, { name: "Метка", size: 32, weight: 800, align: "center", valign: "middle", bg: "@primary", color: "#ffffff", radius: 32, padding: 4, lineHeight: 1, letterSpacing: 4 }),
    txt(title, M, H - 520, W - 2 * M, 290, { name: "Главный заголовок", role: "title", font: "heading", weight: 400, uppercase: true, lineHeight: 1.02, shadow: true, size: fitSize(title, W - 2 * M, 290, 96, 48, 1.02) }),
    txt(d.subtitle ?? "Что показали разработчики", M, H - 200, W - 2 * M, 60, { name: "Подзаголовок", role: "subtitle", size: 36, weight: 700, color: "@accent", shadow: true }),
    txt(d.intro ?? "", M, H - 132, W - 2 * M, 80, { name: "Вступление", role: "intro", size: 26, weight: 500, color: "@muted", hidden: !d.intro })
  );
}

function news(page, size, d, count) {
  const W = size.w, H = size.h;
  page.elements.push(...frame(size, d.eyebrow));
  const top = 140, ph = Math.round((H - 250) * 0.52);
  if (count === 1) page.elements.push(photo(M, top, W - 2 * M, ph, { assetId: d.photos?.[0] || null, placeholder: d.photoHints?.[0] || "Перетащи сюда фото", slot: 1 }));
  else {
    const w = (W - 2 * M - 24) / 2;
    for (let i = 0; i < 2; i++) page.elements.push(photo(M + i * (w + 24), top, Math.round(w), ph, { assetId: d.photos?.[i] || null, placeholder: d.photoHints?.[i] || `Фото ${i + 1}`, slot: i + 1 }));
  }
  if (d.emoji) page.elements.push(txt(d.emoji, W - M - 110, top + ph - 80, 130, 130, { name: "Эмодзи", role: "emoji", size: 86, align: "center", valign: "middle", lineHeight: 1 }));
  titleAndText(page, size, top + ph + 34, d);
}

function textCard(page, size, d) {
  page.elements.push(...frame(size, d.eyebrow));
  if (d.emoji !== "") page.elements.push(txt(d.emoji || "✨", M, 150, 160, 160, { name: "Эмодзи", role: "emoji", size: 120, valign: "middle", lineHeight: 1 }));
  titleAndText(page, size, 340, d);
}

function quote(page, size, d) {
  const W = size.w, H = size.h;
  page.elements.push(...frame(size, d.eyebrow),
    txt("“", M - 10, 120, 300, 300, { name: "Кавычка", font: "heading", size: 360, color: "@primary", lineHeight: 1, opacity: 0.85 }));
  const text = d.text ?? "Текст цитаты";
  const hasPhoto = !!d.photos?.[0];
  const textH = H - (hasPhoto ? 760 : 620);
  page.elements.push(txt(text, M, 390, W - 2 * M, textH, { name: "Цитата", role: "text", font: "heading", weight: 400, lineHeight: 1.2, size: fitSize(text, W - 2 * M, textH, 64, 30, 1.2) }));
  if (hasPhoto) page.elements.push(photo(M, H - 330, 200, 200, { assetId: d.photos[0], shape: "circle", radius: 100, borderWidth: 6, borderColor: "@primary" }));
  page.elements.push(txt(d.author ? "— " + d.author : "— Автор", hasPhoto ? M + 230 : M, H - 280, W - 2 * M - (hasPhoto ? 230 : 0), 90, { name: "Автор цитаты", role: "author", size: 40, weight: 800, color: "@accent", valign: "middle" }));
}

function gallery(page, size, d) {
  const W = size.w, H = size.h;
  page.elements.push(...frame(size, d.eyebrow));
  const caption = d.caption ?? "";
  const top = 140, bottom = H - (caption ? 250 : 110), gap = 24;
  const w = (W - 2 * M - gap) / 2, h = (bottom - top - gap) / 2;
  for (let i = 0; i < 4; i++) {
    const c = i % 2, r = Math.floor(i / 2);
    page.elements.push(photo(Math.round(M + c * (w + gap)), Math.round(top + r * (h + gap)), Math.round(w), Math.round(h), { assetId: d.photos?.[i] || null, placeholder: d.photoHints?.[i] || `Фото ${i + 1}`, slot: i + 1, radius: 28 }));
  }
  page.elements.push(txt(caption, M, bottom + 24, W - 2 * M, 110, { name: "Подпись", role: "text", size: fitSize(caption, W - 2 * M, 110, 36, 22), color: "@muted", hidden: !caption }));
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

export function buildSpoilerPage(templateId, size, data = null) {
  const page = newPage(templateId);
  page.showHeader = false;
  page.showFooter = false;
  const tpl = SPOILER_TEMPLATES.find(t => t.id === templateId);
  if (tpl) tpl.build(page, size, { data: data || {} });
  page.spoiler = { kind: templateId, status: data?.status || "confirmed" };
  page.title = data?.title ? String(data.title).slice(0, 40) : tpl?.name || "";
  return page;
}

/* ---------- AI file (spoiler content) -> cards ---------- */
// photoOf(assetRef) -> creative assetId or null; hintOf(assetRef) -> description for an empty frame.
export function pagesFromSpoiler(content, size, { photoOf = () => null, hintOf = () => "" } = {}) {
  const pages = [];
  const allPhotos = content.blocks.flatMap(b => b.media || []).map(m => m.asset);
  const firstPhoto = allPhotos.find(a => photoOf(a));
  pages.push(buildSpoilerPage("spoiler-cover", size, {
    title: [content.emoji, content.title].filter(Boolean).join(" "), subtitle: content.subtitle || "", intro: content.intro || "",
    photos: [firstPhoto ? photoOf(firstPhoto) : null], photoHint: firstPhoto ? "" : hintOf(allPhotos[0]) || "Главное фото обложки"
  }));
  let eyebrow = DEFAULT_EYEBROW;
  const photosOf = list => list.map(a => photoOf(a));
  const hintsOf = list => list.map(a => hintOf(a) || "Перетащи сюда фото");
  for (const b of content.blocks) {
    const media = (b.media || []).map(m => m.asset);
    if (b.kind === "heading") { eyebrow = String(b.title || DEFAULT_EYEBROW).toLocaleUpperCase("ru"); continue; }
    if (b.kind === "news") {
      const data = { eyebrow, emoji: b.emoji || "", title: b.title, text: b.text || "", status: b.status || "confirmed", photos: photosOf(media.slice(0, 2)), photoHints: hintsOf(media.slice(0, 2)) };
      pages.push(buildSpoilerPage(media.length >= 2 ? "spoiler-news2" : media.length ? "spoiler-news" : "spoiler-text", size, data));
      for (let i = 2; i < media.length; i += 4) pages.push(buildSpoilerPage("spoiler-gallery", size, { eyebrow, photos: photosOf(media.slice(i, i + 4)), photoHints: hintsOf(media.slice(i, i + 4)), caption: "" }));
    } else if (b.kind === "text") {
      pages.push(buildSpoilerPage("spoiler-text", size, { eyebrow, emoji: "", title: "", text: b.text }));
    } else if (b.kind === "quote") {
      pages.push(buildSpoilerPage("spoiler-quote", size, { eyebrow, text: b.text, author: b.author || "" }));
    } else if (b.kind === "media") {
      for (let i = 0; i < media.length; i += 4) pages.push(buildSpoilerPage("spoiler-gallery", size, { eyebrow, photos: photosOf(media.slice(i, i + 4)), photoHints: hintsOf(media.slice(i, i + 4)), caption: i === 0 ? b.caption || "" : "" }));
    }
  }
  pages.push(buildSpoilerPage("spoiler-final", size));
  return pages;
}

/* ---------- cards -> post text ---------- */
const roleText = (page, role) => {
  const item = page.elements.find(e => e.type === "text" && e.role === role && !e.hidden);
  return item ? String(item.text || "").trim() : "";
};

// Collects the spoiler content (same shape as the AI file) from the cards, in card order.
export function spoilerFromIssue(issue) {
  const extra = issue.spoiler || {};
  const content = { title: issue.title || "Спойлеры", subtitle: "", intro: "", sources: extra.sources || [], hashtags: extra.hashtags || "", blocks: [] };
  let eyebrow = DEFAULT_EYEBROW;
  issue.pages.forEach((page, index) => {
    const kind = page.spoiler?.kind || page.template;
    const title = roleText(page, "title"), text = roleText(page, "text");
    if (kind === "spoiler-cover" && index === 0) {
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
    if (kind === "spoiler-quote") { if (text) content.blocks.push({ kind: "quote", text, author: roleText(page, "author").replace(/^—\s*/, "") }); return; }
    if (kind === "spoiler-gallery") { if (text) content.blocks.push({ kind: "text", text }); return; }
    if (kind === "spoiler-final") return;
    const emoji = roleText(page, "emoji");
    const chip = roleText(page, "status");
    const status = !chip ? "confirmed" : /НАМ[ЁЕ]К|ТИЗЕР/i.test(chip) ? "teaser" : "rumor";
    if (title) content.blocks.push({ kind: "news", emoji, title, text, status });
    else if (text) content.blocks.push({ kind: "text", text });
    else {
      // own cards: every visible text without a role, in order
      const loose = page.elements.filter(e => e.type === "text" && !e.hidden && !e.role && !/\{page\}|t\.me\/pkxdportal|PK XD PORTAL/.test(e.text || "")).map(e => String(e.text || "").trim()).filter(Boolean);
      if (loose.length) content.blocks.push({ kind: "text", text: loose.join("\n") });
    }
  });
  for (const link of extra.links || []) content.blocks.push({ kind: "link", ...link });
  return content;
}
