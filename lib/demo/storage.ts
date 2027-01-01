import { blank, persistent, type Workspace } from "./model";
export const dbName = "compass-portfolio";
export type StorageMode = "browser" | "temporary";
export function openStorage(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 2);
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      reject(new Error("Storage timeout"));
    }, 3500);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      if (e.oldVersion < 1) db.createObjectStore("local");
      if (e.oldVersion < 2) {
        const store = req.transaction!.objectStore("local");
        const old = store.get("history");
        old.onsuccess = () => {
          // v1 stored a list of threads. Do not migrate any sensitive profile data.
          const chats: Array<{ id: string; title: string; turns: [] }> = (
            old.result || []
          ).map(({ id, title, turns }: Workspace["chats"][number]) => ({
            id,
            title,
            turns,
          }));
          store.delete("history");
          store.put({ chats, current: chats[0]?.id || "" }, "workspace");
        };
      }
    };
    req.onsuccess = () => {
      clearTimeout(timer);
      if (expired) {
        req.result.close();
        return;
      }
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => {
      clearTimeout(timer);
      reject(req.error);
    };
  });
}
// Compare within the same read/write transaction so a stale tab cannot resurrect deleted evidence.
const snapshots = new WeakMap<IDBDatabase, string>();
export function transaction(
  db: IDBDatabase,
  next?: Workspace,
): Promise<Workspace> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("local", next ? "readwrite" : "readonly");
    const store = tx.objectStore("local");
    const request = store.get("workspace");
    let snapshot: string;
    request.onsuccess = () => {
      const previous = JSON.stringify(request.result ?? null);
      snapshot = previous;
      if (!next) return;
      try {
        if (next.chats.length && previous !== snapshots.get(db)) {
          tx.abort();
          return;
        }
        const safe = persistent(next);
        if (safe.chats.length) {
          store.put(safe, "workspace");
          snapshot = JSON.stringify(safe);
        } else {
          store.clear();
          snapshot = "null";
        }
      } catch {
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      snapshots.set(db, snapshot);
      resolve(next || request.result || blank());
    };
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
export async function restore() {
  try {
    const db = await openStorage();
    const data = persistent(await transaction(db));
    return { db, data };
  } catch {
    return { db: null, data: blank() };
  }
}
