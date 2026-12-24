'use strict';
// Remote control: a small web page (Bootstrap) and JSON API for changing the video input, theme,
// weather location and message blocks, and for refreshing the guide, from any browser on the
// network. Settings are written back to config.json and messages.json, so they survive a restart.
//
//   GET  /                 the page
//   GET  /api/state        current settings, messages, channels and status
//   POST /api/settings     { theme?, video?: { url, fit, letterbox, enhanced }, weather?: { lat, lon, city, units, background, sponsors },
//                            topHalf?: { mode, show, brand, seconds, primeTime }, miniGuide?: { seconds, messages },
//                            output?: { hls, port, udp, fps, bitrate } }
//   PUT  /api/messages     the whole messages.json list
//   POST /api/refresh      { restart?: true }: reload the listings, or restart the whole guide
//   GET  /api/places?q=    place search for the weather location (US)
//   POST /api/logo         an image (PNG, JPEG, GIF or WebP) as the body: the station-break logo
//   GET  /custom/logo      the uploaded logo
//   GET  /cobrand/<id>     a cable company's logo panel (ids: lib/cobrands.js)
//   GET  /weather-panel/<id>  a weather panel's background (ids: lib/weather-panels.js), or your own sponsor's image
//   POST /api/sponsor?name=   an image as the body: a weather sponsor of your own, shown from then on
//   POST /api/sponsor/remove  { id }: delete one of them
//   PUT  /api/xmltv        a whole XMLTV file (plain or gzip) as the body, from a grabber, with
//                          "Authorization: Bearer <remote.uploadToken>"
//   POST /api/xmltv/fetch  download the listings address (xmltv.url) now
//   POST /api/xmltv/token  make a new upload token
//   GET  /api/zap2it/providers?zip=   cable/satellite/antenna lineups for a ZIP code
//   POST /api/zap2it/grab  run the built-in zap2it grabber now
//   GET  /stats            statistics as plain HTML; also /stats/log, /stats/pulls,
//                          /stats/memory.csv and /stats/report.xml (lib/stats-page.js)
//   GET  /api/stats        the same figures as JSON
//
// Changes need a JSON body and the X-Requested-With header, so another web page can't make a
// visitor's browser send them. Set remote.password to require a password (HTTP Basic).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const COBRANDS = require('./cobrands');
const { SEASONS } = require('./occasions');
const { parseMessages } = require('./messages');
const { searchPlaces } = require('./geocode');
const { installXmltv } = require('./listings');
const { findProviders } = require('./zap2it');
const { statsPage, logPage, pullsPage, memoryCsv, reportXml } = require('./stats-page');
const FieldClock = require('./fieldclock');
const Swo = require('./swo');
const MiniGuide = require('./miniguide');
const WeatherPanels = require('./weather-panels');
const { listOwn, saveOwn } = require('./own-sponsors');
const { checkOutput, outputOptions, feedsBack } = require('./output');
const { BASES, themeIds, loadTheme } = require('./custom-themes');
const { parseJson, readJson, writeAtomic } = require('./files');

const MAX_XMLTV = 100 * 1024 * 1024; // as sent (gzip makes this go much further)

const SCROLL_MODES = ['continuous', 'tulsa', 'page'];
const FITS = ['cover', 'contain', 'stretch', 'original'];
const LOGOS = ['network', 'pop', 'cable', 'custom', 'none'];
const SPECIAL_CELLS = ['auto', 'off', ...SEASONS];
// Guide sizes ("grid acts" in the original database), [top, bottom] lines; see renderer/guide.js
const GUIDES = {
  GRID240: [240, 460], GRID206: [206, 484], GRID268: [268, 460], GRID: [322, 484], GRID366: [366, 484],
  GRIDSCROLLING164: [322, 448], GRIDSCROLLING118: [366, 456], GRIDSCROLLING90: [394, 460],
  GRIDTRANSPARENT118: [366, 460], GRIDPAGING118: [366, 484], GRIDPAGING90: [394, 484],
  GRIDFULLSCROLL: [24, 484], GRIDOSM206: [206, 480],
  ...Object.fromEntries(Object.entries(MiniGuide.LOOKS).map(([key, { lines }]) => [key, lines])),
};
// Scenes that config.disable can switch off, and which themes have each one (blackgenre: the black
// theme with blackStyle "genre")
const SCENES = {
  movies: ['Movie picks', 'silver black yellow blue'], sports: ['Sports Stop', 'silver yellow blue'], kids: ['Family Faves (kids)', 'silver blue'],
  moviePicks: ['Movie Picks banner (star ratings)', 'silver'], source: ['Coming up on one channel', 'yellow blue'],
  hdtv: ['HDTV', 'silver blue'], hotlist: ['HOT List', 'silver yellow'], plex: ['Premium movies', 'silver yellow blue'],
  ppv: ['Pay-per-view', 'silver yellow blue'], specials: ['Specials', 'silver'], ondemand: ['On Demand', 'silver blue'],
  hotlistBanner: ['HOT List banner', 'silver'], familyBanner: ['Family Faves banner', 'silver'],
  sportsBanner: ['Sports Stop banner', 'silver'], tvguideBanner: ['TV Guide show banner', 'silver'],
  group: ['Sponsored group', 'silver blackgenre blue'], events: ['Events (Olympics-style)', 'silver blue'],
  espanol: ['Programación en Español', 'silver blue'],
  weather: ['Weather', 'silver black yellow blue'], messages: ['Message blocks', 'silver black yellow blue'],
  promo: ['Website promo (station break)', 'silver blackgenre blue'], copyright: ['Copyright line', 'silver black yellow blue'], banner: ['"You\'re watching" bar (when there is no website promo)', 'silver black yellow blue'],
  logo: ['Station-break logo', 'silver black yellow blue'], dateline: ['Date line', 'silver black yellow blue'],
};
const MAX_LOGO = 2 * 1024 * 1024;
// what the first bytes of an upload must be, by type
const IMAGE_TYPES = [
  { ext: 'png', mime: 'image/png', test: (b) => b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) },
  { ext: 'jpg', mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'gif', mime: 'image/gif', test: (b) => /^GIF8[79]a/.test(b.subarray(0, 6).toString('latin1')) },
  { ext: 'webp', mime: 'image/webp', test: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
];
const MAX_BODY = 256 * 1024;

/** Checks a settings change; returns { patch } or { error }. Only known keys are taken.
 * `themes`: the ones there are; `own`: the ids of the user's own weather sponsors. */
function validateSettings(body, themes = BASES, own = []) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'expected a JSON object' };
  const patch = {};
  if (body.theme !== undefined) {
    if (!themes.includes(body.theme)) return { error: `theme must be one of ${themes.join(', ')}` };
    patch.theme = body.theme;
  }
  if (body.scrollMode !== undefined) {
    if (!SCROLL_MODES.includes(body.scrollMode)) return { error: `scrollMode must be one of ${SCROLL_MODES.join(', ')}` };
    patch.scrollMode = body.scrollMode;
  }
  for (const [k, lo, hi] of [['scrollSpeed', 5, 120], ['pageSeconds', 2, 60]]) {
    if (body[k] === undefined) continue;
    const n = Number(body[k]);
    if (!Number.isFinite(n) || n < lo || n > hi) return { error: `${k} must be ${lo} to ${hi}` };
    patch[k] = Math.round(n * 10) / 10;
  }
  if (body.tulsa !== undefined) {
    const tulsa = {};
    for (const [k, [lo, hi]] of Object.entries(FieldClock.LIMITS)) {
      if ((body.tulsa || {})[k] === undefined) continue;
      const n = Number(body.tulsa[k]);
      if (!Number.isInteger(n) || n < lo || n > hi) return { error: `tulsa.${k} must be a whole number, ${lo} to ${hi}` };
      tulsa[k] = n;
    }
    patch.tulsa = tulsa;
  }
  if (body.pauses !== undefined) {
    const p = body.pauses || {};
    const pauses = {};
    for (const [k, lo, hi] of [['everyRows', 0, 100], ['seconds', 1, 30]]) {
      if (p[k] === undefined) continue;
      const n = Number(p[k]);
      if (!Number.isFinite(n) || n < lo || n > hi) return { error: `pauses.${k} must be ${lo} to ${hi}` };
      pauses[k] = k === 'everyRows' ? Math.round(n) : Math.round(n * 10) / 10;
    }
    for (const k of ['eachRow', 'expandedRows', 'messages', 'weather', 'logo']) if (p[k] !== undefined) pauses[k] = !!p[k];
    patch.pauses = pauses;
  }
  if (body.blueHeader !== undefined) {
    if (!['times', 'nownext'].includes(body.blueHeader)) return { error: 'blueHeader must be times or nownext' };
    patch.blueHeader = body.blueHeader;
  }
  if (body.blackStyle !== undefined) {
    if (!['gold', 'genre'].includes(body.blackStyle)) return { error: 'blackStyle must be gold or genre' };
    patch.blackStyle = body.blackStyle;
  }
  if (body.guide !== undefined) {
    const key = String(body.guide || '').toUpperCase().replace(/\s+/g, '');
    if (key && !Object.hasOwn(GUIDES, key)) return { error: `no guide size called "${body.guide}"` };
    patch.guide = key;
  }
  if (body.miniGuide !== undefined) {
    const m = body.miniGuide || {};
    const mini = {};
    if (m.seconds !== undefined) {
      const n = Number(m.seconds);
      const [lo, hi] = MiniGuide.LIMITS.seconds;
      if (!Number.isFinite(n) || n < lo || n > hi) return { error: `miniGuide.seconds must be ${lo} to ${hi}` };
      mini.seconds = Math.round(n * 10) / 10;
    }
    if (m.messages !== undefined) {
      if (!Array.isArray(m.messages)) return { error: 'miniGuide.messages must be a list' };
      mini.messages = MiniGuide.cleanMessages(m.messages);
    }
    patch.miniGuide = mini;
  }
  if (body.disable !== undefined) {
    if (!Array.isArray(body.disable) || body.disable.some((k) => !Object.hasOwn(SCENES, k))) return { error: 'disable must list scene names' };
    patch.disable = [...new Set(body.disable)];
  }
  if (body.xmltv !== undefined) {
    const x = body.xmltv || {};
    const xmltv = {};
    if (x.url !== undefined) {
      const url = String(x.url || '').trim();
      if (url && !/^https?:\/\/\S+$/i.test(url)) return { error: 'the listings address must be an http:// or https:// address (or blank)' };
      xmltv.url = url;
    }
    if (x.refreshMinutes !== undefined) {
      const n = Number(x.refreshMinutes);
      if (!Number.isFinite(n) || n < 5 || n > 10080) return { error: 'refresh every 5 to 10080 minutes' };
      xmltv.refreshMinutes = Math.round(n);
    }
    patch.xmltv = xmltv;
  }
  if (body.zap2it !== undefined) {
    const z = body.zap2it || {};
    const zap = {};
    const text = (k, max, re) => {
      if (z[k] === undefined) return null;
      const v = String(z[k] ?? '').trim();
      if (v.length > max || (re && v && !re.test(v))) return `zap2it ${k} is not valid`;
      zap[k] = v;
      return null;
    };
    const bad = text('zipCode', 80, /^[A-Za-z0-9 ,]+$/) || text('lineupId', 80, /^[\w.\-]+$/) || text('headendId', 80, /^[\w.\-]+$/)
      || text('device', 10, /^[\w\-]+$/) || text('channels', 1000, /^[\w .,\-]+$/) || text('username', 120) || text('lang', 10, /^[a-z\-]+$/i);
    if (bad) return { error: bad };
    if (z.enabled !== undefined) zap.enabled = !!z.enabled;
    if (z.country !== undefined) {
      if (!['USA', 'CAN'].includes(z.country)) return { error: 'zap2it country must be USA or CAN' };
      zap.country = z.country;
    }
    for (const [k, lo, hi] of [['guideDays', 1, 14], ['refreshHours', 1, 168]]) {
      if (z[k] === undefined) continue;
      const n = Number(z[k]);
      if (!Number.isFinite(n) || n < lo || n > hi) return { error: `zap2it ${k} must be ${lo} to ${hi}` };
      zap[k] = Math.round(n);
    }
    // a blank password keeps the saved one; null clears it
    if (z.password === null) zap.password = '';
    else if (z.password !== undefined && String(z.password) !== '') zap.password = String(z.password).slice(0, 200);
    if (zap.enabled && !(zap.zipCode ?? true)) return { error: 'set a ZIP code for zap2it' };
    patch.zap2it = zap;
  }
  if (body.logo !== undefined) {
    if (!LOGOS.includes(body.logo)) return { error: `logo must be one of ${LOGOS.join(', ')}` };
    patch.logo = body.logo;
  }
  if (body.cableCompany !== undefined) {
    if (!Object.hasOwn(COBRANDS, body.cableCompany)) return { error: 'cableCompany must be one of the companies in lib/cobrands.js' };
    patch.cableCompany = body.cableCompany;
  }
  if (body.specialCells !== undefined) {
    if (!SPECIAL_CELLS.includes(body.specialCells)) return { error: `specialCells must be one of ${SPECIAL_CELLS.join(', ')}` };
    patch.specialCells = body.specialCells;
  }
  if (body.video !== undefined) {
    const v = body.video || {};
    const video = {};
    if (v.url !== undefined) {
      const url = String(v.url || '').trim();
      if (url && !/^(udp|rtp|https?):\/\/\S+$/i.test(url)) {
        return { error: 'the input must be a udp://, rtp://, http:// or https:// address (or blank for no video)' };
      }
      video.url = url;
    }
    if (v.fit !== undefined) {
      if (!FITS.includes(v.fit)) return { error: `fit must be one of ${FITS.join(', ')}` };
      video.fit = v.fit;
    }
    if (v.letterbox !== undefined) video.letterbox = !!v.letterbox;
    if (v.enhanced !== undefined) video.enhanced = !!v.enhanced;
    patch.video = video;
  }
  if (body.output !== undefined) {
    const { output, error } = checkOutput(body.output);
    if (error) return { error };
    patch.output = output;
  }
  if (body.topHalf !== undefined) {
    const t = body.topHalf || {};
    const top = {};
    if (t.mode !== undefined) {
      if (!Swo.MODES.includes(t.mode)) return { error: `topHalf.mode must be one of ${Swo.MODES.join(', ')}` };
      top.mode = t.mode;
    }
    if (t.brand !== undefined) {
      if (!Object.hasOwn(Swo.BRANDS, t.brand)) return { error: `topHalf.brand must be one of ${Object.keys(Swo.BRANDS).join(', ')}` };
      top.brand = t.brand;
    }
    if (t.show !== undefined) {
      if (!Array.isArray(t.show) || !t.show.length || t.show.length > 50 || t.show.some((k) => !Object.hasOwn(Swo.SCREENS, k))) {
        return { error: `pick at least one screen for the top half: ${Object.keys(Swo.SCREENS).join(', ')}` };
      }
      top.show = t.show; // a screen may be listed more than once
    }
    if (t.seconds !== undefined) {
      const n = Number(t.seconds);
      const [lo, hi] = Swo.LIMITS.seconds;
      if (!Number.isFinite(n) || n < lo || n > hi) return { error: `topHalf.seconds must be ${lo} to ${hi}` };
      top.seconds = Math.round(n * 10) / 10;
    }
    if (t.primeTime !== undefined) {
      if (!Array.isArray(t.primeTime) || t.primeTime.length !== 2 || t.primeTime.some((x) => Swo.clockMinutes(x) === null)) {
        return { error: 'prime time needs a start and an end, such as 20:00 and 23:00' };
      }
      top.primeTime = t.primeTime.map((x) => String(x).trim());
    }
    patch.topHalf = top;
  }
  if (body.weather !== undefined) {
    const w = body.weather || {};
    const weather = {};
    const blank = (x) => x === null || x === undefined || String(x).trim() === '';
    for (const [key, lo, hi] of [['lat', -90, 90], ['lon', -180, 180]]) {
      if (w[key] === undefined) continue;
      if (blank(w[key])) { weather[key] = null; continue; }
      const n = Number(w[key]);
      if (!Number.isFinite(n) || n < lo || n > hi) return { error: `${key} must be a number from ${lo} to ${hi}` };
      weather[key] = Math.round(n * 10000) / 10000;
    }
    if (w.city !== undefined) weather.city = String(w.city || '').trim().slice(0, 40);
    if (w.units !== undefined) {
      if (!['F', 'C'].includes(w.units)) return { error: 'units must be F or C' };
      weather.units = w.units;
    }
    if (w.background !== undefined) {
      if (WeatherPanels.pick(w.background, own) !== w.background) return { error: `weather.background must be one of ${[...Object.keys(WeatherPanels.PANELS), WeatherPanels.TURNS].join(', ')}` };
      weather.background = w.background;
    }
    if (w.sponsors !== undefined) {
      if (!Array.isArray(w.sponsors) || !w.sponsors.length || w.sponsors.some((id) => !WeatherPanels.known(id, own))) {
        return { error: `pick at least one weather sponsor to take turns: ${Object.keys(WeatherPanels.PANELS).join(', ')}` };
      }
      weather.sponsors = [...new Set(w.sponsors)];
    }
    patch.weather = weather;
  }
  if (!Object.keys(patch).length) return { error: 'nothing to change' };
  return { patch };
}

/** Merges a validated patch into the config, one level deep for the video and weather sections. */
function mergeSettings(config, patch) {
  const out = { ...config };
  if (patch.theme) out.theme = patch.theme;
  for (const k of ['logo', 'cableCompany', 'specialCells']) if (patch[k]) out[k] = patch[k];
  if (patch.guide !== undefined) out.guide = patch.guide;
  if (patch.blueHeader) out.blueHeader = patch.blueHeader;
  if (patch.blackStyle) out.blackStyle = patch.blackStyle;
  for (const k of ['scrollMode', 'scrollSpeed', 'pageSeconds']) if (patch[k] !== undefined) out[k] = patch[k];
  if (patch.tulsa) out.tulsa = { ...(config.tulsa || {}), ...patch.tulsa };
  if (patch.pauses) out.pauses = { ...(config.pauses || {}), ...patch.pauses };
  if (patch.disable) out.disable = patch.disable;
  if (patch.video) out.video = { ...(config.video || {}), ...patch.video };
  if (patch.output) out.output = { ...(config.output || {}), ...patch.output };
  if (patch.miniGuide) out.miniGuide = { ...(config.miniGuide || {}), ...patch.miniGuide };
  if (patch.topHalf) out.topHalf = { ...(config.topHalf || {}), ...patch.topHalf };
  if (patch.weather) out.weather = { ...(config.weather || {}), ...patch.weather };
  if (patch.xmltv) out.xmltv = { ...(config.xmltv || {}), ...patch.xmltv };
  if (patch.zap2it) out.zap2it = { ...(config.zap2it || {}), ...patch.zap2it };
  return out;
}

/** Messages as stored: only the fields the guide reads, blanks dropped. Returns { list } or { error }. */
function cleanMessages(body) {
  if (!Array.isArray(body)) return { error: 'expected a list of messages' };
  if (body.length > 200) return { error: 'at most 200 messages' };
  const list = body.map((m) => {
    const out = {};
    for (const k of ['text', 'after', 'before', 'at', 'from', 'until']) {
      if (m && m[k] !== undefined && m[k] !== null && String(m[k]).trim() !== '') out[k] = String(m[k]).trim();
    }
    return out;
  });
  const { problems } = parseMessages(list);
  return problems.length ? { error: problems.join('; ') } : { list };
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * Starts the server. options: { root, data (the settings folder; default root), port, host, password,
 * getStatus(), onSettings(config, patch), onMessages(), onRefresh(restart) }. Returns a function that stops it.
 */
function startRemote(options) {
  const { root, data: dataDir = root } = options;
  const configFile = path.join(dataDir, 'config.json');
  const messagesFile = path.join(dataDir, 'messages.json');
  const page = path.join(root, 'web', 'index.html');
  let bootstrap = null;
  try {
    bootstrap = path.join(path.dirname(require.resolve('bootstrap/package.json')), 'dist');
  } catch {
    console.warn('remote: Bootstrap is not installed (run npm install); the page will be unstyled');
  }
  const files = {
    '/': [page, 'text/html; charset=utf-8'],
    '/index.html': [page, 'text/html; charset=utf-8'],
    '/app.js': [path.join(root, 'web', 'app.js'), 'text/javascript; charset=utf-8'],
    '/vendor/bootstrap.min.css': [bootstrap && path.join(bootstrap, 'css', 'bootstrap.min.css'), 'text/css'],
    '/vendor/bootstrap.bundle.min.js': [bootstrap && path.join(bootstrap, 'js', 'bootstrap.bundle.min.js'), 'text/javascript'],
  };

  const send = (res, status, body, type = 'application/json') => {
    const data = type === 'application/json' ? JSON.stringify(body) : body;
    // an unread body would be taken for the next request on this connection
    const { headers } = res.req;
    const unread = status >= 400 && !res.req.complete && (Number(headers['content-length']) > 0 || !!headers['transfer-encoding']);
    if (unread) res.on('finish', () => setTimeout(() => res.req.destroy(), 1000).unref());
    res.writeHead(status, {
      ...(unread ? { Connection: 'close' } : {}),
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
    });
    res.end(data);
  };

  // Over the limit, the rest is left unread, so the reply (which has to close the connection) gets through.
  const readRaw = (req, max, what = `the file is over ${Math.round(max / 1048576)} MB`) => new Promise((resolve, reject) => {
    let size = 0;
    let chunks = [];
    const tooLarge = () => { chunks = []; req.pause(); reject(Object.assign(new Error(what), { status: 413 })); };
    if (Number(req.headers['content-length']) > max) return tooLarge();
    req.on('data', (c) => {
      size += c.length;
      if (size > max) { req.removeAllListeners('data'); tooLarge(); } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
    return undefined;
  });

  const readBody = async (req) => {
    const data = await readRaw(req, MAX_BODY, 'too large');
    try { return parseJson(data.toString('utf8') || 'null'); } catch { throw new Error('not valid JSON'); }
  };

  const readConfig = () => {
    try {
      return readJson(configFile, {});
    } catch (err) {
      throw new Error(`config.json could not be read, so nothing was changed: ${err.message}`);
    }
  };
  const saveSponsors = (config) => {
    writeAtomic(configFile, `${JSON.stringify(config, null, 2)}\n`);
    options.onSettings(config, { sponsorFile: true });
  };
  // messages.json is often edited by hand; a mistake in it must not take the whole page down
  const savedMessages = () => {
    try {
      const list = readJson(messagesFile, []);
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  };

  const handle = async (req, res) => {
    let url;
    try { url = new URL(req.url, 'http://x'); } catch { return send(res, 400, { error: 'bad address' }); }
    // Grabbers push listings with the upload token instead of the page's password and headers.
    if (url.pathname === '/api/xmltv' && (req.method === 'PUT' || req.method === 'POST')) {
      const token = (readConfig().remote || {}).uploadToken;
      const m = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
      if (!token) return send(res, 403, { error: 'uploads are off: make an upload token on the remote page first' });
      if (!m || !safeEqual(m[1], token)) return send(res, 401, { error: 'wrong or missing upload token' });
      let data;
      try { data = await readRaw(req, MAX_XMLTV); } catch (err) { return send(res, err.status || 400, { error: err.message }); }
      try {
        const result = await installXmltv(dataDir, data);
        options.onListings({ at: Date.now(), ok: true, source: 'upload', ...result });
        return send(res, 200, { ok: true, ...result });
      } catch (err) {
        options.onListings({ at: Date.now(), ok: false, source: 'upload', error: err.message });
        return send(res, 400, { error: err.message });
      }
    }
    if (options.password) {
      const m = /^Basic (.+)$/.exec(req.headers.authorization || '');
      const pass = m ? Buffer.from(m[1], 'base64').toString('utf8').replace(/^[^:]*:/, '') : '';
      if (!safeEqual(pass, options.password)) {
        res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Hollywood guide", charset="UTF-8"' });
        res.end('Password required');
        return;
      }
    }
    if (req.method === 'GET' && files[url.pathname]) {
      const [file, type] = files[url.pathname];
      if (!file) return send(res, 404, 'not found', 'text/plain');
      return fs.readFile(file, (err, data) => (err ? send(res, 404, 'not found', 'text/plain') : send(res, 200, data, type)));
    }
    if (req.method === 'GET' && url.pathname === '/api/state') {
      const config = readConfig();
      const own = listOwn(dataDir);
      const ownIds = own.map((o) => o.id);
      const customThemes = themeIds(dataDir).map((id) => loadTheme(dataDir, id)).filter(Boolean);
      return send(res, 200, {
        settings: {
          blackStyle: config.blackStyle === 'genre' ? 'genre' : 'gold',
          theme: config.theme || 'silver',
          specialCells: SPECIAL_CELLS.includes(config.specialCells) ? config.specialCells : 'auto',
          cableCompany: Object.hasOwn(COBRANDS, config.cableCompany || '') ? config.cableCompany : 'comcast',
          blueHeader: config.blueHeader === 'nownext' ? 'nownext' : 'times',
          logo: config.logo === 'custom' && !(config.logoFile && fs.existsSync(path.join(dataDir, config.logoFile))) ? 'network' : config.logo || 'network',
          guide: typeof config.guide === 'string' ? config.guide.toUpperCase().replace(/\s+/g, '') : '',
          customGuide: !!config.guide && typeof config.guide === 'object',
          disable: Array.isArray(config.disable) ? config.disable : [],
          scrollMode: SCROLL_MODES.includes(config.scrollMode) ? config.scrollMode : 'continuous',
          scrollSpeed: config.scrollSpeed || 22,
          tulsa: { ...FieldClock.DEFAULTS, ...(config.tulsa || {}) },
          pageSeconds: config.pageSeconds || 7,
          pauses: { seconds: 3, everyRows: 0, eachRow: false, expandedRows: false, messages: false, weather: true, logo: true, ...(config.pauses || {}) },
          hasCustomLogo: !!config.logoFile && fs.existsSync(path.join(dataDir, config.logoFile)),
          logoVersion: config.logoVersion || 0,
          video: { url: '', fit: 'cover', letterbox: true, ...(config.video || {}) },
          output: outputOptions(config.output),
          topHalf: Swo.options(config.topHalf),
          miniGuide: MiniGuide.options(config.miniGuide),
          weather: { lat: null, lon: null, city: '', units: 'F', ...(config.weather || {}), background: WeatherPanels.pick((config.weather || {}).background, ownIds), sponsors: WeatherPanels.sponsors((config.weather || {}).sponsors, ownIds) },
          xmltv: { url: '', refreshMinutes: 60, ...(config.xmltv || {}) },
          uploadToken: (config.remote || {}).uploadToken || '',
          zap2it: (({ password, ...z }) => ({
            enabled: false, zipCode: '', country: 'USA', lineupId: 'DFLT', headendId: 'lineupId', device: '-',
            guideDays: 2, refreshHours: 12, channels: '', username: '', ...z, hasPassword: !!password,
          }))(config.zap2it || {}),
        },
        messages: savedMessages(),
        themes: [...BASES, ...customThemes.map((t) => t.id)],
        customThemes: Object.fromEntries(customThemes.map(({ id, name, about, base, blackStyle, sizes, problems }) =>
          [id, { name, about, base, blackStyle, sizes, problems }])),
        guides: GUIDES,
        scenes: SCENES,
        topHalf: { screens: Swo.SCREENS, brands: Object.fromEntries(Object.entries(Swo.BRANDS).map(([k, { name }]) => [k, name])) },
        cableCompanies: COBRANDS,
        weatherPanels: Object.fromEntries([...Object.entries(WeatherPanels.PANELS), ...own.map((o) => [o.id, o])].map(([id, { name }]) => [id, name])),
        ...options.getStatus(),
      });
    }
    if (req.method === 'GET' && options.getStats && /^\/(api\/)?stats(\/|$)/.test(url.pathname)) {
      const stats = options.getStats();
      const html = (text) => send(res, 200, text, 'text/html; charset=utf-8');
      switch (url.pathname) {
        case '/api/stats': return send(res, 200, stats);
        case '/stats': case '/stats/': {
          const config = readConfig();
          return html(statsPage(stats, {
            settings: [['Theme', config.theme || 'silver'], ['Guide size', typeof config.guide === 'string' && config.guide ? config.guide : 'theme default'],
              ['Scroll mode', SCROLL_MODES.includes(config.scrollMode) ? config.scrollMode : 'continuous']],
            sceneNames: Object.fromEntries(Object.entries(SCENES).map(([k, [name]]) => [k, name])),
          }));
        }
        case '/stats/log': return html(logPage(stats, url.searchParams.get('type')));
        case '/stats/pulls': return html(pullsPage(stats));
        case '/stats/memory.csv': return send(res, 200, memoryCsv(stats), 'text/csv; charset=utf-8');
        case '/stats/report.xml': return send(res, 200, reportXml(stats), 'text/xml; charset=utf-8');
        default: return send(res, 404, 'not found', 'text/plain');
      }
    }
    const panel = req.method === 'GET' && /^\/cobrand\/([a-z0-9-]+)$/.exec(url.pathname);
    if (panel) {
      if (!Object.hasOwn(COBRANDS, panel[1])) return send(res, 404, 'no logo', 'text/plain');
      return fs.readFile(path.join(__dirname, '..', 'assets', 'images', 'cobrand', `${panel[1]}.webp`),
        (err, data) => (err ? send(res, 404, 'no logo', 'text/plain') : send(res, 200, data, 'image/webp')));
    }
    const wx = req.method === 'GET' && /^\/weather-panel\/(.+)$/.exec(url.pathname);
    if (wx) {
      let id = '';
      try { id = decodeURIComponent(wx[1]); } catch { /* not an id */ }
      const found = Object.hasOwn(WeatherPanels.PANELS, id)
        ? { file: path.join(__dirname, '..', 'assets', 'images', WeatherPanels.PANELS[id].file), mime: 'image/png' }
        : listOwn(dataDir).find((o) => o.id === id);
      if (!found) return send(res, 404, 'no panel', 'text/plain');
      return fs.readFile(found.file, (err, data) => (err ? send(res, 404, 'no panel', 'text/plain') : send(res, 200, data, found.mime)));
    }
    if (req.method === 'GET' && url.pathname === '/custom/logo') {
      const config = readConfig();
      const file = config.logoFile && path.join(dataDir, config.logoFile);
      const type = file && IMAGE_TYPES.find((t) => file.endsWith(`.${t.ext}`));
      if (!type || !file.startsWith(path.join(dataDir, 'custom') + path.sep)) return send(res, 404, 'no logo', 'text/plain');
      return fs.readFile(file, (err, data) => (err ? send(res, 404, 'no logo', 'text/plain') : send(res, 200, data, type.mime)));
    }
    if (req.method === 'GET' && url.pathname === '/api/places') {
      try {
        return send(res, 200, { places: await (options.searchPlaces || searchPlaces)(url.searchParams.get('q')) });
      } catch (err) {
        return send(res, 502, { error: `place search: ${err.message}` });
      }
    }
    if (req.method === 'GET' && url.pathname === '/api/zap2it/providers') {
      try {
        const z = readConfig().zap2it || {};
        const country = ['USA', 'CAN'].includes(url.searchParams.get('country')) ? url.searchParams.get('country') : z.country;
        return send(res, 200, { providers: await (options.findProviders || findProviders)({ ...z, country }, url.searchParams.get('zip')) });
      } catch (err) {
        return send(res, 502, { error: `provider search: ${err.message}` });
      }
    }
    if (!url.pathname.startsWith('/api/')) return send(res, 404, { error: 'not found' });
    if (req.method === 'POST' && (url.pathname === '/api/logo' || url.pathname === '/api/sponsor')) {
      if (req.headers['x-requested-with'] !== 'hollywood' || !/^image\//i.test(req.headers['content-type'] || '')) {
        return send(res, 400, { error: 'send the image with its image/... type and the X-Requested-With: hollywood header' });
      }
      let data;
      try { data = await readRaw(req, MAX_LOGO); } catch (err) { return send(res, err.status || 400, { error: err.message }); }
      const type = IMAGE_TYPES.find((t) => t.test(data));
      if (!type) return send(res, 400, { error: 'that is not a PNG, JPEG, GIF or WebP image' });
      const saved = readConfig(); // first: a broken config.json must not cost the old logo
      if (url.pathname === '/api/sponsor') {
        let id;
        try { id = saveOwn(dataDir, url.searchParams.get('name'), type.ext, data); } catch (err) { return send(res, 400, { error: err.message }); }
        const weather = { ...(saved.weather || {}) };
        // it joins the ones that take turns, or takes the place of the one that is always shown
        if (weather.background === WeatherPanels.TURNS) {
          weather.sponsors = [...new Set([...WeatherPanels.sponsors(weather.sponsors, listOwn(dataDir).map((o) => o.id)), id])];
        } else weather.background = id;
        saveSponsors({ ...saved, weather });
        return send(res, 200, { ok: true, id });
      }
      const dir = path.join(dataDir, 'custom');
      fs.mkdirSync(dir, { recursive: true });
      for (const t of IMAGE_TYPES) fs.rmSync(path.join(dir, `logo.${t.ext}`), { force: true });
      const name = `logo.${type.ext}`;
      writeAtomic(path.join(dir, name), data);
      const config = { ...saved, logo: 'custom', logoFile: `custom/${name}`, logoVersion: Date.now() };
      writeAtomic(configFile, `${JSON.stringify(config, null, 2)}\n`);
      options.onSettings(config, { logo: 'custom' });
      return send(res, 200, { ok: true, bytes: data.length });
    }
    // Changes: JSON only, with the header a plain cross-site form or image can't send.
    if (!/^application\/json\b/i.test(req.headers['content-type'] || '') || req.headers['x-requested-with'] !== 'hollywood') {
      return send(res, 400, { error: 'send JSON with the X-Requested-With: hollywood header' });
    }
    let body;
    try { body = await readBody(req); } catch (err) { return send(res, err.status || 400, { error: err.message }); }

    if (req.method === 'POST' && url.pathname === '/api/sponsor/remove') {
      const sponsor = listOwn(dataDir).find((o) => o.id === (body || {}).id);
      if (!sponsor) return send(res, 404, { error: 'no such sponsor' });
      const config = readConfig();
      fs.rmSync(sponsor.file, { force: true });
      const { background, sponsors, ...weather } = config.weather || {};
      const left = Array.isArray(sponsors) ? sponsors.filter((id) => id !== sponsor.id) : [];
      saveSponsors({ ...config, weather: { ...weather, background: background === sponsor.id ? 'network' : background, ...(left.length ? { sponsors: left } : {}) } });
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && url.pathname === '/api/settings') {
      const { patch, error } = validateSettings(body, [...BASES, ...themeIds(dataDir)], listOwn(dataDir).map((o) => o.id));
      if (error) return send(res, 400, { error });
      const config = mergeSettings(readConfig(), patch);
      if (patch.output || patch.video) {
        const output = outputOptions(config.output);
        if (feedsBack(output.udp, (config.video || {}).url)) {
          return send(res, 400, { error: 'the UDP output and the video input are the same address, so the guide would play itself; change one of them' });
        }
        if (patch.output && output.hls && output.port === (Number(options.port) || 8080)) return send(res, 400, { error: `port ${output.port} is this page's own; pick another for the stream` });
      }
      writeAtomic(configFile, `${JSON.stringify(config, null, 2)}\n`);
      options.onSettings(config, patch);
      return send(res, 200, { ok: true });
    }
    if (req.method === 'PUT' && url.pathname === '/api/messages') {
      const { list, error } = cleanMessages(body);
      if (error) return send(res, 400, { error });
      // a hand-edited list with a mistake in it showed as empty here: keep it for its owner to mend
      try { readJson(messagesFile, []); } catch { fs.copyFileSync(messagesFile, `${messagesFile}.broken`); }
      writeAtomic(messagesFile, `${JSON.stringify(list, null, 2)}\n`);
      options.onMessages();
      return send(res, 200, { ok: true, count: list.length });
    }
    if (req.method === 'POST' && url.pathname === '/api/xmltv/fetch') {
      const status = await options.onFetchNow();
      return send(res, status.ok ? 200 : 502, status.ok ? { ok: true, ...status } : { error: status.error });
    }
    if (req.method === 'POST' && url.pathname === '/api/zap2it/grab') {
      const started = options.onZap2itNow();
      return send(res, started.ok ? 200 : 409, started.ok ? { ok: true } : { error: started.error });
    }
    if (req.method === 'POST' && url.pathname === '/api/xmltv/token') {
      const config = readConfig();
      const uploadToken = body && body.off ? '' : crypto.randomBytes(18).toString('base64url');
      config.remote = { ...(config.remote || {}), uploadToken };
      writeAtomic(configFile, `${JSON.stringify(config, null, 2)}\n`);
      return send(res, 200, { ok: true, uploadToken });
    }
    if (req.method === 'POST' && url.pathname === '/api/refresh') {
      options.onRefresh(!!(body && body.restart));
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'not found' });
  };

  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      console.warn('remote:', err.message);
      if (!res.headersSent) send(res, 500, { error: err.message });
    });
  });
  const host = options.host || '0.0.0.0';
  const port = Number(options.port) || 8080;
  server.on('error', (err) => console.warn(`remote: can't listen on ${host}:${port} (${err.code || err.message})`));
  server.listen(port, host, () => {
    console.log(`remote: http://${host === '0.0.0.0' ? 'this-computer' : host}:${port}/${options.password ? '' : '  (no password set)'}`);
  });
  return () => server.close();
}

module.exports = { startRemote, validateSettings, mergeSettings, cleanMessages };
