'use strict';
// Captures the container's virtual screen and sound with ffmpeg and serves them:
//   GET /            a page that plays the guide
//   GET /guide.m3u8  HLS, for browsers and players
//   GET /guide.ts    MPEG-TS over HTTP, for VLC, IPTV apps and tuners (less delay than HLS)
//   GET /health      200 while the picture is flowing
// STREAM_URL also sends the MPEG-TS to a udp:// or rtp:// address.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PORT = 8090;
const RETRY_MS = 1000;
const STALL_MS = 15000;
const MAX_LAG = 8 * 1024 * 1024; // a player this far behind is dropped
// always the same folder: a restarted container keeps its /tmp, and a new one each time would pile up
const HLS = path.join(os.tmpdir(), 'guide-hls');

/** One encode, sent to HLS files, to stdout (for /guide.ts) and to STREAM_URL if set. */
function ffmpegArgs({ fps, bitrate, url, width, display }) {
  if (!Number.isInteger(fps) || fps < 10 || fps > 60) throw new Error('STREAM_FPS must be a whole number from 10 to 60');
  if (!/^\d+(\.\d+)?[kM]$/.test(bitrate)) throw new Error('STREAM_BITRATE must look like 3M or 2500k');
  if (url && !/^(udp|rtp):\/\/[^\s|[\]\\']+$/i.test(url)) throw new Error('STREAM_URL must start with udp:// or rtp://');
  const outputs = [
    `[f=hls:hls_time=2:hls_list_size=6:hls_flags=delete_segments+omit_endlist+temp_file:hls_start_number_source=epoch]${HLS}/guide.m3u8`,
    '[f=mpegts]pipe:1',
  ];
  if (url) outputs.push(`[f=${/^rtp:/i.test(url) ? 'rtp_mpegts' : 'mpegts'}:onfail=ignore]${url}`);
  return [
    '-hide_banner', '-loglevel', 'error', '-nostdin',
    '-thread_queue_size', '512', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(fps), '-video_size', `${width}x480`, '-i', display,
    '-thread_queue_size', '512', '-f', 'pulse', '-i', 'guide.monitor',
    '-map', '0:v', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-pix_fmt', 'yuv420p',
    '-b:v', bitrate, '-maxrate', bitrate, '-bufsize', bitrate, '-g', String(fps * 2), '-sc_threshold', '0',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-ar', '48000', '-af', 'aresample=async=1',
    '-f', 'tee', outputs.join('|'),
  ];
}

const clients = new Set();
let lastData = 0;

function capture(args) {
  // ffmpeg only deletes the segments it wrote itself
  fs.rmSync(HLS, { recursive: true, force: true });
  fs.mkdirSync(HLS);
  const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'inherit'] });
  const begun = Date.now();
  child.stdout.on('data', (chunk) => {
    lastData = Date.now();
    for (const res of clients) {
      if (res.writableLength > MAX_LAG) res.destroy();
      else res.write(chunk);
    }
  });
  const watchdog = setInterval(() => {
    if (Date.now() - Math.max(begun, lastData) > STALL_MS) child.kill('SIGKILL');
  }, 5000);
  child.on('error', (err) => { console.error('stream:', err.message); process.exit(1); });
  child.on('close', (code) => {
    clearInterval(watchdog);
    console.warn(`stream: ffmpeg stopped (${code}), starting it again`);
    setTimeout(capture, RETRY_MS, args);
  });
}

const FILES = {
  '/': [path.join(__dirname, 'player.html'), 'text/html; charset=utf-8'],
  '/player.js': [path.join(__dirname, 'player.js'), 'text/javascript; charset=utf-8'],
  '/hls.js': [path.join(__dirname, 'node_modules', 'hls.js', 'dist', 'hls.min.js'), 'text/javascript; charset=utf-8'],
};

function serve(req, res) {
  let pathname;
  try { ({ pathname } = new URL(req.url, 'http://guide')); } catch { return res.writeHead(400).end(); }
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  if (pathname === '/health') {
    const ok = Date.now() - lastData < 10000;
    return res.writeHead(ok ? 200 : 503, { 'Content-Type': 'text/plain' }).end(ok ? 'ok\n' : 'no picture\n');
  }
  if (pathname === '/guide.ts') {
    res.writeHead(200, { 'Content-Type': 'video/mp2t', 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') return res.end();
    clients.add(res);
    return res.on('close', () => clients.delete(res));
  }
  let [file, type] = FILES[pathname] || [];
  if (/^\/guide\d*\.(m3u8|ts)$/.test(pathname)) {
    file = path.join(HLS, pathname);
    type = pathname.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t';
  }
  if (!file) return res.writeHead(404).end();
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end();
    // any page or player may read the stream, like any other IPTV source
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

try {
  capture(ffmpegArgs({
    fps: Number(process.env.STREAM_FPS || 30),
    bitrate: process.env.STREAM_BITRATE || '3M',
    url: process.env.STREAM_URL || '',
    width: Number(process.env.SCREEN_WIDTH || 720),
    display: process.env.DISPLAY,
  }));
} catch (err) {
  console.error('stream:', err.message);
  process.exit(1);
}
http.createServer(serve).listen(PORT, () => console.log(`stream: watch the guide on port ${PORT}`));
