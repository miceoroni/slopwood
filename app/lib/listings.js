'use strict';
// Remote listings: keeps xmltv.xml up to date without copying it by hand, two ways.
//   pull: config.xmltv.url is fetched every refreshMinutes (http/https; gzip is fine).
//         zap2it-GuideScraping's own web mode ("-w") serves http://<host>:9000/xmlguide.xmltv.
//   push: a grabber PUTs or POSTs the file to /api/xmltv on the remote-control server
//         (see lib/remote.js). lib/zap2it.js can also write it directly.
// Either way the new file is checked (it must parse and have channels) before it replaces
// xmltv.xml, so a failed or half-finished grab never blanks the guide.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { parseXmltv } = require('./xmltv');

const MAX_BYTES = 200 * 1024 * 1024; // after unzipping

/** Checks an uploaded or downloaded guide and puts it in place. Returns { channels, programmes, changed }. */
async function installXmltv(root, data) {
  let xml = data;
  if (xml.length > 2 && xml[0] === 0x1f && xml[1] === 0x8b) xml = zlib.gunzipSync(xml, { maxOutputLength: MAX_BYTES });
  if (xml.length > MAX_BYTES) throw new Error('the file is too large');
  const head = xml.subarray(0, 4096).toString('utf8');
  if (!/<tv[\s>]/i.test(head) && !/<tv[\s>]/i.test(xml.toString('utf8'))) throw new Error('that is not an XMLTV file (no <tv> element)');
  const target = path.join(root, 'xmltv.xml');
  const old = fs.existsSync(target) ? fs.readFileSync(target) : null;
  const hash = (b) => crypto.createHash('sha1').update(b).digest('hex');
  if (old && hash(old) === hash(xml)) return { changed: false, ...(await count(target)) };
  const tmp = `${target}.incoming`;
  fs.writeFileSync(tmp, xml);
  try {
    const info = await count(tmp);
    if (!info.channels) throw new Error('the file has no channels');
    fs.renameSync(tmp, target); // the folder watcher reloads the guide
    return { changed: true, ...info };
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

async function count(file) {
  const channels = await parseXmltv(file, -Infinity, Infinity);
  return { channels: channels.length, programmes: channels.reduce((n, c) => n + c.programmes.length, 0) };
}

/**
 * Fetches options.url now and every refreshMinutes (default 60, at least 5). report(status) gets
 * { at, ok, changed, channels, programmes, error } after each try. Returns { stop, now }.
 */
function startXmltvPull(options, root, report, fetchImpl = globalThis.fetch) {
  const url = String((options && options.url) || '').trim();
  if (!url) return { stop: () => {}, now: async () => ({ ok: false, error: 'no listings address set' }) };
  const every = Math.max(5, Number(options.refreshMinutes) || 60) * 60000;
  let timer = null;
  let busy = null;
  let stopped = false;
  let validator = {}; // ETag / Last-Modified from the last download

  const once = async () => {
    const status = { at: Date.now(), source: url };
    try {
      if (!/^https?:\/\//i.test(url)) throw new Error('the listings address must start with http:// or https://');
      const headers = { 'User-Agent': 'Hollywood-Guide', 'Accept-Encoding': 'gzip' };
      if (validator.etag) headers['If-None-Match'] = validator.etag;
      if (validator.modified) headers['If-Modified-Since'] = validator.modified;
      const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(120000) });
      if (res.status === 304) {
        Object.assign(status, { ok: true, changed: false, note: 'not modified' });
      } else {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = Buffer.from(await res.arrayBuffer());
        Object.assign(status, { ok: true, ...(await installXmltv(root, data)) });
        validator = { etag: res.headers.get('etag'), modified: res.headers.get('last-modified') };
      }
    } catch (err) {
      Object.assign(status, { ok: false, error: err.message });
      console.warn('listings:', err.message);
    }
    report(status);
    return status;
  };
  const loop = async () => {
    busy = once();
    await busy;
    busy = null;
    if (!stopped) timer = setTimeout(loop, every);
  };
  loop();
  return {
    stop: () => { stopped = true; clearTimeout(timer); },
    now: async () => {
      if (busy) return busy;
      clearTimeout(timer);
      busy = once();
      const status = await busy;
      busy = null;
      if (!stopped) timer = setTimeout(loop, every);
      return status;
    },
  };
}

module.exports = { installXmltv, startXmltvPull };
