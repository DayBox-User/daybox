import { upgradeRecords } from './migration.js?v=123r1';
export const stores = ['settings', 'events', 'eventExceptions', 'folders', 'memos', 'lists', 'listItems', 'calculations', 'calculationItems', 'projects', 'attachments', 'relations', 'favorites', 'recentItems', 'trash'];
export const defaults = {
  id: 'preferences',
  language: 'ko',
  theme: 'system',
  upcomingCount: 3,
  upcomingDays: 0,
  widgets: ['events', 'memos', 'lists', 'projects'],
  backupDays: 14,
  recentLimit: 20,
  photoPolicy: 'choice',
  weekStart: 0,
  trashDays: 30,
  currency: 'KRW',
  memoView: 'list',
  listView: 'grid',
  currencies: ['KRW', 'JPY', 'USD', 'EUR', 'CNY', 'GBP', 'THB', 'VND', 'TWD', 'AUD', 'HKD', 'SGD']
};
export function openDB() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('DAYBOX_DB', 2);
    let migrationError;
    r.onupgradeneeded = event => {
      const db = r.result;
      for (const name of stores) {
        if (!db.objectStoreNames.contains(name)) {
          const s = db.createObjectStore(name, {
            keyPath: 'id'
          });
          if (name !== 'settings') s.createIndex('updatedAt', 'updatedAt');
          for (const key of {
            memos: ['folderId'],
            listItems: ['listId'],
            calculationItems: ['calculationId'],
            eventExceptions: ['eventId'],
            events: ['startDate'],
            attachments: ['ownerId'],
            relations: ['sourceId', 'targetId']
          }[name] || []) s.createIndex(key, key);
        }
      }
      if (event.oldVersion === 1) upgradeRecords(r.transaction, e => migrationError = e);
    };
    r.onsuccess = () => {
      r.result.onversionchange = () => r.result.close();
      resolve(r.result);
    };
    r.onerror = () => reject(migrationError || r.error);
    r.onblocked = () => reject(new Error('Database blocked: close other DAYBOX tabs'));
  });
}
export function read(db, store, id) {
  return new Promise((resolve, reject) => {
    const r = db.transaction(store).objectStore(store).get(id);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export function write(db, store, value) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, 'readwrite');
    t.objectStore(store).put(value);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Aborted'));
  });
}
export async function touchRecent(db, type, targetId) {
  try {
    const t = db.transaction('recentItems', 'readwrite'),
      s = t.objectStore('recentItems'),
      id = type + ':' + targetId;
    const r = s.getAll();
    r.onsuccess = () => {
      const rows = r.result.filter(x => x.type !== type || x.targetId !== targetId);
      const existing = r.result.find(x => x.type === type && x.targetId === targetId);
      s.put({
        id: existing?.id || id,
        type,
        targetId,
        updatedAt: new Date().toISOString()
      });
      rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(19).forEach(x => s.delete(x.id));
    };
  } catch (e) {
    console.warn(e);
  }
}
