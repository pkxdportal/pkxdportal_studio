// Page templates for the other studio tools: rules cards, chest cards and avatars.
// They use the same elements as the magazine, so everything stays editable.
import { el, newPage } from "./model.js";
import { SPOILER_TEMPLATES, buildSpoilerPage, fitSize } from "./spoiler-cards.js";
import { POST_EXTRA_TEMPLATES } from "./templates-post.js";

const BADGE = "assets/portal-badge.png";

// Text of the official chat rules lives in rules-data.js (window.PKXDRulesData).
const RULES_UI = {
  ru: {
    penalties: { eyebrow: "ПРАВИЛА ЧАТОВ", title: "Наказания", subtitle: "Три уровня. Решение зависит от нарушения и контекста.", tags: ["НАРУШЕНИЕ", "ПРЕДУПРЕЖДЕНИЕ", "НАВСЕГДА"] },
    filters: { eyebrow: "НАСТРОЙ ЧАТ ПОД СЕБЯ", chips: ["Мат", "Оскорбления", "Шипперство", "ЛГБТ-темы"], open: "Открой бота", bot: "@pkxdportal_zornik_bot" },
    important: { eyebrow: "ПЕРЕД ОТПРАВКОЙ СООБЩЕНИЯ", title: "Что важно знать", subtitle: "Короткие условия, которые дополняют основные наказания.", where: "FAQ", outside: "ДЕЙСТВИЯ ВНЕ ПОРТАЛА", appealAsk: "Нужно снять наказание?", appeal: "Некоторые наказания можно снять по ссылке", footer: "Сохрани карточки, чтобы правила всегда были под рукой" }
  },
  en: {
    penalties: { eyebrow: "CHAT RULES", title: "Penalties", subtitle: "Three levels. The decision depends on the violation and context.", tags: ["VIOLATION", "WARNING", "PERMANENT"] },
    filters: { eyebrow: "SET UP THE CHAT FOR YOU", chips: ["Swearing", "Insults", "Shipping", "LGBT topics"], open: "Open the bot", bot: "@pkxdportal_zornik_bot" },
    important: { eyebrow: "BEFORE YOU SEND A MESSAGE", title: "Good to know", subtitle: "Short conditions that complement the main punishments.", where: "FAQ", outside: "ACTIONS OUTSIDE THE PORTAL", appealAsk: "Need a punishment removed?", appeal: "Some punishments can be appealed via the link", footer: "Save these cards to keep the rules at hand" }
  }
};

const rulesCopy = lang => window.PKXDRulesData?.copy?.[lang] || window.PKXDRulesData?.copy?.ru || null;

const txt = (text, x, y, w, h, extra = {}) => el("text", { name: "Текст", text, x, y, w, h, font: "body", size: 30, weight: 600, color: "@text", lineHeight: 1.2, ...extra });
const box = (x, y, w, h, extra = {}) => el("shape", { name: "Плашка", x, y, w, h, fill: "@surface", radius: 28, ...extra });
const chip = (text, x, y, w, h, extra = {}) => txt(text, x, y, w, h, { name: "Плашка с текстом", size: 22, weight: 800, align: "center", valign: "middle", bg: "@primary", color: "#ffffff", radius: h / 2, padding: 4, ...extra });

// Logo, name and page counter on top; note and channel at the bottom.
function brandFrame(size, note = "") {
  const W = size.w, H = size.h;
  return [
    el("image", { name: "Значок Портала", src: BADGE, x: 60, y: 44, w: 70, h: 70, fit: "contain", radius: 0, shadow: false, locked: false }),
    txt("PK XD PORTAL", 146, 60, 520, 44, { name: "Название", size: 30, weight: 800, letterSpacing: 6 }),
    chip("{page} / {pages}", W - 220, 56, 160, 50, { name: "Номер карточки", bg: "@surface", size: 24 }),
    txt(note, 60, H - 80, W - 420, 52, { name: "Подпись снизу", size: note.length > 48 ? 20 : 24, weight: 600, color: "@muted", valign: "middle", lineHeight: 1.15 }),
    txt("t.me/pkxdportal", W - 360, H - 76, 300, 40, { name: "Канал", size: 24, weight: 800, align: "right" })
  ];
}
// Square cards (1080 x 1080, like the old rules editor) get a tighter layout than tall ones.
const isSquare = size => size.h < 1250;
/* ---------- rules ---------- */
// The layout repeats the first rules editor pixel by pixel on 1080 x 1080; taller cards stretch the boxes.
const rtxt = (text, x, y, w, h, extra = {}) => txt(text, x, y, w, h, { weight: 800, ...extra });
const plate = (x, y, w, h, name, extra = {}) => box(x, y, w, h, { name, fill: "@surface:0.92", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", radius: 20, edge: "", ...extra });
const tint = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
// Width of a small label: bold capitals and digits of Exo 2.
const labelWidth = (text, size, pad) => Math.round([...text].reduce((sum, c) => sum + (/[ШЩЖМЮФWM]/.test(c) ? 0.9 : /[шщжмюфwm]/.test(c) ? 0.84 : /[IlJ1ijt.,: ]/.test(c) ? 0.33 : /[А-ЯA-Z]/.test(c) ? 0.69 : 0.585), 0) * size + pad * 2);

// Largest size at which a note fits into its narrow box.
const noteFit = (text, room, lang) => {
  let size = text.length > 80 && room > 200 ? 23 : 25;
  while (size > 14 && Math.ceil(text.length * size * (lang === "en" ? 0.64 : 0.6) / 187) * size * 1.16 > room) size -= 0.5;
  return size;
};

function rulesFrame(page, size, { eyebrow, title, subtitle, note, first }) {
  const W = size.w, H = size.h, up = first ? 0 : 7;
  page.elements.push(
    el("image", { name: "Значок Портала", src: BADGE, x: 48, y: 40, w: 44, h: 44, fit: "contain", radius: 0, shadow: false }),
    rtxt("PK XD PORTAL", 103, 50, 400, 24, { name: "Название", font: "Orbitron", size: 19, weight: 900, letterSpacing: 3.23, lineHeight: 1.26, opacity: 0.9 }),
    rtxt("{page} / {pages}", W - 176, 40, 128, 44, { name: "Номер карточки", font: "Orbitron", size: 18, weight: 900, letterSpacing: 2.16, align: "center", valign: "middle", color: "rgba(255,255,255,0.72)", bg: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)", radius: 22 }),
    rtxt(eyebrow, 48, 109, W - 96, 21, { name: "Надзаголовок", size: 17, weight: 900, color: "@primary", glow: "@primary:0.43", glowSize: 18, letterSpacing: 3.06, lineHeight: 1.2, uppercase: true }),
    rtxt(title, 48, 136 - up, W - 96, 68, { name: "Заголовок", font: "heading", size: 70, weight: 900, letterSpacing: -3.15, lineHeight: 0.97 }),
    rtxt(subtitle, 48, 214 - up * 2.43, W - 96, 28, { name: "Подзаголовок", size: 22, weight: 700, lineHeight: 1.24, opacity: 0.78 }),
    rtxt(note, 48, H - 53, W - 300, 24, { name: "Подпись снизу", size: 19, lineHeight: 1.2, opacity: 0.67 }),
    rtxt("t.me/pkxdportal", W - 268, H - 53, 220, 24, { name: "Канал", size: 19, weight: 900, lineHeight: 1.2, align: "right", color: "#ffffff" })
  );
}

// data: own levels from an AI file; without it the official rules are written.
function rulesPenalties(page, size, lang, data = null) {
  if (data) { rulesLevels(page, size, lang, data); return; }
  const ui = RULES_UI[lang].penalties, copy = rulesCopy(lang), W = size.w, more = Math.max(0, size.h - 1080) / 3;
  rulesFrame(page, size, { ...ui, note: copy?.penalties.footer || "", first: true });
  (copy?.penalties.sections || []).slice(0, 3).forEach((s, i) => {
    const h = Math.round(241 + more), y = Math.round(261 + i * (255 + more)), many = s.items.length > 4;
    const itemSize = many ? (more ? 24 : 20) : more ? 28 : 24, noteSize = noteFit(s.note, h - 50, lang);
    page.elements.push(
      plate(48, y, W - 96, h, `Карточка ${i + 1}`, { radius: 22, borderColor: tint(s.color, 0.34), edge: s.color, edgeGlow: tint(s.color, 0.4) }),
      rtxt(String(i + 1).padStart(2, "0"), 71, y + 20, 80, 20, { name: "Номер", font: "Orbitron", size: 18, weight: 900, color: s.color, letterSpacing: 2.88, lineHeight: 1.05 }),
      rtxt(ui.tags[i] || "", 71, y + 47, labelWidth(ui.tags[i] || "", 13.7, 10), 26, { name: "Метка", size: 13, weight: 900, color: s.color, letterSpacing: 0.7, lineHeight: 1.05, align: "center", valign: "middle", bg: tint(s.color, 0.1), borderWidth: 1, borderColor: tint(s.color, 0.34), radius: 13 }),
      rtxt(s.name, 71, y + 82, 175, 49, { name: "Наказание", font: "heading", size: 52, weight: 900, letterSpacing: -1.82, lineHeight: 0.94 }),
      rtxt(s.duration, 71, y + 137, 162, 60, { name: "Срок", size: 27, weight: 900, color: s.color, lineHeight: 1.08 }),
      rtxt(s.items.join("\n"), 247, y + 21, 528, h - 40, { name: "Нарушения", size: itemSize, bullets: s.color, lineGap: many ? 3 : 5, lineHeight: many ? 1.07 : 1.12, opacity: 0.94 }),
      box(793, y + 20, W - 860, h - 40, { name: "Пояснение (фон)", fill: "rgba(255,255,255,0.05)", borderWidth: 1, borderColor: tint(s.color, 0.22), radius: 17 }),
      rtxt(s.note, 810, y + 38, W - 893, h - 70, { name: "Пояснение", size: noteSize, weight: 700, lineHeight: 1.16, color: "#ffffff", opacity: 0.82 })
    );
  });
}

const LEVEL_COLORS = ["#ffe36a", "#ffb657", "#ff557d"];
const ownFrame = (page, size, lang, data) => {
  rulesFrame(page, size, { eyebrow: RULES_UI[lang].penalties.eyebrow, title: data.title || "", subtitle: data.subtitle || "", note: data.footer || "", first: true });
  const fit = (name, w, h, max, min, lh) => { const e = page.elements.find(x => x.name === name); e.size = fitSize(e.text, w, h, max, min, lh, "heading"); };
  fit("Заголовок", size.w - 96, 84, 70, 34, 0.97);
  fit("Подзаголовок", size.w - 96, 34, 22, 14, 1.24);
};
// The same card as «Наказания» with any one, two or three levels.
function rulesLevels(page, size, lang, data) {
  const W = size.w, levels = data.levels.slice(0, 3), n = levels.length, gap = 14, h = Math.floor((size.h - 68 - 261 - gap * (n - 1)) / n);
  ownFrame(page, size, lang, data);
  levels.forEach((s, i) => {
    const color = LEVEL_COLORS[n === 1 ? 2 : n === 2 ? i * 2 : i], y = 261 + i * (h + gap), side = !!s.note, tall = Math.min(h, 420);
    const nameY = Math.round(Math.max(y + 48, y + h / 2 - (s.duration ? 54 : 28)));
    const word = Math.max(1, ...(s.note || "").split(/\s+/).map(v => [...v].length)); // the longest word must not break
    const itemsW = side ? 500 : W - 350;
    page.elements.push(
      plate(48, y, W - 96, h, `Карточка ${i + 1}`, { radius: 22, borderColor: tint(color, 0.34), edge: color, edgeGlow: tint(color, 0.4) }),
      rtxt(String(i + 1).padStart(2, "0"), 71, y + 22, 80, 20, { name: "Номер", font: "Orbitron", size: 18, weight: 900, color, letterSpacing: 2.88, lineHeight: 1.05 }),
      rtxt(s.name, 71, nameY, 190, 56, { name: "Наказание", font: "heading", size: Math.min(52, Math.floor(190 / (Math.max(3, [...s.name].length) * 0.66))), weight: 900, letterSpacing: -1, lineHeight: 0.94, valign: "middle" }),
      ...(s.duration ? [rtxt(s.duration, 71, nameY + 64, 185, Math.min(100, y + h - nameY - 76), { name: "Срок", size: fitSize(s.duration, 185, 76, 27, 16, 1.08), weight: 900, color, lineHeight: 1.08 })] : []),
      rtxt(s.items.join("\n"), 275, y + 21, itemsW, h - 40, { name: "Нарушения", size: fitSize(s.items.join("\n"), itemsW - 34, h - 40 - s.items.length * 8, n === 3 ? 30 : 36, 15, 1.14), bullets: color, lineGap: 7, lineHeight: 1.14, opacity: 0.94, valign: "middle" }));
    if (side) page.elements.push(
      box(793, y + 20, W - 860, h - 40, { name: "Пояснение (фон)", fill: "rgba(255,255,255,0.05)", borderWidth: 1, borderColor: tint(color, 0.22), radius: 17 }),
      rtxt(s.note, 810, y + 38, W - 893, h - 76, { name: "Пояснение", size: Math.min(28, Math.floor((W - 893) / (word * 0.64)), noteFit(s.note, tall - 76, lang) + (n < 3 ? 2 : 0)), weight: 700, lineHeight: 1.16, color: "#ffffff", opacity: 0.82, valign: "middle" }));
  });
}

function rulesFilters(page, size, lang) {
  const ui = RULES_UI[lang].filters, copy = rulesCopy(lang)?.filters, W = size.w, more = Math.max(0, size.h - 1080) / 3;
  if (!copy) return;
  rulesFrame(page, size, { eyebrow: ui.eyebrow, title: copy.title, subtitle: copy.subtitle, note: copy.footer });
  page.elements.push(
    plate(48, 242, W - 96, 90, "Вступление (фон)", { radius: 19, borderColor: "rgba(255,255,255,0.12)", edge: "@primary", edgeWidth: 4, edgeGlow: "@primary:0.43" }),
    rtxt(copy.intro, 73, 261, W - 160, 54, { name: "Вступление", size: 22.5, lineHeight: 1.14, opacity: 0.9 })
  );
  let x = 48;
  ui.chips.forEach(name => {
    const w = labelWidth(name, 20, 15);
    page.elements.push(rtxt(name, x, 345, w, 38, { name: "Фильтр", size: 20, lineHeight: 1, align: "center", valign: "middle", color: "rgba(255,255,255,0.78)", bg: "rgba(255,255,255,0.055)", borderWidth: 1, borderColor: "rgba(255,255,255,0.11)", radius: 19 }));
    x += w + 8;
  });
  page.elements.push(
    plate(48, 395, W - 96, 114, "Бот (фон)", { borderColor: "@primary:0.36" }),
    box(67, 412, 68, 68, { name: "Рамка бота", fill: "@primary", fill2: "@secondary", radius: 18 }),
    el("image", { name: "Значок бота", src: "assets/rules/zornik.webp", x: 70, y: 415, w: 62, h: 62, radius: 15, shadow: false }),
    rtxt(ui.open, 151, 412, 620, 22, { name: "Открой бота", size: 17.5, weight: 700, letterSpacing: 0.5, lineHeight: 1.08, color: "rgba(255,255,255,0.58)" }),
    rtxt(ui.bot, 151, 433, 620, 34, { name: "Бот", size: 27, weight: 700, letterSpacing: -0.54, lineHeight: 1.05 }),
    rtxt(copy.botPath, 793, 412, W - 860, 80, { name: "Путь в боте", size: 17, weight: 900, lineHeight: 1.15, color: "@primary", valign: "middle", bg: "rgba(255,255,255,0.055)", borderWidth: 1, borderColor: "@primary:0.36", radius: 13, padding: 8 })
  );
  copy.steps.slice(0, 3).forEach((s, i) => {
    const h = Math.round(154 + more), y = Math.round(523 + i * (167 + more));
    page.elements.push(
      plate(48, y, W - 96, h, `Шаг ${i + 1}`, { radius: 21, edge: "@primary:0.65", edgeWidth: 3 }),
      rtxt(String(i + 1).padStart(2, "0"), 71, y + 20, 52, 52, { name: "Номер шага", font: "Orbitron", size: 17, weight: 900, letterSpacing: 1.36, align: "center", valign: "middle", color: "@primary", bg: "@primary:0.11", borderWidth: 1, borderColor: "@primary:0.36", radius: 15 }),
      rtxt(s.title, 147, y + 21, W - 218, 42, { name: "Шаг", size: 39, weight: 900, lineHeight: 1.02 }),
      rtxt(s.text, 147, y + 68, W - 218, h - 78, { name: "Пояснение", size: 31, weight: 700, lineHeight: 1.1, color: "#ffffff", opacity: 0.75 })
    );
  });
}

function rulesImportant(page, size, lang) {
  const ui = RULES_UI[lang].important, copy = rulesCopy(lang)?.important, W = size.w, more = Math.max(0, size.h - 1080);
  if (!copy) return;
  rulesFrame(page, size, { ...ui, note: ui.footer });
  const big = Math.round(309 + more * 0.5), pairY = 338 + big, pairH = Math.round(220 + more * 0.5), half = (W - 108) / 2;
  page.elements.push(
    plate(48, 242, W - 96, 70, "Где (фон)", { radius: 19, borderColor: "@primary:0.36" }),
    rtxt(ui.where, 67, 261, 42, 27, { name: "Метка", size: 11, weight: 900, letterSpacing: 0.33, lineHeight: 1.1, uppercase: true, align: "center", valign: "middle", color: "#06101a", bg: "@primary", radius: 11 }),
    rtxt(copy.scope, 121, 260, W - 190, 34, { name: "Где действуют", size: 29, lineHeight: 1.12, color: "#ffffff" }),
    plate(48, 325, W - 96, big, "Вне Портала (фон)", { borderColor: "rgba(255,255,255,0.11)", edge: "@secondary", edgeWidth: 4, edgeGlow: "@primary:0.43" }),
    rtxt(ui.outside, 75, 350, W - 150, 22, { name: "Метка", size: 19, weight: 900, color: "@primary", letterSpacing: 1.9, lineHeight: 1.08, uppercase: true }),
    rtxt(copy.outside, 75, 381, W - 150, big - 74, { name: "Вне Портала", size: 38, weight: 800, lineHeight: 1.1, color: "#ffffff", opacity: 0.91 })
  );
  ["!", "✓"].forEach((sign, i) => {
    const x = 48 + i * (half + 12);
    page.elements.push(
      plate(x, pairY, half, pairH, `Важно ${i + 1} (фон)`),
      rtxt(sign, x + 22, pairY + 21, 52, 52, { name: "Значок", size: 21, weight: 900, align: "center", valign: "middle", color: "#06101a", bg: "@primary", radius: 15 }),
      rtxt(copy.important[i] || "", x + 90, pairY + 21, half - 112, pairH - 40, { name: `Важно ${i + 1}`, size: 32, lineHeight: 1.1 })
    );
  });
  const y = size.h - 200;
  page.elements.push(
    plate(48, y, W - 96, 132, "Обжалование (фон)", { borderColor: "@primary:0.36", edge: "@primary", edgeWidth: 4, edgeGap: 0 }),
    rtxt(ui.appealAsk, 72, y + 20, 660, 20, { name: "Вопрос", size: 18, lineHeight: 1.08, color: "@primary" }),
    rtxt(ui.appeal, 72, y + 43, 666, 74, { name: "Обжалование", size: 34, weight: 900, lineHeight: 1.04, color: "#ffffff" }),
    rtxt(copy.appealLink, W - 324, y + 20, 255, 45, { name: "Ссылка", size: 19, weight: 900, lineHeight: 1.08, align: "center", valign: "middle", color: "#08101b", bg: "@primary", radius: 13 })
  );
}

function rulesText(page, size, lang = "ru", data = null) {
  const hh = size.h - 329;
  if (data) {
    const text = data.items.join("\n"), w = size.w - 160;
    ownFrame(page, size, lang, data);
    page.elements.push(
      plate(48, 261, size.w - 96, hh, "Плашка", { radius: 22, borderColor: "@primary:0.34", edge: "@primary", edgeGlow: "@primary:0.4" }),
      rtxt(text, 80, 290, w, hh - 58, { name: "Пункты", size: fitSize(text, w - 50, hh - 58 - data.items.length * 18, 52, 18, 1.2), bullets: "@primary", lineGap: 18, lineHeight: 1.2, valign: "middle" }));
    return;
  }
  rulesFrame(page, size, { eyebrow: "ПРАВИЛА ЧАТОВ", title: "Заголовок", subtitle: "Короткое пояснение под заголовком.", note: "", first: true });
  page.elements.push(
    plate(48, 261, size.w - 96, hh, "Плашка", { radius: 22, borderColor: "@primary:0.34", edge: "@primary", edgeGlow: "@primary:0.4" }),
    rtxt("Пункт правил\nЕщё один пункт\nИ ещё один", 80, 290, size.w - 160, hh - 58, { name: "Пункты", size: 34, bullets: "@primary", lineGap: 12, lineHeight: 1.2 }));
}

/* ---------- chests ---------- */
// data: { title, photos: [{ assetId, hint, caption }] } from an AI file.
function chestCard(page, size, count, data = null) {
  const W = size.w, H = size.h, heading = data?.title ? data.title.toUpperCase() : "СУНДУКИ";
  page.elements.push(
    txt(heading, 60, 54, W - 120, 120, { name: "Заголовок", font: "heading", size: data ? Math.min(100, Math.floor((W - 130) / ([...heading].length * 0.76))) : 100, weight: 400, align: "center", shadow: true }),
    el("image", { name: "Значок Портала", src: BADGE, x: W / 2 - 150, y: H - 82, w: 46, h: 46, fit: "contain", radius: 0, shadow: false }),
    txt("PK XD PORTAL", W / 2 - 94, H - 76, 260, 36, { name: "Подпись", size: 24, weight: 800, letterSpacing: 4, color: "@muted" })
  );
  const top = 200, bottom = H - 110, gap = 34;
  const cols = count >= 4 ? 2 : 1, rows = Math.ceil(count / cols);
  const cw = (W - 120 - gap * (cols - 1)) / cols, ch = (bottom - top - gap * (rows - 1)) / rows;
  for (let i = 0; i < count; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const alone = cols === 2 && i === count - 1 && count % 2 === 1; // the last one of five stands in the middle
    const x = Math.round(alone ? (W - cw) / 2 : 60 + c * (cw + gap)), y = Math.round(top + r * (ch + gap));
    const photo = data?.photos[i];
    const badge = Math.round(Math.min(96, Math.max(60, ch * 0.2)));
    page.elements.push(
      el("image", { name: `Фото ${i + 1}`, slot: i + 1, x, y, w: Math.round(cw), h: Math.round(ch), radius: 34, borderWidth: 6, borderColor: "@primary", assetId: photo?.assetId || null, placeholder: photo?.hint || `Фото ${i + 1}` }),
      el("shape", { name: `Кружок ${i + 1}`, shape: "circle", x: x + 18, y: y + 18, w: badge, h: badge, fill: "@primary", fill2: "@secondary", radius: 0 }),
      txt(String(i + 1), x + 18, y + 18, badge, badge, { name: `Номер ${i + 1}`, font: "heading", size: Math.round(badge * 0.62), weight: 400, align: "center", valign: "middle", lineHeight: 1 })
    );
    if (photo?.caption) {
      const fs = cols === 2 ? 26 : 32, hh = Math.round(fs * 1.8), ww = Math.min(Math.round(cw) - 40, Math.round(photo.caption.length * fs * 0.64 + fs * 1.6));
      page.elements.push(txt(photo.caption, Math.round(x + (cw - ww) / 2), Math.round(y + ch - hh - 20), ww, hh, { name: `Подпись ${i + 1}`, size: fitSize(photo.caption, ww - 16, hh - 2, fs, 16, 1.1), weight: 800, align: "center", valign: "middle", lineHeight: 1.1, bg: "@surface", radius: hh / 2, padding: 4 }));
    }
  }
}

/* ---------- avatars ---------- */
// Layers taken from the team's own drawings (assets/avatar). role "portal": follows the portal colour.
const AV = "assets/avatar/";
const layer = (size, name, file, extra = {}) => el("image", { name, src: AV + file, x: 0, y: 0, w: size.w, h: size.h, radius: 0, shadow: false, fit: "contain", locked: true, ...extra });
const person = (size, x, y, w, h, extra = {}) => {
  const slot = { x: Math.round(size.w * x), y: Math.round(size.h * y), w: Math.round(size.w * w), h: Math.round(size.h * h) };
  return el("image", { name: "Персонаж", role: "character", ...slot, slotBox: slot, radius: 0, shadow: false, fit: "contain", placeholder: "Нажми дважды и выбери персонажа", ...extra });
};
const avatarTitle = (text, y, h, sizePx, extra = {}) => txt(text, 70, y, 1010, h, { name: "Надпись", font: "Orbitron", size: sizePx, weight: 900, align: "center", valign: "middle", lineHeight: 1, color: "#ffffff", shadow: true, ...extra });

function avatarHero(page, size) {
  page.elements.push(
    layer(size, "Портал", "portal-back.webp", { role: "portal" }),
    person(size, 0.235, 0.155, 0.69, 0.845),
    layer(size, "Нижний край портала", "portal-front.webp", { role: "portal" }),
    txt("Имя", 88, 52, 400, 340, { name: "Имя по кругу", font: "Nunito", size: 86, weight: 900, color: "#dcf7ff", align: "center", valign: "middle", lineHeight: 1, opacity: 0.2, rot: -39, arc: 45, role: "name" })
  );
}
function avatarChannel(page, size) {
  page.elements.push(
    layer(size, "Картинка в круге", "winter-scene.webp", { fit: "cover", locked: false }),
    el("image", { name: "Портал", src: AV + "badge.webp", x: 128, y: 43, w: 821, h: 855, radius: 0, shadow: false, fit: "contain" }),
    layer(size, "Рамка", "channel-frame.webp"),
    avatarTitle("PK XD\nPORTAL", 378, 360, 160)
  );
}
function avatarScene(page, size) {
  page.elements.push(
    el("image", { name: "Картинка в круге", x: 0, y: 0, w: size.w, h: size.h, radius: 0, shadow: false, placeholder: "Нажми дважды и выбери картинку" }),
    layer(size, "Рамка", "channel-frame.webp"),
    avatarTitle("PORTAL", 790, 150, 120)
  );
}
function avatarParty(page, size) {
  page.elements.push(
    layer(size, "Фон", "party-back.webp", { role: "portal" }),
    txt("Вас уже", 90, 34, 900, 96, { name: "Надпись", font: "Exo 2", size: 92, weight: 800, align: "center", valign: "middle", lineHeight: 1, color: "#7df9ec", shadow: true }),
    txt("700", 90, 104, 900, 300, { name: "Число", font: "Exo 2", size: 320, weight: 900, align: "center", valign: "middle", lineHeight: 0.95, color: "#7df9ec", shadow: true }),
    person(size, 0.01, 0.5, 0.36, 0.5, { name: "Персонаж слева", placeholder: "Второй" }),
    person(size, 0.63, 0.5, 0.36, 0.5, { name: "Персонаж справа", placeholder: "Третий" }),
    person(size, 0.24, 0.3, 0.52, 0.7, { name: "Персонаж в центре" })
  );
}

// Ordinary posts: picture with a title and text, text only, or a clean page.
function postPhoto(page, size) {
  const W = size.w, H = size.h, sq = isSquare(size);
  const photoH = Math.round(H * (sq ? 0.5 : 0.56));
  page.elements.push(
    el("image", { name: "Картинка поста", x: 60, y: 150, w: W - 120, h: photoH, radius: 32, placeholder: "Перетащи сюда картинку" }),
    txt("Заголовок поста", 60, 150 + photoH + 36, W - 120, sq ? 90 : 120, { name: "Заголовок", font: "heading", size: sq ? 64 : 76, weight: 400, lineHeight: 1.05 }),
    txt("Пара строк о главном.", 60, 150 + photoH + (sq ? 136 : 170), W - 120, H - photoH - (sq ? 390 : 430), { name: "Текст", size: sq ? 30 : 34, weight: 500, color: "@muted", lineHeight: 1.35 }));
}
function postText(page, size) {
  const W = size.w, H = size.h;
  page.elements.push(
    txt("ВАЖНОЕ", 60, 170, W - 120, 40, { name: "Надзаголовок", size: 28, weight: 800, color: "@primary", letterSpacing: 5 }),
    txt("Заголовок поста", 60, 220, W - 120, 220, { name: "Заголовок", font: "heading", size: 88, weight: 400, lineHeight: 1.05 }),
    txt("Текст поста. Пиши коротко и по делу: что случилось, что делать и где узнать больше.", 60, 470, W - 120, H - 620, { name: "Текст", size: 38, weight: 500, color: "@muted", lineHeight: 1.4 }));
}
const withFrame = build => (page, size) => { page.elements.push(...brandFrame(size).filter(e => e.name !== "Номер карточки" && e.name !== "Подпись снизу")); build(page, size); };

export const TOOL_TEMPLATES = {
  post: [
    { id: "post-photo", name: "Картинка и текст", icon: "🖼️", hint: "Большая картинка, заголовок и пара строк", build: withFrame(postPhoto) },
    { id: "post-text", name: "Только текст", icon: "📝", hint: "Крупный заголовок и текст", build: withFrame(postText) },
    { id: "post-brand", name: "Шапка и низ", icon: "🔮", hint: "Только значок Портала и ссылка на канал", build: (p, s) => p.elements.push(...brandFrame(s).filter(e => e.name !== "Номер карточки" && e.name !== "Подпись снизу")) },
    ...POST_EXTRA_TEMPLATES,
    { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая страница, всё собираешь сам", build: () => {} }
  ],
  spoiler: SPOILER_TEMPLATES,
  rules: [
    { id: "rules-penalties", name: "Наказания", icon: "⚖️", hint: "Мут, варн и бан из официальных правил", build: (p, s, o) => rulesPenalties(p, s, o.lang, o.data) },
    { id: "rules-filters", name: "Что скрывать", icon: "🙈", hint: "Личные фильтры в боте", build: (p, s, o) => rulesFilters(p, s, o.lang) },
    { id: "rules-important", name: "Важно", icon: "❗", hint: "Где действуют правила и как обжаловать", build: (p, s, o) => rulesImportant(p, s, o.lang) },
    { id: "rules-text", name: "Своя карточка", icon: "📝", hint: "Заголовок и список пунктов", build: (p, s, o) => rulesText(p, s, o.lang, o.data) },
    { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая карточка", build: () => {} }
  ],
  chests: [1, 2, 3, 4, 6].map(n => ({ id: "chest-" + n, name: n === 1 ? "Одно окно" : `${n} окна`.replace("6 окна", "6 окон"), icon: "🎁", hint: `Заголовок и ${n} пронумерованных фото`, build: (p, s) => chestCard(p, s, n) }))
    .concat([{ id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая карточка", build: () => {} }]),
  avatar: [
    { id: "avatar-hero", name: "Персонаж в портале", icon: "🌀", hint: "Как у Зорника: портал, персонаж и имя по кругу", build: avatarHero },
    { id: "avatar-channel", name: "Аватарка канала", icon: "❄️", hint: "Как зимняя аватарка: картинка в круге, портал и надпись", build: avatarChannel },
    { id: "avatar-scene", name: "Своя картинка в круге", icon: "🖼️", hint: "Твоя картинка в рамке канала и надпись", build: avatarScene },
    { id: "avatar-party", name: "Праздник", icon: "🎉", hint: "Как «Вас уже 700»: несколько персонажей и надпись", build: avatarParty },
    { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистый квадрат", build: () => {} }
  ]
};

// Chest card with any number of photos, for AI files.
export function buildChestPage(size, data) {
  const page = newPage("chest-" + data.photos.length);
  page.showHeader = false;
  page.showFooter = false;
  chestCard(page, size, data.photos.length, data);
  return page;
}

export function buildToolPage(tool, templateId, size, options = {}) {
  if (tool === "spoiler") return buildSpoilerPage(templateId, size, options.data || null);
  const page = newPage(templateId);
  page.showHeader = false;
  page.showFooter = false;
  const tpl = (TOOL_TEMPLATES[tool] || []).find(t => t.id === templateId);
  if (tpl) tpl.build(page, size, { lang: "ru", ...options });
  if (tool === "rules") page.title = options.data?.title || tpl?.name || "";
  return page;
}
