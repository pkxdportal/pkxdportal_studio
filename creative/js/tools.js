// The studio tools that share one editor: the magazine, rules cards, chest cards and avatars.
// Each tool only differs in page size, templates and which magazine-only panels it shows.
export const TOOLS = {
  magazine: {
    id: "magazine", name: "PORTAL CREATIVE", icon: "📖", accent: "#ffb35c",
    homeTitle: "Посты", aiType: "creative", subtitle: "Обычные посты и выпуски Creative Portal",
    intro: "Обычные посты для канала и выпуски Creative Portal из работ участников. При создании выбери, что нужно.",
    one: "выпуск", newLabel: "Новый пост", back: "← Посты", empty: "Ещё нет ни одного выпуска.",
    size: { w: 1080, h: 1350 }, sizes: null, theme: "standard",
    features: { rubrics: true, works: true, credits: true, issueMeta: true, header: true }
  },
  // Ordinary channel post. Lives in the «Посты» section next to Creative Portal issues.
  post: {
    id: "post", name: "Пост", icon: "📝", accent: "#ffb35c", hidden: true, home: "magazine", aiType: "post",
    homeTitle: "Посты", subtitle: "Пост для канала",
    intro: "", one: "пост", newLabel: "Новый пост", back: "← Посты", empty: "",
    size: { w: 1080, h: 1350 }, sizes: [[1080, 1350, "1080 × 1350 (как пост)"], [1080, 1080, "1080 × 1080 (квадрат)"], [1080, 1920, "1080 × 1920 (история)"]], theme: "portal",
    features: {},
    firstPages: ["post-photo"]
  },
  rules: {
    id: "rules", name: "Правила", icon: "🛡️", accent: "#ff6fd2",
    homeTitle: "Карточки правил", subtitle: "Правила чатов PK XD PORTAL",
    intro: "Карточки правил собираются из официального текста (русский или английский). Любой текст можно поправить прямо на карточке.",
    one: "набор", newLabel: "Новые карточки", back: "← Наборы", empty: "Ещё нет ни одного набора карточек.",
    size: { w: 1080, h: 1080 }, sizes: [[1080, 1080, "1080 × 1080 (как раньше)"], [1080, 1350, "1080 × 1350 (вытянутая)"]], theme: "portal",
    features: { language: true },
    firstPages: ["rules-penalties", "rules-filters", "rules-important"]
  },
  chests: {
    id: "chests", name: "Сундуки", icon: "🎁", accent: "#5fe0a8",
    homeTitle: "Карточки сундуков", subtitle: "Серии карточек с пронумерованными фото",
    intro: "Шаблоны с окнами для фото. Каждая страница — отдельная карточка, а весь набор скачивается одним ZIP.",
    one: "серия", newLabel: "Новая серия", back: "← Серии", empty: "Ещё нет ни одной серии.",
    size: { w: 1080, h: 1350 }, sizes: [[1080, 1350, "1080 × 1350 (как пост)"], [1080, 1080, "1080 × 1080 (квадрат)"], [1080, 1920, "1080 × 1920 (история)"]], theme: "portal",
    features: {},
    firstPages: ["chest-2"]
  },
  spoiler: {
    id: "spoiler", name: "Спойлеры", icon: "📰", accent: "#ffd479",
    homeTitle: "Спойлеры PK XD", subtitle: "Карточки спойлеров и текст поста для Telegram",
    intro: "Спойлеры карточками (до 10, как в карусели Telegram): обложка, новости с фото, цитаты. Быстрее всего через ИИ: «🤖 ИИ → Скачать инструкции», отправь их в ChatGPT или Claude вместе со спойлером, а ответ импортируй — карточки и текст поста соберутся сами.",
    one: "спойлер", newLabel: "Новые спойлеры", back: "← Спойлеры", empty: "Ещё нет ни одного спойлера.",
    size: { w: 1080, h: 1350 }, sizes: [[1080, 1350, "1080 × 1350 (как пост)"], [1080, 1080, "1080 × 1080 (квадрат)"]], theme: "portal",
    features: { postText: true }, aiType: "spoiler", maxPages: 10, noTools: ["shape", "ring"],
    firstPages: ["spoiler-cover", "spoiler-news", "spoiler-final"]
  },
  avatar: {
    id: "avatar", name: "Аватарки", icon: "🧑‍🎨", accent: "#5fc8ff",
    homeTitle: "Аватарки", subtitle: "Фон, портал, рамка, фото и надпись",
    intro: "Квадратные аватарки 1080 × 1080. Можно убрать фон у фото по цвету, добавить свечение, полосы и рамку.",
    one: "аватарка", newLabel: "Новая аватарка", back: "← Аватарки", empty: "Ещё нет ни одной аватарки.",
    size: { w: 1080, h: 1080 }, sizes: null, theme: "portal",
    features: {},
    firstPages: ["avatar-portal"]
  }
};

export function currentTool() {
  const id = new URLSearchParams(location.search).get("tool");
  const tool = TOOLS[id] || TOOLS.magazine;
  return tool.home ? TOOLS[tool.home] : tool;
}
export const toolOf = issue => TOOLS[issue?.tool] || TOOLS.magazine;
