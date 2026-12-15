// The studio as an app on the phone: manifest, icons and the offline file list (sw.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { buildServiceWorker, appFiles } from "../tools/build-sw.mjs";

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
