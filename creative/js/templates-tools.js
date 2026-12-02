// Page templates for the other studio tools: rules cards, chest cards and avatars.
// They use the same elements as the magazine, so everything stays editable.
import { el, newPage } from "./model.js";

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
const titleBlock = (eyebrow, title, subtitle, W) => [
  txt(eyebrow, 60, 150, W - 120, 36, { name: "Надзаголовок", size: 24, weight: 800, color: "@primary", letterSpacing: 5 }),
  txt(title, 60, 186, W - 120, 110, { name: "Заголовок", font: "heading", size: 92, weight: 400, lineHeight: 1.05 }),
  txt(subtitle, 60, 298, W - 120, 46, { name: "Подзаголовок", size: 30, weight: 600, color: "@muted" })
];

function rulesPenalties(page, size, lang) {
  const ui = RULES_UI[lang].penalties, copy = rulesCopy(lang);
  const W = size.w;
  page.elements.push(...brandFrame(size, copy?.penalties.footer || ""), ...titleBlock(ui.eyebrow, ui.title, ui.subtitle, W));
  const sections = copy?.penalties.sections || [];
  const top = 370, gap = 22, cardH = Math.floor((size.h - 110 - top - gap * 2) / 3);
  sections.slice(0, 3).forEach((s, i) => {
    const y = top + i * (cardH + gap);
    const items = s.items.map(x => "• " + x).join("\n");
    const itemSize = s.items.length > 4 ? 23 : s.items.length > 2 ? 26 : 28;
    page.elements.push(
      box(60, y, W - 120, cardH, { name: `Карточка ${i + 1}` }),
      bar(60, y, cardH, s.color),
      txt(String(i + 1).padStart(2, "0"), 92, y + 22, 80, 34, { name: "Номер", size: 26, weight: 800, color: s.color }),
      chip(ui.tags[i] || "", 92, y + 60, 200, 34, { name: "Метка", size: 17, bg: s.color, color: "#1a1020" }),
      txt(s.name, 92, y + 102, 250, 76, { name: "Наказание", font: "heading", size: 62, weight: 400 }),
      txt(s.duration, 92, y + 180, 240, 70, { name: "Срок", size: 28, weight: 800, color: s.color, lineHeight: 1.1 }),
      txt(items, 350, y + 24, 400, cardH - 48, { name: "Нарушения", size: itemSize, weight: 700, lineHeight: 1.3 }),
      box(770, y + 18, W - 120 - 730, cardH - 36, { name: "Пояснение (фон)", fill: "@bg", radius: 20 }),
      txt(s.note, 788, y + 32, W - 120 - 766, cardH - 64, { name: "Пояснение", size: s.note.length > 80 ? 21 : 25, weight: 600, color: "@muted", lineHeight: 1.25 })
    );
  });
}

function rulesFilters(page, size, lang) {
  const ui = RULES_UI[lang].filters, copy = rulesCopy(lang)?.filters;
  const W = size.w;
  if (!copy) return;
  page.elements.push(...brandFrame(size, copy.footer), ...titleBlock(ui.eyebrow, copy.title, copy.subtitle, W));
  page.elements.push(
    box(60, 370, W - 120, 84, { name: "Вступление (фон)" }), bar(60, 370, 84, "@primary"),
    txt(copy.intro, 92, 382, W - 170, 60, { name: "Вступление", size: 26, weight: 700, valign: "middle" })
  );
  let x = 60;
  ui.chips.forEach(name => {
    const w = 40 + name.length * 16;
    page.elements.push(chip(name, x, 476, w, 50, { name: "Фильтр", bg: "@surface", size: 24 }));
    x += w + 12;
  });
  page.elements.push(
    box(60, 548, W - 120, 130, { name: "Бот (фон)" }),
    el("image", { name: "Значок бота", src: BADGE, x: 84, y: 573, w: 80, h: 80, fit: "contain", radius: 20, shadow: false }),
    txt(ui.open, 186, 572, 400, 34, { name: "Открой бота", size: 24, weight: 600, color: "@muted" }),
    txt(ui.bot, 186, 604, 480, 50, { name: "Бот", size: 36, weight: 800 }),
    txt(copy.botPath, 680, 566, W - 760, 94, { name: "Путь в боте", size: 22, weight: 800, color: "@primary", bg: "@bg", radius: 16, padding: 8, valign: "middle", lineHeight: 1.25 })
  );
  const top = 700, gap = 18, stepH = Math.floor((size.h - 110 - top - gap * 2) / 3);
  copy.steps.forEach((s, i) => {
    const y = top + i * (stepH + gap);
    page.elements.push(
      box(60, y, W - 120, stepH, { name: `Шаг ${i + 1}` }), bar(60, y, stepH, "@primary"),
      chip(String(i + 1).padStart(2, "0"), 92, y + 28, 64, 44, { name: "Номер шага", bg: "@bg", color: "@primary", size: 22, radius: 12 }),
      txt(s.title, 180, y + 22, W - 290, 56, { name: "Шаг", font: "heading", size: 42, weight: 400 }),
      txt(s.text, 180, y + 84, W - 290, stepH - 100, { name: "Пояснение", size: 30, weight: 600, color: "@muted" })
    );
  });
}

function rulesImportant(page, size, lang) {
  const ui = RULES_UI[lang].important, copy = rulesCopy(lang)?.important;
  const W = size.w;
  if (!copy) return;
  page.elements.push(...brandFrame(size, ui.footer), ...titleBlock(ui.eyebrow, ui.title, ui.subtitle, W));
  const half = (W - 120 - 20) / 2;
  page.elements.push(
    box(60, 370, W - 120, 84, { name: "Где (фон)" }),
    chip(ui.where, 84, 395, 76, 34, { name: "Метка", size: 16 }),
    txt(copy.scope, 178, 382, W - 260, 60, { name: "Где действуют", size: 30, weight: 800, valign: "middle" }),
    box(60, 474, W - 120, 300, { name: "Вне Портала (фон)" }), bar(60, 474, 300, "@secondary"),
    txt(ui.outside, 92, 496, W - 180, 34, { name: "Метка", size: 22, weight: 800, color: "@primary", letterSpacing: 3 }),
    txt(copy.outside, 92, 538, W - 180, 220, { name: "Вне Портала", size: 32, weight: 800, lineHeight: 1.3 }),
    box(60, 794, half, 200, { name: "Важно 1 (фон)" }),
    chip("!", 84, 818, 48, 48, { name: "Значок", radius: 12, size: 26 }),
    txt(copy.important[0] || "", 148, 814, half - 110, 160, { name: "Важно 1", size: 30, weight: 800, lineHeight: 1.2 }),
    box(80 + half, 794, half, 200, { name: "Важно 2 (фон)" }),
    chip("✓", 104 + half, 818, 48, 48, { name: "Значок", radius: 12, size: 26 }),
    txt(copy.important[1] || "", 168 + half, 814, half - 110, 160, { name: "Важно 2", size: 30, weight: 800, lineHeight: 1.2 }),
    box(60, 1014, W - 120, 150, { name: "Обжалование (фон)" }), bar(60, 1014, 150, "@primary"),
    txt(ui.appealAsk, 92, 1032, 600, 34, { name: "Вопрос", size: 24, weight: 800, color: "@primary" }),
    txt(ui.appeal, 92, 1070, W - 520, 80, { name: "Обжалование", size: 30, weight: 800, lineHeight: 1.15 }),
    chip(copy.appealLink, W - 410, 1060, 330, 56, { name: "Ссылка", size: 23 })
  );
}

function rulesText(page, size) {
  page.elements.push(...brandFrame(size, ""), ...titleBlock("ПРАВИЛА ЧАТОВ", "Заголовок", "Короткое пояснение под заголовком.", size.w),
    box(60, 370, size.w - 120, size.h - 480, { name: "Плашка" }), bar(60, 370, size.h - 480, "@primary"),
    txt("• Пункт правил\n• Ещё один пункт\n• И ещё один", 96, 400, size.w - 190, size.h - 540, { name: "Пункты", size: 34, weight: 700, lineHeight: 1.45 }));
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

export const TOOL_TEMPLATES = {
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
  const page = newPage(templateId);
  page.showHeader = false;
  page.showFooter = false;
  const tpl = (TOOL_TEMPLATES[tool] || []).find(t => t.id === templateId);
  if (tpl) tpl.build(page, size, { lang: "ru", ...options });
  if (tool === "rules") page.title = tpl?.name || "";
  return page;
}
