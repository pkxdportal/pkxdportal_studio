// PORTAL CREATIVE storage.
// Everything is kept in the browser's IndexedDB (database "portal-creative"):
//   issues  - magazine issues (JSON, without image bytes)
//   assets  - uploaded images as Blobs, referenced by id from elements
//   works   - community works waiting to be placed in an issue (future Pixie inbox)
//   meta    - settings, e.g. the editable list of rubrics
// Images live separately from issues, so autosave stays fast even with many pictures.

const DB_NAME = "portal-creative";
const DB_VERSION = 1;
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("issues")) db.createObjectStore("issues", { keyPath: "id" });
      if (!db.objectStoreNames.contains("assets")) db.createObjectStore("assets", { keyPath: "id" });
      if (!db.objectStoreNames.contains("works")) db.createObjectStore("works", { keyPath: "id" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { dbPromise = null; reject(request.error); };
    request.onblocked = () => reject(new Error("База журнала занята другой вкладкой. Закрой другие вкладки конструктора."));
  });
  return dbPromise;
}

async function tx(storeName, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    let result;
    Promise.resolve(fn(store)).then(value => { result = value; }, reject);
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error("Запись отменена браузером (возможно, не хватает места)."));
  });
}

const req = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export const store = {
  async listIssues() {
    const all = await tx("issues", "readonly", s => req(s.getAll()));
    return all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  },
  getIssue: id => tx("issues", "readonly", s => req(s.get(id))),
  putIssue: issue => tx("issues", "readwrite", s => req(s.put(issue))),
  deleteIssue: id => tx("issues", "readwrite", s => req(s.delete(id))),

  getAsset: id => tx("assets", "readonly", s => req(s.get(id))),
  putAsset: asset => tx("assets", "readwrite", s => req(s.put(asset))),
  deleteAsset: id => tx("assets", "readwrite", s => req(s.delete(id))),
  listAssetIds: () => tx("assets", "readonly", s => req(s.getAllKeys())),

  listWorks: () => tx("works", "readonly", s => req(s.getAll())),
  putWork: work => tx("works", "readwrite", s => req(s.put(work))),
  deleteWork: id => tx("works", "readwrite", s => req(s.delete(id))),

  async getMeta(key, fallback = null) {
    const row = await tx("meta", "readonly", s => req(s.get(key)));
    return row ? row.value : fallback;
  },
  setMeta: (key, value) => tx("meta", "readwrite", s => req(s.put({ key, value }))),

  // Removes images that no issue, work, own template or emoji pack uses any more.
  async collectGarbage() {
    const [issues, works, ids, templates, emoji] = await Promise.all([this.listIssues(), this.listWorks(), this.listAssetIds(), this.getMeta("userTemplates", []), this.getMeta("emojiPack", [])]);
    const used = new Set();
    const visit = value => {
      if (!value || typeof value !== "object") return;
      if (typeof value.assetId === "string") used.add(value.assetId);
      if (typeof value.originalAssetId === "string") used.add(value.originalAssetId);
      if (typeof value.videoId === "string") used.add(value.videoId);
      for (const child of Object.values(value)) visit(child);
    };
    issues.forEach(visit);
    works.forEach(visit);
    visit(templates);
    visit(emoji);
    let removed = 0;
    for (const id of ids) if (!used.has(id)) { await this.deleteAsset(id); removed++; }
    return removed;
  },

  async usage() {
    try {
      const estimate = await navigator.storage?.estimate?.();
      return estimate || null;
    } catch { return null; }
  },
  async persist() {
    try { return await navigator.storage?.persist?.(); } catch { return false; }
  }
};

// Object URLs for image blobs, cached so pages render quickly.
const urlCache = new Map();
export async function assetUrl(assetId) {
  if (!assetId) return "";
  if (urlCache.has(assetId)) return urlCache.get(assetId);
  const asset = await store.getAsset(assetId);
  if (!asset) return "";
  const url = URL.createObjectURL(asset.blob);
  urlCache.set(assetId, url);
  return url;
}
export function cachedAssetUrl(assetId) { return urlCache.get(assetId) || ""; }

export function uid(prefix = "") {
  const random = crypto.getRandomValues(new Uint32Array(2));
  return prefix + Date.now().toString(36) + random[0].toString(36) + random[1].toString(36).slice(0, 4);
}

// Loads a picture from the user's computer, shrinks it to at most 2400 px on the long side
// (a page is 1080 x 1350, so this keeps quality for cropping) and stores it.
export async function importImageFile(file, maxSide = 2400) {
  if (!file || !/^image\//.test(file.type)) throw new Error("Это не картинка.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("Браузер не смог открыть эту картинку.");
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  // really see-through? (a screenshot is PNG too, but has no transparent pixels)
  let alpha = false;
  if (file.type !== "image/jpeg") try {
    const k = Math.min(1, 96 / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k));
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(bitmap, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { alpha = true; break; }
  } catch { alpha = file.type === "image/png" || file.type === "image/webp"; }
  let blob = file;
  const isGif = file.type === "image/gif";
  if (!isGif && (scale < 1 || file.size > 1.5e6)) {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    const type = file.type === "image/png" || file.type === "image/webp" ? "image/webp" : "image/jpeg";
    blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.92));
  }
  bitmap.close?.();
  const asset = { id: uid("img_"), blob, type: blob.type, width, height, alpha, name: file.name || "image", createdAt: Date.now() };
  await store.putAsset(asset);
  return asset;
}
