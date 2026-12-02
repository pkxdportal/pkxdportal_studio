// Tests of the spoiler builder's Telegram output and styles (pure functions, no browser needed).
import test from "node:test";
import assert from "node:assert/strict";
import { buildPost, toHtml, toPlain, toMarkdownV2, splitDoc, LIMIT_CAPTION } from "../spoiler/js/telegram.js";
import { findStyle, normalizeStyle, BUILT_IN_STYLES } from "../spoiler/js/templates.js";
import { pagesFromSpoiler, spoilerFromIssue, relayoutSpoilerPage, splitEmoji } from "../creative/js/spoiler-cards.js";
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
  assert.match(html, /🎁 <b>Адвент-календарь<\/b>\nКаждый день/);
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

/* ---------- spoiler cards (journal engine) ---------- */
const SIZE = { w: 1080, h: 1350 };
const photoIds = { img1: "a_park", img2: "a_skates" };
const cardsOf = (content, photos = photoIds) => pagesFromSpoiler(content, SIZE, { photoOf: ref => photos[ref] || null, hintOf: ref => "подсказка " + ref });
const photosOn = page => page.elements.filter(e => e.type === "image" && e.role === "photo");

test("AI file becomes cards: cover, one card per news with its photos, quote", () => {
  const content = example();
  const pages = cardsOf(content);
  assert.equal(pages[0].spoiler.kind, "spoiler-cover");
  assert.equal(photosOn(pages[0])[0].assetId, "a_park", "the cover takes the first photo");
  const news = content.blocks.filter(b => b.kind === "news");
  for (const b of news) {
    const page = pages.find(p => p.elements.some(e => e.role === "title" && e.text === [b.emoji, b.title].filter(Boolean).join(" ")));
    assert.ok(page, "card for " + b.title);
    const want = (b.media || []).slice(0, 2).map(m => photoIds[m.asset] || null);
    assert.deepEqual(photosOn(page).map(e => e.assetId), want, "photos inside the card of " + b.title);
  }
  if (content.blocks.some(b => b.kind === "quote")) assert.ok(pages.some(p => p.spoiler.kind === "spoiler-quote"));
});

test("missing photos leave empty frames with a hint", () => {
  const pages = cardsOf(example(), {});
  const frames = pages.flatMap(photosOn);
  assert.ok(frames.length > 0);
  assert.ok(frames.every(e => !e.assetId));
  assert.ok(frames.some(e => /подсказка img/.test(e.placeholder)));
});

test("all photos of one news stay on its card (up to 6), no separate photo cards", () => {
  const media = Array.from({ length: 7 }, (_, i) => ({ asset: "p" + i }));
  const pages = cardsOf({ title: "T", blocks: [{ kind: "news", title: "Питомцы", text: "x", media }, { kind: "media", media: [{ asset: "p0" }] }] }, Object.fromEntries(media.map(m => [m.asset, "id_" + m.asset])));
  assert.deepEqual(pages.map(p => p.spoiler.kind), ["spoiler-cover", "spoiler-news4", "spoiler-final"]);
  assert.equal(photosOn(pages[1]).filter(e => e.assetId).length, 6);
  assert.equal(pages.droppedPhotos, 2);
});

test("not more than 10 cards: short news pair up, the final card goes first", () => {
  const long = "Очень длинный текст новости. ".repeat(12);
  const blocks = Array.from({ length: 12 }, (_, i) => ({ kind: "news", title: "Новость " + i, text: long }));
  const pages = cardsOf({ title: "T", blocks });
  assert.ok(pages.length <= 10, "cards: " + pages.length);
  assert.ok(!pages.some(p => p.spoiler.kind === "spoiler-final"));
  const back = spoilerFromIssue({ title: "T", pages });
  assert.equal(back.blocks.filter(b => b.kind === "news").length, 12, "no news lost");
  const eight = cardsOf({ title: "T", blocks: Array.from({ length: 8 }, (_, i) => ({ kind: "news", title: "N" + i, text: "x", media: [{ asset: "img1" }] })) });
  assert.equal(eight.length, 10);
  assert.equal(eight[9].spoiler.kind, "spoiler-final");
});

test("post text is collected back from the cards, edits on the cards included", () => {
  const content = example();
  const issue = { title: content.title, pages: cardsOf(content), spoiler: { sources: content.sources, links: [] } };
  const back = spoilerFromIssue(issue);
  const titles = b => b.filter(x => x.kind === "news").map(x => x.title);
  assert.deepEqual(titles(back.blocks), titles(content.blocks));
  const rumor = content.blocks.find(b => b.status === "rumor");
  if (rumor) assert.equal(back.blocks.find(b => b.title === rumor.title).status, "rumor");
  // edit a card title: the post follows
  const t = issue.pages[1].elements.find(e => e.role === "title");
  t.text = "Новый заголовок";
  const html = buildPost(spoilerFromIssue(issue), { ...findStyle("classic"), media: "none" }).messages.map(m => m.html).join("\n");
  assert.match(html, /Новый заголовок/);
});

test("text collected from cards is a valid AI Bridge spoiler file", async () => {
  const content = example();
  const back = spoilerFromIssue({ title: content.title, pages: cardsOf(content), spoiler: { sources: content.sources } });
  const r = await readPackage(new TextEncoder().encode(JSON.stringify({ format: "pkxdp", formatVersion: 1, type: "spoiler", schemaVersion: 1, project: back })));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
});

test("photo frames keep the proportions of their pictures, text starts right under the title", () => {
  const sizes = { wide: { width: 1600, height: 900 }, tall: { width: 900, height: 1600 } };
  const content = { title: "T", blocks: [{ kind: "news", emoji: "🚇", title: "Метро", text: "Текст новости", media: [{ asset: "a" }, { asset: "b" }] }, { kind: "news", title: "Остров", text: "x", media: [{ asset: "c" }] }] };
  const pages = pagesFromSpoiler(content, SIZE, { photoOf: ref => ({ a: "wide", b: "tall", c: "wide" })[ref], sizeOf: id => sizes[id] });
  for (const page of pages.slice(1, 3)) {
    for (const p of photosOn(page)) {
      const r = sizes[p.assetId].width / sizes[p.assetId].height;
      assert.ok(Math.abs(p.w / p.h - r) < 0.02, `frame ${p.w}x${p.h} keeps ${r.toFixed(2)}`);
      assert.ok(p.x >= 0 && p.x + p.w <= SIZE.w, "photo inside the card");
    }
    const title = page.elements.find(e => e.role === "title"), text = page.elements.find(e => e.role === "text");
    assert.ok(text.y - (title.y + title.h) <= 20, "no gap between title and text");
    assert.ok(Math.min(...photosOn(page).map(p => p.y)) >= text.y + text.h, "photos under the text");
    assert.ok(Math.max(...photosOn(page).map(p => p.y + p.h)) <= SIZE.h - 100, "photos inside the card");
  }
  assert.equal(pages[1].elements.find(e => e.role === "title").text, "🚇 Метро", "emoji is in the title");
  assert.ok(!pages[1].elements.some(e => e.role === "emoji"), "no separate floating emoji");
});

test("two short news without photos share one card and both get into the post", () => {
  const content = { title: "T", blocks: [{ kind: "news", emoji: "🎁", title: "Подарки", text: "Коротко" }, { kind: "news", title: "Скины", text: "Тоже коротко", status: "rumor" }, { kind: "news", title: "Третья", text: "Одна" }] };
  const pages = pagesFromSpoiler(content, SIZE, {});
  assert.deepEqual(pages.map(p => p.spoiler.kind), ["spoiler-cover", "spoiler-text2", "spoiler-text", "spoiler-final"]);
  const back = spoilerFromIssue({ title: "T", pages });
  assert.deepEqual(back.blocks.map(b => [b.emoji || "", b.title]), [["🎁", "Подарки"], ["", "Скины"], ["", "Третья"]]);
  assert.ok(!pages.flatMap(p => p.elements).some(e => /СЛУХ|НАМЁК/.test(e.text || "") && !e.hidden), "no rumor chips");
  const card = pages[1];
  const t2 = card.elements.find(e => e.role === "title" && e.news === 2), x1 = card.elements.find(e => e.role === "text" && !e.news);
  assert.ok(t2.y > x1.y + x1.h, "second news is under the first");
});

test("relayout after a photo is dropped resizes the frame", () => {
  const page = cardsOf({ title: "T", blocks: [{ kind: "news", title: "N", text: "x", media: [{ asset: "img1" }] }] })[1];
  const frame = photosOn(page)[0];
  relayoutSpoilerPage(page, SIZE, () => ({ width: 1000, height: 1000 }));
  assert.ok(Math.abs(frame.w - frame.h) <= 1, "square picture -> square frame");
});

test("emoji at the start of a title is split off for the post", () => {
  assert.deepEqual(splitEmoji("🎄 Зимний парк"), { emoji: "🎄", title: "Зимний парк" });
  assert.deepEqual(splitEmoji("❤️‍🔥 Любовь"), { emoji: "❤️‍🔥", title: "Любовь" });
  assert.deepEqual(splitEmoji("Без эмодзи"), { emoji: "", title: "Без эмодзи" });
});
