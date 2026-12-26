'use strict';
// Runs the real guide for a short while and checks it from the outside: npm run smoke
// It uses its own data folder and ports, so it can run next to a guide that is in use. On a machine
// without a screen, start it with xvfb-run. Options after -- go to Electron (e.g. -- --no-sandbox).
// GUIDE_APP=<program> checks a packaged app (npm run package) instead of this folder.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const dgram = require('dgram');
const path = require('path');
const { pathToFileURL } = require('url');
const { findFfmpeg } = require('../lib/video');

const ROOT = path.join(__dirname, '..');
const PORT = 18080;
const STREAM = 18090;
const VIDEO = 'udp://127.0.0.1:16767';
// a folder name with what trips up paths and addresses: spaces, # and an accent
const DATA = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'guide-smoke-')), 'my guide #1 é');
const env = { ...process.env, GUIDE_DATA: DATA };
delete env.ELECTRON_RUN_AS_NODE;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (url, init = {}) => {
  const res = await fetch(`http://127.0.0.1:${PORT}${url}`, { ...init, headers: { 'X-Requested-With': 'hollywood', 'Content-Type': 'application/json', ...init.headers } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
};
async function until(what, test, seconds = 40) {
  const end = Date.now() + seconds * 1000;
  let last;
  while (Date.now() < end) {
    if (app.exitCode !== null) throw new Error(`the guide stopped (exit ${app.exitCode}) while waiting for: ${what}`);
    try { last = await test(); } catch (err) { last = err.message; }
    if (last === true) { console.log(`ok  ${what}`); return; }
    await sleep(500);
  }
  throw new Error(`not in ${seconds} seconds: ${what} (${JSON.stringify(last)})`);
}

let app;
const receiver = dgram.createSocket('udp4');
let sender;
let output = '';
async function run() {
  fs.mkdirSync(DATA);
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
  config.remote = { ...config.remote, port: PORT, host: '127.0.0.1' };
  config.output = { ...config.output, hls: true, port: STREAM, udp: `udp://127.0.0.1:${STREAM}` };
  config.video = { ...config.video, url: VIDEO };
  // as Windows' Notepad may save it, with a byte order mark
  fs.writeFileSync(path.join(DATA, 'config.json'), `\uFEFF${JSON.stringify(config)}`);
  execFileSync(process.execPath, [path.join(__dirname, 'make-sample.js')], { env });
  fs.cpSync(path.join(ROOT, 'examples', 'themes', 'ocean'), path.join(DATA, 'custom', 'themes', 'ocean'), { recursive: true });

  const [program, ...where] = process.env.GUIDE_APP ? [path.resolve(process.env.GUIDE_APP)] : [require('electron'), ROOT];
  app = spawn(program, [...where, '--enable-logging', ...process.argv.slice(2)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [app.stdout, app.stderr]) s.on('data', (d) => { output += d; });
  sender = spawn(findFfmpeg(), ['-loglevel', 'error', '-re', '-f', 'lavfi', '-i', 'testsrc=size=720x480:rate=30', '-f', 'lavfi', '-i', 'sine',
    '-c:v', 'mpeg2video', '-b:v', '2M', '-c:a', 'mp2', '-f', 'mpegts', `${VIDEO}?pkt_size=1316`], { stdio: 'inherit' });
  sender.on('error', (err) => { output += `sender: ${err.message}\n`; });

  const stats = () => api('/api/stats');
  await until('listings are on screen', async () => { const s = await stats(); return s.shown.channels > 3 || s.shown; });
  await until('video arrives and is passed on', async () => { const { video } = await stats(); return (video.playing && video.bytes > 100000) || video; });

  let packets = 0;
  receiver.on('message', (m) => { if (m[0] === 0x47 && m.length % 188 === 0) packets++; }); // MPEG-TS
  await new Promise((done) => { receiver.bind(STREAM, '127.0.0.1', done); });
  await until('the guide goes out over UDP', async () => packets > 200 || `${packets} packets`);
  await until('and over HLS', async () => {
    const list = await fetch(`http://127.0.0.1:${STREAM}/guide.m3u8`);
    const segment = /^guide\d+\.ts$/m.exec(await list.text());
    if (!segment) return 'no segment yet';
    const bytes = Buffer.from(await (await fetch(`http://127.0.0.1:${STREAM}/${segment[0]}`)).arrayBuffer());
    return (bytes[0] === 0x47 && bytes.length > 50000) || `${bytes.length} bytes`;
  });

  let pulls = (await stats()).pulls.length;
  const file = path.join(DATA, 'xmltv.xml');
  fs.writeFileSync(`${file}.new`, fs.readFileSync(file, 'utf8').replace('KLJB</display-name>', 'WXYZ</display-name>'));
  fs.renameSync(`${file}.new`, file);
  await until('a replaced xmltv.xml is noticed', async () => (await api('/api/state')).channels.some((c) => c.name === 'WXYZ') && (await stats()).pulls.length > pulls);

  const png = fs.readFileSync(path.join(ROOT, 'assets', 'images', 'cc_white_y.png'));
  await api('/api/logo', { method: 'POST', body: png, headers: { 'Content-Type': 'image/png' } });
  for (const theme of ['black', 'yellow', 'blue', 'ocean', 'silver']) {
    const before = (await stats()).shown.channels;
    await api('/api/settings', { method: 'POST', body: JSON.stringify({ theme }) });
    await until(`the ${theme} grid runs`, async () => { const s = await stats(); return s.shown.channels > before || s.shown; });
  }
  await api('/api/settings', { method: 'POST', body: JSON.stringify({ topHalf: { mode: 'swo', seconds: 6 } }) });
  const shown = (await stats()).shown.channels;
  await until('the grid runs under the SWO screens', async () => { const s = await stats(); return s.shown.channels > shown || s.shown; });
  await api('/api/settings', { method: 'POST', body: JSON.stringify({ guide: 'MINI GUIDE', miniGuide: { seconds: 2 } }) });
  const { passes } = (await stats()).shown;
  await until('the mini guide goes through the channels', async () => { const s = await stats(); return s.shown.passes > passes || s.shown; });
  const sent = packets;
  await until('the output goes on after the page restarts', async () => packets > sent + 200 || packets);
  await until('video comes back after a restart of the page', async () => { const { video } = await stats(); return video.playing || video; });

  const bad = output.split('\n').filter((l) => /ERR_FILE_NOT_FOUND|Uncaught|UnhandledPromise|Not allowed to load|guide: |theme[: ]|^\S*Error:/.test(l));
  if (bad.length) throw new Error(`errors in the guide's log:\n${bad.join('\n')}`);
  console.log(`ok  nothing failed to load (logo at ${pathToFileURL(path.join(DATA, 'custom', 'logo.png'))})`);
}

run().then(() => 0, (err) => { console.error(`FAILED: ${err.message}\n--- log ---\n${output.slice(-6000)}`); return 1; }).then(async (code) => {
  for (const p of [sender, app]) if (p && p.exitCode === null) p.kill();
  await sleep(1500); // Windows can't delete files that are still open
  fs.rmSync(path.dirname(DATA), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  process.exit(code);
});
