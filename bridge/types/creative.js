// Project types of PORTAL CREATIVE (Творческий Портал).
//  "creative"        — works of participants for a magazine issue. Made by an AI from members' posts.
//  "creative-issue"  — a whole issue/cards project made by Studio itself (pages, elements). For backups
//                      and moving between computers; AI does not write it.

import { STACK_BLOCK as POST_BLOCK } from "./post.js";
import { DATA_RULES } from "./blocks.js";

const DEFAULT_RUBRIC_IDS = ["concepts", "edits", "arts", "wallpapers", "packs", "builds", "rofls"];

export const WORK = {
  type: "object", desc: "работа участника",
  fields: {
    nick: { type: "string", max: 80, desc: "ник автора, как он подписан (например `@nickname`)" },
    gameId: { type: "string", max: 40, desc: "игровой ID автора в PK XD (только цифры), если указан" },
    rubric: { type: "string", max: 40, default: "", desc: "рубрика: " + DEFAULT_RUBRIC_IDS.map(id => "`" + id + "`").join(", ") + " (концепты, эдиты, арты, обои, паки, стройки, рофлы)" },
    title: { type: "string", max: 120, desc: "название работы (короткое, по-русски)" },
    description: { type: "text", max: 600, desc: "1–2 предложения о работе" },
    link: { type: "url", desc: "ссылка на работу (пост, видео, пак)" },
    image: { type: "asset", desc: "id картинки работы из `assets`" }
  }
};

export const SCHEMA = {
  issue: {
    type: "object", desc: "данные выпуска. Без них работы просто попадут в список «Работы»",
    fields: {
      number: { type: "string", max: 20, desc: "номер выпуска" },
      date: { type: "string", max: 40, desc: "дата выпуска, например `2 декабря 2026`" },
      title: { type: "string", max: 120, desc: "тема выпуска, например «Зимние постройки»" }
    }
  },
  works: { type: "array", of: WORK, min: 0, max: 200, default: [], desc: "работы участников" },
  blocks: { type: "array", of: POST_BLOCK, max: 120, default: [], desc: "свои страницы выпуска: итоги конкурса, статистика, объявление" },
  notes: { type: "text", max: 3000, desc: "заметки для редакции, в журнал они не попадут" }
};

export const EXAMPLE = {
  format: "pkxdp",
  formatVersion: 1,
  type: "creative",
  schemaVersion: 1,
  title: "Работы для выпуска № 5",
  generator: "Claude",
  assets: [
    { id: "img1", name: "photo_12.jpg", kind: "image", description: "рисунок: Глитч с гирляндой" },
    { id: "img2", name: "photo_13.jpg", kind: "image", description: "скриншот дома в виде ледяного замка" }
  ],
  project: {
    issue: { number: "5", date: "2 декабря 2026", title: "Зимнее настроение" },
    works: [
      { nick: "@snowy_artist", gameId: "12345678", rubric: "arts", title: "Новогодняя Глитч", description: "Рисунок в зимнем стиле.", image: "img1" },
      { nick: "@builder_pro", rubric: "builds", title: "Ледяной замок", description: "Дом из прозрачных блоков с подсветкой.", link: "https://t.me/example/123", image: "img2" }
    ]
  }
};

export const creativeType = {
  id: "creative",
  name: "Выпуск Creative Portal",
  icon: "📖",
  version: 1,
  url: "creative.html",
  instructionsFile: "creative.instructions.md",
  schema: SCHEMA,
  example: EXAMPLE,
  migrations: {},
  adapter: "../creative/js/bridge-adapter.js",
  ai: {
    title: "работы для журнала Creative Portal",
    summary: "Список работ участников для нового выпуска.",
    purpose: "Creative Portal это журнал канала PK XD PORTAL из работ участников: арты, эдиты, концепты, обои, паки, постройки и рофлы по игре PK XD. Ты разбираешь присланные работы в список. Страницы журнала редакция соберёт сама.",
    ask: "«Пришли работы участников: картинки, ники и что они о них написали».",
    steps: [
      "Найди каждую отдельную работу. Одна работа это одна картинка или ссылка одного автора.",
      "Перепиши ник и игровой ID точно как в сообщении, ничего не исправляй.",
      "Выбери рубрику по смыслу.",
      "Если автор не назвал работу, придумай короткое название. Опиши её в 1–2 предложениях.",
      "Если пользователь прислал текст для выпуска (итоги, статистику, объявление), разложи его в `blocks`. Одна тема, одна страница. Обложку, содержание и финал Studio сделает сама."
    ],
    rules: [
      ["Работы", [
        "Ника, ID или ссылки нет: не заполняй поле. Автор или рубрика под вопросом: напиши в `notes`.",
        "Не оценивай работы и не пиши «лучшая» или «худшая». Пиши доброжелательно и коротко.",
        "Одну работу не повторяй, даже если её прислали несколько раз."
      ]],
      DATA_RULES
    ],
    templateHints: () => [],
    assets: ["id картинки работы укажи в её поле `image`."]
  }
};

// Whole PORTAL CREATIVE project (magazine, rules, chests, avatar). Studio writes and reads it, AI does not.
export const creativeIssueType = {
  id: "creative-issue",
  name: "Проект Studio (журнал, правила, сундуки, аватарки, спойлеры)",
  icon: "💾",
  version: 1,
  url: "creative.html",
  schema: {
    tool: { type: "enum", enum: ["magazine", "post", "rules", "chests", "avatar", "spoiler"], default: "magazine", desc: "инструмент" },
    title: { type: "string", max: 200, desc: "название" },
    pages: { type: "array", of: { type: "object", fields: { elements: { type: "array", of: { type: "object", fields: {}, open: true }, default: [] } }, open: true }, max: 400, required: true, desc: "страницы" }
  },
  openSchema: true,
  migrations: {},
  adapter: "../creative/js/bridge-adapter.js",
  check(project, ctx) {
    const visit = value => {
      if (!value || typeof value !== "object") return;
      for (const key of ["assetId", "originalAssetId", "videoId"]) if (typeof value[key] === "string" && value[key]) ctx.assetRefs.add(value[key]);
      Object.values(value).forEach(visit);
    };
    visit(project);
  },
  ai: null
};
