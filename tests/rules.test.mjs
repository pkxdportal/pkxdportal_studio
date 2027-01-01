// The rules cards repeat the look of the first rules editor.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { THEMES, themesFor, newIssue, resolveColor } from "../creative/js/model.js";
import { TOOLS } from "../creative/js/tools.js";

const root = new URL("../", import.meta.url);
globalThis.window = globalThis.window || {};
new Function("window", readFileSync(new URL("rules-data.js", root), "utf8"))(globalThis.window);
const { TOOL_TEMPLATES } = await import("../creative/js/templates-tools.js");

const build = (id, lang, h) => {
  const page = { elements: [] };
  TOOL_TEMPLATES.rules.find(t => t.id === id).build(page, { w: 1080, h }, { lang });
  return page.elements;
};

test("new rules cards start with their own look, other sections do not offer it", () => {
  assert.equal(TOOLS.rules.theme, "rules");
  const theme = newIssue({ tool: "rules", themeId: "rules" }).theme;
  assert.ok(existsSync(new URL(theme.bgSrc, root)));
  assert.ok(theme.watermark && theme.watermarkTop);
  assert.ok(themesFor("rules").includes(THEMES.rules));
  assert.ok(!themesFor("chests").includes(THEMES.rules));
  assert.equal(newIssue({ themeId: "portal" }).theme.bgSrc, undefined);
});

test("theme colours can be partly transparent", () => {
  assert.equal(resolveColor("@primary:0.5", THEMES.rules), "rgba(255,121,220,0.5)");
  assert.equal(resolveColor("@primary", THEMES.rules), "#ff79dc");
});

test("every rules card stays inside the page in both languages and sizes", () => {
  for (const lang of ["ru", "en"]) for (const h of [1080, 1350]) for (const id of ["rules-penalties", "rules-filters", "rules-important", "rules-text"]) {
    const items = build(id, lang, h);
    assert.ok(items.length > 8, id);
    for (const e of items) assert.ok(e.x >= 0 && e.y >= 0 && e.x + e.w <= 1080 && e.y + e.h <= h, `${id} ${lang} ${h} ${e.name}`);
  }
});

test("all violations of the official rules are on the card", () => {
  const text = build("rules-penalties", "ru", 1080).map(e => e.text || "").join("\n");
  for (const s of globalThis.window.PKXDRulesData.copy.ru.penalties.sections) for (const line of [...s.items, s.note]) assert.ok(text.includes(line), line);
});

test("the old editors are gone, their addresses lead to the new studio", () => {
  for (const f of ["studio-engine.html", "editors/avatar-editor.html", "official-rules.js", "rules-update.js"]) assert.ok(!existsSync(new URL(f, root)), f);
  // saved avatars still use these pictures
  for (const f of ["editors/avatar-portal.webp", "editors/avatar-sample.webp"]) assert.ok(existsSync(new URL(f, root)), f);
  for (const f of ["studio.html", "studio-app.html"]) assert.match(readFileSync(new URL(f, root), "utf8"), /creative\.html\?tool=/);
});
