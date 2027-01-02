// Lively post templates: every size, nothing outside the page, pictures have places, drawn details exist.
import test from "node:test";
import assert from "node:assert/strict";
import { buildToolPage, TOOL_TEMPLATES } from "../creative/js/templates-tools.js";
import { POST_EXTRA_TEMPLATES } from "../creative/js/templates-post.js";
import { TOOLS } from "../creative/js/tools.js";
import { DECOR } from "../creative/js/decor.js";

test("old post templates stay, new ones stand before «Пустая»", () => {
  const ids = TOOL_TEMPLATES.post.map(t => t.id);
  assert.deepEqual(ids.slice(0, 3), ["post-photo", "post-text", "post-brand"]);
  assert.equal(ids.at(-1), "blank");
  assert.equal(new Set(ids).size, ids.length);
  for (const t of POST_EXTRA_TEMPLATES) assert.ok(ids.includes(t.id), t.id);
});

test("new post templates fit every post size", () => {
  for (const [w, h] of TOOLS.post.sizes) for (const t of POST_EXTRA_TEMPLATES) {
    const page = buildToolPage("post", t.id, { w, h });
    assert.ok(page.elements.length > 3, t.id);
    for (const e of page.elements) {
      assert.ok([e.x, e.y, e.w, e.h].every(Number.isFinite), `${t.id} ${e.name}`);
      assert.ok(e.x >= 0 && e.y >= 0 && e.x + e.w <= w && e.y + e.h <= h, `${t.id} ${w}x${h} ${e.name}`);
      if (e.type === "decor") assert.ok(DECOR[e.decor], e.decor);
    }
  }
});

test("choice: as many pictures as numbers, pictures do not overlap", () => {
  for (const n of [4, 6]) for (const [w, h] of TOOLS.post.sizes) {
    const els = buildToolPage("post", "post-choice" + n, { w, h }).elements;
    const pics = els.filter(e => e.type === "image" && e.slot);
    assert.equal(pics.length, n);
    assert.deepEqual(els.filter(e => /^Номер/.test(e.name)).map(e => e.text), Array.from({ length: n }, (_, i) => String(i + 1)));
    for (const a of pics) for (const b of pics) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  }
});
