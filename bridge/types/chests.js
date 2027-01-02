// Project type "chests": cards with numbered photos of chests (creative/js/templates-tools.js, chestCard).
export const SCHEMA = {
  title: { type: "string", required: true, max: 60, desc: "название серии" },
  size: { type: "enum", enum: ["1080x1350", "1080x1080", "1080x1920"], default: "1080x1350", desc: "`1080x1350` обычный пост, `1080x1080` квадрат, `1080x1920` история" },
  cards: {
    type: "array", min: 1, max: 10, required: true, desc: "карточки по порядку",
    of: { type: "object", fields: {
      title: { type: "string", max: 30, desc: "заголовок карточки, обычно «Сундуки»" },
      photos: {
        type: "array", min: 1, max: 6, required: true, desc: "фото по порядку, номера Studio поставит сама",
        of: { type: "object", fields: {
          asset: { type: "asset", required: true, desc: "id из `assets`" },
          caption: { type: "string", max: 30, desc: "подпись на фото, 1–3 слова, только если это есть в материалах" }
        } }
      }
    } }
  },
  notes: { type: "text", max: 3000, desc: "заметки для редакции" }
};

export const EXAMPLE = {
  format: "pkxdp", formatVersion: 1, type: "chests", schemaVersion: 1,
  title: "Сундуки недели", generator: "ChatGPT",
  assets: [
    { id: "img1", name: "chest_1.png", kind: "image", description: "сундук у фонтана в парке" },
    { id: "img2", name: "chest_2.png", kind: "image", description: "сундук на крыше школы" },
    { id: "img3", name: "chest_3.png", kind: "image", description: "сундук на пляже под пальмой" }
  ],
  project: {
    title: "Сундуки недели",
    cards: [
      { title: "Сундуки", photos: [{ asset: "img1", caption: "У фонтана" }, { asset: "img2", caption: "Крыша школы" }] },
      { title: "Сундуки", photos: [{ asset: "img3", caption: "Пляж" }] }
    ]
  }
};

export const chestsType = {
  id: "chests",
  name: "Сундуки",
  icon: "🎁",
  version: 1,
  url: "creative.html?tool=chests",
  instructionsFile: "chests.instructions.md",
  schema: SCHEMA,
  example: EXAMPLE,
  migrations: {},
  adapter: "../creative/js/bridge-adapter.js",
  ai: {
    title: "карточки сундуков PK XD",
    summary: "Серии карточек с пронумерованными фото сундуков.",
    purpose: "Ты раскладываешь фото сундуков из игры PK XD по карточкам. На каждой карточке заголовок и пронумерованные фото, оформление сделает Studio.",
    ask: "«Пришли фото сундуков. Если порядок важен, напиши какой».",
    steps: [
      "Посмотри все фото. Одинаковые убери.",
      "Расставь их в том порядке, в котором прислали, или как просит пользователь.",
      "Разложи по карточкам: лучше 2 фото на карточку, если фото много, то 4. Последняя карточка может быть неполной.",
      "Если фото относятся к разным местам или событиям, раздели их на карточки по темам и дай каждой свой заголовок."
    ],
    rules: [["Тексты", [
      "Заголовок короткий, 1–2 слова.",
      "Не придумывай, где стоит сундук и что в нём: подпись нужна, только если это сказал пользователь или это ясно видно на фото."
    ]]],
    templateHints: () => [],
    assets: ["Используй все фото, которые прислали, кроме одинаковых."]
  }
};
