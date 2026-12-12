// Page templates for the other studio tools: rules cards, chest cards and avatars.
// They use the same elements as the magazine, so everything stays editable.
import { el, newPage } from "./model.js";
import { SPOILER_TEMPLATES, buildSpoilerPage } from "./spoiler-cards.js";

const BADGE = "assets/portal-badge.png";

// Text of the official chat rules lives in rules-data.js (window.PKXDRulesData).
const RULES_UI = {
  ru: {
    penalties: { eyebrow: "ПРАВИЛА ЧАТОВ", title: "Наказания", subtitle: "Три уровня. Решение зависит от нарушения и контекста.", tags: ["НАРУШЕНИЕ", "ПРЕДУПРЕЖДЕНИЕ", "НАВСЕГДА"] },
    filters: { eyebrow: "НАСТРОЙ ЧАТ ПОД СЕБЯ", chips: ["Мат", "Оскорбления", "Шипперство", "ЛГБТ-темы"], open: "Открой бота", bot: "@pkxdportal_zornik_bot" },
    important: { eyebrow: "ПЕРЕД ОТПРАВКОЙ СООБЩЕНИЯ", title: "Что важно знать", subtitle: "Короткие условия, которые дополняют основные наказания.", where: "ГДЕ", outside: "ДЕЙСТВИЯ ВНЕ ПОРТАЛА", appealAsk: "Нужно снять наказание?", appeal: "Некоторые наказания можно снять по ссылке", footer: "Сохрани карточки, чтобы правила всегда были под рукой" }
  },
  en: {
    penalties: { eyebrow: "CHAT RULES", title: "Punishments", subtitle: "Three levels. The decision depends on the violation and context.", tags: ["VIOLATION", "WARNING", "FOREVER"] },
    filters: { eyebrow: "SET UP THE CHAT FOR YOU", chips: ["Swearing", "Insults", "Shipping", "LGBT topics"], open: "Open the bot", bot: "@pkxdportal_zornik_bot" },
    important: { eyebrow: "BEFORE YOU SEND A MESSAGE", title: "Good to know", subtitle: "Short conditions that complement the main punishments.", where: "WHERE", outside: "ACTIONS OUTSIDE THE PORTAL", appealAsk: "Need a punishment removed?", appeal: "Some punishments can be appealed via the link", footer: "Save these cards to keep the rules at hand" }
  }
};

const rulesCopy = lang => window.PKXDRulesData?.copy?.[lang] || window.PKXDRulesData?.copy?.ru || null;

const txt = (text, x, y, w, h, extra = {}) => el("text", { name: "Текст", text, x, y, w, h, font: "body", size: 30, weight: 600, color: "@text", lineHeight: 1.2, ...extra });
const box = (x, y, w, h, extra = {}) => el("shape", { name: "Плашка", x, y, w, h, fill: "@surface", radius: 28, ...extra });
const bar = (x, y, h, color) => el("shape", { name: "Полоска", x, y, w: 8, h, fill: color, radius: 4 });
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
const contentTop = size => isSquare(size) ? 276 : 370;
const titleBlock = (eyebrow, title, subtitle, size) => {
  const W = size.w, sq = isSquare(size);
  return [
    txt(eyebrow, 60, sq ? 128 : 150, W - 120, 32, { name: "Надзаголовок", size: sq ? 20 : 24, weight: 800, color: "@primary", letterSpacing: 5 }),
    txt(title, 60, sq ? 156 : 186, W - 120, sq ? 84 : 110, { name: "Заголовок", font: "heading", size: sq ? 74 : 92, weight: 400, lineHeight: 1.05 }),
    txt(subtitle, 60, sq ? 232 : 298, W - 120, 40, { name: "Подзаголовок", size: sq ? 24 : 30, weight: 600, color: "@muted" })
  ];
};
// Splits the free height between rows in the given proportions.
function rows(size, parts, gap = 18) {
  const top = contentTop(size), bottom = size.h - 100;
  const free = bottom - top - gap * (parts.length - 1);
  const total = parts.reduce((a, b) => a + b, 0);
  let y = top;
  return parts.map(part => { const h = Math.round(free * part / total); const r = { y, h }; y += h + gap; return r; });
}

function rulesPenalties(page, size, lang) {
  const ui = RULES_UI[lang].penalties, copy = rulesCopy(lang);
  const W = size.w, sq = isSquare(size);
  page.elements.push(...brandFrame(size, copy?.penalties.footer || ""), ...titleBlock(ui.eyebrow, ui.title, ui.subtitle, size));
  const sections = (copy?.penalties.sections || []).slice(0, 3);
  rows(size, [1, 1, 1.15], sq ? 14 : 22).forEach(({ y, h: cardH }, i) => {
    const s = sections[i];
    if (!s) return;
    const items = s.items.map(x => "• " + x).join("\n");
    const fit = Math.floor((cardH - 30) / (s.items.length * 1.3 + (s.items.some(x => x.length > 34) ? 1 : 0)));
    const itemSize = Math.max(17, Math.min(sq ? 24 : 28, fit));
    const noteBox = sq ? 250 : 250;
    page.elements.push(
      box(60, y, W - 120, cardH, { name: `Карточка ${i + 1}` }),
      bar(60, y, cardH, s.color),
      txt(String(i + 1).padStart(2, "0"), 90, y + (sq ? 14 : 22), 80, 30, { name: "Номер", size: sq ? 22 : 26, weight: 800, color: s.color }),
      chip(ui.tags[i] || "", 90, y + (sq ? 44 : 60), 190, sq ? 28 : 34, { name: "Метка", size: sq ? 14 : 17, bg: s.color, color: "#1a1020" }),
      txt(s.name, 90, y + (sq ? 76 : 102), 250, sq ? 60 : 76, { name: "Наказание", font: "heading", size: sq ? 50 : 62, weight: 400 }),
      txt(s.duration, 90, y + (sq ? 136 : 180), 230, sq ? 60 : 70, { name: "Срок", size: sq ? 22 : 28, weight: 800, color: s.color, lineHeight: 1.1 }),
      txt(items, 340, y + 16, W - 120 - 280 - noteBox - 30, cardH - 28, { name: "Нарушения", size: itemSize, weight: 700, lineHeight: 1.28, valign: "middle" }),
      box(W - 60 - noteBox - 14, y + 14, noteBox, cardH - 28, { name: "Пояснение (фон)", fill: "@bg", radius: 20 }),
      txt(s.note, W - 60 - noteBox, y + 24, noteBox - 28, cardH - 48, { name: "Пояснение", size: Math.max(15, Math.min(sq ? 20 : 25, Math.floor((cardH - 48) / Math.ceil(s.note.length / 17) / 1.25))), weight: 600, color: "@muted", lineHeight: 1.25, valign: "middle" })
    );
  });
}

function rulesFilters(page, size, lang) {
  const ui = RULES_UI[lang].filters, copy = rulesCopy(lang)?.filters;
  const W = size.w, sq = isSquare(size);
  if (!copy) return;
  page.elements.push(...brandFrame(size, copy.footer), ...titleBlock(ui.eyebrow, copy.title, copy.subtitle, size));
  const [intro, chips, bot, ...steps] = rows(size, [sq ? 0.75 : 0.85, sq ? 0.42 : 0.5, sq ? 0.95 : 1.3, 1, 1, 1], sq ? 12 : 18);
  page.elements.push(
    box(60, intro.y, W - 120, intro.h, { name: "Вступление (фон)" }), bar(60, intro.y, intro.h, "@primary"),
    txt(copy.intro, 90, intro.y + 6, W - 170, intro.h - 12, { name: "Вступление", size: sq ? 21 : 26, weight: 700, valign: "middle" })
  );
  let x = 60;
  ui.chips.forEach(name => {
    const w = 34 + name.length * (sq ? 13 : 16);
    page.elements.push(chip(name, x, chips.y, w, chips.h, { name: "Фильтр", bg: "@surface", size: sq ? 19 : 24 }));
    x += w + 10;
  });
  const icon = Math.min(80, bot.h - 30);
  page.elements.push(
    box(60, bot.y, W - 120, bot.h, { name: "Бот (фон)" }),
    el("image", { name: "Значок бота", src: BADGE, x: 84, y: bot.y + (bot.h - icon) / 2, w: icon, h: icon, fit: "contain", radius: 20, shadow: false }),
    txt(ui.open, 104 + icon, bot.y + bot.h / 2 - (sq ? 34 : 42), 400, 30, { name: "Открой бота", size: sq ? 19 : 24, weight: 600, color: "@muted" }),
    txt(ui.bot, 104 + icon, bot.y + bot.h / 2 - (sq ? 8 : 10), 480, 44, { name: "Бот", size: sq ? 28 : 36, weight: 800 }),
    txt(copy.botPath, 680, bot.y + 12, W - 760, bot.h - 24, { name: "Путь в боте", size: sq ? 18 : 22, weight: 800, color: "@primary", bg: "@bg", radius: 16, padding: 8, valign: "middle", lineHeight: 1.25 })
  );
  copy.steps.forEach((s, i) => {
    const { y, h: stepH } = steps[i];
    page.elements.push(
      box(60, y, W - 120, stepH, { name: `Шаг ${i + 1}` }), bar(60, y, stepH, "@primary"),
      chip(String(i + 1).padStart(2, "0"), 90, y + (sq ? 16 : 28), 58, 40, { name: "Номер шага", bg: "@bg", color: "@primary", size: 20, radius: 12 }),
      txt(s.title, 170, y + (sq ? 10 : 22), W - 280, sq ? 44 : 56, { name: "Шаг", font: "heading", size: sq ? 32 : 42, weight: 400 }),
      txt(s.text, 170, y + (sq ? 54 : 84), W - 280, stepH - (sq ? 60 : 100), { name: "Пояснение", size: sq ? 22 : 30, weight: 600, color: "@muted" })
    );
  });
}

function rulesImportant(page, size, lang) {
  const ui = RULES_UI[lang].important, copy = rulesCopy(lang)?.important;
  const W = size.w, sq = isSquare(size);
  if (!copy) return;
  page.elements.push(...brandFrame(size, ui.footer), ...titleBlock(ui.eyebrow, ui.title, ui.subtitle, size));
  const half = (W - 120 - 20) / 2;
  const [where, outside, pair, appeal] = rows(size, [0.55, 1.55, 1, 0.8], sq ? 14 : 20);
  page.elements.push(
    box(60, where.y, W - 120, where.h, { name: "Где (фон)" }),
    chip(ui.where, 84, where.y + where.h / 2 - 16, 76, 32, { name: "Метка", size: 15 }),
    txt(copy.scope, 178, where.y, W - 260, where.h, { name: "Где действуют", size: sq ? 24 : 30, weight: 800, valign: "middle" }),
    box(60, outside.y, W - 120, outside.h, { name: "Вне Портала (фон)" }), bar(60, outside.y, outside.h, "@secondary"),
    txt(ui.outside, 90, outside.y + 16, W - 180, 30, { name: "Метка", size: sq ? 18 : 22, weight: 800, color: "@primary", letterSpacing: 3 }),
    txt(copy.outside, 90, outside.y + (sq ? 48 : 60), W - 180, outside.h - (sq ? 58 : 76), { name: "Вне Портала", size: sq ? 25 : 32, weight: 800, lineHeight: 1.28 }),
    box(60, pair.y, half, pair.h, { name: "Важно 1 (фон)" }),
    chip("!", 82, pair.y + 20, 44, 44, { name: "Значок", radius: 12, size: 24 }),
    txt(copy.important[0] || "", 142, pair.y + 16, half - 100, pair.h - 28, { name: "Важно 1", size: sq ? 24 : 30, weight: 800, lineHeight: 1.2 }),
    box(80 + half, pair.y, half, pair.h, { name: "Важно 2 (фон)" }),
    chip("✓", 102 + half, pair.y + 20, 44, 44, { name: "Значок", radius: 12, size: 24 }),
    txt(copy.important[1] || "", 162 + half, pair.y + 16, half - 100, pair.h - 28, { name: "Важно 2", size: sq ? 24 : 30, weight: 800, lineHeight: 1.2 }),
    box(60, appeal.y, W - 120, appeal.h, { name: "Обжалование (фон)" }), bar(60, appeal.y, appeal.h, "@primary"),
    txt(ui.appealAsk, 90, appeal.y + 12, 600, 30, { name: "Вопрос", size: sq ? 19 : 24, weight: 800, color: "@primary" }),
    txt(ui.appeal, 90, appeal.y + (sq ? 40 : 50), W - 520, appeal.h - (sq ? 46 : 60), { name: "Обжалование", size: sq ? 24 : 30, weight: 800, lineHeight: 1.15 }),
    chip(copy.appealLink, W - 410, appeal.y + appeal.h / 2 - 26, 330, 52, { name: "Ссылка", size: sq ? 20 : 23 })
  );
}

function rulesText(page, size) {
  const top = contentTop(size), hh = size.h - 100 - top;
  page.elements.push(...brandFrame(size, ""), ...titleBlock("ПРАВИЛА ЧАТОВ", "Заголовок", "Короткое пояснение под заголовком.", size),
    box(60, top, size.w - 120, hh, { name: "Плашка" }), bar(60, top, hh, "@primary"),
    txt("• Пункт правил\n• Ещё один пункт\n• И ещё один", 96, top + 30, size.w - 190, hh - 60, { name: "Пункты", size: 34, weight: 700, lineHeight: 1.45 }));
}

/* ---------- chests ---------- */
function chestCard(page, size, count) {
  const W = size.w, H = size.h;
  page.elements.push(
    txt("СУНДУКИ", 60, 54, W - 120, 120, { name: "Заголовок", font: "heading", size: 100, weight: 400, align: "center", shadow: true }),
    el("image", { name: "Значок Портала", src: BADGE, x: W / 2 - 150, y: H - 82, w: 46, h: 46, fit: "contain", radius: 0, shadow: false }),
    txt("PK XD PORTAL", W / 2 - 94, H - 76, 260, 36, { name: "Подпись", size: 24, weight: 800, letterSpacing: 4, color: "@muted" })
  );
  const top = 200, bottom = H - 110, gap = 34;
  const cols = count >= 4 ? 2 : 1, rows = Math.ceil(count / cols);
  const cw = (W - 120 - gap * (cols - 1)) / cols, ch = (bottom - top - gap * (rows - 1)) / rows;
  for (let i = 0; i < count; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = Math.round(60 + c * (cw + gap)), y = Math.round(top + r * (ch + gap));
    const badge = Math.round(Math.min(96, Math.max(60, ch * 0.2)));
    page.elements.push(
      el("image", { name: `Фото ${i + 1}`, slot: i + 1, x, y, w: Math.round(cw), h: Math.round(ch), radius: 34, borderWidth: 6, borderColor: "@primary", placeholder: `Фото ${i + 1}` }),
      el("shape", { name: `Кружок ${i + 1}`, shape: "circle", x: x + 18, y: y + 18, w: badge, h: badge, fill: "@primary", fill2: "@secondary", radius: 0 }),
      txt(String(i + 1), x + 18, y + 18, badge, badge, { name: `Номер ${i + 1}`, font: "heading", size: Math.round(badge * 0.62), weight: 400, align: "center", valign: "middle", lineHeight: 1 })
    );
  }
}

/* ---------- avatars ---------- */
function avatarBase(page, size, { photo = false, sample = false } = {}) {
  const W = size.w, H = size.h;
  if (sample) page.elements.push(el("image", { name: "Фон", src: "editors/avatar-sample.webp", x: 0, y: 0, w: W, h: H, radius: 0, shadow: false, placeholder: "Фон аватарки" }));
  else page.elements.push(el("shape", { name: "Фон", x: 0, y: 0, w: W, h: H, fill: "@bg2", fill2: "@primary", angle: 150, radius: 0 }));
  page.elements.push(el("shape", { name: "Полосы", shape: "stripes", x: 0, y: 0, w: W, h: H, fill: "#ffffff", angle: 120, radius: 0, stripeWidth: 46, stripeGap: 150, opacity: 0.12 }));
  if (photo) page.elements.push(el("image", { name: "Твоё фото", x: W * 0.17, y: H * 0.14, w: W * 0.66, h: H * 0.66, radius: 0, shape: "circle", shadow: false, placeholder: "Твоё фото или персонаж" }));
}
function avatarFinish(page, size, text = "PK XD\nPORTAL") {
  const W = size.w, H = size.h;
  page.elements.push(
    el("shape", { name: "Затемнение краёв", shape: "vignette", x: 0, y: 0, w: W, h: H, fill: "#000000", radius: 0, opacity: 0.45 }),
    el("ring", { name: "Рамка", x: 40, y: 40, w: W - 80, h: H - 80 }),
    txt(text, W * 0.12, H * 0.32, W * 0.76, H * 0.36, { name: "Надпись", font: "heading", size: 150, weight: 400, align: "center", valign: "middle", lineHeight: 0.95, color: "#ffffff", glow: "@primary", glowSize: 28, stroke: false })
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
    { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая страница, всё собираешь сам", build: () => {} }
  ],
  spoiler: SPOILER_TEMPLATES,
  rules: [
    { id: "rules-penalties", name: "Наказания", icon: "⚖️", hint: "Мут, варн и бан из официальных правил", build: (p, s, o) => rulesPenalties(p, s, o.lang) },
    { id: "rules-filters", name: "Что скрывать", icon: "🙈", hint: "Личные фильтры в боте", build: (p, s, o) => rulesFilters(p, s, o.lang) },
    { id: "rules-important", name: "Важно", icon: "❗", hint: "Где действуют правила и как обжаловать", build: (p, s, o) => rulesImportant(p, s, o.lang) },
    { id: "rules-text", name: "Своя карточка", icon: "📝", hint: "Заголовок и список пунктов", build: rulesText },
    { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая карточка", build: () => {} }
  ],
  chests: [1, 2, 3, 4, 6].map(n => ({ id: "chest-" + n, name: n === 1 ? "Одно окно" : `${n} окна`.replace("6 окна", "6 окон"), icon: "🎁", hint: `Заголовок и ${n} пронумерованных фото`, build: (p, s) => chestCard(p, s, n) }))
    .concat([{ id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая карточка", build: () => {} }]),
  avatar: [
    { id: "avatar-portal", name: "Портал", icon: "🌀", hint: "Градиент, полосы, портал, рамка и надпись", build: (p, s) => {
      avatarBase(p, s);
      p.elements.push(el("image", { name: "Портал", src: "editors/avatar-portal.webp", x: s.w * 0.14, y: s.h * 0.15, w: s.w * 0.72, h: s.h * 0.7, fit: "contain", radius: 0, shadow: false, glow: "@primary", glowSize: 40 }));
      avatarFinish(p, s);
    } },
    { id: "avatar-classic", name: "Аватарка Портала", icon: "🖼️", hint: "Готовая аватарка Портала как фон: добавь поверх что хочешь", build: (p, s) => {
      p.elements.push(el("image", { name: "Аватарка Портала", src: "editors/avatar-sample.webp", x: 0, y: 0, w: s.w, h: s.h, radius: 0, shadow: false }));
    } },
    { id: "avatar-photo", name: "Моё фото", icon: "🧑", hint: "Круглое фото, рамка и ник", build: (p, s) => {
      avatarBase(p, s, { photo: true });
      avatarFinish(p, s, "");
      const t = p.elements[p.elements.length - 1];
      Object.assign(t, { text: "@nickname", y: s.h * 0.78, h: s.h * 0.12, size: 72, valign: "middle" });
    } },
    { id: "avatar-text", name: "Только надпись", icon: "🔤", hint: "Градиент, полосы, рамка и большая надпись", build: (p, s) => { avatarBase(p, s); avatarFinish(p, s); } },
    { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистый квадрат", build: () => {} }
  ]
};

export function buildToolPage(tool, templateId, size, options = {}) {
  if (tool === "spoiler") return buildSpoilerPage(templateId, size, options.data || null);
  const page = newPage(templateId);
  page.showHeader = false;
  page.showFooter = false;
  const tpl = (TOOL_TEMPLATES[tool] || []).find(t => t.id === templateId);
  if (tpl) tpl.build(page, size, { lang: "ru", ...options });
  if (tool === "rules") page.title = tpl?.name || "";
  return page;
}
