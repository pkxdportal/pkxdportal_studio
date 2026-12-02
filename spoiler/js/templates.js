// Spoiler styles ("шаблоны оформления"). A style only says HOW the post looks.
// The text, pictures and blocks live in the project, so switching the style never loses anything.
// Built-in styles are presets of the same settings object; a custom style is an edited copy.

export const STYLE_DEFAULTS = {
  id: "classic", name: "Классический стиль Портала", builtIn: true,
  description: "",
  title: { case: "normal", bold: true, emoji: true, prefix: "", suffix: "" },
  subtitleItalic: true,
  blocks: { emoji: true, titleCase: "normal", titleBold: true, titleSuffix: "", inline: false, gap: true, divider: "" },
  quote: "blockquote",                // blockquote | italic | guillemets
  captions: "italic",                 // italic | plain | hidden
  links: "text",                      // text (title is the link) | url (title: url)
  labels: { rumor: "⚠️ Слух:", teaser: "👀 Намёк:" },
  sources: { show: true, prefix: "Источник:" },
  hashtags: "",
  signature: "",
  signatureStyle: "italic",           // bold | italic | plain
  media: "album-top",                 // album-top | separate | per-block | none
  visual: { enabled: false, theme: "portal", size: "1080x1350" },
  ai: { emoji: "many", length: "short", notes: "" }
};

export const BUILT_IN_STYLES = [
  {
    id: "classic", name: "Классический стиль Портала", builtIn: true,
    description: "Главный заголовок, эмодзи у каждой новости, отдельные подзаголовки и короткие описания.",
    signature: "PK XD PORTAL"
  },
  {
    id: "minimal", name: "Минималистичный", builtIn: true,
    description: "Минимум эмодзи, компактные тексты, заголовок и текст новости в одной строке.",
    title: { case: "normal", bold: true, emoji: false, prefix: "", suffix: "" },
    blocks: { emoji: false, titleCase: "normal", titleBold: true, titleSuffix: "", inline: true, gap: false, divider: "" },
    quote: "italic", captions: "hidden", labels: { rumor: "(слух)", teaser: "(намёк)" },
    sources: { show: true, prefix: "Источник:" }, signatureStyle: "plain",
    ai: { emoji: "none", length: "short", notes: "Пиши максимально сжато: одна-две фразы на новость." }
  },
  {
    id: "magazine", name: "Журнальный", builtIn: true,
    description: "Крупный заголовок капсом, тематические блоки с разделителями, фото у каждой новости, цитаты. Можно скачать карточки-картинки.",
    title: { case: "upper", bold: true, emoji: true, prefix: "", suffix: "" },
    blocks: { emoji: true, titleCase: "upper", titleBold: true, titleSuffix: "", inline: false, gap: true, divider: "━━━━━━━━━━━━" },
    quote: "blockquote", captions: "italic", media: "per-block",
    visual: { enabled: true, theme: "portal", size: "1080x1350" },
    signature: "PK XD PORTAL",
    ai: { emoji: "many", length: "medium", notes: "Можно чуть подробнее: 2–4 предложения на новость, сохраняй сюжет и интересные детали. Яркие фразы героев оформляй цитатами." }
  }
];

const isObj = v => v && typeof v === "object" && !Array.isArray(v);
function merge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) out[k] = isObj(v) && isObj(base[k]) ? merge(base[k], v) : v;
  return out;
}

// Full style object with every setting filled in.
export function normalizeStyle(style) {
  const full = merge(STYLE_DEFAULTS, style || {});
  for (const key of Object.keys(full)) if (!(key in STYLE_DEFAULTS)) delete full[key];
  return full;
}

export const builtInStyles = () => BUILT_IN_STYLES.map(normalizeStyle);

export function findStyle(id, custom = []) {
  return normalizeStyle([...custom, ...BUILT_IN_STYLES].find(s => s.id === id) || BUILT_IN_STYLES[0]);
}

export const MEDIA_MODES = {
  "album-top": "Все фото альбомом, текст подписью (если влезает)",
  separate: "Сначала альбом, потом текст отдельным сообщением",
  "per-block": "Каждая новость с фото — отдельное сообщение",
  none: "Только текст (вложения скачиваются отдельно)"
};
