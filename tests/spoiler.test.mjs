// Tests of the spoiler builder's Telegram output and styles (pure functions, no browser needed).
import test from "node:test";
import assert from "node:assert/strict";
import { buildPost, toHtml, toPlain, toMarkdownV2, splitDoc, LIMIT_CAPTION } from "../spoiler/js/telegram.js";
import { findStyle, normalizeStyle, BUILT_IN_STYLES } from "../spoiler/js/templates.js";
import { contentOf, newProject, newBlock } from "../spoiler/js/model.js";
import { TYPES } from "../bridge/registry.js";
import { readPackage } from "../bridge/format.js";

const clone = v => JSON.parse(JSON.stringify(v));
const example = () => clone(TYPES.spoiler.example.project);

test("switching style never changes the project content", () => {
  const project = example();
  const before = clone(project);
  for (const style of BUILT_IN_STYLES) buildPost(project, style);
  assert.deepEqual(project, before);
});

test("every built-in style renders every block and keeps all texts", () => {
  const project = example();
  for (const style of BUILT_IN_STYLES) {
    const plain = buildPost(project, style).messages.map(m => m.plain).join("\n").toLowerCase();
    for (const block of project.blocks) {
      if (block.title) assert.ok(plain.includes(block.title.toLowerCase()), `${style.id}: ${block.title}`);
      if (block.text) assert.ok(plain.includes(block.text.toLowerCase()), `${style.id}: text of ${block.title}`);
    }
  }
});

test("classic style: one message with album and caption, bold titles, quote and source link", () => {
  const { messages } = buildPost(example(), findStyle("classic"));
  assert.equal(messages.length, 1);
  assert.deepEqual(messages[0].media.map(m => m.asset), ["img1", "img2"]);
  const html = messages[0].html;
  assert.match(html, /^<b>❄️ Спойлеры зимнего обновления<\/b>/);
  assert.match(html, /🎄 <b>Зимний парк<\/b>/);
  assert.match(html, /<blockquote>Готовьте тёплые шарфы — будет холодно!\n<i>— Глитч<\/i><\/blockquote>/);
  assert.match(html, /<i>⚠️ Слух:<\/i> По словам/);
  assert.match(html, /Источник: <a href="https:\/\/www\.instagram\.com\/p\/example\/">Instagram PK XD<\/a>/);
  assert.match(html, /<i>PK XD PORTAL<\/i>$/);
});

test("minimal style: no emoji, title and text in one line", () => {
  const html = buildPost(example(), findStyle("minimal")).messages[0].html;
  assert.ok(!html.includes("🎄"));
  assert.match(html, /<b>Зимний парк<\/b> — Парк укроют снегом/);
});

test("magazine style: every news with a photo is its own message, titles in capitals", () => {
  const { messages } = buildPost(example(), findStyle("magazine"));
  assert.equal(messages.filter(m => m.media.length).length, 2);
  assert.match(messages[0].html, /СПОЙЛЕРЫ ЗИМНЕГО ОБНОВЛЕНИЯ/);
  assert.match(messages.map(m => m.html).join(), /<b>ЗИМНИЙ ПАРК<\/b>/);
});

test("text is escaped for Telegram HTML and MarkdownV2", () => {
  const project = { title: "A <b> & \"C\"", blocks: [{ kind: "news", title: "1 < 2", text: "x_y*z [a](b) 5.0!" }] };
  const { messages } = buildPost(project, findStyle("classic"));
  assert.match(messages[0].html, /A &lt;b&gt; &amp; "C"/);
  assert.match(messages[0].html, /1 &lt; 2/);
  assert.match(messages[0].markdown, /x\\_y\\\*z \\\[a\\\]\\\(b\\\) 5\\\.0\\!/);
  assert.equal(messages[0].plain.split("\n")[0], "A <b> & \"C\"");
});

test("unsafe links are dropped, safe ones kept", () => {
  const project = { title: "T", blocks: [{ kind: "link", title: "плохая", url: "javascript:alert(1)" }, { kind: "link", title: "хорошая", url: "https://t.me/pkxdportal" }], sources: [{ name: "Src", url: "data:text/html,x" }] };
  const html = buildPost(project, findStyle("classic")).messages[0].html;
  assert.ok(!html.includes("javascript"));
  assert.ok(!html.includes("data:"));
  assert.match(html, /<a href="https:\/\/t\.me\/pkxdportal">хорошая<\/a>/);
});

test("too long caption: photos go first, the text as a separate message", () => {
  const project = example();
  project.blocks[0].text = "Очень длинный текст. ".repeat(80);
  const { messages } = buildPost(project, findStyle("classic"));
  assert.equal(messages.length, 2);
  assert.equal(messages[0].media.length, 2);
  assert.equal(messages[0].plain, "");
  assert.ok(messages[1].length > LIMIT_CAPTION && messages[1].length <= 4096);
});

test("more than 10 photos are split into albums of 10", () => {
  const project = { title: "T", blocks: [{ kind: "media", media: Array.from({ length: 13 }, (_, i) => ({ asset: "a" + i })) }] };
  const { messages } = buildPost(project, findStyle("classic"));
  assert.deepEqual(messages.filter(m => m.media.length).map(m => m.media.length), [10, 3]);
});

test("long text over 4096 is split at paragraph borders", () => {
  const blocks = Array.from({ length: 40 }, (_, i) => ({ kind: "news", title: "Новость " + i, text: "Текст новости. ".repeat(12) }));
  const { messages } = buildPost({ title: "Длинно", blocks }, findStyle("classic"));
  assert.ok(messages.length >= 2);
  for (const m of messages) assert.ok(m.length <= 4096);
  const doc = [{ runs: [{ text: "x".repeat(9000) }] }];
  assert.equal(splitDoc(doc, 4096).length, 3);
});

test("serializers agree on quotes", () => {
  const doc = [{ runs: [{ text: "a" }], quote: true }, { runs: [{ text: "b", i: true }], quote: true }, { runs: [{ text: "c" }], gap: true }];
  assert.equal(toHtml(doc), "<blockquote>a\n<i>b</i></blockquote>\n\nc");
  assert.equal(toPlain(doc), "a\nb\n\nc");
  assert.equal(toMarkdownV2(doc), ">a\n>_b_\n\nc");
});

test("custom style settings are filled with defaults and unknown keys dropped", () => {
  const s = normalizeStyle({ id: "x", name: "Мой", blocks: { divider: "~~~" }, hacker: true });
  assert.equal(s.blocks.divider, "~~~");
  assert.equal(s.blocks.emoji, true);
  assert.equal(s.hacker, undefined);
  assert.equal(findStyle("missing-id").id, "classic");
});

test("project made in the builder is a valid AI Bridge file", async () => {
  const p = newProject({ title: "Проект" });
  p.blocks = [Object.assign(newBlock("news"), { title: "Новость", text: "Текст", media: [{ asset: "a_1", caption: "" }] }), newBlock("divider"), Object.assign(newBlock("quote"), { text: "Цитата" })];
  const content = contentOf(p);
  assert.equal(content.id, undefined);
  assert.equal(content.blocks[0].media[0].caption, undefined, "empty values are not written");
  const r = await readPackage(new TextEncoder().encode(JSON.stringify({ format: "pkxdp", formatVersion: 1, type: "spoiler", schemaVersion: 1, assets: [{ id: "a_1" }], project: content })));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
});

test("changing block kind keeps the text", () => {
  const news = Object.assign(newBlock("news"), { title: "T", text: "Текст" });
  assert.equal(newBlock("text", news).text, "Текст");
  assert.equal(newBlock("media", news).caption, "Текст");
});

test("half-filled blocks from the editor still give a file that opens", async () => {
  const p = newProject();
  p.blocks = [newBlock("news"), Object.assign(newBlock("news"), { text: "Без заголовка" }), Object.assign(newBlock("news"), { media: [{ asset: "a1" }] }), newBlock("link"), newBlock("divider")];
  const content = contentOf(p);
  assert.deepEqual(content.blocks.map(b => b.kind), ["text", "media", "divider"]);
  const r = await readPackage(new TextEncoder().encode(JSON.stringify({ format: "pkxdp", formatVersion: 1, type: "spoiler", schemaVersion: 1, project: content })));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
});
