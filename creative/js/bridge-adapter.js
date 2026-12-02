// AI Bridge adapter of PORTAL CREATIVE. Saves a checked imported file into the journal's own database.
//   "creative"       - works from an AI: added to "Работы участников"; with issue data a new issue is created
//   "creative-issue" - a whole project made by Studio (.pkxdp or the old project ZIP): a NEW copy is created
//   "spoiler"        - spoiler from an AI: cards are built (cover, one card per news with its photos, quotes)
import { store, uid, importImageFile } from "./store.js";
import { newIssue, migrateIssue, DEFAULT_RUBRICS, today } from "./model.js";
import { buildPage } from "./templates.js";
import { TOOLS } from "./tools.js";
import { pagesFromSpoiler } from "./spoiler-cards.js";

async function imageSize(blob) {
  try { const bmp = await createImageBitmap(blob); const size = { width: bmp.width, height: bmp.height }; bmp.close?.(); return size; }
  catch { return { width: 0, height: 0 }; }
}

const toolUrl = (tool, id) => (tool && tool !== "magazine" ? `creative.html?tool=${tool}` : "creative.html") + (id ? `#issue=${id}` : "");

export async function saveImported(report, files) {
  if (report.type === "spoiler") return saveSpoiler(report, files);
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

async function saveIssue(report, files) {
  const map = new Map();
  for (const [oldId, file] of files) {
    if (!file.mime.startsWith("image/")) continue;
    const blob = new Blob([file.bytes], { type: file.mime });
    const id = uid("img_");
    await store.putAsset({ id, blob, type: file.mime, ...(await imageSize(blob)), name: file.name || oldId, createdAt: Date.now() });
    map.set(oldId, id);
  }
  const issue = migrateIssue(report.project);
  const remap = value => {
    if (!value || typeof value !== "object") return;
    if (typeof value.assetId === "string") value.assetId = map.get(value.assetId) || null;
    if (typeof value.originalAssetId === "string") value.originalAssetId = map.get(value.originalAssetId) || undefined;
    Object.values(value).forEach(remap);
  };
  remap(issue);
  Object.assign(issue, { id: uid("issue_"), createdAt: Date.now(), updatedAt: Date.now() });
  await store.putIssue(issue);
  const lost = report.missing.length - report.missing.filter(m => files.has(m.id)).length;
  return { url: toolUrl(issue.tool, issue.id), id: issue.id, message: lost ? `Проект открыт, без ${lost} картинок` : "Проект открыт (это копия, старый не тронут)" };
}

async function saveWorks(report, files) {
  const { works, issue: meta } = report.project;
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
  if (meta && (meta.number || meta.title)) {
    const rubrics = await store.getMeta("rubrics", DEFAULT_RUBRICS);
    const issue = newIssue({ number: meta.number || "1", title: meta.title || "", rubrics });
    issue.date = meta.date || today();
    issue.pages = [buildPage("cover"), buildPage("toc"), buildPage("final")];
    await store.putIssue(issue);
    issueId = issue.id;
  }
  const text = `Работ добавлено: ${works.length}${withImage < works.length ? ` (с картинкой: ${withImage})` : ""}. Они во вкладке «Работы» редактора`;
  return { url: issueId ? toolUrl("magazine", issueId) : null, id: issueId, reload: !issueId, message: issueId ? text + ", выпуск создан." : text + "." };
}
