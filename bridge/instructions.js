// AI section: builds the instruction file for ChatGPT, Claude or any other chat.
// Everything about fields is generated from the same schema that checks imported files,
// so the instructions never get out of date when a builder changes.
import { FORMAT, FORMAT_VERSION, MANIFEST_FIELDS, LIMITS } from "./format.js";
import { describeFields, describeVariant } from "./schema.js";
import { glossaryMarkdown, DEFAULT_GLOSSARY } from "./glossary.js";
import { SECTION_NAME } from "./names.js";

const fileBase = type => type.id;

export function buildInstructions(type, { style = null, glossary = DEFAULT_GLOSSARY } = {}) {
  if (!type.ai) throw new Error(`Для «${type.name}» нет инструкций для ИИ.`);
  const ai = type.ai;
  const out = [];
  const add = (...lines) => out.push(...lines);
  const jsonName = `${fileBase(type)}.pkxdp.json`;

  add(`# Инструкция для нейросети: ${type.name} (PK XD PORTAL Studio)`, "",
    `> Формат файла: \`${FORMAT}\` версии ${FORMAT_VERSION} · тип проекта \`${type.id}\` · схема версии ${type.version}.`,
    "> Этот файл самодостаточный: в нём всё, что нужно, даже если это первое сообщение в новом чате.",
    "> Твоя итоговая цель — один файл проекта, который пользователь загрузит в PK XD PORTAL Studio.", "");

  add("## 1. Что нужно сделать", "", ai.purpose, "", ai.input, "",
    "Если пользователь прислал только этот файл без материалов — коротко ответь, что готов, и попроси прислать материалы. Ничего не придумывай.", "");

  add("## 2. Порядок работы", "");
  ai.steps.forEach((step, i) => add(`${i + 1}. ${step}`));
  add("");

  add("## 3. Правила", "");
  for (const [title, rules] of ai.rules) { add(`### ${title}`, ""); rules.forEach(r => add(`- ${r}`)); add(""); }

  add("## 4. Словарь официальных названий PK XD", "",
    "Всегда пиши названия так, как в колонке «Как писать по-русски». Варианты из колонки «Как НЕ писать» — ошибки машинного перевода.", "",
    ...glossaryMarkdown(glossary), "");

  const hints = ai.templateHints(style);
  if (hints.length) { add("## 5. Оформление, которое выбрала редакция", ""); hints.forEach(h => add(`- ${h}`)); add(""); }

  add(`## ${hints.length ? 6 : 5}. Формат файла проекта`, "",
    "Файл — это JSON-объект: сначала описание проекта (манифест), потом поле `project` с содержимым.",
    "Поля, которых нет в таблицах, не добавляй. Необязательные поля можно не писать совсем.",
    "Все тексты — в кодировке UTF-8, обычными символами (не `\\u0412`).", "");
  const manifest = { ...MANIFEST_FIELDS, type: { ...MANIFEST_FIELDS.type, desc: `всегда \`"${type.id}"\`` }, schemaVersion: { ...MANIFEST_FIELDS.schemaVersion, desc: `всегда \`${type.version}\`` } };
  add(...describeFields(manifest, "Манифест (верхний уровень файла)"));
  add("Плюс поле `project` (обязательное, объект):", "");
  const plain = {}, variants = [];
  for (const [name, spec] of Object.entries(type.schema)) {
    if (spec.type === "array" && spec.of.type === "variant") { plain[name] = { ...spec, of: { type: "object", fields: {} } }; variants.push([name, spec.of]); }
    else plain[name] = spec;
  }
  add(...describeFields(plain, "project"));
  for (const [name, spec] of variants) add(...describeVariant(spec, `project → ${name}[ ]`));

  add(`## ${hints.length ? 7 : 6}. Картинки, видео и вложения`, "");
  ai.assets.forEach(a => add(`- ${a}`));
  add("- Обычно чат не может вложить картинки в файл. Это нормально: просто перечисли их в `assets` без `path` и `data`. Studio сама попросит пользователя загрузить эти файлы и сопоставит их по `name` и `description`.",
    "- Если ты умеешь создавать ZIP-архивы (например, через инструмент запуска кода), можешь собрать архив `.pkxdp` (см. раздел про выдачу результата) и положить картинки внутрь.",
    `- Не вставляй большие картинки внутрь JSON в base64. Поле \`data\` — только для маленьких картинок (до ${Math.round(LIMITS.dataUrlBytes / 1e6)} МБ).`,
    "- Можно: PNG, JPG, WebP, GIF, MP4, MOV, WebM, MP3, OGG, PDF. Нельзя: SVG, HTML, скрипты, программы.", "");

  add(`## ${hints.length ? 8 : 7}. Пример правильного файла`, "",
    "Пример выдуманный — бери из него только устройство файла, а не факты.", "",
    "```json", JSON.stringify(type.example, null, 2), "```", "");

  add(`## ${hints.length ? 9 : 8}. Как выдать результат`, "",
    `1. Лучший вариант: создай файл \`${jsonName}\` с JSON и дай пользователю ссылку на скачивание.`,
    "2. Если умеешь делать архивы и у тебя есть картинки — сделай ZIP с расширением `.pkxdp`:",
    "   - `manifest.json` — манифест (без поля `project`), у каждой картинки поле `path`, например `assets/img1.jpg`;",
    "   - `project.json` — только содержимое поля `project`;",
    "   - папка `assets/` с файлами.",
    "3. Если файлы создавать нельзя — выведи весь JSON одним блоком кода ```json без комментариев внутри. Пользователь вставит его в Studio кнопкой «Вставить ответ ИИ».",
    "", "Перед файлом можно написать 2–3 строки: что получилось и что стоит проверить. Внутрь JSON пояснения не пиши.", "");

  add(`## ${hints.length ? 10 : 9}. Проверь себя перед отправкой`, "",
    `- [ ] \`format\` = \`"${FORMAT}"\`, \`formatVersion\` = ${FORMAT_VERSION}, \`type\` = \`"${type.id}"\`, \`schemaVersion\` = ${type.version}.`,
    "- [ ] JSON правильный: кавычки двойные, нет запятой после последнего элемента, нет комментариев.",
    "- [ ] Все обязательные поля заполнены.",
    "- [ ] Каждый id из `media`/`image` есть в `assets`, и в `assets` нет лишних.",
    "- [ ] Названия сверены со словарём.",
    "- [ ] Нет фактов, которых нет в материалах. Слухи отмечены отдельно.",
    "- [ ] Всё, в чём ты не уверен, записано в `notes`.", "",
    "---", `PK XD PORTAL Studio · ${SECTION_NAME} · ${type.instructionsFile} · формат ${FORMAT} ${FORMAT_VERSION} · схема ${type.id} ${type.version}`, "");
  return out.join("\n");
}

export function exampleJson(type) {
  return JSON.stringify(type.example, null, 2);
}
