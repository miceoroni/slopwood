'use strict';
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { parseXmltv } = require('./lib/xmltv');
const { startVideo, findFfmpeg } = require('./lib/video');
const { startOutput, outputOptions } = require('./lib/output');
const { feedWindow, fitFilter, INPUT } = require('./lib/capture');
const { startWeather } = require('./lib/weather');
const WeatherPanels = require('./lib/weather-panels');
const OwnSponsors = require('./lib/own-sponsors');
const { readMessages } = require('./lib/messages');
const { startRemote } = require('./lib/remote');
const { startXmltvPull, installXmltv } = require('./lib/listings');
const { grabZap2it } = require('./lib/zap2it');
const COBRANDS = require('./lib/cobrands');
const { createStats } = require('./lib/stats');
const { readJson, watchFiles } = require('./lib/files');
const { applyTheme } = require('./lib/custom-themes');
const { moveOldFiles } = require('./lib/move-old');
const AppData = require('./lib/app-data');
const { writeSample } = require('./scripts/make-sample');

const ROOT = __dirname;
// Where config.json, messages.json, xmltv.xml and custom/ live: the folder GUIDE_DATA names (the Docker image
// keeps them on a volume), "Hollywood Guide" in the home folder for the downloaded app, or else this folder.
const DATA = process.env.GUIDE_DATA ? path.resolve(process.env.GUIDE_DATA)
  : app.isPackaged ? AppData.inHome(app.getPath('home')) : ROOT;
const XMLTV = path.join(DATA, 'xmltv.xml');
const MESSAGES = path.join(DATA, 'messages.json');
const HOUR = 3600000;

if (DATA === ROOT) moveOldFiles(ROOT);
else {
  // a new data folder starts with the shipped settings
  try {
    fs.mkdirSync(DATA, { recursive: true });
    for (const name of ['config.json', 'messages.json']) {
      if (!fs.existsSync(path.join(DATA, name))) fs.copyFileSync(path.join(ROOT, name), path.join(DATA, name));
    }
  } catch (err) {
    console.warn(`${DATA}: ${err.message}`);
  }
}
if (app.isPackaged) {
  try {
    if (AppData.wantsSample(XMLTV)) writeSample(XMLTV);
  } catch (err) {
    console.warn(`demo listings: ${err.message}`);
  }
}

// GUIDE_NOW="2026-12-12T20:32" previews the guide as of another time (handy for old files).
const offset = process.env.GUIDE_NOW ? Date.parse(process.env.GUIDE_NOW) - Date.now() || 0 : 0;

/** Memory in use by all of the app's processes, in KB. */
const appMemory = () => app.getAppMetrics().reduce((n, p) => n + (p.memory.privateBytes || p.memory.workingSetSize), 0);
const stats = createStats({ dataDir: DATA, offset, memory: appMemory }); // for the /stats pages

function readConfig() {
  try {
    return readJson(path.join(DATA, 'config.json'), {}) || {};
  } catch (err) {
    console.warn('config.json ignored:', err.message);
    return {};
  }
}

async function loadGuide() {
  const result = await readGuide();
  stats.loaded(result.channels, result.error);
  return result;
}

async function readGuide() {
  const now = Date.now() + offset;
  try {
    if (!fs.existsSync(XMLTV)) {
      return failed(`xmltv.xml was not found in the ${DATA === ROOT ? 'guide' : app.isPackaged ? `"${path.basename(DATA)}"` : 'data'} folder`);
    }
    const channels = await parseXmltv(XMLTV, now - 6 * HOUR, now + 48 * HOUR);
    if (!channels.length) return failed('xmltv.xml has no channels');
    const { messages, problems } = readMessages(MESSAGES);
    const known = (a) => channels.some((c) => [c.number, c.name, c.id].some((v) => String(v).toLowerCase() === a.toLowerCase()));
    for (const m of messages) {
      if (m.where !== 'at' && !known(m.anchor)) problems.push(`no channel "${m.anchor}" for the message "${m.text.slice(0, 40)}"`);
    }
    for (const p of problems) console.warn('messages.json:', p);
    lastLoad = { at: Date.now(), channels: channels.map((c) => ({ number: c.number, name: c.name })), problems };
    return { channels, messages };
  } catch (err) {
    return failed(`xmltv.xml could not be read: ${err.message}`);
  }
}

function failed(error) {
  lastLoad = { at: Date.now(), channels: [], error };
  return { error };
}

// One guide pixel = one screen pixel, whatever the desktop's display scaling.
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Windows and macOS stop drawing a window that is covered by another, which would freeze a capture of it.
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

let stopVideo = () => {};
let stopWeather = () => {};
let weather = null; // latest summary, so a reloaded window gets it straight away
let config = {};    // re-read when the remote page changes it
let win = null;
let lastLoad = null; // the last listings load, for the remote page's status
let pull = { stop: () => {}, now: async () => ({ ok: false, error: 'no listings address set' }) };
let lastFetch = null; // the last download or upload of xmltv.xml
function setFetch(status) {
  lastFetch = status;
  stats.received(status);
}

/** config.zap2it: the built-in grabber, at start and every refreshHours (see lib/zap2it.js). */
let zapTimer = null;
let zapRunning = false;
let zapWanted = 0; // goes up when the settings change, so a grab under way with the old ones stops
function restartZap2it() {
  clearTimeout(zapTimer);
  zapWanted++;
  const z = config.zap2it || {};
  if (!z.enabled || zapRunning) return; // the running grab stops, then starts again if it is still on
  runZap2it();
}
function runZap2it() {
  const z = config.zap2it || {};
  if (zapRunning) return { ok: false, error: 'zap2it is already grabbing' };
  if (!z.enabled) return { ok: false, error: 'turn the zap2it grabber on first' };
  zapRunning = true;
  clearTimeout(zapTimer);
  const at = Date.now();
  const mine = zapWanted;
  const current = () => mine === zapWanted;
  let ok = false;
  lastFetch = { at, source: 'zap2it', running: true, ok: true, progress: 'starting' };
  grabZap2it(z, { cancelled: () => !current(), log: (text) => { if (lastFetch && lastFetch.running) lastFetch.progress = text.replace(/^zap2it: /, ''); } })
    .then((guide) => installXmltv(DATA, Buffer.from(guide.xml), current))
    .then((result) => { ok = true; setFetch({ at: Date.now(), source: 'zap2it', ok: true, ...result }); console.log(`zap2it: ${result.channels} channels, ${result.programmes} programmes`); })
    .catch((err) => {
      if (!current()) { lastFetch = null; return; }
      setFetch({ at: Date.now(), source: 'zap2it', ok: false, error: err.message }); console.warn('zap2it:', err.message);
    })
    .finally(() => {
      zapRunning = false;
      if (!(config.zap2it || {}).enabled) return;
      if (!current()) { runZap2it(); return; }
      // at most a week: setTimeout can't wait over 24 days, and would go off at once
      const hours = Math.min(168, Math.max(1, Number(config.zap2it.refreshHours) || 12));
      zapTimer = setTimeout(runZap2it, (ok ? hours : 1) * HOUR);
    });
  return { ok: true };
}

/** config.xmltv.url: download the listings on a schedule (see lib/listings.js). */
function restartPull() {
  pull.stop();
  pull = startXmltvPull(config.xmltv || {}, DATA, setFetch);
}

function restartWeather() {
  stopWeather();
  weather = null;
  if (win && !win.isDestroyed()) win.webContents.send('weather', null);
  stopWeather = startWeather(config.weather || {}, (summary) => {
    weather = summary;
    if (win && !win.isDestroyed()) win.webContents.send('weather', summary);
  });
}

/** config.output: HLS and UDP. In the Docker image docker/stream.js does it, from the virtual screen. */
let output = null;
function restartOutput() {
  if (output) output.stop();
  output = null;
  const options = outputOptions(config.output);
  if (options.locked.includes('hls') || !win || win.isDestroyed()) return;
  for (const p of options.problems) console.warn('output:', p);
  if (!options.hls && !options.udp) return;
  output = startOutput({
    ...options,
    folder: path.join(app.getPath('userData'), `hls-${options.port}`),
    command: findFfmpeg((config.video || {}).ffmpegPath),
    input: INPUT,
    filter: fitFilter(config.aspect === 'tv' ? 640 : 720, 480),
    feed: (child) => feedWindow(win, child),
  });
}

function createWindow() {
  config = readConfig();
  win = new BrowserWindow({
    width: config.aspect === 'tv' ? 640 : 720,
    height: 480,
    useContentSize: true,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    title: 'TV Guide',
    webPreferences: { preload: path.join(ROOT, 'preload.js'), backgroundThrottling: false },
  });
  // a menu bar would take rows out of the 480; on macOS the menu is at the top of the screen
  if (process.platform !== 'darwin') win.removeMenu();
  win.setAspectRatio(config.aspect === 'tv' ? 4 / 3 : 3 / 2);

  restartWeather();
  ipcMain.removeHandler('weather-get');
  ipcMain.handle('weather-get', () => weather);

  ipcMain.removeAllListeners('video-start');
  ipcMain.on('video-start', () => {
    stopVideo();
    stats.videoStopped();
    const options = config.video || {};
    if (!options.url) return;
    stopVideo = startVideo(options, (msg) => {
      stats.videoMessage(msg, options.url);
      if (!win.isDestroyed()) win.webContents.send('video', msg);
    });
  });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.control || input.meta || input.alt) return;
    if (input.key.toLowerCase() === 'f' || input.key === 'F11') win.setFullScreen(!win.isFullScreen());
    else if (input.key === 'Escape') win.setFullScreen(false);
    else return;
    event.preventDefault();
  });
  win.loadFile(path.join(ROOT, 'renderer', 'index.html'));

  // The guide runs for weeks: start the page again if it crashes or runs out of memory.
  let revive = null;
  win.webContents.on('render-process-gone', (_event, details) => {
    stopVideo();
    stats.videoStopped();
    if (details.reason === 'clean-exit') return;
    console.warn(`the guide page stopped (${details.reason}); starting it again`);
    clearTimeout(revive);
    revive = setTimeout(() => { if (!win.isDestroyed()) win.reload(); }, 2000);
  });

  const unwatch = watchFiles(DATA, ['xmltv.xml', 'messages.json'], () => {
    if (!win.isDestroyed()) win.webContents.send('xmltv-changed');
  });
  win.on('closed', () => { if (output) output.stop(); unwatch(); clearTimeout(revive); stopVideo(); stopWeather(); });

  ipcMain.removeHandler('init');
  ipcMain.handle('init', () => ({ ...applyTheme(withLogo(config), DATA), offset, arialBold: arialBold(), ownSponsors: OwnSponsors.forGuide(DATA) }));
  ipcMain.removeAllListeners('heartbeat');
  ipcMain.on('heartbeat', (_event, counts) => stats.heartbeat(counts));
  win.webContents.on('did-finish-load', stats.sceneSwitch);
}

/** The user's own Arial Bold, cut by scripts/make-screen-fonts.py --arial-bold, or null: it can't be shipped. */
function arialBold() {
  const file = path.join(DATA, 'custom', 'arial-bold-17.woff');
  return fs.existsSync(file) ? pathToFileURL(file).href : null;
}

/**
 * An uploaded logo whose file has gone (custom/ not copied to a new folder, or deleted) would
 * leave an empty panel in the station break: use the built-in logo instead and say why.
 */
function withLogo(c) {
  if (c.logo === 'cable' && !Object.hasOwn(COBRANDS, c.cableCompany || '')) {
    console.warn(`logo: no cable company called "${c.cableCompany || ''}" in lib/cobrands.js; showing the built-in logo.`);
    return { ...c, logo: 'network' };
  }
  if (c.logo !== 'custom') return c;
  const file = c.logoFile && path.join(DATA, c.logoFile);
  if (file && file.startsWith(path.join(DATA, 'custom') + path.sep) && fs.existsSync(file)) {
    return { ...c, logoUrl: `${pathToFileURL(file)}?v=${c.logoVersion || 0}` }; // GUIDE_DATA can be anywhere
  }
  console.warn(`logo: ${c.logoFile || 'the uploaded logo'} is missing; showing the built-in logo. Upload it again on the remote page.`);
  return { ...c, logo: 'network' };
}

/** The remote-control page (config.remote); on by default on port 8080. */
function startRemoteControl() {
  const remote = { enabled: true, port: 8080, host: '0.0.0.0', password: '', ...(config.remote || {}) };
  if (!remote.enabled) return;
  startRemote({
    root: ROOT,
    data: DATA,
    port: remote.port,
    host: remote.host,
    password: remote.password,
    getStatus: () => ({
      status: {
        listings: lastLoad && { at: lastLoad.at, channels: lastLoad.channels.length, error: lastLoad.error || null },
        weather: weather && { city: weather.city, temp: weather.current.temp, fetchedAt: weather.fetchedAt },
        startedAt: started,
        fetch: lastFetch,
        output: output && output.status(),
      },
      channels: lastLoad ? lastLoad.channels : [],
    }),
    onSettings: (next, patch) => {
      const own = OwnSponsors.listOwn(DATA).map((o) => o.id);
      const newPanel = patch.sponsorFile || String(WeatherPanels.shown(config.weather, own)) !== String(WeatherPanels.shown(next.weather, own));
      config = next;
      // parts of the look: they restart the guide as a theme does
      if (patch.blackStyle || patch.cableCompany || patch.specialCells || patch.miniGuide || newPanel) patch = { ...patch, theme: next.theme || 'silver' };
      if (patch.weather) restartWeather();
      if (patch.output) restartOutput();
      if (patch.xmltv) restartPull();
      if (patch.zap2it) restartZap2it();
      // theme and input are read when the page starts: start it again (it restarts the video)
      if ((patch.theme || patch.video || patch.logo || patch.guide !== undefined || patch.disable || patch.blueHeader || patch.topHalf
        || patch.scrollMode || patch.speed !== undefined || patch.pageSeconds || patch.pauses) && win && !win.isDestroyed()) {
        stats.configChanged();
        win.reload();
      }
    },
    onListings: setFetch,
    getStats: () => stats.snapshot(),
    onFetchNow: () => pull.now(),
    onZap2itNow: () => runZap2it(),
    onMessages: () => win && !win.isDestroyed() && win.webContents.send('xmltv-changed'),
    onRefresh: (restart) => {
      if (!win || win.isDestroyed()) return;
      if (restart) win.reload();
      else win.webContents.send('xmltv-changed');
    },
  });
}
const started = Date.now();

ipcMain.handle('load', loadGuide);
app.whenReady().then(() => { stats.start(); createWindow(); restartOutput(); startRemoteControl(); restartPull(); restartZap2it(); });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { stopVideo(); if (output) output.stop(); });
