// Builds sw.js: the list of files the studio app keeps on the phone, and a version made from their contents.
// Run after changing any site file:  node tools/build-sw.mjs        (tests fail if sw.js is out of date)
// node tools/build-sw.mjs --check   only checks, writes nothing.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
// Not needed by the app itself.
const SKIP_DIRS = new Set([".git", ".github", "node_modules", "tests", "tools", ".claude"]);
const SKIP_FILES = new Set(["sw.js", "package.json", "package-lock.json", ".gitignore", "CNAME"]);
const SKIP_EXT = /\.(md|mjs\.map|map|txt|zip|ps1|py)$/i;
const KEEP_MD = /^ai-bridge\//; // instructions for the AI are downloaded from the app

export function appFiles() {
  const out = [];
  const walk = dir => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      const rel = relative(ROOT, full).split(sep).join("/");
      if (statSync(full).isDirectory()) { if (!SKIP_DIRS.has(name) && !name.startsWith(".")) walk(full); continue; }
      if (SKIP_FILES.has(rel) || name.startsWith(".")) continue;
      if (SKIP_EXT.test(name) && !KEEP_MD.test(rel)) continue;
      out.push(rel);
    }
  };
  walk(ROOT);
  return out;
}

export function buildServiceWorker() {
  const files = appFiles();
  const hash = createHash("sha256");
  for (const f of files) { hash.update(f); hash.update(readFileSync(join(ROOT, f))); }
  hash.update(readFileSync(join(ROOT, "tools", "sw.template.js")));
  const version = hash.digest("hex").slice(0, 12);
  // Google Fonts used by the pages: kept on the phone at install, so every font works offline
  const fonts = new Set();
  for (const f of files.filter(f => f.endsWith(".html"))) {
    for (const m of readFileSync(join(ROOT, f), "utf8").matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/g)) fonts.add(m[1].replace(/&amp;/g, "&"));
  }
  const template = readFileSync(join(ROOT, "tools", "sw.template.js"), "utf8");
  return template
    .replace("/*VERSION*/", JSON.stringify(version))
    .replace("/*FONTS*/", JSON.stringify([...fonts].sort(), null, 2).replace(/\n/g, "\n  "))
    .replace("/*FILES*/", JSON.stringify(files, null, 2).replace(/\n/g, "\n  "));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const next = buildServiceWorker();
  let current = "";
  try { current = readFileSync(join(ROOT, "sw.js"), "utf8"); } catch { /* first build */ }
  if (process.argv.includes("--check")) {
    if (current !== next) { console.error("sw.js is out of date: run  node tools/build-sw.mjs"); process.exit(1); }
    console.log("sw.js is up to date");
  } else {
    writeFileSync(join(ROOT, "sw.js"), next);
    console.log(`written sw.js (${appFiles().length} files)`);
  }
}
