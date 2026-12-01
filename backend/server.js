const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const net = require('net');
const dns = require('dns').promises;
const { spawn } = require('child_process');

const IS_WIN = process.platform === 'win32';
const PORT = Number(process.env.PORT) || 8787;
const BIN_DIR = path.join(__dirname, 'bin');
const FFMPEG_DIR = path.join(__dirname, 'ffmpeg');

const YTDLP_BIN = IS_WIN ? 'yt-dlp.exe' : 'yt-dlp';
const YTDLP_ASSET = IS_WIN ? 'yt-dlp.exe' : 'yt-dlp_linux';
const YTDLP_PATH = path.join(BIN_DIR, YTDLP_BIN);
const YTDLP_URL =
  process.env.YTDLP_URL ||
  `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${YTDLP_ASSET}`;

const FFMPEG_CORE_BASE =
  process.env.FFMPEG_CORE_BASE ||
  'https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm';

const ALLOW_ORIGINS = (process.env.ALLOW_ORIGIN || '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const RESOLVE_TIMEOUT_MS = Number(process.env.RESOLVE_TIMEOUT_MS) || 120000;
const DOWNLOAD_TIMEOUT_MS = Number(process.env.DOWNLOAD_TIMEOUT_MS) || 120000;
const STREAM_TIMEOUT_MS = Number(process.env.STREAM_TIMEOUT_MS) || 60000;
const MAX_STREAM_BYTES = Number(process.env.MAX_STREAM_BYTES) || 500 * 1024 * 1024;

const BLOCK_LIST = new net.BlockList();
[
  ['0.0.0.0', 8, 'ipv4'],
  ['10.0.0.0', 8, 'ipv4'],
  ['100.64.0.0', 10, 'ipv4'],
  ['127.0.0.0', 8, 'ipv4'],
  ['169.254.0.0', 16, 'ipv4'],
  ['172.16.0.0', 12, 'ipv4'],
  ['192.0.0.0', 24, 'ipv4'],
  ['192.168.0.0', 16, 'ipv4'],
  ['224.0.0.0', 4, 'ipv4'],
  ['240.0.0.0', 4, 'ipv4'],
  ['::1', 128, 'ipv6'],
  ['::', 128, 'ipv6'],
  ['fc00::', 7, 'ipv6'],
  ['fe80::', 10, 'ipv6'],
  ['ff00::', 8, 'ipv6'],
].forEach(([address, prefix, type]) => BLOCK_LIST.addSubnet(address, prefix, type));

function setCors(req, res) {
  const origin = req.headers.origin;
  const isWildcard = ALLOW_ORIGINS[0] === '*';
  const isAllowed = origin && ALLOW_ORIGINS.includes(origin);

  if (isWildcard) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (isAllowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else {
    return false;
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type, Accept, Authorization');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
  return true;
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(payload);
}

function fail(res, status, message) {
  return sendJson(res, status, { error: message });
}

function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isYouTubeUrl(value) {
  try {
    const u = new URL(value);
    const h = u.hostname.toLowerCase();
    return (
      h === 'youtu.be' ||
      h === 'youtube.com' ||
      h.endsWith('.youtube.com') ||
      h.endsWith('.youtube-nocookie.com')
    );
  } catch {
    return false;
  }
}

function isAllowedMediaHost(hostname) {
  const h = hostname.toLowerCase();
  return h === 'googlevideo.com' || h.endsWith('.googlevideo.com');
}

async function isPublicUrl(value) {
  if (!isHttpUrl(value)) return false;
  let host;
  try {
    host = new URL(value).hostname;
  } catch {
    return false;
  }
  let records;
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    return false;
  }
  if (!records.length) return false;
  for (const r of records) {
    const type = r.family === 6 ? 'ipv6' : 'ipv4';
    if (BLOCK_LIST.check(r.address, type)) return false;
  }
  return true;
}

function downloadFile(url, dest, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('Too many redirects'));
    let lib = https;
    try {
      lib = new URL(url).protocol === 'http:' ? http : https;
    } catch {
      return reject(new Error('Invalid URL'));
    }
    const req = lib.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const next = new URL(res.headers.location, url).toString();
        return resolve(downloadFile(next, dest, redirects + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`Download failed with status ${res.statusCode}`));
      }
      const out = fs.createWriteStream(dest);
      res.pipe(out);
      out.on('finish', () => out.close(() => resolve()));
      out.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(DOWNLOAD_TIMEOUT_MS, () => req.destroy(new Error('Download timed out')));
  });
}

function which(cmd) {
  return new Promise((resolve) => {
    const finder = IS_WIN ? 'where.exe' : 'which';
    const proc = spawn(finder, [cmd]);
    let out = '';
    proc.stdout.on('data', (d) => (out += d.toString()));
    proc.on('close', (code) => {
      if (code === 0 && out.trim()) resolve(out.trim().split(/\r?\n/)[0]);
      else resolve(null);
    });
    proc.on('error', () => resolve(null));
  });
}

async function ensureYtDlp() {
  if (fs.existsSync(YTDLP_PATH)) return YTDLP_PATH;
  const onPath = await which(YTDLP_BIN);
  if (onPath) return onPath;
  fs.mkdirSync(BIN_DIR, { recursive: true });
  await downloadFile(YTDLP_URL, YTDLP_PATH);
  if (!IS_WIN) fs.chmodSync(YTDLP_PATH, 0o755);
  return YTDLP_PATH;
}

async function ensureCore() {
  fs.mkdirSync(FFMPEG_DIR, { recursive: true });
  const files = ['ffmpeg-core.js', 'ffmpeg-core.wasm'];
  for (const name of files) {
    const dest = path.join(FFMPEG_DIR, name);
    if (!fs.existsSync(dest) || fs.statSync(dest).size === 0) {
      await downloadFile(`${FFMPEG_CORE_BASE}/${name}`, dest);
    }
  }
}

function resolveUrl(ytDlpPath, targetUrl) {
  return new Promise((resolve, reject) => {
    const args = ['--js-runtimes', 'node', '-f', 'bestaudio', '--no-playlist', '-g', targetUrl];
    const proc = spawn(ytDlpPath, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error('Resolution timed out'));
    }, RESOLVE_TIMEOUT_MS);
    proc.stdout.on('data', (d) => (stdout += d.toString()));
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('error', (err) => {
      clearTimeout(timer);
      console.error('yt-dlp spawn error:', err && err.message);
      reject(new Error('Failed to run resolver'));
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        if (stderr.trim()) console.error('yt-dlp stderr:', stderr.trim());
        if (stdout.trim()) console.error('yt-dlp stdout:', stdout.trim());
        console.error('yt-dlp exit code:', code);
        let message = 'Resolver returned no media';
        const e = stderr.toLowerCase();
        if (e.includes('429') || e.includes('too many requests')) message = 'YouTube rate limit (HTTP 429); retry later';
        else if (e.includes('sign in to confirm you') || e.includes('not a bot')) message = 'YouTube requires bot verification; cannot be bypassed';
        else if (e.includes('no supported javascript runtime') || e.includes('javascript runtime')) message = 'Missing JavaScript runtime for yt-dlp';
        else if (e.includes('video unavailable') || e.includes('private video')) message = 'Video unavailable';
        return reject(new Error(message));
      }
      const url = stdout
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)[0];
      if (!url || !isHttpUrl(url)) return reject(new Error('Resolver returned no media'));
      resolve(url);
    });
  });
}

async function proxyStream(req, res, targetUrl, redirects = 0, attempt = 0) {
  if (redirects > 6) {
    if (!res.headersSent) res.statusCode = 502;
    return res.end('Too many redirects');
  }
  if (!(await isPublicUrl(targetUrl)) || !isAllowedMediaHost(new URL(targetUrl).hostname)) {
    if (!res.headersSent) res.statusCode = 400;
    return res.end('Blocked target');
  }

  const lib = targetUrl.startsWith('http:') ? http : https;
  const options = {};
  if (req.headers.range) options.headers = { range: req.headers.range };

  const retry = (reason) => {
    if (!res.headersSent && attempt < 4) {
      setTimeout(
        () => proxyStream(req, res, targetUrl, redirects, attempt + 1),
        500 * (attempt + 1),
      );
      return;
    }
    if (reason) console.error('proxy error:', reason);
    if (!res.headersSent) res.statusCode = 502;
    res.end('Proxy error');
  };

  const proxyReq = lib.get(targetUrl, options, (upstream) => {
    if (
      upstream.statusCode >= 300 &&
      upstream.statusCode < 400 &&
      upstream.headers.location
    ) {
      upstream.resume();
      const next = new URL(upstream.headers.location, targetUrl).toString();
      return proxyStream(req, res, next, redirects + 1, 0);
    }
    if (
      !res.headersSent &&
      attempt < 4 &&
      (upstream.statusCode === 403 || (upstream.statusCode && upstream.statusCode >= 500))
    ) {
      upstream.resume();
      return setTimeout(
        () => proxyStream(req, res, targetUrl, redirects, attempt + 1),
        500 * (attempt + 1),
      );
    }

    res.statusCode = upstream.statusCode || 200;
    const headers = [
      'content-type',
      'content-length',
      'content-range',
      'accept-ranges',
      'cache-control',
    ];
    for (const h of headers) {
      if (upstream.headers[h]) res.setHeader(h, upstream.headers[h]);
    }
    if (!res.getHeader('content-type')) res.setHeader('content-type', 'audio/mpeg');

    let sent = 0;
    upstream.on('data', (chunk) => {
      sent += chunk.length;
      if (sent > MAX_STREAM_BYTES) {
        upstream.destroy();
        res.destroy();
      }
    });
    upstream.pipe(res);
  });

  proxyReq.on('error', (err) => retry(err && err.message));
  proxyReq.setTimeout(STREAM_TIMEOUT_MS, () =>
    proxyReq.destroy(new Error('Upstream timed out')),
  );
}

const server = http.createServer(async (req, res) => {
  const corsOk = setCors(req, res);
  if (req.method === 'OPTIONS') {
    if (!corsOk) {
      res.statusCode = 403;
      return res.end('Forbidden');
    }
    res.statusCode = 204;
    return res.end();
  }
  if (!corsOk) {
    return fail(res, 403, 'Origin not allowed');
  }

  let url;
  try {
    url = new URL(req.url, `http://localhost:${PORT}`);
  } catch {
    return fail(res, 400, 'Bad request');
  }

  if (url.pathname === '/health') {
    try {
      await ensureYtDlp();
      return sendJson(res, 200, { ok: true });
    } catch {
      return sendJson(res, 500, { ok: false });
    }
  }

  if (url.pathname.startsWith('/ffmpeg/')) {
    const name = url.pathname.slice('/ffmpeg/'.length);
    if (name !== 'ffmpeg-core.js' && name !== 'ffmpeg-core.wasm') {
      return fail(res, 404, 'Not found');
    }
    try {
      await ensureCore();
      const filePath = path.join(FFMPEG_DIR, name);
      const type = name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript';
      res.statusCode = 200;
      res.setHeader('Content-Type', type);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      fs.createReadStream(filePath).pipe(res);
    } catch {
      return fail(res, 500, 'Asset unavailable');
    }
    return;
  }

  if (url.pathname === '/resolve') {
    const target = url.searchParams.get('url');
    if (!target || !isYouTubeUrl(target)) {
      return fail(res, 400, 'Unsupported source');
    }
    try {
      const ytDlpPath = await ensureYtDlp();
      const mediaUrl = await resolveUrl(ytDlpPath, target);
      return sendJson(res, 200, { url: mediaUrl });
     } catch (err) {
       const message = (err && err.message) || 'Resolution failed';
       let status = 502;
       if (/rate limit/i.test(message)) status = 429;
       else if (/bot verification/i.test(message)) status = 403;
       else if (/Missing JavaScript runtime/i.test(message)) status = 503;
       else if (/unavailable/i.test(message)) status = 404;
       else if (/Failed to run resolver/i.test(message)) status = 500;
       console.error('resolve error:', message);
       return fail(res, status, message);
     }
  }

  if (url.pathname === '/stream') {
    const target = url.searchParams.get('u');
    if (!target || !isHttpUrl(target)) {
      return fail(res, 400, 'Missing or invalid url');
    }
    if (!isAllowedMediaHost(new URL(target).hostname)) {
      return fail(res, 400, 'Blocked target');
    }
    return proxyStream(req, res, target);
  }

  return fail(res, 404, 'Not found');
});

server.listen(PORT, () => {
  console.log(`MP3 converter backend listening on port ${PORT}`);
});