// Tests of ordinary posts from an AI, tables and charts (pure functions, no browser needed).
import test from "node:test";
import assert from "node:assert/strict";
import { TYPES } from "../bridge/registry.js";
import { readPackage } from "../bridge/format.js";
import { buildInstructions } from "../bridge/instructions.js";
import { pagesFromPost } from "../creative/js/post-cards.js";
import { pagesFromSpoiler, spoilerFromIssue } from "../creative/js/spoiler-cards.js";
import { tableFromText, tableToText, chartFromText, chartToText, chartSvg, tableHtml, toNumber } from "../creative/js/datavis.js";

const clone = v => JSON.parse(JSON.stringify(v));
const enc = obj => new TextEncoder().encode(JSON.stringify(obj));
const SIZE = { w: 1080, h: 1350 };

// same as bridge-adapter.splitPages (the adapter itself needs the browser database)
function splitPages(blocks) {
  const pages = []; let current = null;
  for (const b of blocks) {
    if (b.kind === "page") { current = { title: b.title || "", blocks: [] }; pages.push(current); continue; }
    if (!current) { current = { title: "", blocks: [] }; pages.push(current); }
    current.blocks.push(b);
  }
  return pages.filter(p => p.blocks.length);
}

test("post example passes the import check", async () => {
  const report = await readPackage(enc(TYPES.post.example));
  assert.equal(report.type, "post");
  assert.deepEqual(report.errors, []);
  assert.equal(report.project.blocks.find(b => b.kind === "table").rows.length, 3);
});

test("the AI decides the pages: «page» blocks split them, no contents or thank-you pages", () => {
  const project = clone(TYPES.post.example.project);
  const pages = pagesFromPost({ pages: splitPages(project.blocks) }, SIZE);
  assert.equal(pages.length, 2);
  const all = pages.flatMap(p => p.elements);
  assert.equal(all.filter(e => e.type === "chart").length, 1);
  assert.equal(all.filter(e => e.type === "table").length, 1);
  assert.ok(!all.some(e => e.type === "toc"));
  assert.ok(!all.some(e => /Спасибо|В этом выпуске/.test(e.text || "")));
});

test("stacked blocks stay inside the page", () => {
  const long = "Очень длинный текст про новое событие. ".repeat(18);
  const blocks = [{ kind: "heading", title: "Большой заголовок поста" }, { kind: "text", text: long }, { kind: "table", rows: [["Что", "Когда"], ...Array.from({ length: 9 }, (_, i) => ["Пункт " + i, i + " декабря"])] }, { kind: "chart", data: [{ label: "А", value: 1 }, { label: "Б", value: 2 }] }];
  for (const size of [SIZE, { w: 1080, h: 1080 }, { w: 1080, h: 1920 }]) {
    const [page] = pagesFromPost({ pages: [{ blocks }] }, size);
    for (const e of page.elements) {
      assert.ok(e.y >= 0 && e.y + e.h <= size.h + 2, `${e.name} ${e.y}+${e.h} in ${size.h}`);
      assert.ok(e.x >= 0 && e.x + e.w <= size.w, `${e.name} x`);
    }
  }
});

test("spoiler tables and charts get their own cards and go back into the post text", async () => {
  const file = clone(TYPES.spoiler.example);
  file.project.blocks.push({ kind: "table", title: "Награды", rows: [["День", "Награда"], ["1", "Шапка"], ["2", "Питомец"]] });
  const report = await readPackage(enc(file));
  assert.deepEqual(report.errors, []);
  const pages = pagesFromSpoiler(report.project, SIZE);
  const card = pages.find(p => p.spoiler?.kind === "spoiler-data");
  assert.ok(card.elements.some(e => e.type === "table"));
  const content = spoilerFromIssue({ title: "x", pages });
  const news = content.blocks.find(b => b.title === "Награды");
  assert.match(news.text, /1 — Шапка/);
});

test("creative issues may carry their own pages", async () => {
  const file = clone(TYPES.creative.example);
  file.project.blocks = [{ kind: "heading", title: "Итоги конкурса" }, { kind: "chart", chart: "pie", data: [{ label: "Арты", value: 10 }, { label: "Эдиты", value: 4 }] }];
  const report = await readPackage(enc(file));
  assert.deepEqual(report.errors, []);
  assert.equal(report.project.blocks.length, 2);
});

test("every AI instruction file explains tables and charts", () => {
  for (const id of ["post", "spoiler", "creative"]) {
    const text = buildInstructions(TYPES[id]);
    assert.match(text, /Таблицы и диаграммы/);
    assert.match(text, /`chart`|chart/);
  }
  assert.match(buildInstructions(TYPES.post), /Сколько страниц нужно, решаешь ты/);
});

test("table and chart text round-trips and renders", () => {
  const rows = tableFromText("Что | Цена\nШляпа | 300\n\n");
  assert.deepEqual(rows, [["Что", "Цена"], ["Шляпа", "300"]]);
  assert.equal(tableToText(rows), "Что | Цена\nШляпа | 300");
  const data = chartFromText("Снеговик: 52\nПингвин: 31,5\nОлень 17");
  assert.deepEqual(data, [{ label: "Снеговик", value: 52 }, { label: "Пингвин", value: 31.5 }, { label: "Олень 17", value: 0 }]);
  assert.equal(chartToText(data.slice(0, 1)), "Снеговик: 52");
  assert.equal(toNumber("1 200"), 1200);
  const colors = { text: "#fff", muted: "#ccc", bg: "#000", line: "#333" };
  for (const chart of ["bar", "hbar", "pie", "donut", "line"]) {
    const svg = chartSvg({ chart, w: 800, h: 500, size: 26, data: [{ label: "<b>", value: 3 }, { label: "Б", value: 0 }] }, colors, ["#f0f", "#0ff"], "Exo 2");
    assert.match(svg, /^<svg/);
    assert.ok(!svg.includes("<b>"), "labels are escaped");
  }
  const html = tableHtml({ rows: [["<i>", "1"]], header: true, size: 30 }, { ...colors, head: "#f0f", headText: "#fff", cell: "#111", cellAlt: "#222" }, "Exo 2");
  assert.ok(html.includes("&lt;i&gt;"));
});

test("a video in a post becomes a video frame with its still picture, inside the page", () => {
  const content = { pages: [{ title: "Видео", blocks: [
    { kind: "heading", title: "Новый трейлер" },
    { kind: "photos", media: [{ asset: "video1" }] },
    { kind: "text", text: "Смотрите до конца!" }
  ] }] };
  const opts = {
    videoOf: ref => (ref === "video1" ? { videoId: "vid_1", posterId: "img_poster" } : null),
    sizeOf: id => (id === "img_poster" ? { width: 1920, height: 1080 } : null)
  };
  const [page] = pagesFromPost(content, SIZE, opts);
  const video = page.elements.find(e => e.type === "video");
  assert.ok(video, "video element");
  assert.equal(video.videoId, "vid_1");
  assert.equal(video.assetId, "img_poster");
  assert.ok(Math.abs(video.w / video.h - 16 / 9) < 0.05, "keeps the video proportions");
  for (const e of page.elements) {
    assert.ok(e.x >= 0 && e.y >= 0 && e.x + e.w <= SIZE.w + 1 && e.y + e.h <= SIZE.h + 1, `${e.name} fits the page`);
  }
});
