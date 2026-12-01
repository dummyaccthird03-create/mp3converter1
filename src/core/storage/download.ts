import {
  createDownloadResumable,
  documentDirectory,
  getInfoAsync,
  makeDirectoryAsync,
  deleteAsync,
  readDirectoryAsync,
  EncodingType,
  readAsStringAsync,
  writeAsStringAsync,
  DownloadProgressData,
} from 'expo-file-system/legacy';

const APP_DIR = (documentDirectory ?? '') + 'MP3Converter/';
const DOWNLOADS_DIR = APP_DIR + 'downloads/';
const OUTPUT_DIR = APP_DIR + 'output/';

async function ensureDirectory(dir: string): Promise<void> {
  const info = await getInfoAsync(dir);
  if (!info.exists) {
    await makeDirectoryAsync(dir, { intermediates: true });
  }
}

export async function getAppDir(): Promise<string> {
  await ensureDirectory(APP_DIR);
  return APP_DIR;
}

export async function getDownloadsDir(): Promise<string> {
  await ensureDirectory(DOWNLOADS_DIR);
  return DOWNLOADS_DIR;
}

export async function getOutputDir(): Promise<string> {
  await ensureDirectory(OUTPUT_DIR);
  return OUTPUT_DIR;
}

export interface DownloadProgress {
  totalBytesWritten: number;
  totalBytesExpected: number;
  percent: number;
}

export async function downloadFile(
  uri: string,
  fileName: string,
  onProgress?: (p: DownloadProgress) => void,
): Promise<string> {
  await ensureDirectory(DOWNLOADS_DIR);
  const dest = DOWNLOADS_DIR + fileName;
  const resumable = createDownloadResumable(
    uri,
    dest,
    {},
    (data: DownloadProgressData) => {
      if (!onProgress) return;
      const expected = data.totalBytesExpectedToWrite > 0 ? data.totalBytesExpectedToWrite : 0;
      const percent = expected > 0 ? Math.round((data.totalBytesWritten / expected) * 100) : 0;
      onProgress({
        totalBytesWritten: data.totalBytesWritten,
        totalBytesExpected: expected,
        percent,
      });
    },
  );
  const result = await resumable.downloadAsync();
  if (!result) throw new Error('Download returned no result');
  return result.uri;
}

export async function fileSize(uri: string): Promise<number> {
  const info = await getInfoAsync(uri);
  if (info.exists) {
    return info.size ?? 0;
  }
  return 0;
}

export async function deleteFile(uri: string): Promise<void> {
  const info = await getInfoAsync(uri);
  if (info.exists) {
    await deleteAsync(uri, { idempotent: true });
  }
}

export async function readFileBase64(uri: string): Promise<string> {
  return readAsStringAsync(uri, { encoding: EncodingType.Base64 });
}

export async function writeFileBase64(uri: string, contents: string): Promise<void> {
  await writeAsStringAsync(uri, contents, { encoding: EncodingType.Base64 });
}

export async function listDirectory(dir: string): Promise<string[]> {
  const info = await getInfoAsync(dir);
  if (!info.exists) return [];
  return readDirectoryAsync(dir);
}
