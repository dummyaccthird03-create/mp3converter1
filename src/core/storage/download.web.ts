// Web storage adapter for the MP3 converter.
//
// expo-file-system/legacy has no real web backend (documentDirectory is null),
// so on the web we persist files in IndexedDB keyed by a virtual path and stream
// downloads with fetch(). Metro resolves this file instead of ./download.ts for
// the web platform via the .web.ts extension.

const DB_NAME = 'mp3_converter_files';
const STORE = 'files';

export const APP_DIR = 'idb://app/';
export const DOWNLOADS_DIR = 'idb://downloads/';
export const OUTPUT_DIR = 'idb://output/';

export interface DownloadProgress {
  totalBytesWritten: number;
  totalBytesExpected: number;
  percent: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function idbGet(key: string): Promise<string | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => {
      db.close();
      resolve(req.result as string | undefined);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      Array.prototype.slice.call(bytes.subarray(i, i + chunk)) as number[],
    );
  }
  return btoa(binary);
}

export function base64ToBytes(input: string): Uint8Array {
  const binary = atob(input);
  const len = binary.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function concatChunks(chunks: Uint8Array[], total: number): Uint8Array {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export async function getAppDir(): Promise<string> {
  return APP_DIR;
}

export async function getDownloadsDir(): Promise<string> {
  return DOWNLOADS_DIR;
}

export async function getOutputDir(): Promise<string> {
  return OUTPUT_DIR;
}

export async function downloadFile(
  uri: string,
  fileName: string,
  onProgress?: (p: DownloadProgress) => void,
): Promise<string> {
  const res = await fetch(uri);
  if (!res.ok) throw new Error(`Download failed with status ${res.status}`);

  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body?.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.length;
        onProgress?.({
          totalBytesWritten: received,
          totalBytesExpected: total,
          percent: total > 0 ? Math.round((received / total) * 100) : 0,
        });
      }
    }
  } else {
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    chunks.push(bytes);
    received = bytes.length;
  }

  const bytes = concatChunks(chunks, received);
  const key = DOWNLOADS_DIR + fileName;
  await idbSet(key, bytesToBase64(bytes));
  onProgress?.({
    totalBytesWritten: received,
    totalBytesExpected: received,
    percent: 100,
  });
  return key;
}

export async function fileSize(uri: string): Promise<number> {
  const b64 = await idbGet(uri);
  if (!b64) return 0;
  const clean = b64.replace(/=+$/, '');
  return Math.floor((clean.length * 3) / 4);
}

export async function deleteFile(uri: string): Promise<void> {
  await idbDelete(uri);
}

export async function readFileBase64(uri: string): Promise<string> {
  const b64 = await idbGet(uri);
  if (b64 == null) throw new Error(`File not found: ${uri}`);
  return b64;
}

export async function writeFileBase64(uri: string, contents: string): Promise<void> {
  await idbSet(uri, contents);
}

export async function listDirectory(_dir: string): Promise<string[]> {
  return [];
}