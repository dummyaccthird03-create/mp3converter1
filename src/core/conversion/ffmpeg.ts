import {
  readFileBase64,
  writeFileBase64,
} from '../storage/download';
import { FFmpegService, Mp3Quality } from '../../types';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { BACKEND_URL } from '../config';

const CORE_URL = `${BACKEND_URL}/ffmpeg/ffmpeg-core.js`;

function b64chars(): string {
  return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
}

function b64ToBytes(input: string): Uint8Array {
  const chars = b64chars();
  const clean = input.replace(/[^A-Za-z0-9+\/=]/g, '');
  const len = clean.length;
  const out = new Uint8Array(Math.floor((len * 3) / 4));
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const n =
      (chars.indexOf(clean[i]) << 18) |
      (chars.indexOf(clean[i + 1]) << 12) |
      (chars.indexOf(clean[i + 2]) << 6) |
      chars.indexOf(clean[i + 3]);
    out[p++] = (n >> 16) & 0xff;
    out[p++] = (n >> 8) & 0xff;
    out[p++] = n & 0xff;
  }
  return out.slice(0, p);
}

function bytesToB64(bytes: Uint8Array): string {
  const chars = b64chars();
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += chars[(triplet >> 18) & 0x3f];
    out += chars[(triplet >> 12) & 0x3f];
    out += chars[i + 1 < bytes.length ? (triplet >> 6) & 0x3f : 64];
    out += chars[i + 2 < bytes.length ? triplet & 0x3f : 64];
  }
  return out;
}

export class WasmFFmpegService implements FFmpegService {
  private ffmpeg: FFmpeg | null = null;
  private loading: Promise<void> | null = null;

  async isAvailable(): Promise<boolean> {
    try {
      const ff = new FFmpeg();
      await ff.load({ coreURL: CORE_URL });
      this.ffmpeg = ff;
      return true;
    } catch {
      return false;
    }
  }

  private async ensureLoaded(): Promise<FFmpeg> {
    if (this.ffmpeg) return this.ffmpeg;
    if (this.loading) {
      await this.loading;
      if (this.ffmpeg) return this.ffmpeg;
      throw new Error('FFmpeg failed to load');
    }
    this.loading = (async () => {
      const ff = new FFmpeg();
      await ff.load({ coreURL: CORE_URL });
      this.ffmpeg = ff;
    })();
    await this.loading;
    return this.ffmpeg!;
  }

  async convert(
    inputUri: string,
    outputUri: string,
    quality: Mp3Quality,
    onProgress?: (percent: number) => void,
  ): Promise<void> {
    const ff = await this.ensureLoaded();

    const base64 = await readFileBase64(inputUri);
    const inputBytes = b64ToBytes(base64);

    await ff.writeFile('input.media', inputBytes);

    const progressHandler = ({ progress }: { progress: number }) => {
      const p = Math.round(10 + progress * 85);
      onProgress?.(Math.min(95, Math.max(10, p)));
    };
    ff.on('progress', progressHandler);

    try {
      const code = await ff.exec([
        '-i',
        'input.media',
        '-vn',
        '-ar',
        '44100',
        '-ab',
        `${quality}k`,
        '-ac',
        '2',
        '-y',
        'output.mp3',
      ]);
      if (code !== 0) {
        throw new Error(`FFmpeg exited with code ${code}`);
      }
    } finally {
      ff.off('progress', progressHandler);
    }

    const outputData = await ff.readFile('output.mp3');
    const outputBytes =
      outputData instanceof Uint8Array
        ? outputData
        : b64ToBytes(String(outputData));
    await writeFileBase64(outputUri, bytesToB64(outputBytes));

    onProgress?.(100);
  }
}
