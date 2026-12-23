'use strict';
// Sends the guide's picture and sound out: as HLS and MPEG-TS over HTTP, and as MPEG-TS over UDP or RTP.
//   GET /            a page that plays the guide
//   GET /guide.m3u8  HLS, for browsers and players
//   GET /guide.ts    MPEG-TS over HTTP, for VLC, IPTV apps and tuners (less delay than HLS)
//   GET /health      200 while the picture is flowing
// Where the picture comes from is up to the caller: lib/capture.js (the guide's window) or, in the
// Docker image, docker/stream.js (its virtual screen).
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const RETRY_MS = 1000;
const STALL_MS = 15000;
const MAX_LAG = 8 * 1024 * 1024; // a player this far behind is dropped
const DEFAULTS = { hls: false, port: 8090, host: '0.0.0.0', udp: '', fps: 30, bitrate: '3M' };

// The address goes into ffmpeg's "tee" list, where | [ ] \ and ' have a meaning.
const UDP = /^(udp|rtp):\/\/@?([^\s|[\]\\'@:/?]+):(\d{1,5})(?:[/?][^\s|[\]\\']*)?$/i;
const wholeNumber = (lo, hi) => (v) => (Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi && v !== '' && v !== null ? Number(v) : undefined);

/** What each setting may be: read(value) gives the clean value, or undefined for one that isn't allowed. */
const SETTINGS = {
  hls: { read: (v) => (typeof v === 'boolean' ? v : undefined), error: 'output.hls must be true or false' },
  port: { read: wholeNumber(1, 65535), error: 'the output port must be a whole number from 1 to 65535' },
  udp: {
    read: (v) => {
      const url = String(v ?? '').trim();
      if (!url) return '';
      const m = UDP.exec(url);
      return m && Number(m[3]) >= 1 && Number(m[3]) <= 65535 ? url : undefined;
    },
    error: 'the output address must look like udp://239.1.1.1:1234 or rtp://192.168.1.50:1234 (or blank for none)',
  },
  fps: { read: wholeNumber(10, 60), error: 'the frame rate must be a whole number from 10 to 60' },
  bitrate: { read: (v) => (/^(?!0+(\.0+)?[kM]$)\d{1,5}(\.\d+)?[kM]$/.test(v) ? v : undefined), error: 'the bitrate must look like 3M or 2500k' },
};

/** Checks a change to the `output` settings; returns { output } or { error }. */
function checkOutput(body) {
  const output = {};
  for (const [key, { read, error }] of Object.entries(SETTINGS)) {
    if ((body || {})[key] === undefined) continue;
    const value = read(body[key]);
    if (value === undefined) return { error };
    output[key] = value;
  }
  return { output };
}

/**
 * config.output with the gaps filled in. In the Docker image HLS is always on, and what
 * docker-compose.yml sets wins; `locked` names the settings that config.json can't change there.
 */
function outputOptions(config, env = process.env) {
  const given = { ...(config || {}) };
  const locked = [];
  if (env.GUIDE_OUTPUT === 'docker') {
    Object.assign(given, { hls: true, port: DEFAULTS.port, host: DEFAULTS.host });
    locked.push('hls', 'port');
    for (const [key, name] of [['udp', 'STREAM_URL'], ['fps', 'STREAM_FPS'], ['bitrate', 'STREAM_BITRATE']]) {
      if (env[name]) { given[key] = env[name]; locked.push(key); }
    }
  }
  const options = { ...DEFAULTS, host: String(given.host || DEFAULTS.host), locked, problems: [] };
  for (const [key, { read, error }] of Object.entries(SETTINGS)) {
    if (given[key] === undefined) continue;
    const value = read(given[key]);
    if (value === undefined) options.problems.push(error);
    else options[key] = value;
  }
  return options;
}

/** Would the guide receive its own output as its video input? */
function feedsBack(output, input, addresses = Object.values(os.networkInterfaces()).flat().map((a) => a.address)) {
  const parse = (url) => { const m = UDP.exec(String(url || '').trim().replace(/^(udp|rtp):\/\/@?:/i, '$1://0.0.0.0:')); return m && { host: m[2].toLowerCase(), port: Number(m[3]) }; };
  const [to, from] = [parse(output), parse(input)];
  if (!to || !from || to.port !== from.port) return false;
  const here = (host) => host === 'localhost' || host === '0.0.0.0' || /^127\./.test(host) || addresses.includes(host);
  return to.host === from.host || (here(to.host) && here(from.host));
}

/** One encode, sent to the HLS files, to stdout (for /guide.ts and the watchdog) and to the UDP address. */
function ffmpegArgs(input, { hls, udp, fps, bitrate, filter }) {
  const outputs = ['[f=mpegts]pipe:1'];
  // a relative name: ffmpeg runs in the HLS folder, whose own path may hold characters "tee" trips over
  if (hls) outputs.push('[f=hls:hls_time=2:hls_list_size=6:hls_flags=delete_segments+omit_endlist+temp_file:hls_start_number_source=epoch]guide.m3u8');
  if (udp) {
    const rtp = /^rtp:/i.test(udp);
    let url = udp.replace('://@', '://');
    if (!rtp && !/[?&]pkt_size=/.test(url)) url += `${url.includes('?') ? '&' : '?'}pkt_size=1316`;
    // the fifo keeps trying, so the output comes back after the network was away, and never holds up the others
    const fifo = ['attempt_recovery=1', 'recover_any_error=1', 'recovery_wait_time=2', 'drop_pkts_on_overflow=1', 'restart_with_keyframe=1'].join('\\\\:'); // taken apart twice, so escaped twice
    outputs.push(`[f=${rtp ? 'rtp_mpegts' : 'mpegts'}:onfail=ignore:use_fifo=1:fifo_options=${fifo}]${url}`);
  }
  return [
    '-hide_banner', '-loglevel', 'error', ...input,
    '-map', '0:v', '-map', input.filter((a) => a === '-i').length > 1 ? '1:a' : '0:a',
    '-vf', [filter, `fps=${fps}`].filter(Boolean).join(','),
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-pix_fmt', 'yuv420p',
    '-b:v', bitrate, '-maxrate', bitrate, '-bufsize', bitrate, '-g', String(fps * 2), '-sc_threshold', '0',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-ar', '48000', '-af', 'aresample=async=1',
    '-f', 'tee', outputs.join('|'),
  ];
}

function playerFiles() {
  const web = path.join(__dirname, '..', 'web');
  const js = 'text/javascript; charset=utf-8';
  const files = {
    '/': [path.join(web, 'player.html'), 'text/html; charset=utf-8'],
    '/player.js': [path.join(web, 'player.js'), js],
  };
  try {
    files['/hls.js'] = [path.join(path.dirname(require.resolve('hls.js/package.json')), 'dist', 'hls.min.js'), js];
  } catch {
    console.warn('output: hls.js is not installed (run npm install), so the watch page only works in Safari');
  }
  return files;
}

/**
 * Starts the output. options: outputOptions() and { folder (for the HLS files), command (ffmpeg),
 * input (its arguments up to and including -i), filter (video filters it needs), feed(child) (starts a run's picture, when it comes in
 * through stdin; returns a function that ends it) }. Returns { stop(), status() }.
 */
function startOutput(options) {
  const { folder, command, input, feed = () => () => {} } = options;
  const clients = new Set();
  let child = null;
  let timer = null;
  let stopped = false;
  let lastData = 0;
  let problem = null; // { at, text }: what ffmpeg last complained about
  let serverError = '';
  const flowing = () => Date.now() - lastData < 10000;
  const complain = (text) => {
    if (!problem || problem.text !== text) console.warn('output:', text);
    problem = { at: Date.now(), text };
  };

  const clean = () => {
    // ffmpeg only deletes the segments it wrote itself
    for (const name of fs.readdirSync(folder)) {
      if (/^guide\d*\.(m3u8|ts)(\.tmp)?$/.test(name)) fs.rmSync(path.join(folder, name), { force: true, maxRetries: 3 });
    }
  };

  const run = () => {
    try {
      fs.mkdirSync(folder, { recursive: true });
      clean();
    } catch (err) {
      complain(err.message);
      timer = setTimeout(run, 5 * RETRY_MS);
      return;
    }
    const proc = spawn(command, ffmpegArgs(input, options), { cwd: folder, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    child = proc;
    const begun = Date.now();
    proc.stdin.on('error', () => {}); // ffmpeg went away; "close" starts it again
    proc.stdout.on('data', (chunk) => {
      lastData = Date.now();
      for (const res of clients) {
        if (res.writableLength > MAX_LAG) res.destroy();
        else res.write(chunk);
      }
    });
    proc.stderr.on('data', (d) => {
      const line = String(d).trim().split('\n').pop().replace(/ @ (0x)?[0-9a-f]+/g, '');
      // the first piece of a recording may not decode, which is harmless
      if (line && !stopped && !/decod/i.test(line)) complain(line);
    });
    const endFeed = feed(proc);
    const watchdog = setInterval(() => {
      if (Date.now() - Math.max(begun, lastData) > STALL_MS) { complain('no picture is coming in; starting again'); proc.kill('SIGKILL'); }
    }, 5000);
    let ended = false;
    const end = (wait) => {
      if (ended) return;
      ended = true;
      clearInterval(watchdog);
      endFeed();
      if (!stopped) timer = setTimeout(run, wait);
    };
    proc.on('error', (err) => {
      if (proc.pid) return;
      complain(`ffmpeg could not be started (${err.code || err.message})${err.code === 'ENOENT' ? ': install ffmpeg' : ''}`);
      end(30 * RETRY_MS); // it may be installed meanwhile
    });
    proc.on('close', (code) => {
      if (!stopped && !ended && code) complain((problem && problem.at >= begun && problem.text) || `ffmpeg stopped (${code})`);
      end(RETRY_MS);
      if (stopped) { try { clean(); } catch { /* the next start does it */ } }
    });
  };

  const files = options.hls ? playerFiles() : {};
  const serve = (req, res) => {
    let pathname;
    try { ({ pathname } = new URL(req.url, 'http://guide')); } catch { return res.writeHead(400).end(); }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    if (pathname === '/health') {
      return res.writeHead(flowing() ? 200 : 503, { 'Content-Type': 'text/plain' }).end(flowing() ? 'ok\n' : 'no picture\n');
    }
    // any page or player may read the stream, like any other IPTV source
    const headers = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };
    if (pathname === '/guide.ts') {
      res.writeHead(200, { ...headers, 'Content-Type': 'video/mp2t' });
      if (req.method === 'HEAD') return res.end();
      clients.add(res);
      return res.on('close', () => clients.delete(res));
    }
    let [file, type] = Object.hasOwn(files, pathname) ? files[pathname] : [];
    if (/^\/guide\d*\.(m3u8|ts)$/.test(pathname)) {
      file = path.join(folder, pathname);
      type = pathname.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t';
    }
    if (!file) return res.writeHead(404).end();
    return fs.readFile(file, (err, data) => {
      if (err) return res.writeHead(404).end();
      return res.writeHead(200, { ...headers, 'Content-Type': type }).end(req.method === 'HEAD' ? undefined : data);
    });
  };

  let server = null;
  let listenTimer = null;
  if (options.hls) {
    server = http.createServer(serve);
    const listen = () => server.listen(options.port, options.host);
    server.on('listening', () => { serverError = ''; console.log(`output: watch the guide on port ${options.port}`); });
    server.on('error', (err) => {
      const text = `can't listen on port ${options.port} (${err.code || err.message})`;
      if (text !== serverError) console.warn('output:', text);
      serverError = text;
      if (!stopped && !server.listening) listenTimer = setTimeout(listen, 3000); // a port in use may come free
    });
    listen();
  }
  if (options.udp) console.log(`output: sending to ${options.udp}`);
  run();

  return {
    status: () => {
      const recent = problem && Date.now() - problem.at < 30000 ? problem.text : '';
      return { on: flowing(), error: serverError || recent };
    },
    stop: () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(listenTimer);
      if (child) child.kill('SIGKILL');
      if (server) { server.close(); server.closeAllConnections(); }
    },
  };
}

module.exports = { startOutput, outputOptions, checkOutput, feedsBack, ffmpegArgs, DEFAULTS };
