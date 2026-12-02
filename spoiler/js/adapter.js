// AI Bridge adapter of the spoiler builder: saves a checked imported project into the browser.
// Always creates a NEW project, existing ones are never overwritten.
import { db, uid } from "../../bridge/storage.js";
import { newBlock, normalizeProject } from "./model.js";

export async function saveImported(report, files) {
  const map = new Map();
  const missing = {};
  for (const asset of report.assets) {
    const id = uid("a_");
    map.set(asset.id, id);
    const file = files.get(asset.id);
    if (file) {
      const blob = new Blob([file.bytes], { type: file.mime });
      await db.putAsset({ id, blob, mime: file.mime, name: file.name || asset.name, kind: file.kind, size: blob.size, createdAt: Date.now() });
    } else {
      missing[id] = { name: asset.name || asset.id, description: asset.description || "", kind: asset.kind || "image", sourceUrl: asset.sourceUrl || "" };
    }
  }
  const content = report.project;
  const styles = await db.getMeta("spoilerStyles", []);
  const styleIds = ["classic", "minimal", "magazine", ...styles.map(s => s.id)];
  const defaultStyle = await db.getMeta("spoilerDefaultStyle", "classic");
  const project = normalizeProject({
    ...content,
    id: uid("sp_"), type: "spoiler", createdAt: Date.now(), updatedAt: Date.now(),
    styleId: styleIds.includes(content.style) ? content.style : defaultStyle,
    missing, origin: report.manifest.generator || "file"
  });
  delete project.style;
  project.blocks = project.blocks.map(b => {
    const block = { ...newBlock(b.kind), ...b, id: undefined };
    block.id = newBlock(b.kind).id;
    if (block.media) block.media = block.media.map(m => ({ asset: map.get(m.asset) || m.asset, caption: m.caption || "" }));
    return block;
  });
  await db.putProject(project);
  await db.addSnapshot(project, "Импорт из файла");
  const left = Object.keys(missing).length;
  return { url: `spoiler.html#p=${project.id}`, id: project.id, reload: true, message: left ? `Проект открыт. Не хватает файлов: ${left} — их можно добавить в блоках.` : "Проект открыт" };
}
