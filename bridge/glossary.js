// Dictionary of official PK XD names and terms. There is no screen for it in Studio: new words are
// added here, then run `node tools/build-ai-files.mjs` and `node tools/build-sw.mjs`.
// The list goes into every AI instruction file and is used to check imported texts.
//   { term: "Glitch", ru: "Глитч", avoid: ["Глюк"], note: "имя персонажа, не переводить" }

export const DEFAULT_GLOSSARY = [
  { term: "PK XD", ru: "PK XD", avoid: [], note: "название игры, не переводить и не склонять" },
  { term: "PK XD PORTAL", ru: "PK XD PORTAL", avoid: [], note: "название нашего канала" },
  { term: "Glitch", ru: "Глитч", avoid: ["Глюк"], note: "имя персонажа, по смыслу не переводить" },
  { term: "Premium Pass", ru: "премиум пасс", avoid: ["премиум-пропуск", "премиальный пропуск"], note: "на картинках: жёлтый или радужный билетик, шкала уровней" }
];

const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

export function normalizeGlossary(list) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const term = clean(raw?.term, 80), ru = clean(raw?.ru, 80);
    if (!term && !ru) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const avoid = (Array.isArray(raw?.avoid) ? raw.avoid : String(raw?.avoid || "").split(/[,;]/)).map(a => clean(a, 80)).filter(Boolean).slice(0, 10);
    out.push({ term, ru, avoid, note: clean(raw?.note, 200) });
  }
  return out;
}

// The built-in list goes first and wins, so new and corrected names reach every browser.
export function withOwnWords(own) {
  return normalizeGlossary([...DEFAULT_GLOSSARY, ...(Array.isArray(own) ? own : [])]);
}

export function glossaryMarkdown(list) {
  const rows = normalizeGlossary(list);
  if (!rows.length) return ["Словарь пока пуст."];
  const esc = s => s.replace(/\|/g, "\\|");
  return [
    "| Оригинал | Как писать по-русски | Как НЕ писать | Пояснение |",
    "| --- | --- | --- | --- |",
    ...rows.map(r => `| ${esc(r.term)} | **${esc(r.ru)}** | ${esc(r.avoid.join(", ")) || "—"} | ${esc(r.note) || ""} |`)
  ];
}

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A word that starts with the wrong variant ("Глюк", "Глюка", "Глюком"), not inside another word.
const wrongRe = word => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(word)}\\p{L}{0,2}(?![\\p{L}\\p{N}])`, "giu");

// Finds wrong variants in texts. texts: [{ where, text }] -> [{ where, found, ru, term }]
export function checkTexts(texts, list) {
  const hits = [];
  for (const entry of normalizeGlossary(list)) {
    for (const wrong of entry.avoid) {
      const re = wrongRe(wrong);
      for (const { where, text } of texts) {
        for (const m of String(text || "").matchAll(re)) hits.push({ where, found: m[0], ru: entry.ru, term: entry.term });
      }
    }
  }
  return hits;
}

// Replaces exact wrong words (same form only) with the right name.
export function fixText(text, list) {
  let out = String(text || "");
  for (const entry of normalizeGlossary(list)) {
    for (const wrong of entry.avoid) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(wrong)}(?![\\p{L}\\p{N}])`, "gu"), entry.ru);
  }
  return out;
}
