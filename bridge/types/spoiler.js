// Project type "spoiler": the PK XD spoiler builder.
// This one file is the source for: checking imported files, the AI instructions and the example.
import { TABLE_FIELDS, CHART_FIELDS, DATA_RULES, TEXT_RULES } from "./blocks.js";

const emoji = { type: "string", max: 16, desc: "один эмодзи" };
const media = {
  type: "object", desc: "вложение",
  fields: {
    asset: { type: "asset", required: true, desc: "id из `assets`" },
    caption: { type: "string", max: 300, desc: "короткая подпись" }
  }
};

export const BLOCK = {
  type: "variant", key: "kind",
  common: {
    id: { type: "string", max: 60, desc: "не обязателен, Studio сама поставит" }
  },
  variants: {
    news: {
      desc: "новость, главный вид блока. Станет отдельной карточкой",
      fields: {
        emoji,
        title: { type: "string", required: true, max: 120, desc: "заголовок, 2–5 слов" },
        text: { type: "text", max: 2000, desc: "1–3 коротких предложения" },
        status: { hidden: true, type: "enum", enum: ["confirmed", "rumor", "teaser"], default: "confirmed", desc: "не заполняй (старое поле, Studio его не показывает)" },
        media: { type: "array", of: media, max: 10, default: [], desc: "фото именно этой новости, до 4" }
      }
    },
    heading: {
      desc: "заголовок раздела, если новостей много",
      fields: { emoji, title: { type: "string", required: true, max: 120, desc: "текст заголовка раздела" } }
    },
    text: {
      desc: "абзац без заголовка",
      fields: { text: { type: "text", required: true, max: 2000, desc: "текст" } }
    },
    quote: {
      desc: "цитата персонажа или разработчиков",
      fields: {
        text: { type: "text", required: true, max: 1000, desc: "слова по-русски" },
        author: { type: "string", max: 80, desc: "кто сказал" }
      }
    },
    media: {
      hidden: true,
      desc: "фото или видео без своей новости (например общий арт)",
      fields: {
        media: { type: "array", of: media, min: 1, max: 10, required: true, desc: "фото и видео" },
        caption: { type: "string", max: 300, desc: "общая подпись" }
      }
    },
    link: {
      desc: "ссылка",
      fields: {
        emoji,
        title: { type: "string", max: 120, desc: "текст ссылки" },
        url: { type: "url", required: true, desc: "адрес https://..." }
      }
    },
    table: { desc: "таблица на отдельной карточке", fields: TABLE_FIELDS },
    chart: { desc: "диаграмма на отдельной карточке", fields: CHART_FIELDS },
    divider: { hidden: true, desc: "разделитель между частями поста", fields: {} }
  }
};

export const SCHEMA = {
  title: { type: "string", required: true, max: 200, desc: "главный заголовок" },
  emoji: { ...emoji, desc: "эмодзи главного заголовка" },
  subtitle: { type: "string", max: 200, desc: "подзаголовок, например «Обновление 1.80»" },
  intro: { type: "text", max: 1500, desc: "вступление, 1–2 предложения" },
  original: {
    type: "object", default: {}, desc: "оригинал",
    fields: {
      language: { type: "string", max: 40, desc: "язык, например `en`, `pt`, `es`" },
      title: { type: "string", max: 300, desc: "заголовок без перевода" }
    }
  },
  sources: {
    type: "array", max: 10, default: [], desc: "источники",
    of: {
      type: "object", fields: {
        name: { type: "string", required: true, max: 120, desc: "где опубликовано: например «Instagram PK XD»" },
        url: { type: "url", desc: "ссылка на оригинал" },
        date: { type: "string", max: 40, desc: "дата, например `2026-12-01`" },
        language: { hidden: true, type: "string", max: 40, desc: "язык оригинала" }
      }
    }
  },
  blocks: { type: "array", of: BLOCK, min: 1, max: 80, required: true, desc: "блоки публикации по порядку" },
  hashtags: { hidden: true, type: "string", max: 200, desc: "хэштеги через пробел (обычно не нужно, их ставит шаблон)" },
  notes: { type: "text", max: 3000, desc: "заметки для редакции: что было непонятно и что проверить. В пост не попадут" },
  style: { hidden: true, type: "string", max: 60, desc: "id шаблона оформления (обычно не нужно)" }
};

export const EXAMPLE = {
  format: "pkxdp",
  formatVersion: 1,
  type: "spoiler",
  schemaVersion: 1,
  title: "Спойлеры: зимнее обновление",
  language: "ru",
  generator: "ChatGPT",
  assets: [
    { id: "img1", name: "IMG_2041.jpg", kind: "image", description: "Глитч на фоне заснеженного парка" },
    { id: "img2", name: "IMG_2042.jpg", kind: "image", description: "новые питомцы: два пингвина в шарфах" }
  ],
  project: {
    title: "Спойлеры зимнего обновления",
    emoji: "❄️",
    subtitle: "Что разработчики показали на этой неделе",
    intro: "Разработчики PK XD поделились первыми подробностями зимнего обновления.",
    original: { language: "en", title: "Winter is coming to PK XD!" },
    sources: [{ name: "Instagram PK XD", url: "https://www.instagram.com/p/example/", date: "2026-12-01", language: "en" }],
    blocks: [
      { kind: "news", emoji: "🎄", title: "Зимний парк", text: "Парк укроют снегом, а в центре появится большая ёлка.", media: [{ asset: "img1", caption: "Глитч в зимнем парке" }] },
      { kind: "news", emoji: "🐧", title: "Новые питомцы", text: "В игру добавят двух пингвинов. Как их получить, пока не сказали.", media: [{ asset: "img2" }] },
      { kind: "quote", text: "Готовьте тёплые шарфы — будет холодно!", author: "Глитч" },
      { kind: "news", emoji: "🎁", title: "Адвент-календарь", text: "Каждый день декабря можно будет открыть окошко и забрать подарок.", media: [] }
    ],
    notes: "В оригинале не сказано, когда выйдет обновление."
  }
};

const TEMPLATE_TEXT = {
  emoji: { many: "Ставь эмодзи у каждой новости и у главного заголовка.", few: "Эмодзи — только у главного заголовка и у самых важных новостей.", none: "Эмодзи не нужны: оставь поля `emoji` пустыми." },
  length: { short: "Тексты новостей очень короткие: 1–2 предложения.", medium: "Тексты новостей средние: 2–4 предложения.", long: "Можно писать подробно, но без воды." }
};

export const spoilerType = {
  id: "spoiler",
  name: "Спойлеры",
  icon: "📰",
  version: 1,
  url: "creative.html?tool=spoiler",
  instructionsFile: "spoiler.instructions.md",
  schema: SCHEMA,
  example: EXAMPLE,
  migrations: {},
  adapter: "../creative/js/bridge-adapter.js",
  check(project, ctx) {
    project.blocks.forEach((block, i) => {
      if (block.kind === "news" && !block.text && !(block.media || []).length) ctx.warn(["project", "blocks", i], "у новости нет ни текста, ни фото");
    });
  },
  ai: {
    title: "спойлеры PK XD",
    summary: "Карточки новостей и текст поста из спойлеров на любом языке.",
    purpose: "Разработчики игры PK XD показывают будущие обновления на разных языках, длинно и с шутками. Ты превращаешь это в короткие понятные новости на русском для Telegram-канала PK XD PORTAL. Каждая новость станет карточкой: сверху заголовок и текст, ниже её фото.",
    ask: "«Пришли текст или скриншоты спойлера и фото к нему».",
    steps: [
      "Прочитай всё, текст на картинках тоже. Выпиши факты: что добавят, изменят или уберут, когда и где.",
      "Собери факты в новости: одна тема, одна новость. Не больше 8, похожие объедини: в карусель Telegram влезает 10 карточек вместе с обложкой и финалом.",
      "Всех новых питомцев со всеми их фото положи в одну новость.",
      "Посмотри на фото. Жёлтый или радужный билетик, шкала уровней или полоска прогресса значат, что вещь из премиум пасса: так и напиши.",
      "Переведи на живой русский язык. Шутки, приветствия и повторы убери.",
      "Каждой новости дай заголовок из 2–5 слов, эмодзи и её фото.",
      "Укажи, где опубликован оригинал, ссылку и дату, если они есть."
    ],
    rules: [
      ["Перевод", [
        "Переводи смысл, а не слова: так, как говорят русскоязычные игроки.",
        "Имена персонажей по смыслу не переводи. Если названия нет в списке ниже, оставь его как в оригинале и напиши об этом в `notes`.",
        "Слухи и догадки не пиши, только то, что показали или сказали разработчики."
      ]],
      TEXT_RULES,
      DATA_RULES
    ],
    templateHints(style) {
      if (!style) return [];
      const lines = [`Выбран шаблон «${style.name}». ${style.description || ""}`.trim()];
      if (style.ai?.emoji && TEMPLATE_TEXT.emoji[style.ai.emoji]) lines.push(TEMPLATE_TEXT.emoji[style.ai.emoji]);
      if (style.ai?.length && TEMPLATE_TEXT.length[style.ai.length]) lines.push(TEMPLATE_TEXT.length[style.ai.length]);
      if (style.media === "per-block") lines.push("Старайся, чтобы у каждой новости было своё фото: каждая новость с фото станет отдельным сообщением.");
      if (style.ai?.notes) lines.push("Пожелания редакции: " + style.ai.notes);
      lines.push("Оформление (жирный шрифт, капс, разделители, подпись канала) Studio добавит сама. В файл пиши только содержание.");
      return lines;
    },
    assets: [
      "id фото укажи в `media` его новости. Если фото никуда не подходит, не используй его и напиши об этом в `notes`.",
      "Если картинка пришла ссылкой, добавь в `assets` поле `sourceUrl`."
    ]
  }
};
