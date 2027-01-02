// Name of the section for working with ChatGPT and Claude. The same words stand in index.html and ai-bridge.html.
export const SECTION_NAME = "Помощник ИИ";

// File names in Latin letters: some browsers save Cyrillic names as "download", and Telegram clients spoil them.
const TRANSLIT = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };

export function fileSlug(text, fallback = "file") {
  return String(text || "").toLowerCase().replace(/[а-яё]/g, ch => TRANSLIT[ch] ?? "")
    .replace(/[^a-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 50) || fallback;
}
