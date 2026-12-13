// Project type "post": an ordinary channel post (one or several picture pages) from an AI.
// The AI decides how many pages are needed: a block {"kind": "page"} starts the next page.
import { TABLE_FIELDS, CHART_FIELDS, DATA_RULES } from "./blocks.js";

const emoji = { type: "string", max: 16, desc: "один эмодзи, например `🔥`" };
const media = {
  type: "object", desc: "картинка",
  fields: { asset: { type: "asset", required: true, desc: "id картинки или видео из списка `assets` манифеста" } }
};

export const BLOCK = {
  type: "variant", key: "kind",
  common: {},
  variants: {
    page: { desc: "начало новой страницы (картинки). Первую страницу начинать не нужно", fields: { title: { type: "string", max: 60, desc: "название страницы для списка в редакторе (не видно на картинке)" } } },
    heading: { desc: "заголовок. Первый заголовок первой страницы — главный, он крупнее", fields: { emoji, title: { type: "string", required: true, max: 120, desc: "текст заголовка" } } },
    text: { desc: "абзац текста", fields: { text: { type: "text", required: true, max: 1200, desc: "текст. Абзацы через `\\n`" } } },
    list: { desc: "список пунктов", fields: { items: { type: "array", required: true, min: 1, max: 12, of: { type: "string", max: 200 }, desc: "пункты списка" } } },
    photos: {
      desc: "одна или несколько картинок или видео в ряд (до 4). Видео встаёт на страницу как рамка, страницу с ним Studio скачает видеофайлом",
      fields: { media: { type: "array", of: media, min: 1, max: 4, required: true, desc: "картинки" }, caption: { type: "string", max: 200, desc: "подпись под картинками" } }
    },
    quote: { desc: "цитата", fields: { text: { type: "text", required: true, max: 600, desc: "текст цитаты" }, author: { type: "string", max: 80, desc: "кто сказал" } } },
    table: { desc: "таблица", fields: TABLE_FIELDS },
    chart: { desc: "диаграмма", fields: CHART_FIELDS },
    link: { desc: "ссылка (на картинке видно текст, ссылка попадёт в текст поста)", fields: { emoji, title: { type: "string", max: 120, desc: "текст ссылки" }, url: { type: "url", required: true, desc: "адрес https://..." } } }
  }
};

export const SCHEMA = {
  title: { type: "string", required: true, max: 120, desc: "название поста (для списка в Studio)" },
  size: { type: "enum", enum: ["1080x1350", "1080x1080", "1080x1920"], default: "1080x1350", desc: "размер картинок: `1080x1350` обычный пост, `1080x1080` квадрат, `1080x1920` история" },
  blocks: { type: "array", of: BLOCK, min: 1, max: 120, required: true, desc: "блоки по порядку; `page` начинает новую страницу" },
  caption: { type: "text", max: 4000, desc: "текст поста для Telegram под картинками (не обязательно)" },
  notes: { type: "text", max: 3000, desc: "заметки для редакции. На картинки не попадают" }
};

export const EXAMPLE = {
  format: "pkxdp",
  formatVersion: 1,
  type: "post",
  schemaVersion: 1,
  title: "Пост: итоги голосования",
  generator: "Claude",
  assets: [{ id: "img1", name: "vote.png", kind: "image", description: "скриншот итогов голосования" }],
  project: {
    title: "Итоги голосования за новый скин",
    size: "1080x1350",
    blocks: [
      { kind: "heading", emoji: "🗳️", title: "Итоги голосования" },
      { kind: "text", text: "Вы выбирали скин для зимнего события. Проголосовали 1 240 человек." },
      { kind: "chart", chart: "donut", data: [{ label: "Снеговик", value: 52 }, { label: "Пингвин", value: 31 }, { label: "Олень", value: 17 }], unit: "%" },
      { kind: "page", title: "Что дальше" },
      { kind: "heading", title: "Что дальше" },
      { kind: "table", rows: [["Что", "Когда"], ["Скин в магазине", "20 декабря"], ["Конкурс артов", "до 25 декабря"]] },
      { kind: "photos", media: [{ asset: "img1" }], caption: "Так выглядели итоги" }
    ],
    caption: "🗳️ Итоги голосования: победил Снеговик (52%). Скин появится в магазине 20 декабря.",
    notes: "Дату конкурса стоит проверить."
  }
};

export const postType = {
  id: "post",
  name: "Обычный пост",
  icon: "📝",
  version: 1,
  url: "creative.html",
  instructionsFile: "post.instructions.md",
  schema: SCHEMA,
  example: EXAMPLE,
  migrations: {},
  adapter: "../creative/js/bridge-adapter.js",
  check(project, ctx) {
    const pages = 1 + project.blocks.filter(b => b.kind === "page").length;
    if (pages > 10) ctx.warn(["project", "blocks"], `страниц ${pages}: в карусель Telegram влезает 10`);
  },
  ai: {
    purpose: "PK XD PORTAL Studio делает картинки для постов Telegram-канала PK XD PORTAL (про игру PK XD). Твоя задача — из текста и картинок пользователя собрать обычный пост: одну или несколько страниц-картинок с заголовками, текстом, списками, фото, таблицами и диаграммами. Сколько страниц нужно, решаешь ты. Это не журнал: никаких страниц «Содержание», «В этом выпуске», «Спасибо», «Следите за новостями».",
    input: "Пользователь пришлёт текст (иногда черновик или заметки), картинки и, возможно, пожелания: что за пост, сколько страниц, какой размер.",
    steps: [
      "Прочитай всё и пойми, о чём пост и что в нём главное.",
      "Реши, сколько страниц нужно. Одна мысль или новость — одна страница. Короткий пост — одна страница. На странице помещается примерно: заголовок + 2–3 абзаца, или заголовок + таблица до 10 строк, или заголовок + диаграмма + абзац, или заголовок + 1–2 картинки + абзац. Если не влезает — начни новую страницу блоком `{\"kind\": \"page\"}`. Не больше 10 страниц.",
      "Первая страница — самая важная: крупный заголовок, суть и лучшая картинка.",
      "Где есть, что сравнить или посчитать, сделай таблицу или диаграмму (см. правила). Перечисления — списком.",
      "Каждую картинку поставь на страницу, к теме которой она относится (блок `photos`).",
      "Если пользователь просит текст поста для Telegram, напиши его в `caption`.",
      "Всё, в чём не уверен, напиши в `notes`. Собери файл по формату ниже."
    ],
    rules: [
      ["Тексты", [
        "Читают дети и подростки 10–20 лет. Пиши просто и по-человечески, короткими предложениями.",
        "Без воды: никаких «не пропустите», «следите за новостями», «друзья, у нас для вас новость». Сразу суть.",
        "Не используй слово «промо».",
        "Заголовок — до 60 символов, без точки в конце. Эмодзи — только в поле `emoji`.",
        "Не придумывай фактов, дат, цен и чисел, которых нет в материалах.",
        "Если пользователь дал готовый текст и просит его не менять — не меняй, только разложи по страницам."
      ]],
      DATA_RULES
    ],
    templateHints: () => [],
    assets: [
      "Каждой картинке дай id `img1`, `img2`…, каждому видео — `video1`, `video2`… и перечисли их в `assets` манифеста: `name` — имя файла, как его прислали, `kind` — `image` или `video`, `description` — что на картинке или в видео.",
      "В блоке `photos` укажи эти id в `media`: `{\"asset\": \"img1\"}` или `{\"asset\": \"video1\"}`. Видео лучше ставить одно на страницу, с заголовком и коротким текстом."
    ]
  }
};
