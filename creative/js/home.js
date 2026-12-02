// PORTAL CREATIVE home: list of issues, create / duplicate / delete / base a new issue on an old one.
import { THEMES, DEFAULT_RUBRICS, newIssue, clone, today, migrateIssue } from "./model.js";
import { buildPage } from "./templates.js";
import { renderPage, prepareAssets } from "./render.js";
import { store, uid } from "./store.js";
import { importProject } from "./export.js";
import { $, h, toast, modal, confirmBox, pickFile, formatTime, formatBytes, scaledPage } from "./ui.js";

export async function renderHome(root, { openIssue }) {
  root.className = "pc-home";
  root.innerHTML = "";
  const issues = (await store.listIssues()).map(migrateIssue);
  const filter = sessionStorage.getItem("pc-home-filter") || "all";
  const shown = issues.filter(i => filter === "all" || i.status === filter);
  const nextNumber = issues.reduce((max, i) => Math.max(max, parseInt(i.number, 10) || 0), 0) + 1;
  const refresh = () => renderHome(root, { openIssue });

  const create = async (base = null) => {
    const data = await newIssueDialog(issues, nextNumber, base);
    if (!data) return;
    const issue = await createIssue(data, issues);
    openIssue(issue.id);
  };

  const header = h("header", { class: "pc-home-head" },
    h("a", { class: "pc-btn ghost", href: "index.html" }, "← На главную Портала"),
    h("div", { class: "pc-home-brand" }, h("span", { class: "pc-logo" }, "PORTAL ", h("b", {}, "CREATIVE")), h("small", {}, "Творческий Портал · конструктор выпусков")),
    h("span", { class: "pc-fill" }),
    h("button", { class: "pc-btn", type: "button", onclick: async () => {
      const file = await pickFile(".zip,application/zip");
      if (!file) return;
      try { const issue = await importProject(file); toast(`Выпуск № ${issue.number} импортирован`); refresh(); }
      catch (err) { toast(err.message, "error"); }
    } }, "⬆ Импорт проекта"),
    h("button", { class: "pc-btn primary", type: "button", onclick: () => create() }, "＋ Новый выпуск"));

  const tab = (id, label, count) => h("button", { type: "button", class: filter === id ? "active" : "", onclick: () => { sessionStorage.setItem("pc-home-filter", id); refresh(); } }, `${label} · ${count}`);
  const tabs = h("div", { class: "pc-subtabs" },
    tab("all", "Все", issues.length), tab("draft", "Черновики", issues.filter(i => i.status !== "published").length), tab("published", "Опубликованные", issues.filter(i => i.status === "published").length));

  const grid = h("div", { class: "pc-issue-grid" });
  await Promise.all(shown.map(prepareAssets));
  for (const issue of shown) {
    const cover = issue.pages.length ? scaledPage(renderPage(issue, 0, "view"), 216) : h("div", { class: "pc-thumb empty" }, "Нет страниц");
    const action = (label, fn, cls = "") => h("button", { class: "pc-btn small " + cls, type: "button", onclick: e => { e.stopPropagation(); fn(); } }, label);
    grid.append(h("article", { class: "pc-issue-card", tabindex: "0", onclick: () => openIssue(issue.id), onkeydown: e => { if (e.key === "Enter") openIssue(issue.id); } },
      h("div", { class: "pc-issue-cover" }, cover, h("span", { class: "pc-status " + (issue.status === "published" ? "pub" : "draft") }, issue.status === "published" ? "Опубликован" : "Черновик")),
      h("div", { class: "pc-issue-info" },
        h("b", {}, `№ ${issue.number} · ${issue.date}`),
        h("span", {}, issue.title || "Без заголовка"),
        h("small", { class: "pc-muted" }, `${issue.pages.length} стр. · ${(THEMES[issue.theme.id] || {}).name || "своё оформление"} · изменён ${formatTime(issue.updatedAt)}`)),
      h("div", { class: "pc-issue-actions" },
        action("Открыть", () => openIssue(issue.id), "primary"),
        action("⧉ Дубль", async () => {
          const copy = clone(issue);
          Object.assign(copy, { id: uid("issue_"), title: (issue.title || "Выпуск") + " (копия)", status: "draft", createdAt: Date.now(), updatedAt: Date.now() });
          await store.putIssue(copy); toast("Копия создана"); refresh();
        }),
        action("На основе →", () => create(issue)),
        action(issue.status === "published" ? "В черновики" : "✓ Опубликован", async () => { issue.status = issue.status === "published" ? "draft" : "published"; issue.updatedAt = Date.now(); await store.putIssue(issue); refresh(); }),
        action("🗑", async () => {
          if (!await confirmBox(`Удалить выпуск № ${issue.number}${issue.title ? " «" + issue.title + "»" : ""}? Это нельзя отменить. Если сомневаешься, сначала скачай файл проекта в редакторе.`, "Удалить навсегда", true)) return;
          await store.deleteIssue(issue.id);
          await store.collectGarbage();
          toast("Выпуск удалён"); refresh();
        }, "danger"))));
  }

  const usage = await store.usage();
  root.append(header,
    h("section", { class: "pc-home-intro" },
      h("h1", {}, "Выпуски журнала"),
      h("p", {}, "Собирай выпуски PORTAL CREATIVE из работ участников: обложка, рубрики, галереи, эдиты, стройки и рофлы. Всё сохраняется само в этом браузере. Для надёжности и чтобы работать с другого компьютера, скачивай «Файл проекта» в меню «Экспорт».")),
    tabs,
    shown.length ? grid : h("div", { class: "pc-empty" }, h("p", {}, issues.length ? "Здесь пока пусто." : "Ещё нет ни одного выпуска."), h("button", { class: "pc-btn primary", type: "button", onclick: () => create() }, "＋ Создать первый выпуск")),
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
