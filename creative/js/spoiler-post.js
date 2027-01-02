// Telegram post text for spoiler cards. The text is collected from the cards (spoiler-cards.js),
// so it always matches what is written on the pictures, and formatted by spoiler/js/telegram.js.
import { h, modal, toast, copyText } from "./ui.js";
import { spoilerFromIssue } from "./spoiler-cards.js";
import { buildPost, joinMessages, LIMIT_CAPTION } from "../../spoiler/js/telegram.js";
import { BUILT_IN_STYLES, findStyle } from "../../spoiler/js/templates.js";
import { checkTexts, fixText } from "../../bridge/glossary.js";
import { db } from "../../bridge/storage.js";

// The cards themselves are the pictures of the post, so the text goes without media.
export function spoilerPost(issue) {
  const style = { ...findStyle(issue.spoiler?.styleId || "classic"), media: "none" };
  const { messages } = buildPost(spoilerFromIssue(issue), style);
  return { messages, plain: joinMessages(messages, "plain"), html: joinMessages(messages, "html"), markdown: joinMessages(messages, "markdown") };
}

function cardTexts(issue) {
  const out = [];
  issue.pages.forEach((page, i) => page.elements.forEach(item => {
    if (item.type === "text" && item.text) out.push({ where: `карточка ${i + 1}`, text: item.text, item });
  }));
  return out;
}

export async function postTextDialog(editor) {
  const issue = editor.issue;
  issue.spoiler = issue.spoiler || {};
  const extra = issue.spoiler;
  extra.sources = Array.isArray(extra.sources) ? extra.sources : [];
  const glossary = await db.glossary().catch(() => []);
  let format = "plain";

  await modal("Текст поста для Telegram", body => {
    const out = h("div", {});
    const save = () => { editor.commit({ canvas: false }); draw(); };
    const draw = () => {
      out.innerHTML = "";
      const post = spoilerPost(issue);
      const text = post[format];
      const len = post.plain.length;
      const area = h("textarea", { class: "pc-credits br-code", rows: Math.min(20, text.split("\n").length + 2), readonly: true });
      area.value = text;
      const hits = checkTexts(cardTexts(issue), glossary);
      out.append(
        h("p", { class: len <= LIMIT_CAPTION ? "pc-muted small" : "sp-warn small" }, len <= LIMIT_CAPTION
          ? `${len} символов: можно отправить подписью к альбому карточек.`
          : `${len} символов — длиннее подписи к фото (${LIMIT_CAPTION}). Отправь карточки альбомом, а текст следующим сообщением${post.messages.length > 1 ? ` (получится ${post.messages.length} сообщения)` : ""}.`),
        hits.length ? h("div", { class: "br-glossary-hits" }, h("b", {}, "Ошибки в названиях: "), hits.slice(0, 8).map(x => `«${x.found}» → «${x.ru}» (${x.where})`).join("; "), " ",
          h("button", { class: "pc-btn small", type: "button", onclick: () => { for (const t of cardTexts(issue)) t.item.text = fixText(t.item.text, glossary); editor.commit({ pages: true }); draw(); toast("Исправлено на карточках. Падежи проверь глазами."); } }, "Исправить на карточках")) : "",
        area,
        h("div", { class: "pc-row end" },
          h("button", { class: "pc-btn", type: "button", onclick: async () => { await copyText(text); toast("Скопировано"); } }, "📋 Копировать"),
          h("button", { class: "pc-btn primary", type: "button", onclick: async () => {
            try {
              await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([post.html.replace(/\n/g, "<br>")], { type: "text/html" }), "text/plain": new Blob([post.plain], { type: "text/plain" }) })]);
              toast("Скопировано с форматированием. Вставь в Telegram (Ctrl+V).");
            } catch { await copyText(post.plain); toast("Форматирование скопировать не вышло: скопирован обычный текст.", "error"); }
          } }, "✨ Копировать с форматированием")));
    };
    const input = (obj, key, placeholder) => {
      const el = h("input", { type: "text", placeholder, onchange: e => { obj[key] = e.target.value.trim(); save(); } });
      el.value = obj[key] || "";
      return el;
    };
    const source = extra.sources[0] || (extra.sources[0] = { name: "", url: "" });
    const styleSelect = h("select", { onchange: e => { extra.styleId = e.target.value; save(); } }, BUILT_IN_STYLES.map(s => h("option", { value: s.id, selected: (extra.styleId || "classic") === s.id }, s.name)));
    const tabs = h("div", { class: "pc-subtabs" }, [["plain", "Обычный текст"], ["html", "Telegram HTML (для ботов)"], ["markdown", "MarkdownV2 (для ботов)"]].map(([id, label]) =>
      h("button", { type: "button", class: id === format ? "active" : "", onclick: e => { format = id; tabs.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === e.currentTarget)); draw(); } }, label)));
    const row = (label, el) => h("label", { class: "pc-field" }, h("span", {}, label), el);
    body.append(
      h("p", { class: "pc-muted" }, "Текст собирается из карточек: поправь заголовок или текст на карточке — он поменяется и здесь. Надзаголовки карточек становятся разделами поста."),
      h("div", { class: "pc-grid2" }, row("Оформление текста", styleSelect), row("Хэштеги", input(extra, "hashtags", "#pkxd #спойлеры"))),
      h("div", { class: "pc-grid2" }, row("Источник", input(source, "name", "Instagram PK XD")), row("Ссылка на источник", input(source, "url", "https://…"))),
      tabs, out);
    draw();
  }, { wide: true });
}
