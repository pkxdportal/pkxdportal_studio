// The cards of «Оформление»: every theme has its game picture, and the styles next to them stay in place.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { THEMES } from "../creative/js/model.js";

const root = new URL("../", import.meta.url);

test("every theme has a picture, and it is kept for offline use", async () => {
  const { appFiles } = await import("../tools/build-sw.mjs");
  const files = appFiles();
  for (const t of Object.values(THEMES)) {
    assert.ok(existsSync(new URL(`assets/themes/${t.id}.webp`, root)), t.id);
    assert.ok(files.includes(`assets/themes/${t.id}.webp`), t.id);
  }
});

test("the cards of both «new project» windows have their styles", () => {
  const css = readFileSync(new URL("creative/creative.css", root), "utf8");
  for (const name of ["pc-theme-grid", "pc-theme-card", "pc-theme-art", "pc-look-grid", "pc-look", "pc-look-pic"]) assert.ok(css.includes(`.${name} {`), name);
});
