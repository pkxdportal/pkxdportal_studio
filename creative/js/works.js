// Community works ("Работы"): a shared inbox of submitted works that editors place into issues.
// Today works are added by hand or imported from a JSON file.
// Later the Pixie bot can deliver the same JSON (see creative/README.md), and nothing else changes.
import { el } from "./model.js";
import { store, uid, importImageFile, assetUrl } from "./store.js";
import { prepareAsset } from "./render.js";
import { h, toast, modal, confirmBox, pickFile } from "./ui.js";

export const WORK_SCHEMA = {
  kind: "portal-creative-works",
  example: { works: [{ nick: "@nickname", gameId: "12345678", rubric: "arts", title: "Название", description: "Описание", link: "https://t.me/...", image: "data:image/png;base64,... или https://..." }] }
};

function workForm(rubrics, work = {}) {
  return modal(work.id ? "Изменить работу" : "Новая работа", (body, close) => {
    let file = null;
    const preview = h("div", { class: "pc-work-preview" }, work.assetId ? "Картинка уже загружена" : "Картинка не выбрана");
    if (work.assetId) assetUrl(work.assetId).then(url => { if (url) preview.style.backgroundImage = `url('${url}')`; preview.textContent = ""; });
    const fields = {
      nick: h("input", { type: "text", value: work.nick || "", placeholder: "@nickname" }),
      gameId: h("input", { type: "text", value: work.gameId || "", placeholder: "12345678" }),
      rubric: h("select", {}, h("option", { value: "" }, "Без рубрики"), rubrics.map(r => h("option", { value: r.id, selected: r.id === work.rubric }, `${r.emoji} ${r.name}`))),
      title: h("input", { type: "text", value: work.title || "" }),
      description: h("textarea", { rows: 3 }),
      link: h("input", { type: "text", value: work.link || "", placeholder: "Ссылка на эдит, видео или пак" })
    };
    fields.description.value = work.description || "";
    const row = (label, input) => h("label", { class: "pc-field" }, h("span", {}, label), input);
    body.append(
      h("div", { class: "pc-work-form" },
        h("div", {}, preview, h("button", { class: "pc-btn small", type: "button", onclick: async () => {
          const picked = await pickFile("image/*");
          if (!picked) return;
          file = picked;
          preview.textContent = "";
          preview.style.backgroundImage = `url('${URL.createObjectURL(picked)}')`;
        } }, "Выбрать картинку")),
        h("div", {}, row("Никнейм автора", fields.nick), row("Игровой ID", fields.gameId), row("Рубрика", fields.rubric), row("Название работы", fields.title), row("Описание", fields.description), row("Ссылка", fields.link))),
      h("div", { class: "pc-row end" }, h("button", { class: "pc-btn primary", type: "button", onclick: () => close({
        file, nick: fields.nick.value.trim(), gameId: fields.gameId.value.trim(), rubric: fields.rubric.value, title: fields.title.value.trim(), description: fields.description.value.trim(), link: fields.link.value.trim()
      }) }, "Сохранить")));
  }, { wide: true });
}

export async function worksPanel(editor, panel) {
  const works = (await store.listWorks()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  if (editor.rightTab !== "works") return;
  panel.innerHTML = "";
  const rubrics = editor.issue.rubrics;
  const filter = editor.worksFilter || "new";
  const shown = works.filter(w => filter === "all" || (filter === "new" ? w.status !== "used" : w.status === "used"));
  const list = h("div", { class: "pc-works" });
  for (const work of shown) {
    const rubric = rubrics.find(r => r.id === work.rubric);
    const thumb = h("div", { class: "pc-work-thumb" });
    if (work.assetId) assetUrl(work.assetId).then(url => { if (url) thumb.style.backgroundImage = `url('${url}')`; });
    list.append(h("div", { class: "pc-work" + (work.status === "used" ? " used" : "") },
      thumb,
      h("div", { class: "pc-work-info" },
        h("b", {}, work.title || "Без названия"),
        h("small", {}, [work.nick, work.gameId ? "ID " + work.gameId : ""].filter(Boolean).join(" · ") || "автор не указан"),
        rubric ? h("i", { style: `background:${rubric.color}` }, `${rubric.emoji} ${rubric.name}`) : null,
        work.source === "pixie" ? h("i", { class: "pixie" }, "от Пикси") : null),
      h("div", { class: "pc-work-actions" },
        h("button", { class: "pc-btn small primary", type: "button", title: "Поставить в свободное место на текущей странице", onclick: () => editor.placeWork(work) }, "На страницу"),
        h("button", { class: "pc-btn small ghost", type: "button", onclick: async () => {
          const data = await workForm(rubrics, work);
          if (!data) return;
          await saveWork(work, data);
          editor.renderPanel();
        } }, "✎"),
        h("button", { class: "pc-btn small ghost", type: "button", title: "Удалить из списка", onclick: async () => {
          if (!await confirmBox("Удалить работу из списка? На уже готовых страницах она останется.", "Удалить", true)) return;
          await store.deleteWork(work.id);
          editor.renderPanel();
        } }, "🗑"))));
  }
  const tab = (id, label) => h("button", { type: "button", class: filter === id ? "active" : "", onclick: () => { editor.worksFilter = id; editor.renderPanel(); } }, label);
  panel.append(
    h("div", { class: "pc-panel-title" }, "Работы участников"),
    h("p", { class: "pc-muted small" }, "Собирай сюда присланные работы: картинка, ник, ID, ссылка. Кнопка «На страницу» сама поставит работу в свободную рамку текущей страницы и подпишет автора."),
    h("div", { class: "pc-row wrap" },
      h("button", { class: "pc-btn small primary", type: "button", onclick: async () => {
        const data = await workForm(rubrics, { rubric: editor.page?.rubricId || "" });
        if (!data) return;
        await saveWork({ id: uid("work_"), status: "new", source: "manual", createdAt: Date.now() }, data);
        editor.renderPanel();
      } }, "＋ Добавить работу"),
      h("button", { class: "pc-btn small", type: "button", onclick: async () => { await importWorks(); editor.renderPanel(); } }, "Импорт (JSON)")),
    h("div", { class: "pc-subtabs" }, tab("new", "Новые"), tab("used", "Использованные"), tab("all", "Все")),
    shown.length ? list : h("p", { class: "pc-muted" }, filter === "new" ? "Новых работ нет." : "Пусто.")
  );
}

async function saveWork(work, data) {
  const { file, ...rest } = data;
  Object.assign(work, rest);
  if (file) work.assetId = (await importImageFile(file)).id;
  await store.putWork(work);
}

// JSON import: { "works": [ { nick, gameId, rubric, title, description, link, image } ] }
// "image" may be a data: URL or an https URL that allows downloads (CORS).
async function importWorks() {
  const file = await pickFile("application/json,.json");
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const list = Array.isArray(data) ? data : data.works;
    if (!Array.isArray(list)) throw new Error("В файле нет списка works.");
    let ok = 0, noImage = 0;
    for (const raw of list) {
      const work = { id: uid("work_"), status: "new", source: raw.source || "import", createdAt: Date.now(), externalId: raw.id || null,
        nick: String(raw.nick || ""), gameId: String(raw.gameId || ""), rubric: String(raw.rubric || ""), title: String(raw.title || ""), description: String(raw.description || ""), link: String(raw.link || "") };
      if (raw.image) {
        try {
          const blob = await (await fetch(raw.image)).blob();
          work.assetId = (await importImageFile(new File([blob], "work", { type: blob.type || "image/png" }))).id;
        } catch { noImage++; }
      }
      await store.putWork(work);
      ok++;
    }
    toast(`Добавлено работ: ${ok}${noImage ? `, без картинки: ${noImage}` : ""}`);
  } catch (err) { toast("Не удалось импортировать: " + err.message, "error"); }
}

// Puts a work into the first free slot of the current page (image + author + title + text + link).
export async function placeWork(editor, work) {
  const page = editor.page;
  if (!page) return;
  const slots = [...new Set(page.elements.filter(e => e.slot).map(e => e.slot))].sort((a, b) => a - b);
  const free = slots.find(slot => page.elements.some(e => e.slot === slot && e.type === "image" && !e.assetId)) ?? slots.find(slot => !page.elements.some(e => e.slot === slot && e.type === "credit" && e.nick));
  if (work.assetId) await prepareAsset(work.assetId);
  const created = [];
  if (free !== undefined) {
    const items = page.elements.filter(e => e.slot === free);
    const image = items.find(e => e.type === "image" && !e.assetId) || items.find(e => e.type === "image");
    if (image && work.assetId) Object.assign(image, { assetId: work.assetId, posX: 50, posY: 50, zoom: 1 });
    for (const item of items) {
      if (item.type === "credit") Object.assign(item, { nick: work.nick || item.nick, gameId: work.gameId || "", link: work.link || "" });
      if (item.type === "link" && work.link) item.url = work.link;
      if (item.type === "text" && item.role === "title" && work.title) item.text = work.title;
      if (item.type === "text" && item.role === "description" && work.description) item.text = work.description;
    }
    created.push(...items.map(i => i.id));
  } else {
    const image = el("image", { assetId: work.assetId || null, x: 190, y: 300, w: 700, h: 700, name: work.title || "Работа" });
    const credit = el("credit", { nick: work.nick || "", gameId: work.gameId || "", link: work.link || "", x: 190, y: 1020, w: 520, h: 64 });
    page.elements.push(image, credit);
    created.push(image.id, credit.id);
    toast("Свободной рамки нет: работа добавлена поверх страницы");
  }
  if (!page.rubricId && work.rubric) page.rubricId = work.rubric;
  work.status = "used";
  work.usedIn = { issueId: editor.issue.id, pageId: page.id, at: Date.now() };
  await store.putWork(work);
  editor.selected = created;
  editor.commit({ pages: true });
  if (free !== undefined) toast("Работа поставлена на страницу");
}
