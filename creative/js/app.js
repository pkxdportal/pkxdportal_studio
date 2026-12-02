// PORTAL CREATIVE entry point. Routes: "#" = issues list, "#issue=<id>" = editor.
import { renderHome } from "./home.js";
import { openEditor } from "./editor.js";
import { toast } from "./ui.js";

const root = document.getElementById("app");
let editor = null;

async function route() {
  const match = /issue=([\w-]+)/.exec(location.hash);
  try {
    if (match) {
      editor = await openEditor(root, match[1], { onExit: () => { editor = null; location.hash = ""; } });
    } else {
      if (editor) { await editor.saveNow(); editor.destroy(); editor = null; }
      await renderHome(root, { openIssue: id => { location.hash = "issue=" + id; } });
    }
  } catch (err) {
    console.error(err);
    root.innerHTML = "";
    root.append(Object.assign(document.createElement("div"), { className: "pc-empty", innerHTML: `<p>Не получилось открыть конструктор: ${String(err.message || err).replace(/</g, "&lt;")}</p><p class="pc-muted">Возможно, браузер запрещает хранить данные сайта (режим инкогнито). Попробуй обычное окно Chrome, Edge или Яндекс Браузера.</p>` }));
  }
}

window.addEventListener("hashchange", async () => {
  if (editor && !/issue=/.test(location.hash)) { await editor.saveNow(); editor.destroy(); editor = null; }
  route();
});

if (!("indexedDB" in window)) toast("Этот браузер не умеет хранить выпуски. Открой конструктор в Chrome, Edge или Яндекс Браузере.", "error");
route();
