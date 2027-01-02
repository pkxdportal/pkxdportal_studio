// PORTAL CREATIVE issue editor: page list (left), canvas (centre), settings (right).
import { THEMES, themesFor, FONTS, TOKENS, DECOR_SETS, DEFAULT_RUBRICS, clone, el, rubricOf, creditsText, resolveColor, pageSize, themeData, migrateIssue } from "./model.js";
import { TEMPLATES, templatesFor, buildPage } from "./templates.js";
import { toolOf } from "./tools.js";
import { chromaKey } from "./imagefx.js";
import { PORTAL_COLORS, portalCss, portalCharacter, removePlainBackground, placeCharacter, withPad, withoutPad, trimmedPlace, wholePlace } from "./avatar-style.js";
import { DECOR } from "./decor.js";
import { renderPage, renderElementInto, prepareAssets, prepareAsset, assetSize } from "./render.js";
import { emojiPicker } from "./emoji-pack.js";
import { relayoutSpoilerPage } from "./spoiler-cards.js";
import { store, uid, importImageFile, assetUrl, cachedAssetUrl } from "./store.js";
import { renderPagePng, exportIssueZip, exportPackage, download, pageFileName, issueBaseName } from "./export.js";
import { bridgeMenu } from "../../bridge/ui.js";
import { postTextDialog } from "./spoiler-post.js";
import { signIcon } from "./icons.js";
import { $, $$, h, toast, modal, confirmBox, pickFile, copyText, scaledPage, contextMenu } from "./ui.js";
import { worksPanel, placeWork } from "./works.js";
import { CHART_TYPES, tableFromText, tableToText, chartFromText, chartToText } from "./datavis.js";
import { importVideoFile, posterFrom, recordPageVideo, canRecordVideo, hasVideo } from "./video.js";

const HISTORY_LIMIT = 80;
const SNAP = 8;

export async function openEditor(root, issueId, { onExit }) {
  const loaded = await store.getIssue(issueId);
  if (!loaded) { toast("Работа не найдена", "error"); onExit(); return; }
  const ed = new Editor(root, migrateIssue(loaded), onExit);
  await ed.start();
  return ed;
}

class Editor {
  constructor(root, issue, onExit) {
    this.root = root;
    this.issue = issue;
    this.onExit = onExit;
    this.pageIndex = 0;
    this.selected = [];          // element ids
    this.zoom = 0.5;
    this.fit = true;
    this.showGrid = false;
    this.snap = true;
    this.rightTab = "props";
    this.history = [JSON.stringify(issue)];
    this.future = [];
    this.saveTimer = null;
    this.dirty = false;
    this.clipboard = null;
    this.editingId = null;
  }

  get page() { return this.issue.pages[this.pageIndex]; }
  get W() { return pageSize(this.issue).w; }
  get H() { return pageSize(this.issue).h; }
  get tool() { return toolOf(this.issue); }
  item(id) { return this.page?.elements.find(e => e.id === id); }
  get selectedItems() { return this.selected.map(id => this.item(id)).filter(Boolean); }

  async start() {
    if (!this.issue.pages.length) { this.issue.pages.push(buildPage(this.tool.id === "magazine" ? "cover" : "blank", this.issue)); this.history = [JSON.stringify(this.issue)]; }
    await prepareAssets(this.issue);
    // spoiler cards made before: no "слух / намёк" chips and no «СПОЙЛЕРЫ» chip on the cover any more
    if (this.tool.id === "spoiler") this.issue.pages.forEach(page => page.elements.forEach(e => { if (e.role === "status" || e.role === "label") e.hidden = true; }));
    this.buildLayout();
    this.renderAll();
    this.bindKeys();
    this.fitZoom();
    window.addEventListener("resize", this.onResize = () => { if (this.fit) this.fitZoom(); });
    document.addEventListener("visibilitychange", this.onHide = () => { if (document.hidden) this.saveNow(); });
    window.addEventListener("beforeunload", this.onUnload = event => { if (this.dirty) { this.saveNow(); event.preventDefault(); event.returnValue = ""; } });
  }

  destroy() {
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("visibilitychange", this.onHide);
    window.removeEventListener("beforeunload", this.onUnload);
    document.removeEventListener("keydown", this.onKey);
  }

  /* ------------------------------------------------------------------ layout */
  buildLayout() {
    this.root.innerHTML = "";
    this.root.className = "pc-editor";
    const mag = this.tool.features.credits;
    const exportMenu = h("div", { class: "pc-menu" },
      h("button", { type: "button", onclick: () => this.exportCurrent() }, "🖼️ Эта страница"),
      this.hasTool("video") ? h("button", { type: "button", title: "Страница целиком, а видео играет внутри своей рамки", onclick: () => this.exportPageVideo() }, "🎬 Эта страница — видео") : null,
      h("button", { type: "button", onclick: () => this.exportZip() }, mag ? "📦 Весь выпуск и список авторов" : this.tool.features.postText ? "📦 Все карточки и текст поста" : "📦 Все страницы"),
      mag ? h("button", { type: "button", onclick: () => this.showCredits() }, "👥 Список авторов и ссылок") : null,
      this.tool.id === "rules" ? h("button", { type: "button", onclick: () => this.showRulesText() }, "📋 Текст правил для Telegram") : null,
      this.tool.id === "post" ? h("button", { type: "button", onclick: () => this.showPostCaption() }, "📝 Текст поста") : null,
      this.tool.features.postText ? h("button", { type: "button", onclick: () => { $$(".pc-dropdown.open").forEach(d => d.classList.remove("open")); postTextDialog(this); } }, "📝 Текст поста для Telegram") : null,
      h("hr"),
      h("button", { type: "button", onclick: () => this.exportProjectFile() }, "💾 Файл проекта (чтобы править потом)")
    );
    this.saveState = h("span", { class: "pc-save-state" }, "Сохранено");
    this.zoomLabel = h("button", { class: "pc-btn ghost small", type: "button", title: "Вместить страницу (Ctrl+0)", onclick: () => this.fitZoom() }, "100%");
    const top = h("header", { class: "pc-topbar" },
      h("button", { class: "pc-btn ghost pc-back", type: "button", title: this.tool.back, onclick: () => this.exit() }, h("span", { class: "pc-m-only" }, "←"), h("span", { class: "pc-m-hide" }, this.tool.back)),
      h("div", { class: "pc-top-title" }, h("strong", {}, this.tool.id === "magazine" ? this.issue.magazine : [signIcon(this.tool.icon), " " + this.tool.name]), h("span", { id: "pcTopIssue" })),
      this.saveState,
      h("span", { class: "pc-fill" }),
      h("button", { class: "pc-btn ghost", type: "button", title: "Отменить (Ctrl+Z)", onclick: () => this.undo(), id: "pcUndo" }, "↶"),
      h("button", { class: "pc-btn ghost", type: "button", title: "Повторить (Ctrl+Shift+Z)", onclick: () => this.redo(), id: "pcRedo" }, "↷"),
      h("span", { class: "pc-sep" }),
      h("button", { class: "pc-btn ghost small pc-m-hide", type: "button", title: "Уменьшить (Ctrl+−)", onclick: () => this.setZoom(this.zoom / 1.15) }, "−"),
      this.zoomLabel,
      h("button", { class: "pc-btn ghost small pc-m-hide", type: "button", title: "Увеличить (Ctrl++)", onclick: () => this.setZoom(this.zoom * 1.15) }, "+"),
      h("span", { class: "pc-sep" }),
      this.tool.aiType ? bridgeMenu({ typeId: this.tool.aiType }) : null,
      h("button", { class: "pc-btn", type: "button", title: "Просмотр", onclick: () => this.preview() }, "👁", h("span", { class: "pc-m-hide" }, " Просмотр")),
      h("div", { class: "pc-dropdown" }, h("button", { class: "pc-btn primary", type: "button", onclick: e => e.currentTarget.parentElement.classList.toggle("open") }, "⬇", h("span", { class: "pc-m-hide" }, " Экспорт")), exportMenu)
    );
    document.addEventListener("click", e => { if (!e.target.closest(".pc-dropdown")) $$(".pc-dropdown.open").forEach(d => d.classList.remove("open")); });

    this.pagesList = h("div", { class: "pc-pages-list" });
    const sheetClose = () => h("button", { class: "pc-sheet-close pc-m-only", type: "button", title: "Закрыть", onclick: () => this.openSheet(null) }, "✕");
    const left = h("aside", { class: "pc-left" },
      h("div", { class: "pc-panel-head" }, h("strong", {}, "Страницы"), h("span", { class: "pc-muted", id: "pcPageCount" }), sheetClose()),
      this.pagesList,
      h("button", { class: "pc-btn primary wide", type: "button", onclick: () => this.addPageDialog() }, "＋ Добавить страницу")
    );

    const addBtn = (label, title, fn) => h("button", { class: "pc-tool", type: "button", title, onclick: fn }, label);
    const tools = h("div", { class: "pc-tools" },
      h("div", { class: "pc-panel-head pc-m-only" }, h("strong", {}, "Добавить на страницу"), sheetClose()),
      addBtn("T Текст", "Добавить текст", () => this.addElement("text")),
      addBtn("🖼 Картинка", "Загрузить картинку", () => this.addImage()),
      this.hasTool("video") ? addBtn("🎬 Видео", "Видео прямо на странице (MP4, MOV, WebM)", () => this.addVideo()) : null,
      this.hasTool("shape") ? addBtn("▭ Фигура", "Плашка, круг или полоса", () => this.addElement("shape")) : null,
      this.hasTool("decor") ? addBtn("✦ Украшение", "Звёзды, сердца, снежинки…", () => this.addDecorDialog()) : null,
      this.hasTool("ring") ? addBtn("◯ Рамка", "Круглая рамка с градиентом и свечением", () => this.addElement("ring")) : null,
      addBtn("😀 Эмодзи", "Свои эмодзи", () => this.addEmoji()),
      this.hasTool("table") ? addBtn("▦ Таблица", "Таблица: строки и столбцы", () => this.addElement("table")) : null,
      this.hasTool("chart") ? addBtn("📊 Диаграмма", "Столбики, круг, линия", () => this.addElement("chart")) : null,
      this.tool.id === "spoiler" ? addBtn("🔀 Порядок фото", "Поменять фото местами перетаскиванием", () => this.photoOrderDialog()) : null,
      this.bgTool = addBtn("🌄 Фон", "Своя картинка фоном: на эту страницу или на все", () => this.pickPageBackground()),
      this.tool.id === "magazine" ? addBtn("👤 Автор", "Ник и игровой ID автора", () => this.addElement("credit")) : null,
      this.tool.id === "magazine" ? addBtn("🏷 Рубрика", "Метка рубрики страницы", () => this.addElement("rubric")) : null,
      h("span", { class: "pc-fill" }),
      h("label", { class: "pc-check" }, h("input", { type: "checkbox", onchange: e => { this.showGrid = e.target.checked; this.renderOverlay(); } }), "Сетка"),
      h("label", { class: "pc-check" }, h("input", { type: "checkbox", checked: true, onchange: e => { this.snap = e.target.checked; } }), "Привязка")
    );
    this.pageHost = h("div", { class: "pc-page-host", style: `width:${this.W}px;height:${this.H}px` });
    this.overlay = h("div", { class: "pc-overlay", style: `width:${this.W}px;height:${this.H}px` });
    this.zoomBox = h("div", { class: "pc-zoombox" }, this.pageHost, this.overlay);
    this.stage = h("div", { class: "pc-stage" }, h("div", { class: "pc-stage-inner" }, this.zoomBox));
    tools.addEventListener("click", e => {
      if (!this.isPhone() || !e.target.closest(".pc-tool")) return;
      setTimeout(() => this.openSheet(this.selected.length ? "props" : null), 0);
    });
    const center = h("main", { class: "pc-center" }, tools, this.stage);

    this.tabs = h("div", { class: "pc-tabs" });
    this.panel = h("div", { class: "pc-panel" });
    const right = h("aside", { class: "pc-right" }, h("div", { class: "pc-right-head" }, this.tabs, sheetClose()), this.panel);

    // phone: a bar at the bottom opens the panels as sheets under the page (see creative.css «phone»)
    this.pageLabel = h("span", { class: "pc-nav-page" });
    const navBtn = (sheet, icon, label) => h("button", { type: "button", dataset: { sheet }, onclick: () => this.openSheet(this.sheet === sheet ? null : sheet) }, h("b", {}, signIcon(icon)), h("span", {}, label));
    this.mobNav = h("nav", { class: "pc-mobnav" },
      h("button", { type: "button", class: "pc-nav-arrow", title: "Предыдущая страница", onclick: () => this.pageIndex > 0 && this.goPage(this.pageIndex - 1) }, "‹"),
      navBtn("pages", "📄", "Страницы"),
      navBtn("tools", "＋", "Добавить"),
      navBtn("props", "⚙️", "Свойства"),
      navBtn("layers", "🗂", "Слои"),
      this.newAvatar ? null : navBtn("issue", "🎨", "Стиль"),
      h("button", { type: "button", class: "pc-nav-arrow", title: "Следующая страница", onclick: () => this.pageIndex < this.issue.pages.length - 1 && this.goPage(this.pageIndex + 1) }, "›"));
    this.mobNav.prepend(this.pageLabel);

    this.root.append(top, h("div", { class: "pc-workspace" }, left, center, right), this.mobNav);
    this.bindStage();
  }

  renderAll() {
    this.renderTop();
    this.renderPages();
    this.renderCanvas();
    this.renderTabs();
    this.renderPanel();
  }

  renderTop() {
    $("#pcTopIssue", this.root).textContent = this.tool.id === "magazine" ? ` № ${this.issue.number} · ${this.issue.date}${this.issue.title ? " · " + this.issue.title : ""}` : ` ${this.issue.title || ""}`;
    $("#pcUndo", this.root).disabled = this.history.length < 2;
    if (this.pageLabel) this.pageLabel.textContent = `${this.pageIndex + 1} / ${this.issue.pages.length}`;
    $("#pcRedo", this.root).disabled = !this.future.length;
  }

  /* ------------------------------------------------------------------ pages list */
  renderPages() {
    if (this.bgTool) this.bgTool.style.display = this.hasPageBackground ? "" : "none";
    const max = this.tool.maxPages;
    const counter = $("#pcPageCount", this.root);
    counter.textContent = max ? `${this.issue.pages.length} / ${max}` : this.issue.pages.length;
    counter.classList.toggle("sp-warn", !!max && this.issue.pages.length > max);
    counter.title = max ? `В карусель Telegram влезает ${max} карточек` : "";
    this.pagesList.innerHTML = "";
    this.issue.pages.forEach((page, index) => {
      const rubric = rubricOf(this.issue, page);
      const tpl = templatesFor(this.issue).find(t => t.id === page.template);
      const card = h("div", { class: "pc-page-card" + (index === this.pageIndex ? " active" : ""), draggable: "true", dataset: { index } },
        h("div", { class: "pc-page-thumb" }, scaledPage(renderPage(this.issue, index, "view"), 150)),
        h("div", { class: "pc-page-meta" },
          h("b", {}, String(index + 1).padStart(2, "0")),
          h("span", {}, page.title || (tpl ? tpl.name : "Страница")),
          rubric ? h("i", { style: `background:${rubric.color}` }, rubric.emoji) : null),
        h("div", { class: "pc-page-actions" },
          h("button", { type: "button", title: "Выше", onclick: e => { e.stopPropagation(); this.movePage(index, index - 1); } }, "↑"),
          h("button", { type: "button", title: "Ниже", onclick: e => { e.stopPropagation(); this.movePage(index, index + 1); } }, "↓"),
          h("button", { type: "button", title: "Копия страницы", onclick: e => { e.stopPropagation(); this.duplicatePage(index); } }, "⧉"),
          h("button", { type: "button", title: "Удалить страницу", onclick: e => { e.stopPropagation(); this.deletePage(index); } }, "🗑"))
      );
      card.addEventListener("click", () => this.goPage(index));
      card.addEventListener("contextmenu", e => { e.preventDefault(); this.pageMenu(e, index); });
      card.addEventListener("dragstart", e => { e.dataTransfer.setData("text/pc-page", String(index)); e.dataTransfer.effectAllowed = "move"; card.classList.add("dragging"); });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
      card.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("text/pc-page")) { e.preventDefault(); card.classList.add("drop-target"); } });
      card.addEventListener("dragleave", () => card.classList.remove("drop-target"));
      card.addEventListener("drop", e => {
        card.classList.remove("drop-target");
        const from = Number(e.dataTransfer.getData("text/pc-page"));
        if (Number.isFinite(from) && e.dataTransfer.getData("text/pc-page") !== "") { e.preventDefault(); this.movePage(from, index); }
      });
      this.pagesList.appendChild(card);
    });
    this.pagesList.querySelector(".active")?.scrollIntoView({ block: "nearest" });
  }

  refreshThumb(index = this.pageIndex) {
    const card = this.pagesList.querySelector(`.pc-page-card[data-index="${index}"] .pc-page-thumb`);
    if (card) { card.innerHTML = ""; card.appendChild(scaledPage(renderPage(this.issue, index, "view"), 150)); }
  }

  goPage(index) {
    if (index < 0 || index >= this.issue.pages.length) return;
    this.finishTextEdit();
    this.pageIndex = index;
    this.selected = [];
    this.renderPages();
    this.renderCanvas();
    this.renderPanel();
    this.renderTop();
  }

  movePage(from, to) {
    if (to < 0 || to >= this.issue.pages.length || from === to) return;
    const [page] = this.issue.pages.splice(from, 1);
    this.issue.pages.splice(to, 0, page);
    this.pageIndex = to;
    this.commit({ pages: true });
  }

  // Avatars made before 2027 are drawn with the theme colours, so they keep all the old settings.
  get oldAvatar() { return this.tool.id === "avatar" && this.issue.pages.some(p => /^avatar-(portal|classic|photo|text)$/.test(p.template)); }
  // The new avatar looks cover the whole page: theme and page background would not be seen.
  get newAvatar() { return this.tool.id === "avatar" && !this.oldAvatar; }
  get hasPageBackground() { return !(this.newAvatar && this.page.elements.some(e => !e.hidden && String(e.src || "").startsWith("assets/avatar/"))); }

  // Shapes and decorations are not offered any more; the round frame only for old avatars.
  // Elements already on pages stay and can still be edited.
  hasTool(id) {
    if (id === "shape" || id === "decor") return false;
    if (id === "ring") return this.oldAvatar;
    if (id === "table") return !["avatar", "chests"].includes(this.tool.id);
    if (id === "chart") return !["avatar", "chests", "rules"].includes(this.tool.id);
    if (id === "video") return this.tool.id === "magazine" || this.tool.id === "post";
    return !(this.tool.noTools || []).includes(id);
  }

  // Spoilers: a Telegram carousel holds 10 cards.
  roomForPage() {
    const max = this.tool.maxPages;
    if (!max || this.issue.pages.length < max) return true;
    toast(`Больше ${max} карточек не влезет в карусель Telegram. Удали или объедини карточки.`, "error");
    return false;
  }

  duplicatePage(index) {
    if (!this.roomForPage()) return;
    const copy = clone(this.issue.pages[index]);
    copy.id = uid("page_");
    copy.elements.forEach(e => { e.id = uid("el_"); });
    this.issue.pages.splice(index + 1, 0, copy);
    this.pageIndex = index + 1;
    this.selected = [];
    this.commit({ pages: true });
    toast("Страница скопирована");
  }

  async deletePage(index) {
    if (this.issue.pages.length === 1) { toast("Должна остаться хотя бы одна страница", "error"); return; }
    if (!await confirmBox(`Удалить страницу ${index + 1}? Отменить можно кнопкой ↶.`, "Удалить", true)) return;
    this.issue.pages.splice(index, 1);
    this.pageIndex = Math.min(this.pageIndex, this.issue.pages.length - 1);
    this.selected = [];
    this.commit({ pages: true });
  }

  async addPageDialog() {
    if (!this.roomForPage()) return;
    const userTemplates = await store.getMeta("userTemplates", []);
    const choice = await modal("Новая страница", (body, close) => {
      const grid = h("div", { class: "pc-template-grid" });
      const preview = page => {
        const temp = { ...this.issue, pages: [page] };
        return scaledPage(renderPage(temp, 0, "view"), 150);
      };
      for (const t of templatesFor(this.issue)) {
        grid.append(h("button", { class: "pc-template", type: "button", onclick: () => close({ type: "builtin", id: t.id }) },
          preview(buildPage(t.id, this.issue)), h("b", {}, `${t.icon} ${t.name}`), h("small", {}, t.hint)));
      }
      body.append(grid);
      if (userTemplates.length) {
        const mine = h("div", { class: "pc-template-grid" });
        userTemplates.forEach((t, i) => mine.append(h("div", { class: "pc-template" },
          h("button", { class: "pc-template-pick", type: "button", onclick: () => close({ type: "user", index: i }) }, preview(clone(t.page)), h("b", {}, "⭐ " + t.name)),
          h("button", { class: "pc-btn ghost small", type: "button", onclick: async () => {
            userTemplates.splice(i, 1); await store.setMeta("userTemplates", userTemplates); close(null); toast("Шаблон удалён");
          } }, "Удалить шаблон"))));
        body.append(h("h3", {}, "Мои шаблоны"), mine);
      }
    }, { wide: true });
    if (!choice) return;
    let page;
    if (choice.type === "builtin") page = buildPage(choice.id, this.issue);
    else {
      page = clone(userTemplates[choice.index].page);
      page.id = uid("page_");
      page.elements.forEach(e => { e.id = uid("el_"); });
      await prepareAssets({ pages: [page] });
    }
    // «Этот фон на все страницы» was used: new pages get it too
    if (this.issue.pageBackground && (!page.background || page.background.mode === "theme")) page.background = clone(this.issue.pageBackground);
    const at = this.pageIndex + 1;
    this.issue.pages.splice(at, 0, page);
    this.pageIndex = at;
    this.selected = [];
    this.commit({ pages: true });
  }

  /* ------------------------------------------------------------------ canvas */
  renderCanvas() {
    if (!this.page) return;
    this.pageHost.innerHTML = "";
    this.pageHost.appendChild(renderPage(this.issue, this.pageIndex, "edit"));
    this.renderOverlay();
  }

  setZoom(value, keepFit = false) {
    this.zoom = Math.max(0.15, Math.min(2.5, value));
    this.fit = keepFit;
    this.zoomBox.style.width = this.W * this.zoom + "px";
    this.zoomBox.style.height = this.H * this.zoom + "px";
    this.pageHost.style.transform = this.overlay.style.transform = `scale(${this.zoom})`;
    this.zoomLabel.textContent = Math.round(this.zoom * 100) + "%";
    this.renderOverlay();
  }

  fitZoom() {
    const box = this.stage.getBoundingClientRect();
    const pad = this.isPhone() ? 24 : 48;
    const z = Math.min((box.width - pad) / this.W, (box.height - pad) / this.H);
    this.setZoom(z > 0 ? z : 0.4, true);
  }

  toPage(event) {
    const rect = this.zoomBox.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / this.zoom, y: (event.clientY - rect.top) / this.zoom };
  }

  renderOverlay(guides = []) {
    const z = this.zoom;
    this.overlay.innerHTML = "";
    this.overlay.classList.toggle("grid", this.showGrid);
    for (const g of guides) {
      this.overlay.append(h("div", { class: "pc-guide " + g.axis, style: g.axis === "v" ? `left:${g.pos}px;width:${1 / z}px` : `top:${g.pos}px;height:${1 / z}px` }));
    }
    const items = this.selectedItems;
    for (const item of items) {
      const box = h("div", { class: "pc-selection" + (item.locked ? " locked" : ""), style: `left:${item.x}px;top:${item.y}px;width:${item.w}px;height:${item.h}px;border-width:${2 / z}px;${item.rot ? `transform:rotate(${item.rot}deg);` : ""}` });
      if (items.length === 1 && !item.locked) {
        const size = (this.touchUI ? 22 : 14) / z;
        for (const dir of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
          box.append(h("div", { class: "pc-handle " + dir, dataset: { dir }, style: `width:${size}px;height:${size}px;margin:${-size / 2}px;border-width:${2 / z}px` }));
        }
        box.append(h("div", { class: "pc-handle rot", dataset: { dir: "rot" }, style: `width:${size * 1.3}px;height:${size * 1.3}px;margin-left:${-size * 0.65}px;top:${-40 / z}px;border-width:${2 / z}px`, title: "Повернуть (Shift — шаг 15°)" }));
        box.append(h("div", { class: "pc-size-label", style: `font-size:${12 / z}px;bottom:${-24 / z}px` }, `${Math.round(item.w)} × ${Math.round(item.h)}`));
      }
      this.overlay.append(box);
    }
  }

  // Fast update while dragging: move the element's DOM node without re-rendering the page.
  paintGeometry(item) {
    const node = this.pageHost.querySelector(`.pc-el[data-id="${item.id}"]`);
    if (!node) return;
    node.style.left = item.x + "px"; node.style.top = item.y + "px";
    node.style.width = item.w + "px"; node.style.height = item.h + "px";
    node.style.transform = item.rot ? `rotate(${item.rot}deg)` : "";
  }
  repaintItem(item) {
    renderElementInto(this.pageHost.firstElementChild, item, this.issue, this.pageIndex);
  }

  bindStage() {
    this.bindTouch();
    this.stage.addEventListener("pointerdown", e => { if (!this.pinch) this.onPointerDown(e); });
    this.stage.addEventListener("contextmenu", e => {
      // phones: our own long press opens the menu, the browser's one would open it twice
      if (performance.now() - (this.lastTouch || 0) < 1500) { e.preventDefault(); return; }
      this.onContextMenu(e);
    });
    this.stage.addEventListener("wheel", e => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      this.setZoom(this.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { passive: false });
    this.stage.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); this.stage.classList.add("drop"); } });
    this.stage.addEventListener("dragleave", () => this.stage.classList.remove("drop"));
    this.stage.addEventListener("drop", e => this.onDropFiles(e));
  }

  // Text under the pictures in Telegram: written by the AI or by hand, kept with the post.
  showPostCaption() {
    $$(".pc-dropdown.open").forEach(d => d.classList.remove("open"));
    return modal("Текст поста", body => {
      const area = h("textarea", { class: "pc-credits", rows: 14, placeholder: "Текст, который пойдёт под картинками в Telegram" });
      area.value = this.issue.postCaption || "";
      area.addEventListener("input", () => { this.issue.postCaption = area.value; clearTimeout(this.fieldTimer); this.fieldTimer = setTimeout(() => this.commit({ canvas: false }), 500); });
      body.append(h("p", { class: "pc-muted" }, "Под картинками в Telegram помещается до 1024 символов."), area,
        this.issue.notes ? h("p", { class: "pc-muted" }, "Заметки ИИ: " + this.issue.notes) : "",
        h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: async () => toast(await copyText(area.value) ? "Скопировано" : "Не получилось скопировать") }, "📋 Копировать")));
    }, { wide: true });
  }

  /* ------------------------------------------------------------------ phone */
  isPhone() { return matchMedia("(max-width: 820px)").matches; }

  // Phone: one panel at a time opens as a sheet under the page («Страницы», «Добавить», «Свойства»…).
  openSheet(name) {
    this.sheet = name;
    if (name) this.root.dataset.sheet = name; else delete this.root.dataset.sheet;
    if (name && name !== "pages" && name !== "tools" && this.rightTab !== name) { this.rightTab = name; this.renderTabs(); this.renderPanel(); }
    this.syncNav();
    requestAnimationFrame(() => { if (this.fit) this.fitZoom(); });
  }
  syncNav() {
    if (!this.mobNav) return;
    for (const b of this.mobNav.querySelectorAll("[data-sheet]")) {
      const id = b.dataset.sheet;
      b.classList.toggle("active", this.sheet === id || (id === "issue" && this.sheet === "works"));
    }
    if (this.sheet && this.root.dataset.sheet !== this.sheet) this.root.dataset.sheet = this.sheet;
  }

  // Fingers: two fingers zoom and move the page, one finger on an empty place moves the page,
  // a long press opens the same menu as the right mouse button.
  bindTouch() {
    this.touchUI = matchMedia("(pointer: coarse)").matches;
    const stage = this.stage, pts = new Map();
    let longTimer = null, pan = null;
    const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    stage.addEventListener("pointerdown", e => {
      if (e.pointerType !== "touch") return;
      this.touchUI = true;
      this.lastTouch = performance.now();
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      clearTimeout(longTimer);
      if (pts.size === 2) {
        const m = mid(), rect = this.zoomBox.getBoundingClientRect();
        this.pinch = { d0: m.d, z0: this.zoom, px: (m.x - rect.left) / this.zoom, py: (m.y - rect.top) / this.zoom };
        pan = null;
        return;
      }
      if (pts.size !== 1) return;
      if (!e.target.closest(".pc-el, .pc-selection, .pc-handle, [contenteditable]")) pan = { x: e.clientX, y: e.clientY, sl: stage.scrollLeft, st: stage.scrollTop };
      const x = e.clientX, y = e.clientY, target = e.target, id = e.pointerId;
      longTimer = setTimeout(() => {
        const p = pts.get(id);
        if (!p || this.pinch || Math.hypot(p.x - x, p.y - y) > 10 || this.editingId) return;
        pan = null;
        // the finger lifts over the menu: that click must not press a menu item
        const swallow = ev => { ev.preventDefault(); ev.stopPropagation(); };
        window.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", swallow, true), 1200);
        this.onContextMenu({ clientX: x, clientY: y + 8, target, preventDefault() {} });
      }, 550);
    }, true);
    window.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && pts.size >= 2) {
        const m = mid();
        this.setZoom(this.pinch.z0 * m.d / this.pinch.d0);
        const rect = this.zoomBox.getBoundingClientRect();
        stage.scrollLeft += rect.left + this.pinch.px * this.zoom - m.x;
        stage.scrollTop += rect.top + this.pinch.py * this.zoom - m.y;
      } else if (pan && !this.pinch) {
        stage.scrollLeft = pan.sl - (e.clientX - pan.x);
        stage.scrollTop = pan.st - (e.clientY - pan.y);
      }
    });
    const end = e => {
      if (!pts.delete(e.pointerId)) return;
      clearTimeout(longTimer);
      if (!pts.size) { this.pinch = null; pan = null; }
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  hitTest(event) {
    const node = event.target.closest(".pc-el");
    if (!node || !this.pageHost.contains(node)) return null;
    return this.item(node.dataset.id);
  }

  onPointerDown(e) {
    if (e.button !== 0) return;
    if (this.editingId && e.target.closest(".pc-text-inner[contenteditable]")) return;
    this.finishTextEdit();
    const handle = e.target.closest(".pc-handle");
    const start = this.toPage(e);
    if (handle) { this.startResize(e, handle.dataset.dir, start); return; }
    let item = null;
    if (e.target.closest(".pc-selection")) {
      // clicking inside the current selection box: keep the selection and drag it
      const pageNode = this.pageHost.firstElementChild;
      const stack = document.elementsFromPoint(e.clientX, e.clientY).filter(n => n.classList?.contains("pc-el") && pageNode.contains(n));
      item = stack.map(n => this.item(n.dataset.id)).find(i => i && !i.locked) || this.selectedItems[0];
    } else item = this.hitTest(e);
    if (!item || item.locked) {
      if (e.target.closest(".pc-zoombox")) { this.selected = []; this.renderOverlay(); this.renderPanel(); }
      return;
    }
    // Our own double-click detection: the selection frame is redrawn on every press,
    // so the browser's dblclick event does not fire reliably.
    const now = performance.now();
    if (!e.shiftKey && this.lastDown && this.lastDown.id === item.id && now - this.lastDown.t < 450 && Math.hypot(e.clientX - this.lastDown.x, e.clientY - this.lastDown.y) < (e.pointerType === "touch" ? 24 : 6)) {
      this.lastDown = null;
      e.preventDefault();
      this.onDoubleClick(e);
      return;
    }
    this.lastDown = { id: item.id, t: now, x: e.clientX, y: e.clientY };
    if (e.shiftKey) {
      this.selected = this.selected.includes(item.id) ? this.selected.filter(id => id !== item.id) : [...this.selected, item.id];
    } else if (!this.selected.includes(item.id)) this.selected = [item.id];
    this.renderOverlay();
    this.renderPanel();
    if (!this.selected.includes(item.id)) return;
    this.startMove(e, start);
  }

  startMove(e, start) {
    const items = this.selectedItems.filter(i => !i.locked);
    if (!items.length) return;
    const origin = items.map(i => ({ i, x: i.x, y: i.y }));
    let moved = false;
    const bounds = () => {
      const minX = Math.min(...items.map(i => i.x)), minY = Math.min(...items.map(i => i.y));
      const maxX = Math.max(...items.map(i => i.x + i.w)), maxY = Math.max(...items.map(i => i.y + i.h));
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    };
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      if (this.pinch) { origin.forEach(o => { o.i.x = o.x; o.i.y = o.y; this.paintGeometry(o.i); }); moved = false; return; }
      const p = this.toPage(ev);
      let dx = p.x - start.x, dy = p.y - start.y;
      if (!moved && Math.hypot(dx, dy) * this.zoom < (e.pointerType === "touch" ? 8 : 3)) return;
      moved = true;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      origin.forEach(o => { o.i.x = o.x + dx; o.i.y = o.y + dy; });
      let guides = [];
      if (this.snap && !ev.altKey) {
        const b = bounds();
        const snapped = this.snapBox(b, items.map(i => i.id));
        origin.forEach(o => { o.i.x += snapped.dx; o.i.y += snapped.dy; });
        guides = snapped.guides;
      }
      origin.forEach(o => { o.i.x = Math.round(o.i.x); o.i.y = Math.round(o.i.y); this.paintGeometry(o.i); });
      this.renderOverlay(guides);
    };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      this.renderOverlay();
      if (moved) { this.commit({ canvas: false }); this.renderPanel(); }
    };
    window.addEventListener("pointercancel", up);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  // Smart guides: snap edges and centres to the page and to other elements.
  snapBox(b, ignoreIds) {
    const PAGE_W = this.W, PAGE_H = this.H;
    const xs = [0, PAGE_W / 2, PAGE_W, 60, PAGE_W - 60];
    const ys = [0, PAGE_H / 2, PAGE_H, 140, PAGE_H - 90];
    for (const other of this.page.elements) {
      if (ignoreIds.includes(other.id) || other.hidden) continue;
      xs.push(other.x, other.x + other.w / 2, other.x + other.w);
      ys.push(other.y, other.y + other.h / 2, other.y + other.h);
    }
    const tol = SNAP / this.zoom;
    const best = (values, points) => {
      let result = null;
      for (const v of values) for (const p of points) {
        const d = v - p.value;
        if (Math.abs(d) <= tol && (!result || Math.abs(d) < Math.abs(result.d))) result = { d, pos: v };
      }
      return result;
    };
    const bx = best(xs, [{ value: b.x }, { value: b.x + b.w / 2 }, { value: b.x + b.w }]);
    const by = best(ys, [{ value: b.y }, { value: b.y + b.h / 2 }, { value: b.y + b.h }]);
    const guides = [];
    if (bx) guides.push({ axis: "v", pos: bx.pos });
    if (by) guides.push({ axis: "h", pos: by.pos });
    return { dx: bx ? bx.d : 0, dy: by ? by.d : 0, guides };
  }

  startResize(e, dir, start) {
    const item = this.selectedItems[0];
    if (!item) return;
    const o = { x: item.x, y: item.y, w: item.w, h: item.h, rot: item.rot || 0 };
    const ratio = o.w / o.h;
    const move = ev => {
      if (ev.pointerId !== e.pointerId || this.pinch) return;
      const p = this.toPage(ev);
      if (dir === "rot") {
        const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
        let angle = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90;
        angle = ev.shiftKey ? Math.round(angle / 15) * 15 : Math.round(angle);
        if (Math.abs(angle % 90) < 3 || Math.abs(angle % 90) > 87) angle = Math.round(angle / 90) * 90;
        item.rot = ((angle % 360) + 360) % 360;
        if (item.rot > 180) item.rot -= 360;
        this.paintGeometry(item); this.renderOverlay();
        return;
      }
      let dx = p.x - start.x, dy = p.y - start.y;
      let x = o.x, y = o.y, w = o.w, hgt = o.h;
      if (dir.includes("e")) w = o.w + dx;
      if (dir.includes("s")) hgt = o.h + dy;
      if (dir.includes("w")) { w = o.w - dx; x = o.x + dx; }
      if (dir.includes("n")) { hgt = o.h - dy; y = o.y + dy; }
      const keepRatio = ev.shiftKey || (item.type === "decor" && dir.length === 2);
      if (keepRatio && dir.length === 2) {
        if (w / hgt > ratio) hgt = w / ratio; else w = hgt * ratio;
        if (dir.includes("w")) x = o.x + o.w - w;
        if (dir.includes("n")) y = o.y + o.h - hgt;
      }
      w = Math.max(20, w); hgt = Math.max(20, hgt);
      let guides = [];
      if (this.snap && !ev.altKey && !keepRatio) {
        const tol = SNAP / this.zoom;
        const snapTo = (value, list) => list.find(v => Math.abs(v - value) <= tol);
        const PAGE_W = this.W, PAGE_H = this.H;
        const xs = [0, PAGE_W / 2, PAGE_W, 60, PAGE_W - 60], ys = [0, PAGE_H / 2, PAGE_H, 140, PAGE_H - 90];
        for (const other of this.page.elements) if (other.id !== item.id && !other.hidden) { xs.push(other.x, other.x + other.w); ys.push(other.y, other.y + other.h); }
        if (dir.includes("e")) { const s = snapTo(x + w, xs); if (s !== undefined) { w = s - x; guides.push({ axis: "v", pos: s }); } }
        if (dir.includes("w")) { const s = snapTo(x, xs); if (s !== undefined) { w += x - s; x = s; guides.push({ axis: "v", pos: s }); } }
        if (dir.includes("s")) { const s = snapTo(y + hgt, ys); if (s !== undefined) { hgt = s - y; guides.push({ axis: "h", pos: s }); } }
        if (dir.includes("n")) { const s = snapTo(y, ys); if (s !== undefined) { hgt += y - s; y = s; guides.push({ axis: "h", pos: s }); } }
      }
      Object.assign(item, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hgt) });
      if (["image", "video", "credit", "link", "rubric", "toc", "chart"].includes(item.type)) this.repaintItem(item);
      else this.paintGeometry(item);
      this.renderOverlay(guides);
    };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      this.commit();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  /* ------------------------------------------------------------------ right-click menus */
  onContextMenu(e) {
    // inside a text being edited keep the browser menu (spellcheck, paste)
    if (this.editingId && e.target.closest(".pc-text-inner[contenteditable]")) return;
    e.preventDefault();
    this.finishTextEdit();
    const item = this.itemAt(e.clientX, e.clientY);
    if (item && !this.selected.includes(item.id)) { this.selected = [item.id]; this.renderOverlay(); this.renderPanel(); }
    if (!item) {
      if (this.selected.length) { this.selected = []; this.renderOverlay(); this.renderPanel(); }
      const at = this.toPage(e);
      const lockedCount = this.page.elements.filter(i => i.locked).length;
      const hiddenCount = this.page.elements.filter(i => i.hidden).length;
      contextMenu(e.clientX, e.clientY, [
        { icon: "📋", label: "Вставить", hint: "Ctrl+V", disabled: !this.clipboard?.length, action: () => this.paste() },
        "-",
        { icon: "T", label: "Добавить текст", action: () => this.addElement("text", { x: Math.round(at.x), y: Math.round(at.y) }) },
        { icon: "🖼", label: "Добавить картинку", action: () => this.addImage() },
        this.hasTool("video") ? { icon: "🎬", label: "Добавить видео", action: () => this.addVideo() } : null,
        this.hasTool("decor") ? { icon: "✦", label: "Добавить украшение", action: () => this.addDecorDialog() } : null,
        { icon: "😀", label: "Вставить эмодзи", action: () => this.addEmoji({ x: Math.round(at.x), y: Math.round(at.y) }) },
        { icon: "▦", label: "Добавить таблицу", action: () => this.addElement("table") },
        { icon: "📊", label: "Добавить диаграмму", action: () => this.addElement("chart") },
        !this.hasPageBackground ? null : { icon: "🌄", label: this.page.background?.mode === "image" ? "Заменить фон" : "Свой фон", action: () => this.pickPageBackground() },
        this.issue.pages.length > 1 && this.page.background?.mode !== "theme" ? { icon: "🔁", label: "Этот фон на все страницы", action: () => this.backgroundToAllPages() } : null,
        this.page.background?.mode === "image" ? { icon: "⌫", label: "Убрать фон", action: () => { this.page.background = { mode: "theme" }; this.commit(); this.renderPanel(); } } : null,
        this.tool.id === "spoiler" ? { icon: "🔀", label: "Порядок фото", action: () => this.photoOrderDialog() } : null,
        this.tool.id === "magazine" ? { icon: "👤", label: "Добавить автора", action: () => this.addElement("credit", { x: Math.round(at.x), y: Math.round(at.y) }) } : null,
        "-",
        lockedCount ? { icon: "🔓", label: `Открепить всё (${lockedCount})`, action: () => { this.page.elements.forEach(i => { i.locked = false; }); this.commit(); } } : null,
        hiddenCount ? { icon: "👁", label: `Показать скрытое (${hiddenCount})`, action: () => { this.page.elements.forEach(i => { i.hidden = false; }); this.commit(); } } : null,
        { icon: "⧉", label: "Копия страницы", action: () => this.duplicatePage(this.pageIndex) },
        { icon: "🗑", label: "Удалить страницу", danger: true, action: () => this.deletePage(this.pageIndex) }
      ]);
      return;
    }
    const many = this.selected.length > 1;
    const single = many ? null : item;
    contextMenu(e.clientX, e.clientY, [
      single?.type === "text" ? { icon: "✎", label: "Изменить текст", hint: "2× клик", action: () => this.startTextEdit(single) } : null,
      single?.type === "image" ? { icon: "🖼", label: single.assetId ? "Заменить картинку" : "Загрузить картинку", hint: "2× клик", action: () => this.replaceImage(single) } : null,
      single?.type === "video" ? { icon: "🎬", label: single.videoId ? "Заменить видео" : "Загрузить видео", hint: "2× клик", action: () => this.replaceVideo(single) } : null,
      single?.type === "image" && single.assetId ? { icon: "⌫", label: "Убрать картинку из рамки", action: () => { this.dropPortalStyle(single); if (single.slotBox) { Object.assign(single, single.slotBox); delete single.originalAssetId; } single.assetId = null; this.commit(); } } : null,
      single?.type === "image" && single.assetId ? { icon: "🌄", label: "Сделать фоном страницы", action: () => { this.page.background = { ...this.page.background, mode: "image", assetId: single.assetId, opacity: 1, dim: 0 }; this.commit(); this.renderPanel(); toast("Картинка стала фоном страницы. Саму картинку можно удалить."); } } : null,
      this.tool.id === "spoiler" && single?.type === "image" && single.role === "photo" ? { icon: "🔀", label: "Порядок фото", action: () => this.photoOrderDialog() } : null,
      { icon: "😀", label: "Вставить эмодзи", action: () => { const at = this.toPage(e); this.addEmoji({ x: Math.round(at.x), y: Math.round(at.y) }); } },
      "-",
      { icon: "⧉", label: many ? `Копия (${this.selected.length})` : "Копия", hint: "Ctrl+D", action: () => this.duplicateSelected() },
      { icon: "📄", label: "Копировать", hint: "Ctrl+C", action: () => this.copySelected() },
      { icon: "📋", label: "Вставить", hint: "Ctrl+V", disabled: !this.clipboard?.length, action: () => this.paste() },
      "-",
      { icon: "⤒", label: "На самый верх", hint: "Shift+]", action: () => this.arrange("front") },
      { icon: "▲", label: "Выше", hint: "]", action: () => this.arrange("up") },
      { icon: "▼", label: "Ниже", hint: "[", action: () => this.arrange("down") },
      { icon: "⤓", label: "В самый низ", hint: "Shift+[", action: () => this.arrange("back") },
      "-",
      { icon: "🔒", label: "Закрепить (не двигать)", action: () => { this.selectedItems.forEach(i => { i.locked = true; }); this.selected = []; this.commit(); toast("Закреплено. Открепить: ПКМ по пустому месту или «Слои»"); } },
      { icon: "🙈", label: "Скрыть", action: () => { this.selectedItems.forEach(i => { i.hidden = true; }); this.selected = []; this.commit(); } },
      "-",
      { icon: "🗑", label: many ? `Удалить (${this.selected.length})` : "Удалить", hint: "Del", danger: true, action: () => this.deleteSelected() }
    ]);
  }

  pageMenu(e, index) {
    const last = this.issue.pages.length - 1;
    contextMenu(e.clientX, e.clientY, [
      { icon: "↑", label: "Переместить выше", disabled: index === 0, action: () => this.movePage(index, index - 1) },
      { icon: "↓", label: "Переместить ниже", disabled: index === last, action: () => this.movePage(index, index + 1) },
      { icon: "⧉", label: "Копия страницы", action: () => this.duplicatePage(index) },
      "-",
      { icon: "🗑", label: "Удалить страницу", danger: true, action: () => this.deletePage(index) }
    ]);
  }

  // The element under the pointer, looking through the selection overlay.
  itemAt(clientX, clientY) {
    const pageNode = this.pageHost.firstElementChild;
    const node = document.elementsFromPoint(clientX, clientY).find(n => n.classList?.contains("pc-el") && pageNode?.contains(n));
    return node ? this.item(node.dataset.id) : null;
  }

  onDoubleClick(e) {
    const item = this.itemAt(e.clientX, e.clientY);
    if (!item || item.locked) return;
    if (item.type === "text") this.startTextEdit(item, true);
    if (item.type === "image") this.replaceImage(item);
    if (item.type === "video") this.replaceVideo(item);
  }

  startTextEdit(item, fromPointer = false) {
    this.selected = [item.id];
    this.editingId = item.id;
    item._editing = true;
    const node = this.repaintItem(item) || this.pageHost.querySelector(`.pc-el[data-id="${item.id}"]`);
    delete item._editing;
    this.overlay.innerHTML = "";
    const inner = node.querySelector(".pc-text-inner");
    node.classList.add("editing");
    try { inner.contentEditable = "plaintext-only"; } catch { inner.contentEditable = "true"; }
    if (inner.contentEditable !== "plaintext-only") inner.contentEditable = "true";
    inner.focus();
    const selectAll = () => {
      if (this.editingId !== item.id) return;
      const range = document.createRange(); range.selectNodeContents(inner);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
    };
    selectAll();
    // the browser may select a single word after a double click; select the whole text again
    setTimeout(selectAll, 0);
    if (fromPointer) window.addEventListener("pointerup", () => setTimeout(selectAll, 0), { once: true });
    inner.addEventListener("input", () => { item.text = inner.innerText.replace(/\n$/, ""); const field = $("#pcFieldText", this.panel); if (field) field.value = item.text; });
    inner.addEventListener("keydown", ev => { if (ev.key === "Escape") { ev.preventDefault(); this.finishTextEdit(); } ev.stopPropagation(); });
    inner.addEventListener("blur", () => this.finishTextEdit());
    this.renderPanel();
  }

  finishTextEdit() {
    if (!this.editingId) return;
    const item = this.item(this.editingId);
    this.editingId = null;
    if (item) { this.repaintItem(item); this.commit({ canvas: false }); }
    this.renderOverlay();
  }

  async onDropFiles(e) {
    e.preventDefault();
    this.stage.classList.remove("drop");
    const all = [...e.dataTransfer.files];
    const videos = this.hasTool("video") ? all.filter(f => f.type.startsWith("video/")) : [];
    const files = all.filter(f => f.type.startsWith("image/"));
    if (!files.length && !videos.length) return;
    const target = this.hitTest(e);
    const point = this.toPage(e);
    if (videos.length) {
      if (target?.type === "video" && videos.length === 1 && !files.length) { await this.setVideo(target, videos[0]); return; }
      for (const file of videos) await this.addVideo(file, point);
      if (!files.length) return;
    }
    try {
      if (target && target.type === "image" && files.length === 1) {
        await this.setImage(target, files[0]);
      } else {
        let offset = 0;
        for (const file of files) {
          const asset = await importImageFile(file);
          await prepareAsset(asset.id);
          const w = 480, hgt = Math.round(480 * asset.height / asset.width);
          const item = el("image", { assetId: asset.id, x: Math.round(point.x - w / 2 + offset), y: Math.round(point.y - hgt / 2 + offset), w, h: hgt, name: file.name.slice(0, 30) });
          this.page.elements.push(item);
          this.selected = [item.id];
          offset += 30;
        }
        this.commit();
      }
    } catch (err) { toast(err.message, "error"); }
  }

  /* ------------------------------------------------------------------ elements */
  addElement(type, props = {}) {
    const defaults = {
      text: { text: "Новый текст", x: 140, y: 560, w: 800, h: 120, size: 56, font: "heading", uppercase: true },
      shape: { x: 240, y: 475, w: 600, h: 400 },
      credit: { x: 60, y: 1180 },
      link: { label: "▶ Смотреть", url: "https://t.me/", x: 60, y: 1100 },
      rubric: { x: 60, y: 140, w: 380, h: 60 },
      decor: { x: 440, y: 575, w: 200, h: 200 },
      ring: { x: 40, y: 40, w: Math.min(this.W, this.H) - 80, h: Math.min(this.W, this.H) - 80 },
      table: { x: 60, y: Math.round(this.H * 0.3), w: this.W - 120, h: 260 },
      chart: { x: 90, y: Math.round(this.H * 0.3), w: this.W - 180, h: Math.round(Math.min(this.H * 0.45, 620)) }
    }[type] || {};
    const item = el(type, { ...defaults, ...props });
    if (type === "credit") Object.assign(item, { w: 520, h: 64 });
    if (type === "link") Object.assign(item, { w: 460, h: 76 });
    this.page.elements.push(item);
    this.selected = [item.id];
    this.rightTab = "props";
    this.commit();
    return item;
  }

  async addImage() {
    const files = await pickFile("image/*", true);
    if (!files?.length) return;
    try {
      let offset = 0;
      for (const file of files) {
        const asset = await importImageFile(file);
        await prepareAsset(asset.id);
        const W = this.W, H = this.H;
        let w = Math.min(Math.round(W * 0.7), asset.width), hgt = Math.round(w * asset.height / asset.width);
        if (hgt > H * 0.8) { hgt = Math.round(H * 0.8); w = Math.round(hgt * asset.width / asset.height); }
        // stickers and cut-out pictures stay without a frame; photos and screenshots get rounded corners
        const transparent = asset.alpha ?? (asset.type === "image/png" || asset.type === "image/webp");
        const item = el("image", { assetId: asset.id, x: Math.round((W - w) / 2) + offset, y: Math.round((H - hgt) / 2) + offset, w, h: hgt, name: file.name.slice(0, 30), ...(transparent ? { fit: "contain", shadow: false, radius: 0 } : {}) });
        this.page.elements.push(item);
        this.selected = [item.id];
        offset += 30;
      }
      this.commit();
    } catch (err) { toast(err.message, "error"); }
  }

  async setImage(item, file) {
    const asset = await importImageFile(file);
    await prepareAsset(asset.id);
    if (this.tool.id === "avatar" && (item.role === "character" || item.portalStyle)) { await this.setCharacter(item, asset); return; }
    item.assetId = asset.id;
    item.posX = 50; item.posY = 50; item.zoom = 1;
    this.fitPhotos(this.page);
    this.commit();
    toast("Картинка загружена");
  }

  async replaceImage(item) {
    const file = await pickFile("image/*");
    if (file) try { await this.setImage(item, file); } catch (err) { toast(err.message, "error"); }
  }

  /* video: the frame shows a still picture (poster); «Экспорт → 🎬» records the page with the video playing */
  async addVideo(file = null, at = null) {
    file = file || await pickFile("video/*");
    if (!file) return;
    await this.busy("Загружаю видео…", async () => {
      const { video, poster } = await importVideoFile(file);
      await prepareAsset(poster.id);
      const W = this.W, H = this.H;
      const ratio = video.width && video.height ? video.width / video.height : 16 / 9;
      let w = Math.round(W * 0.84), hgt = Math.round(w / ratio);
      if (hgt > H * 0.7) { hgt = Math.round(H * 0.7); w = Math.round(hgt * ratio); }
      const x = at ? Math.round(Math.min(W - w, Math.max(0, at.x - w / 2))) : Math.round((W - w) / 2);
      const y = at ? Math.round(Math.min(H - hgt, Math.max(0, at.y - hgt / 2))) : Math.round((H - hgt) / 2);
      const item = el("video", { videoId: video.id, assetId: poster.id, x, y, w, h: hgt, name: (file.name || "Видео").slice(0, 30) });
      // an empty picture frame of the template takes the video instead
      const frameIndex = at ? -1 : this.page.elements.findIndex(e => e.type === "image" && !e.assetId && !e.src && !e.hidden && !e.locked);
      if (frameIndex >= 0) {
        const frame = this.page.elements[frameIndex];
        Object.assign(item, { x: frame.x, y: frame.y, w: frame.w, h: frame.h, rot: frame.rot || 0, radius: frame.radius ?? item.radius, shadow: frame.shadow ?? item.shadow, role: frame.role });
        this.page.elements.splice(frameIndex, 1, item);
      } else this.page.elements.push(item);
      this.selected = [item.id];
      this.rightTab = "props";
      this.commit();
      toast("Видео добавлено. Скачать страницу с видео: Экспорт → 🎬");
    });
  }

  async setVideo(item, file) {
    await this.busy("Загружаю видео…", async () => {
      const { video, poster } = await importVideoFile(file);
      await prepareAsset(poster.id);
      Object.assign(item, { videoId: video.id, assetId: poster.id, posterTime: null, posX: 50, posY: 50, zoom: 1 });
      this.commit();
      this.renderPanel();
      toast("Видео загружено");
    });
  }

  async replaceVideo(item) {
    const file = await pickFile("video/*");
    if (file) await this.setVideo(item, file);
  }

  async setPosterTime(item, time) {
    const url = await assetUrl(item.videoId);
    if (!url) return;
    try {
      const poster = await posterFrom(url, time, item.name || "video");
      await prepareAsset(poster.id);
      item.assetId = poster.id;
      item.posterTime = time;
      this.commit();
    } catch (err) { toast(err.message, "error"); }
  }

  async exportPageVideo() {
    $$(".pc-dropdown.open").forEach(d => d.classList.remove("open"));
    this.finishTextEdit();
    if (!hasVideo(this.page)) { toast("На этой странице нет видео. Добавь его кнопкой «🎬 Видео».", "error"); return; }
    if (!canRecordVideo()) { toast("Этот браузер не умеет записывать видео. Открой сайт в Chrome, Edge или Яндекс Браузере на компьютере.", "error"); return; }
    const stop = new AbortController();
    const { label, bar, close } = this.recordBox(stop);
    try {
      const { blob, ext, note } = await recordPageVideo(this.issue, this.pageIndex, {
        signal: stop.signal,
        onProgress: (t, total, note) => { label.textContent = note || `Записываю видео: ${Math.floor(t)} из ${Math.ceil(total)} сек…`; bar.value = Math.round(100 * t / total); }
      });
      download(blob, pageFileName(this.issue, this.pageIndex).replace(/\.png$/i, "") + "." + ext);
      toast((ext === "mp4" ? "Страница сохранена видео (MP4)" : "Страница сохранена видео (WebM)") + (note ? " — " + note : ""));
    } catch (err) {
      if (!stop.signal.aborted) { console.error(err); toast(err.message || String(err), "error"); }
    } finally { close(); }
  }

  /* ---- avatars in the team's own look: outline, glow, portal colour ---- */
  get portalHue() { return this.page.elements.find(e => e.role === "portal")?.hue || 0; }

  // New character picture: a plain background is removed, then the look is applied.
  async setCharacter(item, asset) {
    let source = asset, original = null;
    if (!asset.alpha) {
      const clean = await removePlainBackground(asset.blob);
      if (clean) { source = await importImageFile(new File([clean], "no-bg.png", { type: "image/png" })); original = asset.id; }
    }
    if (!source.alpha) {
      this.dropPortalStyle(item);
      if (item.slotBox) Object.assign(item, item.slotBox);
      delete item.originalAssetId;
      Object.assign(item, { assetId: asset.id, posX: 50, posY: 50, zoom: 1, fit: "contain" });
      this.commit();
      toast("Фон не убрался. Выбери персонажа без фона или на одноцветном фоне", "error");
      return;
    }
    await this.applyPortalStyle(item, source.id, true);
    if (original) item.originalAssetId = original; else delete item.originalAssetId;
    this.commit();
    toast("Персонаж готов");
  }

  // Draws the look on the picture. fill: put the character into its place on the template.
  async applyPortalStyle(item, sourceId, fill = false) {
    const asset = await store.getAsset(sourceId);
    if (!asset) throw new Error("Картинка не найдена");
    const hue = this.portalHue;
    const made = await portalCharacter(asset.blob, { hue });
    const styled = await importImageFile(new File([made.blob], "portal-style.png", { type: "image/png" }));
    await prepareAsset(styled.id);
    let place;
    if (fill && item.slotBox) place = placeCharacter(item.slotBox, made.ratio);
    else place = item.portalStyle ? withoutPad(item, item.portalStyle.pad) : trimmedPlace(item, made.size, made.trim);
    Object.assign(item, withPad(place, made.pad), { assetId: styled.id, fit: "contain", posX: 50, posY: 50, zoom: 1, radius: 0, shadow: false, portalStyle: { hue, pad: made.pad, trim: made.trim, source: { assetId: sourceId } } });
  }

  // Back to the picture as it was before the look; the character stays where it stands.
  dropPortalStyle(item) {
    if (!item.portalStyle) return;
    const { source, pad, trim } = item.portalStyle, box = wholePlace(withoutPad(item, pad), trim);
    for (const key of ["x", "y", "w", "h"]) item[key] = Math.round(box[key]);
    item.assetId = source.assetId;
    delete item.portalStyle;
  }

  async togglePortalStyle(item) {
    try {
      if (item.portalStyle) {
        this.dropPortalStyle(item);
        await prepareAsset(item.assetId);
      } else {
        const asset = item.assetId ? await store.getAsset(item.assetId) : null;
        if (!asset) { toast("Сначала загрузи картинку", "error"); return; }
        if (!asset.alpha) { await this.setCharacter(item, asset); return; }
        await this.applyPortalStyle(item, item.assetId);
      }
      this.commit();
    } catch (err) { toast(err.message, "error"); }
  }

  async setPortalHue(hue) {
    try {
      const page = this.page;
      for (const item of page.elements) if (item.role === "portal") item.hue = hue;
      for (const item of page.elements) if (item.portalStyle) await this.applyPortalStyle(item, item.portalStyle.source.assetId);
      this.commit();
    } catch (err) { toast(err.message, "error"); }
  }

  portalColorSection() {
    if (this.tool.id !== "avatar" || !this.page.elements.some(e => e.role === "portal")) return null;
    return this.section("Цвет портала", h("div", { class: "pc-color-row" }, ...PORTAL_COLORS.map(c =>
      h("button", { type: "button", class: "pc-swatch" + (this.portalHue === c.hue ? " on" : ""), title: c.name, "aria-label": c.name, style: `background:${portalCss(c.hue)}`, onclick: () => this.setPortalHue(c.hue) }))));
  }

  // Spoiler cards: photo frames take the proportions of their pictures, text moves under them.
  fitPhotos(page) {
    if (this.tool.id === "spoiler" && page.spoiler?.kind) relayoutSpoilerPage(page, this.issue.size, assetSize);
  }

  async addEmoji(at = null) {
    const pick = await emojiPicker();
    if (!pick) return;
    await prepareAsset(pick.assetId);
    const meta = assetSize(pick.assetId);
    const side = 180, ratio = meta?.width && meta?.height ? meta.width / meta.height : 1;
    const w = Math.round(ratio >= 1 ? side : side * ratio), hgt = Math.round(ratio >= 1 ? side / ratio : side);
    const { w: W, h: H } = this.issue.size;
    const x = at ? Math.min(W - w, Math.max(0, at.x - w / 2)) : Math.round((W - w) / 2);
    const y = at ? Math.min(H - hgt, Math.max(0, at.y - hgt / 2)) : Math.round((H - hgt) / 2);
    const item = el("image", { assetId: pick.assetId, x: Math.round(x), y: Math.round(y), w, h: hgt, name: "Эмодзи: " + pick.name.slice(0, 24), fit: "contain", shadow: false, radius: 0 });
    this.page.elements.push(item);
    this.selected = [item.id];
    this.commit();
  }

  backgroundToAllPages() {
    const bg = clone(this.page.background || { mode: "theme" });
    let changed = 0;
    for (const page of this.issue.pages) {
      if (page === this.page) continue;
      page.background = clone(bg);
      if (bg.mode === "theme") delete page.hideBgImage;
      changed++;
    }
    // new pages get it too ("theme" = back to the common look)
    if (bg.mode === "theme") delete this.issue.pageBackground; else this.issue.pageBackground = clone(bg);
    this.commit({ pages: true });
    this.renderPanel();
    toast(changed ? `Фон поставлен на все страницы (${changed + 1}) и будет на новых` : "Фон будет и на новых страницах");
  }

  async pickPageBackground() {
    const file = await pickFile("image/*");
    if (!file) return;
    const where = this.issue.pages.length < 2 ? "page" : await modal("Куда поставить фон?", (body, close) => body.append(h("div", { class: "pc-row wrap" },
      h("button", { class: "pc-btn primary", type: "button", onclick: () => close("page") }, "На эту страницу"),
      h("button", { class: "pc-btn", type: "button", onclick: () => close("all") }, "На все страницы"))));
    if (!where) return;
    try {
      const asset = await importImageFile(file);
      await prepareAsset(asset.id);
      this.page.background = { opacity: 1, dim: 0, fit: "cover", ...this.page.background, mode: "image", assetId: asset.id };
      if (where === "all") { this.backgroundToAllPages(); return; }
      this.commit();
      this.renderPanel();
      toast("Фон поставлен. Видимость и затемнение можно поменять в «Свойствах».");
    } catch (err) { toast(err.message, "error"); }
  }

  // All photo frames of the project in card order; drag a photo above or below another to reorder.
  async photoOrderDialog() {
    const frames = [];
    this.issue.pages.forEach((page, pi) => page.elements
      .filter(e => e.type === "image" && e.role === "photo")
      .sort((a, b) => (a.slot || 0) - (b.slot || 0) || a.y - b.y || a.x - b.x)
      .forEach((item, k) => frames.push({ page, pi, item, k })));
    if (!frames.length) { toast("На карточках пока нет фото."); return; }
    await prepareAssets(this.issue);
    const order = frames.map(f => f.item.assetId || null);
    const result = await modal("Порядок фото", (body, close) => {
      const list = h("div", { class: "pc-order-list" });
      let dragFrom = null;
      const draw = () => {
        list.innerHTML = "";
        order.forEach((assetId, i) => {
          const f = frames[i];
          const url = assetId ? cachedAssetUrl(assetId) : "";
          const move = to => { if (to < 0 || to >= order.length) return; const [x] = order.splice(i, 1); order.splice(to, 0, x); draw(); };
          const row = h("div", { class: "pc-order-row", draggable: "true" },
            h("span", { class: "grip" }, "⠿"),
            h("span", { class: "pc-order-thumb", style: url ? `background-image:url('${url}')` : "" }, url ? "" : ""),
            h("span", {}, h("b", {}, `Карточка ${f.pi + 1} · фото ${f.k + 1}`), h("small", {}, f.page.title || "")),
            h("span", { class: "pc-row" },
              h("button", { class: "pc-btn small ghost", type: "button", title: "Выше", disabled: i === 0, onclick: () => move(i - 1) }, "↑"),
              h("button", { class: "pc-btn small ghost", type: "button", title: "Ниже", disabled: i === order.length - 1, onclick: () => move(i + 1) }, "↓")));
          if (!url) row.querySelector(".pc-order-thumb").textContent = "пусто";
          row.addEventListener("dragstart", e => { dragFrom = i; row.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); });
          row.addEventListener("dragend", () => row.classList.remove("dragging"));
          const below = e => { const r = row.getBoundingClientRect(); return e.clientY > r.top + r.height / 2; };
          row.addEventListener("dragover", e => { e.preventDefault(); row.classList.toggle("over-bottom", below(e)); row.classList.toggle("over-top", !below(e)); });
          row.addEventListener("dragleave", () => row.classList.remove("over-top", "over-bottom"));
          row.addEventListener("drop", e => {
            e.preventDefault();
            if (dragFrom === null || dragFrom === i) { draw(); return; }
            let to = i + (below(e) ? 1 : 0);
            const [x] = order.splice(dragFrom, 1);
            if (dragFrom < to) to--;
            order.splice(to, 0, x);
            dragFrom = null;
            draw();
          });
          list.append(row);
        });
      };
      body.append(h("p", { class: "pc-muted" }, "Перетащи фото выше или ниже другого (или нажми ↑ ↓). Рамки на карточках остаются на месте, меняются только фото в них."), list,
        h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: () => close(true) }, "Применить")));
      draw();
    }, { wide: true });
    if (!result) return;
    const touched = new Set();
    frames.forEach((f, i) => {
      if (f.item.assetId === order[i]) return;
      Object.assign(f.item, { assetId: order[i], posX: 50, posY: 50, zoom: 1 });
      touched.add(f.page);
    });
    touched.forEach(page => this.fitPhotos(page));
    this.commit({ pages: true });
    toast(touched.size ? "Фото переставлены" : "Порядок не изменился");
  }

  async addDecorDialog() {
    const key = await modal("Украшение", (body, close) => {
      const grid = h("div", { class: "pc-decor-grid" });
      for (const [id, d] of Object.entries(DECOR)) {
        grid.append(h("button", { type: "button", class: "pc-decor-pick", title: d.label, onclick: () => close(id) },
          h("span", { style: `background-image:url('${decorPreview(id, this.issue)}')` }), h("small", {}, d.label)));
      }
      body.append(grid);
    });
    if (key) this.addElement("decor", { decor: key, name: DECOR[key].label });
  }

  deleteSelected() {
    if (!this.selected.length) return;
    this.page.elements = this.page.elements.filter(e => !this.selected.includes(e.id));
    this.selected = [];
    this.commit();
  }

  duplicateSelected() {
    const copies = this.selectedItems.map(i => ({ ...clone(i), id: uid("el_"), x: i.x + 30, y: i.y + 30 }));
    if (!copies.length) return;
    this.page.elements.push(...copies);
    this.selected = copies.map(c => c.id);
    this.commit();
  }

  copySelected() { if (this.selected.length) { this.clipboard = clone(this.selectedItems); toast("Скопировано"); } }
  paste() {
    if (!this.clipboard?.length) return;
    const copies = this.clipboard.map(i => ({ ...clone(i), id: uid("el_"), x: i.x + 30, y: i.y + 30 }));
    this.page.elements.push(...copies);
    this.selected = copies.map(c => c.id);
    this.clipboard = clone(copies);
    this.commit();
  }

  arrange(where) {
    const els = this.page.elements;
    for (const id of where === "front" || where === "up" ? [...this.selected].reverse() : this.selected) {
      const i = els.findIndex(e => e.id === id);
      if (i < 0) continue;
      const [item] = els.splice(i, 1);
      const to = { front: els.length, back: 0, up: Math.min(els.length, i + 1), down: Math.max(0, i - 1) }[where];
      els.splice(to, 0, item);
    }
    this.commit();
  }

  align(how) {
    const items = this.selectedItems.filter(i => !i.locked);
    if (!items.length) return;
    let box = { x: 0, y: 0, w: this.W, h: this.H };
    if (items.length > 1) {
      const minX = Math.min(...items.map(i => i.x)), minY = Math.min(...items.map(i => i.y));
      box = { x: minX, y: minY, w: Math.max(...items.map(i => i.x + i.w)) - minX, h: Math.max(...items.map(i => i.y + i.h)) - minY };
    }
    for (const i of items) {
      if (how === "left") i.x = box.x;
      if (how === "hcenter") i.x = Math.round(box.x + (box.w - i.w) / 2);
      if (how === "right") i.x = box.x + box.w - i.w;
      if (how === "top") i.y = box.y;
      if (how === "vcenter") i.y = Math.round(box.y + (box.h - i.h) / 2);
      if (how === "bottom") i.y = box.y + box.h - i.h;
    }
    this.commit();
  }

  nudge(dx, dy) {
    const items = this.selectedItems.filter(i => !i.locked);
    if (!items.length) return;
    items.forEach(i => { i.x += dx; i.y += dy; this.paintGeometry(i); });
    this.renderOverlay();
    clearTimeout(this.nudgeTimer);
    this.nudgeTimer = setTimeout(() => this.commit({ canvas: false }), 350);
  }

  /* ------------------------------------------------------------------ history & saving */
  // Records the current state for undo, redraws what changed and schedules an autosave.
  commit({ canvas = true, pages = false } = {}) {
    const snapshot = JSON.stringify(this.issue);
    if (snapshot !== this.history[this.history.length - 1]) {
      this.history.push(snapshot);
      if (this.history.length > HISTORY_LIMIT) this.history.shift();
      this.future = [];
      this.scheduleSave();
    }
    if (canvas) this.renderCanvas(); else this.renderOverlay();
    if (pages) this.renderPages(); else this.refreshThumb();
    this.renderTop();
    if (canvas || pages) this.renderPanel();
  }

  restore(snapshot) {
    const keepPage = this.page?.id;
    this.issue = JSON.parse(snapshot);
    const index = this.issue.pages.findIndex(p => p.id === keepPage);
    this.pageIndex = index >= 0 ? index : Math.min(this.pageIndex, this.issue.pages.length - 1);
    this.selected = this.selected.filter(id => this.item(id));
    prepareAssets(this.issue).then(() => { this.renderAll(); this.scheduleSave(); });
  }
  undo() {
    this.finishTextEdit();
    if (this.history.length < 2) return;
    this.future.push(this.history.pop());
    this.restore(this.history[this.history.length - 1]);
  }
  redo() {
    if (!this.future.length) return;
    const next = this.future.pop();
    this.history.push(next);
    this.restore(next);
  }

  scheduleSave() {
    this.dirty = true;
    this.saveState.textContent = "Сохраняю…";
    this.saveState.className = "pc-save-state busy";
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 700);
  }
  async saveNow() {
    clearTimeout(this.saveTimer);
    if (!this.dirty) return;
    this.dirty = false;
    this.issue.updatedAt = Date.now();
    try {
      await store.putIssue(JSON.parse(JSON.stringify(this.issue)));
      this.saveState.textContent = "Сохранено ✓";
      this.saveState.className = "pc-save-state";
    } catch (err) {
      this.dirty = true;
      this.saveState.textContent = "Не сохранено!";
      this.saveState.className = "pc-save-state error";
      toast("Не удалось сохранить: " + (err?.message || err) + ". Скачай файл проекта, чтобы не потерять работу.", "error");
    }
  }

  async exit() {
    this.finishTextEdit();
    await this.saveNow();
    this.destroy();
    this.onExit();
  }

  /* ------------------------------------------------------------------ keyboard */
  bindKeys() {
    this.onKey = e => {
      if ($("dialog[open]")) return;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "s") { e.preventDefault(); this.dirty = true; this.saveNow().then(() => toast("Сохранено")); return; }
      // a slider keeps the focus after it is moved: undo and redo must still work there
      const undoOnSlider = e.target.type === "range" && mod && /^[zяyн]$/.test(key);
      if (typing && !undoOnSlider) return;
      if (mod && (key === "z" || key === "я")) { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); return; }
      if (mod && (key === "y" || key === "н")) { e.preventDefault(); this.redo(); return; }
      if (mod && (key === "d" || key === "в")) { e.preventDefault(); this.duplicateSelected(); return; }
      if (mod && (key === "c" || key === "с")) { this.copySelected(); return; }
      if (mod && (key === "v" || key === "м")) { e.preventDefault(); this.paste(); return; }
      if (mod && (key === "=" || key === "+")) { e.preventDefault(); this.setZoom(this.zoom * 1.15); return; }
      if (mod && key === "-") { e.preventDefault(); this.setZoom(this.zoom / 1.15); return; }
      if (mod && key === "0") { e.preventDefault(); this.fitZoom(); return; }
      if (key === "delete" || key === "backspace") { if (this.selected.length) { e.preventDefault(); this.deleteSelected(); } return; }
      if (key === "escape") { this.selected = []; this.renderOverlay(); this.renderPanel(); return; }
      if (key === "pageup") { e.preventDefault(); this.goPage(this.pageIndex - 1); return; }
      if (key === "pagedown") { e.preventDefault(); this.goPage(this.pageIndex + 1); return; }
      if (key === "enter" && this.selectedItems[0]?.type === "text") { e.preventDefault(); this.startTextEdit(this.selectedItems[0]); return; }
      if (key === "]") { this.arrange(e.shiftKey ? "front" : "up"); return; }
      if (key === "[") { this.arrange(e.shiftKey ? "back" : "down"); return; }
      const step = e.shiftKey ? 10 : 1;
      if (key === "arrowleft") { e.preventDefault(); this.nudge(-step, 0); }
      if (key === "arrowright") { e.preventDefault(); this.nudge(step, 0); }
      if (key === "arrowup") { e.preventDefault(); this.nudge(0, -step); }
      if (key === "arrowdown") { e.preventDefault(); this.nudge(0, step); }
    };
    document.addEventListener("keydown", this.onKey);
  }

  /* ------------------------------------------------------------------ right panel */
  renderTabs() {
    const tabs = [["props", "Свойства"], ["layers", "Слои"], this.newAvatar ? null : ["issue", "Оформление"], this.tool.features.works ? ["works", "Работы"] : null].filter(Boolean);
    this.tabs.innerHTML = "";
    for (const [id, label] of tabs) this.tabs.append(h("button", { type: "button", class: this.rightTab === id ? "active" : "", onclick: () => { this.rightTab = id; if (this.sheet) this.sheet = id; this.renderTabs(); this.renderPanel(); } }, label));
    this.syncNav();
  }

  renderPanel() {
    this.mobNav?.classList.toggle("has-sel", this.selected.length > 0);
    if (this.editingId && this.rightTab === "props" && this.panel.childElementCount) return;
    const scroll = this.panel.scrollTop;
    this.panel.innerHTML = "";
    if (this.rightTab === "layers") this.panelLayers();
    else if (this.rightTab === "issue") this.panelIssue();
    else if (this.rightTab === "works") worksPanel(this, this.panel);
    else if (this.selectedItems.length) this.panelElement();
    else this.panelPage();
    this.panel.scrollTop = scroll;
  }

  // Generic form builder. Each change updates the element and redraws it right away.
  field(target, spec, after = () => {}) {
    const { key, label, type = "text" } = spec;
    const value = target[key];
    const apply = (v, final = false) => {
      target[key] = v;
      after(v);
      if (final) this.commit(spec.full ? {} : { canvas: false, });
      else { clearTimeout(this.fieldTimer); this.fieldTimer = setTimeout(() => this.commit({ canvas: false }), 500); }
    };
    let input;
    if (type === "textarea") {
      input = h("textarea", { rows: spec.rows || 3, id: spec.id });
      input.value = value ?? "";
      input.addEventListener("input", () => apply(input.value));
    } else if (type === "number" || type === "range") {
      input = h("input", { type, min: spec.min, max: spec.max, step: spec.step || 1 });
      input.value = value ?? 0;
      const out = type === "range" ? h("output", {}, spec.format ? spec.format(value) : value) : null;
      input.addEventListener("input", () => { const v = Number(input.value); if (out) out.textContent = spec.format ? spec.format(v) : v; apply(v); });
      if (out) return h("label", { class: "pc-field" }, h("span", {}, label), h("div", { class: "pc-range" }, input, out));
    } else if (type === "checkbox") {
      input = h("input", { type: "checkbox", checked: !!value });
      input.addEventListener("change", () => apply(input.checked, true));
      return h("label", { class: "pc-check field" }, input, label);
    } else if (type === "select") {
      input = h("select", {}, spec.options.map(([v, l]) => h("option", { value: v, selected: String(v) === String(value) }, l)));
      input.addEventListener("change", () => apply(spec.numeric ? Number(input.value) : input.value, true));
    } else if (type === "color") {
      return this.colorField(target, key, label, spec.allowEmpty, after);
    } else {
      input = h("input", { type: "text", placeholder: spec.placeholder || "" });
      input.value = value ?? "";
      input.addEventListener("input", () => apply(input.value));
    }
    return h("label", { class: "pc-field" }, h("span", {}, label), input);
  }

  colorField(target, key, label, allowEmpty, after = () => {}) {
    const theme = this.issue.theme;
    const value = target[key] || "";
    const wrap = h("div", { class: "pc-field" }, h("span", {}, label));
    const row = h("div", { class: "pc-color-row" });
    const set = v => { target[key] = v; after(v); this.commit({ canvas: false }); this.renderPanel(); };
    if (allowEmpty) row.append(h("button", { type: "button", class: "pc-swatch none" + (!value ? " on" : ""), title: "Нет", onclick: () => set("") }, "∅"));
    for (const t of TOKENS) {
      row.append(h("button", { type: "button", class: "pc-swatch" + (value === t.id ? " on" : ""), title: t.label + " (цвет оформления)", style: `background:${theme.colors[t.id.slice(1)]}`, onclick: () => set(t.id) }));
    }
    const custom = h("input", { type: "color", title: "Свой цвет", value: /^#[0-9a-f]{6}$/i.test(value) ? value : /^@/.test(value) ? resolveColor(value.split(":")[0], theme) : "#ffffff" });
    custom.addEventListener("input", () => { target[key] = custom.value; after(custom.value); clearTimeout(this.fieldTimer); this.fieldTimer = setTimeout(() => this.commit({ canvas: false }), 400); });
    custom.addEventListener("change", () => this.renderPanel());
    row.append(custom);
    wrap.append(row, h("small", { class: "pc-muted" }, /^@/.test(value) ? `Цвет оформления: «${TOKENS.find(t => t.id === value.split(":")[0])?.label}». Поменяется вместе с ним.` : value ? "Свой цвет" : "Без цвета"));
    return wrap;
  }

  section(title, ...children) { return h("section", { class: "pc-section" }, h("h4", {}, title), ...children); }

  panelElement() {
    const items = this.selectedItems;
    const item = items[0];
    const repaint = () => { items.forEach(i => this.repaintItem(i)); this.renderOverlay(); };
    if (items.length > 1) {
      this.panel.append(this.section(`Выбрано элементов: ${items.length}`, this.alignRow(), h("div", { class: "pc-row" },
        h("button", { class: "pc-btn small", type: "button", onclick: () => this.duplicateSelected() }, "⧉ Копия"),
        h("button", { class: "pc-btn small danger", type: "button", onclick: () => this.deleteSelected() }, "🗑 Удалить"))));
      return;
    }
    const names = { text: "Текст", image: "Картинка", shape: "Фигура", decor: "Украшение", credit: "Автор", link: "Ссылка", rubric: "Рубрика", toc: "Содержание", ring: "Рамка", table: "Таблица", chart: "Диаграмма", video: "Видео" };
    const f = (spec) => this.field(item, spec, repaint);
    const blocks = [];
    if (item.type === "text") {
      blocks.push(this.section("Текст",
        f({ key: "text", label: "Текст (двойной клик по тексту — править прямо на странице)", type: "textarea", rows: 4, id: "pcFieldText" }),
        f({ key: "font", label: "Шрифт", type: "select", options: [["heading", `Как заголовки (${this.issue.theme.fonts.heading})`], ["body", `Как обычный текст (${this.issue.theme.fonts.body})`], ...FONTS.map(x => [x.id, x.label])] }),
        h("div", { class: "pc-grid2" },
          f({ key: "size", label: "Размер", type: "number", min: 8, max: 400 }),
          f({ key: "weight", label: "Жирность", type: "select", numeric: true, options: [[400, "Обычный"], [600, "Полужирный"], [700, "Жирный"], [800, "Очень жирный"], [900, "Чёрный"]] }),
          f({ key: "align", label: "Выравнивание", type: "select", options: [["left", "Слева"], ["center", "По центру"], ["right", "Справа"]] }),
          f({ key: "valign", label: "По высоте", type: "select", options: [["top", "Сверху"], ["middle", "По центру"], ["bottom", "Снизу"]] }),
          f({ key: "lineHeight", label: "Межстрочный", type: "number", min: 0.7, max: 3, step: 0.05 }),
          f({ key: "letterSpacing", label: "Разрядка", type: "number", min: -10, max: 40 })),
        this.tool.id === "avatar" ? f({ key: "arc", label: "Изгиб по кругу", type: "range", min: -180, max: 180, step: 5, format: v => (v || 0) + "°" }) : null,
        f({ key: "color", label: "Цвет текста", type: "color" }),
        this.tool.id === "rules" || item.bullets ? f({ key: "bullets", label: "Точки перед строками", type: "color", allowEmpty: true }) : null,
        f({ key: "bg", label: "Плашка под текстом", type: "color", allowEmpty: true }),
        h("div", { class: "pc-grid2" }, f({ key: "padding", label: "Отступ плашки", type: "number", min: 0, max: 80 }), f({ key: "radius", label: "Скругление", type: "number", min: 0, max: 200 })),
        h("div", { class: "pc-row wrap" }, f({ key: "uppercase", label: "ЗАГЛАВНЫЕ", type: "checkbox" }), f({ key: "italic", label: "Курсив", type: "checkbox" }), f({ key: "shadow", label: "Тень", type: "checkbox" }), f({ key: "stroke", label: "Обводка", type: "checkbox" }))),
        this.section("Свечение",
          f({ key: "glow", label: "Цвет свечения", type: "color", allowEmpty: true }),
          item.glow ? f({ key: "glowSize", label: "Сила свечения", type: "range", min: 4, max: 80, format: v => v + " px" }) : null));
    }
    if (item.type === "image") {
      const pct = v => v + "%";
      if (this.tool.id === "avatar" && item.assetId) blocks.push(this.section("Наш стиль",
        h("button", { class: "pc-btn small" + (item.portalStyle ? "" : " primary"), type: "button", onclick: () => this.togglePortalStyle(item) }, item.portalStyle ? "Убрать обводку и свечение" : "✨ Обводка и свечение"),
        this.portalColorSection()));
      // the colour appears when the outline is switched on; the slider itself stays until it is released
      const hadOutline = !!item.outline;
      const outline = f({ key: "outline", label: "Обводка как у наклейки", type: "range", min: 0, max: 16, format: v => (v || 0) + " px" });
      outline.addEventListener("input", () => { if (item.outline && !item.outlineColor) item.outlineColor = "#ffffff"; });
      outline.addEventListener("change", () => { if (!!item.outline !== hadOutline) this.renderPanel(); });
      blocks.push(this.section("Картинка",
        h("div", { class: "pc-row" },
          h("button", { class: "pc-btn small primary", type: "button", onclick: () => this.replaceImage(item) }, item.assetId ? "Заменить картинку" : "Загрузить картинку"),
          item.assetId || item.src ? h("button", { class: "pc-btn small", type: "button", onclick: () => { this.dropPortalStyle(item); if (item.slotBox) { Object.assign(item, item.slotBox); delete item.originalAssetId; } item.assetId = null; item.src = ""; this.commit(); } }, "Убрать") : null),
        item.assetId || item.src ? h("div", { class: "pc-row wrap" },
          h("button", { class: "pc-btn small", type: "button", title: "Убирает фон одного цвета (зелёный, синий, белый), который касается краёв картинки", onclick: () => this.chromaKeyDialog(item) }, "🪄 Убрать фон по цвету"),
          item.originalAssetId ? h("button", { class: "pc-btn small ghost", type: "button", onclick: async () => { this.dropPortalStyle(item); item.assetId = item.originalAssetId; delete item.originalAssetId; await prepareAsset(item.assetId); this.commit(); } }, "↺ Вернуть исходное фото") : null) : null,
        f({ key: "fit", label: "Как вписать", type: "select", options: [["cover", "Заполнить рамку (обрезать края)"], ["contain", "Целиком (без обрезки)"]] }),
        f({ key: "zoom", label: "Приближение", type: "range", min: 1, max: 4, step: 0.05, format: v => Math.round(v * 100) + "%" }),
        f({ key: "posX", label: "Сдвиг по горизонтали", type: "range", min: 0, max: 100, format: pct }),
        f({ key: "posY", label: "Сдвиг по вертикали", type: "range", min: 0, max: 100, format: pct }),
        h("div", { class: "pc-grid2" }, f({ key: "radius", label: "Скругление", type: "number", min: 0, max: 600 }), f({ key: "borderWidth", label: "Рамка", type: "number", min: 0, max: 60 })),
        f({ key: "borderColor", label: "Цвет рамки", type: "color" }),
        h("div", { class: "pc-row wrap" }, f({ key: "shadow", label: "Тень", type: "checkbox" }), f({ key: "shape", label: "Круглая", type: "checkbox" }))),
        this.section("Эффекты фото",
          f({ key: "brightness", label: "Яркость", type: "range", min: 20, max: 200, format: pct }),
          f({ key: "contrast", label: "Контраст", type: "range", min: 20, max: 200, format: pct }),
          f({ key: "saturate", label: "Насыщенность", type: "range", min: 0, max: 250, format: pct }),
          f({ key: "hue", label: "Оттенок", type: "range", min: -180, max: 180, format: v => v + "°" }),
          f({ key: "blur", label: "Размытие", type: "range", min: 0, max: 30, format: v => v + " px" }),
          outline,
          item.outline ? f({ key: "outlineColor", label: "Цвет обводки", type: "color" }) : null,
          f({ key: "glow", label: "Свечение по контуру", type: "color", allowEmpty: true }),
          item.glow ? f({ key: "glowSize", label: "Сила свечения", type: "range", min: 4, max: 120, format: v => v + " px" }) : null,
          h("button", { class: "pc-btn small ghost", type: "button", onclick: () => { Object.assign(item, { brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, glow: "", outline: 0 }); this.commit(); } }, "Сбросить эффекты")));
    }
    if (item.type === "video") {
      const pct = v => v + "%";
      const timeField = h("input", { type: "range", min: 0, max: 100, step: 1, value: 0 });
      const timeLabel = h("span", { class: "pc-muted" }, "");
      if (item.videoId) store.getAsset(item.videoId).then(a => {
        const dur = a?.duration || 0;
        timeField.max = Math.max(0, Math.floor(dur * 10)) / 10 || 0;
        timeField.step = 0.1;
        timeField.value = item.posterTime ?? Math.min(1, dur * 0.1);
        timeLabel.textContent = `${(+timeField.value).toFixed(1)} сек · длина ${dur.toFixed(1)} сек`;
      });
      timeField.oninput = () => { timeLabel.textContent = `${(+timeField.value).toFixed(1)} сек`; };
      timeField.onchange = () => this.setPosterTime(item, +timeField.value);
      blocks.push(this.section("Видео",
        h("div", { class: "pc-row" },
          h("button", { class: "pc-btn small primary", type: "button", onclick: () => this.replaceVideo(item) }, item.videoId ? "Заменить видео" : "Загрузить видео")),
        item.videoId ? h("label", { class: "pc-field full" }, h("span", {}, "Кадр, который видно на странице"), timeField, timeLabel) : null,
        f({ key: "sound", label: "Со звуком", type: "checkbox" }),
        f({ key: "fit", label: "Как вписать", type: "select", options: [["cover", "Заполнить рамку (обрезать края)"], ["contain", "Целиком (без обрезки)"]] }),
        f({ key: "zoom", label: "Приближение", type: "range", min: 1, max: 4, step: 0.05, format: v => Math.round(v * 100) + "%" }),
        f({ key: "posX", label: "Сдвиг по горизонтали", type: "range", min: 0, max: 100, format: pct }),
        f({ key: "posY", label: "Сдвиг по вертикали", type: "range", min: 0, max: 100, format: pct }),
        h("div", { class: "pc-grid2" }, f({ key: "radius", label: "Скругление", type: "number", min: 0, max: 600 }), f({ key: "borderWidth", label: "Рамка", type: "number", min: 0, max: 60 })),
        f({ key: "borderColor", label: "Цвет рамки", type: "color" }),
        h("div", { class: "pc-row wrap" }, f({ key: "shadow", label: "Тень", type: "checkbox" })),
        h("small", { class: "pc-muted" }, "На странице видно один кадр. Чтобы получить страницу с играющим видео: Экспорт → «🎬 Эта страница — видео».")));
    }
    if (item.type === "shape") {
      blocks.push(this.section("Фигура",
        f({ key: "shape", label: "Форма", type: "select", full: true, options: [["rect", "Прямоугольник"], ["pill", "Капсула"], ["circle", "Круг / овал"], ["stripes", "Полосы"], ["vignette", "Затемнение краёв"]] }),
        item.shape === "stripes" ? h("div", { class: "pc-grid2" }, f({ key: "stripeWidth", label: "Толщина полос", type: "number", min: 2, max: 400 }), f({ key: "stripeGap", label: "Расстояние", type: "number", min: 2, max: 800 })) : null,
        f({ key: "fill", label: "Цвет", type: "color" }),
        f({ key: "fill2", label: "Второй цвет (градиент)", type: "color", allowEmpty: true }),
        h("div", { class: "pc-grid2" }, f({ key: "angle", label: "Угол градиента", type: "number", min: 0, max: 360 }), f({ key: "radius", label: "Скругление", type: "number", min: 0, max: 600 })),
        h("div", { class: "pc-grid2" }, f({ key: "borderWidth", label: "Рамка", type: "number", min: 0, max: 60 })),
        f({ key: "borderColor", label: "Цвет рамки", type: "color" }),
        item.edge !== undefined ? f({ key: "edge", label: "Полоска слева", type: "color", allowEmpty: true }) : null));
    }
    if (item.type === "ring") {
      blocks.push(this.section("Рамка",
        f({ key: "color", label: "Цвет 1", type: "color" }),
        f({ key: "color2", label: "Цвет 2 (градиент)", type: "color" }),
        f({ key: "thickness", label: "Толщина", type: "range", min: 2, max: 200, format: v => v + " px" }),
        f({ key: "glow", label: "Свечение", type: "range", min: 0, max: 120, format: v => v + " px" })));
    }
    if (item.type === "decor") {
      blocks.push(this.section("Украшение",
        f({ key: "decor", label: "Вид", type: "select", options: Object.entries(DECOR).map(([k, d]) => [k, d.label]) }),
        f({ key: "color", label: "Цвет", type: "color" })));
    }
    if (item.type === "credit") {
      blocks.push(this.section("Автор работы",
        f({ key: "nick", label: "Никнейм", placeholder: "@nickname" }),
        f({ key: "gameId", label: "Игровой ID в PK XD", placeholder: "12345678" }),
        f({ key: "link", label: "Ссылка автора (не видна на картинке, попадёт в список авторов)", placeholder: "https://t.me/..." }),
        f({ key: "size", label: "Размер текста", type: "number", min: 12, max: 80 }),
        f({ key: "bg", label: "Фон плашки", type: "color" }),
        f({ key: "textColor", label: "Цвет текста", type: "color" })));
    }
    if (item.type === "link") {
      blocks.push(this.section("Ссылка",
        f({ key: "label", label: "Надпись на кнопке" }),
        f({ key: "url", label: "Адрес (видно мелко на картинке и попадёт в список ссылок)", placeholder: "https://t.me/addstickers/..." }),
        f({ key: "size", label: "Размер текста", type: "number", min: 12, max: 80 }),
        f({ key: "bg", label: "Фон кнопки", type: "color" }),
        f({ key: "color", label: "Цвет текста", type: "color" })));
    }
    if (item.type === "table") {
      const area = h("textarea", { rows: 7 });
      area.value = tableToText(item.rows);
      area.addEventListener("input", () => { item.rows = tableFromText(area.value); repaint(); clearTimeout(this.fieldTimer); this.fieldTimer = setTimeout(() => this.commit({ canvas: false }), 500); });
      blocks.push(this.section("Таблица",
        h("label", { class: "pc-field" }, h("span", {}, "Строки таблицы: одна строка — одна строчка, ячейки через «|»"), area),
        h("div", { class: "pc-row wrap" }, f({ key: "header", label: "Первая строка — шапка", type: "checkbox" }), f({ key: "stripe", label: "Полоски", type: "checkbox" })),
        h("div", { class: "pc-grid2" },
          f({ key: "size", label: "Размер текста", type: "number", min: 12, max: 80 }),
          f({ key: "align", label: "Числа и текст", type: "select", options: [["left", "Слева"], ["center", "По центру"], ["right", "Справа"]] }),
          f({ key: "radius", label: "Скругление", type: "number", min: 0, max: 60 })),
        f({ key: "headBg", label: "Цвет шапки", type: "color" }),
        f({ key: "headColor", label: "Текст шапки", type: "color" }),
        f({ key: "cellBg", label: "Фон ячеек", type: "color" }),
        f({ key: "color", label: "Текст ячеек", type: "color" }),
        h("small", { class: "pc-muted" }, "Если таблица не влезает, потяни рамку вниз или уменьши размер текста.")));
    }
    if (item.type === "chart") {
      const area = h("textarea", { rows: 7 });
      area.value = chartToText(item.data);
      area.addEventListener("input", () => { item.data = chartFromText(area.value); repaint(); clearTimeout(this.fieldTimer); this.fieldTimer = setTimeout(() => this.commit({ canvas: false }), 500); });
      blocks.push(this.section("Диаграмма",
        f({ key: "chart", label: "Вид", type: "select", options: CHART_TYPES }),
        h("label", { class: "pc-field" }, h("span", {}, "Данные: одна строка — «Название: число»"), area),
        h("div", { class: "pc-grid2" },
          f({ key: "unit", label: "Единица (%, шт., монет)", placeholder: "%" }),
          f({ key: "size", label: "Размер текста", type: "number", min: 12, max: 80 })),
        f({ key: "showValues", label: "Показывать числа", type: "checkbox" }),
        f({ key: "color", label: "Цвет подписей", type: "color" }),
        h("small", { class: "pc-muted" }, "Цвета столбиков и долей берутся из оформления (вкладка «Оформление»).")));
    }
    if (item.type === "rubric") blocks.push(this.section("Рубрика", h("p", { class: "pc-muted" }, "Показывает рубрику этой страницы. Сменить рубрику: сними выделение и выбери её в настройках страницы."), f({ key: "size", label: "Размер текста", type: "number", min: 12, max: 80 })));
    if (item.type === "toc") blocks.push(this.section("Содержание", h("p", { class: "pc-muted" }, "Собирается само из страниц выпуска. Название строки берётся из «Названия для содержания» в настройках страницы или из её заголовка."), f({ key: "size", label: "Размер текста", type: "number", min: 14, max: 60 }), f({ key: "color", label: "Цвет", type: "color" })));
    if (item.slot) blocks.push(h("p", { class: "pc-muted small" }, `Работа №${item.slot} на странице. Вкладка «Работы» заполняет такие места сама.`));

    const geo = (key, label, min, max) => this.field(item, { key, label, type: "number", min, max }, () => { this.paintGeometry(item); this.renderOverlay(); });
    blocks.push(this.section("Размер и положение",
      h("div", { class: "pc-grid4" }, geo("x", "X", -2000, 3000), geo("y", "Y", -2000, 3000), geo("w", "Ширина", 10, 4000), geo("h", "Высота", 10, 4000)),
      h("div", { class: "pc-grid2" }, geo("rot", "Поворот °", -180, 180), this.field(item, { key: "opacity", label: "Прозрачность", type: "range", min: 0, max: 1, step: 0.05, format: v => Math.round(v * 100) + "%" }, repaint)),
      this.alignRow()));
    blocks.push(this.section("Элемент",
      this.field(item, { key: "name", label: "Название слоя", placeholder: names[item.type] }, () => {}),
      h("div", { class: "pc-row wrap" },
        h("button", { class: "pc-btn small", type: "button", title: "Слой выше ( ] )", onclick: () => this.arrange("up") }, "▲ Выше"),
        h("button", { class: "pc-btn small", type: "button", title: "Слой ниже ( [ )", onclick: () => this.arrange("down") }, "▼ Ниже"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => this.arrange("front") }, "⤒ Наверх"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => this.arrange("back") }, "⤓ Вниз")),
      h("div", { class: "pc-row wrap" },
        h("button", { class: "pc-btn small", type: "button", onclick: () => { item.locked = !item.locked; this.commit(); } }, item.locked ? "🔓 Разблокировать" : "🔒 Закрепить"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => this.duplicateSelected() }, "⧉ Копия"),
        h("button", { class: "pc-btn small danger", type: "button", onclick: () => this.deleteSelected() }, "🗑 Удалить"))));
    this.panel.append(h("div", { class: "pc-panel-title" }, (names[item.type] || "Элемент") + (item.name ? ` · ${item.name}` : "")), ...blocks);
  }

  alignRow() {
    const b = (how, label, title) => h("button", { class: "pc-btn small icon", type: "button", title, onclick: () => this.align(how) }, label);
    return h("div", { class: "pc-row wrap pc-align" },
      b("left", "⇤", "По левому краю"), b("hcenter", "↔", "По центру по горизонтали"), b("right", "⇥", "По правому краю"),
      b("top", "⤒", "По верху"), b("vcenter", "↕", "По центру по вертикали"), b("bottom", "⤓", "По низу"),
      h("small", { class: "pc-muted" }, this.selected.length > 1 ? "между собой" : "по странице"));
  }

  // Visibility, darkening and fit for a background picture (page or whole project).
  bgImageFields(target, redraw, page = false) {
    if (target.opacity == null) target.opacity = page ? 1 : 0.5;
    if (page && target.dim == null) target.dim = 0.35;
    if (!target.fit) target.fit = "cover";
    if (target.posX == null) target.posX = 50;
    if (target.posY == null) target.posY = 50;
    if (target.zoom == null) target.zoom = 1;
    const pct = v => Math.round((v || 0) * 100) + "%";
    return [
      this.field(target, { key: "opacity", label: "Видимость фона", type: "range", min: 0, max: 1, step: 0.05, format: pct }, redraw),
      this.field(target, { key: "dim", label: "Затемнение", type: "range", min: 0, max: 0.9, step: 0.05, format: pct }, redraw),
      this.field(target, { key: "blur", label: "Размытие фона", type: "range", min: 0, max: 40, format: v => (v || 0) + " px" }, redraw),
      this.field(target, { key: "fit", label: "Как вписать", type: "select", full: true, options: [["cover", "Заполнить всю страницу"], ["contain", "Целиком, без обрезки"], ["stretch", "Растянуть"]] }, () => { redraw(); this.renderPanel(); }),
      target.fit !== "stretch" ? this.field(target, { key: "posX", label: "Сдвиг фона влево ↔ вправо", type: "range", min: 0, max: 100, step: 1, format: v => Math.round(v ?? 50) + "%" }, redraw) : null,
      target.fit !== "stretch" ? this.field(target, { key: "posY", label: "Сдвиг фона вверх ↕ вниз", type: "range", min: 0, max: 100, step: 1, format: v => Math.round(v ?? 50) + "%" }, redraw) : null,
      target.fit !== "stretch" ? this.field(target, { key: "zoom", label: "Приближение фона", type: "range", min: 1, max: 3, step: 0.05, format: v => Math.round((v || 1) * 100) + "%" }, redraw) : null
    ];
  }

  ownBackgroundSection() {
    const theme = this.issue.theme;
    const redraw = () => { this.renderCanvas(); this.renderPages(); };
    const upload = async () => {
      const file = await pickFile("image/*"); if (!file) return;
      try {
        const asset = await importImageFile(file); await prepareAsset(asset.id);
        theme.bgImage = { opacity: 0.5, fit: "cover", ...(theme.bgImage || {}), assetId: asset.id };
        this.commit({ pages: true });
      } catch (err) { toast(err.message, "error"); }
    };
    const has = !!theme.bgImage?.assetId;
    return this.section("Общий фон",
      h("p", { class: "pc-muted small" }, "Эта картинка стоит фоном на всех страницах."),
      h("div", { class: "pc-row wrap" },
        h("button", { class: "pc-btn small primary", type: "button", onclick: upload }, has ? "Заменить картинку" : "Загрузить картинку фона"),
        has ? h("button", { class: "pc-btn small danger", type: "button", onclick: () => { delete theme.bgImage; this.commit({ pages: true }); } }, "Убрать фон") : null),
      ...(has ? this.bgImageFields(theme.bgImage, redraw) : []));
  }

  panelPage() {
    const page = this.page;
    const tpl = templatesFor(this.issue).find(t => t.id === page.template);
    const mag = this.tool.id === "magazine";
    const pf = spec => this.field(page, spec, () => {});
    const bg = page.background;
    const bgFields = [];
    const redraw = () => this.renderCanvas();
    if (bg.mode === "color") bgFields.push(this.colorField(bg, "color", "Цвет фона", false, redraw));
    if (bg.mode === "gradient") bgFields.push(this.colorField(bg, "color", "Цвет 1", false, redraw), this.colorField(bg, "color2", "Цвет 2", false, redraw), this.field(bg, { key: "angle", label: "Угол", type: "number", min: 0, max: 360 }, redraw));
    if (bg.mode === "image") bgFields.push(
      h("button", { class: "pc-btn small primary", type: "button", onclick: async () => {
        const file = await pickFile("image/*"); if (!file) return;
        try { const asset = await importImageFile(file); await prepareAsset(asset.id); bg.assetId = asset.id; this.commit(); } catch (err) { toast(err.message, "error"); }
      } }, bg.assetId ? "Заменить картинку фона" : "Загрузить картинку фона"),
      ...this.bgImageFields(bg, redraw, true));
    if (bg.mode !== "image" && this.issue.theme.bgImage?.assetId) bgFields.push(
      this.field(page, { key: "hideBgImage", label: "Без общего фона на этой странице", type: "checkbox", full: true }, redraw));
    this.panel.append(
      h("div", { class: "pc-panel-title" }, `Страница ${this.pageIndex + 1}${tpl ? " · " + tpl.name : ""}`),
      h("p", { class: "pc-muted small" }, "Нажми на элемент на странице, чтобы настроить его. Пустое место — настройки страницы."),
      this.portalColorSection() || "",
      this.newAvatar ? this.section("Аватарка", this.field(this.issue, { key: "title", label: "Название" }, () => this.renderTop())) : "",
      this.newAvatar ? "" : this.section("Страница",
        mag ? pf({ key: "rubricId", label: "Рубрика", type: "select", full: true, options: [["", "Без рубрики"], ...this.issue.rubrics.map(r => [r.id, `${r.emoji} ${r.name}`])] }) : null,
        pf({ key: "title", label: mag ? "Название для содержания" : "Название страницы (видно только в списке слева)", placeholder: mag ? "Например: Арт недели" : "Например: Наказания" }),
        h("div", { class: "pc-row wrap" },
          mag ? pf({ key: "showHeader", label: "Шапка журнала", type: "checkbox", full: true }) : null,
          mag ? pf({ key: "showFooter", label: "Номер страницы", type: "checkbox", full: true }) : null,
          pf({ key: "hideDecor", label: "Без украшений и водяного знака", type: "checkbox", full: true }))),
      !this.hasPageBackground ? "" : this.section("Фон",
        bg.mode !== "image" ? h("button", { class: "pc-btn small primary", type: "button", onclick: () => this.pickPageBackground() }, "🌄 Загрузить картинку") : null,
        this.field(bg, { key: "mode", label: "Фон", type: "select", full: true, options: [["theme", this.newAvatar ? "Обычный" : "Как в оформлении"], ["color", "Один цвет"], ["gradient", "Градиент"], ["image", "Картинка"]] }, () => { this.renderCanvas(); this.renderPanel(); }),
        ...bgFields,
        this.issue.pages.length > 1 || bg.mode !== "theme" ? h("button", { class: "pc-btn small", type: "button", title: "Такой же фон (картинка, видимость, затемнение) на всех страницах и на новых", onclick: () => this.backgroundToAllPages() }, "🔁 Этот фон на все страницы") : null),
      this.section("Ещё",
        h("div", { class: "pc-row wrap" },
          h("button", { class: "pc-btn small", type: "button", onclick: () => this.duplicatePage(this.pageIndex) }, "⧉ Копия страницы"),
          h("button", { class: "pc-btn small", type: "button", onclick: () => this.saveAsTemplate() }, "⭐ Сохранить как мой шаблон"),
          h("button", { class: "pc-btn small danger", type: "button", onclick: () => this.deletePage(this.pageIndex) }, "🗑 Удалить страницу")))
    );
    // after a select with full:true the page must re-render (rubric chip, header)
    this.panel.querySelectorAll("select").forEach(s => s.addEventListener("change", () => setTimeout(() => { this.renderCanvas(); this.renderPages(); }, 0)));
  }

  async saveAsTemplate() {
    const name = await modal("Мой шаблон", (body, close) => {
      const input = h("input", { type: "text", value: this.page.title || "Мой шаблон", maxlength: 40 });
      body.append(h("p", {}, "Страница сохранится как шаблон. Его можно будет выбрать в «Добавить страницу» в любой работе."), h("label", { class: "pc-field" }, h("span", {}, "Название"), input),
        h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: () => close(input.value.trim() || "Мой шаблон") }, "Сохранить")));
    });
    if (!name) return;
    const list = await store.getMeta("userTemplates", []);
    list.push({ id: uid("tpl_"), name, page: clone(this.page), createdAt: Date.now() });
    await store.setMeta("userTemplates", list);
    toast("Шаблон сохранён");
  }

  panelLayers() {
    const list = h("div", { class: "pc-layers" });
    const names = { text: "T", image: "🖼", shape: "▭", decor: "✦", credit: "👤", link: "🔗", rubric: "🏷", toc: "📑", ring: "◯", video: "🎬", table: "▦", chart: "📊" };
    [...this.page.elements].reverse().forEach(item => {
      const label = item.name || (item.type === "text" ? String(item.text).slice(0, 28) : item.type === "credit" ? item.nick : item.type === "link" ? item.label : item.type);
      const row = h("div", { class: "pc-layer" + (this.selected.includes(item.id) ? " on" : "") + (item.hidden ? " hidden" : ""), draggable: "true", dataset: { id: item.id } },
        h("span", { class: "pc-layer-icon" }, signIcon(names[item.type] || "•")),
        h("span", { class: "pc-layer-name" }, label || "—"),
        h("button", { type: "button", title: item.hidden ? "Показать" : "Скрыть", onclick: e => { e.stopPropagation(); item.hidden = !item.hidden; this.commit(); } }, item.hidden ? "🙈" : "👁"),
        h("button", { type: "button", title: item.locked ? "Разблокировать" : "Закрепить (нельзя случайно сдвинуть)", onclick: e => { e.stopPropagation(); item.locked = !item.locked; this.commit(); } }, item.locked ? "🔒" : "🔓"));
      row.addEventListener("click", e => {
        this.selected = e.shiftKey ? [...new Set([...this.selected, item.id])] : [item.id];
        this.renderOverlay(); this.renderPanel();
      });
      row.addEventListener("dragstart", e => e.dataTransfer.setData("text/pc-layer", item.id));
      row.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("text/pc-layer")) e.preventDefault(); });
      row.addEventListener("drop", e => {
        e.preventDefault();
        const fromId = e.dataTransfer.getData("text/pc-layer");
        const els = this.page.elements;
        const from = els.findIndex(x => x.id === fromId), to = els.findIndex(x => x.id === item.id);
        if (from < 0 || to < 0 || from === to) return;
        const [moved] = els.splice(from, 1);
        els.splice(to, 0, moved);
        this.commit();
      });
      list.append(row);
    });
    this.panel.append(h("div", { class: "pc-panel-title" }, "Слои страницы"), h("p", { class: "pc-muted small" }, "Сверху — то, что лежит поверх. Перетаскивай строки, чтобы поменять порядок. Закреплённые элементы не двигаются мышкой."), list);
    if (!this.page.elements.length) this.panel.append(h("p", { class: "pc-muted" }, "На странице пока пусто."));
  }

  panelIssue() {
    const issue = this.issue, theme = issue.theme;
    const redrawAll = () => { this.renderCanvas(); this.renderPages(); this.renderTop(); };
    const f = (target, spec) => this.field(target, spec, () => { redrawAll(); });
    const themeGrid = h("div", { class: "pc-theme-grid" });
    for (const t of themesFor(this.tool.id)) {
      themeGrid.append(h("button", { type: "button", class: "pc-theme-card" + (theme.id === t.id ? " on" : ""), style: `background:linear-gradient(135deg, ${t.colors.bg2}, ${t.colors.bg});`, onclick: async () => {
        if (!await confirmBox(`Применить оформление «${t.name}»? Цвета, шрифты и украшения поменяются на всех страницах. Свои цвета у отдельных элементов останутся.`, "Применить")) return;
        issue.theme = { ...themeData(t), ...(theme.bgImage ? { bgImage: theme.bgImage } : {}) };
        this.commit({ pages: true });
      } }, h("span", { style: `color:${t.colors.primary}` }, t.emoji), h("b", { style: `color:${t.colors.text}` }, t.name), h("i", {}, ...["primary", "secondary", "accent"].map(k => h("em", { style: `background:${t.colors[k]}` })))));
    }
    const colorInputs = h("div", { class: "pc-grid2" });
    const colorLabels = { primary: "Основной", secondary: "Второй", accent: "Акцент", text: "Текст", muted: "Приглушённый", surface: "Плашки", bg: "Фон 1", bg2: "Фон 2" };
    for (const [key, label] of Object.entries(colorLabels)) {
      const input = h("input", { type: "color", value: theme.colors[key] });
      input.addEventListener("input", () => { theme.colors[key] = input.value; clearTimeout(this.colorTimer); this.colorTimer = setTimeout(() => this.commit({ pages: true }), 250); this.renderCanvas(); });
      colorInputs.append(h("label", { class: "pc-field color" }, h("span", {}, label), input));
    }
    const fontOptions = FONTS.map(x => [x.id, x.label]);
    const mag = this.tool.id === "magazine";
    const size = pageSize(issue);
    this.panel.append(
      h("div", { class: "pc-panel-title" }, mag ? "Оформление выпуска" : "Оформление"),
      mag ? "" : this.section("Проект",
        f(issue, { key: "title", label: "Название" }),
        this.tool.id === "rules" ? this.rulesSizeField() : h("p", { class: "pc-muted small" }, `Размер страниц: ${size.w} × ${size.h}`),
        this.tool.id === "rules" ? this.rulesSection() : null),
      !mag ? "" : this.section("Выпуск",
        f(issue, { key: "magazine", label: "Название журнала" }),
        f(issue, { key: "subtitle", label: "Подзаголовок" }),
        h("div", { class: "pc-grid2" }, f(issue, { key: "number", label: "Номер выпуска" }), f(issue, { key: "date", label: "Дата", placeholder: "02.12.2026" })),
        f(issue, { key: "title", label: "Главный заголовок (тема выпуска)" })),
      this.section("Готовые оформления", themeGrid),
      theme.bgImage?.assetId ? this.ownBackgroundSection() : "",
      this.section("Цвета", h("p", { class: "pc-muted small" }, "Меняются сразу на всех страницах."), colorInputs),
      this.section("Шрифты",
        this.field(theme.fonts, { key: "heading", label: "Заголовки", type: "select", options: fontOptions }, redrawAll),
        this.field(theme.fonts, { key: "body", label: "Обычный текст", type: "select", options: fontOptions }, redrawAll)),
      this.section("Украшения на фоне",
        this.field(theme, { key: "decor", label: "Набор", type: "select", options: DECOR_SETS.map(d => [d.id, d.label]) }, redrawAll),
        this.field(theme, { key: "watermark", label: "Водяной знак PK XD PORTAL", type: "checkbox" }, redrawAll)),
      mag ? this.rubricsSection() : ""
    );
    this.panel.querySelectorAll("select").forEach(s => s.addEventListener("change", () => setTimeout(redrawAll, 0)));
  }

  // Rules cards are rebuilt from the official text, so their size can be switched.
  rulesSizeField() {
    const issue = this.issue, size = pageSize(issue);
    const select = h("select", {}, this.tool.sizes.map(([w, hh, label]) => h("option", { value: `${w}x${hh}`, selected: w === size.w && hh === size.h }, label)));
    select.addEventListener("change", async () => {
      const [w, hh] = select.value.split("x").map(Number);
      if (!await confirmBox(`Поменять размер карточек на ${w} × ${hh}? Карточки «Наказания», «Что скрывать» и «Важно» соберутся заново под новый размер, твои правки на них пропадут. Отменить можно кнопкой ↶.`, "Поменять")) { this.renderPanel(); return; }
      issue.size = { w, h: hh };
      issue.pages = issue.pages.map(p => /^rules-(penalties|filters|important)$/.test(p.template) ? buildPage(p.template, issue) : p);
      this.selected = [];
      this.commit({ pages: true });
      this.fitZoom();
      toast("Размер поменян");
    });
    return h("label", { class: "pc-field" }, h("span", {}, "Размер карточек"), select);
  }

  rulesSection() {
    const issue = this.issue;
    const rebuild = async lang => {
      if (!await confirmBox(`Пересобрать карточки «Наказания», «Что скрывать» и «Важно» из официальных правил (${lang === "en" ? "английский" : "русский"})? Твои правки на этих трёх карточках пропадут. Отменить можно кнопкой ↶.`, "Пересобрать")) return;
      issue.lang = lang;
      if (issue.theme.id === "portal") issue.theme = { ...themeData(THEMES.rules), ...(issue.theme.bgImage ? { bgImage: issue.theme.bgImage } : {}) };
      let replaced = 0;
      issue.pages = issue.pages.map(p => /^rules-(penalties|filters|important)$/.test(p.template) ? (replaced++, buildPage(p.template, issue)) : p);
      if (!replaced) issue.pages.unshift(...["rules-penalties", "rules-filters", "rules-important"].map(id => buildPage(id, issue)));
      this.pageIndex = 0; this.selected = [];
      this.commit({ pages: true });
      toast("Карточки обновлены");
    };
    return h("div", {},
      h("p", { class: "pc-muted small" }, `Язык карточек: ${issue.lang === "en" ? "английский" : "русский"}.`),
      h("div", { class: "pc-row wrap" },
        h("button", { class: "pc-btn small", type: "button", onclick: () => rebuild("ru") }, "🇷🇺 Пересобрать на русском"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => rebuild("en") }, "🇬🇧 Rebuild in English")));
  }

  showRulesText() {
    const lang = this.issue.lang === "en" ? "en" : "ru";
    const text = window.PKXDRulesData?.formatText?.(lang) || "";
    modal(lang === "en" ? "Rules text" : "Текст правил", (body) => {
      const area = h("textarea", { class: "pc-credits", rows: 18, readonly: true });
      area.value = text;
      body.append(h("p", { class: "pc-muted" }, "Официальный текст правил. Можно вставить в пост или закреп Telegram."), area,
        h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: async () => { await copyText(text); toast("Скопировано"); } }, "Скопировать")));
    }, { wide: true });
  }

  async chromaKeyDialog(item) {
    const source = item.originalAssetId || item.portalStyle?.source.assetId || item.assetId;
    let blob = null;
    if (source) blob = (await store.getAsset(source))?.blob;
    else if (item.src) blob = await fetch(new URL(item.src, document.baseURI)).then(r => r.blob()).catch(() => null);
    if (!blob) { toast("Картинка не найдена", "error"); return; }
    const { loadBitmap, edgeColor, keyImageData } = await import("./imagefx.js");
    const bitmap = await loadBitmap(blob);
    const scale = Math.min(1, 420 / Math.max(bitmap.width, bitmap.height));
    const pw = Math.max(1, Math.round(bitmap.width * scale)), ph = Math.max(1, Math.round(bitmap.height * scale));
    const work = document.createElement("canvas"); work.width = pw; work.height = ph;
    const wctx = work.getContext("2d", { willReadFrequently: true });
    wctx.drawImage(bitmap, 0, 0, pw, ph);
    const original = wctx.getImageData(0, 0, pw, ph);
    const settings = { color: edgeColor(original.data, pw, ph), tolerance: 30, soft: 10 };
    const result = await modal("Убрать фон по цвету", (body, close) => {
      const view = h("canvas", { width: pw, height: ph, class: "pc-chroma-view" });
      const ctx = view.getContext("2d");
      const draw = () => {
        const copy = new ImageData(new Uint8ClampedArray(original.data), pw, ph);
        ctx.clearRect(0, 0, pw, ph);
        ctx.putImageData(keyImageData(copy, settings.color, settings.tolerance, settings.soft), 0, 0);
      };
      const color = h("input", { type: "color", value: settings.color });
      color.addEventListener("input", () => { settings.color = color.value; draw(); });
      view.addEventListener("click", e => {
        const r = view.getBoundingClientRect();
        const x = Math.floor((e.clientX - r.left) / r.width * pw), y = Math.floor((e.clientY - r.top) / r.height * ph);
        const i = (y * pw + x) * 4, d = original.data;
        settings.color = "#" + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, "0")).join("");
        color.value = settings.color; draw();
      });
      const range = (key, label, min, max) => {
        const input = h("input", { type: "range", min, max, value: settings[key] });
        const out = h("output", {}, settings[key]);
        input.addEventListener("input", () => { settings[key] = Number(input.value); out.textContent = input.value; draw(); });
        return h("label", { class: "pc-field" }, h("span", {}, label), h("div", { class: "pc-range" }, input, out));
      };
      body.append(
        h("p", { class: "pc-muted" }, "Убирается цвет фона, который касается краёв картинки. Такой же цвет внутри персонажа останется. Нажми на картинку, чтобы выбрать цвет пипеткой."),
        h("div", { class: "pc-chroma" }, view,
          h("div", {},
            h("label", { class: "pc-field" }, h("span", {}, "Цвет фона"), color),
            range("tolerance", "Сколько похожих оттенков убрать", 1, 90),
            range("soft", "Мягкость края", 0, 40))),
        h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: () => close(true) }, "Применить")));
      draw();
    }, { wide: true });
    if (!result) return;
    try {
      toast("Обрабатываю картинку…");
      const keyed = await chromaKey(blob, settings.color, settings.tolerance, settings.soft);
      const asset = await importImageFile(new File([keyed], "no-bg.png", { type: "image/png" }));
      await prepareAsset(asset.id);
      const styled = !!item.portalStyle;
      this.dropPortalStyle(item);
      if (!item.originalAssetId && item.assetId) item.originalAssetId = item.assetId;
      item.assetId = asset.id;
      if (styled || (this.tool.id === "avatar" && item.role === "character")) await this.applyPortalStyle(item, asset.id, !styled);
      this.commit();
      toast("Фон убран");
    } catch (err) { toast(err.message, "error"); }
  }

  rubricsSection() {
    const issue = this.issue;
    const list = h("div", { class: "pc-rubrics" });
    issue.rubrics.forEach((r, i) => {
      const emoji = h("input", { type: "text", value: r.emoji, maxlength: 4, class: "pc-emoji" });
      const name = h("input", { type: "text", value: r.name });
      const color = h("input", { type: "color", value: r.color });
      const save = () => { r.emoji = emoji.value; r.name = name.value; r.color = color.value; clearTimeout(this.fieldTimer); this.fieldTimer = setTimeout(() => this.commit({ pages: true }), 400); };
      [emoji, name, color].forEach(x => x.addEventListener("input", save));
      list.append(h("div", { class: "pc-rubric-row" }, emoji, name, color,
        h("button", { type: "button", class: "pc-icon-btn", title: "Удалить рубрику", onclick: async () => {
          const used = issue.pages.filter(p => p.rubricId === r.id).length;
          if (!await confirmBox(`Удалить рубрику «${r.name}»?${used ? ` Она стоит на ${used} стр., там рубрика просто исчезнет.` : ""}`, "Удалить", true)) return;
          issue.rubrics.splice(i, 1);
          issue.pages.forEach(p => { if (p.rubricId === r.id) p.rubricId = null; });
          this.commit({ pages: true });
        } }, "✕")));
    });
    return this.section("Рубрики",
      list,
      h("div", { class: "pc-row wrap" },
        h("button", { class: "pc-btn small", type: "button", onclick: () => { issue.rubrics.push({ id: uid("rub_"), emoji: "⭐", name: "Новая рубрика", color: "#ffffff" }); this.commit({ pages: true }); } }, "＋ Рубрика"),
        h("button", { class: "pc-btn small", type: "button", title: "Новые выпуски будут создаваться с этими рубриками", onclick: async () => { await store.setMeta("rubrics", clone(issue.rubrics)); toast("Рубрики сохранены для новых выпусков"); } }, "Сделать стандартными"),
        h("button", { class: "pc-btn small ghost", type: "button", onclick: async () => {
          if (!await confirmBox("Вернуть 7 стандартных рубрик в этом выпуске?", "Вернуть")) return;
          const ids = new Set(DEFAULT_RUBRICS.map(r => r.id));
          issue.rubrics = [...clone(DEFAULT_RUBRICS), ...issue.rubrics.filter(r => !ids.has(r.id))];
          this.commit({ pages: true });
        } }, "Вернуть стандартные")));
  }

  /* ------------------------------------------------------------------ preview & export */
  preview() {
    this.finishTextEdit();
    let index = this.pageIndex;
    const host = h("div", { class: "pc-preview-page" });
    const counter = h("span", {});
    const show = () => {
      host.innerHTML = "";
      const scale = Math.min((innerWidth - 160) / this.W, (innerHeight - 110) / this.H);
      host.append(scaledPage(renderPage(this.issue, index, "view"), Math.round(this.W * scale)));
      counter.textContent = `${index + 1} / ${this.issue.pages.length}`;
    };
    const go = d => { index = Math.max(0, Math.min(this.issue.pages.length - 1, index + d)); show(); };
    const overlay = h("div", { class: "pc-preview", tabindex: "-1" },
      h("div", { class: "pc-preview-bar" }, h("b", {}, `${this.issue.magazine} № ${this.issue.number}`), counter, h("span", { class: "pc-fill" }), h("button", { class: "pc-btn", type: "button", onclick: () => closePreview() }, "✕ Закрыть (Esc)")),
      h("button", { class: "pc-preview-nav prev", type: "button", "aria-label": "Назад", onclick: () => go(-1) }, "‹"),
      host,
      h("button", { class: "pc-preview-nav next", type: "button", "aria-label": "Вперёд", onclick: () => go(1) }, "›"));
    const key = e => {
      if (e.key === "Escape") closePreview();
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); }
      e.stopPropagation();
    };
    const closePreview = () => { overlay.remove(); window.removeEventListener("keydown", key, true); this.goPage(index); };
    window.addEventListener("keydown", key, true);
    document.body.append(overlay);
    show();
    overlay.focus();
  }

  async busy(label, fn) {
    const box = h("div", { class: "pc-busy" }, h("div", {}, h("div", { class: "pc-spinner" }), h("p", {}, label)));
    document.body.append(box);
    try { return await fn(text => { box.querySelector("p").textContent = text; }); }
    catch (err) { console.error(err); toast(err.message || String(err), "error"); }
    finally { box.remove(); }
  }

  async exportCurrent() {
    $$(".pc-dropdown.open").forEach(d => d.classList.remove("open"));
    this.finishTextEdit();
    // a page with a video is saved as a video card
    if (hasVideo(this.page) && canRecordVideo()) return this.exportPageVideo();
    await this.busy("Готовлю картинку…", async () => {
      const blob = await renderPagePng(this.issue, this.pageIndex);
      download(blob, pageFileName(this.issue, this.pageIndex));
      toast("Страница сохранена");
    });
  }

  async exportZip() {
    $$(".pc-dropdown.open").forEach(d => d.classList.remove("open"));
    this.finishTextEdit();
    const videos = this.issue.pages.filter(hasVideo).length;
    if (!videos) {
      await this.busy("Готовлю страницы…", async progress => {
        const zip = await exportIssueZip(this.issue, (i, n) => progress(i < n ? `Страница ${i + 1} из ${n}…` : "Собираю архив…"));
        download(zip, issueBaseName(this.issue) + ".zip");
        toast(`Готово: страниц ${this.issue.pages.length} и список авторов`);
      });
      return;
    }
    if (!canRecordVideo()) toast("Этот браузер не умеет записывать видео, поэтому картинки и видео сохранятся отдельно. Для готовых карточек с видео открой сайт в Chrome или Edge.", "error");
    const stop = new AbortController();
    const { label, bar, close } = this.recordBox(stop);
    try {
      const zip = await exportIssueZip(this.issue, (i, n) => { label.textContent = i < n ? `Страница ${i + 1} из ${n}…` : "Записываю страницы с видео…"; }, {
        signal: stop.signal,
        onRecord: (i, t, total, note) => { label.textContent = `Страница ${i + 1}: ` + (note || `записываю видео ${Math.floor(t)} из ${Math.ceil(total)} сек…`); bar.value = Math.round(100 * t / total); }
      });
      download(zip, issueBaseName(this.issue) + ".zip");
      toast(`Готово: страницы с видео сохранены как видео (${videos}), остальные картинками`);
    } catch (err) {
      if (!stop.signal.aborted) { console.error(err); toast(err.message || String(err), "error"); }
    } finally { close(); }
  }

  recordBox(stop) {
    const label = h("p", {}, "Готовлю страницу…");
    const bar = h("progress", { max: 100, value: 0, style: "width:100%" });
    const box = h("div", { class: "pc-busy" }, h("div", {},
      h("div", { class: "pc-spinner" }), label, bar,
      h("small", { class: "pc-muted" }, "Это займёт в 2–4 раза дольше самого ролика. Не закрывай и не сворачивай вкладку."),
      h("div", { class: "pc-row end" }, h("button", { class: "pc-btn small", type: "button", onclick: () => stop.abort() }, "Остановить"))));
    document.body.append(box);
    return { label, bar, close: () => box.remove() };
  }

  showCredits() {
    $$(".pc-dropdown.open").forEach(d => d.classList.remove("open"));
    const text = creditsText(this.issue);
    modal("Авторы и ссылки", (body) => {
      const area = h("textarea", { rows: 16, class: "pc-credits" });
      area.value = text;
      body.append(h("p", { class: "pc-muted" }, "Собрано из элементов «Автор» и «Ссылка» на всех страницах. Можно вставить в пост Telegram."), area,
        h("div", { class: "pc-row end" },
          h("button", { class: "pc-btn", type: "button", onclick: () => download(new Blob([area.value], { type: "text/plain;charset=utf-8" }), issueBaseName(this.issue) + "-avtory.txt") }, "⬇ Скачать .txt"),
          h("button", { class: "pc-btn primary", type: "button", onclick: async () => { await copyText(area.value); toast("Скопировано"); } }, "📋 Копировать")));
    }, { wide: true });
  }

  async exportProjectFile() {
    $$(".pc-dropdown.open").forEach(d => d.classList.remove("open"));
    await this.saveNow();
    await this.busy("Собираю файл проекта…", async () => {
      const file = await exportPackage(this.issue);
      download(file, issueBaseName(this.issue) + ".pkxdp");
      toast("Файл проекта сохранён. Его можно открыть кнопкой «Импорт» на любом компьютере.");
    });
  }

  // used by works.js
  async placeWork(work) { await placeWork(this, work); }
}

function decorPreview(id, issue) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${DECOR[id].svg.replace(/%C%/g, issue.theme.colors.primary)}</svg>`)}`;
}

export { Editor };
