// Own emoji pack: pictures loaded from a ZIP, a folder or single files, kept in the journal's database
// (meta "emojiPack" = [{ assetId, name }], pictures in "assets") and available in every tool.
// A picked emoji goes on the page as an ordinary picture, so it can be moved, enlarged and turned.
import { store, importImageFile, assetUrl } from "./store.js";
import { h, modal, toast, pickFile, confirmBox } from "./ui.js";
import { readZip } from "../../bridge/zip.js";
import { sniffMime } from "../../bridge/format.js";

const KEY = "emojiPack";
const MAX_FILES = 5000;
const MAX_BYTES = 8e6;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

export const loadPack = () => store.getMeta(KEY, []);

const baseName = path => String(path).split(/[\\/]/).pop().replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_-]+/g, " ").trim() || "эмодзи";

// items: [{ name, read: async () => Uint8Array }] — from a ZIP or from files.
async function addItems(items, onProgress = () => {}) {
  const pack = await loadPack();
  const names = new Set(pack.map(e => e.name.toLowerCase()));
  let added = 0, skipped = 0, done = 0;
  for (const item of items.slice(0, MAX_FILES)) {
    done++;
    if (done % 25 === 0) onProgress(done, items.length);
    const name = baseName(item.name);
    if (names.has(name.toLowerCase())) { skipped++; continue; }
    try {
      const bytes = await item.read();
      const type = sniffMime(bytes);
      if (!IMAGE_TYPES.has(type) || bytes.length > MAX_BYTES) { skipped++; continue; }
      const asset = await importImageFile(new File([bytes], name, { type }), 512);
      pack.push({ assetId: asset.id, name });
      names.add(name.toLowerCase());
      added++;
    } catch { skipped++; }
  }
  if (items.length > MAX_FILES) skipped += items.length - MAX_FILES;
  await store.setMeta(KEY, pack);
  return { added, skipped };
}

const fromFiles = files => files.map(f => ({ name: f.webkitRelativePath || f.name, read: async () => new Uint8Array(await f.arrayBuffer()) }));

export async function importEmojiZip(file, onProgress) {
  const entries = (await readZip(file, { maxEntries: MAX_FILES + 500 })).filter(e => !e.isDir && !/(^|\/)(__MACOSX|\.)/.test(e.name));
  return addItems(entries.map(e => ({ name: e.name, read: () => e.read() })), onProgress);
}

function pickFolder() {
  return new Promise(resolve => {
    const input = h("input", { type: "file", style: "display:none" });
    input.webkitdirectory = true;
    input.multiple = true;
    input.addEventListener("change", () => { resolve([...input.files]); input.remove(); });
    input.addEventListener("cancel", () => { resolve([]); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}

// Window with the pack. Resolves with { assetId, name } of the chosen emoji, or null.
export function emojiPicker() {
  return modal("Мои эмодзи", (body, close) => {
    const grid = h("div", { class: "pc-emoji-grid" });
    const status = h("p", { class: "pc-muted small" });
    const search = h("input", { type: "search", placeholder: "Поиск по названию файла", class: "pc-emoji-search" });
    let pack = [];
    const draw = async () => {
      const q = search.value.trim().toLowerCase();
      const shown = (q ? pack.filter(e => e.name.toLowerCase().includes(q)) : pack).slice(0, 600);
      grid.innerHTML = "";
      status.textContent = pack.length
        ? `В наборе: ${pack.length}. Нажми на эмодзи, чтобы поставить его на страницу.${shown.length < (q ? pack.filter(e => e.name.toLowerCase().includes(q)).length : pack.length) ? " Показаны первые 600, ищи по названию." : ""}`
        : "Набор пуст. Загрузи ZIP или папку с картинками эмодзи (PNG, WebP, GIF, JPG). Набор сохранится в этом браузере.";
      for (const e of shown) {
        const img = h("img", { alt: e.name, loading: "lazy" });
        assetUrl(e.assetId).then(url => { img.src = url; });
        grid.append(h("button", { type: "button", class: "pc-emoji-pick", title: e.name, onclick: () => close(e) }, img));
      }
    };
    const run = async load => {
      try {
        status.textContent = "Загружаю…";
        const r = await load(n => { status.textContent = `Загружаю… ${n}`; });
        if (!r) { await draw(); return; }
        pack = await loadPack();
        await draw();
        toast(`Добавлено эмодзи: ${r.added}${r.skipped ? `, пропущено: ${r.skipped} (повторы или не картинки)` : ""}`);
      } catch (err) { toast(err.message || String(err), "error"); await draw(); }
    };
    search.addEventListener("input", draw);
    body.append(
      h("div", { class: "pc-row wrap" },
        h("button", { class: "pc-btn small primary", type: "button", onclick: () => run(async p => { const f = await pickFile(".zip,application/zip"); return f ? importEmojiZip(f, p) : null; }) }, "📦 Загрузить ZIP"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => run(async p => { const files = await pickFolder(); return files.length ? addItems(fromFiles(files), p) : null; }) }, "📁 Загрузить папку"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => run(async p => { const files = await pickFile("image/*", true); return files.length ? addItems(fromFiles(files), p) : null; }) }, "🖼 Загрузить картинки"),
        h("span", { class: "pc-fill" }),
        h("button", { class: "pc-btn small danger", type: "button", onclick: async () => {
          if (!pack.length || !(await confirmBox("Убрать весь набор эмодзи? Эмодзи, которые уже стоят на страницах, останутся.", "Убрать", true))) return;
          await store.setMeta(KEY, []); pack = []; draw();
        } }, "Очистить набор")),
      search, status, grid);
    loadPack().then(p => { pack = p; draw(); });
  }, { wide: true });
}
