// Avatars in the team's look: geometry, colours, templates and their pictures.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
globalThis.window = globalThis.window || {};
const A = await import("../creative/js/avatar-style.js");
const { TOOL_TEMPLATES, buildToolPage } = await import("../creative/js/templates-tools.js");
const near = (a, b) => assert.ok(Math.abs(a - b) < 1.5, `${a} ~ ${b}`);

test("padding for the glow can be added and taken away", () => {
  const r = { x: 100, y: 50, w: 400, h: 600 }, pad = { x: .3, y: .2 }, back = A.withoutPad(A.withPad(r, pad), pad);
  for (const k of ["x", "y", "w", "h"]) near(back[k], r[k]);
});
test("trimmed and whole picture places match", () => {
  const trim = { x: .25, y: .1, w: .5, h: .8 }, whole = A.wholePlace(A.trimmedPlace({ x: 10, y: 20, w: 300, h: 300 }, { w: 1000, h: 1000 }, trim), trim);
  near(whole.x, 10); near(whole.y, 20); near(whole.w, 300); near(whole.h, 300);
});
test("a character keeps its shape and never floats above the bottom", () => {
  const slot = { x: 250, y: 160, w: 745, h: 913 };
  for (const ratio of [.4, .78, 1, 2]) {
    const p = A.placeCharacter(slot, ratio);
    near(p.w / p.h * 100, ratio * 100);
    assert.ok(p.w <= slot.w + 1 && p.y + p.h >= slot.y + slot.h - 1);
  }
});
test("portal colours: the first is the original, all differ", () => {
  assert.deepEqual(A.turnHue([134, 241, 241], 0), [134, 241, 241]);
  assert.equal(new Set(A.PORTAL_COLORS.map(c => A.portalCss(c.hue))).size, A.PORTAL_COLORS.length);
});
test("only a plain border counts as a removable background", () => {
  const w = 20, h = 20, plain = new Uint8ClampedArray(w * h * 4).fill(255), busy = Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => i % 4 === 3 ? 255 : (i * 7919) % 255);
  assert.equal(A.plainEdge(plain, w, h, "#ffffff"), true);
  assert.equal(A.plainEdge(busy, w, h, "#ffffff"), false);
});
test("every avatar template uses pictures that exist", () => {
  for (const t of TOOL_TEMPLATES.avatar) {
    const page = buildToolPage("avatar", t.id, { w: 1080, h: 1080 });
    for (const e of page.elements) if (e.src) assert.ok(existsSync(new URL("../" + e.src, import.meta.url)), e.src);
    if (t.id !== "blank") assert.ok(existsSync(new URL(`../assets/avatar/look-${t.id.replace("avatar-", "")}.webp`, import.meta.url)), t.id);
  }
});
test("each section offers only the tools it needs", async () => {
  const source = (await import("node:fs")).readFileSync(new URL("../creative/js/editor.js", import.meta.url), "utf8");
  for (const word of ["Горячие клавиши", "Подстановки:", "Подсказка в пустой рамке", "Цвета выпуска"]) assert.ok(!source.includes(word), word);
  assert.match(source, /"table"\) return !\["avatar", "chests"\]/);
  assert.match(source, /"chart"\) return !\["avatar", "chests", "rules"\]/);
});
