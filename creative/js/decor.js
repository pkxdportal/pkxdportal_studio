// Decorative SVG shapes. Each is drawn in one colour (placeholder %C%) on a 100 x 100 canvas.
export const DECOR = {
  star: { label: "Звезда", svg: '<path fill="%C%" d="M50 4l13 30 32 3-24 21 7 32-28-17-28 17 7-32L5 37l32-3z"/>' },
  sparkle: { label: "Искра", svg: '<path fill="%C%" d="M50 0c4 30 16 42 50 50-34 8-46 20-50 50-4-30-16-42-50-50C34 42 46 30 50 0z"/>' },
  heart: { label: "Сердце", svg: '<path fill="%C%" d="M50 90S6 62 6 32C6 16 18 6 31 6c9 0 15 5 19 12 4-7 10-12 19-12 13 0 25 10 25 26 0 30-44 58-44 58z"/>' },
  play: { label: "Кнопка Play", svg: '<circle cx="50" cy="50" r="48" fill="rgba(0,0,0,.45)" stroke="%C%" stroke-width="5"/><path fill="%C%" d="M40 30l32 20-32 20z"/>' },
  crown: { label: "Корона", svg: '<path fill="%C%" d="M8 30l22 18L50 14l20 34 22-18-8 52H16z"/>' },
  flame: { label: "Огонь", svg: '<path fill="%C%" d="M52 2c6 22 30 30 30 58 0 20-15 36-32 36S18 80 18 62c0-14 8-22 14-30 2 10 6 14 12 16-4-18 4-34 8-46z"/>' },
  snowflake: { label: "Снежинка", svg: '<g stroke="%C%" stroke-width="7" stroke-linecap="round" fill="none"><path d="M50 6v88M12 28l76 44M12 72l76-44"/><path d="M38 12l12 10 12-10M38 88l12-10 12 10M10 42l16-2 0-14M90 58l-16 2 0 14M10 58l16 2 0 14M90 42l-16-2 0-14"/></g>' },
  pumpkin: { label: "Тыква", svg: '<path fill="%C%" d="M50 26c-6-14 4-20 12-22-8 6-8 12-6 22 22-6 40 10 40 34S80 96 50 96 4 84 4 60s18-40 46-34z"/><path fill="rgba(0,0,0,.45)" d="M28 52l10 8-12 4zM72 52l-10 8 12 4zM30 74c10 8 30 8 40 0l-6 10-6-6-6 6-6-6-6 6z"/>' },
  bat: { label: "Летучая мышь", svg: '<path fill="%C%" d="M50 40c4-8 8-10 8-10l2 8c10-6 24-8 38-4-10 4-16 12-16 22-6-6-14-6-18 2-4-4-8-4-10 4l-4-4-4 4c-2-8-6-8-10-4-4-8-12-8-18-2 0-10-6-18-16-22 14-4 28-2 38 4l2-8s4 2 8 10z"/>' },
  sun: { label: "Солнце", svg: '<circle cx="50" cy="50" r="22" fill="%C%"/><g stroke="%C%" stroke-width="7" stroke-linecap="round"><path d="M50 4v14M50 82v14M4 50h14M82 50h14M17 17l10 10M73 73l10 10M17 83l10-10M73 27l10-10"/></g>' },
  wave: { label: "Волна", svg: '<path fill="none" stroke="%C%" stroke-width="8" stroke-linecap="round" d="M4 40c12-14 22-14 32 0s20 14 32 0 22-14 28 0M4 66c12-14 22-14 32 0s20 14 32 0 22-14 28 0"/>' },
  palm: { label: "Пальма", svg: '<path fill="%C%" d="M48 40c-2 20-6 40-14 56h10c6-16 10-34 10-56z"/><path fill="%C%" d="M52 38C40 20 22 18 6 26c16-2 30 4 40 16-16-6-32-2-42 10 14-6 30-6 42 0C40 32 50 14 70 6 58 18 56 28 56 38c10-10 26-14 40-6-14 0-28 6-36 16 14-4 28 0 36 10-12-6-26-8-38-6z"/>' },
  balloon: { label: "Шарик", svg: '<ellipse cx="50" cy="38" rx="28" ry="34" fill="%C%"/><path fill="%C%" d="M44 72h12l-6 8z"/><path fill="none" stroke="%C%" stroke-width="3" d="M50 80c-6 6 6 10 0 18"/>' },
  confetti: { label: "Конфетти", svg: '<g fill="%C%"><rect x="8" y="10" width="14" height="6" rx="2" transform="rotate(30 15 13)"/><rect x="60" y="8" width="14" height="6" rx="2" transform="rotate(-25 67 11)"/><circle cx="40" cy="30" r="5"/><rect x="74" y="44" width="14" height="6" rx="2" transform="rotate(60 81 47)"/><circle cx="18" cy="56" r="4"/><rect x="38" y="66" width="14" height="6" rx="2" transform="rotate(-40 45 69)"/><circle cx="80" cy="84" r="5"/><rect x="12" y="84" width="14" height="6" rx="2" transform="rotate(15 19 87)"/></g>' },
  portal: { label: "Портал", svg: '<g fill="none" stroke="%C%"><ellipse cx="50" cy="50" rx="44" ry="44" stroke-width="7"/><ellipse cx="50" cy="50" rx="30" ry="30" stroke-width="4" opacity=".7"/><ellipse cx="50" cy="50" rx="16" ry="16" stroke-width="3" opacity=".5"/></g>' },
  arrow: { label: "Стрелка", svg: '<path fill="none" stroke="%C%" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" d="M8 70C30 30 60 26 84 36M70 20l16 16-20 10"/>' },
  quote: { label: "Кавычки", svg: '<path fill="%C%" d="M8 56C8 30 22 16 42 12v14c-10 4-16 12-16 20h16v40H8zM56 56c0-26 14-40 34-44v14c-10 4-16 12-16 20h16v40H56z"/>' },
  bubble: { label: "Облачко", svg: '<path fill="%C%" d="M50 8c26 0 46 16 46 38S76 84 50 84c-6 0-12-1-18-3L10 94l8-18C9 69 4 58 4 46 4 24 24 8 50 8z"/>' },
  circle: { label: "Круг", svg: '<circle cx="50" cy="50" r="48" fill="%C%"/>' },
  // drawn details over 3D pictures, like in comics
  drops: { label: "Капли", svg: '<g fill="%C%" stroke="#1a0b2e" stroke-width="3" stroke-linejoin="round"><path d="M26 10c10 14 15 23 15 31a15 15 0 0 1-30 0c0-8 5-17 15-31z"/><path d="M68 34c11 16 17 26 17 35a17 17 0 0 1-34 0c0-9 6-19 17-35z"/></g>' },
  rays: { label: "Лучи удивления", svg: '<g stroke="%C%" stroke-width="9" stroke-linecap="round"><path d="M50 8v26M17 20l17 21M83 20L66 41M5 54l24 7M95 54l-24 7"/></g>' },
  motion: { label: "Линии движения", svg: '<g fill="none" stroke="%C%" stroke-width="7" stroke-linecap="round"><path d="M10 22c26-10 50-10 74 0M20 46c20-7 38-7 56 0M30 70c13-5 25-5 38 0"/></g>' },
  burst: { label: "Вспышка", svg: '<path fill="%C%" stroke="#1a0b2e" stroke-width="3" stroke-linejoin="round" d="M50 4l10 20 18-13-2 22 21-1-14 17 14 17-21-1 2 22-18-13-10 20-10-20-18 13 2-22-21 1 14-17L3 32l21 1-2-22 18 13z"/>' },
  tailLeft: { label: "Хвостик облачка влево", svg: '<path fill="%C%" d="M22 0h66C80 40 56 74 12 92 28 62 30 30 22 0z"/><path fill="none" stroke="#1a0b2e" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" d="M22 8c6 26 4 56-10 84 44-18 66-46 75-84"/>' },
  tailRight: { label: "Хвостик облачка вправо", svg: '<path fill="%C%" d="M78 0H12c8 40 32 74 76 92-16-30-18-62-10-92z"/><path fill="none" stroke="#1a0b2e" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" d="M78 8c-6 26-4 56 10 84C44 74 22 46 13 8"/>' }
};

export function decorUrl(key, color) {
  const item = DECOR[key] || DECOR.star;
  const safe = String(color || "#fff").replace(/[<>"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${item.svg.replace(/%C%/g, safe)}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

// Which shapes are scattered on the page background for each theme decoration set.
export const DECOR_PATTERNS = {
  none: [],
  portal: ["portal", "sparkle", "star"],
  snow: ["snowflake", "sparkle", "snowflake"],
  halloween: ["bat", "pumpkin", "star"],
  summer: ["sun", "wave", "palm"],
  confetti: ["confetti", "balloon", "star"]
};
