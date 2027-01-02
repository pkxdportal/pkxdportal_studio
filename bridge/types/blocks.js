// Blocks with data that every AI type may use: tables and charts.
// The same fields are read by creative/js/post-cards.js (layout) and checked on import.

const cell = { type: "string", max: 120, desc: "ячейка" };

export const TABLE_FIELDS = {
  title: { type: "string", max: 120, desc: "заголовок над таблицей" },
  emoji: { type: "string", max: 16, desc: "эмодзи заголовка" },
  text: { type: "text", max: 600, desc: "1–2 предложения перед таблицей" },
  rows: { type: "array", required: true, min: 1, max: 30, of: { type: "array", of: cell, min: 1, max: 8 }, desc: "каждая строка это список ячеек, первая строка это шапка" },
  header: { type: "boolean", default: true, desc: "есть ли шапка, обычно `true`" }
};

export const CHART_FIELDS = {
  title: { type: "string", max: 120, desc: "заголовок над диаграммой" },
  emoji: { type: "string", max: 16, desc: "эмодзи заголовка" },
  text: { type: "text", max: 600, desc: "1–2 предложения перед диаграммой" },
  chart: { type: "enum", enum: ["bar", "hbar", "pie", "donut", "line"], default: "bar", desc: "`bar` столбики, `hbar` горизонтальные полоски (длинные названия), `pie` круг и `donut` бублик (доли целого), `line` линия (изменение по времени)" },
  data: {
    type: "array", required: true, min: 1, max: 20, desc: "значения",
    of: { type: "object", fields: {
      label: { type: "string", required: true, max: 60, desc: "подпись" },
      value: { type: "number", required: true, desc: "число (без знаков и пробелов)" }
    } }
  },
  unit: { type: "string", max: 20, desc: "единица: `%`, `шт.`, `монет`…" }
};

export const TEXT_RULES = ["Тексты", [
  "Читают дети и подростки 10–20 лет. Пиши просто, как другу: короткие предложения, обычные слова.",
  "Без воды: никаких «не пропустите», «следите за новостями», «друзья, у нас новость». Сразу суть.",
  "Не используй слово «промо», КАПС и несколько восклицательных знаков подряд.",
  "Заголовок до 60 знаков, без точки в конце. Эмодзи только в поле `emoji`."
]];

export const DATA_RULES = ["Таблицы и диаграммы", [
  "Делай их сам, когда в материалах есть что сравнить или посчитать: цены, награды, даты, итоги голосования.",
  "`table`: несколько предметов с одинаковыми свойствами. До 6 столбцов и 12 строк, ячейки короткие.",
  "`chart`: только для чисел из материалов. Доли целого: `pie` или `donut`, сравнение: `bar` или `hbar`, изменение по дням: `line`."
]];
