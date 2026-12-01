// Web history adapter.
//
// expo-sqlite requires COOP/COEP headers + OPFS on web, which the Expo dev
// server does not provide. On the web we persist history in localStorage so the
// app works without special headers. Metro resolves this file instead of
// ./history.ts for the web platform via the .web.ts extension.

import { DownloadHistoryItem, Mp3Quality, MediaSourceId } from '../../types';

const STORAGE_KEY = 'mp3_converter_history';

function readAll(): DownloadHistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DownloadHistoryItem[]) : [];
  } catch {
    return [];
  }
}

function writeAll(items: DownloadHistoryItem[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export async function initHistory(): Promise<void> {
  if (localStorage.getItem(STORAGE_KEY) == null) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
  }
}

export async function addHistory(
  item: Omit<DownloadHistoryItem, 'id'> & { id?: string },
): Promise<string> {
  const id =
    item.id || (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}`);
  const record: DownloadHistoryItem = {
    id,
    sourceUrl: item.sourceUrl,
    source: item.source as MediaSourceId,
    title: item.title,
    author: item.author,
    quality: item.quality as Mp3Quality,
    filePath: item.filePath,
    fileSize: item.fileSize,
    duration: item.duration,
    createdAt: item.createdAt || Date.now(),
  };
  const items = readAll();
  items.unshift(record);
  writeAll(items);
  return id;
}

export async function getHistory(): Promise<DownloadHistoryItem[]> {
  return readAll().sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteHistory(id: string): Promise<void> {
  writeAll(readAll().filter((i) => i.id !== id));
}

export async function clearHistory(): Promise<void> {
  writeAll([]);
}

export async function historyCount(): Promise<number> {
  return readAll().length;
}