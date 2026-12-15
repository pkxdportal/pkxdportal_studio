// PK XD PORTAL Studio as an app on the phone.
// GENERATED from tools/sw.template.js by `node tools/build-sw.mjs` — do not edit sw.js by hand.
//
// All files of the studio are kept on the device, so it opens and works without internet
// (and without GitHub). When the site can be reached, a new version is downloaded in the
// background; the page offers «Обновить» and switches only when the person agrees.
const VERSION = "8e7d1c86705f";
const FILES = [
    "404.html",
    "ai-bridge/creative.example.pkxdp.json",
    "ai-bridge/creative.instructions.md",
    "ai-bridge/post.example.pkxdp.json",
    "ai-bridge/post.instructions.md",
    "ai-bridge/spoiler.example.pkxdp.json",
    "ai-bridge/spoiler.instructions.md",
    "ai-bridge.html",
    "assets/app/apple-touch-icon.png",
    "assets/app/icon-192.png",
    "assets/app/icon-512.png",
    "assets/app/icon-maskable-512.png",
    "assets/portal-badge.png",
    "assets/portal-bg.webp",
    "assets/portal-watermark.webp",
    "bridge/bridge.css",
    "bridge/format.js",
    "bridge/glossary-ui.js",
    "bridge/glossary.js",
    "bridge/instructions.js",
    "bridge/names.js",
    "bridge/page.js",
    "bridge/registry.js",
    "bridge/schema.js",
    "bridge/storage.js",
    "bridge/types/blocks.js",
    "bridge/types/creative.js",
    "bridge/types/post.js",
    "bridge/types/spoiler.js",
    "bridge/ui.js",
    "bridge/zip.js",
    "creative/creative.css",
    "creative/js/app.js",
    "creative/js/bridge-adapter.js",
    "creative/js/datavis.js",
    "creative/js/decor.js",
    "creative/js/editor.js",
    "creative/js/emoji-pack.js",
    "creative/js/export.js",
    "creative/js/home.js",
    "creative/js/imagefx.js",
    "creative/js/model.js",
    "creative/js/post-cards.js",
    "creative/js/render.js",
    "creative/js/spoiler-cards.js",
    "creative/js/spoiler-post.js",
    "creative/js/store.js",
    "creative/js/templates-tools.js",
    "creative/js/templates.js",
    "creative/js/tools.js",
    "creative/js/ui.js",
    "creative/js/video.js",
    "creative/js/works.js",
    "creative.html",
    "editor-access.js",
    "editors/avatar-editor.html",
    "editors/avatar-portal.webp",
    "editors/avatar-sample.webp",
    "index.html",
    "manifest.webmanifest",
    "official-rules.js",
    "portal-i18n.js",
    "pwa.js",
    "rules-data.js",
    "rules-update.js",
    "spoiler/js/telegram.js",
    "spoiler/js/templates.js",
    "spoiler.html",
    "studio-app.html",
    "studio-engine.html",
    "studio.html",
    "vendor/html2canvas.min.js",
    "vendor/mp4-muxer/LICENSE",
    "vendor/mp4-muxer/mp4-muxer.mjs"
  ];
const FONTS = [
    "https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Comfortaa:wght@400;700&family=Exo+2:wght@400;600;700;800;900&family=Montserrat:wght@400;600;700;800;900&family=Press+Start+2P&family=Rubik:wght@400;500;600;700;800;900&family=Russo+One&family=Unbounded:wght@400;600;700;800;900&display=swap",
    "https://fonts.googleapis.com/css2?family=Exo+2:wght@400..900&family=Orbitron:wght@400..900&display=swap",
    "https://fonts.googleapis.com/css2?family=Orbitron:wght@400..900&display=swap",
    "https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700&family=Russo+One&display=swap",
    "https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700&family=Russo+One&display=swap"
  ];
const APP_CACHE = "pkxd-studio-" + VERSION;
const FONT_CACHE = "pkxd-studio-fonts";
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
    for (const key of await caches.keys()) if (key.startsWith("pkxd-studio-") && key !== APP_CACHE && key !== FONT_CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data === "pkxd-update") self.skipWaiting();
  if (event.data === "pkxd-version") event.source?.postMessage({ type: "pkxd-version", version: VERSION });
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
  event.respondWith((async () => {
    const cache = await caches.open(APP_CACHE);
    let path = url.pathname.slice(BASE.length);
    if (!path || path.endsWith("/")) path += "index.html";
    // the ?v=… on links only beat the browser cache; the app keeps one copy of each file
    const hit = await cache.match(new URL(path, self.registration.scope).href, { ignoreSearch: true });
    if (hit) return hit;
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
