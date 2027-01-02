// Project type "post": an ordinary channel post (one or several picture pages) from an AI.
// The AI decides how many pages are needed: a block {"kind": "page"} starts the next page.
import { TABLE_FIELDS, CHART_FIELDS, DATA_RULES, TEXT_RULES } from "./blocks.js";

const emoji = { type: "string", max: 16, desc: "один эмодзи" };
const media = {
  type: "object", desc: "картинка",
  fields: { asset: { type: "asset", required: true, desc: "id из `assets`" } }
};

// Blocks that stand under each other on a page. Also used for own pages of a Creative Portal issue.
const STACK = {
  page: { desc: "начать новую страницу. Для первой страницы не нужен", fields: { title: { type: "string", max: 60, hidden: true } } },
  heading: { desc: "заголовок", fields: { title: { type: "string", required: true, max: 120, desc: "текст" }, emoji } },
  text: { desc: "абзац", fields: { text: { type: "text", required: true, max: 1200, desc: "текст, новый абзац через `\\n`" } } },
  list: { desc: "список пунктов", fields: { items: { type: "array", required: true, min: 1, max: 12, of: { type: "string", max: 200 }, desc: "пункты текстом" } } },
  photos: {
    desc: "картинки или видео в ряд", fields: {
      media: { type: "array", of: media, min: 1, max: 4, required: true, desc: "картинки" },
      caption: { type: "string", max: 200, desc: "подпись под ними" }
    }
  },
  quote: { desc: "цитата", fields: { text: { type: "text", required: true, max: 600, desc: "слова" }, author: { type: "string", max: 80, desc: "кто сказал" } } },
  table: { desc: "таблица", fields: TABLE_FIELDS },
  chart: { desc: "диаграмма", fields: CHART_FIELDS },
  link: { desc: "ссылка: на картинке виден текст, адрес попадёт в текст поста", fields: { title: { type: "string", max: 120, desc: "текст" }, url: { type: "url", required: true, desc: "адрес" }, emoji } }
};
// Ready pages for games with readers (creative/js/templates-post.js). Each one takes a whole page.
export const READY = {
  choice: {
    desc: "готовая страница «выбери номер»: картинки с цифрами, читатели пишут свою", fields: {
      title: { type: "string", max: 60, desc: "вопрос, например «Какой ты сегодня?»" },
      media: { type: "array", of: media, min: 2, max: 6, required: true, desc: "картинки по порядку, лучше 4 или 6" }
    }
  },
  chat: {
    desc: "готовая страница «переписка»: экран телефона с сообщениями", fields: {
      name: { type: "string", required: true, max: 24, desc: "с кем переписка" },
      status: { type: "string", max: 30, desc: "строка под именем, например «в сети»" },
      avatar: { type: "asset", desc: "аватарка собеседника" },
      messages: {
        type: "array", min: 1, max: 8, required: true, desc: "сообщения по порядку, лучше 4–6 коротких",
        of: { type: "object", fields: {
          from: { type: "enum", enum: ["left", "right"], default: "left", desc: "`left` собеседник, `right` хозяин телефона" },
          text: { type: "text", required: true, max: 160, desc: "сообщение" }
        } }
      }
    }
  },
  dialog: {
    desc: "готовая страница «диалог»: скриншот на весь экран и реплики в облачках", fields: {
      asset: { type: "asset", required: true, desc: "скриншот" },
      replies: { type: "array", min: 1, max: 2, required: true, of: { type: "string", max: 70 }, desc: "одна или две короткие реплики текстом" }
    }
  },
  rate: {
    desc: "готовая страница «оцени постройку»: фото и шкала от 0 до 10", fields: {
      title: { type: "string", max: 40, desc: "заголовок, обычно «Оцени постройку»" },
      asset: { type: "asset", required: true, desc: "фото постройки" },
      author: { type: "string", max: 40, desc: "ник строителя, если он известен" }
    }
  }
};

export const STACK_BLOCK = { type: "variant", key: "kind", common: {}, variants: STACK };
export const BLOCK = { type: "variant", key: "kind", common: {}, variants: { ...STACK, ...READY } };

export const SCHEMA = {
  title: { type: "string", required: true, max: 120, desc: "название поста" },
  size: { type: "enum", enum: ["1080x1350", "1080x1080", "1080x1920"], default: "1080x1350", desc: "`1080x1350` обычный пост, `1080x1080` квадрат, `1080x1920` история" },
  blocks: { type: "array", of: BLOCK, min: 1, max: 120, required: true, desc: "блоки по порядку сверху вниз" },
  caption: { type: "text", max: 4000, desc: "текст поста под картинками, если пользователь его просит" },
  notes: { type: "text", max: 3000, desc: "заметки для редакции, на картинках их не будет" }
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
      { kind: "page" },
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
    title: "пост для канала PK XD PORTAL",
    summary: "Картинки с текстом, фото, таблицами, переписками и играми для читателей.",
    purpose: "Ты собираешь пост для Telegram-канала PK XD PORTAL про игру PK XD: одну или несколько страниц-картинок с заголовками, текстом, фото, таблицами. Сколько страниц нужно, решаешь ты.",
    ask: "«Пришли текст или тему поста и картинки, если они есть».",
    steps: [
      "Пойми, о чём пост и что в нём главное.",
      "Раздели материал на страницы: одна мысль, одна страница. Короткий пост это одна страница, больше 10 нельзя.",
      "На страницу помещается заголовок и что-то одно: 2–3 абзаца, или таблица до 10 строк, или диаграмма с абзацем, или 1–2 картинки с абзацем. Не влезает: начни новую блоком `page`.",
      "Самое важное и лучшую картинку поставь на первую страницу.",
      "Если пост это игра с читателями, возьми готовую страницу: `choice`, `chat`, `dialog` или `rate`. Она занимает страницу целиком, другие блоки рядом не ставь.",
      "Страниц «Содержание», «Спасибо» и «Следите за новостями» не делай."
    ],
    rules: [
      [TEXT_RULES[0], [...TEXT_RULES[1], "Если пользователь просит не менять его текст, не меняй, только разложи по страницам."]],
      DATA_RULES
    ],
    templateHints: () => [],
    assets: ["Видео запиши так же, но с `\"kind\": \"video\"`, и ставь его в `photos` по одному на страницу."]
  }
};
