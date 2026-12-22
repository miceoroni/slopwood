'use strict';
const fs = require('fs');
const sax = require('sax');

/** "20261212203000 -0500" -> epoch ms. No zone means UTC, as the XMLTV DTD says. */
function parseTime(s) {
  const m = /^\s*(\d{4})(\d\d)(\d\d)(\d\d)?(\d\d)?(\d\d)?\s*(?:([+-])(\d\d):?(\d\d)|Z|UTC|GMT)?/.exec(s || '');
  if (!m) return NaN;
  const [, y, mo, d, h = 0, mi = 0, se = 0, sign, oh, om] = m;
  let t = Date.UTC(+y, mo - 1, +d, +h, +mi, +se);
  if (sign) t -= (sign === '-' ? -1 : 1) * (+oh * 60 + +om) * 60000;
  return t;
}

/** Work out the call letters and channel number from the usual XMLTV variants. */
function channelLabel(ch) {
  const names = ch.names.map((n) => n.trim()).filter(Boolean);
  const isNum = (n) => /^\d+([.\-]\d+)?$/.test(n);
  let number = ch.lcn || names.find(isNum) || '';
  let words = names.filter((n) => !isNum(n));
  // "11 KLJB" style display names
  for (const n of words) {
    const m = /^(\d+(?:[.\-]\d+)?)\s+(\S+)/.exec(n);
    if (m) {
      number = number || m[1];
      words = [m[2], ...words];
      break;
    }
  }
  const name = words.find((n) => n.length <= 7 && !/\s/.test(n)) || words[0] || ch.id;
  return { id: ch.id, name, number: String(number) };
}

/** "3.5/5" -> whole stars out of four, as the MovieScore art has them; null when it isn't "n/m". */
function starsOutOfFour(value) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/.exec(value || '');
  if (!m || !(+m[2] > 0)) return null;
  return Math.min(4, Math.round((+m[1] / +m[2]) * 4));
}

/** Whose rating it is: TV Guide's own (tvg), viewers' (v), or critics' (c, also when not named). */
function starSystem(system) {
  if (/tv ?guide|\btvg\b/i.test(system)) return 'tvg';
  if (/viewer|user|audience|people|imdb|tmdb|themoviedb/i.test(system)) return 'v';
  return 'c';
}

/** The channels of an XMLTV file, each with its programmes between `from` and `to`. */
const parseXmltv = async (file, from, to) => (await read(file, from, to)).channels;

/** How many channels and programmes a file has, without holding them all in memory. */
async function countXmltv(file) {
  const { channels, programmes } = await read(file, Infinity, -Infinity);
  return { channels: channels.length, programmes };
}

function read(file, from, to) {
  return new Promise((resolve, reject) => {
    const parser = sax.createStream(false, { trim: false, lowercase: true });
    const channels = new Map();
    const programmes = new Map();
    const later = new Map(); // channel -> start of its first programme after the window
    let channel = null;
    let prog = null;
    let text = '';
    let inRating = false;
    let stars = null; // the open <star-rating>'s system, or null
    let lang = '';
    let inCredits = false;
    let rootSeen = false;
    let total = 0;
    let errors = 0;

    parser.on('opentag', ({ name, attributes: a }) => {
      text = '';
      if (name === 'tv') rootSeen = true;
      else if (name === 'channel' && !prog) channel = { id: a.id, names: [], lcn: '' };
      else if (name === 'programme') {
        prog = {
          channel: a.channel, start: parseTime(a.start), stop: parseTime(a.stop),
          title: '', titleLang: '', shortTitle: '', stars: {}, subTitle: '', desc: '', year: '', rating: '', categories: [], actors: [], isNew: false, cc: false, hd: false,
        };
      } else if (name === 'rating') inRating = true;
      else if (name === 'star-rating') stars = a.system || '';
      else if (name === 'title') lang = a.lang || '';
      else if (name === 'new' && prog) prog.isNew = true;
      else if (name === 'subtitles' && prog) {
        if (/^(teletext|onscreen)?$/i.test(a.type || '')) prog.cc = true;
      }
      else if (name === 'credits') inCredits = true;
    });
    const addText = (t) => { text += t; };
    parser.on('text', addText);
    parser.on('cdata', addText);
    parser.on('closetag', (name) => {
      const v = text.trim().replace(/\s+/g, ' ');
      text = '';
      if (channel) {
        if (name === 'display-name') channel.names.push(v);
        else if (name === 'lcn') channel.lcn = v;
        else if (name === 'channel') { channels.set(channel.id, channel); channel = null; }
        return;
      }
      if (!prog) return;
      if (name === 'title') {
        if (!prog.title) { prog.title = v; prog.titleLang = lang; }
        // a further, shorter title in the same language: the guide's "short title"
        else if (v && lang === prog.titleLang && v.length < (prog.shortTitle || prog.title).length) prog.shortTitle = v;
      }
      else if (name === 'sub-title') prog.subTitle = prog.subTitle || v;
      else if (name === 'desc') prog.desc = prog.desc || v;
      else if (name === 'date') prog.year = v.slice(0, 4);
      else if (name === 'category') prog.categories.push(v);
      else if (name === 'quality' && /hd|uhd|1080|720|4k/i.test(v)) prog.hd = true;
      else if (name === 'actor' && inCredits) prog.actors.push(v);
      else if (name === 'credits') inCredits = false;
      else if (name === 'value' && stars !== null) {
        const n = starsOutOfFour(v);
        const key = starSystem(stars);
        if (n !== null && prog.stars[key] === undefined) prog.stars[key] = n;
      } else if (name === 'star-rating') stars = null;
      else if (name === 'value' && inRating) {
        if (!prog.rating) prog.rating = v;
        else if (/^(D|L|S|V|FV)+$/i.test(v)) prog.rating += ` ${v}`;
      }
      else if (name === 'rating') inRating = false;
      else if (name === 'programme') {
        if (Number.isFinite(prog.start)) {
          total++;
          if (!programmes.has(prog.channel)) programmes.set(prog.channel, []);
          // a two-week file is mostly outside the window; without a stop time it depends on the next one
          if (!Number.isFinite(prog.stop) || (prog.stop > from && prog.start < to)) programmes.get(prog.channel).push(prog);
          else if (prog.start >= to) later.set(prog.channel, Math.min(prog.start, later.get(prog.channel) ?? Infinity));
        }
        prog = null;
      }
    });
    parser.on('error', (err) => {
      // Stray "&" and friends are common in real feeds; keep going.
      if (!errors++) console.warn('xmltv:', err.message.split('\n')[0]);
      parser._parser.error = null;
      parser._parser.resume();
    });
    parser.on('end', () => {
      if (errors > 1) console.warn(`xmltv: and ${errors - 1} more mistakes like it`);
      if (!rootSeen) return reject(new Error('not an XMLTV file (no <tv> element)'));
      for (const id of programmes.keys()) {
        if (!channels.has(id)) channels.set(id, { id, names: [id], lcn: '' });
      }
      const out = [...channels.values()].map((ch) => {
        const list = (programmes.get(ch.id) || []).sort((x, y) => x.start - y.start);
        list.forEach((p, i) => {
          if (!Number.isFinite(p.stop)) {
            const next = Math.min(list[i + 1] ? list[i + 1].start : Infinity, later.get(ch.id) ?? Infinity);
            p.stop = Number.isFinite(next) ? next : p.start + 30 * 60000;
          }
          delete p.channel;
          delete p.titleLang;
        });
        return { ...channelLabel(ch), programmes: list.filter((p) => p.stop > from && p.start < to) };
      });
      // Numbered channels in numeric order; the rest keep file order, after them.
      const key = (c) => { const n = parseFloat(c.number.replace('-', '.')); return Number.isNaN(n) ? Infinity : n; };
      out.sort((x, y) => (key(x) === key(y) ? 0 : key(x) - key(y)));
      resolve({ channels: out, programmes: total });
    });
    fs.createReadStream(file, 'utf8').on('error', reject).pipe(parser);
  });
}

module.exports = { parseXmltv, countXmltv, starsOutOfFour, starSystem, parseTime, channelLabel };
