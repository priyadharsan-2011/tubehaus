// Browser-local offline storage for downloaded videos/audio using IndexedDB.
// Files stay in the user's own browser (never on the server) and play offline.

const DB_NAME = "anytube-offline";
const DB_VER = 1;
const STORE = "videos";

function openDb() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in globalThis)) {
      reject(new Error("IndexedDB is not supported in this browser"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const s = db.createObjectStore(STORE, { keyPath: "id" });
        s.createIndex("savedAt", "savedAt", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open offline storage"));
  });
}

export async function saveOffline(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({
      id: record.id,
      title: record.title || record.id,
      author: record.author || "",
      authorId: record.authorId || "",
      lengthSeconds: Number(record.lengthSeconds) || 0,
      height: Number(record.height) || 0,
      ext: record.ext || "mp4",
      mime: record.mime || "video/mp4",
      size: record.mediaBlob?.size || Number(record.size) || 0,
      savedAt: record.savedAt || Date.now(),
      thumbDataUrl: record.thumbDataUrl || "",
      mediaBlob: record.mediaBlob,
    });
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Failed to save offline")); };
  });
}

export async function getOffline(id) {
  if (!id) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => { db.close(); resolve(req.result || null); };
    req.onerror = () => { db.close(); reject(req.error || new Error("Failed to read offline item")); };
  });
}

export async function hasOffline(id) {
  const item = await getOffline(id).catch(() => null);
  return !!item;
}

export async function listOffline() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result || []).map(({ mediaBlob, ...meta }) => ({
        ...meta,
        size: meta.size || mediaBlob?.size || 0,
      }));
      items.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
      resolve(items);
    };
    req.onerror = () => { db.close(); reject(req.error || new Error("Failed to list offline items")); };
  });
}

export async function deleteOffline(id) {
  if (!id) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Failed to delete offline item")); };
  });
}

export async function fetchThumbDataUrl(videoId) {
  try {
    const r = await fetch(`/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`);
    if (!r.ok) return "";
    const blob = await r.blob();
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onloadend = () => resolve(typeof fr.result === "string" ? fr.result : "");
      fr.onerror = () => resolve("");
      fr.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}
