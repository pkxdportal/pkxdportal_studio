// AI section: builds the instruction file for ChatGPT, Claude or any other chat.
// The fields are described from the same schema that checks imported files,
// so the instructions never get out of date when a builder changes.
// Keep the files short: weaker chats lose the beginning of a long message.
import { FORMAT, FORMAT_VERSION } from "./format.js";
import { describeFields, describeVariant } from "./schema.js";
import { glossaryMarkdown, DEFAULT_GLOSSARY } from "./glossary.js";
import { SECTION_NAME } from "./names.js";

export function buildInstructions(type, { style = null, glossary = DEFAULT_GLOSSARY } = {}) {
  if (!type.ai) throw new Error(`Для «${type.name}» нет инструкций для ИИ.`);
  const ai = type.ai;
  const out = [];
  const add = (...lines) => out.push(...lines);
  const list = lines => lines.map(l => `- ${l}`);

  add(`# Инструкция для нейросети: ${ai.title || type.name}`, "", ai.purpose, "",
    "**Главное:**", "",
    `- Твой ответ: один файл \`${type.id}.pkxdp.json\`. Картинки по нему соберёт программа PK XD PORTAL Studio. Сам картинки не рисуй и не присылай вместо файла обычный текст.`,
    `- Если пользователь прислал только эту инструкцию, ответь одной фразой: ${ai.ask}`,
    "- Если материалы уже есть, делай файл сразу, без уточняющих вопросов. Всё, в чём не уверен, напиши в `notes`.",
    "- Не придумывай фактов, дат, цен, чисел, имён и ссылок, которых нет в материалах.", "");

  add("## Что сделать", "", ...ai.steps.map((step, i) => `${i + 1}. ${step}`), "");
  add("## Правила", "");
  for (const [title, rules] of ai.rules) add(`**${title}**`, "", ...list(rules), "");
  add("**Как писать названия из игры**", "", ...glossaryMarkdown(glossary), "");
  const hints = ai.templateHints(style);
  if (hints.length) add("**Оформление, которое выбрала редакция**", "", ...list(hints), "");

  add("## Как устроен файл", "", "Это JSON. Начало всегда такое, меняй только названия и список картинок:", "",
    "```json", "{",
    `  "format": "${FORMAT}", "formatVersion": ${FORMAT_VERSION}, "type": "${type.id}", "schemaVersion": ${type.version},`,
    '  "title": "короткое название",',
    '  "generator": "как тебя зовут, например ChatGPT",',
    '  "assets": [{ "id": "img1", "name": "photo_1.jpg", "description": "что на картинке" }],',
    '  "project": { }', "}", "```", "",
    "Поля внутри `project`:", "");
  const variants = [];
  for (const [name, spec] of Object.entries(type.schema)) if (spec.type === "array" && spec.of.type === "variant") variants.push([name, spec.of]);
  add(...describeFields(type.schema), "");
  for (const [name, spec] of variants) add(`### Что может стоять в \`${name}\``, "", ...describeVariant(spec));
  add("Других полей не добавляй. Необязательные поля можно пропускать.", "");

  add("### Картинки", "",
    "- Перечисли в `assets` каждую картинку, которую используешь: `id` придумай сам (`img1`, `img2`…), `name` это имя файла, как его прислали, `description` это что на ней видно.",
    ...list(ai.assets),
    "- Сами картинки в файл не вкладывай. Studio попросит пользователя загрузить их и найдёт место каждой по `name` и `description`.",
    "- Если умеешь запускать код и собирать архивы, можно сделать ZIP с расширением `.pkxdp`: `manifest.json` (всё, кроме `project`), `project.json` (только содержимое `project`) и папка `assets/`. Тогда у каждой картинки добавь `path`, например `assets/img1.jpg`.", "");

  add("## Пример", "", "Он выдуманный: бери из него только устройство файла.", "", "```json", compactJson(type.example), "```", "");

  add("## Перед отправкой проверь", "",
    "- Это правильный JSON: двойные кавычки, нет лишних запятых и комментариев.",
    "- Каждый id картинки из `project` есть в `assets`, и лишних там нет.",
    "- Названия из игры написаны как в правилах.",
    `- Файл называется \`${type.id}.pkxdp.json\`. Если не можешь прислать файл, выведи весь JSON одним блоком кода: пользователь нажмёт «Вставить ответ ИИ».`,
    "- Рядом с файлом напиши 1–2 фразы: что получилось и что стоит проверить.", "",
    "---", `PK XD PORTAL Studio · ${SECTION_NAME} · ${type.instructionsFile} · формат ${FORMAT} ${FORMAT_VERSION} · схема ${type.id} ${type.version}`, "");
  return out.join("\n");
}

// JSON with short objects on one line: half the length of the usual pretty print.
export function compactJson(value, indent = "") {
  const flat = oneLine(value);
  if (flat.length + indent.length <= 110 || !value || typeof value !== "object") return flat;
  const next = indent + "  ";
  if (Array.isArray(value)) return `[\n${value.map(v => next + compactJson(v, next)).join(",\n")}\n${indent}]`;
  return `{\n${Object.entries(value).map(([k, v]) => `${next}${JSON.stringify(k)}: ${compactJson(v, next)}`).join(",\n")}\n${indent}}`;
}
function oneLine(v) {
  if (Array.isArray(v)) return `[${v.map(oneLine).join(", ")}]`;
  if (v && typeof v === "object") return `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${oneLine(x)}`).join(", ")} }`;
  return JSON.stringify(v);
}

export function exampleJson(type) {
  return compactJson(type.example);
}
