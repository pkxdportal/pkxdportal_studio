// The design system (design/portal-ui.css) and the promise that it never changes the cards people make.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = f => readFileSync(new URL(f, root), "utf8");

test("rules copied into exported pictures (export.js) use plain values, not interface variables", () => {
  const css = read("creative/creative.css").replace(/\/\*[\s\S]*?\*\//g, "");
  // the same filter as pageStyles() in creative/js/export.js
  const names = read("creative/js/export.js").match(/&& (\/\\\.pc-\(.*?\)\/)\.test\(rule\.selectorText\)/)[1];
  const filter = new RegExp(names.slice(1, -1));
  let count = 0;
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!filter.test(selector) || /pc-(text|image)\.editing|pc-page-(card|host|thumb|meta|actions)|pc-pages|pc-field/.test(selector)) continue;
    count++;
    assert.ok(!body.includes("var(--"), selector.trim());
  }
  assert.ok(count > 15);
});

test("fonts of the interface are in the studio and do not replace the fonts of the cards", () => {
  const css = read("design/portal-ui.css");
  for (const [, file] of css.matchAll(/url\("\.\.\/(assets\/fonts\/[^"]+)"\)/g)) assert.ok(existsSync(new URL(file, root)), file);
  for (const [, family] of css.matchAll(/@font-face \{ font-family: "([^"]+)"/g)) assert.match(family, /^Portal /);
});

test("every page takes its look from the design system", () => {
  for (const page of ["index.html", "creative.html", "ai-bridge.html", "studio-app.html"]) assert.match(read(page), /href="design\/portal-ui\.css/, page);
});

test("a known sign in front of a button label becomes an icon, other text stays", async () => {
  const { splitLabel } = await import("../creative/js/icons.js");
  assert.deepEqual(splitLabel("🗑 Удалить"), { name: "trash", rest: "Удалить" });
  assert.deepEqual(splitLabel("🖼️ Эта страница (PNG)"), { name: "image", rest: "Эта страница (PNG)" });
  assert.deepEqual(splitLabel("T Текст"), { name: "text", rest: "Текст" });
  assert.deepEqual(splitLabel("Telegram"), { name: null, rest: "Telegram" });
  assert.deepEqual(splitLabel("🇷🇺 Пересобрать на русском"), { name: null, rest: "🇷🇺 Пересобрать на русском" });
});

test("the moving pattern: one whole tile per loop, and the picture is kept for offline use", async () => {
  const { appFiles } = await import("../tools/build-sw.mjs");
  assert.ok(appFiles().includes("assets/pattern-smile.png"));
  const png = readFileSync(new URL("assets/pattern-smile.png", root));
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  const css = read("design/portal-ui.css");
  assert.ok(css.includes(`translate3d(-${w}px, -${h}px, 0)`) && css.includes(`0 0 / ${w}px ${h}px repeat`));
});

test("like an app on a phone: pages do not zoom, the pattern layer is cut to the screen", () => {
  for (const page of ["index.html", "creative.html", "ai-bridge.html"]) {
    assert.match(read(page), /maximum-scale=1,user-scalable=no/, page);
    assert.match(read(page), /<body class="(ui|pc)">\s*<div class="ui-bg"/, page);
  }
  assert.match(read("design/portal-ui.css"), /\.ui-bg \{[^}]*overflow: hidden/);
});
