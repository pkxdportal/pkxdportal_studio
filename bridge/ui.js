// PORTAL AI Bridge: buttons and windows shared by every builder.
//   bridgeMenu()  - "🤖 ИИ" dropdown: download / copy instructions, example, import file, paste answer
//   importFlow()  - check a file, show problems, ask for missing pictures, save, open the right builder
import { h, modal, toast, pickFile, copyText } from "../creative/js/ui.js";
import { signIcon } from "../creative/js/icons.js";
import { readPackage, sniffMime, ASSET_TYPES, LIMITS } from "./format.js";
import { getType, TYPES } from "./registry.js";
import { buildInstructions, exampleJson } from "./instructions.js";
import { checkTexts, fixText } from "./glossary.js";
import { db } from "./storage.js";

export function downloadBlob(blob, filename) {
  if (window.PKXDApp?.inTelegram) { window.PKXDApp.saveFile(blob, filename); return; }
  const url = URL.createObjectURL(blob);
  const a = h("a", { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function instructionsText(typeId, { style = null } = {}) {
  const type = getType(typeId);
  return buildInstructions(type, { style, glossary: await db.glossary() });
}

export async function downloadInstructions(typeId, opts = {}) {
  const type = getType(typeId);
  const text = await instructionsText(typeId, opts);
  downloadBlob(new Blob([text], { type: "text/markdown;charset=utf-8" }), type.instructionsFile);
  toast(`Скачан ${type.instructionsFile}. Отправь его в ChatGPT или Claude вместе с материалами.`);
}

export async function copyInstructions(typeId, opts = {}) {
  const ok = await copyText(await instructionsText(typeId, opts));
  toast(ok ? "Инструкция скопирована. Вставь её в чат с нейросетью." : "Не получилось скопировать", ok ? "ok" : "error");
}

export function showExample(typeId) {
  const type = getType(typeId);
  const text = exampleJson(type);
  return modal(`Пример файла: ${type.name}`, body => {
    const area = h("textarea", { class: "pc-credits br-code", rows: 22, readonly: true });
    area.value = text;
    body.append(
      h("p", { class: "pc-muted" }, "Так должен выглядеть файл, который присылает нейросеть. Пример выдуманный."),
      area,
      h("div", { class: "pc-row end" },
        h("button", { class: "pc-btn", type: "button", onclick: () => downloadBlob(new Blob([text], { type: "application/json" }), `${type.id}.example.pkxdp.json`) }, "⬇ Скачать пример"),
        h("button", { class: "pc-btn", type: "button", onclick: async () => { await copyText(text); toast("Скопировано"); } }, "📋 Копировать"),
        h("button", { class: "pc-btn primary", type: "button", onclick: () => importFlow(new TextEncoder().encode(text), { fileName: "example.json" }) }, "Открыть пример в Studio")));
  }, { wide: true });
}

export function howItWorks() {
  return modal("Как работает AI Bridge", body => body.append(
    h("ol", { class: "br-steps" },
      h("li", {}, "Нажми «Скачать инструкции для ИИ»."),
      h("li", {}, "Открой ChatGPT, Claude или другую нейросеть (можно новый чат). Отправь файл инструкций и материалы: текст спойлера, скриншоты, фото."),
      h("li", {}, "Нейросеть пришлёт файл проекта (.json или .pkxdp) или блок JSON."),
      h("li", {}, "Нажми «Импорт файла от ИИ» или «Вставить ответ ИИ»."),
      h("li", {}, "Studio проверит файл и попросит загрузить фото, которые нейросеть не смогла вложить."),
      h("li", {}, "Проверь, поправь, если надо, и экспортируй.")),
    h("p", { class: "pc-muted" }, "API и ключи не нужны. Файлы от нейросети считаются чужими: Studio ничего из них не запускает, проверяет размеры, пути и типы файлов. Плохой файл просто не откроется, твои проекты останутся как были."),
    h("p", {}, h("a", { href: "ai-bridge.html", class: "br-link" }, "Открыть раздел AI Bridge →"))));
}

export function pasteDialog() {
  return modal("Вставить ответ нейросети", (body, close) => {
    const area = h("textarea", { class: "pc-credits br-code", rows: 18, placeholder: "Вставь сюда JSON из ответа нейросети (можно вместе с ```json)" });
    body.append(h("p", { class: "pc-muted" }, "Если нейросеть не смогла прислать файл, скопируй её ответ с JSON и вставь сюда."), area,
      h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: () => {
        if (!area.value.trim()) { toast("Пусто", "error"); return; }
        close(area.value);
      } }, "Проверить и открыть")));
    setTimeout(() => area.focus(), 50);
  }, { wide: true }).then(text => text ? importFlow(new TextEncoder().encode(text), { fileName: "paste.json" }) : null);
}

export async function pickAndImport(opts = {}) {
  const file = await pickFile(".pkxdp,.json,.zip,application/json,application/zip,text/plain,text/markdown");
  if (!file) return null;
  return importFlow(file, { fileName: file.name, ...opts });
}

/* ---------- import ---------- */

function collectStrings(value, path = [], out = []) {
  if (typeof value === "string") out.push({ where: path.join(" → "), text: value, path });
  else if (Array.isArray(value)) value.forEach((v, i) => collectStrings(v, [...path, i], out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) if (!["asset", "url", "id", "kind", "status", "image", "link"].includes(k)) collectStrings(v, [...path, k], out);
  return out;
}

function fixAll(value, glossary) {
  if (typeof value === "string") return fixText(value, glossary);
  if (Array.isArray(value)) return value.map(v => fixAll(v, glossary));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = ["asset", "url", "id", "kind", "status", "image", "link"].includes(k) ? v : fixAll(v, glossary);
    return out;
  }
  return value;
}

const problemList = (items, cls) => h("ul", { class: "br-problems " + cls }, items.slice(0, 60).map(p => h("li", {}, h("b", {}, p.path), " — ", p.message)), items.length > 60 ? h("li", {}, `…и ещё ${items.length - 60}`) : null);

// Returns { url } of the opened project, or null.
export async function importFlow(input, { fileName = "", navigate = true } = {}) {
  let report;
  try { report = await readPackage(input, { fileName }); }
  catch (err) { toast(err.message || String(err), "error"); return null; }

  if (!report.ok) {
    await modal("Файл не открылся", body => body.append(
      h("p", {}, "В файле есть ошибки, поэтому он не импортирован. Твои проекты не изменились."),
      problemList(report.errors, "err"),
      report.warnings.length ? h("details", {}, h("summary", {}, `Замечания (${report.warnings.length})`), problemList(report.warnings, "warn")) : "",
      h("p", { class: "pc-muted" }, "Что делать: отправь нейросети этот список ошибок и попроси исправить файл по инструкции. Или скачай свежий файл инструкций и начни заново.")), { wide: true });
    return null;
  }

  const type = report.typeDef;
  const glossary = await db.glossary();
  const hits = report.type === "creative-issue" ? [] : checkTexts(collectStrings(report.project), glossary);
  const files = new Map(report.assets.filter(a => a.status === "ok").map(a => [a.id, { bytes: a.bytes, mime: a.mime, name: a.name, kind: a.kind }]));

  const decision = await modal(`Импорт: ${type.name}`, (body, close) => {
    const missingBox = h("div", { class: "br-missing" });
    const drawMissing = () => {
      missingBox.innerHTML = "";
      if (!report.missing.length) return;
      const left = report.missing.filter(m => !files.has(m.id));
      missingBox.append(h("h3", {}, left.length ? `Нужно загрузить файлы: ${left.length} из ${report.missing.length}` : "Все файлы загружены ✓"),
        h("p", { class: "pc-muted small" }, "Нейросеть не вложила эти файлы. Загрузи их сюда, можно все сразу: Studio сопоставит по имени, остальные — по порядку. Пропущенные файлы можно добавить потом в редакторе."),
        h("div", { class: "pc-row wrap" }, h("button", { class: "pc-btn small", type: "button", onclick: async () => {
          const picked = await pickFile("image/*,video/*,audio/*,application/pdf", true);
          await assignFiles(picked, report.missing, files);
          drawMissing();
        } }, "⬆ Загрузить несколько файлов")));
      const list = h("div", { class: "br-missing-list" });
      for (const m of report.missing) {
        const got = files.get(m.id);
        const thumb = h("div", { class: "br-thumb" }, got ? "" : signIcon(m.kind === "video" ? "🎬" : m.kind === "image" ? "🖼" : "📎"));
        if (got && got.mime.startsWith("image/")) thumb.style.backgroundImage = `url('${URL.createObjectURL(new Blob([got.bytes], { type: got.mime }))}')`;
        if (got && !got.mime.startsWith("image/")) thumb.textContent = "✓";
        list.append(h("div", { class: "br-missing-row" + (got ? " done" : "") }, thumb,
          h("div", { class: "br-missing-info" }, h("b", {}, m.name || m.id), h("span", {}, m.description || "без описания"), m.sourceUrl ? h("a", { href: m.sourceUrl, target: "_blank", rel: "noopener noreferrer" }, "открыть ссылку") : null, m.problem && !got ? h("small", { class: "pc-muted" }, m.problem) : null),
          h("button", { class: "pc-btn small", type: "button", onclick: async () => {
            const file = await pickFile(m.kind === "video" ? "video/*" : m.kind === "image" ? "image/*" : "*/*");
            if (!file) return;
            await assignFiles([file], [m], files, true);
            drawMissing();
          } }, got ? "Заменить" : "Выбрать файл")));
      }
      missingBox.append(list);
    };
    drawMissing();
    const fix = h("input", { type: "checkbox", checked: true });
    body.append(
      h("p", {}, h("b", {}, report.manifest.title || report.project.title || "Без названия"), report.manifest.generator ? h("span", { class: "pc-muted" }, ` · сделал ${report.manifest.generator}`) : null),
      h("p", { class: "pc-muted small" }, `Формат ${report.manifest.format} ${report.manifest.formatVersion}, схема ${report.manifest.schemaVersion}. Файлов в проекте: ${report.assets.length}, из них загружено: ${report.assets.filter(a => a.status === "ok").length}.`),
      report.project.notes ? h("div", { class: "br-notes" }, h("b", {}, "Заметки нейросети: "), report.project.notes) : "",
      hits.length ? h("div", { class: "br-glossary-hits" },
        h("b", {}, "Словарь: найдены неверные названия"),
        h("ul", {}, hits.slice(0, 20).map(hit => h("li", {}, `«${hit.found}» → нужно «${hit.ru}» (${hit.where})`))),
        h("label", { class: "pc-check" }, fix, "Исправить точные совпадения автоматически")) : "",
      report.warnings.length ? h("details", {}, h("summary", {}, `Замечания при проверке (${report.warnings.length}) — не мешают открыть`), problemList(report.warnings, "warn")) : "",
      missingBox,
      h("div", { class: "pc-row end" },
        h("button", { class: "pc-btn", type: "button", onclick: () => close(null) }, "Отмена"),
        h("button", { class: "pc-btn primary", type: "button", onclick: () => close({ fix: hits.length && fix.checked }) }, "Открыть проект")));
  }, { wide: true });
  if (!decision) return null;

  if (decision.fix) report.project = fixAll(report.project, glossary);
  try {
    const adapter = await import(type.adapter);
    const result = await adapter.saveImported(report, files);
    toast(result.message || "Проект импортирован");
    if (navigate) {
      const here = location.pathname.split("/").pop() + location.search + location.hash;
      if (result.url && here !== result.url) location.assign(result.url);
      else if (result.reload) location.reload();
    }
    return result;
  } catch (err) {
    console.error(err);
    toast("Не удалось сохранить проект: " + (err.message || err), "error");
    return null;
  }
}

const baseName = s => String(s || "").toLowerCase().replace(/\.[a-z0-9]{2,5}$/, "").trim();

async function assignFiles(picked, missing, files, exact = false) {
  const left = missing.filter(m => !files.has(m.id) || exact);
  let bad = 0;
  for (const file of picked || []) {
    if (file.size > LIMITS.assetBytes) { bad++; continue; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniffMime(bytes);
    if (!mime || !ASSET_TYPES[mime]) { bad++; continue; }
    let target = exact ? left[0] : left.find(m => baseName(m.name) && baseName(m.name) === baseName(file.name));
    if (!target) target = left.find(m => !files.has(m.id));
    if (!target) break;
    files.set(target.id, { bytes, mime, name: file.name, kind: ASSET_TYPES[mime].kind });
    left.splice(left.indexOf(target), 1);
  }
  if (bad) toast(`Пропущено файлов: ${bad} (неподходящий тип или больше ${LIMITS.assetBytes / 1e6} МБ)`, "error");
}

/* ---------- the dropdown ---------- */

// opts: { typeId, getStyle?: () => style, extra?: [buttons] }
// typeId may be a list: then instructions are offered for every type (for example «Посты»: post or issue).
export function bridgeMenu({ typeId, getStyle = null, label = "🤖 ИИ" }) {
  const ids = Array.isArray(typeId) ? typeId : [typeId];
  const type = getType(ids[0]);
  const close = () => document.querySelectorAll(".pc-dropdown.open").forEach(d => d.classList.remove("open"));
  const item = (text, fn) => h("button", { type: "button", onclick: () => { close(); fn(); } }, text);
  const style = () => getStyle ? getStyle() : null;
  const perType = id => {
    const t = getType(id);
    return [
      ids.length > 1 ? h("div", { class: "br-menu-head" }, signIcon(t.icon), " ", t.name) : null,
      item("⬇ Скачать инструкции для ИИ", () => downloadInstructions(id, { style: style() })),
      item("📋 Скопировать инструкции", () => copyInstructions(id, { style: style() })),
      item("👀 Пример правильного файла", () => showExample(id)),
      h("hr")];
  };
  const menu = h("div", { class: "pc-menu" },
    ...ids.flatMap(perType),
    item("⬆ Импорт файла от ИИ (.json, .pkxdp)", () => pickAndImport()),
    item("📥 Вставить ответ ИИ (текст)", () => pasteDialog()),
    h("hr"),
    item("❔ Как это работает", () => howItWorks()),
    h("a", { href: "ai-bridge.html", class: "br-menu-link" }, "Все инструкции и словарь →"));
  const box = h("div", { class: "pc-dropdown" }, h("button", { class: "pc-btn", type: "button", title: `AI Bridge: ${ids.map(id => getType(id).name).join(", ")}`, onclick: e => { e.stopPropagation(); const open = box.classList.contains("open"); close(); box.classList.toggle("open", !open); } }, label), menu);
  return box;
}

export { TYPES };

// Close bridge dropdowns when clicking elsewhere (pages without their own handler).
document.addEventListener("click", e => { if (!e.target.closest?.(".pc-dropdown")) document.querySelectorAll(".pc-dropdown.open").forEach(d => d.classList.remove("open")); });
