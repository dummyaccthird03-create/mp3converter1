import { MediaSource, MediaSourceId, MediaMetadata } from '../../types';
import { BACKEND_URL } from '../config';

export class MediaSourceError extends Error {
  constructor(public source: MediaSourceId, message: string) {
    super(message);
    this.name = 'MediaSourceError';
  }
}

export class UnsupportedSourceError extends MediaSourceError {
  constructor(source: MediaSourceId, url: string) {
    super(source, `Source "${source}" does not support this URL: ${url}`);
    this.name = 'UnsupportedSourceError';
  }
}

export class ResolutionError extends MediaSourceError {
  constructor(source: MediaSourceId, message: string) {
    super(source, message);
    this.name = 'ResolutionError';
  }
}

const YOUTUBE_PATTERNS = [
  /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
];

export function extractYouTubeId(url: string): string | null {
  for (const pattern of YOUTUBE_PATTERNS) {
    const match = pattern.exec(url);
    if (match) return match[1];
  }
  return null;
}

export function isYouTubeUrl(url: string): boolean {
  return extractYouTubeId(url) !== null;
}

export function isDirectMediaUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export class YouTubeSource implements MediaSource {
  readonly id: MediaSourceId = 'youtube';

  canHandle(url: string): boolean {
    return isYouTubeUrl(url);
  }

  extractId(url: string): string | null {
    return extractYouTubeId(url);
  }

  private oembedUrl(videoId: string): string {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    return `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
  }

  async analyze(url: string): Promise<MediaMetadata> {
    const videoId = this.extractId(url);
    if (!videoId) throw new UnsupportedSourceError(this.id, url);

    let title = 'YouTube Video';
    let author = 'YouTube';
    let thumbnail: string | null = null;
    let duration = 0;

    try {
      const oembedRes = await fetch(this.oembedUrl(videoId), {
        headers: { Accept: 'application/json' },
      });
      if (oembedRes.ok) {
        const data = (await oembedRes.json()) as Record<string, unknown>;
        if (typeof data.title === 'string') title = data.title;
        if (typeof data.author_name === 'string') author = data.author_name;
        if (typeof data.thumbnail_url === 'string') thumbnail = data.thumbnail_url;
      }
    } catch {
      // oEmbed is best-effort; fall back to defaults.
    }

    // Best-effort duration from the watch page (server-rendered ytInitialPlayerResponse).
    try {
      const pageRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`);
      if (pageRes.ok) {
        const html = await pageRes.text();
        const durationMatch = html.match(/"lengthSeconds"\s*:\s*"?(\d+)"?/);
        if (durationMatch) duration = parseInt(durationMatch[1], 10);
      }
    } catch {
      // duration remains 0 (unknown)
    }

    return {
      id: videoId,
      source: this.id,
      sourceUrl: url,
      title,
      author,
      thumbnail,
      duration,
      resolvedMediaUrl: null,
    };
  }

  async resolveMediaUrl(metadata: MediaMetadata): Promise<string> {
    const endpoint = `${BACKEND_URL}/resolve?url=${encodeURIComponent(metadata.sourceUrl)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 150000);
    let res: Response;
    try {
      res = await fetch(endpoint, { signal: controller.signal });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new ResolutionError(
        this.id,
        `Cannot reach the resolver backend at ${BACKEND_URL}: ${reason}`,
      );
    } finally {
      clearTimeout(timeout);
    }
    if (!res.ok) {
      let message = `Resolver backend returned ${res.status}`;
      try {
        const data = (await res.json()) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        // keep status message
      }
      throw new ResolutionError(this.id, message);
    }
    const data = (await res.json()) as { url?: string };
    if (!data.url) {
      throw new ResolutionError(this.id, 'Resolver backend returned no media URL.');
    }
    return `${BACKEND_URL}/stream?u=${encodeURIComponent(data.url)}`;
  }
}

export class DirectSource implements MediaSource {
  readonly id: MediaSourceId = 'direct';

  canHandle(url: string): boolean {
    return isDirectMediaUrl(url);
  }

  extractId(url: string): string | null {
    try {
      const u = new URL(url);
      const segments = u.pathname.split('/').filter(Boolean);
      return segments.length ? segments[segments.length - 1] : null;
    } catch {
      return null;
    }
  }

  async analyze(url: string): Promise<MediaMetadata> {
    let title = 'Media File';
    let author = 'Direct URL';
    let thumbnail: string | null = null;
    let duration = 0;

    try {
      const res = await fetch(url, { method: 'HEAD' });
      const ct = res.headers.get('content-type') || '';
      if (ct.startsWith('audio/') || ct.startsWith('video/')) {
        title = new URL(url).pathname.split('/').pop() || 'Media File';
      }
    } catch {
      // best-effort
    }

    return {
      id: this.extractId(url) || url,
      source: this.id,
      sourceUrl: url,
      title,
      author,
      thumbnail,
      duration,
      resolvedMediaUrl: url,
    };
  }

  async resolveMediaUrl(metadata: MediaMetadata): Promise<string> {
    return metadata.sourceUrl;
  }
}

const SOURCES: MediaSource[] = [new YouTubeSource(), new DirectSource()];

export function getSourceForUrl(url: string): MediaSource | null {
  return SOURCES.find((s) => s.canHandle(url)) || null;
}

export function getSourceById(id: MediaSourceId): MediaSource | null {
  return SOURCES.find((s) => s.id === id) || null;
}

export function getAllSources(): MediaSource[] {
  return SOURCES;
}
