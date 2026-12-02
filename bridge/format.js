// PORTAL AI Bridge: the common project file of PK XD PORTAL Studio.
//
//   name.pkxdp  = ZIP archive:  manifest.json, project.json, assets/<files>, preview.png (optional)
//   name.json   = one JSON file: the manifest fields + "project": {...}  (for chats that cannot make ZIP)
//
// The manifest says what the project is (type), which version of the format and of the type schema,
// and lists the files (assets). The project only refers to files by their id.
// Everything here treats files as untrusted: nothing is executed, sizes, paths and file types are checked.

import { readZip, writeZip, isZip, ZipError } from "./zip.js";
import { validate, makeContext, ASSET_ID_RE } from "./schema.js";
import { getType, TYPES } from "./registry.js";

export const FORMAT = "pkxdp";
export const FORMAT_VERSION = 1;
export const EXTENSION = ".pkxdp";
export const MIME = "application/vnd.pkxd.project+zip";

export const LIMITS = {
  fileBytes: 400e6,      // whole file
  jsonBytes: 15e6,       // manifest.json / project.json / plain JSON file
  assetBytes: 100e6,     // one picture, video or attachment
  dataUrlBytes: 4e6,     // one picture written inside JSON as data:...;base64
  assets: 300
};

// What kinds of files may be inside a project. Checked by the first bytes, not by the name.
export const ASSET_TYPES = {
  "image/png": { kind: "image", ext: "png" },
  "image/jpeg": { kind: "image", ext: "jpg" },
  "image/webp": { kind: "image", ext: "webp" },
  "image/gif": { kind: "image", ext: "gif" },
  "video/mp4": { kind: "video", ext: "mp4" },
  "video/quicktime": { kind: "video", ext: "mov" },
  "video/webm": { kind: "video", ext: "webm" },
  "audio/mpeg": { kind: "audio", ext: "mp3" },
  "audio/ogg": { kind: "audio", ext: "ogg" },
  "application/pdf": { kind: "file", ext: "pdf" }
};

export function sniffMime(bytes) {
  const b = bytes;
  const at = (i, ...xs) => xs.every((x, k) => b[i + k] === x);
  const ascii = (i, s) => [...s].every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (b.length < 12) return null;
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (ascii(0, "GIF87a") || ascii(0, "GIF89a")) return "image/gif";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(4, "ftyp")) return ascii(8, "qt  ") ? "video/quicktime" : "video/mp4";
  if (at(0, 0x1a, 0x45, 0xdf, 0xa3)) return "video/webm";
  if (ascii(0, "ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  if (ascii(0, "OggS")) return "audio/ogg";
  if (ascii(0, "%PDF-")) return "application/pdf";
  return null;
}

export const MANIFEST_FIELDS = {
  format: { type: "enum", enum: [FORMAT], required: true, desc: "всегда `\"pkxdp\"`" },
  formatVersion: { type: "integer", required: true, min: 1, desc: `версия общего формата файла, сейчас \`${FORMAT_VERSION}\`` },
  type: { type: "string", required: true, max: 40, desc: "тип проекта (какой конструктор его откроет)" },
  schemaVersion: { type: "integer", required: true, min: 1, desc: "версия схемы этого типа проекта" },
  title: { type: "string", max: 200, desc: "название проекта для списка" },
  language: { type: "string", max: 10, default: "ru", desc: "язык готовых текстов, обычно `ru`" },
  createdAt: { type: "string", max: 40, desc: "дата и время создания, например `2026-12-02T18:00:00Z`" },
  generator: { type: "string", max: 80, desc: "кто сделал файл: `ChatGPT`, `Claude`, `PK XD PORTAL Studio`" },
  assets: {
    type: "array", max: LIMITS.assets, default: [], desc: "список файлов проекта (картинки, видео, вложения)",
    of: {
      type: "object", fields: {
        id: { type: "string", required: true, max: 60, pattern: ASSET_ID_RE, patternMessage: "id: латиница, цифры, - _ . (до 60 символов)", desc: "короткий id, например `img1`; на него ссылается проект" },
        path: { type: "string", max: 200, desc: "путь внутри ZIP, например `assets/img1.jpg`. Не писать, если файла в архиве нет" },
        name: { type: "string", max: 200, desc: "имя исходного файла, как его прислал пользователь, например `photo_3.jpg`" },
        kind: { type: "enum", enum: ["image", "video", "audio", "file"], default: "image", desc: "что это за файл" },
        description: { type: "string", max: 500, desc: "что изображено. Поможет человеку найти нужный файл, если его придётся загрузить вручную" },
        sourceUrl: { type: "url", desc: "откуда файл можно скачать, если известно" },
        data: { type: "string", max: Math.ceil(LIMITS.dataUrlBytes * 1.4), desc: "только для маленьких картинок: `data:image/png;base64,...`. Обычно не нужно" }
      }
    }
  }
};

const ALLOWED_ROOT = new Set(["manifest.json", "project.json", "preview.png"]);

export function checkEntryName(name) {
  if (!name || name.length > 240) return "слишком длинное имя";
  if (/[\u0000-\u001f\\:*?"<>|]/.test(name)) return "запрещённые символы в имени";
  if (name.startsWith("/") || /^[a-z]:/i.test(name)) return "абсолютный путь";
  if (name.split("/").some(part => part === ".." || part === ".")) return "путь с переходом в другую папку";
  return null;
}

// Removes ```json fences and text around the JSON (when a chat answer was pasted or saved as is).
export function extractJson(text) {
  let t = String(text).replace(/^﻿/, "").trim();
  const fence = /```(?:json|JSON)?\s*\n([\s\S]*?)```/.exec(t);
  if (fence) t = fence[1].trim();
  if (!t.startsWith("{")) {
    const start = t.indexOf("{"), end = t.lastIndexOf("}");
    if (start >= 0 && end > start) t = t.slice(start, end + 1);
  }
  return t;
}

export function parseJsonText(text) {
  const t = extractJson(text);
  try { return JSON.parse(t); }
  catch (err) {
    const pos = /position (\d+)/.exec(err.message)?.[1];
    let where = "";
    if (pos !== undefined) { const before = t.slice(0, Number(pos)); where = ` (строка ${before.split("\n").length})`; }
    throw new BridgeError(`Файл не читается как JSON${where}. Попроси нейросеть прислать файл ещё раз, без пояснений внутри.`);
  }
}

export class BridgeError extends Error {}

function decodeDataUrl(text) {
  const m = /^data:([\w/+.-]+)?(;[\w=-]+)*;base64,([A-Za-z0-9+/=\s]+)$/.exec(text);
  if (!m) return null;
  const b64 = m[3].replace(/\s+/g, "");
  if (b64.length * 0.75 > LIMITS.dataUrlBytes) return "too-big";
  const bin = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const toBytes = async input => input instanceof Uint8Array ? input : new Uint8Array(await input.arrayBuffer());

/**
 * Reads a project file (.pkxdp ZIP or .json) and checks everything.
 * Never throws for bad content: returns a report with errors and warnings.
 *   { ok, errors[], warnings[], type, typeDef, manifest, project, assets[], preview, missing[] }
 * assets[]: { id, name, kind, mime, description, sourceUrl, bytes|null, status: "ok"|"missing", problem }
 */
export async function readPackage(input, { fileName = "", expectTypes = null } = {}) {
  const report = { ok: false, errors: [], warnings: [], type: null, typeDef: null, manifest: null, project: null, assets: [], preview: null, missing: [], legacy: null };
  const fail = message => { report.errors.push({ path: "файл", message }); return report; };
  try {
    const size = input.size ?? input.length ?? 0;
    if (size > LIMITS.fileBytes) return fail(`Файл слишком большой (${Math.round(size / 1e6)} МБ). Можно до ${LIMITS.fileBytes / 1e6} МБ.`);
    if (!size) return fail("Файл пустой.");
    const bytes = await toBytes(input);
    let manifestRaw, projectRaw;
    const files = new Map();
    if (isZip(bytes)) {
      const entries = await readZip(bytes, { maxEntryBytes: LIMITS.assetBytes });
      for (const entry of entries) {
        if (entry.isDir) continue;
        const problem = checkEntryName(entry.name);
        if (problem) { report.warnings.push({ path: entry.name.slice(0, 80), message: `файл пропущен: ${problem}` }); continue; }
        // Some programs put everything into one folder inside the archive: "my-project/manifest.json".
        files.set(entry.name, entry);
      }
      const prefix = !files.has("manifest.json") && !files.has("project.json") ? commonFolder([...files.keys()]) : "";
      const get = name => files.get(prefix + name);
      const readJson = async name => {
        const entry = get(name);
        if (!entry) return undefined;
        if (entry.size > LIMITS.jsonBytes) throw new BridgeError(`${name} слишком большой.`);
        return parseJsonText(new TextDecoder().decode(await entry.read()));
      };
      manifestRaw = await readJson("manifest.json");
      projectRaw = await readJson("project.json");
      if (!manifestRaw && projectRaw?.kind === "portal-creative-project") return readLegacyCreative(report, projectRaw, get);
      if (!manifestRaw) return fail("В архиве нет manifest.json. Это не проект PK XD PORTAL Studio.");
      for (const name of files.keys()) {
        const local = name.slice(prefix.length);
        if (!ALLOWED_ROOT.has(local) && !local.startsWith("assets/")) report.warnings.push({ path: name, message: "лишний файл в архиве, пропущен" });
      }
      report.archive = { get };
      const preview = get("preview.png");
      if (preview && preview.size < 20e6) {
        const data = await preview.read().catch(() => null);
        if (data && sniffMime(data) === "image/png") report.preview = data;
      }
    } else {
      if (bytes.length > LIMITS.jsonBytes) return fail(`JSON-файл слишком большой. Можно до ${LIMITS.jsonBytes / 1e6} МБ: большие картинки не вставляй внутрь JSON, загрузи их отдельно.`);
      const text = new TextDecoder().decode(bytes);
      const data = parseJsonText(text);
      if (Array.isArray(data) || data?.kind === "portal-creative-works") return readLegacyWorks(report, data);
      if (!data || typeof data !== "object") return fail("В файле нет объекта проекта.");
      if (data.kind === "portal-creative-project") return fail("Это старый project.json из архива проекта. Импортируй весь ZIP-архив, а не только этот файл.");
      const { project, ...rest } = data;
      manifestRaw = rest;
      projectRaw = project;
    }
    return await finish(report, manifestRaw, projectRaw, expectTypes, fileName);
  } catch (err) {
    if (err instanceof BridgeError || err instanceof ZipError) return fail(err.message);
    console.error(err);
    return fail("Не удалось прочитать файл: " + (err.message || err));
  }
}

function commonFolder(names) {
  const first = names.find(n => n.endsWith("manifest.json"));
  if (!first) return "";
  const prefix = first.slice(0, -"manifest.json".length);
  return names.every(n => n.startsWith(prefix)) ? prefix : "";
}

async function finish(report, manifestRaw, projectRaw, expectTypes) {
  if (!manifestRaw || typeof manifestRaw !== "object") { report.errors.push({ path: "manifest", message: "нет описания проекта (manifest)" }); return report; }
  // Friendly guesses for files made by chats that forgot a field.
  if (manifestRaw.format === undefined && manifestRaw.type) { manifestRaw.format = FORMAT; report.warnings.push({ path: "format", message: "поле не указано, считаю, что это pkxdp" }); }
  if (manifestRaw.formatVersion === undefined && manifestRaw.format === FORMAT) { manifestRaw.formatVersion = FORMAT_VERSION; report.warnings.push({ path: "formatVersion", message: `не указано, считаю ${FORMAT_VERSION}` }); }
  const typeDef = typeof manifestRaw.type === "string" ? getType(manifestRaw.type.trim()) : null;
  if (typeDef && manifestRaw.schemaVersion === undefined) { manifestRaw.schemaVersion = typeDef.version; report.warnings.push({ path: "schemaVersion", message: `не указано, считаю ${typeDef.version}` }); }

  const mctx = makeContext();
  const manifest = validate({ type: "object", fields: MANIFEST_FIELDS }, manifestRaw, ["manifest"], mctx);
  report.errors.push(...mctx.errors);
  report.warnings.push(...mctx.warnings.filter(w => !/data$/.test(w.path)));
  if (!manifest || mctx.errors.length) return report;
  report.manifest = manifest;

  if (manifest.formatVersion > FORMAT_VERSION) { report.errors.push({ path: "formatVersion", message: `файл сделан более новой версией Studio (формат ${manifest.formatVersion}, а здесь ${FORMAT_VERSION}). Обнови страницу (Ctrl+F5).` }); return report; }
  if (!typeDef) { report.errors.push({ path: "type", message: `неизвестный тип проекта «${manifest.type}». Studio знает: ${listTypes()}` }); return report; }
  report.type = typeDef.id;
  report.typeDef = typeDef;
  if (expectTypes && !expectTypes.includes(typeDef.id)) report.warnings.push({ path: "type", message: `это проект «${typeDef.name}», он откроется в своём конструкторе` });
  if (manifest.schemaVersion > typeDef.version) { report.errors.push({ path: "schemaVersion", message: `проект сделан для более новой версии конструктора «${typeDef.name}» (${manifest.schemaVersion}, а здесь ${typeDef.version}). Обнови страницу (Ctrl+F5).` }); return report; }

  if (projectRaw === undefined || projectRaw === null) { report.errors.push({ path: "project", message: "нет содержимого проекта (project.json или поле \"project\")" }); return report; }
  let data = projectRaw;
  try { data = migrate(typeDef, data, manifest.schemaVersion, report); }
  catch (err) { report.errors.push({ path: "project", message: "не удалось обновить старый проект: " + err.message }); return report; }

  const ctx = makeContext();
  const project = validate({ type: "object", fields: typeDef.schema, open: !!typeDef.openSchema }, data, ["project"], ctx);
  report.errors.push(...ctx.errors);
  report.warnings.push(...ctx.warnings);
  if (!project || ctx.errors.length) return report;
  if (typeDef.check) {
    typeDef.check(project, ctx);
    report.errors.push(...ctx.errors.splice(0));
    report.warnings.push(...ctx.warnings.splice(0));
  }
  report.project = project;
  await collectAssets(report, manifest, ctx.assetRefs);
  report.ok = report.errors.length === 0;
  return report;
}

export function migrate(typeDef, data, fromVersion, report = { warnings: [] }) {
  let version = fromVersion;
  while (version < typeDef.version) {
    const step = typeDef.migrations?.[version];
    if (!step) throw new Error(`нет перехода со схемы ${version} на ${version + 1}`);
    data = step(JSON.parse(JSON.stringify(data)));
    version++;
    report.warnings.push({ path: "project", message: `проект обновлён до схемы ${version}` });
  }
  return data;
}

async function collectAssets(report, manifest, refs) {
  const seen = new Set();
  for (const asset of manifest.assets) {
    if (seen.has(asset.id)) { report.warnings.push({ path: `assets → ${asset.id}`, message: "повтор id, второй пропущен" }); continue; }
    seen.add(asset.id);
    const row = { id: asset.id, name: asset.name || asset.id, kind: asset.kind || "image", description: asset.description || "", sourceUrl: asset.sourceUrl || "", mime: null, bytes: null, status: "missing", problem: "" };
    let bytes = null;
    if (asset.path && report.archive) {
      const problem = checkEntryName(asset.path);
      const entry = problem ? null : report.archive.get(asset.path);
      if (problem) row.problem = "плохой путь: " + problem;
      else if (!entry) row.problem = "файла нет в архиве";
      else if (entry.size > LIMITS.assetBytes) row.problem = "файл слишком большой";
      else bytes = await entry.read().catch(err => { row.problem = err.message; return null; });
    } else if (asset.data) {
      const decoded = decodeDataUrl(asset.data);
      if (decoded === "too-big") row.problem = "картинка внутри JSON слишком большая";
      else if (!decoded) row.problem = "поле data не похоже на data:...;base64";
      else bytes = decoded;
    } else row.problem = asset.path ? "файла нет (это JSON, а не архив)" : "файл не приложен";
    if (bytes) {
      const mime = sniffMime(bytes);
      if (!mime || !ASSET_TYPES[mime]) row.problem = "неподходящий тип файла (можно картинки PNG/JPG/WebP/GIF, видео MP4/MOV/WebM, MP3/OGG, PDF)";
      else { row.bytes = bytes; row.mime = mime; row.kind = ASSET_TYPES[mime].kind; row.status = "ok"; }
    }
    if (refs.has(asset.id) || row.status === "ok") report.assets.push(row);
    if (!refs.has(asset.id)) report.warnings.push({ path: `assets → ${asset.id}`, message: "файл есть в списке, но проект его не использует" });
  }
  for (const id of refs) if (!seen.has(id)) {
    report.assets.push({ id, name: id, kind: "image", description: "", sourceUrl: "", mime: null, bytes: null, status: "missing", problem: "нет в списке assets" });
  }
  report.missing = report.assets.filter(a => a.status !== "ok" && refs.has(a.id));
  delete report.archive;
}

function listTypes() {
  return Object.values(TYPES).map(t => `${t.id} (${t.name})`).join(", ");
}

/* ---------- old files that are still accepted ---------- */

// PORTAL CREATIVE project ZIP made before the common format (project.json with kind "portal-creative-project").
async function readLegacyCreative(report, data, get) {
  const typeDef = getType("creative-issue");
  report.legacy = "portal-creative-project";
  const manifest = { format: FORMAT, formatVersion: FORMAT_VERSION, type: typeDef.id, schemaVersion: typeDef.version, title: data.issue?.title || "", assets: [] };
  for (const asset of data.assets || []) {
    if (typeof asset?.id !== "string" || !ASSET_ID_RE.test(asset.id)) continue;
    manifest.assets.push({ id: asset.id, path: String(asset.file || ""), name: String(asset.name || asset.id), kind: "image" });
  }
  report.archive = { get };
  report.warnings.push({ path: "файл", message: "старый файл проекта (до AI Bridge), открываю как обычно" });
  return finish(report, manifest, data.issue);
}

// Works list for PORTAL CREATIVE: { kind: "portal-creative-works", works: [...] } (images as data: or https: links).
async function readLegacyWorks(report, data) {
  const typeDef = getType("creative");
  report.legacy = "portal-creative-works";
  const list = Array.isArray(data) ? data : data.works;
  const manifest = { format: FORMAT, formatVersion: FORMAT_VERSION, type: typeDef.id, schemaVersion: typeDef.version, title: "Работы участников", assets: [] };
  const works = (Array.isArray(list) ? list : []).map((raw, i) => {
    const work = { ...raw };
    if (typeof raw?.image === "string" && raw.image) {
      const id = "work" + (i + 1);
      if (raw.image.startsWith("data:")) manifest.assets.push({ id, data: raw.image, name: `work-${i + 1}` });
      else manifest.assets.push({ id, name: `work-${i + 1}`, sourceUrl: raw.image, description: raw.title || "" });
      work.image = id;
    } else delete work.image;
    delete work.id; delete work.source;
    return work;
  });
  return finish(report, manifest, { works });
}

/* ---------- writing ---------- */

/**
 * Builds a .pkxdp archive.
 * assets: [{ id, blob|bytes, mime, name, description }], preview: Blob|Uint8Array|null
 */
export async function writePackage({ type, title = "", project, assets = [], preview = null, generator = "PK XD PORTAL Studio" }) {
  const typeDef = getType(type);
  if (!typeDef) throw new Error("Unknown project type " + type);
  const manifest = {
    format: FORMAT, formatVersion: FORMAT_VERSION, type, schemaVersion: typeDef.version, title, language: "ru",
    createdAt: new Date().toISOString(), generator, assets: []
  };
  const files = [];
  for (const asset of assets) {
    const ext = ASSET_TYPES[asset.mime]?.ext || "bin";
    const path = `assets/${asset.id}.${ext}`;
    manifest.assets.push({ id: asset.id, path, name: asset.name || asset.id, kind: ASSET_TYPES[asset.mime]?.kind || "file", ...(asset.description ? { description: asset.description } : {}) });
    files.push({ name: path, data: asset.blob || asset.bytes });
  }
  files.unshift({ name: "manifest.json", data: JSON.stringify(manifest, null, 2) }, { name: "project.json", data: JSON.stringify(project, null, 2) });
  if (preview) files.push({ name: "preview.png", data: preview });
  return writeZip(files, MIME);
}

// One JSON file (manifest + project), pictures are not included.
export function writeJsonPackage({ type, title = "", project, assets = [], generator = "PK XD PORTAL Studio" }) {
  const typeDef = getType(type);
  return JSON.stringify({
    format: FORMAT, formatVersion: FORMAT_VERSION, type, schemaVersion: typeDef.version, title, language: "ru",
    createdAt: new Date().toISOString(), generator,
    assets: assets.map(a => ({ id: a.id, name: a.name || a.id, kind: ASSET_TYPES[a.mime]?.kind || a.kind || "image", ...(a.description ? { description: a.description } : {}) })),
    project
  }, null, 2);
}
