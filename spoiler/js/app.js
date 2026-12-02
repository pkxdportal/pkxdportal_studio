// Spoiler builder of PK XD PORTAL Studio.
// Routes: "#" = list of projects, "#p=<id>" = editor.
// Content (blocks, texts, files) lives in the project; the look comes from a style (templates.js).
import { h, toast, modal, confirmBox, pickFile, copyText, formatTime, formatBytes } from "../../creative/js/ui.js";
import { db, uid, assetUrl } from "../../bridge/storage.js";
import { writePackage, writeJsonPackage, sniffMime, ASSET_TYPES, LIMITS } from "../../bridge/format.js";
import { writeZip } from "../../bridge/zip.js";
import { fileSlug } from "../../bridge/names.js";
import { bridgeMenu, pickAndImport, downloadBlob, pasteDialog } from "../../bridge/ui.js";
import { checkTexts, fixText } from "../../bridge/glossary.js";
import { glossaryEditor } from "../../bridge/glossary-ui.js";
import { BUILT_IN_STYLES, normalizeStyle, findStyle, MEDIA_MODES } from "./templates.js";
import { buildPost, joinMessages, LIMIT_CAPTION } from "./telegram.js";
import { newProject, newBlock, contentOf, assetIdsOf, normalizeProject, BLOCK_KINDS, STATUS } from "./model.js";
import { renderCard, cardList, CARD_THEMES } from "./cards.js";

const root = document.getElementById("app");
let editor = null;

async function customStyles() { return (await db.getMeta("spoilerStyles", [])).map(normalizeStyle); }
async function allStyles() { return [...BUILT_IN_STYLES.map(normalizeStyle), ...await customStyles()]; }
const slug = text => fileSlug(text, "spoiler");

/* ======================================================================= home */

async function renderHome() {
  root.className = "sp-home pc-home";
  root.innerHTML = "";
  document.title = "Спойлеры — PK XD PORTAL";
  const projects = (await db.listProjects("spoiler")).map(normalizeProject);
  const styles = await allStyles();
  const defaultStyleId = await db.getMeta("spoilerDefaultStyle", "classic");
  const search = h("input", { type: "search", class: "sp-search", placeholder: "Поиск по проектам…" });
  const grid = h("div", { class: "sp-grid" });

  const draw = () => {
    grid.innerHTML = "";
    const q = search.value.trim().toLowerCase();
    const shown = projects.filter(p => !q || [p.title, p.subtitle, p.intro, ...p.blocks.map(b => b.title)].join(" ").toLowerCase().includes(q));
    if (!shown.length) grid.append(h("div", { class: "pc-empty" }, h("p", {}, projects.length ? "Ничего не нашлось." : "Ещё нет ни одного проекта. Создай новый или импортируй файл от нейросети.")));
    for (const p of shown) {
      const style = styles.find(s => s.id === p.styleId) || styles[0];
      const missing = Object.keys(p.missing || {}).length;
      const act = (label, fn, cls = "") => h("button", { class: "pc-btn small " + cls, type: "button", onclick: e => { e.stopPropagation(); fn(); } }, label);
      const thumb = h("div", { class: "sp-card-thumb" }, p.emoji || "📰");
      const first = assetIdsOf(p).find(id => !p.missing[id]);
      if (first) db.getAsset(first).then(a => { if (a && a.mime.startsWith("image/")) assetUrl(first).then(url => { thumb.style.backgroundImage = `url('${url}')`; thumb.textContent = ""; }); });
      grid.append(h("article", { class: "sp-card", tabindex: "0", onclick: () => open(p.id), onkeydown: e => { if (e.key === "Enter") open(p.id); } },
        thumb,
        h("div", { class: "sp-card-info" },
          h("b", {}, p.title || "Без заголовка"),
          h("span", { class: "pc-muted" }, `${p.blocks.length} блок. · ${style.name}`),
          h("small", { class: "pc-muted" }, `изменён ${formatTime(p.updatedAt)}${p.origin && p.origin !== "manual" ? " · из файла (" + p.origin + ")" : ""}`),
          missing ? h("small", { class: "sp-warn" }, `не хватает файлов: ${missing}`) : null),
        h("div", { class: "pc-issue-actions" },
          act("Открыть", () => open(p.id), "primary"),
          act("⧉ Дубль", async () => {
            const copy = JSON.parse(JSON.stringify(p));
            Object.assign(copy, { id: uid("sp_"), title: (p.title || "Спойлеры") + " (копия)", createdAt: Date.now(), updatedAt: Date.now() });
            await db.putProject(copy); toast("Копия создана"); renderHome();
          }),
          act("💾", () => exportPackage(p), ""),
          act("🗑", async () => {
            if (!await confirmBox(`Удалить «${p.title || "Без заголовка"}» вместе с историей версий? Это нельзя отменить. Если сомневаешься, сначала скачай файл проекта (💾).`, "Удалить навсегда", true)) return;
            await db.deleteProject(p.id); await db.collectGarbage(); toast("Проект удалён"); renderHome();
          }, "danger"))));
    }
  };
  search.addEventListener("input", draw);

  const create = async () => {
    const project = newProject({ styleId: styles.some(s => s.id === defaultStyleId) ? defaultStyleId : "classic" });
    project.id = uid("sp_");
    await db.putProject(project);
    open(project.id);
  };

  const usage = await navigator.storage?.estimate?.().catch(() => null);
  root.append(
    h("header", { class: "pc-home-head" },
      h("a", { class: "pc-btn ghost", href: "index.html" }, "← Все инструменты"),
      h("img", { class: "pc-home-badge", src: "assets/portal-badge.png", alt: "" }),
      h("div", { class: "pc-home-brand" }, h("span", { class: "pc-logo" }, "СПОЙЛЕРЫ"), h("small", {}, "Конструктор публикаций для Telegram")),
      h("span", { class: "pc-fill" }),
      bridgeMenu({ typeId: "spoiler", getStyle: () => styles.find(s => s.id === defaultStyleId) || styles[0] }),
      h("button", { class: "pc-btn", type: "button", onclick: () => stylesManager().then(renderHome) }, "🎨 Шаблоны"),
      h("button", { class: "pc-btn", type: "button", onclick: () => glossaryEditor() }, "📖 Словарь"),
      h("button", { class: "pc-btn", type: "button", onclick: () => pickAndImport() }, "⬆ Импорт проекта"),
      h("button", { class: "pc-btn primary", type: "button", onclick: create }, "＋ Новый проект")),
    h("section", { class: "pc-home-intro" },
      h("h1", {}, "Спойлеры PK XD"),
      h("p", {}, "Переводи и сокращай спойлеры разработчиков: заголовок, новостные блоки с эмодзи, фото, цитаты и источник. Шаблон оформления меняется в один клик, текст при этом не теряется. Быстрее всего — через ИИ: «🤖 ИИ → Скачать инструкции», отправь их в ChatGPT или Claude вместе со спойлером, а ответ импортируй сюда.")),
    h("div", { class: "pc-row wrap" }, search, h("button", { class: "pc-btn small", type: "button", onclick: () => pasteDialog() }, "📥 Вставить ответ ИИ")),
    grid,
    h("footer", { class: "pc-home-foot pc-muted" }, "Всё хранится только в этом браузере. Для копии и переноса — «💾» (файл .pkxdp).", usage ? ` Занято: ${formatBytes(usage.usage)} из ${formatBytes(usage.quota)}.` : ""));
  draw();
  navigator.storage?.persist?.().catch(() => {});
}

const open = id => { location.hash = "p=" + id; };

/* ======================================================================= export helpers */

async function assetsFor(project) {
  const out = [];
  for (const id of assetIdsOf(project)) {
    const a = await db.getAsset(id);
    if (a) out.push({ id, blob: a.blob, mime: a.mime, name: a.name, description: project.missing?.[id]?.description || "" });
  }
  return out;
}

async function exportPackage(project) {
  const content = contentOf(project);
  const assets = await assetsFor(project);
  let preview = null;
  const style = findStyle(project.styleId, await customStyles());
  try { preview = await renderCard(project, style, { kind: "cover" }); } catch { /* preview is optional */ }
  const blob = await writePackage({ type: "spoiler", title: project.title, project: content, assets, preview });
  downloadBlob(blob, `${slug(project.title)}.pkxdp`);
  toast("Файл проекта скачан. Открыть его можно кнопкой «Импорт» на любом компьютере.");
}

/* ======================================================================= editor */

class SpoilerEditor {
  constructor(project, styles) {
    this.p = project;
    this.styles = styles;
    this.dirty = false;
    this.timer = null;
    this.previewTimer = null;
    this.lastSnapshotAt = 0;
  }
  get style() { return this.styles.find(s => s.id === this.p.styleId) || normalizeStyle(BUILT_IN_STYLES[0]); }

  async mount() {
    root.className = "sp-editor";
    root.innerHTML = "";
    document.title = `${this.p.title || "Спойлеры"} — PK XD PORTAL`;
    this.saveState = h("span", { class: "pc-save-state" }, "Сохранено");
    this.styleSelect = h("select", { class: "sp-style-select", title: "Шаблон оформления", onchange: () => this.setStyle(this.styleSelect.value) });
    this.fillStyleSelect();
    const exportMenu = h("div", { class: "pc-menu" },
      this.menuItem("📋 Копировать с форматированием", () => this.copyRich()),
      this.menuItem("📝 Текст: обычный / Telegram HTML / Markdown", () => this.exportText()),
      h("hr"),
      this.menuItem("🖼 Скачать все вложения (ZIP)", () => this.downloadAssets()),
      this.menuItem("🎴 Картинки публикации (PNG)", () => this.exportCards()),
      h("hr"),
      this.menuItem("💾 Файл проекта .pkxdp (с файлами)", () => this.saveNow().then(() => exportPackage(this.p))),
      this.menuItem("🧾 Файл проекта .json (без файлов)", () => this.exportJson()));
    const top = h("header", { class: "pc-topbar sp-topbar" },
      h("button", { class: "pc-btn ghost", type: "button", onclick: () => { location.hash = ""; } }, "← Проекты"),
      h("div", { class: "pc-top-title" }, h("strong", {}, "📰 Спойлеры"), h("span", { id: "spTopTitle" }, " " + (this.p.title || ""))),
      this.saveState,
      h("span", { class: "pc-fill" }),
      h("label", { class: "sp-style-label" }, "Шаблон:", this.styleSelect),
      h("button", { class: "pc-btn ghost", type: "button", title: "Настроить шаблон", onclick: () => this.editStyle() }, "🎨"),
      bridgeMenu({ typeId: "spoiler", getStyle: () => this.style }),
      h("button", { class: "pc-btn ghost", type: "button", title: "Проверить названия по словарю", onclick: () => this.checkGlossary() }, "📖"),
      h("button", { class: "pc-btn ghost", type: "button", title: "Версии проекта", onclick: () => this.versions() }, "🕘"),
      h("div", { class: "pc-dropdown" }, h("button", { class: "pc-btn primary", type: "button", onclick: e => { e.stopPropagation(); e.currentTarget.parentElement.classList.toggle("open"); } }, "⬇ Экспорт"), exportMenu));
    this.list = h("div", { class: "sp-blocks" });
    this.headerBox = h("section", { class: "sp-head-card" });
    this.preview = h("div", { class: "sp-chat" });
    this.previewInfo = h("div", { class: "sp-preview-info" });
    root.append(top, h("div", { class: "sp-main" },
      h("div", { class: "sp-left" }, this.headerBox, this.list,
        h("div", { class: "sp-add-row" }, ...Object.entries(BLOCK_KINDS).map(([kind, k]) => h("button", { class: "pc-btn small", type: "button", onclick: () => this.addBlock(kind) }, `${k.icon} ${k.label}`)))),
      h("aside", { class: "sp-right" }, h("div", { class: "sp-preview-head" }, h("b", {}, "Как будет в Telegram"), this.previewInfo), this.preview)));
    this.renderHeader();
    this.renderBlocks();
    this.renderPreview();
    window.addEventListener("beforeunload", this.onUnload = e => { if (this.dirty) { this.saveNow(); e.preventDefault(); e.returnValue = ""; } });
    document.addEventListener("visibilitychange", this.onHide = () => { if (document.hidden) this.saveNow(); });
  }

  destroy() {
    window.removeEventListener("beforeunload", this.onUnload);
    document.removeEventListener("visibilitychange", this.onHide);
  }

  menuItem(label, fn) { return h("button", { type: "button", onclick: () => { document.querySelectorAll(".pc-dropdown.open").forEach(d => d.classList.remove("open")); fn(); } }, label); }

  fillStyleSelect() {
    this.styleSelect.innerHTML = "";
    const builtIn = this.styles.filter(s => s.builtIn), custom = this.styles.filter(s => !s.builtIn);
    this.styleSelect.append(h("optgroup", { label: "Готовые" }, builtIn.map(s => h("option", { value: s.id, selected: s.id === this.p.styleId }, s.name))));
    if (custom.length) this.styleSelect.append(h("optgroup", { label: "Мои шаблоны" }, custom.map(s => h("option", { value: s.id, selected: s.id === this.p.styleId }, s.name))));
  }

  /* ---------- saving ---------- */
  changed({ structure = false, header = false } = {}) {
    this.dirty = true;
    this.saveState.textContent = "Не сохранено…";
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.saveNow(), 700);
    if (structure) this.renderBlocks();
    if (header) this.renderHeader();
    clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => this.renderPreview(), 120);
    document.getElementById("spTopTitle").textContent = " " + (this.p.title || "");
  }

  async saveNow() {
    clearTimeout(this.timer);
    if (!this.dirty) return;
    this.dirty = false;
    this.p.updatedAt = Date.now();
    try {
      await db.putProject(this.p);
      this.saveState.textContent = "Сохранено";
      if (Date.now() - this.lastSnapshotAt > 10 * 60 * 1000) {
        const last = (await db.listSnapshots(this.p.id))[0];
        if (!last || Date.now() - last.at > 10 * 60 * 1000) await db.addSnapshot(this.p, "Автосохранение");
        this.lastSnapshotAt = Date.now();
      }
    } catch (err) {
      this.dirty = true;
      this.saveState.textContent = "Ошибка сохранения";
      toast("Не получилось сохранить: " + err.message, "error");
    }
  }

  /* ---------- header ---------- */
  renderHeader() {
    const p = this.p;
    const box = this.headerBox;
    box.innerHTML = "";
    const input = (key, attrs = {}, obj = p) => {
      const el = h(attrs.rows ? "textarea" : "input", { type: "text", ...attrs, oninput: e => { obj[key] = e.target.value; this.changed(); } });
      el.value = obj[key] || "";
      return el;
    };
    const field = (label, el, cls = "") => h("label", { class: "pc-field " + cls }, h("span", {}, label), el);
    const sources = h("div", { class: "sp-sources" });
    const drawSources = () => {
      sources.innerHTML = "";
      p.sources.forEach((s, i) => sources.append(h("div", { class: "sp-source-row" },
        input("name", { placeholder: "Где опубликовано (Instagram PK XD)" }, s),
        input("url", { placeholder: "https://…" }, s),
        input("date", { placeholder: "Дата", class: "short" }, s),
        input("language", { placeholder: "Язык", class: "short" }, s),
        h("button", { class: "pc-icon-btn", type: "button", title: "Убрать источник", onclick: () => { p.sources.splice(i, 1); drawSources(); this.changed(); } }, "✕"))));
      sources.append(h("button", { class: "pc-btn small", type: "button", onclick: () => { p.sources.push({ name: "", url: "", date: "", language: p.original?.language || "" }); drawSources(); this.changed(); } }, "＋ Источник"));
    };
    drawSources();
    const missing = Object.keys(p.missing || {}).length;
    box.append(
      h("div", { class: "sp-head-row" },
        field("Эмодзи", input("emoji", { maxlength: 16, class: "sp-emoji-input", placeholder: "❄️" }), "sp-emoji-field"),
        field("Главный заголовок", input("title", { maxlength: 200, placeholder: "Спойлеры нового обновления" }), "grow")),
      field("Подзаголовок", input("subtitle", { maxlength: 200, placeholder: "Например: Обновление 1.80" })),
      field("Вступление", input("intro", { rows: 2, placeholder: "1–2 предложения (необязательно)" })),
      h("details", { class: "sp-more", open: !!(p.sources.length || p.original?.title) },
        h("summary", {}, "Источник, оригинал, хэштеги и заметки"),
        h("div", { class: "pc-grid2" },
          field("Язык оригинала", input("language", { placeholder: "en, pt, es…" }, p.original)),
          field("Заголовок оригинала", input("title", { placeholder: "как в оригинале" }, p.original))),
        h("div", { class: "pc-field" }, h("span", {}, "Источники"), sources),
        field("Хэштеги (если пусто — из шаблона)", input("hashtags", { placeholder: "#pkxd #спойлеры" })),
        field("Заметки редакции (в пост не попадают)", input("notes", { rows: 3 }))),
      missing ? h("p", { class: "sp-warn" }, `Не хватает файлов: ${missing}. Они отмечены в блоках — нажми «Загрузить».`) : "");
  }

  /* ---------- blocks ---------- */
  addBlock(kind, at = this.p.blocks.length) {
    this.p.blocks.splice(at, 0, newBlock(kind));
    this.changed({ structure: true });
    setTimeout(() => this.list.querySelector(`[data-index="${at}"] input, [data-index="${at}"] textarea`)?.focus(), 30);
  }

  move(from, to) {
    if (to < 0 || to >= this.p.blocks.length || from === to) return;
    const [block] = this.p.blocks.splice(from, 1);
    this.p.blocks.splice(to, 0, block);
    this.changed({ structure: true });
  }

  renderBlocks() {
    this.list.innerHTML = "";
    this.p.blocks.forEach((block, index) => this.list.append(this.blockCard(block, index)));
    if (!this.p.blocks.length) this.list.append(h("p", { class: "pc-muted" }, "Блоков нет. Добавь новость кнопками ниже."));
  }

  blockCard(block, index) {
    const kind = BLOCK_KINDS[block.kind] || BLOCK_KINDS.text;
    const card = h("article", { class: `sp-block kind-${block.kind}`, "data-index": index, draggable: "false" });
    const text = (key, attrs = {}) => {
      const el = h(attrs.rows ? "textarea" : "input", { type: "text", ...attrs, oninput: e => { block[key] = e.target.value; this.changed(); } });
      el.value = block[key] || "";
      return el;
    };
    const kindSelect = h("select", { class: "sp-kind", title: "Вид блока", onchange: e => {
      const next = newBlock(e.target.value, block);
      next.id = block.id;
      this.p.blocks[index] = next;
      this.changed({ structure: true });
    } }, Object.entries(BLOCK_KINDS).map(([id, k]) => h("option", { value: id, selected: id === block.kind }, `${k.icon} ${k.label}`)));
    const handle = h("span", { class: "sp-handle", title: "Перетащи, чтобы переместить", draggable: "true" }, "⋮⋮");
    handle.addEventListener("dragstart", e => { e.dataTransfer.setData("text/x-sp-block", String(index)); e.dataTransfer.effectAllowed = "move"; card.classList.add("dragging"); });
    handle.addEventListener("dragend", () => card.classList.remove("dragging"));
    card.addEventListener("dragover", e => { if (e.dataTransfer.types.includes("text/x-sp-block") || e.dataTransfer.types.includes("Files")) { e.preventDefault(); card.classList.add("drop"); } });
    card.addEventListener("dragleave", () => card.classList.remove("drop"));
    card.addEventListener("drop", e => {
      card.classList.remove("drop");
      const from = e.dataTransfer.getData("text/x-sp-block");
      if (from !== "") { e.preventDefault(); this.move(Number(from), index); return; }
      if (e.dataTransfer.files.length && "media" in block) { e.preventDefault(); this.addFiles(block, [...e.dataTransfer.files]); }
    });
    const btn = (label, title, fn, cls = "") => h("button", { class: "pc-icon-btn " + cls, type: "button", title, onclick: fn }, label);
    const head = h("div", { class: "sp-block-head" }, handle, kindSelect,
      kind.hasEmoji ? text("emoji", { class: "sp-emoji-input", maxlength: 16, placeholder: "🙂", title: "Эмодзи" }) : null,
      kind.hasTitle ? text("title", { class: "sp-title-input", maxlength: 120, placeholder: block.kind === "link" ? "Текст ссылки" : "Заголовок" }) : h("span", { class: "pc-fill" }),
      btn("↑", "Выше", () => this.move(index, index - 1)),
      btn("↓", "Ниже", () => this.move(index, index + 1)),
      btn("⧉", "Копировать блок", () => { const copy = JSON.parse(JSON.stringify(block)); copy.id = newBlock(block.kind).id; this.p.blocks.splice(index + 1, 0, copy); this.changed({ structure: true }); }),
      btn("🗑", "Удалить блок", async () => {
        if ((block.text || block.title || (block.media || []).length) && !await confirmBox("Удалить этот блок?", "Удалить", true)) return;
        this.p.blocks.splice(index, 1); this.changed({ structure: true });
      }, "danger"));
    const body = h("div", { class: "sp-block-body" });
    switch (block.kind) {
      case "news":
        body.append(text("text", { rows: 3, placeholder: "Коротко: что добавят или изменят" }),
          h("div", { class: "sp-status" }, Object.entries(STATUS).map(([id, label]) => h("button", { type: "button", class: block.status === id ? "on" : "", onclick: () => { block.status = id; this.changed({ structure: true }); } }, label))),
          this.mediaStrip(block));
        break;
      case "text": body.append(text("text", { rows: 3, placeholder: "Текст" })); break;
      case "quote": body.append(text("text", { rows: 2, placeholder: "Текст цитаты" }), text("author", { placeholder: "Кто сказал" })); break;
      case "media": body.append(this.mediaStrip(block), text("caption", { placeholder: "Общая подпись (необязательно)" })); break;
      case "link": body.append(text("url", { placeholder: "https://…" })); break;
      case "divider": body.append(h("p", { class: "pc-muted small" }, `Разделитель: ${this.style.blocks.divider || "• • •"} (вид задаёт шаблон)`)); break;
    }
    card.append(head, body, h("button", { class: "sp-insert", type: "button", title: "Вставить блок ниже", onclick: e => this.insertMenu(e, index + 1) }, "＋"));
    return card;
  }

  insertMenu(event, at) {
    const menu = h("div", { class: "pc-ctx" }, Object.entries(BLOCK_KINDS).map(([kind, k]) => h("button", { type: "button", onclick: () => { menu.remove(); this.addBlock(kind, at); } }, h("span", { class: "pc-ctx-icon" }, k.icon), h("span", {}, k.label))));
    document.body.append(menu);
    const r = event.currentTarget.getBoundingClientRect();
    menu.style.left = Math.min(r.left, innerWidth - 240) + "px";
    menu.style.top = Math.min(r.bottom + 4, innerHeight - menu.offsetHeight - 8) + "px";
    setTimeout(() => document.addEventListener("pointerdown", function off(e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener("pointerdown", off, true); } }, true), 0);
  }

  mediaStrip(block) {
    block.media = block.media || [];
    const strip = h("div", { class: "sp-media" });
    block.media.forEach((m, i) => {
      const lost = this.p.missing?.[m.asset];
      const thumb = h("div", { class: "sp-thumb" + (lost ? " missing" : "") });
      if (lost) thumb.append(h("span", {}, lost.kind === "video" ? "🎬" : "🖼"), h("small", {}, lost.name), lost.description ? h("small", { class: "pc-muted" }, lost.description) : null,
        h("button", { class: "pc-btn small primary", type: "button", onclick: () => this.fillMissing(m.asset) }, "Загрузить"));
      else this.drawThumb(thumb, m.asset);
      const caption = h("input", { type: "text", placeholder: "Подпись", maxlength: 300, oninput: e => { m.caption = e.target.value; this.changed(); } });
      caption.value = m.caption || "";
      strip.append(h("div", { class: "sp-media-item" }, thumb, caption,
        h("div", { class: "sp-media-tools" },
          h("button", { class: "pc-icon-btn", type: "button", title: "Левее", onclick: () => { if (i) { block.media.splice(i - 1, 0, block.media.splice(i, 1)[0]); this.changed({ structure: true }); } } }, "←"),
          h("button", { class: "pc-icon-btn", type: "button", title: "Правее", onclick: () => { if (i < block.media.length - 1) { block.media.splice(i + 1, 0, block.media.splice(i, 1)[0]); this.changed({ structure: true }); } } }, "→"),
          h("button", { class: "pc-icon-btn danger", type: "button", title: "Убрать из блока", onclick: () => { block.media.splice(i, 1); this.changed({ structure: true }); } }, "✕"))));
    });
    if (block.media.length < 10) strip.append(h("button", { class: "sp-add-media", type: "button", title: "Фото, видео или файл. Можно перетащить файлы на блок.", onclick: async () => this.addFiles(block, await pickFile("image/*,video/*,audio/*,application/pdf", true)) }, "＋", h("small", {}, "фото / видео")));
    return strip;
  }

  async drawThumb(thumb, id) {
    const asset = await db.getAsset(id);
    if (!asset) { thumb.textContent = "нет файла"; return; }
    const url = await assetUrl(id);
    if (asset.mime.startsWith("image/")) thumb.style.backgroundImage = `url('${url}')`;
    else if (asset.mime.startsWith("video/")) thumb.append(h("video", { src: url, muted: true, preload: "metadata" }));
    else thumb.append(h("span", {}, "📎"), h("small", {}, asset.name));
  }

  async storeFile(file, id = uid("a_")) {
    if (file.size > LIMITS.assetBytes) throw new Error(`«${file.name}» больше ${LIMITS.assetBytes / 1e6} МБ`);
    const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    const mime = sniffMime(bytes);
    if (!mime || !ASSET_TYPES[mime]) throw new Error(`«${file.name}»: такой тип файла не подходит`);
    await db.putAsset({ id, blob: new Blob([file], { type: mime }), mime, name: file.name, kind: ASSET_TYPES[mime].kind, size: file.size, createdAt: Date.now() });
    return id;
  }

  async addFiles(block, files) {
    for (const file of files || []) {
      if (block.media.length >= 10) { toast("В одном блоке до 10 вложений (как в альбоме Telegram)", "error"); break; }
      try { block.media.push({ asset: await this.storeFile(file), caption: "" }); }
      catch (err) { toast(err.message, "error"); }
    }
    this.changed({ structure: true });
  }

  async fillMissing(id) {
    const info = this.p.missing[id];
    const file = await pickFile(info?.kind === "video" ? "video/*" : "image/*,video/*,audio/*,application/pdf");
    if (!file) return;
    try {
      await this.storeFile(file, id);
      delete this.p.missing[id];
      this.changed({ structure: true, header: true });
    } catch (err) { toast(err.message, "error"); }
  }

  /* ---------- preview ---------- */
  renderPreview() {
    const { messages } = buildPost(this.p, this.style);
    this.lastMessages = messages;
    this.preview.innerHTML = "";
    const over = messages.filter(m => m.tooLong).length;
    this.previewInfo.textContent = `${messages.length} сообщ.` + (over ? ` · ${over} слишком длинное` : "");
    this.previewInfo.className = "sp-preview-info" + (over ? " bad" : "");
    messages.forEach((m, i) => {
      const bubble = h("div", { class: "sp-msg" + (m.media.length ? " has-media" : "") });
      if (m.media.length) {
        const album = h("div", { class: `sp-album n${Math.min(m.media.length, 4)}` });
        for (const item of m.media.slice(0, 10)) {
          const cell = h("div", { class: "sp-album-cell" });
          if (this.p.missing?.[item.asset]) cell.append(h("span", {}, "нет файла"));
          else db.getAsset(item.asset).then(async a => {
            if (!a) return;
            const url = await assetUrl(item.asset);
            if (a.mime.startsWith("image/")) cell.style.backgroundImage = `url('${url}')`;
            else if (a.mime.startsWith("video/")) cell.append(h("video", { src: url, muted: true, preload: "metadata" }), h("span", { class: "sp-play" }, "▶"));
            else cell.append(h("span", {}, "📎 " + a.name));
          });
          album.append(cell);
        }
        if (m.media.length > 4) album.append(h("div", { class: "sp-album-more" }, `+${m.media.length - 4}`));
        bubble.append(album);
      }
      if (m.plain) {
        const text = h("div", { class: "sp-msg-text" });
        // built by telegram.js from escaped text, only Telegram tags; a quote is a block, so the line break after it is shown by the block itself
        text.innerHTML = m.html.replace(/<\/blockquote>\n/g, "</blockquote>");
        text.querySelectorAll("a").forEach(a => { a.target = "_blank"; a.rel = "noopener noreferrer"; });
        bubble.append(text);
      }
      bubble.append(h("div", { class: "sp-msg-foot" },
        h("span", { class: m.tooLong ? "bad" : "" }, `${m.length} / ${m.limit}${m.media.length ? " (подпись)" : ""}`),
        h("button", { class: "pc-btn small ghost", type: "button", title: "Копировать это сообщение с форматированием", onclick: () => this.copyRich([m]) }, "📋")));
      this.preview.append(bubble);
      if (m.tooLong) this.preview.append(h("p", { class: "sp-warn small" }, m.media.length ? `Подпись длиннее ${LIMIT_CAPTION} символов: сократи текст или выбери в шаблоне «текст отдельным сообщением».` : "Сообщение длиннее 4096 символов."));
    });
    if (!messages.length) this.preview.append(h("p", { class: "pc-muted" }, "Пока пусто."));
  }

  /* ---------- styles ---------- */
  async setStyle(id) {
    this.p.styleId = id;
    this.changed({ structure: true });
  }

  async editStyle() {
    const saved = await styleEditor(this.style, this.p);
    if (!saved) return;
    this.styles = await allStyles();
    this.p.styleId = saved.id;
    this.fillStyleSelect();
    this.changed({ structure: true });
  }

  /* ---------- glossary ---------- */
  async checkGlossary() {
    const glossary = await db.glossary();
    const texts = [];
    const add = (where, obj, key) => texts.push({ where, text: obj[key], obj, key });
    ["title", "subtitle", "intro"].forEach(k => add(k === "title" ? "Заголовок" : k === "subtitle" ? "Подзаголовок" : "Вступление", this.p, k));
    this.p.blocks.forEach((b, i) => {
      ["title", "text", "caption", "author"].forEach(k => { if (b[k]) add(`Блок ${i + 1}`, b, k); });
      (b.media || []).forEach(m => { if (m.caption) add(`Блок ${i + 1}, подпись`, m, "caption"); });
    });
    const hits = checkTexts(texts, glossary);
    await modal("Проверка по словарю", (body, close) => {
      if (!hits.length) body.append(h("p", {}, "Ошибок не найдено ✓"), h("p", { class: "pc-muted" }, `В словаре ${glossary.length} назв. Пополнить — кнопка ниже.`));
      else body.append(h("ul", { class: "br-problems warn" }, hits.map(x => h("li", {}, h("b", {}, x.where), ` — «${x.found}», нужно «${x.ru}»`))));
      body.append(h("div", { class: "pc-row end" },
        h("button", { class: "pc-btn", type: "button", onclick: () => { close(); glossaryEditor(); } }, "📖 Открыть словарь"),
        hits.length ? h("button", { class: "pc-btn primary", type: "button", onclick: () => {
          for (const t of texts) t.obj[t.key] = fixText(t.obj[t.key], glossary);
          close(); this.changed({ structure: true, header: true }); toast("Исправлено. Формы слов (падежи) проверь глазами.");
        } }, "Исправить точные совпадения") : null));
    });
  }

  /* ---------- versions ---------- */
  async versions() {
    await this.saveNow();
    const list = await db.listSnapshots(this.p.id);
    await modal("Версии проекта", (body, close) => {
      body.append(h("p", { class: "pc-muted" }, "Studio сама сохраняет версию раз в 10 минут работы и при импорте. Можно сохранить версию вручную перед большими правками."),
        h("div", { class: "pc-row" }, h("button", { class: "pc-btn primary", type: "button", onclick: async () => { await db.addSnapshot(this.p, "Сохранено вручную"); toast("Версия сохранена"); close(); } }, "＋ Сохранить версию сейчас")),
        list.length ? h("div", { class: "sp-versions" }, list.map(s => h("div", { class: "sp-version" },
          h("div", {}, h("b", {}, formatTime(s.at)), h("span", { class: "pc-muted" }, ` · ${s.label} · ${s.data.blocks?.length || 0} блок.`)),
          h("button", { class: "pc-btn small", type: "button", onclick: async () => {
            if (!await confirmBox("Вернуть эту версию? Текущее состояние сохранится как отдельная версия.", "Вернуть")) return;
            await db.addSnapshot(this.p, "Перед возвратом версии");
            const restored = normalizeProject({ ...JSON.parse(JSON.stringify(s.data)), id: this.p.id, updatedAt: Date.now() });
            this.p = restored;
            this.dirty = true; await this.saveNow(); close(); this.destroy(); this.mount(); toast("Версия возвращена");
          } }, "Вернуть")))) : h("p", { class: "pc-muted" }, "Сохранённых версий пока нет."));
    }, { wide: true });
  }

  /* ---------- export ---------- */
  async copyRich(messages = this.lastMessages) {
    const html = messages.map(m => m.html).filter(Boolean).join("<br><br>").replace(/\n/g, "<br>");
    const plain = joinMessages(messages, "plain");
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([plain], { type: "text/plain" }) })]);
      toast(messages.length > 1 ? "Скопирован текст всех сообщений. Если фото идут отдельно — вставляй по одному сообщению (кнопка 📋 у сообщения)." : "Скопировано с форматированием. Вставь в Telegram (Ctrl+V).");
    } catch {
      await copyText(plain);
      toast("Браузер не дал скопировать форматирование: скопирован обычный текст. Попробуй вкладку «Telegram HTML».", "error");
    }
  }

  exportText() {
    const messages = this.lastMessages;
    const tabs = { plain: "Обычный текст", html: "Telegram HTML", markdown: "MarkdownV2" };
    let current = "plain";
    modal("Текст публикации", body => {
      const area = h("div", {});
      const hint = h("p", { class: "pc-muted small" });
      const draw = () => {
        area.innerHTML = "";
        hint.textContent = { plain: "Без форматирования — для мест, где жирный шрифт не нужен.", html: "Для ботов (parse_mode = HTML), например чтобы бот опубликовал пост.", markdown: "Для ботов (parse_mode = MarkdownV2)." }[current];
        messages.forEach((m, i) => {
          const text = h("textarea", { class: "pc-credits br-code", rows: Math.min(14, (m[current] || "").split("\n").length + 1), readonly: true });
          text.value = m[current] || "(только фото без подписи)";
          area.append(h("div", { class: "sp-export-msg" },
            h("div", { class: "pc-row" }, h("b", {}, messages.length > 1 ? `Сообщение ${i + 1}` : "Сообщение"), m.media.length ? h("span", { class: "pc-muted" }, ` · вложений: ${m.media.length}`) : null, h("span", { class: "pc-fill" }),
              h("button", { class: "pc-btn small", type: "button", onclick: async () => { await copyText(text.value); toast("Скопировано"); } }, "📋 Копировать")), text));
        });
        tabRow.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.tab === current));
      };
      const tabRow = h("div", { class: "pc-subtabs" }, Object.entries(tabs).map(([id, label]) => h("button", { type: "button", "data-tab": id, onclick: () => { current = id; draw(); } }, label)));
      body.append(tabRow, hint, area, h("div", { class: "pc-row end" },
        h("button", { class: "pc-btn", type: "button", onclick: () => downloadBlob(new Blob([joinMessages(messages, current)], { type: "text/plain;charset=utf-8" }), `${slug(this.p.title)}.${current === "html" ? "html.txt" : current === "markdown" ? "md.txt" : "txt"}`) }, "⬇ Скачать .txt"),
        h("button", { class: "pc-btn primary", type: "button", onclick: async () => { await copyText(joinMessages(messages, current)); toast("Скопирован весь текст"); } }, "📋 Копировать всё")));
      draw();
    }, { wide: true });
  }

  async downloadAssets() {
    await this.saveNow();
    const files = [];
    let n = 0;
    for (const m of this.lastMessages || []) for (const item of m.media) {
      const a = await db.getAsset(item.asset);
      if (!a) continue;
      n++;
      files.push({ name: `${String(n).padStart(2, "0")}-${slug(a.name).replace(/\.[a-z0-9]+$/i, "")}.${ASSET_TYPES[a.mime]?.ext || "bin"}`, data: a.blob });
    }
    if (!files.length) { toast("В публикации нет вложений", "error"); return; }
    downloadBlob(await writeZip(files), `${slug(this.p.title)}-vlozheniya.zip`);
    toast(`Скачано вложений: ${files.length}. Номера — в порядке публикации.`);
  }

  async exportCards() {
    const style = this.style;
    if (!style.visual.enabled) {
      toast("Картинки включаются в шаблоне: «🎨 → Картинки публикации». Готовый шаблон с картинками — «Журнальный».", "error");
      return;
    }
    const cards = cardList(this.p);
    const box = h("div", { class: "pc-busy" }, h("div", {}, h("div", { class: "pc-spinner" }), h("p", {}, "Рисую карточки…")));
    document.body.append(box);
    try {
      const files = [];
      for (let i = 0; i < cards.length; i++) {
        box.querySelector("p").textContent = `Карточка ${i + 1} из ${cards.length}…`;
        files.push({ name: `${slug(this.p.title)}-${String(i + 1).padStart(2, "0")}.png`, data: await renderCard(this.p, style, cards[i]) });
      }
      downloadBlob(await writeZip(files), `${slug(this.p.title)}-kartochki.zip`);
      toast(`Готово: ${files.length} PNG`);
    } catch (err) { console.error(err); toast("Не получилось нарисовать: " + err.message, "error"); }
    finally { box.remove(); }
  }

  async exportJson() {
    await this.saveNow();
    const assets = (await assetsFor(this.p)).concat(Object.entries(this.p.missing || {}).map(([id, m]) => ({ id, name: m.name, kind: m.kind, description: m.description })));
    const text = writeJsonPackage({ type: "spoiler", title: this.p.title, project: contentOf(this.p), assets });
    downloadBlob(new Blob([text], { type: "application/json" }), `${slug(this.p.title)}.pkxdp.json`);
    toast("JSON скачан. Файлы в него не входят — при импорте Studio попросит их загрузить.");
  }
}

/* ======================================================================= styles */

async function stylesManager() {
  const styles = await allStyles();
  const def = await db.getMeta("spoilerDefaultStyle", "classic");
  await modal("Шаблоны оформления", (body, close) => {
    body.append(h("p", { class: "pc-muted" }, "Шаблон отвечает только за вид: эмодзи, жирный шрифт, разделители, подписи, где фото. Тексты проектов от смены шаблона не меняются."),
      h("div", { class: "sp-style-list" }, styles.map(s => h("div", { class: "sp-style-row" },
        h("div", {}, h("b", {}, s.name, s.id === def ? " ★" : ""), h("p", { class: "pc-muted small" }, s.description || (s.builtIn ? "" : "Мой шаблон"))),
        h("div", { class: "pc-row" },
          h("button", { class: "pc-btn small", type: "button", title: "Новые проекты будут с этим шаблоном", onclick: async () => { await db.setMeta("spoilerDefaultStyle", s.id); close(); stylesManager(); } }, "★ По умолчанию"),
          h("button", { class: "pc-btn small", type: "button", onclick: async () => { close(); await styleEditor(s); stylesManager(); } }, s.builtIn ? "На основе →" : "✎ Изменить"),
          s.builtIn ? null : h("button", { class: "pc-btn small danger", type: "button", onclick: async () => {
            if (!await confirmBox(`Удалить шаблон «${s.name}»? Проекты с ним перейдут на классический.`, "Удалить", true)) return;
            await db.setMeta("spoilerStyles", (await db.getMeta("spoilerStyles", [])).filter(x => x.id !== s.id));
            close(); stylesManager();
          } }, "🗑"))))));
  }, { wide: true });
}

// Edits a style. Built-in styles are copied into a new custom style. Resolves with the saved style or null.
async function styleEditor(base, project = null) {
  const s = normalizeStyle(JSON.parse(JSON.stringify(base)));
  if (s.builtIn) { s.id = uid("st_"); s.name = base.name + " (мой)"; s.builtIn = false; }
  const sample = project && project.blocks.length ? project : { ...newProject(), title: "Спойлеры обновления", emoji: "❄️", subtitle: "Что показали разработчики", blocks: [
    { ...newBlock("news"), emoji: "🎄", title: "Зимний парк", text: "Парк укроют снегом." },
    { ...newBlock("news"), emoji: "🐧", title: "Новые питомцы", text: "Добавят двух пингвинов.", status: "rumor" },
    { ...newBlock("quote"), text: "Будет холодно!", author: "Глитч" }], sources: [{ name: "Instagram PK XD", url: "https://example.com" }] };
  return modal(s.builtIn === false && base.builtIn ? "Новый шаблон" : `Шаблон «${s.name}»`, (body, close) => {
    const preview = h("div", { class: "sp-chat small" });
    const redraw = () => {
      preview.innerHTML = "";
      for (const m of buildPost(sample, s).messages) {
        const t = h("div", { class: "sp-msg-text" }); t.innerHTML = m.html.replace(/<\/blockquote>\n/g, "</blockquote>");
        preview.append(h("div", { class: "sp-msg" }, m.media.length ? h("div", { class: "sp-album-stub" }, `🖼 ${m.media.length}`) : null, t));
      }
    };
    const set = (path, value) => { const keys = path.split("."); let o = s; while (keys.length > 1) o = o[keys.shift()]; o[keys[0]] = value; redraw(); };
    const get = path => path.split(".").reduce((o, k) => o[k], s);
    const text = (label, path, attrs = {}) => { const el = h("input", { type: "text", ...attrs, oninput: e => set(path, e.target.value) }); el.value = get(path) ?? ""; return h("label", { class: "pc-field" }, h("span", {}, label), el); };
    const check = (label, path) => h("label", { class: "pc-check field" }, h("input", { type: "checkbox", checked: !!get(path), onchange: e => set(path, e.target.checked) }), label);
    const select = (label, path, options) => h("label", { class: "pc-field" }, h("span", {}, label), h("select", { onchange: e => set(path, e.target.value) }, Object.entries(options).map(([v, l]) => h("option", { value: v, selected: get(path) === v }, l))));
    const form = h("div", { class: "sp-style-form" },
      text("Название шаблона", "name", { maxlength: 60 }),
      text("Описание", "description", { maxlength: 200 }),
      h("h3", {}, "Главный заголовок"),
      h("div", { class: "pc-row wrap" }, check("Жирный", "title.bold"), check("С эмодзи", "title.emoji"), check("Подзаголовок курсивом", "subtitleItalic")),
      h("div", { class: "pc-grid3 sp-g3" }, select("Буквы", "title.case", { normal: "Как написано", upper: "ВСЕ ЗАГЛАВНЫЕ" }), text("Перед", "title.prefix", { maxlength: 20 }), text("После", "title.suffix", { maxlength: 20 })),
      h("h3", {}, "Новости"),
      h("div", { class: "pc-row wrap" }, check("Эмодзи у новостей", "blocks.emoji"), check("Заголовок жирным", "blocks.titleBold"), check("Заголовок и текст в одну строку", "blocks.inline"), check("Пустая строка между блоками", "blocks.gap")),
      h("div", { class: "pc-grid3 sp-g3" }, select("Буквы заголовка", "blocks.titleCase", { normal: "Как написано", upper: "ВСЕ ЗАГЛАВНЫЕ" }), text("После заголовка", "blocks.titleSuffix", { maxlength: 10, placeholder: ":" }), text("Разделитель", "blocks.divider", { maxlength: 40, placeholder: "━━━━━━" })),
      h("div", { class: "pc-grid2" }, text("Метка слуха", "labels.rumor", { maxlength: 40 }), text("Метка намёка", "labels.teaser", { maxlength: 40 })),
      h("div", { class: "pc-grid2" },
        select("Цитаты", "quote", { blockquote: "Цитата Telegram (полоска слева)", italic: "«Курсивом» — автор", guillemets: "«В кавычках» — автор" }),
        select("Подписи к фото", "captions", { italic: "Курсивом под новостью", plain: "Обычным текстом", hidden: "Не показывать" })),
      h("div", { class: "pc-grid2" },
        select("Ссылки", "links", { text: "Текст-ссылка", url: "Текст: адрес" }),
        select("Фото и видео", "media", MEDIA_MODES)),
      h("h3", {}, "Конец публикации"),
      h("div", { class: "pc-row wrap" }, check("Показывать источник", "sources.show")),
      h("div", { class: "pc-grid2" }, text("Слово перед источником", "sources.prefix", { maxlength: 30 }), text("Хэштеги", "hashtags", { maxlength: 200 })),
      h("div", { class: "pc-grid2" }, text("Подпись канала", "signature", { maxlength: 100, placeholder: "PK XD PORTAL" }), select("Вид подписи", "signatureStyle", { italic: "Курсив", bold: "Жирный", plain: "Обычный" })),
      h("h3", {}, "Картинки публикации (PNG)"),
      h("div", { class: "pc-row wrap" }, check("Делать картинки-карточки (обложка + новости)", "visual.enabled")),
      h("div", { class: "pc-grid2" }, select("Оформление карточек", "visual.theme", Object.fromEntries(Object.entries(CARD_THEMES).map(([k, t]) => [k, t.name]))), select("Размер", "visual.size", { "1080x1350": "1080 × 1350 (пост)", "1080x1080": "1080 × 1080 (квадрат)", "1080x1920": "1080 × 1920 (история)" })),
      h("h3", {}, "Пожелания для ИИ (попадут в инструкции)"),
      h("div", { class: "pc-grid2" }, select("Эмодзи", "ai.emoji", { many: "У каждой новости", few: "Немного", none: "Без эмодзи" }), select("Длина текстов", "ai.length", { short: "Очень коротко", medium: "Средне", long: "Подробно" })),
      text("Свои пожелания", "ai.notes", { maxlength: 500, placeholder: "Например: не используй слово «апдейт»" }));
    body.append(h("div", { class: "sp-style-editor" }, form, h("div", {}, h("b", {}, "Предпросмотр"), preview)),
      h("div", { class: "pc-row end" },
        h("button", { class: "pc-btn", type: "button", onclick: () => close(null) }, "Отмена"),
        h("button", { class: "pc-btn primary", type: "button", onclick: async () => {
          s.name = s.name.trim() || "Мой шаблон";
          const list = (await db.getMeta("spoilerStyles", [])).filter(x => x.id !== s.id);
          list.push(s);
          await db.setMeta("spoilerStyles", list);
          toast(`Шаблон «${s.name}» сохранён`);
          close(s);
        } }, "Сохранить шаблон")));
    redraw();
  }, { wide: true });
}

/* ======================================================================= routing */

async function route() {
  const match = /p=([\w-]+)/.exec(location.hash);
  try {
    if (editor) { await editor.saveNow(); editor.destroy(); editor = null; }
    if (match) {
      const project = await db.getProject(match[1]);
      if (!project) { toast("Проект не найден", "error"); location.hash = ""; return; }
      editor = new SpoilerEditor(normalizeProject(project), await allStyles());
      await editor.mount();
    } else await renderHome();
  } catch (err) {
    console.error(err);
    root.innerHTML = "";
    root.append(h("div", { class: "pc-empty" }, h("p", {}, "Не получилось открыть конструктор: " + (err.message || err)), h("p", { class: "pc-muted" }, "Возможно, браузер запрещает хранить данные сайта (режим инкогнито). Открой обычное окно Chrome, Edge или Яндекс Браузера.")));
  }
}

window.addEventListener("hashchange", route);
if (!("indexedDB" in window)) toast("Этот браузер не умеет хранить проекты. Открой Studio в Chrome, Edge или Яндекс Браузере.", "error");
route();
