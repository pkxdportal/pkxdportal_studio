// One set of line icons for the whole studio (24 × 24, drawn with the text colour; size: .ico in design/portal-ui.css).
// Labels in the code keep a short sign in front ("🗑 Удалить"), which is easy to read there; on a button
// h() in ui.js swaps that sign for the icon. Text that people typed themselves is never touched.
const PATHS = {
  text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
  doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  page: '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 18l5-5 3 3 4-5 4.5 5"/>',
  backdrop: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 15l3-3 2 2 2.5-3 2.5 4z"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0M16 5.500a3 3 0 0 1 0 5M17.5 14a6 6 0 0 1 3.5 5"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  save: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  undo: '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4"/>',
  redo: '<path d="M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  keys: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M4 4l16 16M9.5 5.900A9 9 0 0 1 12 5.500c6 0 9.5 6.5 9.5 6.500a17 17 0 0 1-2.8 3.500M6 7.500A17 17 0 0 0 2.5 12S6 18.5 12 18.500a9 9 0 0 0 4-1"/>',
  download: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V4.500M7 9.500l5-5 5 5M5 20h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  shape: '<rect x="4" y="6" width="16" height="12" rx="2"/>',
  star: '<path d="M12 3.500l2.6 5.5 6 .8-4.4 4.1 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.800l6-.8z"/>',
  ring: '<circle cx="12" cy="12" r="8"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4.2 4.2 0 0 0 7 0M9 9.500h.01M15 9.500h.01"/>',
  table: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 10h17M3.5 14.500h17M10 5v14"/>',
  chart: '<path d="M4 20h16M7 16v-4M12 16V6M17 16V9"/>',
  shuffle: '<path d="M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c1.8 0 3-1.3 4-3M13.5 10c1-1.7 2.2-3 4-3H21M18 4l3 3-3 3M18 14l3 3-3 3"/>',
  tag: '<path d="M4 4h8l8 8-8 8-8-8zM8 8h.01"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  layers: '<path d="M12 4l9 4.5-9 4.5-9-4.500zM3 13l9 4.5 9-4.5"/>',
  palette: '<path d="M12 3.500a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.6-2-.6-1.6.3-2.8 2-2.800h2c1.8 0 2.9-1.5 2.9-3.7 0-4.7-3.8-8.5-8.5-8.500z"/><path d="M8 11h.01M11.5 7.500h.01M16 9.500h.01"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  top: '<path d="M5 4h14M12 20V8M7 13l5-5 5 5"/>',
  bottom: '<path d="M5 20h14M12 4v12M7 11l5 5 5-5"/>',
  left: '<path d="M4 5v14M20 12H8M13 7l-5 5 5 5"/>',
  right: '<path d="M20 5v14M4 12h12M11 7l5 5-5 5"/>',
  hcenter: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
  vcenter: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3"/>',
  erase: '<path d="M9 5h11v14H9l-6-7zM12 9l5 6M17 9l-5 6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  wand: '<path d="M4 20L15 9M17.5 3v4M15.5 5h4M20 11v3M18.5 12.500h3M9 4v3M7.5 5.500h3"/>',
  reset: '<path d="M4 5v5h5M4.5 10a8 8 0 1 1-.5 4"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  book: '<path d="M12 6.500C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.500V5C17 4.5 14 5 12 6.500zM12 6.500v13"/>',
  shield: '<path d="M12 3l7.5 2.500v6c0 4.6-3 7.8-7.5 9.5-4.5-1.7-7.5-4.9-7.5-9.500v-6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  chest: '<path d="M3 11V9a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v2zM3 11v8h18v-8M10 9.500h4v4.500h-4z"/>',
  avatar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 19a6 6 0 0 1 11 0"/>',
  ai: '<path d="M10 4l1.7 5.300L17 11l-5.3 1.700L10 18l-1.7-5.300L3 11l5.3-1.700zM18.5 15v5M16 17.500h5M18.5 3.500v3M17 5h3"/>',
  folder: '<path d="M3 6h6l2 2.500h10V19H3z"/>',
  inbox: '<path d="M12 3v8M8.5 8l3.5 3.500L15.5 8M4 13h4l1.5 3h5L16 13h4v6H4z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.500a2.5 2.5 0 1 1 3.5 2.300c-.7.3-1 .8-1 1.700M12 16.500h.01"/>',
  clip: '<path d="M19 11l-7.5 7.500a4.5 4.5 0 0 1-6.5-6.500L12.5 4.500a3 3 0 0 1 4.3 4.300L9.5 16a1.5 1.5 0 0 1-2-2L14 7.5"/>',
  check: '<path d="M5 12.500l4.5 4.500L19 7"/>'
};

// sign in front of a label → icon
const SIGNS = {
  "🖼": "image", "🎬": "video", "📦": "box", "👥": "users", "📋": "copy", "📝": "doc", "💾": "save", "←": "back", "↶": "undo", "↷": "redo", "＋": "plus",
  "⌨": "keys", "👁": "eye", "👀": "eye", "🙈": "eyeoff", "⬇": "download", "⬆": "upload", "✕": "close", "▭": "shape", "✦": "star", "⭐": "star", "◯": "ring",
  "😀": "smile", "▦": "table", "📊": "chart", "🔀": "shuffle", "🌄": "backdrop", "👤": "user", "🏷": "tag", "📄": "page", "⚙": "sliders", "🗂": "layers", "🎨": "palette",
  "↑": "up", "▲": "up", "↓": "down", "▼": "down", "⤒": "top", "⤓": "bottom", "⇤": "left", "⇥": "right", "↔": "hcenter", "↕": "vcenter", "🗑": "trash", "🔁": "repeat",
  "⌫": "erase", "🔒": "lock", "🔓": "unlock", "✎": "edit", "⧉": "copy", "🪄": "wand", "↺": "reset", "🔗": "link", "📑": "list", "📖": "book", "🛡": "shield", "🎁": "chest",
  "📰": "eye", "🧑‍🎨": "avatar", "🤖": "ai", "✨": "ai", "📁": "folder", "📥": "inbox", "❔": "help", "📎": "clip", "✓": "check", "T": "text"
};
const LABEL = new RegExp(`^(${Object.keys(SIGNS).filter(s => s !== "T").sort((a, b) => b.length - a.length).join("|")}|T(?= ))\\uFE0F?\\s*`);

export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "ico");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = PATHS[name] || "";
  return svg;
}

// "🗑 Удалить" → [icon, "Удалить"]; a label without a known sign comes back as it is.
export function splitLabel(text) {
  const m = LABEL.exec(text);
  return m ? { name: SIGNS[m[1]], rest: text.slice(m[0].length) } : { name: null, rest: text };
}
export function withIcon(text) {
  const { name, rest } = splitLabel(String(text));
  return name ? [icon(name), rest].filter(Boolean) : [text];
}
// A lone sign ("🖼", "T"), for lists and menus.
export const signIcon = sign => { const name = SIGNS[String(sign || "").replace(/\uFE0F/g, "")]; return name ? icon(name) : sign || ""; };
