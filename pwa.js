// The studio as an app: works offline (sw.js), «Установить» on the home screen, and the Telegram mode
// (opened with the «Студия» button of Pixie as a Telegram Mini App).
// Plain script for every page: <script src="pwa.js" defer></script>
(function () {
  "use strict";
  const here = document.currentScript ? new URL(".", document.currentScript.src) : new URL(".", location.href);

  /* ---------------- Telegram Mini App ---------------- */
  const TG_KEY = "pkxd_in_telegram";
  const hash = location.hash || "";
  if (/tgWebApp(Data|Version|Platform)=/.test(hash)) { try { sessionStorage.setItem(TG_KEY, "1"); } catch (e) { /* private mode */ } }
  let inTelegram = false;
  try { inTelegram = sessionStorage.getItem(TG_KEY) === "1"; } catch (e) { /* private mode */ }
  if (!inTelegram && window.TelegramWebviewProxy) inTelegram = true;

  // Same messages as Telegram's own telegram-web-app.js sends (core.telegram.org/api/web-events).
  function tgPost(type, data) {
    const body = JSON.stringify(data || {});
    try {
      if (window.TelegramWebviewProxy && window.TelegramWebviewProxy.postEvent) { window.TelegramWebviewProxy.postEvent(type, body); return; }
      if (window.external && "notify" in window.external) { window.external.notify(JSON.stringify({ eventType: type, eventData: data || {} })); return; }
      window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data || {} }), "*");
    } catch (e) { /* not in Telegram */ }
  }
  // Events from Telegram arrive through window.Telegram.WebView.receiveEvent (phones) or postMessage (web).
  const safe = { top: 0, bottom: 0, left: 0, right: 0 }, content = { top: 0, bottom: 0, left: 0, right: 0 };
  function applyInsets() {
    const root = document.documentElement.style;
    for (const side of ["top", "bottom", "left", "right"]) root.setProperty("--pkxd-" + side, (safe[side] + content[side]) + "px");
  }
  function setFull(on) {
    document.documentElement.classList.toggle("pkxd-tg-full", on);
    try { sessionStorage.setItem("pkxd_tg_full", on ? "1" : "0"); } catch (e) { /* private mode */ }
  }
  function onTelegramEvent(type, data) {
    data = data || {};
    if (type === "safe_area_changed") { Object.assign(safe, data); applyInsets(); }
    if (type === "content_safe_area_changed") { Object.assign(content, data); applyInsets(); }
    if (type === "fullscreen_changed") setFull(!!data.is_fullscreen);
    if (type === "fullscreen_failed" && data.error === "ALREADY_FULLSCREEN") setFull(true);
  }
  if (inTelegram) {
    window.Telegram = window.Telegram || {};
    const previous = window.Telegram.WebView && window.Telegram.WebView.receiveEvent;
    window.Telegram.WebView = Object.assign(window.Telegram.WebView || {}, {
      receiveEvent(type, data) { onTelegramEvent(type, data); if (previous) try { previous(type, data); } catch (e) { /* other listener */ } }
    });
    window.addEventListener("message", e => {
      try { const m = typeof e.data === "string" ? JSON.parse(e.data) : e.data; if (m && m.eventType) onTelegramEvent(m.eventType, m.eventData); } catch (err) { /* not Telegram */ }
    });
    // the whole screen on phones (Telegram 8.0+): only the small close/menu buttons stay on top
    const style = document.createElement("style");
    style.textContent = `
      html.pkxd-tg-full body:not(:has(.pc-editor)) { padding-top: var(--pkxd-top, 0px); padding-bottom: var(--pkxd-bottom, 0px); box-sizing: border-box; }
      html.pkxd-tg-full .pc-editor { box-sizing: border-box; padding-top: var(--pkxd-top, 0px); padding-bottom: var(--pkxd-bottom, 0px); height: 100dvh; }
      html.pkxd-tg-full .pc-menu { top: calc(54px + var(--pkxd-top, 0px)); }
      html.pkxd-tg-full .pkxd-app-sheet > div { padding-bottom: calc(18px + var(--pkxd-bottom, 0px)); }`;
    document.head.append(style);
    tgPost("web_app_ready");
    tgPost("web_app_expand");
    let platform = (/tgWebAppPlatform=([^&]+)/.exec(hash) || [])[1] || "";
    try {
      if (platform) sessionStorage.setItem("pkxd_tg_platform", platform); else platform = sessionStorage.getItem("pkxd_tg_platform") || "";
      // the next page of the studio: Telegram is still full screen
      if (sessionStorage.getItem("pkxd_tg_full") === "1") document.documentElement.classList.add("pkxd-tg-full");
    } catch (e) { /* private mode */ }
    if (/^(ios|android|android_x)$/.test(platform) || window.TelegramWebviewProxy) tgPost("web_app_request_fullscreen");
    tgPost("web_app_request_safe_area");
    tgPost("web_app_request_content_safe_area");
    // dragging things on a page must not close the app
    tgPost("web_app_setup_swipe_behavior", { allow_vertical_swipe: false });
    tgPost("web_app_setup_closing_behavior", { need_confirmation: true });
    document.documentElement.classList.add("pkxd-in-telegram");
  }
  // iPhone ignores «user-scalable=no» in Safari: stop the zoom gesture of the whole page.
  // The editor zooms its card through pointer events, so it keeps working.
  for (const type of ["gesturestart", "gesturechange"]) document.addEventListener(type, e => e.preventDefault(), { passive: false });

  const browserUrl = () => { const u = new URL(location.href); u.hash = ""; u.searchParams.delete("app"); return u.href; };
  const openInBrowser = () => tgPost("web_app_open_link", { url: browserUrl() });

  /* ---------------- small dialog (pages have different styles, so it brings its own) ---------------- */
  function sheet(title, text, buttons) {
    document.querySelector(".pkxd-app-sheet")?.remove();
    const wrap = document.createElement("div");
    wrap.className = "pkxd-app-sheet";
    wrap.innerHTML = `<style>
      .pkxd-app-sheet{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;background:rgba(18,0,42,.78);font:15px/1.45 "Portal Text",Rubik,"Segoe UI",Arial,sans-serif;color:#fff}
      .pkxd-app-sheet>div{width:min(520px,100%);background:#0f0e17;border:1px solid rgba(183,148,255,.42);border-radius:24px 24px 0 0;padding:22px 20px calc(18px + env(safe-area-inset-bottom));box-shadow:0 18px 50px rgba(8,0,24,.5)}
      @media (min-width:700px){.pkxd-app-sheet{align-items:center}.pkxd-app-sheet>div{border-radius:24px}}
      .pkxd-app-sheet b{display:block;font:700 21px/1.2 "Portal Head","Segoe UI",Arial,sans-serif;margin-bottom:8px}
      .pkxd-app-sheet p{margin:0 0 14px;color:#b9b6c6;white-space:pre-line}
      .pkxd-app-sheet button{display:block;width:100%;margin-top:8px;padding:13px 14px;border-radius:14px;border:1px solid rgba(183,148,255,.42);background:#262336;color:#fff;font:700 15px/1.2 "Portal Head","Segoe UI",Arial,sans-serif;cursor:pointer}
      .pkxd-app-sheet button:hover{background:#6200df}
      .pkxd-app-sheet button.main{border:0;background:#00fff9;color:#0f0e17;box-shadow:inset 0 -4px 0 #00b3bd;padding-bottom:16px}
    </style><div role="dialog" aria-modal="true"><b></b><p></p></div>`;
    wrap.querySelector("b").textContent = title;
    wrap.querySelector("p").textContent = text;
    const box = wrap.querySelector("div");
    const close = () => wrap.remove();
    for (const btn of buttons.concat([{ label: "Закрыть" }])) {
      const el = document.createElement("button");
      el.type = "button"; el.textContent = btn.label;
      if (btn.main) el.className = "main";
      el.onclick = async () => { if (btn.action) { const keep = await btn.action(); if (keep) return; } close(); };
      box.append(el);
    }
    wrap.addEventListener("click", e => { if (e.target === wrap) close(); });
    document.body.append(wrap);
    return close;
  }

  /* ---------------- saving files inside Telegram ---------------- */
  // Telegram's own «download» only takes a link to a file on a server, and the studio has no server:
  // the files are made on the phone. So: the phone's «Поделиться» menu (Save video / Save image / Files),
  // or the studio opened in the normal browser, where downloads work.
  function saveFile(blob, name) {
    const file = new File([blob], name, { type: blob.type || "application/octet-stream" });
    let canShare = false;
    try { canShare = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { canShare = false; }
    const kind = /^video\//.test(file.type) ? "видео" : /^image\//.test(file.type) ? "картинку" : "файл";
    const size = blob.size >= 1e6 ? (blob.size / 1e6).toFixed(blob.size > 1e7 ? 0 : 1) + " МБ" : Math.max(1, Math.round(blob.size / 1e3)) + " КБ";
    const buttons = [];
    if (canShare) buttons.push({ label: "Сохранить или отправить", main: true, action: async () => {
      try { await navigator.share({ files: [file], title: name }); }
      catch (e) { if (e && e.name !== "AbortError") { alert("Не получилось: " + (e.message || e)); return true; } }
    } });
    buttons.push({ label: "Открыть студию в браузере", main: !canShare, action: () => { openInBrowser(); } });
    sheet("Файл готов: " + name + " (" + size + ")",
      canShare
        ? `Внутри Telegram файлы не скачиваются напрямую. Нажми «Сохранить или отправить» и выбери «Сохранить ${kind === "видео" ? "видео" : kind === "картинку" ? "изображение" : "в Файлы"}» или нужный чат.\nЕсли так неудобно, открой студию в браузере: там кнопка «Экспорт» скачивает файлы как обычно.`
        : `Внутри Telegram этот телефон не даёт сохранить ${kind}. Открой студию в браузере: там «Экспорт» скачивает файлы как обычно.\nВажно: работы, сделанные внутри Telegram, хранятся отдельно от браузера. Перенеси их файлом проекта (.pkxdp) или сделай пост сразу в браузере.`,
      buttons);
  }

  /* ---------------- offline app (service worker) ---------------- */
  let registration = null;
  const askAccess = worker => new Promise(resolve => {
    if (!worker) { resolve(null); return; }
    const channel = new MessageChannel();
    channel.port1.onmessage = e => resolve(e.data && e.data.access || null);
    worker.postMessage("pkxd-access", [channel.port2]);
    setTimeout(() => resolve(null), 3000);
  });
  async function offerUpdate(worker) {
    // the password was changed: no «Потом», the new version (and the login screen) comes at once
    const [now, next] = await Promise.all([askAccess(navigator.serviceWorker.controller), askAccess(worker)]);
    if (next && now !== next) { worker.postMessage("pkxd-update"); return; }
    if (document.querySelector(".pkxd-app-update")) return;
    const bar = document.createElement("div");
    bar.className = "pkxd-app-update";
    bar.setAttribute("style", "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99999;display:flex;gap:10px;align-items:center;justify-content:space-between;max-width:520px;margin:0 auto;padding:10px 12px;border-radius:18px;background:#0f0e17;border:1px solid rgba(183,148,255,.42);color:#fff;font:14px/1.35 'Portal Text',Rubik,'Segoe UI',Arial,sans-serif;box-shadow:0 18px 50px rgba(8,0,24,.5)");
    bar.innerHTML = '<span>Есть новая версия студии.</span><span style="display:flex;gap:6px"><button type="button" data-a="later" class="pc-btn ghost small">Потом</button><button type="button" data-a="go" class="pc-btn primary small">Обновить</button></span>';
    bar.addEventListener("click", e => {
      const a = e.target.closest("button")?.dataset.a;
      if (a === "later") bar.remove();
      if (a === "go") { bar.remove(); ((registration && registration.waiting) || worker).postMessage("pkxd-update"); }
    });
    document.body.append(bar);
  }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    let reloading = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      // only after «Обновить» (the very first install does not reload the page)
      if (hadController && !reloading) { reloading = true; location.reload(); }
    });
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(new URL("sw.js", here).href, { scope: here.pathname }).then(reg => {
        registration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) offerUpdate(worker);
          });
        });
        // the app may stay open for days: look for a new version now and then
        setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
      }).catch(() => { /* offline mode is optional */ });
    });
  }

  /* ---------------- «Установить на телефон» ---------------- */
  const standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let installEvent = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvent = e; refreshInstallButtons(); });
  window.addEventListener("appinstalled", () => { installEvent = null; refreshInstallButtons(); });

  function installState() {
    if (standalone()) return "installed";
    if (inTelegram) return "telegram";
    if (installEvent) return "prompt";
    if (isIOS) return "ios";
    return "none";
  }
  function install() {
    const state = installState();
    if (state === "prompt") { installEvent.prompt(); installEvent.userChoice.finally(() => { installEvent = null; refreshInstallButtons(); }); return; }
    if (state === "telegram") {
      sheet("Установить студию на телефон", "Внутри Telegram установить нельзя. Открой студию в браузере (Chrome на Android, Safari на iPhone) и там нажми «Установить приложение».", [{ label: "Открыть в браузере", main: true, action: () => { openInBrowser(); } }]);
      return;
    }
    if (state === "ios") {
      sheet("Установить на iPhone", "1. Открой эту страницу в Safari.\n2. Нажми кнопку «Поделиться» (квадрат со стрелкой вверх).\n3. Выбери «На экран «Домой»» и нажми «Добавить».\n\nНа экране появится иконка PORTAL. Студия будет открываться как приложение и работать без интернета.", []);
      return;
    }
    sheet("Установить студию", "Открой меню браузера (⋮ в Chrome) и выбери «Установить приложение» или «Добавить на главный экран».", []);
  }
  function refreshInstallButtons() {
    const state = installState();
    document.querySelectorAll("[data-pkxd-install]").forEach(el => {
      el.hidden = state === "installed" || state === "none";
      el.textContent = state === "telegram" ? "Открыть в браузере и установить" : "Установить приложение";
    });
  }
  document.addEventListener("click", e => { if (e.target.closest("[data-pkxd-install]")) { e.preventDefault(); install(); } });
  document.addEventListener("DOMContentLoaded", refreshInstallButtons);


  /* ---------------- «Файл обновления»: update without the site ---------------- */
  // Olga makes the file while the site opens for her and sends it (Telegram, Pixie); the app of an admin
  // takes it with «Обновить из файла». Only files signed with the studio key are taken
  // (the secret half of the key is not in the repository; see tools/build-sw.mjs).
  const UPDATE_KEY = {"kty": "EC", "crv": "P-256", "x": "k0A2PVS2KXgacAnEE9yrVQAwpKLAnf9YjguxJ7j4RNU", "y": "bos9XC5MtoFlKxR9isXpG5fqooLQ99C0XwztgqlWmgQ"};
  const b64url = text => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4)), c => c.charCodeAt(0));
  const hex = buffer => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, "0")).join("");
  const signedPart = m => JSON.stringify({ format: m.format, version: m.version, date: m.date, files: m.files });
  async function checkSignature(manifest) {
    if (!manifest || manifest.format !== "pkxd-studio-update" || !manifest.signature || !manifest.files) return false;
    const key = await crypto.subtle.importKey("jwk", { ...UPDATE_KEY, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, b64url(manifest.signature), new TextEncoder().encode(signedPart(manifest)));
  }
  const TYPES = { html: "text/html", js: "text/javascript", mjs: "text/javascript", css: "text/css", json: "application/json", webmanifest: "application/manifest+json",
    md: "text/markdown", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml", gif: "image/gif", woff2: "font/woff2", txt: "text/plain" };
  const typeOf = name => (TYPES[(name.split(".").pop() || "").toLowerCase()] || "application/octet-stream") + (/^(text|application\/(json|manifest))/.test(TYPES[(name.split(".").pop() || "").toLowerCase()] || "") ? ";charset=utf-8" : "");
  const zipModule = () => import(new URL("bridge/zip.js", here).href);

  function appVersion() {
    return new Promise(resolve => {
      const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!sw) { resolve(null); return; }
      const done = e => { if (e.data && e.data.type === "pkxd-version") { navigator.serviceWorker.removeEventListener("message", done); resolve(e.data); } };
      navigator.serviceWorker.addEventListener("message", done);
      sw.postMessage("pkxd-version");
      setTimeout(() => resolve(null), 3000);
    });
  }

  async function makeUpdateFile() {
    const raw = path => { const u = new URL(path, here); u.searchParams.set("pkxd-raw", Date.now()); return u.href; };
    const manifestText = await fetch(raw("update-manifest.json"), { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(); return r.text(); })
      .catch(() => { throw new Error("Сайт сейчас не открывается. Файл обновления делается, когда сайт доступен (например, с VPN)."); });
    const manifest = JSON.parse(manifestText);
    if (!(await checkSignature(manifest))) throw new Error("На сайте нет подписанной версии. Напиши об этом в проект.");
    const files = [{ name: "update-manifest.json", data: manifestText }];
    for (const [path, sum] of Object.entries(manifest.files)) {
      const bytes = await fetch(raw(path), { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(path); return r.arrayBuffer(); });
      if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== sum) throw new Error("Сайт как раз обновляется. Подожди пару минут и сделай файл ещё раз.");
      files.push({ name: "files/" + path, data: new Uint8Array(bytes) });
    }
    const { writeZip } = await zipModule();
    const blob = await writeZip(files, "application/zip");
    return { blob, name: `pkxd-studio-obnovlenie-${manifest.date.slice(0, 10)}-${manifest.version.slice(0, 6)}.pkxdu`, manifest };
  }

  async function applyUpdateFile(file) {
    if (!("caches" in window) || !navigator.serviceWorker || !navigator.serviceWorker.controller) throw new Error("Обновление из файла работает в установленной студии (или после первого открытия сайта).");
    const { readZip } = await zipModule();
    let entries;
    try { entries = await readZip(new Uint8Array(await file.arrayBuffer())); } catch (e) { throw new Error("Это не файл обновления студии."); }
    const byName = new Map(entries.map(e => [e.name, e]));
    const manifestEntry = byName.get("update-manifest.json");
    if (!manifestEntry) throw new Error("Это не файл обновления студии.");
    const manifest = JSON.parse(new TextDecoder().decode(await manifestEntry.read()));
    if (!(await checkSignature(manifest))) throw new Error("Файл не подписан студией PK XD PORTAL. Такой файл ставить нельзя.");
    const current = await appVersion();
    if (current && current.version === manifest.version) return { same: true, manifest };
    if (current && current.date && manifest.date < current.date) throw new Error(`Этот файл старее твоей студии (файл от ${fmtDate(manifest.date)}, у тебя версия от ${fmtDate(current.date)}). Попроси свежий файл.`);
    const cache = await caches.open("pkxd-studio-" + manifest.version);
    for (const [path, sum] of Object.entries(manifest.files)) {
      const entry = byName.get("files/" + path);
      if (!entry) throw new Error("В файле обновления не хватает части: " + path);
      const bytes = await entry.read();
      if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== sum) throw new Error("Файл обновления повреждён (" + path + "). Скачай его ещё раз.");
      await cache.put(new URL(path, here).href, new Response(bytes, { headers: { "content-type": typeOf(path) } }));
    }
    const meta = await caches.open("pkxd-studio-meta");
    await meta.put(new URL("__pkxd-current__", here).href, new Response(JSON.stringify({ version: manifest.version, date: manifest.date, source: "file" }), { headers: { "content-type": "application/json" } }));
    await new Promise(resolve => {
      const done = e => { if (e.data && e.data.type === "pkxd-pointer-ok") { navigator.serviceWorker.removeEventListener("message", done); resolve(); } };
      navigator.serviceWorker.addEventListener("message", done);
      navigator.serviceWorker.controller.postMessage("pkxd-pointer");
      setTimeout(resolve, 3000);
    });
    return { same: false, manifest };
  }

  const fmtDate = iso => { try { return new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }); } catch (e) { return iso; } };
  function downloadOrShare(blob, name) {
    if (inTelegram) { saveFile(blob, name); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // The block on the start page: version, «Обновить из файла», «Сделать файл обновления».
  async function fillAppPanel(panel) {
    const info = await appVersion();
    panel.innerHTML = "";
    const line = document.createElement("p");
    line.className = "pkxd-app-version";
    line.textContent = info ? `Версия студии${info.date ? " от " + fmtDate(info.date) : ""}` : "Обновление студии";
    const row = document.createElement("div");
    row.className = "pkxd-app-buttons";
    const button = (label, title, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = label; b.title = title; b.onclick = fn; row.append(b); return b; };
    button("Обновить из файла", "Файл, который прислали в Telegram", () => {
      const input = document.createElement("input");
      input.type = "file";
      input.onchange = async () => {
        const file = input.files && input.files[0]; if (!file) return;
        line.textContent = "Проверяю файл…";
        try {
          const result = await applyUpdateFile(file);
          if (result.same) { line.textContent = "Эта версия уже установлена."; return; }
          sheet("Студия обновлена", `Версия от ${fmtDate(result.manifest.date)} установлена. Студия сейчас перезапустится.`, []);
          setTimeout(() => location.reload(), 1500);
        } catch (err) { line.textContent = ""; sheet("Не получилось обновить", err.message || String(err), []); fillAppPanel(panel); }
      };
      input.click();
    });
    const make = button("Сделать файл обновления", "Для тех, у кого сайт не открывается: отправь им этот файл", async () => {
      make.disabled = true; const old = make.textContent; make.textContent = "Собираю…";
      try { const { blob, name } = await makeUpdateFile(); downloadOrShare(blob, name); }
      catch (err) { sheet("Не получилось", err.message || String(err), []); }
      finally { make.disabled = false; make.textContent = old; }
    });
    panel.append(line, row);
  }
  document.addEventListener("DOMContentLoaded", () => {
    const panel = document.querySelector("[data-pkxd-app-panel]");
    if (!panel) return;
    const fill = () => fillAppPanel(panel);
    if (navigator.serviceWorker && navigator.serviceWorker.controller) fill();
    else if (navigator.serviceWorker) { navigator.serviceWorker.addEventListener("controllerchange", fill, { once: true }); fill(); }
    else fill();
  });

  window.PKXDApp = Object.freeze({
    get inTelegram() { return inTelegram; },
    get installed() { return standalone(); },
    saveFile,
    openInBrowser,
    install,
    checkForUpdate: () => registration?.update(),
    makeUpdateFile,
    applyUpdateFile,
    appVersion
  });
})();
