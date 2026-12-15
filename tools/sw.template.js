// PK XD PORTAL Studio as an app on the phone.
// GENERATED from tools/sw.template.js by `node tools/build-sw.mjs` — do not edit sw.js by hand.
//
// All files of the studio are kept on the device, so it opens and works without internet
// (and without GitHub). When the site can be reached, a new version is downloaded in the
// background; the page offers «Обновить» and switches only when the person agrees.
const VERSION = /*VERSION*/;
const FILES = /*FILES*/;
const FONTS = /*FONTS*/;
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
