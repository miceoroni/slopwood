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
const { promisify } = require('util');
const crypto = require('crypto');
const { countXmltv } = require('./xmltv');
const { replaceFile } = require('./files');

const gunzip = promisify(zlib.gunzip);

const MAX_BYTES = 200 * 1024 * 1024; // after unzipping

// One at a time: an upload and a download that finish together would write the same temporary file.
let installing = Promise.resolve();

/**
 * Checks an uploaded or downloaded guide and puts it in place. Returns { channels, programmes, changed }.
 * `wanted` is asked just before the file is replaced; false throws the new guide away.
 */
function installXmltv(root, data, wanted) {
  const done = installing.then(() => install(root, data, wanted));
  installing = done.catch(() => {});
  return done;
}

async function install(root, data, wanted = () => true) {
  let xml = data;
  if (xml.length > 2 && xml[0] === 0x1f && xml[1] === 0x8b) xml = await gunzip(xml, { maxOutputLength: MAX_BYTES });
  if (xml.length > MAX_BYTES) throw new Error('the file is too large');
  const head = xml.subarray(0, 4096).toString('utf8');
  if (!/<tv[\s>]/i.test(head) && !/<tv[\s>]/i.test(xml.toString('utf8'))) throw new Error('that is not an XMLTV file (no <tv> element)');
  const target = path.join(root, 'xmltv.xml');
  const old = fs.existsSync(target) ? fs.readFileSync(target) : null;
  const hash = (b) => crypto.createHash('sha1').update(b).digest('hex');
  if (old && hash(old) === hash(xml)) return { changed: false, ...(await countXmltv(target)) };
  const tmp = `${target}.incoming`;
  try {
    fs.writeFileSync(tmp, xml);
    const info = await countXmltv(tmp);
    if (!info.channels) throw new Error('the file has no channels');
    if (!wanted()) throw new Error('the listings source was changed meanwhile');
    replaceFile(tmp, target); // the folder watcher reloads the guide
    return { changed: true, ...info };
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

/** The body of a fetch response, given up as soon as it is over `max` bytes. */
async function readLimited(res, max) {
  const tooLarge = () => new Error(`the file is over ${Math.round(max / 1048576)} MB`);
  if (Number(res.headers.get('content-length')) > max) throw tooLarge();
  if (!res.body) return Buffer.from(await res.arrayBuffer());
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > max) throw tooLarge(); // leaving the loop cancels the download
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Fetches options.url now and every refreshMinutes (default 60, at least 5). report(status) gets
 * { at, ok, changed, channels, programmes, error } after each try. Returns { stop, now }.
 */
function startXmltvPull(options, root, report, fetchImpl = globalThis.fetch) {
  const url = String((options && options.url) || '').trim();
  if (!url) return { stop: () => {}, now: async () => ({ ok: false, error: 'no listings address set' }) };
  const every = Math.min(10080, Math.max(5, Number(options.refreshMinutes) || 60)) * 60000; // setTimeout can't wait over 24 days
  let timer = null;
  let busy = null;
  let stopped = false;
  const abort = new AbortController();
  let validator = {}; // ETag / Last-Modified from the last download

  const once = async () => {
    const status = { at: Date.now(), source: url };
    try {
      if (!/^https?:\/\//i.test(url)) throw new Error('the listings address must start with http:// or https://');
      const headers = { 'User-Agent': 'Hollywood-Guide', 'Accept-Encoding': 'gzip' };
      if (!fs.existsSync(path.join(root, 'xmltv.xml'))) validator = {};
      if (validator.etag) headers['If-None-Match'] = validator.etag;
      if (validator.modified) headers['If-Modified-Since'] = validator.modified;
      const res = await fetchImpl(url, { headers, signal: AbortSignal.any([abort.signal, AbortSignal.timeout(120000)]) });
      if (res.status === 304) {
        Object.assign(status, { ok: true, changed: false, note: 'not modified' });
      } else {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await readLimited(res, MAX_BYTES);
        Object.assign(status, { ok: true, ...(await installXmltv(root, data, () => !stopped)) });
        validator = { etag: res.headers.get('etag'), modified: res.headers.get('last-modified') };
      }
    } catch (err) {
      Object.assign(status, { ok: false, error: err.message });
      if (stopped) return status; // the address was changed: this one no longer matters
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
    stop: () => { stopped = true; clearTimeout(timer); abort.abort(); },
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
