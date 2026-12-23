'use strict';
// The user's own weather sponsors: images in custom/sponsors of the settings folder, uploaded on the
// remote page or copied there. The file name without its ending is the sponsor's name, and its id in
// config.json is "own:<name>".
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { writeAtomic } = require('./files');

const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const MAX = 100;
const folder = (dataDir) => path.join(dataDir, 'custom', 'sponsors');

/** A name that is safe as a file name on every system, or ''. */
const cleanName = (name) => String(name || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} &'!+,._-]/gu, ' ')
  .replace(/\s+/g, ' ').replace(/^[ .]+/, '').slice(0, 40).replace(/[ .]+$/, '');

/** [{ id, name, file, mime }], by name. */
function listOwn(dataDir) {
  let files = [];
  try { files = fs.readdirSync(folder(dataDir)); } catch { /* none yet */ }
  const own = new Map();
  for (const f of files.sort((a, b) => a.localeCompare(b))) {
    const ext = path.extname(f).slice(1).toLowerCase();
    const name = path.basename(f, path.extname(f));
    if (f.startsWith('.') || !Object.hasOwn(MIME, ext) || own.has(name)) continue;
    own.set(name, { id: `own:${name}`, name, file: path.join(folder(dataDir), f), mime: MIME[ext] });
  }
  return [...own.values()].slice(0, MAX);
}

/** Saves an image under a name, in place of the one that had it. Returns its id. */
function saveOwn(dataDir, wanted, ext, data) {
  const clean = cleanName(wanted);
  if (!clean) throw new Error('give the sponsor a name');
  const all = listOwn(dataDir);
  const old = all.find((o) => o.name.toLowerCase() === clean.toLowerCase());
  if (!old && all.length >= MAX) throw new Error(`there are ${MAX} sponsors already; remove one first`);
  const name = old ? old.name : clean;
  const file = path.join(folder(dataDir), `${name}.${ext}`);
  fs.mkdirSync(folder(dataDir), { recursive: true });
  writeAtomic(file, data);
  if (old && old.file !== file) fs.rmSync(old.file, { force: true });
  return `own:${name}`;
}

/** For the guide: with an address that changes when the file does. */
const forGuide = (dataDir) => listOwn(dataDir).map(({ id, file }) => ({
  id, url: `${pathToFileURL(file).href.replace(/'/g, '%27')}?v=${Math.round(fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs || 0)}`,
}));

module.exports = { listOwn, saveOwn, cleanName, forGuide };
