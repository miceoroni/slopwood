'use strict';
// Statistics for the plain pages at /stats (lib/stats-page.js). The records, their names, event
// numbers and message texts are the original's:
//   health report   HollywoodPlatform.SystemHealthMonitor plug-ins (DriveSpace, Heartbeat, DbHealth),
//                   each a report with a source, a time, data (name, value, units) and errors
//   memory          event 4169 and the memory statistics file, every 15 minutes in the original's log
//   grid pulls      grd_grid_display_log, kept for 24 hours, as usp_grd_LegacyProgramListing wrote it
//   event log       message tables of HollywoodMsg.dll, CommonMsg.dll and TeleporterMsg.dll
// The figures are this guide's. Counts of scenes and rows shown are an addition.
const fs = require('fs');
const path = require('path');

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const MAX_EVENTS = 1000;
const MAX_PULLS = 500;
const HEARTBEAT_MAX = 30000; // ms without a word from the guide page before event 8277

const TYPES = ['Success', 'Information', 'Warning', 'Error'];
const CATEGORIES = { 1: 'General', 2: 'Device', 3: 'Service', 4: 'Database', 5: 'Prevue Grid', 6: 'Network' };

// code: [source, type, category, text, names of its values]. A message's type is the top two bits of its id.
const EVENTS = {
  4150: ['RxPod', 3, 1, 'The file is in an invalid format and could not be loaded.', ['Filename']],
  4169: ['Hollywood', 0, 3, 'Memory usage statistics.', ['Current Pagefile', 'Average Pagefile', 'Peak Pagefile']],
  8192: ['Hollywood', 0, 1, 'Hollywood was started.', []],
  8206: ['Hollywood', 3, 2, 'Mpeg File did not play.', ['Filename', 'Status']],
  8277: ['Hollywood', 2, 3, 'The interval between heartbeats has exceeded the maximum interval.', ['Interval (ms.)']],
  8308: ['Hollywood', 0, 2, 'Mpeg File Played.', ['Filename']],
  8309: ['Hollywood', 0, 2, 'Mpeg File Stoped Playing.', ['Filename']],
  8333: ['Hollywood', 1, 5, 'Prevue Grid notified that config or storyboard data has changed. Studio Factories have been reloaded prior to this notification.', []],
  8337: ['Hollywood', 1, 5, 'Prevue Grid finished switch to new scenes.', ['Counter']],
  8506: ['Hollywood', 3, 1, 'The LegacyProgramListing query returned no rows.', []],
  8507: ['Hollywood', 3, 1, 'The LegacyProgramListing still has not returned any rows.', ['Last success']],
  8512: ['Hollywood', 1, 1, 'The LegacyProgramListing query returned %1 rows.', []],
  12325: ['RxPod', 0, 1, 'File received successfully.', ['Filename', 'Channels', 'Programmes']],
  12342: ['RxPod', 3, 1, 'Could not read from file.', ['Filename', 'Reason']],
};

/** An address without its user name, password or query, which can hold tokens. */
function plainAddress(url) {
  const text = String(url || '');
  const m = /^([a-z]+:\/\/)(?:[^/?#]*@)?([^?#]*)/i.exec(text);
  return m ? m[1] + m[2] : text.replace(/[?#].*$/, '');
}

const pad = (n) => String(n).padStart(2, '0');
/** "%m/%d/%Y %H:%M:%S", the original's time format. */
function stamp(t) {
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Bytes in the "Auto" units of the DriveSpace plug-in. */
function autoBytes(n) {
  const names = ['Bytes', 'KBytes', 'MBytes', 'GBytes'];
  let i = 0;
  while (n >= 1024 && i < names.length - 1) { n /= 1024; i++; }
  return { value: i ? n.toFixed(2) : String(n), units: names[i] };
}

/**
 * options: { dataDir, memory() -> KB in use, now(), offset (ms, for GUIDE_NOW), windowMs }.
 * Nothing runs on its own until start(); tests call the methods with their own clock.
 */
function createStats(options = {}) {
  const clock = options.now || Date.now;
  const offset = options.offset || 0;
  const windowMs = options.windowMs || 90 * MINUTE;
  const memoryKb = options.memory || (() => Math.round(process.memoryUsage().rss / 1024));
  const startedAt = clock();

  const events = [];         // newest last
  const totals = new Map();  // code -> { count, last }
  const pulls = [];          // the grid display log, newest last
  const memory = [];         // { at, current, average, peak }
  const mem = { sum: 0, samples: 0, peak: 0, current: 0 };
  let rows = [];             // [start, stop] of every programme loaded
  let lastPull = null;       // { err, at }: @last_err_flag and @last_log_dt
  let lastSuccess = null;
  let heartbeatAt = null;
  let late = false;
  let switches = 0;
  let listings = { status: 'Loading', previous: '', changedAt: startedAt, error: '', loadedAt: null, channels: 0 };
  const video = { address: '', playing: false, since: null, bytes: 0, starts: 0, error: '' };
  const shown = { passes: 0, channels: 0, messages: 0, scenes: {} };

  function log(code, values = []) {
    const event = { at: clock(), code: Number(code), values: values.map((v) => String(v)) };
    events.push(event);
    if (events.length > MAX_EVENTS) events.shift();
    const t = totals.get(event.code) || { count: 0, last: 0 };
    totals.set(event.code, { count: t.count + 1, last: event.at });
  }

  function sampleMemory() {
    mem.current = Math.round(memoryKb());
    mem.sum += mem.current;
    mem.samples++;
    mem.peak = Math.max(mem.peak, mem.current);
  }

  function logMemory() {
    if (!mem.samples) sampleMemory();
    const line = { at: clock(), current: mem.current, average: Math.round(mem.sum / mem.samples), peak: mem.peak };
    memory.push(line);
    if (memory.length > MAX_PULLS) memory.shift();
    log(4169, [`${line.current}K`, `${line.average}K`, `${line.peak}K`]);
  }

  /** One grid pull: the programmes in the grid's window now, logged by the stored procedure's rules. */
  function gridPull() {
    const at = clock();
    const from = Math.floor((at + offset) / (30 * MINUTE)) * 30 * MINUTE;
    const count = rows.reduce((n, [start, stop]) => n + (stop > from && start < from + windowMs ? 1 : 0), 0);
    const last = lastPull ? lastPull.err : 0;
    const add = (code, message, err, eventAt = at) => {
      pulls.push({ type: 'LegacyProgramListing', code, message, rows: count, err, eventAt, at });
      lastPull = { err, at: eventAt };
    };
    if (count) {
      add(last ? 8512 : 4199, 'Successful Grid Data Pull', 0);
      if (last) log(8512, [count]);
      lastSuccess = at;
    } else if (!last) {
      add(8506, 'No Grid Data Returned', 1);
      log(8506);
    } else if (lastPull.at <= at - HOUR) {
      add(8507, 'Still No Grid Data Returned', 2);
      log(8507, [lastSuccess ? stamp(lastSuccess) : 'none']);
    } else add(8507, 'Still No Grid Data Returned', last, lastPull.at);
    while (pulls.length && (pulls[0].at < at - 24 * HOUR || pulls.length > MAX_PULLS)) pulls.shift();
    return count;
  }

  function setListings(status, error = '') {
    if (status !== listings.status) {
      listings.previous = listings.status;
      listings.status = status;
      listings.changedAt = clock();
    }
    listings.error = error;
  }

  /** The guide read xmltv.xml: its channels, or an error. */
  function loaded(channels, error) {
    rows = (channels || []).flatMap((c) => c.programmes.map((p) => [p.start, p.stop]));
    listings.loadedAt = clock();
    listings.channels = (channels || []).length;
    const count = gridPull();
    if (error) setListings('Suspect', error);
    else setListings(count ? 'Healthy' : 'Suspect', count ? '' : 'There is no data to return.');
  }

  /** A download, upload or grab of xmltv.xml ended: the status object from lib/listings.js. */
  function received(status) {
    if (!status || status.running) return;
    const name = plainAddress(status.source || 'xmltv.xml');
    const reason = status.error || 'unknown';
    if (!status.ok && /not an XMLTV file|no channels/.test(reason)) log(4150, [name]); // the file itself was no good
    else if (!status.ok) log(12342, [name, reason]);
    else if (status.changed !== false) log(12325, [name, status.channels, status.programmes]);
  }

  /** A message lib/video.js sends to the window. */
  function videoMessage(msg, address) {
    video.address = plainAddress(address);
    if (msg.type === 'segment') video.bytes += msg.data.length;
    else if (msg.type === 'init') {
      Object.assign(video, { playing: true, since: clock(), starts: video.starts + 1, bytes: video.bytes + msg.data.length, error: '' });
      log(8308, [video.address]);
    } else if (msg.type === 'error') {
      const error = String(msg.message).split(String(address)).join(video.address);
      Object.assign(video, { playing: false, since: null, error });
      log(8206, [video.address, error]);
    } else videoStopped();
  }
  function videoStopped() {
    if (video.playing) log(8309, [video.address]);
    Object.assign(video, { playing: false, since: null });
  }

  /** The guide page reports every few seconds with what it has shown since the last time. */
  function heartbeat(report) {
    heartbeatAt = clock();
    late = false;
    const n = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
    const r = report || {};
    shown.passes += n(r.passes);
    shown.channels += n(r.channels);
    shown.messages += n(r.messages);
    for (const [scene, count] of Object.entries(r.scenes || {}).slice(0, 100)) {
      if (!/^\w{1,40}$/.test(scene) || !n(count)) continue;
      const s = Object.hasOwn(shown.scenes, scene) ? shown.scenes[scene] : { count: 0, last: 0 };
      shown.scenes[scene] = { count: s.count + count, last: heartbeatAt };
    }
  }

  function checkHeartbeat() {
    if (late || heartbeatAt === null || clock() - heartbeatAt <= HEARTBEAT_MAX) return;
    late = true;
    log(8277, [clock() - heartbeatAt]);
  }

  /** The guide page is starting again because its settings changed. */
  const configChanged = () => log(8333);
  /** The guide page has started. */
  function sceneSwitch() {
    if (switches++) log(8337, [switches - 1]);
    heartbeatAt = clock();
  }

  /** The health monitor's reports, as they stand now. */
  function health() {
    const at = clock();
    const reports = [];
    const dir = options.dataDir || process.cwd();
    const root = path.parse(path.resolve(dir)).root;
    const drive = { source: `DriveSpace.${/^[a-z]:/i.test(root) ? root[0].toUpperCase() : root}`, time: at, data: [], errors: [] };
    try {
      const s = (options.statfs || fs.statfsSync)(dir);
      drive.data.push({ name: 'Free', type: 'System.Double', ...autoBytes(s.bavail * s.bsize) },
        { name: 'Used', type: 'System.Double', ...autoBytes((s.blocks - s.bfree) * s.bsize) });
    } catch (err) {
      drive.errors.push({ name: 'Free', code: err.code || '', text: err.message });
    }
    const beat = { source: 'Heartbeat.DG', time: at, data: [], errors: [] };
    if (heartbeatAt === null) beat.errors.push({ name: 'TimeSinceHeartbeat', code: '', text: 'No heartbeat has been received' });
    else beat.data.push({ name: 'TimeSinceHeartbeat', type: 'System.Double', value: ((at - heartbeatAt) / 1000).toFixed(1), units: 'Sec' });
    const utc = (t) => (t ? new Date(t).toISOString().replace('T', ' ').replace(/\.\d+Z$/, '') : '');
    const text = (name, value) => ({ name, type: 'System.String', value: String(value), units: '' });
    const db = {
      source: 'DbHealth.1', time: at, errors: [],
      data: [text('DbName', 'xmltv.xml'), text('Status', listings.status), text('PrevStatus', listings.previous),
        text('StatusChangeUTC', utc(listings.changedAt)), text('LastRestoreUTC', utc(listings.loadedAt)), text('UTCTime', utc(at))],
    };
    if (listings.error) db.errors.push({ name: 'Status', code: '', text: listings.error });
    reports.push(drive, beat, db);
    return reports;
  }

  const describe = (e) => {
    const [source, type, category, text, names] = EVENTS[e.code];
    return {
      at: e.at, source, code: e.code, type: TYPES[type], category: CATEGORIES[category],
      message: text.replace('%1', e.values[0] ?? ''),
      values: names.map((name, i) => ({ name, value: e.values[i] ?? '' })),
    };
  };

  function snapshot() {
    const live = Math.round(memoryKb());
    return {
      at: clock(), startedAt, health: health(),
      memory: { current: live, average: mem.samples ? Math.round(mem.sum / mem.samples) : live, peak: Math.max(mem.peak, live), log: memory.slice().reverse() },
      pulls: pulls.slice().reverse(),
      events: events.map(describe).reverse(),
      totals: [...totals].map(([code, t]) => ({ ...describe({ code, values: [], at: t.last }), count: t.count, message: EVENTS[code][3].replace(' %1', '') }))
        .sort((a, b) => b.count - a.count || a.code - b.code),
      video: { ...video }, shown: { ...shown, scenes: { ...shown.scenes } }, channels: listings.channels,
    };
  }

  /** Starts the timers. Returns a function that stops them. */
  function start() {
    log(8192);
    sampleMemory();
    let half = Math.floor((clock() + offset) / (30 * MINUTE));
    const timers = [
      setInterval(sampleMemory, MINUTE),
      setInterval(logMemory, 15 * MINUTE),
      setInterval(checkHeartbeat, 5000),
      setInterval(() => { // the grid moves on every half hour
        const next = Math.floor((clock() + offset) / (30 * MINUTE));
        if (next === half || listings.loadedAt === null) return;
        half = next;
        const count = gridPull();
        if (!count) setListings('Suspect', listings.error || 'There is no data to return.');
      }, 10000),
    ];
    for (const t of timers) if (t.unref) t.unref();
    return () => timers.forEach(clearInterval);
  }

  return { start, log, sampleMemory, logMemory, gridPull, loaded, received, videoMessage, videoStopped, heartbeat, checkHeartbeat, configChanged, sceneSwitch, health, snapshot };
}

module.exports = { createStats, plainAddress, stamp, autoBytes, EVENTS };
