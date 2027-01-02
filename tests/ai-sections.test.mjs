// Cards that an AI file builds: rules, chests, and the ready pages of a post. Everything stays on the page.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.window = globalThis.window || {};
new Function("window", readFileSync(new URL("../rules-data.js", import.meta.url), "utf8"))(globalThis.window);
const { TYPES } = await import("../bridge/registry.js");
const { readPackage } = await import("../bridge/format.js");
const { buildToolPage, buildChestPage, TOOL_TEMPLATES } = await import("../creative/js/templates-tools.js");
const { pagesFromPost } = await import("../creative/js/post-cards.js");
const { PORTAL_COLORS } = await import("../creative/js/avatar-style.js");
const { COLORS } = await import("../bridge/types/avatar.js");
const { TOOLS } = await import("../creative/js/tools.js");

const enc = o => new TextEncoder().encode(JSON.stringify(o));
const file = (id, project, assets = []) => ({ format: "pkxdp", formatVersion: 1, type: id, schemaVersion: 1, assets, project });
const inside = (page, { w, h }, label) => { for (const e of page.elements) assert.ok(e.x >= 0 && e.y >= 0 && e.x + e.w <= w + 1 && e.y + e.h <= h + 1 && Number.isFinite(e.size ?? 1), `${label} ${e.name} ${e.x},${e.y} ${e.w}x${e.h}`); };
const sizes = id => TOOLS[id].sizes.map(([w, h]) => ({ w, h }));

test("every section has the AI button and its own instructions", () => {
  for (const tool of Object.values(TOOLS)) assert.ok(TYPES[tool.aiType]?.ai, tool.id);
});

test("sizes and colours offered to the AI are the ones Studio has", () => {
  for (const id of ["rules", "chests", "post"]) assert.deepEqual([...TYPES[id].schema.size.enum].sort(), TOOLS[id].sizes.map(([w, h]) => `${w}x${h}`).sort());
  assert.deepEqual(Object.values(COLORS), PORTAL_COLORS.map(c => c.hue));
  for (const kind of Object.keys(TYPES.avatar.schema.avatars.of.variants)) assert.ok(TOOL_TEMPLATES.avatar.some(t => t.id === "avatar-" + kind), kind);
  for (const part of TYPES.rules.schema.cards.of.variants.official.fields.part.enum) assert.ok(TOOL_TEMPLATES.rules.some(t => t.id === "rules-" + part), part);
});

test("own rules cards hold one to three levels and long lists", () => {
  const level = { name: "Предупреждение", duration: "До конца недели", items: Array(6).fill("Довольно длинный пункт правил про поведение в чате и в игре"), note: "Пояснение в одно длинное предложение, которое стоит сбоку и тоже должно поместиться в свою узкую плашку целиком." };
  for (const size of sizes("rules")) for (const lang of ["ru", "en"]) {
    for (const n of [1, 2, 3]) {
      const page = buildToolPage("rules", "rules-penalties", size, { lang, data: { title: "Правила обмена", levels: Array(n).fill(level) } });
      inside(page, size, `levels ${n}`);
      assert.equal(page.elements.filter(e => e.name === "Нарушения").length, n);
    }
    for (const n of [1, 10]) inside(buildToolPage("rules", "rules-text", size, { lang, data: { title: "Очень длинный заголовок правил конкурса", items: Array(n).fill("Пункт правил конкурса построек") } }), size, `list ${n}`);
  }
});

test("chest cards: any number of photos from one to six, without overlaps", () => {
  for (const size of sizes("chests")) for (let n = 1; n <= 6; n++) {
    const page = buildChestPage(size, { title: "Сундуки у фонтана в парке", photos: Array.from({ length: n }, (_, i) => ({ assetId: "a" + i, caption: "Очень длинная подпись сундука" })) });
    inside(page, size, `chests ${n}`);
    const pics = page.elements.filter(e => e.slot);
    assert.deepEqual(pics.map(p => p.assetId), Array.from({ length: n }, (_, i) => "a" + i));
    for (const a of pics) for (const b of pics) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
  }
});

test("ready pages of a post: taken whole, filled and inside the page", async () => {
  const blocks = [
    { kind: "text", text: "Вступление" },
    { kind: "heading", title: "Какой ты питомец сегодня утром?" },
    { kind: "choice", media: ["a", "b", "c", "d", "e"].map(asset => ({ asset })) },
    { kind: "chat", name: "Глитч", messages: Array.from({ length: 8 }, (_, i) => ({ from: i % 2 ? "right" : "left", text: "Сообщение подлиннее, чтобы оно заняло несколько строк на экране" })) },
    { kind: "dialog", asset: "a", replies: ["Кто съел все печенье в доме сегодня ночью?", "Это точно был не я"] },
    { kind: "rate", asset: "b", author: "@builder" }
  ];
  const report = await readPackage(enc(file("post", { title: "Игры", blocks })));
  assert.deepEqual(report.errors, []);
  for (const size of sizes("post")) {
    const pages = pagesFromPost({ pages: [{ blocks: report.project.blocks }] }, size, { photoOf: ref => "id_" + ref });
    assert.equal(pages.length, 5);
    pages.forEach((p, i) => inside(p, size, `${size.w}x${size.h} ready ${i}`));
    const [, choice, chat, dialog, rate] = pages;
    assert.equal(choice.elements.find(e => e.name === "Заголовок").text, "Какой ты питомец сегодня утром?");
    assert.equal(choice.elements.filter(e => e.slot && e.assetId).length, 5);
    const says = chat.elements.filter(e => /^Сообщение/.test(e.name));
    assert.equal(says.length, 8);
    for (let i = 1; i < says.length; i++) assert.ok(says[i].y >= says[i - 1].y + says[i - 1].h, "messages do not overlap");
    assert.equal(dialog.elements.filter(e => e.name === "Реплика").length, 2);
    assert.equal(rate.elements.find(e => e.type === "credit").nick, "@builder");
  }
});

test("files with typical mistakes of a chat are refused with a clear message", async () => {
  const bad = await readPackage(enc(file("avatar", { title: "x", avatars: [{ kind: "round", character: "img1" }] })));
  assert.match(bad.errors.map(e => e.message).join(), /неизвестный вид «round». Можно: hero, channel, scene, party/);
  const colour = await readPackage(enc(file("avatar", { title: "x", avatars: [{ kind: "hero", character: "img1", color: "ultramarine" }] })));
  assert.equal(colour.project.avatars[0].color, "cyan");
});
