// Sauvegarde automatique vers un dossier local synchronisé par Google Drive pour ordinateur
// (ex. G:\Mon Drive\app1\sauvegardes). Utilise l'API File System Access (Chrome / Edge) :
// le dossier est choisi une fois, son « handle » est conservé dans IndexedDB.
import { todayISO } from './dates';
import { folderMigrated } from './migrateKeys';

const DB_NAME = 'stepstime-backup';
const STORE = 'kv';
// Les anciennes sauvegardes « jalons-sauvegarde-… » comptent aussi dans la rotation.
const FILE_RE = /^(time-out|stepstime|jalons)-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb(mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const fsSupported = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;

export const getFolder = () =>
  folderMigrated.then(() => idb('readonly', (s) => s.get('folder'))).catch(() => null);

/** Ouvre le sélecteur de dossier (doit être appelé suite à un clic). */
export async function pickFolder() {
  const handle = await window.showDirectoryPicker({ id: 'stepstime-backup', mode: 'readwrite' });
  await idb('readwrite', (s) => s.put(handle, 'folder'));
  return handle;
}

export const forgetFolder = () => idb('readwrite', (s) => s.delete('folder'));

/** 'granted' | 'prompt' | 'denied' ; request = true ne fonctionne qu'après un clic. */
export async function folderPermission(handle, request = false) {
  const opts = { mode: 'readwrite' };
  let perm = await handle.queryPermission(opts);
  if (perm !== 'granted' && request) perm = await handle.requestPermission(opts);
  return perm;
}

const serialize = (state) => JSON.stringify({ ...state, activeTimer: null, exportedAt: new Date().toISOString() }, null, 2);

/** Écrit time-out-sauvegarde-AAAA-MM-JJ.json puis ne garde que les `keep` plus récentes. */
export async function writeBackup(handle, state, keep = 8) {
  const name = `time-out-sauvegarde-${todayISO()}.json`;
  const file = await handle.getFileHandle(name, { create: true });
  const w = await file.createWritable();
  await w.write(serialize(state));
  await w.close();
  const names = [];
  for await (const [n, entry] of handle.entries()) if (entry.kind === 'file' && FILE_RE.test(n)) names.push(n);
  names.sort((a, b) => a.slice(-15).localeCompare(b.slice(-15))); // par date
  for (const old of names.slice(0, Math.max(0, names.length - keep))) await handle.removeEntry(old);
  return name;
}

/** Repli pour les navigateurs sans accès aux dossiers : téléchargement du fichier. */
export function downloadBackup(state) {
  const name = `time-out-sauvegarde-${todayISO()}.json`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([serialize(state)], { type: 'application/json' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
  return name;
}

export const isDue = (lastAt, intervalDays) => !lastAt || Date.now() - new Date(lastAt).getTime() >= intervalDays * 86400000;
