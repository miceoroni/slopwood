'use strict';
// Built-in zap2it (Gracenote TV listings) grabber, ported from daniel-widrick/zap2it-GuideScraping
// (MIT). It asks tvlistings.gracenote.com's grid API for three hours at a time, for each ZIP code,
// and turns the answers into XMLTV in the same shape that script writes, so the guide no longer
// needs a separate grabber.
//
// options (config.zap2it):
//   zipCode       "55555", or several: "55555, 44444"
//   country       "USA" (or "CAN")
//   lineupId, headendId, device   which provider: "DFLT" / "lineupId" / "-" is over-the-air.
//                 The remote page's "Find providers" lists the others for a ZIP code.
//   username, password  a free zap2it account; only needed when lineupId is blank (the account's
//                 own lineup is used then)
//   guideDays     how far ahead (default 2)
//   channels      only these channels: zap2it channel ids, call letters or numbers, comma separated
//   lang          "en"
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_9_3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/35.0.1916.47 Safari/537.36';
const BASE = 'https://tvlistings.gracenote.com';
const STEP = 3 * 3600; // seconds per grid request ("timespan": 3)

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// "2026-12-15T15:00Z" -> "20261215150000 +0000"
const xmlDate = (t) => {
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toISOString().replace(/[-:T]/g, '').slice(0, 14)} +0000`;
};
const list = (v) => (Array.isArray(v) ? v : String(v || '').split(/[\s,;[\]"]+/)).map((x) => String(x).trim()).filter(Boolean);

function zipCodes(options) {
  const zips = list(options.zipCode);
  if (!zips.length) throw new Error('set a ZIP code for zap2it');
  return zips;
}

/** The grid API's JSON answers -> one XMLTV document, channels and events de-duplicated. */
function buildXmltv(responses, options = {}) {
  const lang = esc(options.lang || 'en');
  const wanted = list(options.channels).map((x) => x.toLowerCase());
  const keep = (ch) => !wanted.length
    || [ch.channelId, ch.callSign, ch.channelNo].some((v) => v && wanted.includes(String(v).toLowerCase()));
  const channels = new Map();
  const events = new Map();
  for (const json of responses) {
    for (const ch of (json && json.channels) || []) {
      if (!ch || !ch.channelId || !keep(ch)) continue;
      if (!channels.has(ch.channelId)) channels.set(ch.channelId, ch);
      for (const ev of ch.events || []) {
        const key = `${ch.channelId}|${ev.startTime}|${ev.endTime}`;
        if (!events.has(key)) events.set(key, { ch: ch.channelId, ev });
      }
    }
  }
  const out = ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE tv SYSTEM "xmltv.dtd">',
    '<tv source-info-url="http://tvlistings.gracenote.com/" source-info-name="zap2it" generator-info-name="hollywood-guide (zap2it)">'];
  for (const ch of channels.values()) {
    out.push(`  <channel id="${esc(ch.channelId)}">`);
    for (const n of [`${ch.channelNo || ''} ${ch.callSign || ''}`.trim(), ch.channelNo, ch.callSign, ch.affiliateName]) {
      if (n) out.push(`    <display-name>${esc(n)}</display-name>`);
    }
    if (ch.channelNo) out.push(`    <lcn>${esc(ch.channelNo)}</lcn>`);
    if (ch.thumbnail) out.push(`    <icon src="${esc(`http://${String(ch.thumbnail).split('?')[0].replace(/^\/+/, '')}`)}"/>`);
    out.push('  </channel>');
  }
  for (const { ch, ev } of events.values()) {
    const p = ev.program || {};
    const start = xmlDate(ev.startTime);
    const stop = xmlDate(ev.endTime);
    if (!start || !stop || !p.title) continue;
    out.push(`  <programme start="${start}" stop="${stop}" channel="${esc(ch)}">`);
    out.push(`    <title lang="${lang}">${esc(p.title)}</title>`);
    if (p.episodeTitle) out.push(`    <sub-title lang="${lang}">${esc(p.episodeTitle)}</sub-title>`);
    out.push(`    <desc lang="${lang}">${esc(p.shortDesc || 'Unavailable')}</desc>`);
    if (p.releaseYear) out.push(`    <date>${esc(p.releaseYear)}</date>`);
    if (ev.duration) out.push(`    <length units="minutes">${esc(ev.duration)}</length>`);
    for (const f of ev.filter || []) out.push(`    <category lang="${lang}">${esc(String(f).replace(/^filter-/, ''))}</category>`);
    const season = Number(p.season) || 0;
    const episode = Number(p.episode) || 0;
    if (episode) {
      out.push(`    <category lang="${lang}">Series</category>`);
      out.push(`    <episode-num system="common">S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}</episode-num>`);
      out.push(`    <episode-num system="xmltv_ns">${season ? season - 1 : ''}.${episode - 1}.</episode-num>`);
    }
    if (ev.thumbnail) out.push(`    <icon src="https://zpmc.tmsimg.com/assets/${esc(ev.thumbnail)}.jpg?w=165"/>`);
    const tags = ev.tags || [];
    if (tags.includes('HD')) out.push('    <video><quality>HDTV</quality></video>');
    const flags = ev.flag || [];
    if (flags.includes('New')) out.push('    <new/>');
    else out.push('    <previously-shown/>');
    if (flags.includes('Premiere')) out.push('    <premiere/>');
    if (flags.includes('Finale')) out.push('    <last-chance/>');
    if (tags.includes('CC')) out.push('    <subtitles type="teletext"/>');
    if (ev.rating) out.push(`    <rating><value>${esc(ev.rating)}</value></rating>`);
    out.push('  </programme>');
  }
  out.push('</tv>', '');
  return { xml: out.join('\n'), channels: channels.size, programmes: events.size };
}

/** The grid API's URL for one ZIP code and start time (seconds), as zap2it-GuideScraping builds it. */
function gridUrl(options, zip, time, lineupId) {
  const params = new URLSearchParams({
    Activity_ID: '1', FromPage: 'TV Guide', AffiliateId: 'orbebb', token: '', aid: 'orbebb',
    lineupId, timespan: '3', headendId: options.headendId || 'lineupId', country: options.country || 'USA',
    device: options.device || '-', postalCode: zip, isOverride: 'true', time: String(time), pref: 'm,p', userId: '-',
  });
  return `${BASE}/api/grid?${params}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(fetchImpl, url, init = {}) {
  const res = await fetchImpl(url, { ...init, headers: { 'User-Agent': UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`${new URL(url).pathname}: HTTP ${res.status}`);
  return res.json();
}

/** Signs in to get the account's own lineup, for when no lineupId is set. */
async function accountLineup(options, fetchImpl) {
  if (!options.username || !options.password) throw new Error('set a provider (lineup) or a zap2it account');
  const body = new URLSearchParams({ emailid: options.username, password: options.password, isfacebookuser: 'false', usertype: '0', objectid: '' });
  const json = await getJson(fetchImpl, `${BASE}/api/user/login`, {
    method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  const id = json && json.properties && json.properties['2004'];
  if (!id) throw new Error('zap2it sign-in failed (check the account)');
  return id;
}

/**
 * Grabs the guide: from 6 hours ago to guideDays ahead. log(text) reports progress; the grab stops with
 * an error once cancelled() is true.
 * Returns { xml, channels, programmes }.
 */
async function grabZap2it(options, { fetchImpl = globalThis.fetch, log = () => {}, cancelled = () => false, delayMs = 2000, now = Date.now() } = {}) {
  const zips = zipCodes(options);
  // not set at all: over-the-air ("DFLT"); set blank: the zap2it account's own lineup
  const lineupId = options.lineupId === undefined ? 'DFLT' : String(options.lineupId || '').trim() || await accountLineup(options, fetchImpl);
  const days = Math.min(14, Math.max(1, Number(options.guideDays) || 2));
  let t = Math.floor(now / 1000) - 6 * 3600;
  t -= t % 1800;
  const end = Math.floor(now / 1000) + days * 86400;
  const responses = [];
  let first = true;
  for (; t < end; t += STEP) {
    for (const zip of zips) {
      if (!first) await sleep(delayMs); // be polite: one request at a time
      first = false;
      if (cancelled()) throw new Error('stopped: the settings were changed');
      log(`zap2it: ${zip} from ${new Date(t * 1000).toISOString().slice(0, 16)}`);
      responses.push(await getJson(fetchImpl, gridUrl(options, zip, t, lineupId)));
    }
  }
  const result = buildXmltv(responses, options);
  if (!result.channels) throw new Error('zap2it returned no channels (check the ZIP code and provider)');
  return result;
}

/** Providers for a ZIP code: [{ type, name, location, headendId, lineupId, device }]. */
async function findProviders(options, zip, fetchImpl = globalThis.fetch) {
  const code = String(zip || '').trim();
  if (!/^[A-Za-z0-9 ]{3,10}$/.test(code)) throw new Error('enter a ZIP or postal code');
  const lang = options.lang || 'en-us';
  const url = `${BASE}/gapzap_webapi/api/Providers/getPostalCodeProviders/${encodeURIComponent(options.country || 'USA')}/${encodeURIComponent(code)}/gapzap/${encodeURIComponent(lang)}`;
  const json = await getJson(fetchImpl, url);
  return ((json && json.Providers) || []).map((p) => ({
    type: p.type, name: p.name, location: p.location || '', headendId: p.headendId, lineupId: p.lineupId, device: p.device || '-',
  }));
}

module.exports = { buildXmltv, grabZap2it, findProviders, gridUrl, xmlDate };
