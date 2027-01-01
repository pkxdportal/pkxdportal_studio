// The studio as an app on the phone: manifest, icons and the offline file list (sw.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { buildServiceWorker, appFiles, stalePages } from "../tools/build-sw.mjs";

const root = new URL("../", import.meta.url);

test("sw.js is up to date (run: node tools/build-sw.mjs)", () => {
  assert.equal(readFileSync(new URL("sw.js", root), "utf8"), buildServiceWorker());
});

test("the app keeps every page, script and picture it needs, and nothing from tests or tools", () => {
  const files = appFiles();
  for (const f of ["index.html", "creative.html", "ai-bridge.html", "pwa.js", "manifest.webmanifest", "creative/js/app.js", "creative/js/video.js", "vendor/mp4-muxer/mp4-muxer.mjs", "vendor/html2canvas.min.js", "assets/portal-watermark.webp", "ai-bridge/post.instructions.md"]) assert.ok(files.includes(f), f);
  assert.ok(!files.some(f => /^(tests|tools)\//.test(f) || f === "sw.js" || f === "package.json"));
  assert.ok(!files.some(f => /README\.md$/.test(f)));
});

test("manifest: name, start page and icons that exist", () => {
  const m = JSON.parse(readFileSync(new URL("manifest.webmanifest", root), "utf8"));
  assert.equal(m.display, "standalone");
  assert.ok(m.start_url.startsWith("./index.html"));
  assert.ok(m.icons.some(i => i.sizes === "512x512" && i.purpose === "maskable"));
  for (const icon of m.icons) assert.ok(existsSync(new URL(icon.src, root)), icon.src);
});

test("pages of the app register it", () => {
  for (const page of ["index.html", "creative.html", "ai-bridge.html"]) {
    const html = readFileSync(new URL(page, root), "utf8");
    assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/, page);
    assert.match(html, /<script src="pwa\.js" defer><\/script>/, page);
  }
});

test("update-manifest.json: signed with the studio key, fits the current files and sw.js", async () => {
  const { createHash, createPublicKey, verify } = await import("node:crypto");
  const { versionOf, signedPart } = await import("../tools/build-sw.mjs");
  const m = JSON.parse(readFileSync(new URL("update-manifest.json", root), "utf8"));
  const files = appFiles();
  assert.equal(m.format, "pkxd-studio-update");
  assert.equal(m.version, versionOf(files), "run: node tools/build-sw.mjs");
  assert.deepEqual(Object.keys(m.files), files);
  for (const f of files) assert.equal(m.files[f], createHash("sha256").update(readFileSync(new URL(f, root))).digest("hex"), f);
  const jwk = JSON.parse(readFileSync(new URL("pwa.js", root), "utf8").match(/const UPDATE_KEY = (\{[^}]+\});/)[1]);
  const key = createPublicKey({ key: jwk, format: "jwk" });
  assert.ok(verify("sha256", Buffer.from(signedPart(m)), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(m.signature, "base64url")), "signature");
  const sw = readFileSync(new URL("sw.js", root), "utf8");
  assert.ok(sw.includes(`const VERSION = "${m.version}"`) && sw.includes(`const DATE = "${m.date}"`));
});

test("sw.js knows the password fingerprint, so a new password updates the app without «Потом»", async () => {
  const { accessId } = await import("../tools/build-sw.mjs");
  assert.match(accessId(), /^[0-9a-f]{12}$/);
  assert.ok(readFileSync(new URL("sw.js", root), "utf8").includes(`const ACCESS = "${accessId()}"`));
  assert.ok(readFileSync(new URL("pwa.js", root), "utf8").includes('"pkxd-access"'));
});

test("modules are loaded by fingerprint, so an update never mixes old and new scripts", () => {
  assert.deepEqual(stalePages(), [], "run: node tools/build-sw.mjs");
  const html = readFileSync(new URL("creative.html", root), "utf8");
  const { imports } = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]);
  for (const f of ["creative/js/ui.js", "creative/js/store.js", "bridge/ui.js", "vendor/mp4-muxer/mp4-muxer.mjs"]) assert.match(imports["./" + f], /\?v=[0-9a-f]{8}$/, f);
  assert.ok(html.indexOf("importmap") < html.indexOf('type="module"'));
});
