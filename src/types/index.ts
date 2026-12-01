export type MediaSourceId = 'youtube' | 'direct' | 'tiktok' | 'facebook' | 'instagram';

export type Mp3Quality = 128 | 160 | 192 | 256 | 320;

export type JobStatus = 'pending' | 'downloading' | 'converting' | 'completed' | 'failed';

export interface MediaMetadata {
  id: string;
  source: MediaSourceId;
  sourceUrl: string;
  title: string;
  author: string;
  thumbnail: string | null;
  duration: number;
  resolvedMediaUrl: string | null;
}

export interface ConversionJob {
  id: string;
  sourceUrl: string;
  source: MediaSourceId;
  title: string;
  quality: Mp3Quality;
  status: JobStatus;
  progress: number;
  outputPath: string | null;
  outputSize: number | null;
  error: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface DownloadHistoryItem {
  id: string;
  sourceUrl: string;
  source: MediaSourceId;
  title: string;
  author: string;
  quality: Mp3Quality;
  filePath: string;
  fileSize: number;
  duration: number;
  createdAt: number;
}

export interface MediaSource {
  readonly id: MediaSourceId;
  canHandle(url: string): boolean;
  extractId(url: string): string | null;
  analyze(url: string): Promise<MediaMetadata>;
  resolveMediaUrl(metadata: MediaMetadata): Promise<string>;
}

export interface ConversionOptions {
  quality: Mp3Quality;
  onProgress?: (percent: number) => void;
}

export interface FFmpegService {
  convert(inputUri: string, outputUri: string, quality: Mp3Quality, onProgress?: (p: number) => void): Promise<void>;
  isAvailable(): Promise<boolean>;
}
