'use strict';
// Reading and replacing the guide's settings and listings files, on every platform.
const fs = require('fs');

/** JSON.parse for files people edit: Windows editors may put a byte order mark in front. */
const parseJson = (text) => JSON.parse(String(text).replace(/^\uFEFF/, ''));

/**
 * The file's contents, or `fallback` when there is no such file. A file that is there but can't be
 * read or parsed throws: taking it for empty would lose everything in it at the next save.
 */
function readJson(file, fallback) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
  return parseJson(text);
}

const BUSY = new Set(['EPERM', 'EACCES', 'EBUSY']);

/** Renames over an existing file. Windows refuses while a virus scanner or editor has it open: try for a second. */
function replaceFile(from, to, rename = fs.renameSync) {
  for (let tries = 1; ; tries++) {
    try {
      return rename(from, to);
    } catch (err) {
      if (!BUSY.has(err.code) || tries >= 20) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
}

/** Writes a file so that a reader never sees it half written. */
function writeAtomic(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, data);
    replaceFile(tmp, file);
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

/**
 * Calls changed(name) when one of the named files in `dir` changes. fs.watch reports it at once, but
 * not on network drives or Docker Desktop's shared folders, so the files are also looked at every
 * `pollMs`. Returns a function that stops it.
 */
function watchFiles(dir, names, changed, { pollMs = 5000, settleMs = 1500 } = {}) {
  const stamp = (name) => {
    try {
      const s = fs.statSync(`${dir}/${name}`);
      return `${s.mtimeMs} ${s.size}`;
    } catch { return ''; }
  };
  const seen = new Map(names.map((n) => [n, stamp(n)]));
  const timers = new Map();
  let watcher = null;
  // wait until the file has stopped changing, so one that is still being copied isn't read
  const settle = (name) => {
    clearTimeout(timers.get(name));
    timers.set(name, setTimeout(() => {
      timers.delete(name);
      const now = stamp(name);
      if (now !== seen.get(name)) { seen.set(name, now); return settle(name); }
      changed(name);
    }, settleMs));
  };
  const look = () => {
    for (const name of names) {
      const now = stamp(name);
      if (now !== seen.get(name)) { seen.set(name, now); settle(name); }
    }
  };
  try {
    watcher = fs.watch(dir, look); // the folder, not the file: most grabbers replace xmltv.xml rather than rewrite it
    watcher.on('error', (err) => { console.warn('watch:', err.message); watcher.close(); });
  } catch (err) {
    console.warn('watch:', err.message);
  }
  const poll = setInterval(look, pollMs);
  return () => {
    clearInterval(poll);
    for (const t of timers.values()) clearTimeout(t);
    if (watcher) watcher.close();
  };
}

module.exports = { parseJson, readJson, replaceFile, writeAtomic, watchFiles };
