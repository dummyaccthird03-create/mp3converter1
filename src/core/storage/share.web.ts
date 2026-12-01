// Web share adapter: expo-sharing is a no-op on web, so we trigger a browser
// download of the converted MP3 from IndexedDB instead. Metro resolves this
// file instead of ./share.ts for the web platform via the .web.ts extension.

import { readFileBase64 } from './download';

function base64ToBytes(input: string): Uint8Array {
  const binary = atob(input);
  const len = binary.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export async function shareOutput(filePath: string, title?: string): Promise<void> {
  try {
    const b64 = await readFileBase64(filePath);
    const bytes = base64ToBytes(b64);
    const blob = new Blob([bytes as unknown as BlobPart], { type: 'audio/mpeg' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safe = (title || 'output').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '');
    a.href = url;
    a.download = `${safe || 'output'}.mp3`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch {
    // ignore
  }
}