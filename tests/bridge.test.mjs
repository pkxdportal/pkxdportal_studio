// Tests of AI section: project format, import checks, safety limits, instructions.
// Run: npm test   (or: node --test tests/*.test.mjs; Node 20+, no packages needed)
import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { readPackage, writePackage, writeJsonPackage, migrate, sniffMime, extractJson, FORMAT_VERSION, checkEntryName } from "../bridge/format.js";
import { readZip, writeZip, crc32 } from "../bridge/zip.js";
import { TYPES, aiTypes } from "../bridge/registry.js";
import { buildInstructions } from "../bridge/instructions.js";
import { SECTION_NAME } from "../bridge/names.js";
import { checkTexts, fixText, normalizeGlossary, withOwnWords, DEFAULT_GLOSSARY } from "../bridge/glossary.js";
import { staticFiles } from "../tools/build-ai-files.mjs";

const enc = s => new TextEncoder().encode(typeof s === "string" ? s : JSON.stringify(s));
const clone = v => JSON.parse(JSON.stringify(v));
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0]);
const b64 = bytes => Buffer.from(bytes).toString("base64");

// ZIP with deflate, like Windows / Python make it (with optional lies about the size).
function deflateZip(files) {
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const data = typeof f.data === "string" ? Buffer.from(f.data) : Buffer.from(f.data);
    const comp = deflateRawSync(data);
    const name = Buffer.from(f.name);
    const size = f.fakeSize ?? data.length;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc32(data), 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(size, 22); local.writeUInt16LE(name.length, 26);
    parts.push(local, name, comp);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc32(data), 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(size, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, name);
    offset += 30 + name.length + comp.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, cd, end]));
}

const spoilerManifest = () => { const { project, ...m } = clone(TYPES.spoiler.example); return m; };

test("examples of every AI type are valid files", async () => {
  for (const type of aiTypes()) {
    const r = await readPackage(enc(type.example));
    assert.equal(r.ok, true, type.id + ": " + JSON.stringify(r.errors));
    assert.equal(r.type, type.id);
    assert.deepEqual(r.warnings, []);
    if (type.example.assets.length) assert.ok(r.missing.length > 0, "example pictures are listed as missing (chat cannot attach them)");
  }
});

test("JSON inside ```json fences and with chat text around it is accepted", async () => {
  const text = "Вот файл:\n```json\n" + JSON.stringify(TYPES.spoiler.example) + "\n```\nПроверь даты.";
  const r = await readPackage(enc(text));
  assert.equal(r.ok, true);
  assert.equal(extractJson('ответ {"a":1} конец'), '{"a":1}');
});

test("broken JSON gives a clear Russian error and nothing else", async () => {
  const r = await readPackage(enc('{"format":"pkxdp", "type": "spoiler",, }'));
  assert.equal(r.ok, false);
  assert.match(r.errors[0].message, /не читается как JSON/);
});

test("empty, unknown type, newer format and newer schema are refused", async () => {
  assert.match((await readPackage(new Uint8Array())).errors[0].message, /пустой/);
  const unknown = { ...clone(TYPES.spoiler.example), type: "rocket" };
  assert.match((await readPackage(enc(unknown))).errors.map(e => e.message).join(), /неизвестный тип/);
  const newer = { ...clone(TYPES.spoiler.example), formatVersion: FORMAT_VERSION + 1 };
  assert.match((await readPackage(enc(newer))).errors[0].message, /более новой версией/);
  const newerSchema = { ...clone(TYPES.spoiler.example), schemaVersion: 99 };
  assert.match((await readPackage(enc(newerSchema))).errors[0].message, /более новой версии конструктора/);
});

test("structure errors are collected with readable paths", async () => {
  const bad = clone(TYPES.spoiler.example);
  bad.project.blocks[0].kind = "poem";
  delete bad.project.blocks[1].title;
  bad.project.blocks[2].text = { nope: true };
  const r = await readPackage(enc(bad));
  assert.equal(r.ok, false);
  const text = r.errors.map(e => `${e.path}: ${e.message}`).join("\n");
  assert.match(text, /blocks → №1 → kind: неизвестный вид «poem»/);
  assert.match(text, /blocks → №2 → title: обязательное поле/);
  assert.match(text, /blocks → №3 → text: должно быть текстом/);
});

test("lenient fixes: missing format fields, wrong enum, extra fields, long text, bare domain", async () => {
  const data = clone(TYPES.spoiler.example);
  delete data.format; delete data.formatVersion; delete data.schemaVersion;
  data.project.blocks[0].status = "maybe";
  data.project.blocks[0].mood = "happy";
  data.project.title = "Я".repeat(300);
  data.project.sources[0].url = "instagram.com/p/x";
  const r = await readPackage(enc(data));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.project.blocks[0].status, "confirmed");
  assert.equal(r.project.blocks[0].mood, undefined);
  assert.equal(r.project.title.length, 200);
  assert.equal(r.project.sources[0].url, "https://instagram.com/p/x");
  assert.ok(r.warnings.length >= 5);
});

test("javascript: links are not accepted", async () => {
  const data = clone(TYPES.spoiler.example);
  data.project.blocks.push({ kind: "link", title: "x", url: "javascript:alert(1)" });
  const r = await readPackage(enc(data));
  assert.equal(r.ok, false);
  assert.match(r.errors.map(e => e.message).join(), /не похоже на ссылку/);
});

test("references to files that are not in assets become missing files", async () => {
  const data = clone(TYPES.spoiler.example);
  data.project.blocks[0].media.push({ asset: "img99" });
  const r = await readPackage(enc(data));
  assert.equal(r.ok, true);
  assert.ok(r.missing.some(m => m.id === "img99"));
});

test("small data: pictures inside JSON are accepted, other file types are not", async () => {
  const data = clone(TYPES.spoiler.example);
  data.assets[0].data = "data:image/png;base64," + b64(PNG);
  data.assets[1].data = "data:image/svg+xml;base64," + b64(Buffer.from("<svg onload=alert(1)>....."));
  const r = await readPackage(enc(data));
  assert.equal(r.ok, true);
  const img1 = r.assets.find(a => a.id === "img1"), img2 = r.assets.find(a => a.id === "img2");
  assert.equal(img1.status, "ok"); assert.equal(img1.mime, "image/png");
  assert.equal(img2.status, "missing"); assert.match(img2.problem, /неподходящий тип/);
});

test("file type is checked by content, not by name", () => {
  assert.equal(sniffMime(PNG), "image/png");
  assert.equal(sniffMime(JPG), "image/jpeg");
  assert.equal(sniffMime(enc("<html><script>alert(1)</script></html>")), null);
  assert.equal(sniffMime(enc("MZ\x90\x00 this is an exe....")), null);
});

test("writePackage -> readPackage keeps the project and files", async () => {
  const project = clone(TYPES.spoiler.example.project);
  const blob = await writePackage({ type: "spoiler", title: "T", project, assets: [{ id: "img1", bytes: PNG, mime: "image/png", name: "a.png" }, { id: "img2", bytes: JPG, mime: "image/jpeg", name: "b.jpg" }], preview: PNG });
  const r = await readPackage(blob);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.missing.length, 0);
  assert.deepEqual(r.assets.map(a => [a.id, a.mime]), [["img1", "image/png"], ["img2", "image/jpeg"]]);
  assert.deepEqual([...r.preview], [...PNG]);
  assert.equal(r.project.blocks.length, project.blocks.length);
});

test("JSON package written by Studio can be read back", async () => {
  const text = writeJsonPackage({ type: "spoiler", title: "T", project: clone(TYPES.spoiler.example.project), assets: [{ id: "img1", mime: "image/png" }, { id: "img2", mime: "image/jpeg" }] });
  const r = await readPackage(enc(text));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.missing.length, 2);
});

test("deflate ZIP from other programs, in a subfolder, is read", async () => {
  const manifest = spoilerManifest();
  manifest.assets[0].path = "assets/img1.png";
  manifest.assets[1].path = "assets/img2.jpg";
  const zip = deflateZip([
    { name: "my-spoiler/manifest.json", data: JSON.stringify(manifest) },
    { name: "my-spoiler/project.json", data: JSON.stringify(TYPES.spoiler.example.project) },
    { name: "my-spoiler/assets/img1.png", data: PNG },
    { name: "my-spoiler/assets/img2.jpg", data: JPG }
  ]);
  const r = await readPackage(zip);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.missing.length, 0);
});

test("paths that leave the archive are refused", async () => {
  assert.ok(checkEntryName("../evil.js"));
  assert.ok(checkEntryName("/etc/passwd"));
  assert.ok(checkEntryName("C:/x.png"));
  assert.ok(checkEntryName("assets\\x.png"));
  assert.equal(checkEntryName("assets/img1.png"), null);
  const manifest = spoilerManifest();
  manifest.assets[0].path = "../img1.png";
  const zip = await writeZip([
    { name: "manifest.json", data: JSON.stringify(manifest) },
    { name: "project.json", data: JSON.stringify(TYPES.spoiler.example.project) },
    { name: "../img1.png", data: PNG },
    { name: "run.js", data: "alert(1)" }
  ]);
  const r = await readPackage(zip);
  assert.equal(r.ok, true);
  assert.equal(r.assets.find(a => a.id === "img1").status, "missing");
  assert.ok(r.warnings.some(w => /переход/.test(w.message)));
  assert.ok(r.warnings.some(w => w.path === "run.js"));
});

test("zip bomb: a file that unpacks bigger than declared is refused", async () => {
  const manifest = spoilerManifest();
  manifest.assets[0].path = "assets/img1.png";
  const big = new Uint8Array(3e6); big.set(PNG);
  const zip = deflateZip([
    { name: "manifest.json", data: JSON.stringify(manifest) },
    { name: "project.json", data: JSON.stringify(TYPES.spoiler.example.project) },
    { name: "assets/img1.png", data: big, fakeSize: 100 }
  ]);
  const r = await readPackage(zip);
  const img1 = r.assets.find(a => a.id === "img1");
  assert.equal(img1.status, "missing");
  assert.match(img1.problem, /слишком большой/);
});

test("archive with too many files and password-protected archives are refused", async () => {
  const many = await writeZip(Array.from({ length: 700 }, (_, i) => ({ name: `assets/${i}.txt`, data: "x" })));
  assert.match((await readPackage(many)).errors[0].message, /слишком много файлов/);
  const zip = new Uint8Array(await (await writeZip([{ name: "manifest.json", data: "{}" }])).arrayBuffer());
  const view = new DataView(zip.buffer);
  for (let i = 0; i < zip.length - 4; i++) if (view.getUint32(i, true) === 0x02014b50) view.setUint16(i + 8, 1, true);
  assert.match((await readPackage(zip)).errors[0].message, /паролем/);
  const entries = await readZip(await writeZip([{ name: "a.txt", data: "привет" }]));
  assert.equal(new TextDecoder().decode(await entries[0].read()), "привет");
});

test("migrations run step by step for older projects", () => {
  const type = { id: "demo", version: 3, migrations: { 1: d => ({ ...d, b: d.a + 1 }), 2: d => ({ ...d, c: d.b * 2 }) } };
  const report = { warnings: [] };
  assert.deepEqual(migrate(type, { a: 1 }, 1, report), { a: 1, b: 2, c: 4 });
  assert.equal(report.warnings.length, 2);
  assert.throws(() => migrate({ id: "x", version: 2, migrations: {} }, {}, 1), /нет перехода/);
});

test("old PORTAL CREATIVE project ZIP still opens", async () => {
  const issue = { id: "issue_old", tool: "magazine", title: "Старый", number: "3", pages: [{ id: "p1", elements: [{ type: "image", assetId: "img_a" }, { type: "text", text: "Привет" }] }] };
  const zip = await writeZip([
    { name: "project.json", data: JSON.stringify({ kind: "portal-creative-project", version: 1, issue, assets: [{ id: "img_a", file: "images/img_a.png", type: "image/png" }] }) },
    { name: "images/img_a.png", data: PNG }
  ]);
  const r = await readPackage(zip);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.type, "creative-issue");
  assert.equal(r.project.pages[0].elements[1].text, "Привет", "unknown fields of Studio projects are kept");
  assert.equal(r.assets[0].status, "ok");
});

test("old works list JSON still opens (data: pictures kept, links become missing files)", async () => {
  const r = await readPackage(enc({ kind: "portal-creative-works", works: [
    { nick: "@a", rubric: "arts", title: "Арт", image: "data:image/png;base64," + b64(PNG) },
    { nick: "@b", title: "Ссылка", image: "https://example.com/x.png" }
  ] }));
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.equal(r.type, "creative");
  assert.equal(r.assets.find(a => a.id === "work1").status, "ok");
  assert.equal(r.missing[0].sourceUrl, "https://example.com/x.png");
});

test("glossary finds wrong names in any word form and fixes exact ones", () => {
  const hits = checkTexts([{ where: "блок 1", text: "Глюк приходит. Мы видели Глюка!" }, { where: "блок 2", text: "Глюкоза не считается" }], DEFAULT_GLOSSARY);
  assert.deepEqual(hits.map(h => h.found), ["Глюк", "Глюка"]);
  assert.equal(fixText("Глюк пришла, глюк", DEFAULT_GLOSSARY), "Глитч пришла, глюк");
  assert.deepEqual(normalizeGlossary([{ term: "A", ru: "Б", avoid: "В, Г" }, { term: "a", ru: "дубль" }, {}]), [{ term: "A", ru: "Б", avoid: ["В", "Г"], note: "" }]);
});

test("built-in names reach browsers with a saved list, own words stay", () => {
  const list = withOwnWords([{ term: "glitch", ru: "Старое" }, { term: "Bloop", ru: "Блуп", avoid: ["Бульк"] }]);
  assert.deepEqual(list.slice(0, DEFAULT_GLOSSARY.length), normalizeGlossary(DEFAULT_GLOSSARY));
  assert.deepEqual(list.slice(DEFAULT_GLOSSARY.length).map(r => r.ru), ["Блуп"]);
  assert.equal(withOwnWords(undefined).length, DEFAULT_GLOSSARY.length);
});

test("the section has one name everywhere and no dictionary screen", () => {
  const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  assert.ok(read("index.html").includes(`<b>${SECTION_NAME}</b>`));
  assert.ok(read("ai-bridge.html").includes(`<title>${SECTION_NAME} `));
  for (const f of ["index.html", "ai-bridge.html", "bridge/page.js", "bridge/ui.js"]) assert.doesNotMatch(read(f), /AI Bridge|[Сс]ловар/, f);
});

test("instructions describe every field of the schema, the version, glossary and style", () => {
  const style = { name: "Мой стиль", description: "Описание", media: "per-block", ai: { emoji: "none", length: "medium", notes: "Без слова апдейт" } };
  const md = buildInstructions(TYPES.spoiler, { style, glossary: [{ term: "Bloop", ru: "Блуп", avoid: ["Бульк"] }] });
  for (const type of aiTypes()) {
    const text = buildInstructions(type);
    for (const [field, spec] of Object.entries(type.schema)) {
      assert.equal(text.includes("- `" + field + "` ("), !spec.hidden, `${type.id} ${field}`);
      if (spec.of?.type !== "variant") continue;
      for (const [kind, variant] of Object.entries(spec.of.variants)) assert.equal(text.includes(`{"kind": "${kind}"}`), !variant.hidden, `${type.id} ${kind}`);
    }
    assert.match(text, new RegExp(`"type": "${type.id}", "schemaVersion": ${type.version}`));
    assert.ok(text.length < 10000, `${type.id}: ${text.length} signs, long files confuse weaker chats`);
    assert.ok(text.includes(type.ai.summary) === false && type.ai.summary && type.ai.ask);
  }
  assert.match(md, /Bloop → \*\*Блуп\*\*, а не «Бульк»/);
  assert.match(md, /Мой стиль/);
  assert.match(md, /Без слова апдейт/);
  assert.match(md, /Эмодзи не нужны/);
  assert.throws(() => buildInstructions(TYPES["creative-issue"]), /нет инструкций/);
});

test("ready files in ai-bridge/ are up to date (run: node tools/build-ai-files.mjs)", () => {
  for (const [name, text] of Object.entries(staticFiles())) {
    assert.equal(readFileSync(new URL("../ai-bridge/" + name, import.meta.url), "utf8"), text, name + " is out of date");
  }
});

test("phones get no extension filter (iPhone greys out .pkxdp otherwise)", async () => {
  const stub = { addEventListener() {} };
  globalThis.document ??= stub; globalThis.window ??= stub;
  const { phoneSafeAccept } = await import("../creative/js/ui.js");
  const project = ".pkxdp,.json,.zip,application/json,application/zip,text/plain,text/markdown";
  assert.equal(phoneSafeAccept(project, true), "");
  assert.equal(phoneSafeAccept(project, false), project);
  assert.equal(phoneSafeAccept("image/*", true), "image/*");
  assert.equal(phoneSafeAccept("video/*", true), "video/*");
});
