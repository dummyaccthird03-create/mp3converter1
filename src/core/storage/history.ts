import { openDatabaseSync } from 'expo-sqlite';
import { DownloadHistoryItem, Mp3Quality, MediaSourceId } from '../../types';

const DB_NAME = 'mp3_converter.db';

let db: any = null;

function getDb(): any {
  if (!db) {
    db = openDatabaseSync(DB_NAME);
  }
  return db;
}

export async function initHistory(): Promise<void> {
  const database = getDb();
  await database.execAsync(
    `CREATE TABLE IF NOT EXISTS history (
      id TEXT PRIMARY KEY,
      source_url TEXT NOT NULL,
      source TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      quality TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      duration INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );`,
  );
}

type HistoryRow = {
  id: string;
  source_url: string;
  source: string;
  title: string;
  author: string;
  quality: string;
  file_path: string;
  file_size: number;
  duration: number;
  created_at: number;
};

function mapRow(row: HistoryRow): DownloadHistoryItem {
  return {
    id: row.id,
    sourceUrl: row.source_url,
    source: row.source as unknown as MediaSourceId,
    title: row.title,
    author: row.author,
    quality: row.quality as unknown as Mp3Quality,
    filePath: row.file_path,
    fileSize: row.file_size,
    duration: row.duration,
    createdAt: row.created_at,
  };
}

export async function addHistory(item: Omit<DownloadHistoryItem, 'id'> & { id?: string }): Promise<string> {
  const database = getDb();
  const id =
    item.id || (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}`);
  const now = item.createdAt || Date.now();

  await database.runAsync(
    `INSERT INTO history (id, source_url, source, title, author, quality, file_path, file_size, duration, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      item.sourceUrl,
      item.source,
      item.title,
      item.author,
      item.quality,
      item.filePath,
      item.fileSize,
      item.duration,
      now,
    ],
  );

  return id;
}

export async function getHistory(): Promise<DownloadHistoryItem[]> {
  const database = getDb();
  const rows = (await database.getAllAsync(
    `SELECT * FROM history ORDER BY created_at DESC;`,
  )) as HistoryRow[];
  return rows.map(mapRow);
}

export async function deleteHistory(id: string): Promise<void> {
  const database = getDb();
  await database.runAsync(`DELETE FROM history WHERE id = ?;`, [id]);
}

export async function clearHistory(): Promise<void> {
  const database = getDb();
  await database.runAsync(`DELETE FROM history;`);
}

export async function historyCount(): Promise<number> {
  const database = getDb();
  const row = (await database.getFirstAsync(
    `SELECT COUNT(*) AS c FROM history;`,
  )) as { c: number } | null;
  return row?.c ?? 0;
}
