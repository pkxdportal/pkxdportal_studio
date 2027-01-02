// Lively post templates: choice by number, chat, dialogue over a screenshot, rate a build.
// Everything is made of ordinary elements (image, text, shape, decor, credit), so every piece stays editable.
import { el } from "./model.js";

const BADGE = "assets/portal-badge.png";
const M = 60;
const INK = "#1a0b2e"; // dark outline of bubbles, works on any picture
const txt = (text, x, y, w, h, extra = {}) => el("text", { name: "Текст", text, x, y, w, h, font: "body", size: 32, weight: 700, color: "@text", lineHeight: 1.2, ...extra });
const isSquare = size => size.h < 1250;

// Small Portal mark and channel link: one line at the bottom, the top belongs to the idea of the post.
function signature(size, extra = {}) {
  const W = size.w, y = size.h - 84;
  return [
    el("image", { name: "Значок Портала", src: BADGE, x: M, y, w: 52, h: 52, fit: "contain", radius: 0, shadow: false }),
    txt("PK XD PORTAL", M + 66, y + 6, 420, 40, { name: "Название", size: 24, weight: 800, letterSpacing: 4, valign: "middle", lineHeight: 1, ...extra }),
    txt("t.me/pkxdportal", W - 360, y + 6, 300, 40, { name: "Канал", size: 24, weight: 800, align: "right", valign: "middle", lineHeight: 1, ...extra })
  ];
}

/* ---------- choice by number ---------- */
export function choiceCard(page, size, count) {
  const W = size.w, H = size.h, sq = isSquare(size);
  const head = sq ? 64 : 84, headH = Math.round(head * 1.05 * 2);
  page.elements.push(
    txt("ВЫБЕРИ НОМЕР", W / 2 - 170, 44, 340, 52, { name: "Рубрика", size: 26, weight: 800, letterSpacing: 2, align: "center", valign: "middle", lineHeight: 1, bg: "@primary", color: INK, radius: 26, padding: 4 }),
    txt("Какой ты\nсегодня?", M, 112, W - 2 * M, headH, { name: "Заголовок", font: "heading", size: head, weight: 400, lineHeight: 1.05, align: "center", valign: "middle", uppercase: true, color: "@accent" }));
  const cols = count === 6 && sq ? 3 : 2, rows = Math.ceil(count / cols), gap = 36;
  const top = 112 + headH + 32, bottom = H - 130;
  const cw = Math.round((W - 2 * M - gap * (cols - 1)) / cols), ch = Math.round((bottom - top - gap * (rows - 1)) / rows);
  const badge = Math.round(Math.min(104, Math.max(72, ch * 0.24)));
  for (let i = 0; i < count; i++) {
    const x = M + (i % cols) * (cw + gap), y = top + Math.floor(i / cols) * (ch + gap);
    const bx = x - 14, by = y + ch - badge + 14;
    page.elements.push(
      el("image", { name: `Картинка ${i + 1}`, slot: i + 1, x, y, w: cw, h: ch, radius: 36, borderWidth: 6, borderColor: "@accent", placeholder: `Картинка ${i + 1}` }),
      txt(String(i + 1), bx, by, badge, badge, { name: `Номер ${i + 1}`, font: "heading", size: Math.round(badge * 0.58), weight: 400, align: "center", valign: "middle", lineHeight: 1, bg: "@accent", color: INK, radius: badge / 2, borderWidth: 6, borderColor: INK }));
  }
  page.elements.push(...signature(size));
}

/* ---------- chat ---------- */
// side: "left" — the other person (with an avatar), "right" — the owner of the phone.
const CHAT = [
  { side: "left", lines: 1, text: "Первое сообщение" },
  { side: "right", lines: 1, text: "Ответ" },
  { side: "left", lines: 2, text: "Сообщение подлиннее,\nна две строки" },
  { side: "right", lines: 1, text: "Короткий ответ" },
  { side: "left", lines: 1, text: "Смешной финал" }
];
export function chatCard(page, size) {
  const W = size.w, H = size.h, sq = isSquare(size);
  const px = sq ? 90 : 110, py = 50, pw = W - 2 * px, ph = H - py - 120, headH = 130;
  page.elements.push(
    el("shape", { name: "Телефон", x: px, y: py, w: pw, h: ph, fill: "@bg", radius: 64, borderWidth: 12, borderColor: INK }),
    el("shape", { name: "Шапка чата", x: px + 12, y: py + 12, w: pw - 24, h: headH, fill: "@surface", radius: 52 }),
    el("image", { name: "Аватарка в шапке", slot: 1, x: px + 44, y: py + 32, w: 90, h: 90, shape: "circle", radius: 45, borderWidth: 4, borderColor: "@primary", shadow: false, placeholder: "+" }),
    txt("Имя", px + 156, py + 34, pw - 220, 50, { name: "Имя", size: 38, weight: 800, lineHeight: 1.1 }),
    txt("в сети", px + 156, py + 82, pw - 220, 34, { name: "Статус", size: 24, weight: 600, color: "@accent", lineHeight: 1.1 }));
  const fs = sq ? 38 : 46, lh = 1.25, pad = sq ? 20 : 26, av = sq ? 72 : 88;
  const heights = CHAT.map(m => Math.round(m.lines * fs * lh + 2 * pad));
  const top = py + headH + 44, room = py + ph - 44 - top;
  const gap = Math.min(sq ? 64 : 96, Math.floor((room - heights.reduce((a, b) => a + b, 0)) / (CHAT.length - 1)));
  let y = top;
  CHAT.forEach((m, i) => {
    const left = m.side === "left", h = heights[i];
    const longest = Math.max(...m.text.split("\n").map(s => s.length));
    const w = Math.min(pw - 150 - av, Math.round(longest * fs * 0.6 + 2 * pad * 1.6 + 16));
    if (left) page.elements.push(el("image", { name: `Аватарка ${i + 1}`, slot: 1, x: px + 36, y: y + h - av, w: av, h: av, shape: "circle", radius: av / 2, shadow: false, placeholder: "+" }));
    page.elements.push(txt(m.text, left ? px + 52 + av : px + pw - 40 - w, y, w, h, { name: `Сообщение ${i + 1}`, size: fs, weight: 600, lineHeight: lh, valign: "middle", bg: left ? "@surface" : "@primary", color: left ? "@text" : INK, radius: 34, padding: pad }));
    y += h + gap;
  });
  page.elements.push(...signature(size));
}

/* ---------- dialogue over a screenshot ---------- */
function bubble(text, x, y, w, h, fill, fontSize, tail) {
  const t = Math.round(h * 0.42);
  return [
    txt(text, x, y, w, h, { name: "Реплика", font: "heading", size: fontSize, weight: 400, lineHeight: 1.12, align: "center", valign: "middle", bg: fill, color: INK, radius: Math.min(70, h / 2), padding: 20, borderWidth: 8, borderColor: INK }),
    el("decor", { name: "Хвостик", decor: tail === "left" ? "tailLeft" : "tailRight", x: tail === "left" ? x + 70 : x + w - 70 - t, y: y + h - 9, w: t, h: t, color: fill })
  ];
}
export function dialogCard(page, size) {
  const W = size.w, H = size.h, sq = isSquare(size);
  page.elements.push(
    el("image", { name: "Скриншот", slot: 1, x: 0, y: 0, w: W, h: H, radius: 0, shadow: false, placeholder: "Перетащи сюда скриншот из игры" }),
    el("shape", { name: "Затемнение снизу", x: 0, y: H - 200, w: W, h: 200, fill: "rgba(0,0,0,0)", fill2: "rgba(26,11,46,0.85)", angle: 180, radius: 0 }),
    ...bubble("Первая реплика,\nсамая громкая", M, sq ? 60 : 80, 720, sq ? 210 : 240, "@primary", sq ? 58 : 66, "left"),
    ...bubble("Тихий ответ", W - M - 470, sq ? 390 : 500, 470, 130, "#d9ffd0", 46, "right"),
    ...signature(size));
}

/* ---------- rate a build ---------- */
export function rateCard(page, size) {
  const W = size.w, H = size.h, sq = isSquare(size), w = W - 2 * M;
  const head = sq ? 62 : 80, top = 54 + Math.round(head * 1.1) + 26;
  const n = 11, gap = 12, d = Math.floor((w - gap * (n - 1)) / n), scaleY = H - 130 - d;
  const photoH = scaleY - 74 - top;
  page.elements.push(
    txt("Оцени постройку", M, 54, w, Math.round(head * 1.1), { name: "Заголовок", font: "heading", size: head, weight: 400, lineHeight: 1.05, align: "center", uppercase: true, color: "@accent" }),
    el("image", { name: "Фото постройки", slot: 1, x: M, y: top, w, h: photoH, radius: 40, borderWidth: 6, borderColor: "@accent", placeholder: "Перетащи сюда фото постройки" }),
    el("credit", { name: "Автор", slot: 1, label: "строителя", x: M + 30, y: top + photoH - 94, w: 460, h: 64 }),
    txt("0 · не моё", M, scaleY - 52, w / 2, 40, { name: "Подпись слева", size: 28, color: "@muted" }),
    txt("10 · шедевр", W / 2, scaleY - 52, w / 2, 40, { name: "Подпись справа", size: 28, align: "right", color: "@muted" }));
  for (let i = 0; i < n; i++) page.elements.push(txt(String(i), M + i * (d + gap), scaleY, d, d, { name: `Балл ${i}`, font: "heading", size: 36, weight: 400, align: "center", valign: "middle", lineHeight: 1, radius: d / 2, bg: i < 4 ? "@surface" : i < 8 ? "@secondary" : "@primary", color: i < 8 ? "#ffffff" : INK }));
  page.elements.push(...signature(size));
}

export const POST_EXTRA_TEMPLATES = [
  { id: "post-choice4", name: "Выбор по номерам · 4", icon: "🔢", hint: "Четыре картинки с цифрами: читатели пишут свой номер", build: (p, s) => choiceCard(p, s, 4) },
  { id: "post-choice6", name: "Выбор по номерам · 6", icon: "🔢", hint: "Шесть картинок с цифрами: читатели пишут свой номер", build: (p, s) => choiceCard(p, s, 6) },
  { id: "post-chat", name: "Переписка", icon: "💬", hint: "Экран телефона с сообщениями персонажей", build: chatCard },
  { id: "post-dialog", name: "Диалог на скриншоте", icon: "🗯️", hint: "Скриншот на всю страницу и две реплики в облачках", build: dialogCard },
  { id: "post-rate", name: "Оцени постройку", icon: "⭐", hint: "Фото, ник строителя и шкала от 0 до 10", build: rateCard }
];
