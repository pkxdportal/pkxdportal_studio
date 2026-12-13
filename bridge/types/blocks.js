// Blocks with data that every AI type may use: tables and charts.
// The same fields are read by creative/js/post-cards.js (layout) and checked on import.

const cell = { type: "string", max: 120, desc: "ячейка" };

export const TABLE_FIELDS = {
  title: { type: "string", max: 120, desc: "заголовок над таблицей (не обязательно)" },
  emoji: { type: "string", max: 16, desc: "эмодзи заголовка" },
  text: { type: "text", max: 600, desc: "1–2 предложения перед таблицей (не обязательно)" },
  rows: { type: "array", required: true, min: 1, max: 30, of: { type: "array", of: cell, min: 1, max: 8 }, desc: "строки таблицы: список строк, каждая строка — список ячеек. Первая строка — шапка" },
  header: { type: "boolean", default: true, desc: "первая строка — шапка (обычно `true`)" }
};

export const CHART_FIELDS = {
  title: { type: "string", max: 120, desc: "заголовок над диаграммой (не обязательно)" },
  emoji: { type: "string", max: 16, desc: "эмодзи заголовка" },
  text: { type: "text", max: 600, desc: "1–2 предложения перед диаграммой (не обязательно)" },
  chart: { type: "enum", enum: ["bar", "hbar", "pie", "donut", "line"], default: "bar", desc: "вид: `bar` столбики, `hbar` горизонтальные полоски (длинные названия), `pie` круг и `donut` бублик (доли целого), `line` линия (изменение по времени)" },
  data: {
    type: "array", required: true, min: 1, max: 20, desc: "значения",
    of: { type: "object", fields: {
      label: { type: "string", required: true, max: 60, desc: "подпись" },
      value: { type: "number", required: true, desc: "число (без знаков и пробелов)" }
    } }
  },
  unit: { type: "string", max: 20, desc: "единица: `%`, `шт.`, `монет`… (не обязательно)" }
};

export const DATA_RULES = ["Таблицы и диаграммы", [
  "Таблицы, диаграммы и списки ты решаешь сам: делай их, когда в материалах есть то, что удобно сравнить или посчитать (цены, награды, даты, сроки, проценты, итоги голосований, сравнение предметов).",
  "Таблица (`table`) — когда есть несколько предметов с одинаковыми свойствами: что, сколько стоит, где взять, когда. До 6 столбцов и до 12 строк на одной странице.",
  "Диаграмма (`chart`) — когда есть числа, которые интересно сравнить. Доли одного целого (проценты голосования) — `pie` или `donut`; сравнение — `bar` или `hbar` (длинные подписи); изменение по дням — `line`.",
  "Числа бери только из материалов. Не придумывай данные ради диаграммы: если чисел нет — диаграмму не делай.",
  "Подписи короткие (1–3 слова), ячейки короткие. Длинные объяснения — в текст рядом."
]];
