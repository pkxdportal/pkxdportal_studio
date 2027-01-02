// PK XD PORTAL Studio as an app on the phone.
// GENERATED from tools/sw.template.js by `node tools/build-sw.mjs` — do not edit sw.js by hand.
//
// All files of the studio are kept on the device, so it opens and works without internet
// (and without GitHub). When the site can be reached, a new version is downloaded in the
// background; the page offers «Обновить» and switches only when the person agrees.
const VERSION = "4275ac2c8716";
const DATE = "2027-01-02T20:11:15Z"; // when this version was signed (update-manifest.json)
// fingerprint of the studio password (editor-access.js): when it changes, the app updates without asking
const ACCESS = "2d61aaaf2556";
const FILES = [
    "404.html",
    "ai-bridge/avatar.example.pkxdp.json",
    "ai-bridge/avatar.instructions.md",
    "ai-bridge/chests.example.pkxdp.json",
    "ai-bridge/chests.instructions.md",
    "ai-bridge/creative.example.pkxdp.json",
    "ai-bridge/creative.instructions.md",
    "ai-bridge/post.example.pkxdp.json",
    "ai-bridge/post.instructions.md",
    "ai-bridge/rules.example.pkxdp.json",
    "ai-bridge/rules.instructions.md",
    "ai-bridge/spoiler.example.pkxdp.json",
    "ai-bridge/spoiler.instructions.md",
    "ai-bridge.html",
    "assets/app/sign-180.png",
    "assets/app/sign-192.png",
    "assets/app/sign-512.png",
    "assets/app/sign-maskable-512.png",
    "assets/app/sign-tab.png",
    "assets/avatar/badge.webp",
    "assets/avatar/channel-frame.webp",
    "assets/avatar/look-channel.webp",
    "assets/avatar/look-hero.webp",
    "assets/avatar/look-party.webp",
    "assets/avatar/look-scene.webp",
    "assets/avatar/party-back.webp",
    "assets/avatar/portal-back.webp",
    "assets/avatar/portal-front.webp",
    "assets/avatar/winter-scene.webp",
    "assets/fonts/play-cyrillic-400-normal.woff2",
    "assets/fonts/play-cyrillic-700-normal.woff2",
    "assets/fonts/play-latin-400-normal.woff2",
    "assets/fonts/play-latin-700-normal.woff2",
    "assets/fonts/rubik-cyrillic-400-normal.woff2",
    "assets/fonts/rubik-cyrillic-500-normal.woff2",
    "assets/fonts/rubik-cyrillic-700-normal.woff2",
    "assets/fonts/rubik-latin-400-normal.woff2",
    "assets/fonts/rubik-latin-500-normal.woff2",
    "assets/fonts/rubik-latin-700-normal.woff2",
    "assets/fonts/russo-one-cyrillic-400-normal.woff2",
    "assets/fonts/russo-one-latin-400-normal.woff2",
    "assets/pattern-smile.png",
    "assets/portal-badge.png",
    "assets/portal-bg.webp",
    "assets/portal-watermark.webp",
    "assets/rules/back.webp",
    "assets/rules/zornik.webp",
    "assets/themes/fire.webp",
    "assets/themes/halloween.webp",
    "assets/themes/ice.webp",
    "assets/themes/jubilee.webp",
    "assets/themes/neon.webp",
    "assets/themes/newyear.webp",
    "assets/themes/portal.webp",
    "assets/themes/rules.webp",
    "assets/themes/standard.webp",
    "assets/themes/summer.webp",
    "bridge/bridge.css",
    "bridge/format.js",
    "bridge/glossary.js",
    "bridge/instructions.js",
    "bridge/names.js",
    "bridge/page.js",
    "bridge/registry.js",
    "bridge/schema.js",
    "bridge/storage.js",
    "bridge/types/avatar.js",
    "bridge/types/blocks.js",
    "bridge/types/chests.js",
    "bridge/types/creative.js",
    "bridge/types/post.js",
    "bridge/types/rules.js",
    "bridge/types/spoiler.js",
    "bridge/ui.js",
    "bridge/zip.js",
    "creative/creative.css",
    "creative/js/app.js",
    "creative/js/avatar-look.js",
    "creative/js/avatar-style.js",
    "creative/js/bridge-adapter.js",
    "creative/js/datavis.js",
    "creative/js/decor.js",
    "creative/js/editor.js",
    "creative/js/emoji-pack.js",
    "creative/js/export.js",
    "creative/js/home.js",
    "creative/js/icons.js",
    "creative/js/imagefx.js",
    "creative/js/model.js",
    "creative/js/post-cards.js",
    "creative/js/render.js",
    "creative/js/spoiler-cards.js",
    "creative/js/spoiler-post.js",
    "creative/js/store.js",
    "creative/js/templates-post.js",
    "creative/js/templates-tools.js",
    "creative/js/templates.js",
    "creative/js/tools.js",
    "creative/js/ui.js",
    "creative/js/video.js",
    "creative/js/works.js",
    "creative.html",
    "design/portal-ui.css",
    "editor-access.js",
    "editors/avatar-portal.webp",
    "editors/avatar-sample.webp",
    "index.html",
    "manifest.webmanifest",
    "pwa.js",
    "rules-data.js",
    "spoiler/js/telegram.js",
    "spoiler/js/templates.js",
    "spoiler.html",
    "studio-app.html",
    "studio.html",
    "vendor/html2canvas.min.js",
    "vendor/mp4-muxer/LICENSE",
    "vendor/mp4-muxer/mp4-muxer.mjs"
  ];
const FONTS = [
    "https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Comfortaa:wght@400;700&family=Exo+2:wght@400;600;700;800;900&family=Montserrat:wght@400;600;700;800;900&family=Nunito:wght@700;900&family=Orbitron:wght@700;900&family=Press+Start+2P&family=Rubik:wght@400;500;600;700;800;900&family=Russo+One&family=Unbounded:wght@400;600;700;800;900&display=swap"
  ];
const APP_CACHE = "pkxd-studio-" + VERSION;
const FONT_CACHE = "pkxd-studio-fonts";
// «Обновить из файла» (pwa.js) puts a whole version into its own cache and names it here.
const META_CACHE = "pkxd-studio-meta";
const POINTER = new URL("__pkxd-current__", self.registration.scope).href;
async function readPointer() {
  try { const hit = await (await caches.open(META_CACHE)).match(POINTER); return hit ? await hit.json() : null; } catch (e) { return null; }
}
async function writePointer(info) {
  await (await caches.open(META_CACHE)).put(POINTER, new Response(JSON.stringify(info), { headers: { "content-type": "application/json" } }));
}
let active = null; // { name, version, date, source }
async function activeCache() {
  if (active) return active;
  const pointer = await readPointer();
  if (pointer && pointer.version !== VERSION && await caches.has("pkxd-studio-" + pointer.version)) active = { name: "pkxd-studio-" + pointer.version, ...pointer };
  else active = { name: APP_CACHE, version: VERSION, date: DATE, source: "site" };
  return active;
}
async function dropOldCaches(keep) {
  for (const key of await caches.keys()) if (key.startsWith("pkxd-studio-") && !keep.includes(key) && key !== FONT_CACHE && key !== META_CACHE) await caches.delete(key);
}
const BASE = new URL("./", self.registration.scope).pathname;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    await cache.addAll(FILES.map(f => new Request(f, { cache: "reload" })));
    await cacheFonts();
    // the very first install has nothing to replace: start at once
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    // a version from the site is newer than any file the person loaded before it
    const pointer = await readPointer();
    if (!pointer || pointer.version !== VERSION) await writePointer({ version: VERSION, date: DATE, source: "site" });
    active = null;
    await dropOldCaches([APP_CACHE]);
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data === "pkxd-update") self.skipWaiting();
  if (event.data === "pkxd-access" && event.ports[0]) event.ports[0].postMessage({ access: ACCESS });
  if (event.data === "pkxd-version") event.waitUntil(activeCache().then(a => event.source?.postMessage({ type: "pkxd-version", version: a.version, date: a.date, source: a.source })));
  if (event.data === "pkxd-pointer") event.waitUntil((async () => {
    active = null;
    const a = await activeCache();
    await dropOldCaches([APP_CACHE, a.name]);
    event.source?.postMessage({ type: "pkxd-pointer-ok", version: a.version });
  })());
});

// Best effort: without internet for fonts the app still works, with the fallback fonts.
async function cacheFonts() {
  try {
    const cache = await caches.open(FONT_CACHE);
    for (const href of FONTS) {
      const response = await fetch(href);
      if (!response.ok) continue;
      const css = await response.clone().text();
      await cache.put(href, response);
      // only the Russian and Latin letters (Google splits each font into many parts)
      const blocks = css.split("/* ").filter(b => /^(cyrillic|cyrillic-ext|latin|latin-ext) \*\//.test(b) || !/^[a-z-]+ \*\//.test(b));
      const files = blocks.flatMap(b => [...b.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]));
      for (const file of new Set(files)) if (!(await cache.match(file))) await cache.add(file).catch(() => {});
    }
  } catch (e) { /* fonts come later, when a page uses them */ }
}

const isFont = url => url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com";

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (isFont(url)) {
    // fonts: once loaded, always from the phone
    event.respondWith((async () => {
      const cache = await caches.open(FONT_CACHE);
      const hit = await cache.match(request);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok || response.type === "opaque") cache.put(request, response.clone());
      return response;
    })());
    return;
  }

  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  // «Сделать файл обновления» takes the files straight from the site
  if (url.searchParams.has("pkxd-raw")) return;
  event.respondWith((async () => {
    let path = url.pathname.slice(BASE.length);
    if (!path || path.endsWith("/")) path += "index.html";
    const key = new URL(path, self.registration.scope).href;
    // the ?v=… on links only beat the browser cache; the app keeps one copy of each file
    const { name } = await activeCache();
    const hit = (await (await caches.open(name)).match(key, { ignoreSearch: true })) ||
      (name !== APP_CACHE ? await (await caches.open(APP_CACHE)).match(key, { ignoreSearch: true }) : null);
    if (hit) return hit;
    const cache = await caches.open(APP_CACHE);
    try {
      return await fetch(request);
    } catch (err) {
      if (request.mode === "navigate") {
        const home = await cache.match(new URL("index.html", self.registration.scope).href);
        if (home) return home;
      }
      throw err;
    }
  })());
});
