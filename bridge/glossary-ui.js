// Editor of the PK XD names dictionary (used by every builder and every AI instruction file).
import { h, modal, toast, pickFile } from "../creative/js/ui.js";
import { db } from "./storage.js";
import { normalizeGlossary, DEFAULT_GLOSSARY } from "./glossary.js";
import { parseJsonText } from "./format.js";

function download(text, name) {
  if (window.PKXDApp?.inTelegram) { window.PKXDApp.saveFile(new Blob([text], { type: "application/json" }), name); return; }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = h("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Builds the editable table inside `host`. Saves on every change.
export async function glossaryPanel(host) {
  let list = await db.glossary();
  const table = h("div", { class: "br-gloss" });
  const filter = h("input", { type: "search", class: "sp-search", placeholder: "Найти название…" });
  const save = async () => { await db.saveGlossary(list); };
  const draw = () => {
    table.innerHTML = "";
    table.append(h("div", { class: "br-gloss-row head" }, h("span", {}, "Оригинал"), h("span", {}, "Как писать"), h("span", {}, "Как НЕ писать (через запятую)"), h("span", {}, "Пояснение"), h("span", {})));
    const q = filter.value.trim().toLowerCase();
    list.forEach((row, i) => {
      if (q && !JSON.stringify(row).toLowerCase().includes(q)) return;
      const input = (key, placeholder) => {
        const el = h("input", { type: "text", placeholder, maxlength: key === "note" ? 200 : 80, onchange: e => { row[key] = key === "avoid" ? e.target.value.split(",").map(s => s.trim()).filter(Boolean) : e.target.value.trim(); save(); } });
        el.value = key === "avoid" ? row.avoid.join(", ") : row[key] || "";
        return el;
      };
      table.append(h("div", { class: "br-gloss-row" }, input("term", "Glitch"), input("ru", "Глитч"), input("avoid", "Глюк"), input("note", "имя персонажа"),
        h("button", { class: "pc-icon-btn danger", type: "button", title: "Удалить", onclick: () => { list.splice(i, 1); save(); draw(); } }, "✕")));
    });
  };
  filter.addEventListener("input", draw);
  host.append(
    h("div", { class: "pc-row wrap" }, filter,
      h("button", { class: "pc-btn small primary", type: "button", onclick: () => { list.unshift({ term: "", ru: "", avoid: [], note: "" }); filter.value = ""; draw(); table.querySelector(".br-gloss-row:not(.head) input")?.focus(); } }, "＋ Добавить"),
      h("button", { class: "pc-btn small", type: "button", onclick: () => download(JSON.stringify({ kind: "pkxd-glossary", version: 1, entries: normalizeGlossary(list) }, null, 2), "pkxd-slovar.json") }, "⬇ Скачать словарь"),
      h("button", { class: "pc-btn small", type: "button", onclick: async () => {
        const file = await pickFile(".json,application/json");
        if (!file) return;
        try {
          if (file.size > 2e6) throw new Error("файл слишком большой");
          const data = parseJsonText(await file.text());
          const incoming = normalizeGlossary(Array.isArray(data) ? data : data.entries);
          if (!incoming.length) throw new Error("в файле нет названий");
          const known = new Set(list.map(r => r.term.toLowerCase()));
          let added = 0;
          for (const row of incoming) if (!known.has(row.term.toLowerCase())) { list.push(row); added++; }
          await save(); draw(); toast(`Добавлено названий: ${added}`);
        } catch (err) { toast("Не удалось загрузить словарь: " + err.message, "error"); }
      } }, "⬆ Добавить из файла"),
      h("button", { class: "pc-btn small ghost", type: "button", title: "Вернуть стандартные названия, если их удалили", onclick: async () => {
        const known = new Set(list.map(r => r.term.toLowerCase()));
        for (const row of DEFAULT_GLOSSARY) if (!known.has(row.term.toLowerCase())) list.push(row);
        await save(); draw(); toast("Стандартные названия на месте");
      } }, "↺ Стандартные")),
    table,
    h("p", { class: "pc-muted small" }, "Словарь попадает в каждый файл инструкций для ИИ. При импорте и по кнопке 📖 Studio ищет неверные варианты в текстах. Сохраняется сам, только в этом браузере: чтобы перенести на другой компьютер — «Скачать словарь» и «Добавить из файла»."));
  draw();
}

export function glossaryEditor() {
  return modal("📖 Словарь названий PK XD", body => { glossaryPanel(body); }, { wide: true });
}
