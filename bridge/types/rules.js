// Project type "rules": cards with chat rules. Official texts stay in rules-data.js, the AI only asks for them;
// its own texts go into cards with levels or with a list (creative/js/templates-tools.js).
export const CARD = {
  type: "variant", key: "kind", common: {},
  variants: {
    official: {
      desc: "готовая карточка с официальным текстом правил. Текст Studio поставит сама", fields: {
        part: { type: "enum", enum: ["penalties", "filters", "important"], required: true, desc: "`penalties` мут, варн и бан; `filters` что скрывать в боте; `important` где действуют правила и как обжаловать" }
      }
    },
    levels: {
      desc: "от одного до трёх уровней наказания или ступеней: от мягкого к строгому", fields: {
        title: { type: "string", required: true, max: 40, desc: "заголовок" },
        subtitle: { type: "string", max: 90, desc: "строка под заголовком" },
        levels: {
          type: "array", min: 1, max: 3, required: true, desc: "уровни",
          of: { type: "object", fields: {
            name: { type: "string", required: true, max: 14, desc: "одно слово, например «Мут»" },
            duration: { type: "string", max: 24, desc: "срок, например «1 час»" },
            items: { type: "array", of: { type: "string", max: 90 }, min: 1, max: 6, required: true, desc: "за что, пункты текстом" },
            note: { type: "string", max: 130, desc: "пояснение сбоку, одно предложение" }
          } }
        },
        footer: { type: "string", max: 70, desc: "строка внизу" }
      }
    },
    list: {
      desc: "заголовок и список пунктов", fields: {
        title: { type: "string", required: true, max: 40, desc: "заголовок" },
        subtitle: { type: "string", max: 90, desc: "строка под заголовком" },
        items: { type: "array", of: { type: "string", max: 200 }, min: 1, max: 10, required: true, desc: "пункты текстом, лучше 3–7" },
        footer: { type: "string", max: 70, desc: "строка внизу" }
      }
    }
  }
};

export const SCHEMA = {
  title: { type: "string", required: true, max: 60, desc: "название набора" },
  language: { type: "enum", enum: ["ru", "en"], default: "ru", desc: "язык карточек" },
  size: { type: "enum", enum: ["1080x1080", "1080x1350"], default: "1080x1080", desc: "`1080x1080` квадрат, `1080x1350` вытянутая" },
  cards: { type: "array", of: CARD, min: 1, max: 10, required: true, desc: "карточки по порядку" },
  notes: { type: "text", max: 3000, desc: "заметки для редакции" }
};

export const EXAMPLE = {
  format: "pkxdp", formatVersion: 1, type: "rules", schemaVersion: 1,
  title: "Правила конкурса", generator: "ChatGPT", assets: [],
  project: {
    title: "Правила конкурса построек",
    cards: [
      { kind: "list", title: "Конкурс построек", subtitle: "Что нужно, чтобы участвовать", items: ["Построй дом в PK XD сам, без чужих идей", "Сделай скриншот снаружи и внутри", "Пришли его до 20 января"], footer: "Один участник, одна работа" },
      { kind: "levels", title: "За что снимаем", levels: [
        { name: "Замечание", items: ["Скриншот с надписями поверх постройки"], note: "Можно прислать новый." },
        { name: "Вылет", duration: "Сразу", items: ["Чужая постройка", "Накрутка голосов"], note: "Вернуться в этот конкурс нельзя." }
      ] },
      { kind: "official", part: "penalties" }
    ]
  }
};

export const rulesType = {
  id: "rules",
  name: "Правила",
  icon: "🛡️",
  version: 1,
  url: "creative.html?tool=rules",
  instructionsFile: "rules.instructions.md",
  schema: SCHEMA,
  example: EXAMPLE,
  migrations: {},
  adapter: "../creative/js/bridge-adapter.js",
  ai: {
    title: "карточки правил PK XD PORTAL",
    summary: "Карточки с правилами чата, конкурса или события.",
    purpose: "Ты делаешь карточки с правилами для чатов и событий PK XD PORTAL: конкурса, обмена, чата команды. Оформление сделает Studio, от тебя нужны понятные тексты.",
    ask: "«Напиши, для чего нужны правила, и пришли их текст или мысли в любом виде».",
    steps: [
      "Пойми, для чего правила, и выпиши всё, что можно, что нельзя и что за это будет.",
      "Есть наказания разной строгости: возьми `levels`. Остальное раскладывай по карточкам `list`, одна тема на карточку.",
      "Просят обычные правила чатов PK XD PORTAL: поставь карточки `official`, свой текст для них не пиши.",
      "Просят изменить официальные правила: сделай карточки `levels` и `list` с новым текстом и напиши в `notes`, что именно изменилось."
    ],
    rules: [["Тексты", [
      "Читают дети и подростки 10–20 лет. Один пункт, одна мысль, обычными словами.",
      "Не добавляй правил и наказаний, которых нет в материалах, и не меняй сроки и числа.",
      "Пункты без точки в конце, без КАПСА и без эмодзи.",
      "Для английских карточек поставь `\"language\": \"en\"` и пиши все тексты по-английски."
    ]]],
    templateHints: () => [],
    assets: ["На карточки правил картинки не ставятся: оставь `\"assets\": []`."]
  }
};
