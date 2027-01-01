// Builds sw.js: the list of files the studio app keeps on the phone, and a version made from their contents.
// Run after changing any site file:  node tools/build-sw.mjs        (tests fail if sw.js is out of date)
// node tools/build-sw.mjs --check   only checks, writes nothing.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { createHash, createPrivateKey, sign } from "node:crypto";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
// Not needed by the app itself.
const SKIP_DIRS = new Set([".git", ".github", "node_modules", "tests", "tools", ".claude"]);
const SKIP_FILES = new Set(["sw.js", "update-manifest.json", "package.json", "package-lock.json", ".gitignore", "CNAME"]);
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

// Secret key for update files. It is NOT in the repository (the repository is public).
export const KEY_PATH = process.env.PKXD_SIGNING_KEY || "/mnt/project-files/studio-signing/update-key.pem";

const sha256 = data => createHash("sha256").update(data).digest("hex");

export function versionOf(files) {
  const hash = createHash("sha256");
  for (const f of files) { hash.update(f); hash.update(readFileSync(join(ROOT, f))); }
  hash.update(readFileSync(join(ROOT, "tools", "sw.template.js")));
  return hash.digest("hex").slice(0, 12);
}

// What the app checks before it takes an «файл обновления»: each file's fingerprint, signed with the secret key.
export const signedPart = m => JSON.stringify({ format: m.format, version: m.version, date: m.date, files: m.files });
export function buildUpdateManifest(previous = null) {
  const files = appFiles();
  const version = versionOf(files);
  const list = {};
  for (const f of files) list[f] = sha256(readFileSync(join(ROOT, f)));
  const date = previous && previous.version === version ? previous.date : new Date().toISOString().slice(0, 19) + "Z";
  const manifest = { format: "pkxd-studio-update", version, date, files: list };
  const key = createPrivateKey(readFileSync(KEY_PATH));
  manifest.signature = sign("sha256", Buffer.from(signedPart(manifest)), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return manifest;
}

// The password check of the studio (hash + login key); a new password gives a new id.
export function accessId() {
  const text = readFileSync(join(ROOT, "editor-access.js"), "utf8");
  const hash = text.match(/const HASH="([0-9a-f]{64})"/);
  const key = text.match(/const STORAGE_KEY="([^"]+)"/);
  if (!hash || !key) throw new Error("editor-access.js: HASH or STORAGE_KEY not found");
  return createHash("sha256").update(hash[1] + "|" + key[1]).digest("hex").slice(0, 12);
}

// After an update a browser may still hold a script of the old version for some minutes (GitHub Pages
// allows 10) and mix it with new ones, and then a page does not open. So every module gets an address
// with its own fingerprint: an import map in the page, written here between the two marks.
export const MODULE_PAGES = ["creative.html", "ai-bridge.html"];
export function withModuleMap(html) {
  const imports = {};
  for (const f of appFiles()) {
    if (!/\.m?js$/.test(f)) continue;
    const text = readFileSync(join(ROOT, f));
    if (/^(import|export)\b/m.test(text)) imports["./" + f] = `./${f}?v=${sha256(text).slice(0, 8)}`;
  }
  return html
    .replace(/<!-- modules -->[\s\S]*?<!-- \/modules -->/, () => `<!-- modules --><script type="importmap">${JSON.stringify({ imports })}</script><!-- /modules -->`)
    .replace(/(<script type="module" src=")([^"?]+)[^"]*"/g, (all, start, src) => imports["./" + src] ? `${start}${imports["./" + src].slice(2)}"` : all);
}
export const stalePages = () => MODULE_PAGES.filter(f => { const html = readFileSync(join(ROOT, f), "utf8"); return html !== withModuleMap(html); });

export function buildServiceWorker() {
  const files = appFiles();
  const version = versionOf(files);
  let date = null;
  try { const m = JSON.parse(readFileSync(join(ROOT, "update-manifest.json"), "utf8")); if (m.version === version) date = m.date; } catch { /* not signed yet */ }
  // Google Fonts used by the pages: kept on the phone at install, so every font works offline
  const fonts = new Set();
  for (const f of files.filter(f => f.endsWith(".html"))) {
    for (const m of readFileSync(join(ROOT, f), "utf8").matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/g)) fonts.add(m[1].replace(/&amp;/g, "&"));
  }
  const template = readFileSync(join(ROOT, "tools", "sw.template.js"), "utf8");
  return template
    .replace("/*VERSION*/", JSON.stringify(version))
    .replace("/*DATE*/", JSON.stringify(date))
    .replace("/*ACCESS*/", JSON.stringify(accessId()))
    .replace("/*FONTS*/", JSON.stringify([...fonts].sort(), null, 2).replace(/\n/g, "\n  "))
    .replace("/*FILES*/", JSON.stringify(files, null, 2).replace(/\n/g, "\n  "));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes("--check");
  if (check && stalePages().length) { console.error("module addresses are out of date: run  node tools/build-sw.mjs"); process.exit(1); }
  // pages first: the version is made from their contents too
  if (!check) for (const f of stalePages()) writeFileSync(join(ROOT, f), withModuleMap(readFileSync(join(ROOT, f), "utf8")));
  const next = buildServiceWorker();
  let current = "";
  try { current = readFileSync(join(ROOT, "sw.js"), "utf8"); } catch { /* first build */ }
  if (check) {
    if (current !== next) { console.error("sw.js is out of date: run  node tools/build-sw.mjs"); process.exit(1); }
    console.log("sw.js is up to date");
  } else {
    let previous = null;
    try { previous = JSON.parse(readFileSync(join(ROOT, "update-manifest.json"), "utf8")); } catch { /* first build */ }
    try {
      const manifest = buildUpdateManifest(previous);
      // a signature differs every time it is made: rewrite the file only when the version changed
      if (!previous || previous.version !== manifest.version) writeFileSync(join(ROOT, "update-manifest.json"), JSON.stringify(manifest, null, 1) + "\n");
      console.log("update-manifest.json: version " + manifest.version + " from " + manifest.date);
    } catch (err) {
      console.error("!! update-manifest.json NOT signed: no key at " + KEY_PATH + " (" + err.message + "). Update files will not work for this version.");
      process.exitCode = 1;
    }
    // sw.js carries the date of the signed version, so it is written after the manifest
    writeFileSync(join(ROOT, "sw.js"), buildServiceWorker());
    console.log(`written sw.js (${appFiles().length} files)`);
  }
}
