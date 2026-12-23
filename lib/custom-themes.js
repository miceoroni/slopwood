'use strict';
// Themes of the user's own: a folder each in custom/themes/, laid over one of the built-in themes. See
// docs/custom-themes.md. Whatever a theme leaves out comes from its base, and a mistake in one part
// leaves out only that part: it is reported in `problems`, which the remote page shows.
//
//   custom/themes/<id>/theme.json   { name, about, base, blackStyle, blueHeader, sizes, colors, fonts }
//   custom/themes/<id>/images/      replacements for files in assets/images, by the same name
//   custom/themes/<id>/theme.css    optional extra styles
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { readJson } = require('./files');

const BASES = ['silver', 'black', 'yellow', 'blue'];
const ID = /^[a-z0-9][a-z0-9 _-]{0,59}$/i;
const IMAGE = /\.(png|webp|jpe?g|gif)$/i;
const ART = path.join(__dirname, '..', 'assets', 'images');
// [lowest, highest]
const SIZES = {
  top: [0, 440], bottom: [60, 484], rowHeight: [24, 200], headerHeight: [16, 60], channelWidth: [80, 300], columnWidth: [100, 210],
};
const PARTS = ['listings', 'movies', 'sports', 'family', 'ppv', 'header', 'clock', 'channel', 'bars', 'messages', 'summaries', 'banners', 'weather'];
const COLOR = /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/deg]+\))$/i;

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const themesDir = (dataDir) => path.join(dataDir, 'custom', 'themes');

/** Address of a file for the guide's page. The time in it makes an edited file replace the cached one. */
function fileUrl(file) {
  return `${pathToFileURL(file).href.replace(/'/g, '%27')}?v=${Math.round(fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs || 0)}`;
}

/** The files in `dir` and its folders, as paths with / between. */
function walk(dir, prefix = '') {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${prefix}${e.name}/`) : [prefix + e.name]));
}

let known = null; // the built-in artwork's names; these don't change while the guide runs
const isArt = (name) => (known ||= new Set(walk(ART).map((f) => f.toLowerCase()))).has(name);

/** The ids (folder names) of the themes there are. */
function themeIds(dataDir) {
  let entries;
  try { entries = fs.readdirSync(themesDir(dataDir)); } catch { return []; }
  return entries.filter((id) => ID.test(id) && !BASES.includes(id.toLowerCase())
    && fs.statSync(path.join(themesDir(dataDir), id), { throwIfNoEntry: false })?.isDirectory()).sort();
}

function readSizes(raw, problem) {
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    const range = Object.hasOwn(SIZES, k) && SIZES[k];
    if (!range) problem(`sizes: there is no "${k}"`);
    else if (typeof v !== 'number' || v < range[0] || v > range[1]) problem(`sizes.${k} must be a number from ${range[0]} to ${range[1]}`);
    else out[k] = Math.round(v);
  }
  return out;
}

function readColors(raw, problem) {
  const out = {};
  const valid = (v) => typeof v === 'string' && COLOR.test(v.trim());
  for (const [part, v] of Object.entries(raw)) {
    if (part === 'background') {
      if (valid(v)) out.background = v.trim();
      else problem('colors.background is not a color');
      continue;
    }
    if (!PARTS.includes(part)) { problem(`colors: there is no "${part}"`); continue; }
    const given = isObject(v) ? v : { text: v };
    for (const [k, color] of Object.entries(given)) {
      if (!['text', 'shadow'].includes(k)) problem(`colors.${part}: there is no "${k}"`);
      else if (!valid(color)) problem(`colors.${part}.${k} is not a color`);
      else out[part] = { ...out[part], [k]: color.trim() };
    }
  }
  return out;
}

function readFonts(raw, dir, problem) {
  const out = {};
  for (const [part, v] of Object.entries(raw)) {
    if (!PARTS.includes(part)) { problem(`fonts: there is no "${part}"`); continue; }
    const { file, size } = isObject(v) ? v : { file: v };
    const full = path.resolve(dir, String(file || ''));
    if (!/\.(ttf|otf|woff2?)$/i.test(full) || !full.startsWith(dir + path.sep) || !fs.existsSync(full)) {
      problem(`fonts.${part}: no font file "${file || ''}" in the theme's folder`);
      continue;
    }
    out[part] = { url: fileUrl(full) };
    if (size === undefined) continue;
    if (typeof size === 'number' && size >= 8 && size <= 60) out[part].size = size;
    else problem(`fonts.${part}.size must be a number from 8 to 60`);
  }
  return out;
}

/** One theme, checked, or null when there is no such folder. */
function loadTheme(dataDir, id) {
  if (!themeIds(dataDir).includes(id)) return null;
  const dir = path.resolve(themesDir(dataDir), id);
  const problems = [];
  const problem = (text) => problems.push(text);
  let raw = {};
  try {
    raw = readJson(path.join(dir, 'theme.json'), {});
    if (!isObject(raw)) throw new Error('it should be one { ... } object');
  } catch (err) {
    problem(`theme.json was not used: ${err.message}`);
    raw = {};
  }
  const section = (k) => {
    if (raw[k] === undefined || isObject(raw[k])) return raw[k] || {};
    problem(`${k} should be a { ... } object`);
    return {};
  };
  const choice = (k, values) => {
    if (raw[k] === undefined || values.includes(raw[k])) return raw[k];
    problem(`${k} must be one of ${values.join(', ')}`);
    return undefined;
  };
  const text = (k) => (typeof raw[k] === 'string' ? raw[k].trim().slice(0, 80) : '');

  const cssFile = path.join(dir, 'theme.css');
  let css = null;
  try { css = fs.readFileSync(cssFile, 'utf8'); } catch (err) { if (err.code !== 'ENOENT') problem(`theme.css could not be read: ${err.message}`); }
  const images = {};
  for (const f of walk(path.join(dir, 'images'))) {
    if (!IMAGE.test(f)) continue;
    images[f.toLowerCase()] = fileUrl(path.join(dir, 'images', f));
    if (!isArt(f.toLowerCase()) && !(css || '').includes(f)) problem(`images/${f}: the guide has no image of that name to replace`);
  }
  return {
    id,
    name: text('name') || id,
    about: text('about'),
    base: choice('base', BASES) || 'silver',
    blackStyle: choice('blackStyle', ['gold', 'genre']),
    blueHeader: choice('blueHeader', ['times', 'nownext']),
    sizes: readSizes(section('sizes'), problem),
    colors: readColors(section('colors'), problem),
    fonts: readFonts(section('fonts'), dir, problem),
    images,
    css: css !== null ? fileUrl(cssFile) : null,
    problems,
  };
}

/** What the guide's page gets for config.theme: a custom theme runs as its base, with the rest in `custom`. */
function applyTheme(config, dataDir) {
  if (!config.theme || BASES.includes(config.theme)) return { config, custom: null };
  const custom = loadTheme(dataDir, config.theme);
  if (!custom) {
    console.warn(`theme: there is no "${config.theme}" in custom/themes; showing silver.`);
    return { config: { ...config, theme: 'silver' }, custom: null };
  }
  for (const p of custom.problems) console.warn(`theme ${custom.id}: ${p}`);
  const own = Object.fromEntries(['blackStyle', 'blueHeader'].filter((k) => custom[k]).map((k) => [k, custom[k]]));
  return { config: { ...config, ...own, theme: custom.base }, custom };
}

module.exports = { BASES, PARTS, themeIds, loadTheme, applyTheme };
