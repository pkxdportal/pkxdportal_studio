// Ready-made page templates (1080 x 1350).
// Text may contain placeholders that follow the issue data:
//   {magazine} {subtitle} {number} {date} {title} {page} {pages} {rubric}
// Elements with "slot" belong to one community work; the works panel fills them in.
import { el, newPage, PAGE_W, pageSize } from "./model.js";
import { TOOL_TEMPLATES, buildToolPage } from "./templates-tools.js";

const M = 60;               // side margin
const W = PAGE_W - M * 2;   // content width (960)

const heading = (text, y, extra = {}) => el("text", { name: "Заголовок", text, x: M, y, w: W, h: 120, font: "heading", size: 72, weight: 400, color: "@text", lineHeight: 1.05, uppercase: true, ...extra });
const body = (text, y, h, extra = {}) => el("text", { name: "Описание", text, x: M, y, w: W, h, font: "body", size: 34, weight: 400, color: "@muted", lineHeight: 1.35, ...extra });
const photo = (x, y, w, h, extra = {}) => el("image", { name: "Картинка", x, y, w, h, ...extra });
const credit = (x, y, extra = {}) => el("credit", { name: "Автор", x, y, w: 520, h: 64, ...extra });

export const TEMPLATES = [
  { id: "cover", name: "Обложка", icon: "📕", hint: "Название журнала, номер, дата, главный заголовок и большая картинка" },
  { id: "toc", name: "Содержание", icon: "📑", hint: "Список страниц выпуска собирается сам" },
  { id: "single", name: "Одна работа", icon: "🖼️", hint: "Большая картинка, название, описание и автор" },
  { id: "gallery2", name: "Галерея · 2", icon: "🧱", hint: "Две работы разных авторов" },
  { id: "gallery3", name: "Галерея · 3", icon: "🧱", hint: "Три работы: одна большая и две поменьше" },
  { id: "gallery4", name: "Галерея · 4", icon: "🧱", hint: "Четыре работы сеткой 2 × 2" },
  { id: "gallery6", name: "Галерея · 6", icon: "🧱", hint: "Шесть работ сеткой 2 × 3" },
  { id: "concept", name: "Концепт", icon: "💡", hint: "Картинка концепта, идея и автор" },
  { id: "build", name: "Строительство", icon: "🏗️", hint: "Фото постройки, название, описание и строитель" },
  { id: "edit", name: "Эдит", icon: "🎬", hint: "Обложка видео, описание, автор и ссылка" },
  { id: "wallpapers", name: "Обои", icon: "📱", hint: "Три обоя для телефона с авторами" },
  { id: "pack", name: "Эмодзи / стикерпак", icon: "🧩", hint: "Превью пака, автор и ссылка на Telegram" },
  { id: "rofl", name: "Рофлы", icon: "😂", hint: "Два мема или скриншота с подписями" },
  { id: "final", name: "Заключительная", icon: "💌", hint: "Спасибо участникам, следующий выпуск, как прислать работу" },
  { id: "blank", name: "Пустая", icon: "⬜", hint: "Чистая страница, всё собираешь сам" }
];

const RUBRIC_FOR = { single: "arts", gallery2: "arts", gallery3: "arts", gallery4: "arts", gallery6: "arts", concept: "concepts", build: "builds", edit: "edits", wallpapers: "wallpapers", pack: "packs", rofl: "rofls" };

function gallery(count) {
  const items = [];
  const top = 300, bottom = 1250;
  if (count === 2) {
    const h = (bottom - top - 40) / 2;
    for (let i = 0; i < 2; i++) {
      const y = top + i * (h + 40);
      items.push(photo(M, y, W, h - 80, { slot: i + 1 }), credit(M, y + h - 66, { slot: i + 1 }));
    }
  } else if (count === 3) {
    items.push(photo(M, top, W, 470, { slot: 1 }), credit(M, top + 486, { slot: 1 }));
    const w = (W - 30) / 2, y = top + 580;
    for (let i = 0; i < 2; i++) items.push(photo(M + i * (w + 30), y, w, 300, { slot: i + 2 }), credit(M + i * (w + 30), y + 312, { slot: i + 2, w, size: 26, h: 56 }));
  } else {
    const cols = 2, rows = count / 2, gap = 30;
    const w = (W - gap) / cols, cellH = (bottom - top - gap * (rows - 1)) / rows;
    for (let i = 0; i < count; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      const x = M + c * (w + gap), y = top + r * (cellH + gap);
      items.push(photo(x, y, w, cellH - 68, { slot: i + 1, radius: 24 }), credit(x, y + cellH - 58, { slot: i + 1, w, size: count === 6 ? 24 : 26, h: 52 }));
    }
  }
  return [heading("Галерея", 140, { h: 90, size: 64 }), body("Работы участников Портала", 228, 50, { size: 30 }), ...items];
}

// Templates offered for an issue (depends on the tool: magazine, rules, chests, avatar).
export function templatesFor(issue) {
  const tool = issue?.tool || "magazine";
  return tool === "magazine" ? TEMPLATES : TOOL_TEMPLATES[tool] || [];
}

export function buildPage(templateId, issue = null) {
  if (issue && issue.tool && issue.tool !== "magazine") return buildToolPage(issue.tool, templateId, pageSize(issue), { lang: issue.lang || "ru" });
  const page = newPage(templateId);
  page.rubricId = RUBRIC_FOR[templateId] || null;
  const add = (...items) => page.elements.push(...items);
  switch (templateId) {
    case "cover":
      page.showHeader = false; page.showFooter = false;
      add(
        photo(0, 0, 1080, 1350, { name: "Фон обложки", radius: 0, shadow: false, placeholder: "Главная картинка обложки" }),
        el("shape", { name: "Затемнение", x: 0, y: 760, w: 1080, h: 590, fill: "rgba(0,0,0,0)", fill2: "@bg", angle: 180, radius: 0 }),
        el("text", { name: "Название журнала", text: "{magazine}", x: M, y: 56, w: W, h: 220, font: "heading", size: 100, color: "@text", lineHeight: 1, uppercase: true, shadow: true }),
        el("text", { name: "Подзаголовок", text: "{subtitle}", x: M, y: 296, w: 600, h: 50, font: "body", size: 34, weight: 700, color: "@accent", uppercase: true, letterSpacing: 4, shadow: true }),
        el("text", { name: "Номер и дата", text: "№ {number} · {date}", x: 690, y: 292, w: 330, h: 56, font: "body", size: 28, weight: 800, color: "#ffffff", align: "center", valign: "middle", bg: "@primary", radius: 28, padding: 8 }),
        el("text", { name: "Главный заголовок", text: "{title}", x: M, y: 1010, w: W, h: 180, font: "heading", size: 84, color: "@text", lineHeight: 1.02, uppercase: true, valign: "bottom", shadow: true }),
        el("text", { name: "Анонс", text: "Арты · эдиты · постройки · рофлы", x: M, y: 1205, w: W, h: 60, font: "body", size: 34, weight: 700, color: "@accent", shadow: true }),
        el("decor", { name: "Украшение", decor: "sparkle", x: 930, y: 1210, w: 90, h: 90, color: "@primary" })
      );
      break;
    case "toc":
      add(heading("В этом выпуске", 150, { h: 100 }), el("toc", { name: "Содержание", x: M, y: 290, w: W, h: 960 }));
      break;
    case "single":
      add(
        photo(M, 140, W, 790, { slot: 1 }),
        heading("Название работы", 960, { h: 90, size: 64, slot: 1, role: "title" }),
        body("Пара слов о работе: что нарисовано, чем вдохновлялся автор, какие детали стоит заметить.", 1060, 130, { slot: 1, role: "description" }),
        credit(M, 1200, { slot: 1 })
      );
      break;
    case "gallery2": add(...gallery(2)); break;
    case "gallery3": add(...gallery(3)); break;
    case "gallery4": add(...gallery(4)); break;
    case "gallery6": add(...gallery(6)); break;
    case "concept":
      add(
        photo(M, 140, W, 650, { slot: 1 }),
        el("text", { name: "Метка", text: "ИДЕЯ", x: M, y: 820, w: 170, h: 54, font: "body", size: 28, weight: 800, color: "#111111", bg: "@accent", radius: 27, align: "center", valign: "middle", letterSpacing: 3 }),
        heading("Название концепта", 890, { h: 90, size: 60, slot: 1, role: "title" }),
        body("Опиши идею: что это за предмет, питомец или локация, как это работает в игре и чем оно крутое.", 990, 190, { slot: 1, role: "description" }),
        credit(M, 1200, { slot: 1 })
      );
      break;
    case "build":
      add(
        photo(M, 140, W, 620, { slot: 1 }),
        photo(M, 780, (W - 30) / 2, 260, { slot: 1, name: "Фото 2" }),
        photo(M + (W - 30) / 2 + 30, 780, (W - 30) / 2, 260, { slot: 1, name: "Фото 3" }),
        heading("Название постройки", 1060, { h: 80, size: 56, slot: 1, role: "title" }),
        body("Где стоит постройка и что в ней интересного.", 1140, 50, { size: 30, slot: 1, role: "description" }),
        credit(M, 1200, { slot: 1, label: "строитель" })
      );
      break;
    case "edit":
      add(
        photo(M, 160, W, 540, { slot: 1, placeholder: "Обложка видео (кадр из эдита)" }),
        el("decor", { name: "Кнопка Play", decor: "play", x: 460, y: 350, w: 160, h: 160, color: "#ffffff" }),
        heading("Название эдита", 740, { h: 90, size: 60, slot: 1, role: "title" }),
        body("О чём эдит, под какую музыку, сколько времени заняла работа.", 840, 180, { slot: 1, role: "description" }),
        credit(M, 1060, { slot: 1 })
      );
      break;
    case "wallpapers": {
      add(heading("Обои", 140, { h: 90, size: 64 }), body("Сохраняй на телефон", 228, 50, { size: 30 }));
      const w = 300, h = 534, gap = (W - 3 * w) / 2;
      for (let i = 0; i < 3; i++) {
        const x = M + i * (w + gap);
        add(photo(x, 320, w, h, { slot: i + 1, radius: 36, placeholder: "Обои 9:16" }), credit(x, 870, { slot: i + 1, w, h: 52, size: 24 }));
      }
      add(body("Полные версии ищи в комментариях к посту.", 1000, 100, { size: 30, align: "center" }));
      break;
    }
    case "pack": {
      add(heading("Название пака", 140, { h: 90, size: 64, slot: 1, role: "title" }));
      add(el("shape", { name: "Подложка", x: M, y: 250, w: W, h: 640, fill: "@surface", radius: 40 }));
      const s = 200, gap = (W - 80 - 4 * s) / 3;
      for (let i = 0; i < 8; i++) {
        const c = i % 4, r = Math.floor(i / 4);
        add(photo(M + 40 + c * (s + gap), 290 + r * (s + 40 + 60), s, s, { slot: 1, name: "Стикер " + (i + 1), radius: 24, fit: "contain", shadow: false, placeholder: "+" }));
      }
      add(
        body("Сколько стикеров в паке и для каких ситуаций он подходит.", 920, 120, { slot: 1, role: "description" }),
        credit(M, 1060, { slot: 1 })
      );
      break;
    }
    case "rofl":
      add(
        heading("Рофлы недели", 140, { h: 90, size: 64 }),
        photo(M, 250, W, 430, { slot: 1, fit: "contain" }),
        body("Подпись к мему", 690, 50, { size: 30, color: "@text", slot: 1, role: "description" }),
        credit(M + W - 400, 690, { slot: 1, w: 400, h: 52, size: 24 }),
        photo(M, 770, W, 430, { slot: 2, fit: "contain" }),
        body("Подпись к мему", 1210, 50, { size: 30, color: "@text", slot: 2, role: "description" }),
        credit(M + W - 400, 1210, { slot: 2, w: 400, h: 52, size: 24 })
      );
      break;
    case "final":
      add(
        el("decor", { name: "Сердце", decor: "heart", x: 440, y: 170, w: 200, h: 200, color: "@primary" }),
        heading("Спасибо!", 400, { h: 120, size: 100, align: "center" }),
        body("Спасибо всем, кто прислал свои работы. Каждый выпуск PORTAL CREATIVE делаете вы.", 540, 150, { align: "center", color: "@text" }),
        el("shape", { name: "Плашка", x: M, y: 740, w: W, h: 230, fill: "@surface", radius: 40 }),
        el("text", { name: "Следующий выпуск", text: "СЛЕДУЮЩИЙ ВЫПУСК", x: M + 40, y: 775, w: W - 80, h: 50, font: "body", size: 30, weight: 800, color: "@accent", letterSpacing: 3, align: "center" }),
        el("text", { name: "Дата следующего", text: "Скоро. Следи за каналом!", x: M + 40, y: 840, w: W - 80, h: 100, font: "heading", size: 54, color: "@text", align: "center", uppercase: true }),
        body("Хочешь попасть в журнал? Отправь свою работу через бота Пикси или в комментарии к посту.", 1010, 130, { align: "center", size: 32 })
      );
      break;
    default:
      break;
  }
  return page;
}
