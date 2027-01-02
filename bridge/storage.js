// Browser storage for the newer Studio tools (spoiler builder, glossary, AI section settings).
// IndexedDB "pkxd-studio":
//   projects  - projects of any type ({ id, type, ... })
//   assets    - files as Blobs ({ id, blob, mime, name, size, createdAt })
//   meta      - settings: glossary, custom spoiler styles, default style
//   snapshots - saved versions of projects ({ id, projectId, at, label, data })
// PORTAL CREATIVE keeps its own database "portal-creative" (unchanged).
import { withOwnWords } from "./glossary.js";

const DB_NAME = "pkxd-studio";
const DB_VERSION = 1;
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("projects")) db.createObjectStore("projects", { keyPath: "id" });
      if (!db.objectStoreNames.contains("assets")) db.createObjectStore("assets", { keyPath: "id" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
      if (!db.objectStoreNames.contains("snapshots")) db.createObjectStore("snapshots", { keyPath: "id" }).createIndex("projectId", "projectId");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { dbPromise = null; reject(request.error); };
    request.onblocked = () => reject(new Error("База Studio занята другой вкладкой. Закрой другие вкладки Studio."));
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
const req = request => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });

export function uid(prefix = "") {
  const random = crypto.getRandomValues(new Uint32Array(2));
  return prefix + Date.now().toString(36) + random[0].toString(36) + random[1].toString(36).slice(0, 4);
}

export const db = {
  async listProjects(type) {
    const all = await tx("projects", "readonly", s => req(s.getAll()));
    return all.filter(p => !type || p.type === type).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  },
  getProject: id => tx("projects", "readonly", s => req(s.get(id))),
  putProject: project => tx("projects", "readwrite", s => req(s.put(project))),
  async deleteProject(id) {
    await tx("projects", "readwrite", s => req(s.delete(id)));
    const snaps = await this.listSnapshots(id);
    for (const snap of snaps) await tx("snapshots", "readwrite", s => req(s.delete(snap.id)));
  },

  getAsset: id => tx("assets", "readonly", s => req(s.get(id))),
  putAsset: asset => tx("assets", "readwrite", s => req(s.put(asset))),
  deleteAsset: id => tx("assets", "readwrite", s => req(s.delete(id))),
  listAssetIds: () => tx("assets", "readonly", s => req(s.getAllKeys())),

  async getMeta(key, fallback = null) {
    const row = await tx("meta", "readonly", s => req(s.get(key)));
    return row ? row.value : fallback;
  },
  setMeta: (key, value) => tx("meta", "readwrite", s => req(s.put({ key, value }))),

  listSnapshots: projectId => tx("snapshots", "readonly", s => req(s.index("projectId").getAll(projectId))).then(list => list.sort((a, b) => b.at - a.at)),
  async addSnapshot(project, label, keep = 30) {
    const snap = { id: uid("snap_"), projectId: project.id, at: Date.now(), label, data: JSON.parse(JSON.stringify(project)) };
    await tx("snapshots", "readwrite", s => req(s.put(snap)));
    const list = await this.listSnapshots(project.id);
    for (const old of list.slice(keep)) await tx("snapshots", "readwrite", s => req(s.delete(old.id)));
    return snap;
  },

  // Built-in names plus the words that editors added in this browser while Studio had a dictionary screen (until 2027).
  async glossary() { return withOwnWords(await this.getMeta("glossary", [])); },

  // Deletes files that no project and no saved version uses.
  async collectGarbage() {
    const [projects, ids] = await Promise.all([this.listProjects(), this.listAssetIds()]);
    const snaps = await tx("snapshots", "readonly", s => req(s.getAll()));
    const used = new Set();
    const visit = v => {
      if (!v || typeof v !== "object") return;
      if (typeof v.asset === "string") used.add(v.asset);
      Object.values(v).forEach(visit);
    };
    projects.forEach(visit);
    snaps.forEach(visit);
    let removed = 0;
    for (const id of ids) if (!used.has(id)) { await this.deleteAsset(id); removed++; }
    return removed;
  }
};

const urlCache = new Map();
export async function assetUrl(id) {
  if (!id) return "";
  if (urlCache.has(id)) return urlCache.get(id);
  const asset = await db.getAsset(id);
  if (!asset) return "";
  const url = URL.createObjectURL(asset.blob);
  urlCache.set(id, url);
  return url;
}
