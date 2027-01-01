// PORTAL CREATIVE data model: page size, themes, rubrics, issues and pages.
import { uid } from "./store.js";

export const PAGE_W = 1080;
export const PAGE_H = 1350;
export const SCHEMA = 1;
export const HEADER_H = 112;
export const pageSize = issue => issue?.size || { w: PAGE_W, h: PAGE_H };
export const FOOTER_H = 70;

export const FONTS = [
  { id: "Russo One", label: "Russo One (крупные заголовки)" },
  { id: "Unbounded", label: "Unbounded (широкий)" },
  { id: "Exo 2", label: "Exo 2 (как в студии)" },
  { id: "Rubik", label: "Rubik (простой)" },
  { id: "Montserrat", label: "Montserrat" },
  { id: "Comfortaa", label: "Comfortaa (мягкий)" },
  { id: "Orbitron", label: "Orbitron (как на аватарке канала, английские буквы)" },
  { id: "Nunito", label: "Nunito (как имя на аватарке бота)" },
  { id: "Press Start 2P", label: "Press Start 2P (пиксели)" },
  { id: "Caveat", label: "Caveat (рукописный)" }
];

// Colour tokens. An element colour can be "@primary" etc.: it then follows the issue theme,
// so changing the main colour of the issue repaints every page at once.
export const TOKENS = [
  { id: "@primary", label: "Основной" },
  { id: "@secondary", label: "Второй" },
  { id: "@accent", label: "Акцент" },
  { id: "@text", label: "Текст" },
  { id: "@muted", label: "Приглушённый" },
  { id: "@surface", label: "Плашка" },
  { id: "@bg", label: "Фон" }
];

export const THEMES = {
  standard: {
    id: "standard", name: "Стандартное", emoji: "🌀",
    colors: { primary: "#ff4fd8", secondary: "#7c5cff", accent: "#5ff2ff", bg: "#120a2a", bg2: "#2a0f4a", surface: "#1d1240", text: "#ffffff", muted: "#c9bfff" },
    fonts: { heading: "Russo One", body: "Rubik" }, decor: "portal"
  },
  newyear: {
    id: "newyear", name: "Новогоднее", emoji: "🎄",
    colors: { primary: "#ff3b5c", secondary: "#1fbf75", accent: "#ffe27a", bg: "#0b1d3a", bg2: "#123a6b", surface: "#10284d", text: "#ffffff", muted: "#bcd6ff" },
    fonts: { heading: "Russo One", body: "Rubik" }, decor: "snow"
  },
  halloween: {
    id: "halloween", name: "Хеллоуинское", emoji: "🎃",
    colors: { primary: "#ff7a1a", secondary: "#9b4dff", accent: "#b6ff3b", bg: "#120814", bg2: "#2b0e2e", surface: "#22102a", text: "#fff4e8", muted: "#e1c3a8" },
    fonts: { heading: "Russo One", body: "Rubik" }, decor: "halloween"
  },
  summer: {
    id: "summer", name: "Летнее", emoji: "🌴",
    colors: { primary: "#ff6f61", secondary: "#00b4d8", accent: "#ffd166", bg: "#0d4f6b", bg2: "#1aa6a6", surface: "#0e5c73", text: "#ffffff", muted: "#d9f6ff" },
    fonts: { heading: "Unbounded", body: "Rubik" }, decor: "summer"
  },
  portal: {
    id: "portal", name: "Портал", emoji: "🔮", watermark: true,
    colors: { primary: "#ff5cc8", secondary: "#9b6bff", accent: "#ffe36a", bg: "#1a0b2e", bg2: "#3a1452", surface: "#2a1243", text: "#ffffff", muted: "#e2cdf5" },
    fonts: { heading: "Russo One", body: "Exo 2" }, decor: "none"
  },
  // Look of the rules cards (the same as in the first rules editor): portal picture, watermark over the cards.
  rules: {
    id: "rules", name: "Правила", emoji: "🛡️", watermark: true, watermarkTop: true, corners: "#090b20", bgSrc: "assets/rules/back.webp", tools: ["rules"],
    colors: { primary: "#ff79dc", secondary: "#9174ff", accent: "#ffe36a", bg: "#120a22", bg2: "#1c0f38", surface: "#30144e", text: "#f8fbff", muted: "#cfc8da" },
    fonts: { heading: "Exo 2", body: "Exo 2" }, decor: "none"
  },
  fire: {
    id: "fire", name: "Огонь", emoji: "🔥", watermark: true,
    colors: { primary: "#ff6a3d", secondary: "#ff2e63", accent: "#ffd166", bg: "#1e0a0a", bg2: "#4a1410", surface: "#3a1512", text: "#ffffff", muted: "#ffd9c8" },
    fonts: { heading: "Russo One", body: "Exo 2" }, decor: "none"
  },
  ice: {
    id: "ice", name: "Лёд", emoji: "🧊", watermark: true,
    colors: { primary: "#4fc3ff", secondary: "#6b7bff", accent: "#b5f4ff", bg: "#071a33", bg2: "#123c66", surface: "#0f2c52", text: "#ffffff", muted: "#cde8ff" },
    fonts: { heading: "Russo One", body: "Exo 2" }, decor: "none"
  },
  neon: {
    id: "neon", name: "Неон", emoji: "💚", watermark: true,
    colors: { primary: "#39ff88", secondary: "#00d1ff", accent: "#f7ff4a", bg: "#04130d", bg2: "#0b3324", surface: "#0c2a1f", text: "#ffffff", muted: "#c8ffe3" },
    fonts: { heading: "Russo One", body: "Exo 2" }, decor: "none"
  },
  jubilee: {
    id: "jubilee", name: "Юбилейное", emoji: "🎉",
    colors: { primary: "#ffcf4a", secondary: "#ff4fa3", accent: "#7df9ff", bg: "#1a1030", bg2: "#3b1460", surface: "#2a1748", text: "#ffffff", muted: "#f3dcff" },
    fonts: { heading: "Unbounded", body: "Rubik" }, decor: "confetti"
  }
};

// Looks offered in a section (some belong to one section only).
export const themesFor = toolId => Object.values(THEMES).filter(t => !t.tools || t.tools.includes(toolId));

export const DECOR_SETS = [
  { id: "none", label: "Без украшений" },
  { id: "portal", label: "Порталы и звёзды" },
  { id: "snow", label: "Снежинки" },
  { id: "halloween", label: "Тыквы и летучие мыши" },
  { id: "summer", label: "Солнце и волны" },
  { id: "confetti", label: "Конфетти" }
];

export const DEFAULT_RUBRICS = [
  { id: "concepts", emoji: "💡", name: "Концепты", color: "#ffd23f" },
  { id: "edits", emoji: "🎬", name: "Эдиты", color: "#ff4f6d" },
  { id: "arts", emoji: "🎨", name: "Арты", color: "#ff4fd8" },
  { id: "wallpapers", emoji: "📱", name: "Обои", color: "#5ff2ff" },
  { id: "packs", emoji: "🧩", name: "Эмодзи- и стикерпаки", color: "#9b7bff" },
  { id: "builds", emoji: "🏗️", name: "Строительство", color: "#3ddc84" },
  { id: "rofls", emoji: "😂", name: "Рофлы", color: "#ff9f1c" }
];

export const clone = value => JSON.parse(JSON.stringify(value));

export function today() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

export function resolveColor(value, theme) {
  if (typeof value !== "string" || !value) return "transparent";
  if (value[0] === "@") {
    const [name, alpha] = value.slice(1).split(":"), color = theme.colors[name] || "#ff00ff";
    if (!alpha) return color;
    const n = parseInt(color.slice(1), 16); // "@primary:0.3" = theme colour, 30% visible
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${Number(alpha) || 0})`;
  }
  return value.replace(/["'<>;{}]/g, "");
}
export function resolveFont(value, theme) {
  if (value === "heading") return theme.fonts.heading;
  if (value === "body") return theme.fonts.body;
  return value || theme.fonts.body;
}

export const themeData = t => ({ id: t.id, colors: clone(t.colors), fonts: clone(t.fonts), decor: t.decor, watermark: !!t.watermark, watermarkChecked: true, ...(t.bgSrc ? { bgSrc: t.bgSrc } : {}), ...(t.watermarkTop ? { watermarkTop: true } : {}), ...(t.corners ? { corners: t.corners } : {}) });

export function newIssue({ number = 1, title = "Выпуск", themeId = "standard", rubrics = DEFAULT_RUBRICS, tool = "magazine", size = null } = {}) {
  const theme = clone(THEMES[themeId] || THEMES.standard);
  const issue = {
    id: uid("issue_"), schema: SCHEMA, kind: "portal-creative-issue", tool, size: size || { w: PAGE_W, h: PAGE_H },
    magazine: "PORTAL CREATIVE", subtitle: "Творческий Портал",
    number, date: today(), title, status: "draft",
    createdAt: Date.now(), updatedAt: Date.now(),
    theme: themeData(theme),
    rubrics: clone(rubrics),
    pages: []
  };
  return issue;
}

export function newPage(template = "blank") {
  return { id: uid("page_"), template, rubricId: null, title: "", showHeader: true, showFooter: true, background: { mode: "theme" }, elements: [] };
}

const BASE = { x: 0, y: 0, w: 200, h: 100, rot: 0, opacity: 1, locked: false, hidden: false };
export function el(type, props) {
  const defaults = {
    text: { text: "Текст", font: "body", size: 40, weight: 600, color: "@text", align: "left", valign: "top", lineHeight: 1.2, letterSpacing: 0, uppercase: false, italic: false, bg: "", padding: 0, radius: 0, shadow: false, stroke: false, glow: "", glowSize: 24 },
    image: { assetId: null, src: "", fit: "cover", posX: 50, posY: 50, zoom: 1, radius: 28, borderWidth: 0, borderColor: "@primary", shadow: true, placeholder: "Перетащи сюда картинку", brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, glow: "", glowSize: 30 },
    shape: { shape: "rect", fill: "@surface", fill2: "", angle: 135, radius: 32, borderWidth: 0, borderColor: "@primary", stripeWidth: 26, stripeGap: 70, strength: 0.6 },
    ring: { color: "@primary", color2: "@accent", thickness: 46, glow: 36 },
    decor: { decor: "star", color: "@accent" },
    credit: { nick: "", gameId: "", link: "", color: "@text", bg: "@primary", textColor: "#ffffff", size: 30 },
    link: { label: "Смотреть", url: "", color: "#ffffff", bg: "@secondary", size: 30 },
    rubric: { size: 30 },
    toc: { size: 34, color: "@text" },
    video: { videoId: null, assetId: null, fit: "cover", posX: 50, posY: 50, zoom: 1, radius: 28, borderWidth: 0, borderColor: "@primary", shadow: true, sound: true, placeholder: "Перетащи сюда видео" },
    table: { rows: [["Что", "Сколько"], ["Пример", "1"]], header: true, stripe: true, size: 30, align: "left", color: "@text", headBg: "@primary", headColor: "#ffffff", cellBg: "@surface", radius: 20 },
    chart: { chart: "bar", data: [{ label: "Пример 1", value: 3 }, { label: "Пример 2", value: 5 }], unit: "", showValues: true, size: 26, color: "@text" }
  }[type];
  return { id: uid("el_"), type, name: "", ...BASE, ...defaults, ...props };
}

export function rubricOf(issue, page) {
  return issue.rubrics.find(r => r.id === page.rubricId) || null;
}

const WATERMARK_TOOLS = new Set(["rules", "chests", "spoiler"]);

// Upgrades older saved issues. Keep it additive so drafts never get lost.
export function migrateIssue(issue) {
  if (!issue || typeof issue !== "object") throw new Error("Файл не похож на выпуск PORTAL CREATIVE.");
  issue.schema = issue.schema || 1;
  issue.tool = issue.tool || "magazine";
  issue.size = issue.size || { w: PAGE_W, h: PAGE_H };
  issue.magazine = issue.magazine || "PORTAL CREATIVE";
  issue.subtitle = issue.subtitle ?? "Творческий Портал";
  issue.theme = issue.theme || clone(THEMES.standard);
  issue.theme.colors = { ...THEMES.standard.colors, ...(issue.theme.colors || {}) };
  issue.theme.fonts = { ...THEMES.standard.fonts, ...(issue.theme.fonts || {}) };
  // Rules, chest and spoiler cards always had the PK XD PORTAL pattern in mind: switch it on once for
  // older projects (the flag remembers it, so turning it off in «Оформление» later stays off).
  if (WATERMARK_TOOLS.has(issue.tool) && !issue.theme.watermarkChecked) {
    issue.theme.watermark = true;
    issue.theme.watermarkChecked = true;
  }
  issue.rubrics = Array.isArray(issue.rubrics) ? issue.rubrics : clone(DEFAULT_RUBRICS);
  issue.pages = Array.isArray(issue.pages) ? issue.pages : [];
  for (const page of issue.pages) {
    page.id = page.id || uid("page_");
    page.elements = Array.isArray(page.elements) ? page.elements : [];
    page.background = page.background || { mode: "theme" };
    if (page.showHeader === undefined) page.showHeader = true;
    if (page.showFooter === undefined) page.showFooter = true;
  }
  return issue;
}

// Collects every credited author and link of an issue (for the Telegram post).
export function collectCredits(issue) {
  const rows = [];
  issue.pages.forEach((page, index) => {
    const rubric = rubricOf(issue, page);
    for (const item of page.elements) {
      if (item.hidden) continue;
      if (item.type === "credit" && (item.nick || item.gameId)) {
        rows.push({ page: index + 1, rubric: rubric ? `${rubric.emoji} ${rubric.name}` : "", nick: item.nick || "", gameId: item.gameId || "", link: item.link || "" });
      }
      if (item.type === "link" && item.url) {
        rows.push({ page: index + 1, rubric: rubric ? `${rubric.emoji} ${rubric.name}` : "", nick: "", gameId: "", link: item.url, label: item.label });
      }
    }
  });
  return rows;
}

export function creditsText(issue) {
  const rows = collectCredits(issue);
  const lines = [`${issue.magazine} № ${issue.number} · ${issue.date}`, issue.title ? `«${issue.title}»` : "", ""];
  if (!rows.length) lines.push("Авторы пока не указаны.");
  let lastPage = 0;
  for (const row of rows) {
    if (row.page !== lastPage) {
      lines.push("", `Страница ${row.page}${row.rubric ? " · " + row.rubric : ""}`);
      lastPage = row.page;
    }
    if (row.nick || row.gameId) {
      const who = [row.nick ? (row.nick.startsWith("@") ? row.nick : row.nick) : "", row.gameId ? `ID ${row.gameId}` : ""].filter(Boolean).join(" · ");
      lines.push(`➤ ${who}${row.link ? " — " + row.link : ""}`);
    } else {
      lines.push(`🔗 ${row.label || "Ссылка"}: ${row.link}`);
    }
  }
  const authors = [...new Set(rows.filter(r => r.nick).map(r => r.nick))];
  lines.push("", `Всего авторов: ${authors.length}`);
  if (authors.length) lines.push("Спасибо: " + authors.join(", "));
  return lines.filter((line, i, all) => !(line === "" && all[i - 1] === "")).join("\n").trim() + "\n";
}
