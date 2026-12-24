'use strict';
/* global Layout, FieldClock, Swo, SwoScreens */
const IMG = '../assets/images/';
let custom = null; // a theme of the user's own (lib/custom-themes.js), laid over a built-in one
/** Address of an artwork file: the custom theme's own when it has one of that name. */
const artUrl = (file) => (custom && custom.images[file.toLowerCase()]) || IMG + file;
const ROW_HEIGHTS = { 2: 48, 3: 72, 4: 94, 5: 114, 6: 136 }; // the *_expanded_program artwork (silver)
/* global THEMES, clockTime, Occasions, CustomTheme, MiniGuide, MiniScreen */
let T = THEMES.silver;  // the active theme; set from config.theme at start
let VIEW = 220;         // height of the grid: header plus rows
let BAR = 24;           // height of the header and of every bar that can take its place

const $ = (id) => document.getElementById(id);
const screenEl = $('screen');
const track = $('track');

let config = { theme: 'silver', scrollMode: 'continuous', scrollSpeed: 22, pageSeconds: 7, aspect: 'native', message: '', footer: '', logo: 'network' };
let offsetMs = 0;
let data = { channels: [] };
let windowStart = 0;
let queue = [];   // [{item, el}] currently in the track
let pass = [];    // one trip through the lineup and the rows after it
let pos = 0;      // index in `pass` of the next row to append
let turn = 0;     // counts passes, to rotate the summaries
let scrollY = 0;
let above = 0;    // height of the rows dropped off the top since the track was last built
let pageAge = 0;
const lastShown = new Map(); // title -> when a summary last showed it, so summaries take turns
let shownCount = 0;
const MAX_SHOWN = 2000; // titles remembered; far more than two days of listings can show
let headerKey = '';   // which bar the header shows (see keyOf)
let weather = null;   // summary from lib/weather.js, or null when there is none to show
let fieldClock = null; // steps whole lines when scrollMode is "tulsa", else null
let holdUntil = 0;    // the scroll stands still until this time (performance.now())

// Scroll pauses, after the original's hold settings (grd_vw_*_hold_*, pause_time 3 s). Each rule
// is false, true (the default seconds) or a number of seconds. config.pauses overrides them.
const PAUSE_DEFAULTS = {
  seconds: 3,
  eachRow: false,      // hold_each_row: every listing row as it reaches the top
  everyRows: 0,        // pause after every N listing rows (0 = off), counted from the top of the lineup
  expandedRows: false, // hold_exp_movie / hold_exp_prog: taller movie and sports rows
  messages: false,     // hold_msg: your message blocks
  weather: true,       // grd_vw_oth_wthr_hold
  logo: true,          // grd_vw_logo_hold
  promo: 2,            // grd_vw_logo_sbe_hold, pause_time 2
  copyright: false,    // grd_vw_oth_cpy_hold
  // hold_hdr_chg: when the scene's tab takes over the header
  headerChange: {
    movies: true, specials: true, kids: true, ondemand: true, group: true,
    hotlistBanner: true, familyBanner: true, sportsBanner: true, tvguideBanner: true, moviePicks: true,
  },
  // hold_full_set: when the whole scene has come into view
  fullSet: {
    movies: true, specials: true, kids: true,
    hotlistBanner: true, familyBanner: true, sportsBanner: true, tvguideBanner: true, moviePicks: true,
  },
};
let P = PAUSE_DEFAULTS;
const seconds = (v, dflt = P.seconds) => (v === true ? dflt : typeof v === 'number' && v > 0 ? v : 0);
function hold(secs) {
  if (config.scrollMode === 'page' || secs <= 0) return;
  holdUntil = Math.max(holdUntil, performance.now() + secs * 1000);
}
// Rows that take over the header when they reach the top (and push the previous one out)
const STICKY = new Set(['timebar', 'banner', 'weather', 'tab']);
const TIMEBAR = { type: 'timebar' };
const keyOf = (item) => (item.type === 'tab' ? `tab|${item.color}|${item.text}` : item.type);
// Weather boxes, x positions from the Weather scene: CCImage and ForecastDay One/Two/Three
const WEATHER_BOXES = [297, 389, 479, 573];

const now = () => Date.now() + offsetMs;
const root0 = () => document.documentElement.style;
// config.disable: scenes switched off by name (summary keys, weather, messages, banner, logo,
// copyright, dateline). The time-slot bar always stays, so the header can hand back to the grid.
const off = (name) => (config.disable || []).includes(name);

/**
 * What goes between two fields of a template. The engine puts a sliver of its own (.gap0, narrower
 * than a space) before every field that follows text, but nothing after a badge; the field's own
 * leading space comes on top of that. Badges of one rating overlap by 3 pixels, as stored.
 */
function joint(before, after, lead) {
  if (!before || before.br || after.br) return '';
  if (before.badge) return lead && !after.badge ? ' ' : '';
  return el('span', `gap${lead}`, ' ');
}
const isRating = (part) => /^rating_white_/.test(part.badge || '');

/**
 * Appends template fields (see Layout.cellText and Layout.summaryText): strings, {badge}, {br},
 * {text, color, big} and {title, color}. `art` turns a badge's file name into a node, or null.
 */
function fillParts(target, parts, art) {
  let before = null;
  for (const part of parts) {
    const text = typeof part === 'string' ? part : part.text || part.title || '';
    const lead = part.badge ? T.badgeLead || 0 : text.length - text.trimStart().length;
    let node;
    if (part.br) node = el('br');
    else if (part.badge) {
      node = art(part.badge);
      if (!node) continue;
      if (before && isRating(before) && isRating(part)) node.classList.add('letters');
    } else {
      node = ink(text.trimStart(), part.title ? 'kidstitle' : part.big ? 'big' : typeof part === 'string' ? '' : 'run');
      if (part.color) node.style.color = part.color;
    }
    target.append(joint(before, part, lead), node);
    before = part;
  }
  return target;
}

/** A run of text as the engine drew it, through the flicker filter; badges beside it stay sharp. */
const ink = (text, className = '') => el('span', `ink ${className}`.trim(), text);

// Text that is centred, or whose block is: the original drew it on whole pixels, rounding down
const CENTRED = '.slot, .title, .ftext, .channel div, .chan, .echan, .tunein, .wxname, .wxtemp, #swo .line';
const MIDDLED = '.cell .lines, .summary .text, .message .text, .btext > div';

const measuring = document.createRange(); // one for all: every live range slows down changes to the page

/** Moves centred text that landed between two pixels back to the first one. */
function settle(node) {
  const scale = node.offsetWidth ? node.getBoundingClientRect().width / node.offsetWidth : 0;
  if (!scale) return;
  const left = (n) => n.getBoundingClientRect().left / scale;
  const part = (v) => { const f = v - Math.floor(v + 0.02); return f > 0.02 ? f : 0; };
  const range = measuring;
  const across = node.querySelectorAll(CENTRED);
  const shifts = [...across].map((n) => { range.selectNodeContents(n); return part(left(range) - left(node)); });
  range.setStart(document, 0); // let go of the row, which will be dropped
  range.collapse(true);
  // centred text moves by half its indent
  across.forEach((n, i) => { if (shifts[i]) n.style.textIndent = `${-2 * shifts[i]}px`; });
  const top = node.getBoundingClientRect().top;
  const down = node.querySelectorAll(MIDDLED);
  const drops = [...down].map((n) => part((n.getBoundingClientRect().top - top) / scale));
  down.forEach((n, i) => { if (drops[i]) { n.style.position = 'relative'; n.style.top = `${-drops[i]}px`; } });
}

/** Text in a bar that has its own art: wrapped so the flicker filter touches only the text. */
const barText = (className, text) => {
  const node = el('div', className);
  node.append(el('span', 'ftext', text));
  return node;
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function img(file, className) {
  const node = el('img', className);
  node.src = artUrl(file);
  node.alt = '';
  return node;
}

/** A rating/CC badge in the theme's art for this kind of cell; nothing when the theme has none. */
function badge(file, kind) {
  const art = T.images.badge(file, kind);
  return art ? img(art) : null;
}
const arrow = (side, kind) => (typeof T.images[side] === 'function' ? T.images[side](kind) : T.images[side]);

/** A time-slot bar as it scrolls through the grid; the header shows the same thing. */
function timebar() {
  const bar = el('div', 'timebar');
  bar.append(img(T.images.timebar, 'fill'), img(T.images.clock, 'corner'));
  for (let i = 0; i < Layout.SLOTS; i++) {
    // the satellite bar has "Now / Next / Later" baked in, so no times are drawn on it
    const label = el('span', 'slot', T.nowNext ? '' : (T.slotLabel || Layout.shortTime)(windowStart + i * Layout.SLOT));
    label.style.left = `${T.channelWidth + i * T.columnWidth}px`;
    bar.append(label);
  }
  return bar;
}

/** "You're watching ..." on the same tab, without the slot dividers. */
function banner() {
  const bar = el('div', 'timebar banner');
  bar.append(img(T.images.banner, 'fill'), img(T.images.clock, 'corner'),
    el('span', 'title', config.message));
  return bar;
}

/** The weather header: the city on a plain tab ("Weather Header Template"). */
function weatherBar() {
  const bar = el('div', 'timebar weatherbar');
  bar.append(img(T.images.weather, 'fill'), img(T.images.clock, 'corner'),
    el('span', 'title', T.weatherTitle || (weather ? weather.city : 'Local Weather')));
  return bar;
}

/** The weather panels to show, in turn: { file, top }, or { url, whole } for the user's own sponsors. */
function weatherArt() {
  const own = config.ownSponsors || [];
  return WeatherPanels.shown(config.weather, own.map((o) => o.id)).map((id) => WeatherPanels.PANELS[id] || own.find((o) => o.id === id));
}
const weatherFiles = () => [...new Set(['weather_bkg_tvgn.png', ...weatherArt().map((p) => p.file).filter(Boolean)])];
/** Loads the user's own sponsors that are in use, and finds out which are whole panels. */
const preloadOwnSponsors = () => Promise.all(weatherArt().filter((p) => p.url).map(async (p) => {
  p.image = new Image();
  p.image.src = p.url;
  await p.image.decode().catch(() => console.warn(`guide: the weather sponsor "${p.id.slice(4)}" can't be shown`));
  p.whole = WeatherPanels.isWhole(p.image.naturalWidth, p.image.naturalHeight || 1);
}));
let weatherTurn = 0; // sponsors take turns, one each time the weather comes by

/** The 72-line panel: "Today" with current conditions, then the next three days. */
function weatherPanel() {
  if (T.images.weatherIcon) return cellWeather();
  if (T.images.blueWeather) return blueWeather();
  const panel = el('div', 'weather');
  const panels = weatherArt();
  const { url, whole, file, top } = panels[weatherTurn++ % panels.length];
  if (whole) {
    panel.style.background = `url('${url}') 0 0 / 100% 100%`;
  } else {
    const base = url ? WeatherPanels.PANELS.network : { file, top };
    panel.style.backgroundImage = `url('${artUrl(base.file)}')`;
    panel.style.backgroundPositionY = `${-base.top}px`;
  }
  if (url && !whole) {
    const logo = el('div', 'wxsponsor');
    logo.style.backgroundImage = `url('${url}')`;
    panel.append(logo);
  }
  if (!weather) return panel;
  const temp = (t) => (t === null || t === undefined ? '' : String(t));
  const boxes = [
    { name: 'Today', icon: weather.current.icon, text: weather.current.temp === null ? 'N/A' : temp(weather.current.temp) },
    ...weather.days.map((d) => ({
      name: d.name,
      icon: d.icon,
      text: d.high !== null && d.low !== null ? `${d.high}/${d.low}` : temp(d.high ?? d.low),
    })),
  ];
  boxes.slice(0, 4).forEach((b, i) => {
    const box = el('div', 'wxbox');
    box.style.left = `${WEATHER_BOXES[i]}px`;
    box.append(el('div', 'wxname', b.name));
    if (b.icon) box.append(img(`${b.icon}_icon.png`, 'wxicon'));
    box.append(el('div', 'wxtemp', b.text));
    panel.append(box);
  });
  return panel;
}

/**
 * Yellow grid weather: the two-box weather cell (170 + 428 lines wide, 172 tall). Current
 * conditions with the big icon on the left; the next three days with the little icons on the right.
 */
function cellWeather() {
  // Gold "Weather" scene: WthrCell3_Sx6 at [25,34]; Current [75,43,255,200]; the days at
  // [275|405|535, 70, +130, 200]; the place name at [281,51,669,77]. Positions here are relative
  // to the panel, which starts under the 34-line header.
  const panel = el('div', 'weather cellweather');
  panel.style.backgroundImage = `url('${artUrl('wthrcell3_sx6.png')}')`;
  if (!weather) return panel;
  const temp = (t) => (t === null || t === undefined ? '' : String(t));
  const place = el('div', 'wxplace', weather.city || '');
  panel.append(place);
  const cur = el('div', 'wxnow');
  cur.append(el('div', 'wxname', 'Current'));
  if (weather.current.icon) cur.append(img(T.images.weatherIcon(weather.current.icon, false), 'wxbig'));
  cur.append(el('div', 'wxtemp', weather.current.temp === null ? 'N/A' : temp(weather.current.temp)));
  panel.append(cur);
  weather.days.slice(0, 3).forEach((d, i) => {
    const box = el('div', 'wxday');
    box.style.left = `${275 + i * 130}px`;
    box.append(el('div', 'wxname', d.name));
    if (d.icon) box.append(img(T.images.weatherIcon(d.icon, true), 'wxlittle'));
    box.append(el('div', 'wxtemp', d.high !== null && d.low !== null ? `${d.high}/${d.low}` : temp(d.high ?? d.low)));
    panel.append(box);
  });
  return panel;
}

/**
 * Blue grid weather: hg_weather_grid under the header, 120 lines. As recorded in Tampa in May 2004:
 * the day over each box, its icon (the *_hybrid set) in the box and the temperature under it, with
 * "3-Day Forecast" and the place to the left of the three days.
 */
function blueWeather() {
  const panel = el('div', 'weather blueweather');
  panel.style.backgroundImage = `url('${artUrl('hg_weather_grid.png')}')`;
  if (!weather) return panel;
  const box = (centre, name, icon, temp) => {
    const b = el('div', 'wxbox');
    b.style.left = `${centre - 50}px`;
    b.append(el('div', 'wxname', name));
    if (icon) b.append(img(`${icon}_hybrid.png`, 'wxicon'));
    b.append(el('div', 'wxtemp', temp));
    panel.append(b);
  };
  box(121, 'Today', weather.current.icon, String(weather.current.temp ?? ''));
  const where = el('div', 'wxplace');
  where.append(el('div', '', '3-Day Forecast'), el('div', '', weather.city || ''));
  panel.append(where);
  const hiLo = (d) => (d.high !== null && d.low !== null ? `${d.high}/${d.low}` : String(d.high ?? d.low ?? ''));
  weather.days.slice(0, 3).forEach((d, i) => box([396, 498, 603][i], d.name, d.icon, hiLo(d)));
  return panel;
}

/** A summary's header: its title (or, for sports, the channel and time) on a coloured tab. */
function tabBar(item) {
  const bar = el('div', `timebar weatherbar tab${item.copyright ? ' copyright' : ''}`);
  bar.append(img(T.images.tab(item.color), 'fill'), img(T.images.clock, 'corner'), el('span', 'title', item.text));
  return bar;
}

function bar(item) {
  if (item.type === 'banner') return banner();
  if (item.type === 'weather') return weatherBar();
  if (item.type === 'tab') return tabBar(item);
  return timebar();
}

function setHeader(item) {
  const key = keyOf(item);
  if (key === headerKey) return false;
  headerKey = key;
  $('header-bar').replaceChildren(bar(item));
  settle($('header-bar'));
  return true;
}

// Guide sizes: the grid acts in the original database, [top, bottom] in the 720x480 frame.
// The video window takes everything above the grid. (Frame lines past 480 are cut off.)
const GUIDES = {
  GRID240: [240, 460],           // the silver default (Channel OSG)
  GRID206: [206, 484],
  GRID268: [268, 460],
  GRID: [322, 484],              // Gold's "GRID" is [322, 448]; see guideRect
  GRID366: [366, 484],
  GRIDSCROLLING164: [322, 448],
  GRIDSCROLLING118: [366, 456],  // the black default (Gold)
  GRIDSCROLLING90: [394, 460],
  GRIDTRANSPARENT118: [366, 460],
  GRIDPAGING118: [366, 484],
  GRIDPAGING90: [394, 484],
  GRIDFULLSCROLL: [24, 484],
  GRIDOSM206: [206, 480],
};

/** config.guide: an act name ("GRID 206", "GRID SCROLLING90"...) or { "top": n, "bottom": n }. */
function guideRect(guide) {
  const mini = MiniGuide.look(guide);
  if (mini) return [mini.lines[0], 480];
  let themeDefault = [T.gridTop, T.gridTop + T.gridHeight];
  // the SWO screens had 264 lines, over the same silver grid
  if (config.topHalf.mode === 'swo' && T.gridTop === 240 && T.gridHeight === 220) themeDefault = [264, 480];
  let rect = themeDefault;
  if (guide && typeof guide === 'object') {
    rect = [Number(guide.top), Number(guide.bottom ?? 480)];
  } else if (guide) {
    const key = String(guide).toUpperCase().replace(/\s+/g, '');
    rect = key === 'GRID' && config.theme === 'black' ? [322, 448] : GUIDES[key];
    if (!rect) {
      console.warn(`guide: no guide size called "${guide}"; using the theme's own`);
      rect = themeDefault;
    }
  }
  const top = Math.min(440, Math.max(0, Math.round(rect[0]) || 0));
  const bottom = Math.min(480, Math.max(top + T.bar + 24, Math.round(rect[1]) || 480));
  return [top, bottom];
}

/** Listing row height: config.rows.channels[call letters/number], else config.rows.height, else the theme's. */
function rowHeightFor(channel) {
  const r = config.rows || {};
  const own = Object.entries(r.channels || {}).find(([k]) =>
    [channel.name, channel.number, channel.id].some((v) => String(v).toLowerCase() === String(k).toLowerCase()));
  const h = Number(own ? own[1] : r.height) || T.rowHeight;
  return Math.min(200, Math.max(24, Math.round(h)));
}

/** How many lines of programme text fit in a row of this height. */
const cellLine = () => T.cellLine || 20;
const linesFor = (h) => (T.expands ? Math.max(1, Math.floor((h - 8) / cellLine())) : Math.max(1, Math.floor((h - 2) / 17)));

function channelRow(channel) {
  const row = el('div', 'row');
  const box = el('div', 'channel');
  box.append(el('div', 'name', Layout.callLetters(channel.name)), el('div', 'number', channel.number));
  row.append(box);

  const built = Layout.cells(channel.programmes, windowStart).map((cell) => {
    const genre = T.expands ? Layout.genre(cell.programme) : '';
    const kind = T.cellGenre ? T.cellGenre(genre) : genre;
    // the pictures come one and two half hours wide; a wider cell keeps its text
    let special = T.specialCells ? Occasions.special(cell.programme, config.specialCells) : null;
    if (special && special.picture && cell.span > 2) special = null;
    const node = el('div', `cell${cell.before ? ' before' : ''}${cell.after ? ' after' : ''}${kind ? ` ${kind}` : ''}`);
    node.style.left = `${T.channelWidth + cell.col * T.columnWidth}px`;
    node.style.width = `${cell.span * T.columnWidth}px`;
    const text = el('div', 'text');
    const body = el('div', 'lines');
    text.append(body);
    const parts = T.cellText === 'gold' ? Layout.goldCellText(cell) : T.cellText === 'blue' ? Layout.blueCellText(cell) : T.expands ? Layout.cellText(cell) : Layout.plainCellText(cell);
    if (!special || !special.picture) fillParts(body, parts, (file) => badge(file, kind));
    node.append(text);
    const side = (name) => (special && special.season === 'christmas' ? `cells/christmas_${name}arrow.png` : arrow(name, kind));
    if (cell.before) node.append(img(side('left'), 'arrow left'));
    if (cell.after) node.append(img(side('right'), 'arrow right'));
    row.append(node);
    return { cell, kind, special, node, body };
  });
  return { row, built, box, channel };
}

/** The art of a special cell. The sets stop at different heights: a taller cell stretches their last one. */
const SEASON_LINES = { christmas: 7, halloween: 6, oscar: 7, shark: 2, finale: 2 };
function specialArt({ season, picture }, span, lines) {
  if (picture) return `cells/${picture}_${span}x2.png`;
  return `cells/${season}_${span}x${span === 3 ? Math.min(SEASON_LINES[season], lines) : 2}.png`;
}

/** Text has to be in the document before we know how many lines a full-width cell needs. */
function sizeRow({ row, built, box, channel }) {
  // Only genre programmes spanning the whole grid have "expanded" (taller) artwork.
  const expands = (c) => T.expands && c.kind !== '' && c.cell.span === Layout.SLOTS
    && (!T.expandKinds || T.expandKinds.includes(c.kind));
  const heights = T.rowHeights || ROW_HEIGHTS;
  const most = T.maxLines || 6;
  const base = rowHeightFor(channel);
  const baseLines = linesFor(base);
  let lines = 2;
  for (const c of built) {
    if (expands(c)) lines = Math.max(lines, Math.min(most, Math.round(c.body.scrollHeight / cellLine())));
  }
  const height = T.expands && lines > 2 ? Math.max(heights[lines], base) : base;
  row.style.height = `${height}px`;
  row.classList.toggle('custom', height !== T.rowHeight);
  // six wide letters can still be too much for the box: closer together (yellow), then five of them
  const name = box.firstChild;
  const tooWide = () => name.scrollWidth > name.clientWidth;
  name.classList.toggle('tight', tooWide());
  if (tooWide()) name.textContent = name.textContent.slice(0, 5);
  if (T.expands && height < 44) {
    box.classList.add('short');
    box.firstChild.textContent = `${Layout.callLetters(channel.name)} ${channel.number}`.trim();
  }
  for (const c of built) {
    const tall = expands(c);
    c.node.classList.toggle('expanded', tall && lines > 2);
    const art = c.special ? specialArt(c.special, c.cell.span, tall ? lines : 2) : T.images.cell(c.kind, c.cell.span, lines, tall);
    c.node.style.backgroundImage = `url('${artUrl(art)}')`;
    c.body.style.maxHeight = T.expands
      ? `${(tall ? Math.max(lines, baseLines) : baseLines) * cellLine()}px`
      : `${baseLines * 17}px`;
  }
}

/** A message block takes the art for its number of lines; longer text is cut off. */
function sizeMessage(node) {
  const text = node.firstChild;
  const lines = Math.min(T.messageHeights.length, Math.max(1, Math.round(text.scrollHeight / T.messageLine)));
  node.style.height = `${T.messageHeights[lines - 1]}px`;
  node.style.backgroundImage = `url('${artUrl(T.images.message(lines))}')`;
  text.style.maxHeight = `${lines * T.messageLine}px`;
}

/** One summary entry; see Layout.summaryText for its fields. */
function summaryRow(item) {
  const node = el('div', `summary ${item.kind}`);
  const text = el('div', 'text');
  const words = item.kind === 'source' ? T.sourceText || 'source' : item.kind;
  const art = T.images.summaryBadge ? (file) => img(T.images.summaryBadge(file))
    : (file) => badge(file, Layout.genre(item.entry.programme) || 'plain');
  fillParts(text, Layout.summaryText(words, item.entry, T.plainSummaries || !T.expands, now()), art);
  node.append(text);
  return node;
}

function sizeSummary(node, item) {
  const text = node.firstChild;
  if (T.fixedSummaries !== false && (item.kind === 'kids' || item.kind === 'hotlist')) { // fixed 100-line art
    node.style.height = '100px';
    node.style.backgroundImage = item.kind === 'kids'
      ? `url('${artUrl(`ng_family_${Layout.kidsAge(item.entry.programme)}_summary_sx1.png`)}')`
      : `url('${artUrl('ng_sbs_summary_sx1.png')}')`;
    return;
  }
  const heights = T.summaryHeights || T.messageHeights;
  const line = T.summaryLine || T.messageLine;
  const lines = Math.min(heights.length, Math.max(1, Math.round(text.scrollHeight / line)));
  node.style.height = `${heights[lines - 1]}px`;
  node.style.backgroundImage = `url('${artUrl(T.images.summary(item.kind, item.entry.programme, lines))}')`;
  text.style.maxHeight = `${lines * line}px`;
}

// The stored grd_vw_*_title_bar_text settings, except specials (theirs reads "Big Events on This
// Month", with a word missing) and sports (the header text of the SportsStop scene).
const SUMMARY_TITLES = {
  movies: 'Movies Coming Up on Digital Cable', sports: 'Sports Stop', kids: 'FAMILY FAVES', hdtv: 'HDTV Summary', hotlist: 'HOT List',
  plex: 'Premium Movies', ppv: 'Summary of Digital PPV', specials: 'Specials', ondemand: 'Available ON DEMAND', moviePicks: 'Movie Picks',
  // the banner tabs below are the literal header texts stored in the database
  hotlistBanner: 'HOT List', familyBanner: 'FAMILY FAVES', sportsBanner: 'SPORTS STOP', tvguideBanner: 'TV Guide Network',
  promo: 'Visit us online at www.tvgn.tv', espanol: 'Programación en Español',
};
const SUMMARY_COLORS = {
  movies: 'purple', sports: 'green', kids: 'family', hdtv: 'grey', hotlist: 'hotlist', plex: 'purple', ppv: 'purple',
  specials: 'purple', ondemand: 'purple', hotlistBanner: 'hotlist', familyBanner: 'family', sportsBanner: 'green',
  moviePicks: 'purple', source: 'purple', tvguideBanner: 'red', events: 'olympics', group: 'sponsored', promo: 'red',
};
const DEFAULT_SCENES = ['movies', 'hotlistBanner', 'sports', 'familyBanner', 'kids', 'moviePicks', 'sportsBanner', 'hotlist', 'plex',
  'tvguideBanner', 'ppv', 'source', 'specials', 'ondemand', 'group', 'events', 'espanol'];
const TVGS_SHOWS = ['25things', 'bitesize', 'closeup', 'fashionteam', 'flicks', 'hollywoodonset', 'idolchat', 'infanity',
  'lookalike', 'opencall', 'readysetchange', 'realitychat', 'seeingstars', 'squareoff', 'starsfirstjob', 'sushitv',
  'the411', 'trapped', 'tvcandy', 'tvguidespecials', 'tvwatercooler', 'watchthis', 'whatsondvd'];
const FAMILY_ART = { pre: 'preschool', kids: 'kids', tween: 'tweens', teen: 'teens', fam: 'family' };

let sourceTurn = 0; // which of summaries.source is next

/** The rows of one scene (summary or banner), or none when it has nothing to show. */
function summaryItems(kind) {
  const opts = config.summaries || {};
  const title = (opts.titles || {})[kind] || (T.titles || {})[kind] || SUMMARY_TITLES[kind];
  const color = SUMMARY_COLORS[kind];
  const tab = (text = title) => ({ type: 'tab', color, text });
  const entries = (k, max) => Layout.summaryEntries(k, data.channels, windowStart, max, { ...opts, lastShown });
  const rows = (k) => (e) => ({ type: 'summary', kind: k, entry: e });
  // Spotlight banners: the scene's title picture, then a banner for each of up to five programmes
  const most = Math.min(5, Math.max(1, Math.round(Number(opts.banners) || 5)));
  const spots = (k, header, height, file) => {
    const list = entries(kind, most);
    return list.length ? [tab(), { type: 'summary-bar', file: header, height },
      ...list.map((entry) => ({ type: 'banner-scene', kind: k, entry, file: file(entry.programme), height }))] : [];
  };

  switch (kind) {
    case 'sports': {
      // Digital Sports Summary: a title bar, then each event under its own "ESPN 26 at 8:00p" tab
      const list = entries('sports');
      if (!list.length) return [];
      const tb = T.images.titleBar || { file: 'ng_green_header_text_sx1.png', height: 32 };
      return [{ type: 'summary-bar', file: tb.file, height: tb.height, text: title },
        ...list.flatMap((e) => [
          tab(`${Layout.callLetters(e.channel.name)} ${e.channel.number} at ${Layout.shortTime(e.programme.start)}`.replace(/\s+/g, ' ')),
          rows('sports')(e)])];
    }
    case 'kids':
    case 'hotlist': {
      if (T.fixedSummaries === false) {
        const list = entries(kind);
        return list.length ? [tab(), ...list.map(rows(kind))] : [];
      }
      const list = entries(kind);
      if (!list.length) return [];
      // their banners carry their own text ("Our picks for family viewing", "Here's what's hot on TV tonight")
      const file = kind === 'kids' ? 'ng_family_header_text_sx1.png' : 'ng_hotlist_header_text_sx1.png';
      return [tab(), { type: 'summary-bar', file, height: 100 }, ...list.map(rows(kind))];
    }
    case 'ondemand': {
      const titles = (opts.onDemand || []).slice(0, 6);
      return titles.length ? [tab(), { type: 'ondemand', titles }] : [];
    }
    case 'hotlistBanner':
      return spots('hotlist', 'grd_hl_hdr_banner.png', 100, () => 'grd_hl_bkg.png');
    case 'familyBanner':
      return spots('family', 'grd_ff_hdr_banner.png', 100, (p) => `grd_ff_bkg_${FAMILY_ART[Layout.kidsAge(p)]}.png`);
    case 'moviePicks':
      return spots('moviepicks', 'grd_mp_hdr_banner.png', 100, () => 'grd_mp_bkg.png');
    case 'sportsBanner':
      return spots('sports', 'grd_sps_hdr_banner.png', 70, (p) => `grd_sps_bkg_${Layout.sportsArt(p)}.png`);
    case 'source': {
      // one channel a turn; channels with nothing coming up are passed over
      const channels = Array.isArray(opts.source) ? opts.source : [];
      for (let i = 0; i < channels.length; i++) {
        const list = Layout.sourceEntries(data.channels, channels[(sourceTurn + i) % channels.length], now());
        if (!list.length) continue;
        const { name, number } = list[0].channel;
        return [{ ...tab(`${Layout.callLetters(name)}${number ? ` on channel ${number}` : ''}`), source: sourceTurn + i + 1 }, ...list.map(rows('source'))];
      }
      return [];
    }
    case 'tvguideBanner': {
      if (!opts.tvguideChannel) return [];
      const e = Layout.bannerShow(data.channels, opts.tvguideChannel, now());
      if (!e) return [];
      const key = e.programme.title.toLowerCase().replace(/[^a-z0-9]/g, '');
      const show = TVGS_SHOWS.find((k) => key.includes(k) || k.includes(key));
      return [tab(), { type: 'banner-scene', kind: 'tvguide', entry: e, file: `grd_tvgs_bkg_${show || 'tvgn'}.png`, height: 100 }];
    }
    case 'group': {
      const g = opts.group || {};
      const airings = Layout.showAirings(data.channels, g.show, now());
      return airings.length ? [tab(g.title || g.show), { type: 'group', airings }] : [];
    }
    case 'events': {
      const ev = opts.events;
      if (!ev || !Array.isArray(ev.events) || !ev.events.length) return [];
      const until = ev.until ? Date.parse(ev.until) : Infinity;
      if (now() >= until) return [];
      return [tab(ev.title || 'Events'), { type: 'events', ev }];
    }
    case 'espanol': {
      const sn = opts.espanol || {};
      const want = (sn.channels || []).map(String);
      const list = data.channels.filter((c) => want.some((w) => [c.name, c.number, c.id].some((v) => String(v).toLowerCase() === w.toLowerCase())));
      const tb = T.images.titleBar || { file: 'ng_grey_header_text_sx1.png', height: 32 };
      return list.length ? [{ type: 'summary-bar', file: tb.file, height: tb.height, text: title },
        ...list.map((channel) => ({ type: 'channel', channel }))] : [];
    }
    default: {
      const list = entries(kind);
      if (!list.length) return [];
      return [tab(), ...list.map(rows(kind))];
    }
  }
}

/** HOT List / FAMILY FAVES / Movie Picks / SPORTS STOP / TV Guide banners: "Ch 26" bottom left, text from x=190. */
function bannerScene(item) {
  const node = el('div', `bannerscene ${item.kind}`);
  node.style.height = `${item.height}px`;
  node.style.backgroundImage = `url('${artUrl(item.file)}')`;
  node.append(el('div', 'chan', `Ch ${item.entry.channel.number || Layout.callLetters(item.entry.channel.name)}`));
  const text = el('div', 'btext');
  text.append(fillParts(el('div'), Layout.bannerText(item.kind, item.entry), (file) => badge(file, 'plain')));
  node.append(text);
  return node;
}

/** Sponsored Group: three airings, "Sun 8:00p Ch.17 HBO Name", from x=148 to 670. */
function groupScene(item) {
  const node = el('div', 'groupscene');
  const text = el('div', 'gtext');
  item.airings.forEach((a, i) => {
    if (i) text.append(el('br'));
    const d = new Date(a.programme.start);
    const day = d.toLocaleDateString('en-US', { weekday: 'short' });
    text.append(`${day} ${Layout.shortTime(a.programme.start)} Ch.${a.channel.number} ${Layout.callLetters(a.channel.name)} ${a.programme.title}`);
  });
  node.append(text);
  return node;
}

/** Banner Summary (Olympics style): logo, channel, "EVENTS FROM ...", two columns of events. */
function eventsScene({ ev }) {
  const node = el('div', 'eventsscene');
  node.style.backgroundImage = `url('${artUrl(ev.background || 'win_olymp_events.png')}')`;
  if (ev.logo) node.append(img(ev.logo, 'elogo'));
  if (ev.channel) node.append(el('div', 'echan', ev.channel));
  const time = (v) => Layout.shortTime(Date.parse(v)).toUpperCase();
  if (ev.from) node.append(el('div', 'esched', `EVENTS FROM ${time(ev.from)}${ev.until ? ` - ${time(ev.until)}` : ''}`));
  const cols = [el('div', 'ecol one'), el('div', 'ecol two')];
  ev.events.slice(0, 6).forEach((e, i) => {
    const col = cols[i % 2];
    if (col.childNodes.length) col.append(el('br'));
    col.append(String(e));
  });
  node.append(...cols);
  return node;
}

/** SBE Promo: a 72-line graphic, with the tune-in channel at x=78-238 when given. */
function promoScene({ promo }) {
  const node = el('div', 'promoscene');
  node.style.backgroundImage = `url('${artUrl(promo.image)}')`;
  if (promo.channel) node.append(el('div', 'tunein', promo.channel));
  return node;
}

/** Movie Summary ("On Demand"): up to six titles, one per line, with year and rating. */
function onDemandRow({ titles }) {
  const node = el('div', 'summary ondemand');
  const text = el('div', 'text');
  titles.forEach((t, i) => {
    const m = typeof t === 'string' ? { title: t } : t;
    if (i) text.append(el('br'));
    text.append(ink(`"${m.title}"${m.year ? ` (${m.year})` : ''}`), ' ');
    const [r] = Layout.ratingAssets(m.rating);
    if (r) text.append(badge(r, 'plain') || '');
  });
  node.append(text);
  return node;
}

function sizeOnDemand(node) {
  const text = node.firstChild;
  const lines = Math.min(6, Math.max(1, Math.round(text.scrollHeight / T.messageLine)));
  node.style.height = `${T.messageHeights[lines - 1]}px`;
  node.style.backgroundImage = `url('${artUrl(`ng_vod_summary_sx${lines}.png`)}')`;
}

const broken = new Set(); // scenes already warned about

/** The summaries for this pass: `perPass` of them, taking turns, skipping empty ones. */
function summaries() {
  const opts = config.summaries || {};
  const show = (opts.show || DEFAULT_SCENES).filter((k) => T.summaries.includes(k) && !off(k));
  const per = Math.max(0, opts.perPass ?? 1);
  const out = [];
  let used = 0;
  for (let i = 0; i < show.length && used < per; i++) {
    const kind = show[(turn * per + i) % show.length];
    let rows = [];
    try {
      rows = summaryItems(kind);
    } catch (err) { // a mistake in its settings (a bad summaries.premium, say) costs only this scene
      if (!broken.has(kind)) console.warn(`summaries: ${kind} left out: ${err.message}`);
      broken.add(kind);
    }
    if (rows.length) {
      rows.forEach((r) => { r.scene = kind; });
      rows[rows.length - 1].endOf = kind; // for the "full set" pause
      out.push(...rows);
      used++;
    }
  }
  return out;
}

/**
 * SBE Promo, the website promo: the station break of the themes that have it, in place of the
 * "You're watching" bar and the logo. The original's schedules (grd_grid_schedule_detail) play it on
 * every trip, after the summaries and before the copyright line; several promos take turns. A cable
 * company's or uploaded logo takes the promo picture's place, unless there are promos of the user's own.
 */
function stationPromo() {
  if (!T.promo || off('promo')) return [];
  const opts = config.summaries || {};
  const own = opts.promos && opts.promos.length;
  const promos = own ? opts.promos
    : [{ image: config.logo === 'pop' ? 'promo_pop.png' : 'promo_tvgn.png' }];
  const text = (opts.titles || {}).promo || SUMMARY_TITLES.promo;
  const chosenLogo = !own && !off('logo') && (config.logo === 'cable' || (config.logo === 'custom' && config.logoUrl));
  return [{ type: 'tab', color: SUMMARY_COLORS.promo, text, scene: 'promo' },
    { ...(chosenLogo ? { type: 'logo' } : { type: 'promo', promo: promos[turn % promos.length] }), scene: 'promo', endOf: 'promo' }];
}

// The copyright line when `footer` is empty. Pop's is the one stored in the original's settings; the TV Guide
// one is its stored Spanish line ("Derechos Reservados (c) @year TV Guide Networks, Inc.") in English.
const COPYRIGHT = { pop: 'Copyright © @year  Pop Media Networks, LLC', network: 'Copyright © @year TV Guide Networks, Inc.' };

/** One full trip through the lineup, then summaries, weather and the station break. */
function buildPass() {
  if (data.error) return [{ type: 'message', text: data.error }];
  const list = Layout.lineup(data.channels, off('messages') ? [] : data.messages, now())
    .map((item) => (item.type === 'channel' ? { ...item } : item)); // own copies: row numbers below
  let row = 0;
  for (const item of list) if (item.type === 'channel') item.row = ++row;
  list.push(...summaries());
  if (weather && !off('weather')) list.push({ type: 'weather' }, { type: 'weather-panel' });
  const promo = stationPromo();
  list.push(...promo);
  if (config.scrollMode === 'page') return list;
  const footer = !off('copyright') && (config.footer || COPYRIGHT[config.logo === 'pop' ? 'pop' : 'network']).replace(/@year/g, new Date(now()).getFullYear());
  if (footer && !T.copyrightTab) list.push({ type: 'footer', text: footer });
  if (!promo.length && config.message && !off('banner')) list.push({ type: 'banner' });
  if (footer && T.copyrightTab) list.push({ type: 'tab', color: 'red', text: footer, copyright: true });
  // an uploaded logo, Pop's and the cable companies' show in every theme (Gold had no logo panel of its own); "none" leaves it out
  const customLogo = config.logo === 'custom' && config.logoUrl;
  if (!promo.length && (T.logo || customLogo || ['pop', 'cable'].includes(config.logo)) && config.logo !== 'none' && !off('logo')) list.push({ type: 'logo' });
  list.push({ type: 'timebar' });
  if (!off('dateline')) list.push({ type: 'dateline' });
  return list;
}

// What has been shown since the last report to the main process, for the /stats pages.
const STATION_BREAK = { weather: 'weather', banner: 'banner', logo: 'logo', dateline: 'dateline' };
const freshCounts = () => ({ passes: 0, channels: 0, messages: 0, scenes: {} });
let counts = freshCounts();
let recounting = false; // redraw() puts back rows that have been counted already
let countedScene = '';
function count(item) {
  const scene = item.scene || (item.copyright || item.type === 'footer' ? 'copyright' : STATION_BREAK[item.type]) || '';
  const again = item.counted || recounting || (item.scene && scene === countedScene);
  if (item.type !== 'weather-panel') countedScene = scene;
  if (again) return;
  item.counted = true;
  if (item.type === 'channel' && !scene) counts.channels++;
  if (item.type === 'message' && !data.error) counts.messages++;
  if (scene) counts.scenes[scene] = (counts.scenes[scene] || 0) + 1;
}
function report() {
  window.guide.report(counts);
  counts = freshCounts();
}

function peekItem() {
  if (pos >= pass.length) { counts.passes++; turn++; pass = buildPass(); pos = 0; }
  return pass[pos];
}

function nextItem() {
  const item = peekItem();
  pos++;
  return item;
}

function append(item) {
  let node;
  let pending;
  count(item);
  if (item.entry) {
    const key = Layout.titleKey(item.entry.programme);
    lastShown.delete(key); // so that the first key is always the one shown longest ago
    lastShown.set(key, ++shownCount);
    if (lastShown.size > MAX_SHOWN) lastShown.delete(lastShown.keys().next().value);
  }
  if (item.source) sourceTurn = item.source;
  if (item.type === 'channel') {
    pending = channelRow(item.channel);
    node = pending.row;
  } else if (STICKY.has(item.type)) node = bar(item);
  else if (item.type === 'weather-panel') node = weatherPanel();
  else if (item.type === 'summary') node = summaryRow(item);
  else if (item.type === 'summary-bar') {
    node = barText('summarybar', item.text || '');
    node.style.height = `${item.height}px`;
    node.style.backgroundImage = `url('${artUrl(item.file)}')`;
  } else if (item.type === 'banner-scene') node = bannerScene(item);
  else if (item.type === 'group') node = groupScene(item);
  else if (item.type === 'events') node = eventsScene(item);
  else if (item.type === 'promo') node = promoScene(item);
  else if (item.type === 'ondemand') node = onDemandRow(item);
  else if (item.type === 'logo' && config.logo === 'custom' && config.logoUrl) {
    // uploaded logo: centred in the theme's logo panel height, scaled down to fit
    node = el('div', 'logo custom');
    node.style.height = `${T.logoHeight || 116}px`;
    if (T.images.logoPanel) node.style.backgroundImage = `url('${artUrl(T.images.logoPanel)}')`;
    const pic = img('');
    pic.src = config.logoUrl;
    node.append(pic);
  } else if (item.type === 'logo' && T.images.logo && config.logo !== 'cable') {
    node = el('div', 'logo');
    node.style.height = `${T.images.logo.height}px`;
    node.style.background = `url('${artUrl(T.images.logo.file)}')`;
  } else if (item.type === 'logo' && config.logo === 'cable') {
    node = el('div', 'logo cable');
    node.append(img(`cobrand/${config.cableCompany}.webp`));
  } else if (item.type === 'logo') node = el('div', `logo ${config.logo === 'pop' ? 'pop' : 'network'}`);
  else if (item.type === 'dateline') {
    const date = new Date(windowStart).toLocaleDateString('en-US',
      { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    node = barText('bar dateline', date.replace(/^(\w+),/, '$1'));
  } else if (item.type === 'message') {
    node = el('div', 'message');
    node.append(el('div', 'text', item.text));
  } else node = barText('bar footer', item.text);
  track.append(node);
  if (pending) sizeRow(pending);
  if (item.type === 'message') sizeMessage(node);
  if (item.type === 'summary') sizeSummary(node, item);
  if (item.type === 'ondemand') sizeOnDemand(node);
  settle(node);
  queue.push({ item, el: node, height: node.offsetHeight });
}

function clearTrack() {
  track.textContent = '';
  track.style.paddingTop = '';
  above = 0;
}

/**
 * Takes the top row out and leaves a gap of its height. If the rows below moved up instead, the
 * browser would draw them all again: a stall, and text that lands a pixel higher or lower than before.
 * The gap goes when the track is rebuilt, at least every half hour.
 */
function dropRow() {
  const { el: node, height } = queue.shift();
  node.remove();
  above += height;
  track.style.paddingTop = `${above}px`;
  scrollY -= height;
}

/** Keep just enough rows in the track to cover the viewport. */
function fill() {
  while (track.offsetHeight - above + BAR - scrollY < VIEW + 140) append(nextItem());
}

/**
 * Page mode: a bar at the start of a page becomes its header; rows follow until the page is
 * full (at most pageRows channels), the next bar comes up, or the pass ends.
 */
function showPage() {
  clearTrack();
  queue = [];
  scrollY = 0;
  pageAge = 0;
  const first = peekItem();
  if (STICKY.has(first.type)) { count(first); setHeader(nextItem()); }
  else if (first.type === 'channel') setHeader(TIMEBAR);
  else if (first.type === 'summary-bar' && pass[pos + 1] && STICKY.has(pass[pos + 1].type)) {
    // sports: the title bar and the first event share a page, under that event's tab
    setHeader(pass[pos + 1]);
    append(nextItem());
    pos++;
  }
  let rows = 0;
  while (pos < pass.length) {
    const item = pass[pos];
    if (STICKY.has(item.type)) break;
    if (item.type === 'summary-bar' && queue.length) break; // a summary's title bar starts a page
    const counted = item.type === 'channel' || item.type === 'message';
    const perPage = (config.rows || {}).height ? Math.max(1, Math.floor((VIEW - BAR) / rowHeightFor({}))) : T.pageRows;
    if (counted && rows >= perPage) break;
    append(item);
    if (queue.length > 1 && track.offsetHeight > VIEW - BAR) { queue.pop().el.remove(); break; }
    pos++;
    if (counted) rows++;
  }
  place();
}

/** Re-draw what is on screen in place (new half hour, or new data). */
function redraw() {
  recounting = queue.length > 0;
  drawAgain();
  recounting = false;
}

function drawAgain() {
  const shown = queue.map((q) => q.item);
  headerKey = '';
  setHeader(TIMEBAR); // the rebuilt track starts on a channel, under the time slots
  updateClock();
  pass = buildPass();
  const firstId = (shown.find((i) => i.channel) || {}).channel?.id;
  pos = Math.max(0, pass.findIndex((i) => i.channel && i.channel.id === firstId));
  if (data.error || config.scrollMode === 'page') return showPage();
  const keep = scrollY;
  clearTrack();
  queue = [];
  scrollY = 0;
  fill();
  scrollY = queue.length ? Math.min(keep, queue[0].height + BAR - 1) : 0;
  place();
}

/**
 * The track starts under the header, so a row's top on screen is BAR + its offset - scrollY.
 * A red bar that reaches the top takes over the header; the one after it pushes the header's
 * red part up as it arrives. The clock box never moves.
 */
function place() {
  track.style.transform = `translateY(${BAR - above - scrollY}px)`;
  let top = BAR - scrollY;
  let push = 0;
  let pushing = false;
  for (const q of queue) {
    const sticky = STICKY.has(q.item.type);
    if (sticky && !pushing) {
      if (top <= 0) {
        if (setHeader(q.item)) onHeaderChange(q.item);
      } else {
        push = Math.min(0, top - BAR);
        pushing = true;
      }
    }
    // a row "reaches the top" when it is the first one under the header
    if (!sticky && !q.reached && top <= BAR) { q.reached = true; onRowAtTop(q); }
    if (q.item.endOf && !q.whole && top + q.height <= VIEW) {
      q.whole = true;
      hold(seconds((P.fullSet || {})[q.item.endOf]));
    }
    top += q.height;
  }
  $('header-bar').style.transform = `translateY(${push}px)`;
}

function onHeaderChange(item) {
  if (item.type === 'weather') hold(seconds(P.weather));
  else if (item.copyright) hold(seconds(P.copyright));
  else if (item.scene === 'promo') hold(seconds(P.promo, 2));
  else if (item.scene) hold(seconds((P.headerChange || {})[item.scene]));
}

function onRowAtTop(q) {
  const t = q.item.type;
  if (t === 'channel') {
    // pauses.everyRows: the row's place in the lineup is set when the pass is built
    const n = Math.floor(Number(P.everyRows) || 0);
    if (n > 0 && q.item.row % n === 0) hold(seconds(true));
    hold(Math.max(seconds(P.eachRow), q.el.querySelector('.expanded') ? seconds(P.expandedRows) : 0));
  } else if (t === 'message') hold(seconds(P.messages));
  else if (t === 'logo') hold(seconds(P.logo));
  else if (t === 'footer') hold(seconds(P.copyright));
}

function updateClock() {
  $('clock').textContent = T.clock(now());
}

function tick() {
  updateClock();
  const start = Layout.windowStart(now());
  if (start !== windowStart) {
    windowStart = start;
    redraw();
  }
}

let last;
let frameError = '';
function frame(time) {
  requestAnimationFrame(frame); // first: a mistake in one row must not stop the guide for good
  try {
    step(time);
  } catch (err) {
    if (err.message !== frameError) console.error('guide:', err);
    frameError = err.message;
  }
}

function step(time) {
  // Cap the step so a minimised window doesn't leap ahead when restored.
  const dt = Math.min(0.1, (time - (last ?? time)) / 1000);
  last = time;
  if (!data.error) {
    if (config.scrollMode === 'page') {
      pageAge += dt;
      if (pageAge >= config.pageSeconds) showPage();
    } else if (queue.length && time < holdUntil) {
      if (fieldClock) fieldClock.reset();
    } else if (queue.length) {
      const move = fieldClock ? fieldClock.advance(dt) : config.scrollSpeed * dt;
      if (!move) return;
      scrollY += move;
      place(); // first, so a red bar can claim the header before its row is dropped
      while (queue.length && scrollY >= queue[0].height + BAR) {
        dropRow();
      }
      fill();
      place();
    }
  }
}

/** native: the 720x480 frame pixel for pixel. tv: the same frame squeezed to 4:3, as on an SD set. */
function fit() {
  const width = config.aspect === 'tv' ? 640 : 720;
  let scale = Math.min(innerWidth / width, innerHeight / 480);
  // A window a few pixels too large would blur everything by stretching it 1% or less: leave an edge.
  const whole = Math.floor(scale);
  if (whole && scale / whole < 1.02) scale = whole;
  screenEl.style.width = `${width}px`;
  // from a whole screen pixel, or every line would straddle two
  screenEl.style.left = `${Math.round((innerWidth - width * scale) / 2)}px`;
  screenEl.style.top = `${Math.round((innerHeight - 480 * scale) / 2)}px`;
  screenEl.style.transform = `scale(${scale})`;
  // Only the grid is squeezed; the video keeps its own proportions.
  $('guide').style.transform = `scaleX(${width / 720})`;
}

/** Summary, weather and tab art, so nothing appears blank while its image loads. */
function preloadArt() {
  const files = T.images.blueWeather
    ? ['hg_weather_grid.png', T.images.timebar, T.images.banner, T.images.weather, T.images.titleBar.file,
      T.images.tab()]
    : T.images.weatherIcon
    ? ['wthrcell3_sx6.png', T.images.timebar, T.images.banner, T.images.titleBar.file, T.images.logo.file,
      ...['movie', 'sports', 'dmp', 'dppv', 'sbs'].map((k) => `ps_${k}_summary_sx2.png`)]
    : T.images.summaryBadge
    ? [T.images.tab('purple'), ...weatherFiles(), ...['movies', 'sports'].map((k) => T.images.cell(k, 3, 2, true))]
    : T.expands
    ? ['ng_family_header_text_sx1.png', 'ng_green_header_text_sx1.png', ...weatherFiles(),
      ...['purple', 'green', 'family', 'grey', 'hotlist', 'olympics', 'red', 'sponsored'].map(T.images.tab),
      'ng_sbs_summary_sx1.png', 'ng_hotlist_header_text_sx1.png', 'grd_hl_bkg.png', 'grd_mp_bkg.png', ...['hl', 'ff', 'mp', 'sps'].map((k) => `grd_${k}_hdr_banner.png`), 'win_olymp_events.png',
      ...['pre', 'kids', 'tween', 'teen', 'fam'].map((a) => `ng_family_${a}_summary_sx1.png`)]
    : [T.images.tab('purple'), ...weatherFiles()];
  art = files.map((file) => img(file));
  return Promise.all(art.map((node) => node.decode().catch(() => {})));
}

let art = [];

function preloadBadges() {
  const files = ['air_type_new.png', 'cc_white_y.png', 'hdtv_white.png',
    ...['g', 'pg', 'pg-13', 'r', 'nc-17', 'nr', 'x', 'adult', 'tv-y', 'tv-y7', 'tv-7', 'tv-g', 'tv-pg',
      'tv-14', 'tv-ma', 'tv-r', 'tv-nc-17', 'tv-nr', 'tv-none', 'tv-adult',
      ...(T.expands ? ['d', 'dl', 'dls', 'dlsv', 'ds', 'dsv', 'dv', 'fv', 'l', 'ls', 'lsv', 'lv', 's', 'sv', 'v'] : [])]
      .map((r) => `rating_white_${r}.png`)];
  // both shades where the theme has black badges for its yellow cells
  badges = [...files.map((f) => T.images.badge(f, 'plain')), ...files.map((f) => T.images.badge(f, 'movies'))]
    .concat(T.images.summaryBadge ? files.filter((f) => !/rating_white_[dlsvf]+\.png$/.test(f)).map(T.images.summaryBadge) : [])
    .filter((f, i, all) => f && all.indexOf(f) === i).map((file) => img(file));
  return Promise.all(badges.map((node) => node.decode().catch(() => {})));
}

let badges = []; // held so the decoded images stay cached

let loads = 0;
async function reload() {
  const mine = ++loads;
  const fresh = await window.guide.load();
  if (mine !== loads) return; // a later one is on its way
  // a file that has gone or can't be read leaves the guide as it was; the remote page has the reason
  if (fresh.error && data.channels && data.channels.length) return;
  data = fresh;
  redraw();
}

/** New listings for the mini guide show from its next page on. */
async function reloadMini() {
  const fresh = await window.guide.load();
  if (!fresh.error || !(data.channels || []).length) data = fresh;
}

/** The custom theme's fonts and styles; a font that can't be used leaves the base theme's in place. */
async function applyCustom(base) {
  const fonts = {};
  for (const [part, font] of Object.entries(custom.fonts)) {
    try {
      document.fonts.add(await new FontFace(CustomTheme.family(part), `url("${font.url}")`).load());
      fonts[part] = font;
    } catch (err) {
      console.warn(`theme ${custom.id}: the font for ${part} could not be used: ${err.message}`);
    }
  }
  const style = el('style');
  style.textContent = CustomTheme.css({ ...custom, fonts }, base, T);
  document.head.append(style);
  if (custom.css) {
    const link = el('link');
    link.rel = 'stylesheet';
    link.href = custom.css;
    await new Promise((done) => { link.onload = link.onerror = done; document.head.append(link); });
  }
  if (custom.images['hg_enhanced_bars_b.png']) $('enhanced-bars').src = artUrl('hg_enhanced_bars_b.png');
  // the gaps between fields depend on how wide the font's space is (see .gap0 in style.css)
  const pen = document.createElement('canvas').getContext('2d');
  for (const [part, outer] of [['listings', 'cell'], ['movies', 'cell movies'], ['sports', 'cell sports'], ['family', 'cell family'],
    ['ppv', 'cell ppv'], ['summaries', 'summary'], ['banners', 'bannerscene']]) {
    if (!fonts[part]) continue;
    const probe = el('div', outer);
    const text = el('div', part === 'banners' ? 'btext' : 'text');
    probe.append(text);
    $('guide').append(probe);
    pen.font = `${getComputedStyle(text).fontSize} "${CustomTheme.family(part)}"`;
    probe.remove();
    style.textContent += `\n${CustomTheme.SELECTORS[part].map((s) => `#guide ${s}`).join(', ')} { --space: ${pen.measureText(' ').width.toFixed(2)}px; }`;
  }
}

(async function start() {
  const init = await window.guide.init();
  custom = init.custom;
  config = { ...config, ...init.config, ownSponsors: init.ownSponsors || [] };
  // set by hand to something that isn't a number, these would stop the guide
  config.scrollSpeed = Number(config.scrollSpeed) > 0 ? Number(config.scrollSpeed) : 22;
  config.pageSeconds = Number(config.pageSeconds) > 0 ? Number(config.pageSeconds) : 7;
  const user = config.pauses || {};
  P = { ...PAUSE_DEFAULTS, ...user,
    headerChange: { ...PAUSE_DEFAULTS.headerChange, ...(user.headerChange || {}) },
    fullSet: { ...PAUSE_DEFAULTS.fullSet, ...(user.fullSet || {}) } };
  config.topHalf = Swo.options(config.topHalf);
  offsetMs = init.offset;
  if (config.scrollMode === 'tulsa') fieldClock = FieldClock.create(config.tulsa);
  T = { ...(THEMES[config.theme] || THEMES.silver) };
  // the shipped banner text names the network; the yellow and blue grids ran on TV Guide Channel
  if ((config.theme === 'yellow' || config.theme === 'blue') && config.message === "You're watching TV Guide Network") {
    config.message = "You're watching TV Guide Channel";
  }
  // the black grid with purple movies and green sports (GRID366)
  const blackGenre = config.theme === 'black' && config.blackStyle === 'genre';
  if (blackGenre) T = { ...T, ...T.genre, images: { ...T.images, ...T.genre.images } };
  // satellite (Dish/DirecTV) header: "Now / Next / Later" baked into the bar, clock in ET
  if (config.theme === 'blue' && config.blueHeader === 'nownext') {
    T.images = { ...T.images, timebar: 'hgnd_tab_header_timebox_full_dtv.png' };
    T.clock = (t) => `${clockTime(t)} ET`;
    T.nowNext = true;
  }
  const base = T;
  if (custom) T = CustomTheme.sized(T, custom.sizes);
  const [gridTop, gridBottom] = guideRect(config.guide);
  const standard = gridTop === T.gridTop && gridBottom - gridTop === T.gridHeight;
  T.gridTop = gridTop;
  T.gridHeight = gridBottom - gridTop;
  const mini = MiniGuide.look(config.guide);
  document.body.classList.toggle('mini', !!mini);
  T.videoHeight = mini ? 480 : gridTop; // the mini guide lies over the picture
  // a different guide height fits as many listing rows per page as there is room for
  if (!standard) T.pageRows = Math.max(1, Math.floor((T.gridHeight - T.bar) / T.rowHeight));
  VIEW = T.gridHeight;
  BAR = T.bar;
  document.body.classList.add(`theme-${THEMES[config.theme] ? config.theme : 'silver'}`);
  document.body.classList.toggle('nownext', !!T.nowNext);
  document.body.classList.toggle('genre', blackGenre);
  if (T.images.background) root0().setProperty('--grid-background', `url('${artUrl(T.images.background)}')`);
  const images = T.images;
  const root = document.documentElement.style;
  root.setProperty('--video-height', `${T.videoHeight}px`);
  // no room for a picture above a near-full-screen guide (GRID FullScroll)
  $('video').style.display = T.videoHeight < 100 ? 'none' : '';
  root.setProperty('--grid-top', `${T.gridTop}px`);
  root.setProperty('--grid-height', `${T.gridHeight}px`);
  root.setProperty('--bar', `${T.bar}px`);
  root.setProperty('--channel-width', `${T.channelWidth}px`);
  root.setProperty('--channel-image', `url('${artUrl(images.channel)}')`);
  root.setProperty('--clock-image', `url('${artUrl(images.clock)}')`);
  for (const k of ['dateline', 'footer']) root.setProperty(`--${k}-image`, `url('${artUrl(images[k])}')`);
  if (custom) await applyCustom(base);
  fit();
  addEventListener('resize', fit);
  if (init.arialBold) {
    // blue's call letters in the real Arial Bold; without it they stay in the stand-in, Swiss Bold 17
    try {
      document.fonts.add(await new FontFace('Arial Bold 17', `url("${init.arialBold}")`).load());
      root.setProperty('--call-letters', "'Arial Bold 17'");
    } catch (err) {
      console.warn('custom/arial-bold-17.woff could not be used:', err.message);
    }
  }
  await Promise.all([...document.fonts].map((f) => f.load()));
  // Badge widths affect line wrapping, so have them decoded before the first rows are measured.
  await Promise.all([preloadBadges(), preloadArt(), preloadOwnSponsors()]);
  windowStart = Layout.windowStart(now());
  weather = await window.guide.getWeather();
  window.guide.onWeather((summary) => { weather = summary; });
  if (mini) {
    data = await window.guide.load();
    MiniScreen.start(mini);
    window.guide.onChange(reloadMini);
    setInterval(MiniScreen.clock, 1000);
    setInterval(report, 5000);
    setInterval(reloadMini, 30 * 60000);
    return;
  }
  await reload();
  if (config.topHalf.mode === 'swo' && T.videoHeight >= 100) SwoScreens.start(config.topHalf);
  window.guide.onChange(reload);
  setInterval(tick, 1000);
  setInterval(report, 5000);
  setInterval(reload, 30 * 60000); // pull further-ahead listings into memory
  requestAnimationFrame(frame);
})();
