// PORTAL CREATIVE home: list of issues, create / duplicate / delete / base a new issue on an old one.
import { THEMES, DEFAULT_RUBRICS, newIssue, clone, today, migrateIssue } from "./model.js";
import { currentTool, TOOLS } from "./tools.js";
import { buildPage } from "./templates.js";
import { renderPage, prepareAssets } from "./render.js";
import { store, uid } from "./store.js";
import { importProject } from "./export.js";
import { $, h, toast, modal, confirmBox, pickFile, formatTime, formatBytes, scaledPage } from "./ui.js";

export async function renderHome(root, { openIssue }) {
  root.className = "pc-home";
  root.innerHTML = "";
  const tool = currentTool();
  const all = (await store.listIssues()).map(migrateIssue);
  const issues = all.filter(i => i.tool === tool.id);
  document.title = `${tool.name} — PK XD PORTAL`;
  const filter = sessionStorage.getItem("pc-home-filter") || "all";
  const shown = issues.filter(i => filter === "all" || i.status === filter);
  const nextNumber = issues.reduce((max, i) => Math.max(max, parseInt(i.number, 10) || 0), 0) + 1;
  const refresh = () => renderHome(root, { openIssue });

  const create = async (base = null) => {
    const data = tool.id === "magazine" ? await newIssueDialog(issues, nextNumber, base) : await newToolDialog(tool, base);
    if (!data) return;
    const issue = tool.id === "magazine" ? await createIssue(data, issues) : await createToolIssue(tool, data, base);
    openIssue(issue.id);
  };

  const header = h("header", { class: "pc-home-head" },
    h("a", { class: "pc-btn ghost", href: "index.html" }, "← Все инструменты"),
    h("img", { class: "pc-home-badge", src: "assets/portal-badge.png", alt: "" }),
    h("div", { class: "pc-home-brand" }, tool.id === "magazine" ? h("span", { class: "pc-logo" }, "PORTAL ", h("b", {}, "CREATIVE")) : h("span", { class: "pc-logo" }, tool.name.toUpperCase()), h("small", {}, tool.subtitle)),
    h("nav", { class: "pc-tool-switch" }, Object.values(TOOLS).map(t => h("a", { href: t.id === "magazine" ? "creative.html" : `creative.html?tool=${t.id}`, class: t.id === tool.id ? "active" : "" }, `${t.icon} ${t.name === "PORTAL CREATIVE" ? "Журнал" : t.name}`))),
    h("span", { class: "pc-fill" }),
    h("button", { class: "pc-btn", type: "button", onclick: async () => {
      const file = await pickFile(".zip,application/zip");
      if (!file) return;
      try {
        const issue = await importProject(file);
        if (issue.tool !== tool.id) { toast(`Проект открыт в разделе «${TOOLS[issue.tool]?.name || "Журнал"}»`); location.assign(issue.tool === "magazine" ? "creative.html" : `creative.html?tool=${issue.tool}`); return; }
        toast(tool.id === "magazine" ? `Выпуск № ${issue.number} импортирован` : "Проект импортирован"); refresh();
      }
      catch (err) { toast(err.message, "error"); }
    } }, "⬆ Импорт проекта"),
    h("button", { class: "pc-btn primary", type: "button", onclick: () => create() }, "＋ " + tool.newLabel));

  const tab = (id, label, count) => h("button", { type: "button", class: filter === id ? "active" : "", onclick: () => { sessionStorage.setItem("pc-home-filter", id); refresh(); } }, `${label} · ${count}`);
  const tabs = h("div", { class: "pc-subtabs" },
    tab("all", "Все", issues.length), tab("draft", "Черновики", issues.filter(i => i.status !== "published").length), tab("published", "Опубликованные", issues.filter(i => i.status === "published").length));

  const grid = h("div", { class: "pc-issue-grid" });
  await Promise.all(shown.map(prepareAssets));
  for (const issue of shown) {
    const cover = issue.pages.length ? scaledPage(renderPage(issue, 0, "view"), 216) : h("div", { class: "pc-thumb empty" }, "Нет страниц");
    const info = tool.id === "magazine"
      ? [h("b", {}, `№ ${issue.number} · ${issue.date}`), h("span", {}, issue.title || "Без заголовка")]
      : [h("b", {}, issue.title || "Без названия"), h("span", {}, `${issue.size.w} × ${issue.size.h}${issue.tool === "rules" ? (issue.lang === "en" ? " · English" : " · русский") : ""}`)];
    const action = (label, fn, cls = "") => h("button", { class: "pc-btn small " + cls, type: "button", onclick: e => { e.stopPropagation(); fn(); } }, label);
    grid.append(h("article", { class: "pc-issue-card", tabindex: "0", onclick: () => openIssue(issue.id), onkeydown: e => { if (e.key === "Enter") openIssue(issue.id); } },
      h("div", { class: "pc-issue-cover" }, cover, h("span", { class: "pc-status " + (issue.status === "published" ? "pub" : "draft") }, issue.status === "published" ? "Опубликован" : "Черновик")),
      h("div", { class: "pc-issue-info" },
        ...info,
        h("small", { class: "pc-muted" }, `${issue.pages.length} стр. · ${(THEMES[issue.theme.id] || {}).name || "своё оформление"} · изменён ${formatTime(issue.updatedAt)}`)),
      h("div", { class: "pc-issue-actions" },
        action("Открыть", () => openIssue(issue.id), "primary"),
        action("⧉ Дубль", async () => {
          const copy = clone(issue);
          Object.assign(copy, { id: uid("issue_"), title: (issue.title || "Выпуск") + " (копия)", status: "draft", createdAt: Date.now(), updatedAt: Date.now() });
          await store.putIssue(copy); toast("Копия создана"); refresh();
        }),
        tool.id === "magazine" ? action("На основе →", () => create(issue)) : null,
        action(issue.status === "published" ? "В черновики" : "✓ Опубликован", async () => { issue.status = issue.status === "published" ? "draft" : "published"; issue.updatedAt = Date.now(); await store.putIssue(issue); refresh(); }),
        action("🗑", async () => {
          const what = tool.id === "magazine" ? `выпуск № ${issue.number}${issue.title ? " «" + issue.title + "»" : ""}` : `«${issue.title || "Без названия"}»`;
          if (!await confirmBox(`Удалить ${what}? Это нельзя отменить. Если сомневаешься, сначала скачай файл проекта в редакторе.`, "Удалить навсегда", true)) return;
          await store.deleteIssue(issue.id);
          await store.collectGarbage();
          toast("Выпуск удалён"); refresh();
        }, "danger"))));
  }

  const usage = await store.usage();
  root.append(header,
    h("section", { class: "pc-home-intro" },
      h("h1", {}, tool.homeTitle),
      h("p", {}, tool.intro + " Всё сохраняется само в этом браузере. Для надёжности и чтобы работать с другого компьютера, скачивай «Файл проекта» в меню «Экспорт».")),
    tabs,
    shown.length ? grid : h("div", { class: "pc-empty" }, h("p", {}, issues.length ? "Здесь пока пусто." : tool.empty), h("button", { class: "pc-btn primary", type: "button", onclick: () => create() }, "＋ " + tool.newLabel)),
    h("footer", { class: "pc-home-foot pc-muted" }, usage ? `Занято в браузере: ${formatBytes(usage.usage)} из ${formatBytes(usage.quota)}` : ""));
  store.persist();
}

function newIssueDialog(issues, nextNumber, base) {
  return modal(base ? `Новый выпуск на основе № ${base.number}` : "Новый выпуск", (body, close) => {
    let themeId = base ? null : "standard";
    const number = h("input", { type: "text", value: String(nextNumber) });
    const date = h("input", { type: "text", value: today() });
    const title = h("input", { type: "text", placeholder: "Например: Зимние постройки" });
    const baseSelect = h("select", {}, h("option", { value: "" }, "С нуля"), issues.map(i => h("option", { value: i.id, selected: base && i.id === base.id }, `№ ${i.number} · ${i.title || i.date}`)));
    const keepPages = h("select", {},
      h("option", { value: "design" }, "Только оформление (цвета, шрифты, рубрики, обложка и финал)"),
      h("option", { value: "structure" }, "Оформление и все страницы, но без картинок и авторов"));
    const themes = h("div", { class: "pc-theme-grid" });
    const drawThemes = () => {
      themes.innerHTML = "";
      if (baseSelect.value) { themes.append(h("p", { class: "pc-muted" }, "Оформление возьмётся из выбранного выпуска. Поменять можно потом во вкладке «Оформление».")); return; }
      for (const t of Object.values(THEMES)) themes.append(h("button", { type: "button", class: "pc-theme-card" + (themeId === t.id ? " on" : ""), style: `background:linear-gradient(135deg, ${t.colors.bg2}, ${t.colors.bg});`, onclick: () => { themeId = t.id; drawThemes(); } },
        h("span", { style: `color:${t.colors.primary}` }, t.emoji), h("b", { style: `color:${t.colors.text}` }, t.name), h("i", {}, ...["primary", "secondary", "accent"].map(k => h("em", { style: `background:${t.colors[k]}` })))));
    };
    baseSelect.addEventListener("change", () => { if (!baseSelect.value && !themeId) themeId = "standard"; drawThemes(); keepRow.hidden = !baseSelect.value; });
    const row = (label, input) => h("label", { class: "pc-field" }, h("span", {}, label), input);
    const keepRow = row("Что взять из прошлого выпуска", keepPages);
    keepRow.hidden = !base;
    drawThemes();
    body.append(
      h("div", { class: "pc-grid3" }, row("Номер", number), row("Дата", date), row("Заголовок выпуска", title)),
      row("Основа", baseSelect), keepRow,
      h("h3", {}, "Оформление"), themes,
      h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: () => close({
        number: number.value.trim() || String(nextNumber), date: date.value.trim() || today(), title: title.value.trim(), themeId: themeId || "standard", baseId: baseSelect.value || null, keep: keepPages.value
      }) }, "Создать выпуск")));
  }, { wide: true });
}

async function createIssue(data, issues) {
  const rubrics = await store.getMeta("rubrics", DEFAULT_RUBRICS);
  const base = data.baseId ? issues.find(i => i.id === data.baseId) : null;
  const issue = newIssue({ number: data.number, title: data.title, themeId: data.themeId, rubrics: base ? base.rubrics : rubrics });
  issue.date = data.date;
  if (base) {
    issue.theme = clone(base.theme);
    issue.magazine = base.magazine;
    issue.subtitle = base.subtitle;
    issue.basedOn = base.id;
    let pages = clone(base.pages);
    if (data.keep === "design") pages = pages.filter(p => ["cover", "toc", "final"].includes(p.template));
    for (const page of pages) {
      page.id = uid("page_");
      for (const item of page.elements) {
        item.id = uid("el_");
        // keep decorations and backgrounds, clear the community content
        if (item.type === "image" && (item.slot || page.template === "cover")) item.assetId = null;
        if (item.type === "credit") Object.assign(item, { nick: "", gameId: "", link: "" });
        if (item.type === "link" && item.slot) item.url = "";
      }
    }
    issue.pages = pages.length ? pages : [buildPage("cover"), buildPage("toc"), buildPage("final")];
  } else {
    issue.pages = [buildPage("cover"), buildPage("toc"), buildPage("final")];
  }
  await store.putIssue(issue);
  return issue;
}

/* ---------- rules, chests and avatars ---------- */
function newToolDialog(tool) {
  return modal(tool.newLabel, (body, close) => {
    let themeId = tool.theme;
    const title = h("input", { type: "text", value: tool.id === "rules" ? "Правила чатов" : tool.id === "chests" ? "Сундуки" : "Аватарка", maxlength: 60 });
    const size = tool.sizes ? h("select", {}, tool.sizes.map(([w, hh, label]) => h("option", { value: `${w}x${hh}` }, label))) : null;
    const lang = tool.features.language ? h("select", {}, h("option", { value: "ru" }, "Русский"), h("option", { value: "en" }, "English")) : null;
    const row = (label, input) => h("label", { class: "pc-field" }, h("span", {}, label), input);
    const themes = h("div", { class: "pc-theme-grid" });
    const drawThemes = () => {
      themes.innerHTML = "";
      for (const t of Object.values(THEMES)) themes.append(h("button", { type: "button", class: "pc-theme-card" + (themeId === t.id ? " on" : ""), style: `background:linear-gradient(135deg, ${t.colors.bg2}, ${t.colors.bg});`, onclick: () => { themeId = t.id; drawThemes(); } },
        h("span", { style: `color:${t.colors.primary}` }, t.emoji), h("b", { style: `color:${t.colors.text}` }, t.name), h("i", {}, ...["primary", "secondary", "accent"].map(k => h("em", { style: `background:${t.colors[k]}` })))));
    };
    drawThemes();
    body.append(
      row("Название", title),
      size ? row("Размер карточек", size) : null,
      lang ? row("Язык правил", lang) : null,
      h("h3", {}, "Оформление"), themes,
      h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: () => {
        const [w, hh] = size ? size.value.split("x").map(Number) : [tool.size.w, tool.size.h];
        close({ title: title.value.trim(), themeId, size: { w, h: hh }, lang: lang ? lang.value : "ru" });
      } }, "Создать")));
  }, { wide: true });
}

async function createToolIssue(tool, data) {
  const issue = newIssue({ title: data.title || tool.name, themeId: data.themeId, tool: tool.id, size: data.size, rubrics: [] });
  issue.magazine = "PK XD PORTAL";
  issue.subtitle = "";
  issue.lang = data.lang;
  issue.pages = (tool.firstPages || ["blank"]).map(id => buildPage(id, issue));
  await store.putIssue(issue);
  return issue;
}
