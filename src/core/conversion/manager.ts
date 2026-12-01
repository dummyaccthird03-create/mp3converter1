import {
  downloadFile,
  getDownloadsDir,
  getOutputDir,
  fileSize,
  deleteFile,
} from '../storage/download';
import {
  addHistory,
} from '../storage/history';
import {
  ConversionJob,
  ConversionOptions,
  DownloadHistoryItem,
  Mp3Quality,
  MediaMetadata,
  MediaSourceId,
} from '../../types';
import { getSourceForUrl } from '../sources';
import { WasmFFmpegService } from './ffmpeg';

type Listener = (job: ConversionJob) => void;

export class ConversionManager {
  private ffmpeg = new WasmFFmpegService();
  private jobs = new Map<string, ConversionJob>();
  private listeners = new Set<Listener>();
  private active = new Map<string, AbortController>();

  getJobs(): ConversionJob[] {
    return Array.from(this.jobs.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  getJob(id: string): ConversionJob | undefined {
    return this.jobs.get(id);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(job: ConversionJob): void {
    this.jobs.set(job.id, job);
    for (const listener of this.listeners) listener(job);
  }

  private newJob(
    sourceUrl: string,
    source: MediaSourceId,
    title: string,
    quality: Mp3Quality,
  ): ConversionJob {
    const now = Date.now();
    const job: ConversionJob = {
      id: `job-${now}`,
      sourceUrl,
      source,
      title,
      quality,
      status: 'pending',
      progress: 0,
      outputPath: null,
      outputSize: null,
      error: null,
      createdAt: now,
      updatedAt: now,
    };
    this.emit(job);
    return job;
  }

  private set(jobId: string, patch: Partial<ConversionJob>): void {
    const job = this.jobs.get(jobId);
    if (!job) return;
    const next: ConversionJob = { ...job, ...patch, updatedAt: Date.now() };
    this.emit(next);
  }

  async analyze(url: string): Promise<MediaMetadata> {
    const source = getSourceForUrl(url);
    if (!source) {
      throw new Error(`No source supports this URL: ${url}`);
    }
    return source.analyze(url);
  }

  async convert(url: string, options: ConversionOptions): Promise<ConversionJob> {
    const source = getSourceForUrl(url);
    if (!source) {
      throw new Error(`No source supports this URL: ${url}`);
    }

    const metadata = await source.analyze(url);
    const job = this.newJob(url, metadata.source, metadata.title, options.quality);
    const controller = new AbortController();
    this.active.set(job.id, controller);

    let outputUri = '';
    try {
      const mediaUrl = await source.resolveMediaUrl(metadata);
      this.set(job.id, { status: 'downloading', progress: 10 });

      const downloadsDir = await getDownloadsDir();
      const inputUri = downloadsDir + `${job.id}-input`;

      await downloadFile(mediaUrl, `${job.id}-input`, (p) => {
        this.set(job.id, {
          status: 'downloading',
          progress: 10 + Math.round((p.percent / 100) * 35),
        });
      });

      if (controller.signal.aborted) {
        this.set(job.id, { status: 'failed', error: 'Cancelled', progress: 0 });
        return this.jobs.get(job.id)!;
      }

      this.set(job.id, { status: 'converting', progress: 45 });

      const outputDir = await getOutputDir();
      outputUri = outputDir + `${job.id}.mp3`;

      await this.ffmpeg.convert(inputUri, outputUri, options.quality, (p) => {
        this.set(job.id, {
          status: 'converting',
          progress: 45 + Math.round((p / 100) * 50),
        });
      });

      const size = await fileSize(outputUri);

      const historyItem: Omit<DownloadHistoryItem, 'id'> & { id?: string } = {
        sourceUrl: url,
        source: metadata.source,
        title: metadata.title,
        author: metadata.author,
        quality: options.quality,
        filePath: outputUri,
        fileSize: size,
        duration: metadata.duration,
        createdAt: job.createdAt,
      };
      await addHistory(historyItem);

      this.set(job.id, {
        status: 'completed',
        progress: 100,
        outputPath: outputUri,
        outputSize: size,
      });
      return this.jobs.get(job.id)!;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.set(job.id, { status: 'failed', error: message, progress: 0 });
      return this.jobs.get(job.id)!;
    } finally {
      this.active.delete(job.id);
    }
  }

  cancel(jobId: string): void {
    const controller = this.active.get(jobId);
    if (controller) controller.abort();
  }

  async deleteJob(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (job?.outputPath) {
      try {
        await deleteFile(job.outputPath);
      } catch {
        // ignore
      }
    }
    this.jobs.delete(jobId);
  }
}

export const conversionManager = new ConversionManager();
