import { Collection, Comic } from '../types';

const DB_NAME = 'gibiteca-virtual-db';
const DB_VERSION = 1;
const COMICS_STORE = 'comics';
const COLLECTIONS_STORE = 'collections';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(COMICS_STORE)) {
        db.createObjectStore(COMICS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(COLLECTIONS_STORE)) {
        db.createObjectStore(COLLECTIONS_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllComics(): Promise<Comic[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COMICS_STORE, 'readonly');
    const store = tx.objectStore(COMICS_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as Comic[]);
    req.onerror = () => reject(req.error);
  });
}

export async function saveComic(comic: Comic): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COMICS_STORE, 'readwrite');
    tx.objectStore(COMICS_STORE).put(comic);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveAllComics(comics: Comic[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COMICS_STORE, 'readwrite');
    const store = tx.objectStore(COMICS_STORE);
    for (const comic of comics) {
      store.put(comic);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteComic(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COMICS_STORE, 'readwrite');
    tx.objectStore(COMICS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllCollections(): Promise<Collection[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COLLECTIONS_STORE, 'readonly');
    const req = tx.objectStore(COLLECTIONS_STORE).getAll();
    req.onsuccess = () => resolve(req.result as Collection[]);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCollection(collection: Collection): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COLLECTIONS_STORE, 'readwrite');
    tx.objectStore(COLLECTIONS_STORE).put(collection);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveAllCollections(collections: Collection[]): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COLLECTIONS_STORE, 'readwrite');
    const store = tx.objectStore(COLLECTIONS_STORE);
    for (const c of collections) {
      store.put(c);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteCollection(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(COLLECTIONS_STORE, 'readwrite');
    tx.objectStore(COLLECTIONS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
