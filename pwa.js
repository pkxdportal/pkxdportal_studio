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
  if (inTelegram) {
    tgPost("web_app_ready");
    tgPost("web_app_expand");
    // dragging things on a page must not close the app
    tgPost("web_app_setup_swipe_behavior", { allow_vertical_swipe: false });
    tgPost("web_app_setup_closing_behavior", { need_confirmation: true });
    document.documentElement.classList.add("pkxd-in-telegram");
  }
  const browserUrl = () => { const u = new URL(location.href); u.hash = ""; u.searchParams.delete("app"); return u.href; };
  const openInBrowser = () => tgPost("web_app_open_link", { url: browserUrl() });

  /* ---------------- small dialog (pages have different styles, so it brings its own) ---------------- */
  function sheet(title, text, buttons) {
    document.querySelector(".pkxd-app-sheet")?.remove();
    const wrap = document.createElement("div");
    wrap.className = "pkxd-app-sheet";
    wrap.innerHTML = `<style>
      .pkxd-app-sheet{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;background:rgba(5,3,14,.62);font:15px/1.45 Rubik,"Segoe UI",Arial,sans-serif;color:#f6f3ff}
      .pkxd-app-sheet>div{width:min(520px,100%);background:#171127;border:1px solid #3a2d55;border-radius:20px 20px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.45)}
      @media (min-width:700px){.pkxd-app-sheet{align-items:center}.pkxd-app-sheet>div{border-radius:20px}}
      .pkxd-app-sheet b{display:block;font-size:18px;margin-bottom:6px}
      .pkxd-app-sheet p{margin:0 0 14px;color:#c9bfe3;white-space:pre-line}
      .pkxd-app-sheet button{display:block;width:100%;margin-top:8px;padding:13px 14px;border-radius:14px;border:1px solid #4a3a66;background:#221a38;color:#f6f3ff;font:inherit;font-weight:600;cursor:pointer}
      .pkxd-app-sheet button.main{border:0;background:linear-gradient(120deg,#e45fc3,#866bea)}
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
    if (canShare) buttons.push({ label: "📤 Сохранить или отправить", main: true, action: async () => {
      try { await navigator.share({ files: [file], title: name }); }
      catch (e) { if (e && e.name !== "AbortError") { alert("Не получилось: " + (e.message || e)); return true; } }
    } });
    buttons.push({ label: "🌐 Открыть студию в браузере", main: !canShare, action: () => { openInBrowser(); } });
    sheet("Файл готов: " + name + " (" + size + ")",
      canShare
        ? `Внутри Telegram файлы не скачиваются напрямую. Нажми «Сохранить или отправить» и выбери «Сохранить ${kind === "видео" ? "видео" : kind === "картинку" ? "изображение" : "в Файлы"}» или нужный чат.\nЕсли так неудобно, открой студию в браузере: там кнопка «Экспорт» скачивает файлы как обычно.`
        : `Внутри Telegram этот телефон не даёт сохранить ${kind}. Открой студию в браузере: там «Экспорт» скачивает файлы как обычно.\nВажно: работы, сделанные внутри Telegram, хранятся отдельно от браузера. Перенеси их файлом проекта (.pkxdp) или сделай пост сразу в браузере.`,
      buttons);
  }

  /* ---------------- offline app (service worker) ---------------- */
  let registration = null;
  function offerUpdate(worker) {
    if (document.querySelector(".pkxd-app-update")) return;
    const bar = document.createElement("div");
    bar.className = "pkxd-app-update";
    bar.setAttribute("style", "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99999;display:flex;gap:10px;align-items:center;justify-content:space-between;max-width:520px;margin:0 auto;padding:10px 12px;border-radius:14px;background:#221a38;border:1px solid #4a3a66;color:#f6f3ff;font:14px/1.35 Rubik,'Segoe UI',Arial,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45)");
    bar.innerHTML = '<span>Есть новая версия студии.</span><span style="display:flex;gap:6px"><button type="button" data-a="later" style="border:1px solid #4a3a66;background:transparent;color:inherit;border-radius:10px;padding:7px 10px;font:inherit">Потом</button><button type="button" data-a="go" style="border:0;background:linear-gradient(120deg,#e45fc3,#866bea);color:#fff;border-radius:10px;padding:7px 12px;font:inherit;font-weight:700">Обновить</button></span>';
    bar.addEventListener("click", e => {
      const a = e.target.closest("button")?.dataset.a;
      if (a === "later") bar.remove();
      if (a === "go") { bar.remove(); worker.postMessage("pkxd-update"); }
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
      sheet("Установить студию на телефон", "Внутри Telegram установить нельзя. Открой студию в браузере (Chrome на Android, Safari на iPhone) и там нажми «📲 Установить приложение».", [{ label: "🌐 Открыть в браузере", main: true, action: () => { openInBrowser(); } }]);
      return;
    }
    if (state === "ios") {
      sheet("Установить на iPhone", "1. Открой эту страницу в Safari.\n2. Нажми кнопку «Поделиться» (квадрат со стрелкой вверх).\n3. Выбери «На экран «Домой»» и нажми «Добавить».\n\nСтудия появится на экране как приложение и будет открываться без интернета.", []);
      return;
    }
    sheet("Установить студию", "Открой меню браузера (⋮ в Chrome) и выбери «Установить приложение» или «Добавить на главный экран».", []);
  }
  function refreshInstallButtons() {
    const state = installState();
    document.querySelectorAll("[data-pkxd-install]").forEach(el => {
      el.hidden = state === "installed" || state === "none";
      el.textContent = state === "telegram" ? "🌐 Открыть в браузере и установить" : "📲 Установить приложение";
    });
  }
  document.addEventListener("click", e => { if (e.target.closest("[data-pkxd-install]")) { e.preventDefault(); install(); } });
  document.addEventListener("DOMContentLoaded", refreshInstallButtons);

  window.PKXDApp = Object.freeze({
    get inTelegram() { return inTelegram; },
    get installed() { return standalone(); },
    saveFile,
    openInBrowser,
    install,
    checkForUpdate: () => registration?.update()
  });
})();
