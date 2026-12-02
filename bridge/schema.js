// PORTAL AI Bridge: one description of the data format for both checking files and writing AI instructions.
// A field spec looks like { type, required, desc, max, enum, default, ... }.
// Types: string, text (several lines), integer, number, boolean, url, asset, enum, array, object, variant.
//  - array:   { of: spec, min, max }
//  - object:  { fields: { name: spec } }
//  - variant: { key: "kind", variants: { kindName: { desc, fields } } }  (blocks of different kinds)
// validate() never throws on bad data: it collects clear Russian messages and returns cleaned data.

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const URL_RE = /^(https?:\/\/|tg:\/\/)[^\s<>"]+$/i;
export const ASSET_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,59}$/;

export function pathLabel(path) {
  return path.map(p => typeof p === "number" ? `№${p + 1}` : p).join(" → ") || "файл";
}

function cleanString(value, spec, path, ctx) {
  if (typeof value === "number" || typeof value === "boolean") value = String(value);
  if (typeof value !== "string") { ctx.error(path, `должно быть текстом, а не ${kindOf(value)}`); return undefined; }
  let text = value.replace(/\r\n?/g, "\n").replace(CONTROL, "");
  if (spec.type !== "text") text = text.replace(/\n+/g, " ");
  text = text.trim();
  if (spec.max && text.length > spec.max) { ctx.warn(path, `текст длиннее ${spec.max} символов, конец обрезан`); text = text.slice(0, spec.max); }
  return text;
}

function kindOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "списком";
  if (typeof value === "object") return "объектом";
  if (typeof value === "number") return "числом";
  if (typeof value === "boolean") return "true/false";
  return "текстом";
}

export function makeContext() {
  const ctx = {
    errors: [], warnings: [], assetRefs: new Set(),
    error(path, message) { ctx.errors.push({ path: pathLabel(path), message }); },
    warn(path, message) { ctx.warnings.push({ path: pathLabel(path), message }); }
  };
  return ctx;
}

export function validate(spec, value, path = [], ctx = makeContext()) {
  const missing = value === undefined || value === null || (typeof value === "string" && value.trim() === "" && spec.type !== "text" && spec.required);
  if (missing) {
    if (spec.required) { ctx.error(path, "обязательное поле не заполнено"); return undefined; }
    return spec.default !== undefined ? structuredCloneSafe(spec.default) : undefined;
  }
  switch (spec.type) {
    case "string":
    case "text": {
      const text = cleanString(value, spec, path, ctx);
      if (text === undefined) return undefined;
      if (spec.pattern && text && !spec.pattern.test(text)) { ctx.error(path, spec.patternMessage || "неверный формат"); return undefined; }
      if (spec.required && !text) { ctx.error(path, "обязательное поле не заполнено"); return undefined; }
      return text;
    }
    case "enum": {
      const text = typeof value === "string" ? value.trim() : value;
      if (spec.enum.includes(text)) return text;
      const lower = typeof text === "string" ? spec.enum.find(v => String(v).toLowerCase() === text.toLowerCase()) : undefined;
      if (lower !== undefined) return lower;
      if (spec.default !== undefined) { ctx.warn(path, `значение «${String(text).slice(0, 40)}» не подходит (можно: ${spec.enum.join(", ")}), поставлено «${spec.default}»`); return spec.default; }
      ctx.error(path, `значение «${String(text).slice(0, 40)}» не подходит. Можно: ${spec.enum.join(", ")}`);
      return undefined;
    }
    case "integer":
    case "number": {
      let num = value;
      if (typeof num === "string" && num.trim() !== "" && !isNaN(Number(num))) { num = Number(num); }
      if (typeof num !== "number" || !isFinite(num)) { ctx.error(path, "должно быть числом"); return undefined; }
      if (spec.type === "integer" && !Number.isInteger(num)) { ctx.error(path, "должно быть целым числом"); return undefined; }
      if (spec.min !== undefined && num < spec.min) { ctx.error(path, `не меньше ${spec.min}`); return undefined; }
      if (spec.max !== undefined && num > spec.max) { ctx.error(path, `не больше ${spec.max}`); return undefined; }
      return num;
    }
    case "boolean": {
      if (typeof value === "boolean") return value;
      if (value === "true" || value === 1) return true;
      if (value === "false" || value === 0) return false;
      ctx.error(path, "должно быть true или false");
      return undefined;
    }
    case "url": {
      const text = cleanString(value, spec, path, ctx);
      if (!text) return spec.required ? (ctx.error(path, "нужна ссылка"), undefined) : undefined;
      if (!URL_RE.test(text)) {
        if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text)) return "https://" + text;
        if (spec.required) { ctx.error(path, `«${text.slice(0, 60)}» не похоже на ссылку (нужно https://...)`); return undefined; }
        ctx.warn(path, `«${text.slice(0, 60)}» не похоже на ссылку, поле очищено`);
        return undefined;
      }
      return text;
    }
    case "asset": {
      const text = typeof value === "string" ? value.trim() : "";
      if (!ASSET_ID_RE.test(text)) { ctx.error(path, "нужен id файла из списка assets (латиница, цифры, - _ .)"); return undefined; }
      ctx.assetRefs.add(text);
      return text;
    }
    case "array": {
      if (!Array.isArray(value)) { ctx.error(path, `должно быть списком [...], а не ${kindOf(value)}`); return undefined; }
      let list = value;
      if (spec.max && list.length > spec.max) { ctx.warn(path, `в списке больше ${spec.max} элементов, лишние пропущены`); list = list.slice(0, spec.max); }
      const out = [];
      list.forEach((item, i) => { const v = validate(spec.of, item, [...path, i], ctx); if (v !== undefined) out.push(v); });
      if (spec.min && out.length < spec.min) ctx.error(path, `нужно хотя бы ${spec.min}`);
      return out;
    }
    case "object":
      return validateObject(spec.fields, value, path, ctx, spec.open);
    case "variant": {
      if (!value || typeof value !== "object" || Array.isArray(value)) { ctx.error(path, `должно быть объектом {...}, а не ${kindOf(value)}`); return undefined; }
      const kind = typeof value[spec.key] === "string" ? value[spec.key].trim().toLowerCase() : "";
      const variant = spec.variants[kind];
      if (!variant) { ctx.error([...path, spec.key], `неизвестный вид «${String(value[spec.key] ?? "").slice(0, 30)}». Можно: ${Object.keys(spec.variants).join(", ")}`); return undefined; }
      const out = validateObject({ [spec.key]: { type: "string" }, ...(spec.common || {}), ...variant.fields }, value, path, ctx);
      if (out) out[spec.key] = kind;
      return out;
    }
    default:
      throw new Error("Unknown spec type " + spec.type);
  }
}

// open: unknown fields are kept as they are (used for whole projects made by Studio itself).
function validateObject(fields, value, path, ctx, open = false) {
  if (!value || typeof value !== "object" || Array.isArray(value)) { ctx.error(path, `должно быть объектом {...}, а не ${kindOf(value)}`); return undefined; }
  const out = {};
  for (const [name, spec] of Object.entries(fields)) {
    const v = validate(spec, value[name], [...path, name], ctx);
    if (v !== undefined) out[name] = v;
  }
  for (const name of Object.keys(value)) {
    if (name in fields || name.startsWith("$")) continue;
    if (open) out[name] = structuredCloneSafe(value[name]);
    else ctx.warn([...path, name], "лишнее поле пропущено");
  }
  return out;
}

function structuredCloneSafe(value) { return value && typeof value === "object" ? JSON.parse(JSON.stringify(value)) : value; }

/* ---------- documentation for the AI instructions ---------- */
const TYPE_LABEL = { string: "текст", text: "текст (можно несколько строк)", integer: "целое число", number: "число", boolean: "true / false", url: "ссылка https://", asset: "id файла", enum: "одно из значений", array: "список", object: "объект", variant: "объект" };

function typeLabel(spec) {
  if (spec.type === "enum") return "одно из: " + spec.enum.map(v => "`" + v + "`").join(", ");
  if (spec.type === "array") return `список (${spec.of.type === "object" || spec.of.type === "variant" ? "объекты" : TYPE_LABEL[spec.of.type]}${spec.max ? `, до ${spec.max}` : ""})`;
  let label = TYPE_LABEL[spec.type];
  if (spec.max && (spec.type === "string" || spec.type === "text")) label += `, до ${spec.max} символов`;
  return label;
}

// Markdown table rows for a group of fields, nested objects get their own tables.
export function describeFields(fields, title, out = []) {
  out.push(`**${title}**`, "", "| Поле | Тип | Обязательно | Что писать |", "| --- | --- | --- | --- |");
  const nested = [];
  for (const [name, spec] of Object.entries(fields)) {
    const desc = (spec.desc || "").replace(/\|/g, "\\|");
    const def = spec.default !== undefined && spec.default !== "" && typeof spec.default !== "object" ? `${desc && !/[.!?]$/.test(desc) ? "." : ""} По умолчанию: \`${spec.default}\`.` : "";
    out.push(`| \`${name}\` | ${typeLabel(spec)} | ${spec.required ? "да" : "нет"} | ${desc}${def} |`);
    if (spec.type === "object") nested.push([`${title} → ${name}`, spec.fields]);
    if (spec.type === "array" && spec.of.type === "object" && Object.keys(spec.of.fields).length) nested.push([`${title} → ${name}[ ]`, spec.of.fields]);
  }
  out.push("");
  for (const [t, f] of nested) describeFields(f, t, out);
  return out;
}

export function describeVariant(spec, title, out = []) {
  out.push(`**${title}** — у каждого элемента есть поле \`${spec.key}\`, оно говорит, что это за элемент:`, "");
  for (const [kind, variant] of Object.entries(spec.variants)) out.push(`- \`${kind}\` — ${variant.desc}`);
  out.push("");
  for (const [kind, variant] of Object.entries(spec.variants)) {
    const fields = { [spec.key]: { type: "string", required: true, desc: `всегда \`"${kind}"\`` }, ...(spec.common || {}), ...variant.fields };
    describeFields(fields, `${title}: \`${kind}\``, out);
  }
  return out;
}
