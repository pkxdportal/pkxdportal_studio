// The AI Bridge page: how it works, instructions for every builder, the glossary and one import for all files.
import { h } from "../creative/js/ui.js";
import { aiTypes } from "./registry.js";
import { downloadInstructions, copyInstructions, showExample, importFlow, pasteDialog, pickAndImport } from "./ui.js";
import { glossaryPanel } from "./glossary-ui.js";
import { db } from "./storage.js";
import { FORMAT, FORMAT_VERSION } from "./format.js";
import { BUILT_IN_STYLES, normalizeStyle } from "../spoiler/js/templates.js";

const root = document.getElementById("app");

async function render() {
  root.innerHTML = "";
  const styles = [...BUILT_IN_STYLES.map(normalizeStyle), ...(await db.getMeta("spoilerStyles", [])).map(normalizeStyle)];
  const defaultStyle = await db.getMeta("spoilerDefaultStyle", "classic");

  const types = h("div", { class: "ab-types" });
  for (const type of aiTypes()) {
    let styleSelect = null;
    if (type.id === "spoiler") styleSelect = h("select", { class: "sp-style-select", title: "Инструкции учтут пожелания этого шаблона" }, styles.map(s => h("option", { value: s.id, selected: s.id === defaultStyle }, s.name)));
    const style = () => styleSelect ? styles.find(s => s.id === styleSelect.value) : null;
    types.append(h("article", { class: "ab-type" }, h("span", {}, type.icon), h("div", {},
      h("h3", {}, type.name),
      h("p", {}, type.ai.purpose.split(". ")[0] + "."),
      styleSelect ? h("label", { class: "sp-style-label" }, "Шаблон оформления:", styleSelect) : null,
      h("div", { class: "pc-row wrap" },
        h("button", { class: "pc-btn small primary", type: "button", onclick: () => downloadInstructions(type.id, { style: style() }) }, `⬇ ${type.instructionsFile}`),
        h("button", { class: "pc-btn small", type: "button", onclick: () => copyInstructions(type.id, { style: style() }) }, "📋 Скопировать"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => showExample(type.id) }, "👀 Пример файла"),
        h("a", { class: "pc-btn small ghost", href: type.url }, "Открыть конструктор →")))));
  }

  const drop = h("div", { class: "ab-drop" },
    h("p", {}, "Перетащи сюда файл от нейросети (.json или .pkxdp) или файл проекта Studio"),
    h("div", { class: "pc-row wrap", style: "justify-content:center" },
      h("button", { class: "pc-btn primary", type: "button", onclick: () => pickAndImport() }, "⬆ Выбрать файл"),
      h("button", { class: "pc-btn", type: "button", onclick: () => pasteDialog() }, "📥 Вставить ответ ИИ")),
    h("p", { class: "ab-note" }, "Studio сама поймёт, какой это конструктор, проверит файл и откроет проект."));
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("over"); const file = e.dataTransfer.files[0]; if (file) importFlow(file, { fileName: file.name }); });

  const gloss = h("div", {});
  root.append(
    h("header", { class: "pc-home-head" },
      h("a", { class: "pc-btn ghost", href: "index.html" }, "← Все инструменты"),
      h("img", { class: "pc-home-badge", src: "assets/portal-badge.png", alt: "" }),
      h("div", { class: "pc-home-brand" }, h("span", { class: "pc-logo" }, "PORTAL AI BRIDGE"), h("small", {}, "Нейросети + конструкторы Studio"))),
    h("section", { class: "pc-home-intro" },
      h("h1", {}, "Как работать с ChatGPT и Claude"),
      h("p", {}, "API и ключи не нужны: подойдёт обычный чат любой нейросети. Studio даёт нейросети подробную инструкцию, нейросеть возвращает файл проекта, Studio его проверяет и открывает в нужном конструкторе.")),
    h("div", { class: "ab-flow" },
      h("div", {}, h("b", {}, "1"), "Скачай инструкции нужного конструктора."),
      h("div", {}, h("b", {}, "2"), "Отправь их в чат вместе с материалами: текстом, скриншотами, фото."),
      h("div", {}, h("b", {}, "3"), "Нейросеть пришлёт файл .json (или блок JSON)."),
      h("div", {}, h("b", {}, "4"), "Импортируй его сюда, загрузи недостающие фото, проверь и экспортируй.")),
    h("h2", {}, "Импорт"), drop,
    h("h2", {}, "Инструкции для нейросетей"), types,
    h("p", { class: "ab-note" }, "Инструкции собираются из того же описания формата, по которому Studio проверяет файлы, поэтому они всегда совпадают с текущей версией конструкторов. В них попадает словарь ниже и пожелания выбранного шаблона."),
    h("h2", {}, "📖 Словарь названий PK XD"), gloss,
    h("h2", {}, "Формат файлов"),
    h("p", { class: "ab-note" }, `Файл проекта Studio — .pkxdp (ZIP: manifest.json, project.json, assets/, preview.png). Для нейросетей подходит и один .json (манифест + поле "project"). Формат ${FORMAT} версии ${FORMAT_VERSION}. Старые файлы проектов журнала (.zip) и списки работ (.json) тоже открываются. Файлы проверяются как чужие: ничего не запускается, проверяются размеры, пути в архиве и типы файлов.`));
  glossaryPanel(gloss);
}

render().catch(err => { root.textContent = "Ошибка: " + err.message; });
