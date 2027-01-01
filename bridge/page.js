// The AI Bridge page: how it works, instructions for every builder, the glossary and one import for all files.
import { h, homeLogo } from "../creative/js/ui.js";
import { signIcon } from "../creative/js/icons.js";
import { aiTypes } from "./registry.js";
import { downloadInstructions, copyInstructions, showExample, importFlow, pasteDialog, pickAndImport } from "./ui.js";
import { glossaryPanel } from "./glossary-ui.js";
import { db } from "./storage.js";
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
    types.append(h("article", { class: "ab-type" }, h("span", { class: "ui-icon" }, signIcon(type.icon)), h("div", {},
      h("h3", {}, type.name),
      h("p", {}, type.ai.purpose.split(". ")[0] + "."),
      styleSelect ? h("label", { class: "sp-style-label" }, "Шаблон оформления:", styleSelect) : null,
      h("div", { class: "pc-row wrap" },
        h("button", { class: "pc-btn small primary", type: "button", onclick: () => downloadInstructions(type.id, { style: style() }) }, "⬇ Скачать инструкции"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => copyInstructions(type.id, { style: style() }) }, "📋 Скопировать"),
        h("button", { class: "pc-btn small", type: "button", onclick: () => showExample(type.id) }, "👀 Пример файла"),
        h("a", { class: "pc-btn small ghost", href: type.url }, "Открыть конструктор →")))));
  }

  const drop = h("div", { class: "ab-drop" },
    h("p", {}, "Перетащи сюда файл от нейросети или файл проекта"),
    h("div", { class: "pc-row wrap", style: "justify-content:center" },
      h("button", { class: "pc-btn primary", type: "button", onclick: () => pickAndImport() }, "⬆ Выбрать файл"),
      h("button", { class: "pc-btn", type: "button", onclick: () => pasteDialog() }, "📥 Вставить ответ ИИ")));
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("over"); const file = e.dataTransfer.files[0]; if (file) importFlow(file, { fileName: file.name }); });

  const gloss = h("div", {});
  root.append(
    h("header", { class: "pc-home-head" },
      h("a", { class: "pc-btn ghost", href: "index.html" }, "← Все инструменты"),
      homeLogo()),
    h("section", { class: "pc-home-intro" },
      h("div", {}, h("h1", {}, "PORTAL AI Bridge"),
      h("p", {}, "Здесь ChatGPT и Claude помогают делать посты и спойлеры. Подойдёт обычный чат любой нейросети."))),
    h("div", { class: "ab-flow" },
      h("div", {}, h("b", {}, "1"), "Скачай инструкции нужного конструктора."),
      h("div", {}, h("b", {}, "2"), "Отправь их в чат вместе с материалами: текстом, скриншотами, фото."),
      h("div", {}, h("b", {}, "3"), "Нейросеть пришлёт файл или текст с готовым проектом."),
      h("div", {}, h("b", {}, "4"), "Загрузи его сюда, добавь недостающие фото и проверь карточки.")),
    h("h2", {}, "Импорт"), drop,
    h("h2", {}, "Инструкции для нейросетей"), types,
    h("h2", {}, "Словарь названий PK XD"), gloss);
  glossaryPanel(gloss);
}

render().catch(err => { root.textContent = "Ошибка: " + err.message; });
