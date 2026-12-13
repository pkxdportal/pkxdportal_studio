// Project types of PORTAL CREATIVE (Творческий Портал).
//  "creative"        — works of participants for a magazine issue. Made by an AI from members' posts.
//  "creative-issue"  — a whole issue/cards project made by Studio itself (pages, elements). For backups
//                      and moving between computers; AI does not write it.

import { BLOCK as POST_BLOCK } from "./post.js";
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
    type: "object", desc: "данные выпуска (не обязательно: без них работы просто попадут во «Входящие»)",
    fields: {
      number: { type: "string", max: 20, desc: "номер выпуска" },
      date: { type: "string", max: 40, desc: "дата выпуска, например `2 декабря 2026`" },
      title: { type: "string", max: 120, desc: "тема выпуска, например «Зимние постройки»" }
    }
  },
  works: { type: "array", of: WORK, min: 0, max: 200, default: [], desc: "работы участников" },
  blocks: { type: "array", of: POST_BLOCK, max: 120, default: [], desc: "дополнительные страницы выпуска (не обязательно): таблицы, диаграммы, итоги конкурса, статистика. `page` начинает новую страницу. Встанут после содержания" },
  notes: { type: "text", max: 3000, desc: "заметки для редакции. В журнал не попадают" }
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
  name: "PORTAL CREATIVE (работы для журнала)",
  icon: "📖",
  version: 1,
  url: "creative.html",
  instructionsFile: "creative.instructions.md",
  schema: SCHEMA,
  example: EXAMPLE,
  migrations: {},
  adapter: "../creative/js/bridge-adapter.js",
  ai: {
    purpose: "PORTAL CREATIVE (Творческий Портал) — журнал канала PK XD PORTAL, который собирают из работ участников: арты, эдиты, концепты, обои, паки, постройки и рофлы по игре PK XD. Твоя задача — разобрать присланные работы и выдать файл со списком работ (автор, рубрика, название, описание, ссылка, картинка), который конструктор журнала откроет сам. Страницы журнала редакция соберёт сама.",
    input: "Пользователь пришлёт сообщения или скриншоты, в которых участники присылают свои работы: картинку, ник, иногда игровой ID, ссылку и пару слов о работе.",
    steps: [
      "Найди в материалах каждую отдельную работу. Одна работа = одна картинка или одна ссылка одного автора.",
      "Для каждой работы выпиши ник автора и игровой ID ровно как написано (ничего не исправляй и не придумывай).",
      "Определи рубрику по смыслу работы.",
      "Придумай короткое название (если автор не назвал работу) и описание в 1–2 предложения.",
      "Свяжи работу с её картинкой через id в `assets`.",
      "Если не уверен в авторе или рубрике — напиши об этом в `notes`."
    ],
    rules: [
      ["Правила", [
        "Не придумывай ники, ID и ссылки. Если чего-то нет — не заполняй поле.",
        "Не оценивай работы и не пиши «лучшая», «худшая».",
        "Описание — по-русски, доброжелательно и коротко.",
        "Одну работу не повторяй дважды, даже если её прислали несколько раз."
      ]],
      ["Дополнительные страницы", [
        "Если пользователь прислал текст для выпуска (итоги конкурса, статистику, объявление), разложи его в `blocks` — это отдельные страницы выпуска. Обложку, содержание и финал Studio сделает сама: такие страницы не пиши.",
        "Сколько страниц нужно, реши сам: одна тема — одна страница; новая страница начинается блоком `{\"kind\": \"page\"}`."
      ]],
      DATA_RULES
    ],
    templateHints: () => [],
    assets: [
      "Каждой картинке дай id `img1`, `img2`… и перечисли их в `assets` манифеста: `name` — имя файла, как его прислали, `description` — что на картинке.",
      "В работе укажи id картинки в поле `image`."
    ]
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
