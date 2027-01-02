// AI section adapter of PORTAL CREATIVE. Saves a checked imported file into the journal's own database.
//   "creative"       - works from an AI: added to "Работы участников"; with issue data a new issue is created
//   "creative-issue" - a whole project made by Studio (.pkxdp or the old project ZIP): a NEW copy is created
//   "spoiler"        - spoiler from an AI: cards are built (cover, one card per news with its photos, quotes)
//   "post"           - ordinary post from an AI: the AI chose the pages, blocks are stacked on each page
import { store, uid, importImageFile } from "./store.js";
import { newIssue, migrateIssue, DEFAULT_RUBRICS, today } from "./model.js";
import { buildPage } from "./templates.js";
import { TOOLS } from "./tools.js";
import { pagesFromSpoiler } from "./spoiler-cards.js";
import { pagesFromPost } from "./post-cards.js";
import { importVideoFile } from "./video.js";

// Pictures of an AI file -> creative assets. Videos and other files are skipped.
async function importPictures(files) {
  const photos = new Map(), sizes = new Map(), videos = new Map();
  let skipped = 0;
  for (const [ref, file] of files) {
    try {
      if (file.mime.startsWith("video/")) {
        const { video, poster } = await importVideoFile(new File([file.bytes], file.name || ref, { type: file.mime }));
        videos.set(ref, { videoId: video.id, posterId: poster.id });
        sizes.set(poster.id, { width: poster.width, height: poster.height });
        continue;
      }
      if (!file.mime.startsWith("image/")) { skipped++; continue; }
      const asset = await importImageFile(new File([file.bytes], file.name || ref, { type: file.mime }));
      photos.set(ref, asset.id);
      sizes.set(asset.id, { width: asset.width, height: asset.height });
    } catch { skipped++; }
  }
  return { photos, sizes, videos, skipped };
}
const layoutOptions = (report, { photos, sizes, videos = new Map() }) => {
  const info = new Map(report.assets.map(a => [a.id, a]));
  return {
    photoOf: ref => photos.get(ref) || null,
    videoOf: ref => videos.get(ref) || null,
    sizeOf: id => sizes.get(id) || null,
    hintOf: ref => { const a = info.get(ref); return a ? [a.name, a.description].filter(Boolean).join(": ").slice(0, 80) : ""; }
  };
};
// Blocks with {"kind": "page"} separators -> [{ title, blocks }]
export function splitPages(blocks) {
  const pages = [];
  let current = null;
  for (const block of blocks || []) {
    if (block.kind === "page") { current = { title: block.title || "", blocks: [] }; pages.push(current); continue; }
    if (!current) { current = { title: "", blocks: [] }; pages.push(current); }
    current.blocks.push(block);
  }
  return pages.filter(p => p.blocks.length);
}

async function imageSize(blob) {
  try { const bmp = await createImageBitmap(blob); const size = { width: bmp.width, height: bmp.height }; bmp.close?.(); return size; }
  catch { return { width: 0, height: 0 }; }
}

const toolUrl = (tool, id) => (tool && tool !== "magazine" ? `creative.html?tool=${tool}` : "creative.html") + (id ? `#issue=${id}` : "");

export async function saveImported(report, files) {
  if (report.type === "spoiler") return saveSpoiler(report, files);
  if (report.type === "post") return savePost(report, files);
  return report.type === "creative-issue" ? saveIssue(report, files) : saveWorks(report, files);
}

async function saveSpoiler(report, files) {
  const content = report.project;
  const photos = new Map(), sizes = new Map();
  let skipped = 0;
  for (const [ref, file] of files) {
    if (!file.mime.startsWith("image/")) { skipped++; continue; }
    try {
      const asset = await importImageFile(new File([file.bytes], file.name || ref, { type: file.mime }));
      photos.set(ref, asset.id);
      sizes.set(asset.id, { width: asset.width, height: asset.height });
    } catch { skipped++; }
  }
  const info = new Map(report.assets.map(a => [a.id, a]));
  const tool = TOOLS.spoiler;
  const issue = newIssue({ title: content.title, themeId: tool.theme, tool: "spoiler", size: { ...tool.size }, rubrics: [] });
  issue.magazine = "PK XD PORTAL";
  issue.subtitle = "";
  issue.pages = pagesFromSpoiler(content, issue.size, {
    photoOf: ref => photos.get(ref) || null,
    sizeOf: id => sizes.get(id) || null,
    hintOf: ref => { const a = info.get(ref); return a ? [a.name, a.description].filter(Boolean).join(": ").slice(0, 80) : ""; }
  });
  issue.spoiler = {
    styleId: ["classic", "minimal", "magazine"].includes(content.style) ? content.style : "classic",
    sources: content.sources || [], hashtags: content.hashtags || "", notes: content.notes || "", original: content.original || {},
    links: content.blocks.filter(b => b.kind === "link").map(b => ({ title: b.title || "", url: b.url, emoji: b.emoji || "" }))
  };
  await store.putIssue(issue);
  const empty = issue.pages.flatMap(p => p.elements).filter(e => e.type === "image" && e.role === "photo" && !e.assetId).length;
  const parts = [`Готово: ${issue.pages.length} карточек`];
  if (empty) parts.push(`пустых рамок для фото: ${empty} — перетащи в них фото`);
  if (skipped) parts.push(`видео и файлы на карточки не ставятся (${skipped})`);
  if (issue.pages.length > TOOLS.spoiler.maxPages) parts.push(`это больше ${TOOLS.spoiler.maxPages}: в карусель Telegram влезет только ${TOOLS.spoiler.maxPages}, удали или объедини лишние`);
  if (issue.pages.droppedPhotos) parts.push(`на карточку новости встаёт до 6 фото, лишние не поставлены (${issue.pages.droppedPhotos})`);
  return { url: toolUrl("spoiler", issue.id), id: issue.id, message: parts.join(". ") + "." };
}

async function savePost(report, files) {
  const content = report.project;
  const pics = await importPictures(files);
  const [w, hh] = String(content.size || "1080x1350").split("x").map(Number);
  const tool = TOOLS.post;
  const issue = newIssue({ title: content.title, themeId: tool.theme, tool: "post", size: { w: w || 1080, h: hh || 1350 }, rubrics: [] });
  issue.magazine = "PK XD PORTAL";
  issue.subtitle = "";
  issue.pages = pagesFromPost({ pages: splitPages(content.blocks) }, issue.size, layoutOptions(report, pics));
  if (!issue.pages.length) issue.pages = [buildPage("post-photo", issue)];
  const links = content.blocks.filter(b => b.kind === "link" && b.url).map(b => `${b.title || b.url}: ${b.url}`);
  issue.postCaption = [content.caption || "", ...links].filter(Boolean).join("\n");
  issue.notes = content.notes || "";
  await store.putIssue(issue);
  const empty = issue.pages.flatMap(p => p.elements).filter(e => e.type === "image" && e.role === "photo" && !e.assetId).length;
  const parts = [`Готово: ${issue.pages.length} стр.`];
  if (empty) parts.push(`пустых рамок для фото: ${empty} — перетащи в них фото`);
  if (pics.skipped) parts.push(`не открылись файлы: ${pics.skipped}`);
  if (pics.videos.size) parts.push(`видео: ${pics.videos.size} — страницу с видео скачай через «Экспорт → 🎬 Эта страница — видео»`);
  if (issue.postCaption) parts.push("текст поста — в «Экспорт → 📝 Текст поста»");
  return { url: toolUrl("post", issue.id), id: issue.id, message: parts.join(". ") + "." };
}

async function saveIssue(report, files) {
  const map = new Map();
  for (const [oldId, file] of files) {
    const isVideo = file.mime.startsWith("video/");
    if (!file.mime.startsWith("image/") && !isVideo) continue;
    const blob = new Blob([file.bytes], { type: file.mime });
    const id = uid(isVideo ? "vid_" : "img_");
    await store.putAsset({ id, blob, type: file.mime, ...(isVideo ? { kind: "video" } : await imageSize(blob)), name: file.name || oldId, createdAt: Date.now() });
    map.set(oldId, id);
  }
  const issue = migrateIssue(report.project);
  const remap = value => {
    if (!value || typeof value !== "object") return;
    if (typeof value.assetId === "string") value.assetId = map.get(value.assetId) || null;
    if (typeof value.originalAssetId === "string") value.originalAssetId = map.get(value.originalAssetId) || undefined;
    if (typeof value.videoId === "string") value.videoId = map.get(value.videoId) || null;
    Object.values(value).forEach(remap);
  };
  remap(issue);
  Object.assign(issue, { id: uid("issue_"), createdAt: Date.now(), updatedAt: Date.now() });
  await store.putIssue(issue);
  const lost = report.missing.length - report.missing.filter(m => files.has(m.id)).length;
  return { url: toolUrl(issue.tool, issue.id), id: issue.id, message: lost ? `Проект открыт, без ${lost} картинок` : "Проект открыт (это копия, старый не тронут)" };
}

async function saveWorks(report, files) {
  const { works = [], issue: meta, blocks = [] } = report.project;
  const extraPages = splitPages(blocks);
  const sourceOf = new Map(report.assets.map(a => [a.id, a.sourceUrl]));
  let withImage = 0;
  for (const raw of works) {
    const work = {
      id: uid("work_"), status: "new", source: report.legacy ? "import" : "ai", createdAt: Date.now(),
      nick: raw.nick || "", gameId: raw.gameId || "", rubric: raw.rubric || "", title: raw.title || "", description: raw.description || "", link: raw.link || ""
    };
    let file = raw.image ? files.get(raw.image) : null;
    // Old works files could point to pictures on the internet: try once, like before.
    if (!file && raw.image && sourceOf.get(raw.image)) {
      try {
        const blob = await (await fetch(sourceOf.get(raw.image), { mode: "cors", credentials: "omit" })).blob();
        if (/^image\/(png|jpeg|webp|gif)$/.test(blob.type) && blob.size < 30e6) file = { bytes: new Uint8Array(await blob.arrayBuffer()), mime: blob.type, name: "work" };
      } catch { /* the picture stays empty, it can be added in the editor */ }
    }
    if (file && file.mime.startsWith("image/")) {
      try { work.assetId = (await importImageFile(new File([file.bytes], file.name || "work", { type: file.mime }))).id; withImage++; } catch { /* keep the work without a picture */ }
    }
    await store.putWork(work);
  }
  let issueId = null;
  if ((meta && (meta.number || meta.title)) || extraPages.length) {
    const rubrics = await store.getMeta("rubrics", DEFAULT_RUBRICS);
    const issue = newIssue({ number: meta?.number || "1", title: meta?.title || "", rubrics });
    issue.date = meta?.date || today();
    // own pages of the issue (tables, charts, results) stand after the contents
    const pics = extraPages.length ? await importPictures(new Map([...files].filter(([ref]) => !works.some(w => w.image === ref)))) : null;
    const extra = extraPages.length ? pagesFromPost({ pages: extraPages }, issue.size, layoutOptions(report, pics)) : [];
    extra.forEach(page => { page.elements = page.elements.filter(e => e.name !== "Значок Портала" && e.name !== "Название канала" && e.name !== "Канал" && e.name !== "Номер страницы"); page.showHeader = true; page.showFooter = true; });
    issue.pages = [buildPage("cover"), buildPage("toc"), ...extra, buildPage("final")];
    await store.putIssue(issue);
    issueId = issue.id;
  }
  const text = (extraPages.length ? `Своих страниц в выпуске: ${extraPages.length}. ` : "") + `Работ добавлено: ${works.length}${withImage < works.length ? ` (с картинкой: ${withImage})` : ""}. Они во вкладке «Работы» редактора`;
  return { url: issueId ? toolUrl("magazine", issueId) : null, id: issueId, reload: !issueId, message: issueId ? text + ", выпуск создан." : text + "." };
}
