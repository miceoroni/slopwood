'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const L = require('../lib/layout');
const X = require('../lib/xmltv');
const Scroll = require('../lib/scroll');
const { createStats } = require('../lib/stats');
const { statsPage, logPage, memoryCsv, reportXml } = require('../lib/stats-page');

const at = (h, m) => new Date(2026, 11, 12, h, m).getTime();
const p = (start, stop, extra = {}) => ({ start, stop, title: 'T', categories: [], actors: [], ...extra });

test('times honour the zone offset', () => {
  assert.equal(X.parseTime('20261212203000 -0500'), Date.UTC(2026, 11, 13, 1, 30));
  assert.equal(X.parseTime('202612122030'), Date.UTC(2026, 11, 12, 20, 30));
});

test('grid rolls over at :18 and :48', () => {
  assert.equal(L.windowStart(at(0, 47)), at(0, 30));
  assert.equal(L.windowStart(at(0, 49)), at(1, 0));
});

test('cells span, snap, flag arrows and fill gaps', () => {
  const c = L.cells([p(at(19, 0), at(20, 50)), p(at(20, 50), at(21, 0))], at(20, 30));
  assert.deepEqual(c.map((x) => [x.span, x.before, !!x.programme]), [[1, true, true], [2, false, false]]);
  const long = L.cells([p(at(20, 0), at(23, 0))], at(20, 30));
  assert.deepEqual([long[0].span, long[0].before, long[0].after], [3, true, true]);
});

test('rating artwork lookup, with content letters', () => {
  assert.deepEqual(L.ratingAssets('TV-14 LV'), ['rating_white_tv-14.png', 'rating_white_lv.png']);
  assert.deepEqual(L.ratingAssets('TVPG'), ['rating_white_tv-pg.png']);
  assert.deepEqual(L.ratingAssets('PG-13'), ['rating_white_pg-13.png']);
  assert.deepEqual(L.ratingAssets('G'), ['rating_white_g.png']);
  assert.deepEqual(L.ratingAssets('banana'), []);
});

test('every genre has the artwork its cells ask for', () => {
  const dir = path.join(__dirname, '..', 'assets', 'images');
  for (const g of ['', 'movies_', 'sports_', 'family_', 'ppv_']) {
    for (const n of [1, 2, 3]) assert.ok(fs.existsSync(path.join(dir, `ng_${g}grid_program_${n}x2.png`)));
    if (g) for (const n of [2, 3, 4, 5, 6]) assert.ok(fs.existsSync(path.join(dir, `ng_${g}expanded_program_3x${n}.png`)));
  }
});

test('parses channels, sorts by number, survives a stray ampersand', async () => {
  const file = path.join(os.tmpdir(), `guide-${process.pid}.xml`);
  fs.writeFileSync(file, `<?xml version="1.0"?><tv>
    <channel id="b"><display-name>20 QVC</display-name></channel>
    <channel id="a"><display-name>A&E</display-name><lcn>5</lcn></channel>
    <programme channel="a" start="20261212200000 +0000"><title><![CDATA[Live & Loud]]></title></programme>
  </tv>`);
  const warn = console.warn;
  console.warn = () => {};
  const out = await X.parseXmltv(file, 0, Infinity);
  console.warn = warn;
  fs.unlinkSync(file);
  assert.deepEqual(out.map((c) => [c.number, c.id]), [['5', 'a'], ['20', 'b']]);
  assert.equal(out[1].name, 'QVC');
  assert.equal(out[0].programmes[0].title, 'Live & Loud');
});

const V = require('../lib/video');

test('video address forms', () => {
  assert.match(V.inputUrl('udp://@:1234'), /^udp:\/\/0\.0\.0\.0:1234\?timeout=/);
  assert.match(V.inputUrl('udp://@239.1.1.1:5000?timeout=1'), /^udp:\/\/239\.1\.1\.1:5000\?timeout=1&fifo_size/);
  assert.throws(() => V.inputUrl('file:///etc/passwd'));
  assert.equal(V.inputUrl('http://10.0.0.5:8080/live.ts'), 'http://10.0.0.5:8080/live.ts');
  const ts = V.inputArgs('http://10.0.0.5:8080/live.ts');
  assert.ok(ts.includes('-reconnect') && ts.includes('-re') && !ts.includes('hls'));
  const hls = V.inputArgs('https://cdn.example.com/ch1/index.m3u8?token=abc');
  assert.deepEqual(hls.slice(-4), ['-f', 'hls', '-i', 'https://cdn.example.com/ch1/index.m3u8?token=abc']);
  assert.deepEqual(V.inputArgs('udp://@:6767').slice(0, 1), ['-i']);
});

test('MP4 boxes are regrouped into whole segments across chunk borders', () => {
  const box = (type, body = '') => {
    const b = Buffer.alloc(8 + body.length);
    b.writeUInt32BE(b.length, 0);
    b.write(type + body, 4, 'latin1');
    return b;
  };
  const all = Buffer.concat([box('ftyp'), box('moov', 'mp4a'), box('moof'), box('mdat', 'xyz')]);
  const out = [];
  const push = V.segmenter((m) => out.push(m));
  for (let i = 0; i < all.length; i += 5) push(all.subarray(i, i + 5));
  assert.deepEqual(out.map((m) => m.type), ['init', 'segment']);
  assert.equal(out[0].hasAudio, true);
  assert.equal(out[1].data.length, 19);
});

const W = require('../lib/weather');
const FIX = require('./fixtures/weather-gov.json');

test('weather.gov icon codes map to the guide icons', () => {
  assert.equal(W.iconFromUrl('https://api.weather.gov/icons/land/night/sct?size=medium'), 'nptlycld');
  assert.equal(W.iconFromUrl('https://api.weather.gov/icons/land/day/tsra_sct,40/rain,20?size=medium'), 'thndrstr');
  assert.equal(W.iconFromUrl('https://api.weather.gov/icons/land/day/wind_ovc?size=medium'), 'overcast');
  assert.equal(W.iconFromUrl(null), null);
  assert.equal(W.iconFromText('Slight Chance Snow Showers', true), 'snow');
  assert.equal(W.iconFromText('Mostly Clear', false), 'nmclear');
});

test('weather summary: Today from the observation, then the next three days', () => {
  const now = Date.parse('2026-12-13T18:30:00Z'); // 12:30 in Davenport
  const s = W.summarize({ city: 'Davenport, IA', timeZone: 'America/Chicago', observation: FIX.observation.properties,
    periods: FIX.forecast.properties.periods, hourly: FIX.hourly.properties.periods, now });
  assert.deepEqual(s.current, { temp: 25, icon: 'snow' });
  assert.deepEqual(s.days, [
    { name: 'Mon', icon: 'mclear', high: 30, low: 19 },
    { name: 'Tue', icon: 'thndrstr', high: 35, low: 28 },
    { name: 'Wed', icon: 'overcast', high: 33, low: 22 },
  ]);
  // a stale observation falls back to the hourly forecast; Celsius converts
  const later = W.summarize({ timeZone: 'America/Chicago', observation: FIX.observation.properties,
    periods: FIX.forecast.properties.periods, hourly: FIX.hourly.properties.periods, now: now + 4 * 3600000, units: 'C' });
  assert.equal(later.city, 'Local Weather');
  assert.equal(later.current.temp, -3);
});

test('weather polling reports a summary, using only the injected fetch', async () => {
  const urls = [];
  const fake = async (url) => {
    urls.push(url);
    const body = url.includes('/points/') ? FIX.points : url.endsWith('/stations') ? FIX.stations
      : url.includes('/observations/latest') ? { properties: { ...FIX.observation.properties, timestamp: new Date().toISOString() } }
        : url.endsWith('/hourly') ? FIX.hourly : FIX.forecast;
    return { ok: true, json: async () => body };
  };
  const got = await new Promise((resolve) => {
    const stop = W.startWeather({ lat: 41.5236, lon: -90.5776 }, (s) => { stop(); resolve(s); }, fake);
  });
  assert.equal(got.city, 'Davenport, IA');
  assert.equal(got.current.icon, 'snow');
  assert.ok(urls[0].endsWith('/points/41.5236,-90.5776'));
});

const M = require('../lib/messages');

test('message blocks: validation', () => {
  const { messages, problems } = M.parseMessages([
    { text: 'Holiday hours', after: 'HBO' },
    { text: 'Movies tonight', before: '11', from: '2026-12-20T18:00', until: '2026-12-21' },
    { text: 'Welcome', at: 'start' },
    { text: '', after: 'HBO' },
    { text: 'Two places', after: 'HBO', before: 'TBS' },
    { text: 'Bad date', after: 'HBO', from: 'soon' },
  ]);
  assert.equal(messages.length, 3);
  assert.equal(problems.length, 3);
  assert.deepEqual(M.parseMessages({}).messages, []);
});

test('message blocks are slotted into the lineup by channel and time', () => {
  const channels = [{ id: 'a', name: 'KLJB', number: '11' }, { id: 'b', name: 'HBO', number: '17' }];
  const { messages } = M.parseMessages([
    { text: 'end', at: 'end' },
    { text: 'after hbo', after: 'hbo' },
    { text: 'before 11', before: '11' },
    { text: 'later', after: '11', from: '2026-12-20T00:00:00Z' },
    { text: 'start', at: 'start' },
  ]);
  const now = Date.parse('2026-12-13T12:00:00Z');
  const show = (l) => l.map((i) => (i.type === 'channel' ? i.channel.name : i.text));
  assert.deepEqual(show(L.lineup(channels, messages, now)), ['start', 'before 11', 'KLJB', 'HBO', 'after hbo', 'end']);
  assert.deepEqual(show(L.lineup(channels, messages, Date.parse('2026-12-21T00:00:00Z'))),
    ['start', 'before 11', 'KLJB', 'later', 'HBO', 'after hbo', 'end']);
});

test('summaries: entries in the window, soonest first, at most five', () => {
  const t0 = at(20, 0);
  const mk = (title, start, cats, extra = {}) => p(start, start + 3600000, { title, categories: cats, ...extra });
  const channels = [
    { id: 'a', name: 'HBO', number: '17', programmes: [mk('Movie A', at(20, 30), ['Movie']), mk('Late', at(23, 30), ['Movie'])] },
    { id: 'b', name: 'TBS', number: '13', programmes: [mk('Movie B', at(20, 30), ['Movie'], { year: '2016', actors: ['X Y'] }), mk('Earlier', at(19, 30), ['Movie'])] },
    { id: 'c', name: 'ESPN', number: '26', programmes: [mk('Game', at(21, 0), ['Sports'], { subTitle: 'A at B' })] },
    { id: 'd', name: 'DISNEY', number: '28', programmes: [mk('Cartoon', at(20, 0), ['Children'], { rating: 'TV-Y' })] },
  ];
  const movies = L.summaryEntries('movies', channels, t0);
  assert.deepEqual(movies.map((e) => e.programme.title), ['Movie B', 'Movie A']); // same time: lower channel first
  assert.deepEqual(L.summaryEntries('sports', channels, t0).map((e) => e.programme.title), ['Game']);
  assert.equal(L.kidsAge(channels[3].programmes[0]), 'pre');
  const text = L.summaryText('movies', movies[0]);
  assert.equal(text[0], '"Movie B"');
  assert.deepEqual(text.slice(-3), [' 8:30p', ' TBS', ' Ch.13'].map((t) => ({ color: '#FFB7FF', text: t })));
});

test('summaries: windows widen until there is enough, titles once, least recently shown first', () => {
  const t0 = at(20, 0);
  const mk = (title, start, cats, extra = {}) => p(start, start + 3600000, { title, categories: cats, ...extra });
  const names = (list) => list.map((e) => e.programme.title);
  const one = (programmes, extra = {}) => ({ id: 'x', name: 'TBS', number: '13', programmes, ...extra });
  // sports: an hour first, two at most; one entry is enough
  const sports = [one([mk('Early', at(20, 30), ['Sports']), mk('Next', at(21, 15), ['Sports'])])];
  assert.deepEqual(names(L.summaryEntries('sports', sports, t0)), ['Early']);
  assert.deepEqual(names(L.summaryEntries('sports', [one([mk('Next', at(21, 15), ['Sports'])])], t0)), ['Next']);
  assert.deepEqual(L.summaryEntries('sports', [one([mk('Later', at(22, 15), ['Sports'])])], t0), []);
  assert.deepEqual(names(L.summaryEntries('sports', [one([mk('Later', at(22, 15), ['Sports'])])], t0, 5, { lookahead: { sports: 180 } })), ['Later']);
  // movies keep widening for a full set, list a title once and leave adult titles out
  const movies = [one([mk('A', at(20, 0), ['Movie']), mk('B', at(20, 45), ['Movie']), mk('A', at(22, 0), ['Movie']), mk('X', at(20, 0), ['Movie'], { rating: 'X' })])];
  assert.deepEqual(names(L.summaryEntries('movies', movies, t0)), ['A', 'B']);
  const lastShown = new Map([['a', 1]]);
  assert.deepEqual(names(L.summaryEntries('movies', movies, t0, 1, { lastShown })), ['B']);
  lastShown.set('b', 2);
  assert.deepEqual(names(L.summaryEntries('movies', movies, t0, 1, { lastShown })), ['A']);
  // pay-per-view movies go by "PPV" in the movies summary
  const [e] = L.summaryEntries('movies', [one([mk('Show', at(20, 0), ['PPV', 'Movie'])], { name: 'IND1', number: '100' })], t0);
  assert.deepEqual(L.summaryText('movies', e).slice(-3).map((x) => x.text), [' 8:00p', ' PPV', ' Ch.100']);
});

test('source summary: one channel, each title once with its next showings', () => {
  const mk = (title, h, extra = {}) => p(at(h, 0), at(h + 1, 0), { title, ...extra });
  const channels = [{ id: 'a', name: 'TNT', number: '9', programmes: [mk('One', 10, { desc: 'First.' }), mk('Two', 11), mk('One', 12), mk('One', 13), mk('One', 16), mk('Late', 15)] }];
  const list = L.sourceEntries(channels, 'tnt', at(10, 0));
  assert.deepEqual(list.map((e) => [e.programme.title, e.times.length]), [['One', 3], ['Two', 1]]);
  assert.deepEqual(L.summaryText('source', list[0]), ['One', ' First.', { color: '#FAE94B', text: ' Showing at 10:00\u00a0AM, 12:00\u00a0PM, 1:00\u00a0PM' }]);
  assert.deepEqual(L.summaryText('sourceGold', list[1]).slice(0, 2), [{ color: '#FAE94B', text: '11:00 AM' }, ' Two']);
  assert.deepEqual(L.sourceEntries(channels, 'nope', at(10, 0)), []);
});

test('banners: rated movies, sports with teams, and the TV Guide show while it lasts', async () => {
  assert.deepEqual(['3/4', '3.5/5', '9/10', '0/4', '4 stars', '1/0'].map(X.starsOutOfFour), [3, 3, 4, 0, null, null]);
  assert.deepEqual(['TV Guide', 'IMDb', 'viewers', 'Rotten Tomatoes', ''].map(X.starSystem), ['tvg', 'v', 'v', 'c', 'c']);
  const file = path.join(os.tmpdir(), `guide-stars-${process.pid}.xml`);
  fs.writeFileSync(file, `<tv><channel id="a"><display-name>SHO</display-name><lcn>5</lcn></channel>
    <programme channel="a" start="20261212200000 +0000" stop="20261212220000 +0000"><title lang="en">The Long Way Back Home</title><title lang="en">Long Way</title><title lang="es">Largo</title>
    <category>Movie</category><rating><value>PG</value></rating><star-rating system="TV Guide"><value>3/4</value></star-rating><star-rating><value>5/10</value></star-rating></programme></tv>`);
  const channels = await X.parseXmltv(file, 0, Infinity);
  fs.unlinkSync(file);
  const m = channels[0].programmes[0];
  assert.deepEqual([m.title, m.shortTitle, m.rating, m.stars], ['The Long Way Back Home', 'Long Way', 'PG', { tvg: 3, c: 2 }]);
  assert.equal(L.cellText({ programme: m, span: 1 })[0], '"Long Way"');
  assert.equal(L.cellText({ programme: m, span: 2 })[0], '"The Long Way Back Home"');
  const [e] = L.summaryEntries('moviePicks', channels, m.start);
  assert.deepEqual(L.bannerText('moviepicks', e).slice(-3), [{ br: true }, { badge: 'grd_mp_rating_c2.png' }, { badge: 'grd_mp_rating_tvg3.png' }]);
  const game = (extra) => [{ id: 'e', name: 'ESPN', number: '26', programmes: [p(at(20, 0), at(22, 0), { categories: ['Sports'], ...extra })] }];
  assert.equal(L.summaryEntries('sportsBanner', game({}), at(20, 0)).length, 0);
  assert.equal(L.summaryEntries('sportsBanner', game({ subTitle: 'A at B' }), at(20, 0)).length, 1);
  const tvgn = game({ desc: 'Stars.' });
  assert.ok(L.bannerShow(tvgn, 'ESPN', at(21, 50)));
  assert.equal(L.bannerShow(tvgn, 'ESPN', at(21, 51)), null);
  assert.equal(L.bannerShow(game({}), 'ESPN', at(20, 0)), null);
});

test('website promo: in the station break of every pass, in place of the banner and logo, never a summary', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'renderer', f), 'utf8');
  const THEMES = new Function('Layout', `${read('themes.js')}; return THEMES;`)(L);
  const guide = read('guide.js');
  const cut = (from, to) => guide.slice(guide.indexOf(from), guide.indexOf(to, guide.indexOf(from)));
  const code = cut('const SUMMARY_TITLES', 'const TVGS_SHOWS') + cut('function stationPromo', '// What has been shown');
  const build = (T, config, turn = 0, disabled = []) => new Function('T', 'config', 'turn', 'off', 'Layout', `
    const data = { channels: [], messages: [] }, weather = {}, now = () => 0, summaries = () => [{ type: 'summary' }];
    ${code}; return buildPass();`)(T, config, turn, (k) => disabled.includes(k), { lineup: () => [] });
  const types = (...args) => build(...args).map((i) => i.type);
  const config = { footer: '', message: 'Watching' };
  const footer = (c) => build(THEMES.silver, { ...config, ...c }).find((i) => i.type === 'footer').text;
  const year = new Date(0).getFullYear();
  assert.equal(footer({}), `Copyright © ${year} TV Guide Networks, Inc.`);
  assert.equal(footer({ logo: 'pop' }), `Copyright © ${year}  Pop Media Networks, LLC`);
  assert.equal(footer({ footer: 'Mine @year' }), `Mine ${year}`);
  assert.ok(!types(THEMES.silver, config, 0, ['copyright']).includes('footer'));
  for (const T of [THEMES.silver, THEMES.blue, { ...THEMES.black, ...THEMES.black.genre }]) {
    assert.ok(!T.summaries.includes('promo'));
    for (const turn of [0, 1, 2]) {
      assert.deepEqual(types(T, config, turn), ['summary', 'weather', 'weather-panel', 'tab', 'promo', 'footer', 'timebar', 'dateline']);
    }
    assert.deepEqual(types(T, config, 0, ['promo']).slice(3), ['footer', 'banner', 'logo', 'timebar', 'dateline']);
    assert.deepEqual(types(T, { ...config, logo: 'cable' }).slice(3, 6), ['tab', 'logo', 'footer']);
  }
  for (const T of [THEMES.black, THEMES.yellow]) assert.ok(!types(T, config).includes('promo'));
  assert.deepEqual(types(THEMES.silver, { ...config, scrollMode: 'page' }), ['summary', 'weather', 'weather-panel', 'tab', 'promo']);
  const own = { ...config, summaries: { titles: { promo: 'Ours' }, promos: [{ image: 'a.png' }, { image: 'b.png' }] } };
  assert.deepEqual([0, 1, 2].map((t) => build(THEMES.silver, own, t).find((i) => i.type === 'promo').promo.image), ['a.png', 'b.png', 'a.png']);
  assert.equal(build(THEMES.silver, own).find((i) => i.type === 'tab').text, 'Ours');
});

test('black genre style: its art and the banner headers are in assets', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'themes.js'), 'utf8');
  const THEMES = new Function('Layout', `${src}; return THEMES;`)(L);
  const B = THEMES.black.genre;
  const I = B.images;
  const want = [I.channel, I.left, I.right, I.dateline, I.footer, 'grd_mp_bkg.png', ...['hl', 'ff', 'mp', 'sps'].map((k) => `grd_${k}_hdr_banner.png`)];
  for (const g of ['', 'movies', 'ppv', 'sports', 'family']) for (let s = 1; s <= 3; s++) want.push(I.cell(B.cellGenre(g), s, 2, false));
  for (const k of B.expandKinds) for (let l = 2; l <= 6; l++) want.push(I.cell(k, 3, l, true));
  for (let l = 1; l <= B.messageHeights.length; l++) want.push(I.message(l));
  for (const k of ['tvg', 'v', 'c']) for (let n = 0; n <= 4; n++) want.push(`grd_mp_rating_${k}${n}.png`);
  assert.deepEqual([...new Set(want)].filter((f) => !fs.existsSync(path.join(__dirname, '..', 'assets', 'images', f))), []);
  const R = require('../lib/remote');
  assert.deepEqual(R.validateSettings({ blackStyle: 'genre' }).patch, { blackStyle: 'genre' });
  assert.match(R.validateSettings({ blackStyle: 'pink' }).error, /blackStyle/);
  assert.equal(R.mergeSettings({ theme: 'black' }, { blackStyle: 'genre' }).blackStyle, 'genre');
});

test('more scenes: premium movies, specials, banners and show airings', () => {
  const t0 = at(20, 0);
  const mk = (title, start, cats, extra = {}) => p(start, start + 3600000, { title, categories: cats, ...extra });
  const channels = [
    { id: 'h', name: 'HBO', number: '17', programmes: [mk('Big Movie', at(20, 30), ['Movie'])] },
    { id: 't', name: 'TBS', number: '13', programmes: [mk('Cable Movie', at(20, 30), ['Movie']), mk('Gala', at(21, 0), ['Special']), mk('Look-A-Like', at(22, 0), ['Reality'], { isNew: true })] },
    { id: 'e', name: 'ESPN', number: '26', programmes: [mk('NBA Basketball', at(20, 0), ['Sports'], { subTitle: 'Bulls at Knicks' })] },
  ];
  assert.deepEqual(L.summaryEntries('plex', channels, t0).map((e) => e.programme.title), ['Big Movie']);
  assert.deepEqual(L.summaryEntries('specials', channels, t0).map((e) => e.programme.title), ['Gala']);
  assert.deepEqual(L.summaryEntries('hotlist', channels, t0).map((e) => e.programme.title), ['Look-A-Like']);
  assert.equal(L.sportsArt(channels[2].programmes[0]), 'basketball');
  assert.deepEqual(L.showAirings(channels, 'look-a-like', t0).map((e) => e.channel.name), ['TBS']);
  assert.equal(L.onChannel(channels, '13', at(21, 15)).programme.title, 'Cable Movie'); // still on
  assert.equal(L.onChannel(channels, 'tbs', at(21, 45)).programme.title, 'Gala');
  const b = L.bannerText('sports', { channel: channels[2], programme: channels[2].programmes[0] });
  assert.deepEqual(b.slice(0, 3), [{ big: true, color: '#3F9520', text: '8:00p' }, { big: true, color: '#3F9520', text: ' ESPN' }, { big: true, text: ' NBA Basketball' }]);
});

test('silver cell text: each field keeps the leading space its template stores', () => {
  const start = at(20, 15);
  const movie = p(start, start + 7200000, { title: 'Crossing', rating: 'TV-14 DL', year: '2000', actors: ['A B', 'C D'], desc: 'Couriers.', categories: ['Movie'] });
  const badges = [{ badge: 'rating_white_tv-14.png' }, { badge: 'rating_white_dl.png' }];
  assert.deepEqual(L.cellText({ programme: movie, span: 1 }), ['"Crossing"', ...badges, '(8:15p)', ' (2000)', ' A B,', ' C D.', ' (2:00)']);
  assert.deepEqual(L.cellText({ programme: movie, span: L.SLOTS }), ['"Crossing"', ...badges, '(8:15p)', ' (2000)', 'A B,', ' C D.', ' Couriers.', ' (2:00)']);
  const game = p(at(20, 0), at(22, 0), { title: 'Tennis', subTitle: 'A at B', categories: ['Sports'] });
  assert.deepEqual(L.cellText({ programme: game, span: 1 }), ['Tennis', ': A at B']);
});

test('screen fonts: every family the styles use exists, and only at the size it was cut for', () => {
  const dir = path.join(__dirname, '..', 'renderer');
  const cut = new Map([...fs.readFileSync(path.join(dir, 'fonts.css'), 'utf8').matchAll(/font-family: '([^']+)'; src: url\('([^']+)'\)/g)].map((m) => [m[1], m[2]]));
  for (const file of cut.values()) assert.ok(fs.existsSync(path.join(dir, file)), file);
  const css = fs.readFileSync(path.join(dir, 'style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const used = new Set();
  for (const [rule] of css.matchAll(/[^{}]+\{[^{}]*\}/g)) {
    const size = (rule.match(/font(?:-size)?: (\d+)px/) || [])[1];
    for (const [, family, px] of rule.matchAll(/'([A-Z][\w ]+ (\d+))'/g)) {
      used.add(family);
      assert.ok(cut.has(family), `${family} is not in fonts.css`);
      if (size) assert.equal(size, px, rule.trim());
    }
    assert.ok(!size || /'[A-Z][\w ]+ \d+'/.test(rule), `a size without its font: ${rule.trim()}`);
    assert.ok(!/None|undefined/.test(rule), rule.trim());
  }
  assert.deepEqual([...cut.keys()].filter((f) => !used.has(f)), []);
});

test('special cells: in season, by the original lists or a seasonal word, with their art', () => {
  const O = require('../lib/occasions');
  const on = (month, day, extra) => p(new Date(2026, month - 1, day, 20).getTime(), new Date(2026, month - 1, day, 21).getTime(), extra);
  assert.deepEqual(O.special(on(12, 22, { title: 'Miracle on 34th Street' })), { season: 'christmas' });
  assert.deepEqual(O.special(on(12, 22, { title: '30 Rock', subTitle: 'Christmas Special' })), { season: 'christmas' });
  assert.equal(O.special(on(12, 22, { title: '30 Rock', subTitle: 'Pilot' })), null);
  assert.equal(O.special(on(12, 22, { title: 'Today' })), null, 'marked by episode number only');
  assert.equal(O.special(on(1, 1, { title: 'Home Alone' })), null);
  assert.deepEqual(O.special(on(6, 1, { title: 'Home Alone' }), 'christmas'), { season: 'christmas' });
  assert.equal(O.special(on(12, 22, { title: 'Home Alone' }), 'off'), null);
  assert.deepEqual(O.special(on(10, 31, { title: 'New Film', categories: ['Movie', 'Horror'] })), { season: 'halloween' });
  assert.deepEqual(O.special(on(2, 10, { title: 'Casablanca' })), { season: 'oscar' });
  assert.deepEqual(O.special(on(6, 1, { title: "America's Next Producer" })), { picture: 'next-producer' });
  const art = path.join(__dirname, '..', 'assets', 'images', 'cells');
  for (const s of O.SEASONS) for (const w of [1, 2, 3]) assert.ok(fs.existsSync(path.join(art, `${s}_${w}x2.png`)), `${s} ${w}`);
  const source = fs.readFileSync(path.join(__dirname, '..', 'lib', 'occasions.js'), 'utf8');
  for (const [, pic] of source.matchAll(/: '([a-z-]+)',/g)) {
    for (const w of [1, 2]) assert.ok(fs.existsSync(path.join(art, `${pic}_${w}x2.png`)), pic);
  }
});

test('cable company logos: a panel for every company, and only known ones are accepted', () => {
  const R = require('../lib/remote');
  const companies = require('../lib/cobrands');
  const files = fs.readdirSync(path.join(__dirname, '..', 'assets', 'images', 'cobrand')).map((f) => f.replace('.webp', ''));
  assert.deepEqual(files.sort(), Object.keys(companies).sort());
  assert.deepEqual(R.validateSettings({ logo: 'cable', cableCompany: 'cox', specialCells: 'halloween' }).patch,
    { logo: 'cable', cableCompany: 'cox', specialCells: 'halloween' });
  assert.match(R.validateSettings({ cableCompany: '../x' }).error, /cableCompany/);
  assert.match(R.validateSettings({ specialCells: 'easter' }).error, /specialCells/);
});

test('the call letters can use the Arial Bold a user adds, which stays out of the repository', () => {
  const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8');
  assert.match(read('renderer', 'style.css'), /17px\/20px var\(--call-letters, 'Swiss Bold 17'\)/);
  assert.match(read('renderer', 'guide.js'), /setProperty\('--call-letters', "'Arial Bold 17'"\)/);
  assert.ok(read('main.js').includes("'arial-bold-17.woff'"));
  for (const f of ['.gitignore', '.dockerignore']) assert.match(read(f), /^custom\/?$/m);
});

test('call letters fit the channel box: six at most, without HD or DT when that is too long', () => {
  const shown = { FREFMHD: 'FREFM', KWQCHD: 'KWQCHD', 'WQAD-DT': 'WQAD', KHOUDT2: 'KHOU', PARAMNTHD: 'PARAMN', 'Disney Channel': 'Disney', 'A and E HD': 'A and', TNT: 'TNT', HD: 'HD' };
  for (const [name, letters] of Object.entries(shown)) assert.equal(L.callLetters(name), letters);
});

test('statistics: grid pulls follow the original procedure, and its events are logged', () => {
  let t = Date.parse('2026-12-22T20:05:00Z');
  const stats = createStats({ now: () => t, memory: () => 1000, statfs: () => ({ bavail: 3, bfree: 4, blocks: 10, bsize: 1024 ** 3 }) });
  const show = { start: t - 60000, stop: t + 60 * 60000 };
  stats.loaded([{ programmes: [show] }]);
  assert.deepStrictEqual(stats.snapshot().pulls.map((p) => [p.code, p.rows, p.err]), [[4199, 1, 0]]);
  assert.strictEqual(stats.snapshot().events.length, 0); // a good pull after a good one is not an event
  t += 3 * 3600000;
  stats.gridPull();
  t += 30 * 60000;
  stats.gridPull(); // inside the hour: in the pull log only
  t += 31 * 60000;
  stats.gridPull();
  stats.loaded([{ programmes: [{ start: t, stop: t + 1 }, { start: t, stop: t + 60000 }] }]);
  const s = stats.snapshot();
  assert.deepStrictEqual(s.pulls.map((p) => [p.code, p.err]).reverse(), [[4199, 0], [8506, 1], [8507, 1], [8507, 2], [8512, 0]]);
  assert.deepStrictEqual(s.events.map((e) => [e.code, e.type]).reverse(), [[8506, 'Error'], [8507, 'Error'], [8512, 'Information']]);
  assert.strictEqual(s.events[0].message, 'The LegacyProgramListing query returned 2 rows.');
  t += 25 * 3600000;
  stats.gridPull();
  assert.strictEqual(stats.snapshot().pulls.length, 1); // kept for 24 hours
});

test('statistics: health reports, heartbeat, video and what was shown', () => {
  let t = Date.parse('2026-12-22T20:05:00Z');
  let kb = 1000;
  const stats = createStats({ now: () => t, memory: () => kb, statfs: () => ({ bavail: 3, bfree: 4, blocks: 10, bsize: 1024 ** 3 }) });
  const health = (source) => stats.health().find((r) => r.source.startsWith(source));
  assert.deepStrictEqual(health('DriveSpace').data.map((d) => [d.name, d.value, d.units]), [['Free', '3.00', 'GBytes'], ['Used', '6.00', 'GBytes']]);
  assert.strictEqual(health('Heartbeat').errors[0].text, 'No heartbeat has been received');
  stats.heartbeat({ passes: 1, channels: 40, scenes: { movies: 2, '<b>': 1, __proto__: 3 } });
  stats.heartbeat({ channels: -5, scenes: { movies: 1 } });
  assert.deepStrictEqual(stats.snapshot().shown, { passes: 1, channels: 40, messages: 0, scenes: { movies: { count: 3, last: t } } });
  t += 31000;
  stats.checkHeartbeat();
  stats.checkHeartbeat(); // once for each silence
  assert.strictEqual(health('Heartbeat').data[0].value, '31.0');
  stats.sampleMemory(); kb = 3000; stats.sampleMemory(); stats.logMemory();
  const address = 'http://me:secret@tv.example/live.m3u8?token=abc';
  stats.videoMessage({ type: 'init', data: Buffer.alloc(10) }, address);
  stats.videoMessage({ type: 'error', message: `bad "${address}"` }, address);
  stats.received({ ok: false, source: address, error: 'HTTP 500' });
  stats.received({ ok: false, source: 'upload', error: 'the file has no channels' });
  const s = stats.snapshot();
  assert.deepStrictEqual(s.events.map((e) => e.code), [4150, 12342, 8206, 8308, 4169, 8277]);
  assert.deepStrictEqual(s.events[4].values.map((v) => v.value), ['3000K', '2000K', '3000K']);
  assert.ok(!/secret|token/.test(JSON.stringify(s)));
  s.events[0].message = '<script>'; // text from outside is escaped
  for (const page of [statsPage(s), logPage(s, 'Error')]) assert.ok(page.includes('&lt;script&gt;') && !page.includes('<script'));
  assert.ok(!logPage(s, 'Error').includes('Memory usage statistics.'));
  assert.match(memoryCsv(s), /^Datetime,Pagefile,Avg Pagefile,Peak Pagefile\r\n[\d/]+ [\d:]+,3000,2000,3000\r\n$/);
  assert.match(reportXml(s), /<datum name="Free" type="System.Double" units="GBytes">3.00<\/datum>/);
});

test('weather stays off without a location', () => {
  let called = false;
  const stop = W.startWeather({ lat: null, lon: '' }, () => {}, async () => { called = true; return { ok: true, json: async () => ({}) }; });
  stop();
  assert.equal(called, false);
});

test('yellow theme: every piece of art it asks for is in assets', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'themes.js'), 'utf8');
  const THEMES = new Function('Layout', `${src}; return THEMES;`)(L);
  const Y = THEMES.yellow.images;
  const want = [Y.timebar, Y.banner, Y.weather, Y.tab('red'), Y.clock, Y.channel, Y.dateline, Y.footer, Y.background,
    Y.titleBar.file, Y.logo.file, Y.logoPanel, 'wthrcell3_sx6.png'];
  for (const k of ['', 'movies', 'sports', 'ppv', 'family']) {
    want.push(Y.left(k), Y.right(k));
    for (let span = 1; span <= 3; span++) want.push(Y.cell(k, span, 2, false));
  }
  for (const k of ['movies', 'ppv']) for (let l = 2; l <= 7; l++) want.push(Y.cell(k, 3, l, true));
  for (const k of THEMES.yellow.summaries) for (let l = 1; l <= 7; l++) want.push(Y.summary(k, null, l));
  for (let l = 1; l <= 3; l++) want.push(Y.message(l));
  for (const icon of ['cloudy', 'fog', 'hail', 'mclear', 'mist', 'ncloudy', 'night', 'nmclear', 'nptlycld', 'overcast',
    'ptlycld', 'rain', 'showers', 'sleet', 'snow', 'sunny', 'sunnyanim', 'thndrstr']) want.push(Y.weatherIcon(icon, false), Y.weatherIcon(icon, true));
  for (const r of ['g', 'pg', 'pg-13', 'r', 'nc-17', 'nr', 'tv-y', 'tv-y7', 'tv-g', 'tv-pg', 'tv-14', 'tv-ma', 'lv', 'dlsv']) {
    want.push(Y.badge(`rating_white_${r}.png`, ''), Y.badge(`rating_white_${r}.png`, 'movies'));
  }
  want.push(Y.badge('cc_white_y.png', ''), Y.badge('cc_white_y.png', 'sports'));
  assert.equal(Y.badge('air_type_new.png', ''), null);
  const missing = [...new Set(want)].filter((f) => !fs.existsSync(path.join(__dirname, '..', 'assets', 'images', f)));
  assert.deepEqual(missing, []);
});

test('remote control: settings and messages are checked before they are saved', () => {
  const R = require('../lib/remote');
  assert.deepEqual(R.validateSettings({ theme: 'yellow' }).patch, { theme: 'yellow' });
  assert.match(R.validateSettings({ theme: 'pink' }).error, /theme/);
  assert.match(R.validateSettings({ video: { url: 'file:///etc/passwd' } }).error, /udp/);
  assert.deepEqual(R.validateSettings({ video: { url: ' https://x.example/a.m3u8 ', letterbox: 0 } }).patch.video,
    { url: 'https://x.example/a.m3u8', letterbox: false });
  assert.deepEqual(R.validateSettings({ weather: { lat: '40.71281', lon: '', city: 'NYC' } }).patch.weather,
    { lat: 40.7128, lon: null, city: 'NYC' });
  assert.match(R.validateSettings({ weather: { lat: 100 } }).error, /lat/);
  assert.match(R.validateSettings({ aspect: 'tv' }).error, /nothing/);
  assert.equal(R.validateSettings({ weather: { background: 'ricola' } }).patch.weather.background, 'ricola');
  assert.match(R.validateSettings({ weather: { background: 'toString' } }).error, /background/);
  assert.deepEqual(R.validateSettings({ weather: { background: 'turns', sponsors: ['ricola', 'kaboom'] } }).patch.weather,
    { background: 'turns', sponsors: ['ricola', 'kaboom'] });
  assert.match(R.validateSettings({ weather: { sponsors: [] } }).error, /at least one/);
  const merged = R.mergeSettings({ theme: 'silver', video: { url: 'udp://a', volume: 0.5 }, pauses: { seconds: 3 } },
    { video: { url: 'udp://b' } });
  assert.deepEqual(merged, { theme: 'silver', video: { url: 'udp://b', volume: 0.5 }, pauses: { seconds: 3 } });
  assert.deepEqual(R.cleanMessages([{ text: ' Hi ', after: 'HBO', from: '' }]).list, [{ text: 'Hi', after: 'HBO' }]);
  assert.match(R.cleanMessages([{ text: 'x', at: 'middle' }]).error, /start/);
  assert.match(R.cleanMessages({}).error, /list/);
});

test('place search and logo choice', async () => {
  const G = require('../lib/geocode');
  const sample = { results: [
    { name: 'Tulsa', latitude: 36.15398, longitude: -95.99277, admin1: 'Oklahoma', admin2: 'Tulsa', country_code: 'US' },
    { name: 'Broken', latitude: 'x', longitude: 1 },
  ] };
  assert.deepEqual(G.placesFrom(sample), [{ name: 'Tulsa', state: 'Oklahoma', county: 'Tulsa', lat: 36.154, lon: -95.9928, label: 'Tulsa, Oklahoma' }]);
  assert.deepEqual(G.placesFrom({}), []);
  let asked = '';
  const places = await G.searchPlaces('Tulsa, OK', async (url) => { asked = url; return { ok: true, json: async () => sample }; });
  assert.match(asked, /name=Tulsa%2C%20OK&.*countryCode=US/);
  assert.equal(places.length, 1);
  assert.deepEqual(await G.searchPlaces(' '), []);
  const R = require('../lib/remote');
  assert.deepEqual(R.validateSettings({ logo: 'none' }).patch, { logo: 'none' });
  assert.match(R.validateSettings({ logo: 'mine.png' }).error, /logo/);
});

test('listings uploads and downloads are checked before they replace xmltv.xml', async () => {
  const { installXmltv, startXmltvPull } = require('../lib/listings');
  const zlib = require('zlib');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xmltv-'));
  const xml = (title) => Buffer.from(`<?xml version="1.0"?><tv><channel id="a"><display-name>ABC</display-name><lcn>7</lcn></channel>
    <programme channel="a" start="20261215100000 +0000" stop="20261215110000 +0000"><title>${title}</title></programme></tv>`);
  assert.deepEqual(await installXmltv(dir, xml('One')), { changed: true, channels: 1, programmes: 1 });
  assert.equal((await installXmltv(dir, zlib.gzipSync(xml('One')))).changed, false);
  await assert.rejects(installXmltv(dir, Buffer.from('<html>nope</html>')), /XMLTV/);
  await assert.rejects(installXmltv(dir, Buffer.from('<tv></tv>')), /no channels/);
  assert.match(fs.readFileSync(path.join(dir, 'xmltv.xml'), 'utf8'), /One/);
  let status;
  const pull = startXmltvPull({ url: 'http://grabber.local/guide.xml.gz' }, dir, (s) => { status = s; }, async () => ({
    ok: true, status: 200, headers: new Map([['etag', '"x"']]), arrayBuffer: async () => zlib.gzipSync(xml('Two')),
  }));
  await pull.now();
  pull.stop();
  assert.equal(status.ok, true);
  assert.match(fs.readFileSync(path.join(dir, 'xmltv.xml'), 'utf8'), /Two/);
  const R = require('../lib/remote');
  assert.match(R.validateSettings({ xmltv: { url: 'ftp://x' } }).error, /http/);
  assert.deepEqual(R.validateSettings({ xmltv: { url: '', refreshMinutes: '30' } }).patch.xmltv, { url: '', refreshMinutes: 30 });
});

test('built-in zap2it grabber: grid JSON to XMLTV the guide can read', async () => {
  const Z = require('../lib/zap2it');
  const { installXmltv } = require('../lib/listings');
  const grid = (start) => ({ channels: [
    { channelId: '19629', callSign: 'WABC', channelNo: '7', affiliateName: 'ABC', thumbnail: '//zap2it.tmsimg.com/h3/NowShowing/19629/s28708_ll_h15_ab.png?w=55',
      events: [
        { startTime: start, endTime: '2026-12-15T17:00Z', duration: '60', thumbnail: 'p123', rating: 'TV-PG', filter: ['filter-news'], flag: ['New'], tags: ['CC', 'HD'],
          seriesId: 'SH001', program: { id: 'EP0010002', title: 'World News & Tonight', episodeTitle: null, shortDesc: 'Headlines <live>.', season: 5, episode: 12 } },
      ] },
    { channelId: '10142', callSign: 'HBO', channelNo: '501', affiliateName: 'HOME BOX OFFICE', thumbnail: '',
      events: [
        { startTime: '2026-12-15T16:00Z', endTime: '2026-12-15T18:00Z', duration: '120', filter: ['filter-movie'], flag: [], tags: [], rating: 'R',
          seriesId: 'MV002', program: { id: 'MV0020000', title: 'Crossing', episodeTitle: null, shortDesc: null, releaseYear: '2000' } },
      ] },
  ] });
  const urls = [];
  const fetchImpl = async (url) => { urls.push(url); return { ok: true, json: async () => grid('2026-12-15T16:00Z') }; };
  const out = await Z.grabZap2it({ zipCode: '10001', guideDays: 1 }, { fetchImpl, delayMs: 0, now: Date.parse('2026-12-15T15:10:00Z') });
  assert.equal(out.channels, 2);
  assert.equal(out.programmes, 2); // the same events in every answer are kept once
  assert.equal(urls.length, 11);   // 6 hours back to 24 ahead, three hours a request
  const u = new URL(urls[0]);
  assert.equal(u.searchParams.get('lineupId'), 'DFLT');
  assert.equal(u.searchParams.get('postalCode'), '10001');
  assert.equal(u.searchParams.get('time'), String(Date.parse('2026-12-15T09:00:00Z') / 1000));
  assert.match(out.xml, /World News &amp; Tonight/);
  assert.match(out.xml, /<episode-num system="xmltv_ns">4\.11\.<\/episode-num>/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zap-'));
  await installXmltv(dir, Buffer.from(out.xml));
  const chans = await X.parseXmltv(path.join(dir, 'xmltv.xml'), -Infinity, Infinity);
  const abc = chans.find((c) => c.name === 'WABC');
  assert.equal(abc.number, '7');
  const news = abc.programmes[0];
  assert.equal(news.isNew, true);
  assert.equal(news.cc, true);
  assert.equal(news.hd, true);
  const hbo = chans.find((c) => c.name === 'HBO');
  assert.equal(L.genre(hbo.programmes[0]), 'movies');
  assert.equal(hbo.programmes[0].year, '2000');
  assert.equal(Z.buildXmltv([grid('2026-12-15T16:00Z')], { channels: 'hbo' }).channels, 1);
  await assert.rejects(Z.grabZap2it({ zipCode: '', guideDays: 1 }, { fetchImpl, delayMs: 0 }), /ZIP/);
  await assert.rejects(Z.grabZap2it({ zipCode: '1', lineupId: '' }, { fetchImpl, delayMs: 0 }), /account/);
  const R = require('../lib/remote');
  const zp = R.validateSettings({ zap2it: { enabled: true, zipCode: '10001', password: '' } }).patch.zap2it;
  assert.deepEqual(zp, { enabled: true, zipCode: '10001' }); // a blank password keeps the saved one
  assert.match(R.validateSettings({ zap2it: { lineupId: 'a b<' } }).error, /lineupId/);
});

test('SWO top half: what each screen names, and how it takes turns', () => {
  const S = require('../lib/swo');
  const M = 60000;
  const now = at(13, 4);
  const ch = (id, number, ...programmes) => ({ id, name: id, number, programmes });
  const show = (title, h, m, mins, extra) => p(at(h, m), at(h, m) + mins * M, { title, ...extra });
  const names = (list) => list.map((e) => `${e.channel.id} ${e.programme.title}`);
  const memory = new Map();

  // on now: not what ends within five minutes, news, adult or filler; the next visit goes on down the lineup
  const channels = [
    ch('A', '1', show('Ending', 12, 0, 68), show('Soon', 13, 8, 52)),
    ch('B', '2', show('Headlines', 13, 0, 60, { categories: ['News'] })),
    ch('C', '3', show('Paid Programming', 13, 0, 60)),
    ch('D', '4', show('D now', 13, 0, 60), show('D next', 14, 0, 60)),
    ch('E', '5', show('Late', 13, 0, 60, { rating: 'TV-Adult' })),
    ch('F', '6', show('F now', 12, 30, 60), show('F next', 13, 30, 60)),
    ch('G', '7', show('G now', 13, 0, 200), show('G next', 16, 20, 60)),
  ];
  assert.deepEqual(names(S.entries('now', channels, now, memory)), ['F F now', 'D D now', 'A Soon']); // by air time
  assert.deepEqual(names(S.entries('now', channels, now, memory)), ['D D now', 'G G now', 'A Soon']);
  // each screen keeps its own place; G's next one is over two hours away
  assert.deepEqual(names(S.entries('next', channels, now, memory)), ['A Soon', 'F F next', 'D D next']);

  const film = { categories: ['Movie'] };
  const movies = [
    ch('X', '10', show('One', 14, 0, 90, film), show('Two', 15, 20, 90, film)),
    ch('Y', '11', show('One', 14, 0, 90, film), show('On already', 12, 0, 90, film)),
    ch('PPV1', '12', show('Costs', 13, 30, 90, film)),
  ];
  // one within the hour is not enough, so it looks further ahead; each title once, no pay-per-view
  assert.deepEqual(names(S.entries('movies', movies, now, memory)), ['X One', 'X Two']);
  assert.deepEqual(S.entries('family', movies, now, memory), []); // then the plain picture is shown

  const game = (subTitle) => ({ categories: ['Sports'], subTitle });
  const sports = [ch('ESPN', '20', show('Talk', 13, 30, 30, game('')), show('Baseball', 14, 0, 120, game('Cubs at Cardinals')), show('Baseball', 16, 0, 120, game('Mets at Braves')))];
  assert.deepEqual(S.entries('sports', sports, now, memory).map((e) => e.programme.subTitle), ['Cubs at Cardinals', 'Mets at Braves']);

  // prime time: tonight's, or tomorrow's once it is over; also when it runs past midnight
  const day = 24 * 60 * M;
  assert.deepEqual(S.primeWindow(now, ['20:00', '23:00']), [at(20, 0), at(23, 0)]);
  assert.deepEqual(S.primeWindow(at(23, 30), ['20:00', '23:00']), [at(20, 0) + day, at(23, 0) + day]);
  assert.deepEqual(S.primeWindow(at(0, 30), ['22:00', '1:00']), [at(22, 0) - day, at(1, 0)]);
  const prime = [ch('P', '30', show('Seven', 19, 0, 60), show('Eight', 20, 0, 60), show('Nine', 21, 0, 60))];
  assert.deepEqual(names(S.entries('primetime', prime, now, memory)), ['P Eight']);
  assert.deepEqual(names(S.entries('primetime', prime, at(20, 58), memory)), ['P Nine']);
});

test('SWO top half: text, pictures and settings', () => {
  const S = require('../lib/swo');
  const R = require('../lib/remote');
  const channel = { id: '1', name: 'FREFMHD', number: '70' };
  const plain = (lines) => lines.map((l) => l.map((x) => x.badge || x.text || x).join(' '));
  const twilight = p(at(12, 0), at(14, 0), { title: 'Twilight', categories: ['Movie'], rating: 'TV-14 LV' });
  assert.deepEqual(plain(S.text({ channel, programme: twilight }, at(13, 4))),
    ['FREFM', 'Twilight rating_white_tv-14.png rating_white_lv.png', 'On Now', 'Ch\u00a070']);
  const tennis = p(at(13, 30), at(16, 0), { title: 'Australian Open', categories: ['Sports'], subTitle: 'Second Round' });
  assert.deepEqual(plain(S.text({ channel, programme: tennis }, at(13, 4))), ['FREFM', 'Australian Open', 'Second Round', '1:30p', 'Ch\u00a070']);
  assert.equal(plain(S.text({ channel, programme: tennis }, at(13, 4) - 24 * 3600000, 'spanish'))[3], 'Mañana 1:30p');

  const images = path.join(__dirname, '..', 'assets', 'images');
  for (const brand of Object.keys(S.BRANDS)) {
    for (const kind of [...Object.keys(S.SCREENS), 'generic', 'promo']) assert.ok(fs.existsSync(path.join(images, S.picture(kind, brand))), `${kind} ${brand}`);
  }

  // the shipped settings are the defaults, and what can't be used falls back to them
  const shipped = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8')).topHalf;
  assert.deepEqual(shipped, S.DEFAULTS);
  assert.deepEqual(S.options(undefined), S.DEFAULTS);
  assert.deepEqual(S.options({ mode: 'x', show: ['x'], brand: 'constructor', seconds: 'x', primeTime: ['8pm', '9pm'] }), S.DEFAULTS);
  assert.equal(S.options({ seconds: 1 }).seconds, 6);

  const topHalf = { mode: 'swo', show: ['movies', 'now'], brand: 'prevue', seconds: '20', primeTime: ['19:00', '22:00'] };
  const { patch } = R.validateSettings({ topHalf });
  assert.deepEqual(patch, { topHalf: { ...topHalf, seconds: 20 } });
  assert.equal(R.mergeSettings({ topHalf: { mode: 'swo', brand: 'prevue' } }, { topHalf: { mode: 'video' } }).topHalf.brand, 'prevue');
  for (const bad of [{ mode: 'x' }, { show: [] }, { show: ['x'] }, { brand: 'toString' }, { seconds: 1 }, { primeTime: ['20:00'] }, { primeTime: ['25:00', '1:00'] }]) {
    assert.ok(R.validateSettings({ topHalf: bad }).error, JSON.stringify(bad));
  }
});

test('remote control: every section of the page is in its menu, once', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'web', 'index.html'), 'utf8');
  const all = (re) => [...html.matchAll(re)].map((m) => m[1]).sort();
  const sections = all(/data-section="(\w+)"/g);
  assert.ok(sections.length);
  assert.deepEqual(all(/href="#\/(\w+)"/g), sections);
  assert.deepEqual(all(/<form [^>]*id="(\w+)-form"/g), sections);
});

test('weather panels: the art is there, and an unknown name gives the default', () => {
  const { PANELS, pick, shown } = require('../lib/weather-panels');
  for (const { file } of Object.values(PANELS)) assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'images', file)), file);
  assert.deepEqual(['kaboom', 'toString', undefined].map((id) => pick(id)), ['kaboom', 'network', 'network']);
  assert.deepEqual(shown({ background: 'ricola', sponsors: ['kaboom'] }), ['ricola']);
  assert.deepEqual(shown({ background: 'turns', sponsors: ['kaboom', 'nope', 'channel'] }), ['kaboom', 'channel']);
  assert.equal(shown({ background: 'turns' }).length, 4);
  assert.deepEqual(shown(undefined), ['network']);
});

test('own weather sponsors: uploaded, shown, and removed again', async () => {
  const R = require('../lib/remote');
  const { cleanName } = require('../lib/own-sponsors');
  assert.deepEqual(['../../x', " Joe's Pizza. ", 'a/b:c', '...'].map(cleanName), ['x', "Joe's Pizza", 'a b c', '']);
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-sponsors-'));
  const config = () => JSON.parse(fs.readFileSync(path.join(data, 'config.json'), 'utf8')).weather;
  fs.writeFileSync(path.join(data, 'config.json'), '{"weather":{"lat":36,"background":"ricola"}}');
  const port = 22000 + (process.pid % 2000);
  const changes = [];
  const stop = R.startRemote({ root: path.join(__dirname, '..'), data, port, host: '127.0.0.1', getStatus: () => ({}), onSettings: (c, patch) => changes.push(patch) });
  try {
    await new Promise((done) => setTimeout(done, 100));
    const base = `http://127.0.0.1:${port}`;
    const post = (url, body, type = 'application/json') => fetch(base + url, { method: 'POST', body, headers: { 'Content-Type': type, 'X-Requested-With': 'hollywood' } });
    const png = fs.readFileSync(path.join(__dirname, '..', 'assets', 'images', 'cc_white_y.png'));
    const add = (name, body = png) => post(`/api/sponsor?name=${encodeURIComponent(name)}`, body, 'image/png');
    assert.equal((await add("Joe's Pizza")).status, 200);
    assert.deepEqual(config(), { lat: 36, background: "own:Joe's Pizza" });
    const shown = await fetch(`${base}/weather-panel/${encodeURIComponent("own:Joe's Pizza")}`);
    assert.deepEqual([shown.status, shown.headers.get('content-type')], [200, 'image/png']);
    assert.equal((await fetch(`${base}/weather-panel/own:..%2F..%2Fconfig`)).status, 404);
    assert.equal((await add('x', 'not an image')).status, 400);
    assert.equal((await add('...')).status, 400);

    assert.equal((await post('/api/settings', JSON.stringify({ weather: { background: 'turns', sponsors: ['kaboom', "own:Joe's Pizza"] } }))).status, 200);
    assert.equal((await post('/api/settings', JSON.stringify({ weather: { background: 'own:nobody' } }))).status, 400);
    await add('Acme');
    assert.deepEqual(config().sponsors, ['kaboom', "own:Joe's Pizza", 'own:Acme']);
    await add('ACME'); // the same one again
    assert.equal(fs.readdirSync(path.join(data, 'custom', 'sponsors')).length, 2);
    assert.equal((await post('/api/sponsor/remove', '{"id":"own:Acme"}')).status, 200);
    assert.deepEqual(config().sponsors, ['kaboom', "own:Joe's Pizza"]);
    assert.equal((await post('/api/sponsor/remove', '{"id":"kaboom"}')).status, 404);
    assert.ok(changes.filter((p) => p.sponsorFile).length >= 4);
  } finally {
    stop();
    fs.rmSync(data, { recursive: true, force: true });
  }
});

test('remote control: guide size and scene switches', () => {
  const R = require('../lib/remote');
  assert.deepEqual(R.validateSettings({ guide: 'GRID Scrolling90' }).patch, { guide: 'GRIDSCROLLING90' });
  assert.deepEqual(R.validateSettings({ guide: '' }).patch, { guide: '' });
  assert.match(R.validateSettings({ guide: 'GRID999' }).error, /GRID999/);
  assert.deepEqual(R.validateSettings({ disable: ['weather', 'ppv', 'ppv'] }).patch, { disable: ['weather', 'ppv'] });
  assert.match(R.validateSettings({ disable: ['everything'] }).error, /scene/);
  assert.deepEqual(R.mergeSettings({ guide: { top: 300 } }, { guide: 'GRID206' }), { guide: 'GRID206' });
  // the page's guide sizes match the renderer's
  const src = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'guide.js'), 'utf8');
  const renderer = Object.fromEntries([...src.matchAll(/^\s+(GRID\w*): \[(\d+), (\d+)\]/gm)].map((m) => [m[1], [+m[2], +m[3]]]));
  const remote = fs.readFileSync(path.join(__dirname, '..', 'lib', 'remote.js'), 'utf8');
  const page = Object.fromEntries([...remote.matchAll(/(GRID\w*): \[(\d+), (\d+)\]/g)].map((m) => [m[1], [+m[2], +m[3]]]));
  assert.deepEqual(page, renderer);
});

test('remote control: scrolling or paging, and pausing every few rows', () => {
  const R = require('../lib/remote');
  assert.deepEqual(R.validateSettings({ scrollMode: 'page', pageSeconds: '8' }).patch, { scrollMode: 'page', pageSeconds: 8 });
  assert.match(R.validateSettings({ scrollMode: 'sideways' }).error, /scrollMode/);
  assert.deepEqual(R.validateSettings({ scrollMode: 'scroll', speed: '0' }).patch, { scrollMode: 'scroll', speed: 0 });
  assert.equal(R.mergeSettings({ speed: 2 }, { speed: 0 }).speed, 0);
  for (const speed of [10, -1, 1.5, '', 'fast']) assert.match(R.validateSettings({ speed }).error, /speed/);
  assert.deepEqual(R.validateSettings({ pauses: { everyRows: '4', seconds: 2.5, weather: 0, screenful: 1 } }).patch.pauses, { everyRows: 4, seconds: 2.5, weather: false, screenful: true });
  assert.match(R.validateSettings({ pauses: { everyRows: -1 } }).error, /everyRows/);
  assert.deepEqual(R.mergeSettings({ pauses: { promo: 2, headerChange: { movies: true } } }, { pauses: { everyRows: 3 } }).pauses,
    { promo: 2, headerChange: { movies: true }, everyRows: 3 });
});

test('scroll speeds: the ten of the original, in whole lines', () => {
  // the rates UVPrevueGrid.dll has for the same ten, in thousandths of a line a second
  assert.deepEqual(Scroll.SPEEDS.map((_, i) => Math.round(Scroll.rate(i) * 1000)),
    [17126, 19980, 19980, 23976, 29970, 29970, 39960, 59940, 59940, 119880]);
  const moves = (speed, hz, frames) => {
    const clock = Scroll.fieldClock(Scroll.SPEEDS[speed]);
    return Array.from({ length: frames }, () => clock.advance(1 / hz));
  };
  assert.deepEqual(moves(2, 60, 9), [0, 0, 1, 0, 0, 1, 0, 0, 1]);
  assert.deepEqual(moves(7, 60, 4), [0, 2, 0, 2]);
  assert.deepEqual(moves(9, 60, 3), [2, 2, 2]);
  // no beat against the field rate: a minute of 60 Hz frames never stretches or shortens a step
  assert.ok(moves(2, 60, 3600).every((n, i) => n === (i % 3 === 2 ? 1 : 0)));
  // other refresh rates keep the speed and still move whole lines
  for (const hz of [50, 75, 120, 144, 165, 240]) {
    const all = moves(2, hz, hz * 60);
    assert.ok(all.every(Number.isInteger));
    assert.ok(Math.abs(all.reduce((a, b) => a + b, 0) / 60 - 19.98) < 0.2, `${hz} Hz`);
  }
});

test('scroll speed of a config from before there was `speed`', () => {
  assert.equal(Scroll.speedOf({}), 2);
  assert.equal(Scroll.speedOf({ speed: 0 }), 0);
  assert.equal(Scroll.speedOf({ speed: 12 }), 2);
  assert.equal(Scroll.speedOf({ speed: 'fast', scrollSpeed: 60 }), 2);
  assert.equal(Scroll.speedOf({ scrollMode: 'continuous', scrollSpeed: 22 }), 2);
  assert.equal(Scroll.speedOf({ scrollMode: 'continuous', scrollSpeed: 60, tulsa: { lines: 1, fields: 3 } }), 8);
  assert.equal(Scroll.speedOf({ scrollMode: 'tulsa', scrollSpeed: 60, tulsa: { lines: 1, fields: 2 } }), 5);
  assert.equal(Scroll.speedOf({ scrollMode: 'tulsa', tulsa: { fields: 'x' } }), 2);
});

/** Scrolls a buffer at 60 Hz: where it held, for how many frames, and how far it went. */
function run(s, frames) {
  const holds = [];
  let at = 0;
  let held = false;
  for (let i = 0; i < frames; i++) {
    at += s.advance(1 / 60);
    if (s.holding && !held) holds.push({ at, frames: 0 });
    if (s.holding) holds.at(-1).frames++;
    held = s.holding;
  }
  return { holds, at };
}

test('a hold stops the scroll with the row exactly at the top, for its full time', () => {
  for (let speed = 0; speed < 10; speed++) {
    const s = Scroll.create({ speed, view: 100 });
    for (const height of [47, 48, 33]) s.append({ height, hold: height === 33 ? 0 : 3 });
    s.append({ height: 200, hold: 2 });
    s.append({ height: 300 });
    const { holds } = run(s, 2500);
    assert.deepEqual(holds, [{ at: 0, frames: 180 }, { at: 47, frames: 180 }, { at: 128, frames: 120 }], `speed ${speed}`);
  }
});

test('a rebuilt grid goes on from the same line, with the rest of its hold', () => {
  const s = Scroll.create({ speed: 8, view: 100 });
  const fill = () => { for (let i = 0; i < 6; i++) s.append({ height: 48, hold: 3 }); };
  fill();
  s.moveTo(48, 1);
  assert.deepEqual(run(s, 120).holds, [{ at: 0, frames: 59 }, { at: 48, frames: 13 }]); // not the full 3 seconds again
  s.clear();
  fill();
  s.moveTo(50);
  assert.equal(run(s, 60).holds[0].at, 46);
});

test('the scroll never goes past the rows there are', () => {
  const s = Scroll.create({ speed: 9, view: 100 });
  s.append({ height: 151 });
  assert.equal(run(s, 600).at, 51);
  s.append({ height: 50 });
  assert.equal(run(s, 600).at, 50);
});

test('the next bar pushes the header out line by line, and holds once it is in place', () => {
  const s = Scroll.create({ speed: 8, view: 100 });
  s.append({ height: 60 });
  s.append({ height: 24, bar: true, hold: 3 });
  s.append({ height: 400 });
  const seen = [];
  while (!s.holding) { s.advance(1 / 60); seen.push(s.header(24)); }
  assert.equal(s.position, 84); // the row below the bar is at the top of the window
  assert.deepEqual(seen.filter((h) => h.push).map((h) => h.push), Array.from({ length: 23 }, (_, i) => -1 - i));
  assert.deepEqual(seen.at(-1), { current: 1, push: 0 });
  assert.ok(seen.slice(0, -1).every((h) => h.current === -1));
  // rows leave the buffer without a jump
  assert.equal(s.drop(24), true);
  assert.equal(s.position, 24);
  assert.equal(s.drop(24), false);
  assert.equal(s.header(24).current, 0);
});

test('full sets: the stops of the Mexican recording', () => {
  // Los Mochis, 24 May 2009, 2:59-3:00: from channel 2 on, with the date line first. The window there
  // shows a little over two rows; the third fills the set and is cut off while the scroll holds.
  const rows = [24, 48, 48, /**/ 48, 48, 48, /**/ 48, 48, 48, /**/ 48, 48, 94, /**/ 48, 72, /**/ 48, 48, 48, /**/ 48, 48, 48, /**/ 94, 48, /**/ 48, 48, 48];
  const s = Scroll.create({ speed: 2, view: 118 });
  for (const height of rows) s.append({ height, scene: 'listings', full: 3 });
  s.append({ height: 300, scene: 'listings' });
  const { holds } = run(s, 6000);
  // seconds of movement between holds, times 19.98 lines: 120.5, 145.3, 145.3, 191, 120.7, 144.3, 144.5, 142.5
  assert.deepEqual(holds.slice(1).map((h, i) => h.at - holds[i].at), [120, 144, 144, 190, 120, 144, 144, 142]);
});

test("a scene's first set holds even when it doesn't fill the window; the listings' last doesn't", () => {
  const s = Scroll.create({ speed: 9, view: 100 });
  for (const height of [60, 60, 60]) s.append({ height, scene: 'listings', full: 3 });
  s.append({ height: 24, bar: true });
  s.append({ height: 40, scene: 'movies', full: 2, last: true });
  s.append({ height: 400, scene: 'weather' });
  assert.deepEqual(run(s, 1500).holds.map((h) => h.at), [0, 204]);
});

test('yellow (Gold) cell text: start time first, movie details, no NEW or HD', () => {
  const at = (h, m) => Date.UTC(2026, 11, 21, h, m) + new Date(Date.UTC(2026, 11, 21)).getTimezoneOffset() * 60000;
  const movie = { title: 'Crossing', start: at(20, 15), stop: at(22, 15), rating: 'R', year: '2000', actors: ['A B', 'C D', 'E F'],
    desc: 'Three couriers.', cc: true, hd: true, isNew: true, categories: ['Movie'] };
  const parts = L.goldCellText({ programme: movie, span: L.SLOTS });
  assert.equal(parts[0], '(8:15)');
  assert.equal(parts[1], ' "Crossing"');
  assert.ok(parts.some((x) => x.badge === 'rating_white_r.png'));
  assert.ok([' (2000)', ' A B,', ' C D.', '  Three couriers.', ' (2:00)'].every((x) => parts.includes(x)));
  assert.ok(!parts.some((x) => x.badge && /new|hdtv/.test(x.badge)));
  const show = { title: 'News', start: at(20, 0), stop: at(20, 30), desc: 'Headlines', categories: ['News'] };
  assert.deepEqual(L.goldCellText({ programme: show, span: 1 }), ['News']);
});

test('blue theme: art exists and the cell templates follow the hg packages', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'themes.js'), 'utf8');
  const THEMES = new Function('Layout', `${src}; return THEMES;`)(L);
  const B = THEMES.blue.images;
  const want = [B.timebar, 'hgnd_tab_header_timebox_full_dtv.png', B.banner, B.weather, B.clock, B.channel, B.background,
    B.dateline, B.footer, B.left, B.right, B.titleBar.file, 'hg_weather_grid.png', ...['purple', 'green', 'red', 'grey'].map(B.tab)];
  for (const k of ['', 'movies', 'sports', 'ppv', 'family']) for (let s = 1; s <= 3; s++) want.push(B.cell(k, s, 2, false));
  for (const k of ['movies', 'sports', 'ppv', 'family']) for (let l = 2; l <= 6; l++) want.push(B.cell(k, 3, l, true));
  for (const k of ['movies', 'sports', 'kids', 'hdtv', 'plex', 'ppv', 'ondemand']) for (let l = 1; l <= 6; l++) want.push(B.summary(k, null, l));
  for (const c of ['', 'Movie', 'Sports']) for (let l = 1; l <= 6; l++) want.push(B.summary('source', { categories: [c] }, l));
  for (let l = 1; l <= 5; l++) want.push(B.message(l));
  for (const i of ['cloudy', 'fog', 'hail', 'mclear', 'mist', 'ncloudy', 'night', 'nmclear', 'nptlycld', 'overcast', 'ptlycld', 'rain',
    'showers', 'sleet', 'snow', 'sunny', 'thndrstr']) want.push(`${i}_sponsor.png`);
  const missing = [...new Set(want)].filter((f) => !fs.existsSync(path.join(__dirname, '..', 'assets', 'images', f)));
  assert.deepEqual(missing, []);
  const at = (h, m) => new Date(2026, 11, 21, h, m).getTime();
  const p = { title: 'Crossing', start: at(20, 15), stop: at(22, 15), rating: 'R', year: '2000', actors: ['A B', 'C D'], desc: 'Couriers.',
    hd: true, cc: true, isNew: true, categories: ['Movie'] };
  const parts = L.blueCellText({ programme: p, span: 1 });
  assert.equal(parts[0], '"Crossing"');
  assert.ok(['(8:15\u00a0pm)', ' (2000)', ' A B,', ' C D.', ' (2:00)'].every((x) => parts.includes(x)));
  assert.ok(!parts.includes(' Couriers.'));                                  // the synopsis only when expanded
  assert.ok(L.blueCellText({ programme: p, span: L.SLOTS }).includes(' Couriers.'));
  assert.ok(!parts.some((x) => x.badge === 'air_type_new.png'));
});

test('remote control: settings and listings go to the data folder when there is one', async () => {
  const R = require('../lib/remote');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-data-'));
  const root = path.join(__dirname, '..');
  const before = fs.readFileSync(path.join(root, 'config.json'), 'utf8');
  fs.writeFileSync(path.join(data, 'config.json'), '{"theme":"silver"}');
  const port = 18000 + (process.pid % 2000);
  const stop = R.startRemote({ root, data, port, host: '127.0.0.1', getStatus: () => ({ status: {}, channels: [] }), onSettings: () => {} });
  try {
    await new Promise((done) => setTimeout(done, 100));
    const headers = { 'Content-Type': 'application/json', 'X-Requested-With': 'hollywood' };
    const res = await fetch(`http://127.0.0.1:${port}/api/settings`, { method: 'POST', headers, body: '{"theme":"blue"}' });
    assert.equal(res.status, 200);
    assert.equal(JSON.parse(fs.readFileSync(path.join(data, 'config.json'), 'utf8')).theme, 'blue');
    assert.equal(fs.readFileSync(path.join(root, 'config.json'), 'utf8'), before);
    assert.equal((await fetch(`http://127.0.0.1:${port}/`)).status, 200); // the page itself still comes from the app folder
  } finally {
    stop();
    fs.rmSync(data, { recursive: true, force: true });
  }
});

test('settings files: a byte order mark is fine, a mistake is never taken for an empty file', async () => {
  const F = require('../lib/files');
  const R = require('../lib/remote');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-files-'));
  const file = path.join(dir, 'config.json');
  assert.equal(F.readJson(file, 'none'), 'none');
  fs.writeFileSync(file, '\uFEFF{"theme":"blue"}');
  assert.deepEqual(F.readJson(file), { theme: 'blue' });

  const broken = '{"theme":"blue", "remote": {"password": "x"},}';
  fs.writeFileSync(file, broken);
  fs.writeFileSync(path.join(dir, 'messages.json'), '[{"text":"Hi" "at":"start"}]');
  const port = 20000 + (process.pid % 2000);
  const stop = R.startRemote({ root: path.join(__dirname, '..'), data: dir, port, host: '127.0.0.1', getStatus: () => ({ status: {}, channels: [] }), onSettings: () => {}, onMessages: () => {} });
  const warn = console.warn;
  console.warn = () => {};
  try {
    await new Promise((done) => setTimeout(done, 100));
    const headers = { 'Content-Type': 'application/json', 'X-Requested-With': 'hollywood' };
    const url = `http://127.0.0.1:${port}`;
    const res = await fetch(`${url}/api/settings`, { method: 'POST', headers, body: '{"theme":"black"}' });
    assert.equal(res.status, 500);
    assert.match((await res.json()).error, /config\.json could not be read/);
    assert.equal(fs.readFileSync(file, 'utf8'), broken);
    // the broken messages are kept beside the new ones
    assert.equal((await fetch(`${url}/api/messages`, { method: 'PUT', headers, body: '[]' })).status, 200);
    assert.match(fs.readFileSync(path.join(dir, 'messages.json.broken'), 'utf8'), /"Hi" "at"/);
    // over the limit: a reply, not a dropped connection
    const big = await fetch(`${url}/api/settings`, { method: 'POST', headers, body: 'x'.repeat(300 * 1024) });
    assert.equal(big.status, 413);
    assert.match(R.validateSettings({ disable: ['constructor'] }).error, /scene names/);
  } finally {
    console.warn = warn;
    stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('replacing a file waits for a program that has it open', () => {
  const { replaceFile } = require('../lib/files');
  let tries = 0;
  const busy = (n, code) => () => { if (++tries < n) throw Object.assign(new Error(code), { code }); };
  replaceFile('a', 'b', busy(3, 'EPERM'));
  assert.equal(tries, 3);
  assert.throws(() => replaceFile('a', 'b', busy(9, 'ENOSPC')), /ENOSPC/);
});

test('changed files are noticed once they are complete, also without file events', async () => {
  const { watchFiles } = require('../lib/files');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-watch-'));
  const seen = [];
  const real = fs.watch;
  fs.watch = () => { throw new Error('not here'); };
  const warn = console.warn;
  console.warn = () => {};
  const stop = watchFiles(dir, ['xmltv.xml'], (name) => seen.push([name, fs.readFileSync(path.join(dir, name), 'utf8')]), { pollMs: 20, settleMs: 150 });
  fs.watch = real;
  console.warn = warn;
  try {
    fs.writeFileSync(path.join(dir, 'other.txt'), 'x');
    fs.writeFileSync(path.join(dir, 'xmltv.xml'), 'half');
    await new Promise((r) => setTimeout(r, 80));
    fs.appendFileSync(path.join(dir, 'xmltv.xml'), ' whole');
    await new Promise((r) => setTimeout(r, 600));
    assert.deepEqual(seen, [['xmltv.xml', 'half whole']]);
  } finally {
    stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('files left in the old app folder are brought over once', () => {
  const { moveOldFiles } = require('../lib/move-old');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-move-'));
  const put = (name, text) => { fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true }); fs.writeFileSync(path.join(root, name), text); };
  const get = (name) => fs.readFileSync(path.join(root, name), 'utf8');
  const log = console.log;
  console.log = () => {};
  try {
    put('config.json', 'shipped');
    assert.deepEqual(moveOldFiles(root), []);
    put('app/config.json', 'mine');
    put('app/xmltv.xml', 'listings');
    put('app/custom/logo.png', 'logo');
    assert.deepEqual(moveOldFiles(root), ['xmltv.xml', 'custom', 'config.json']);
    assert.deepEqual(['config.json', 'config.json.before-move', 'xmltv.xml', 'custom/logo.png'].map(get), ['mine', 'shipped', 'listings', 'logo']);
    put('app/xmltv.xml', 'older');
    put('app/config.json', 'again');
    assert.deepEqual(moveOldFiles(root), []);
    assert.deepEqual(['config.json', 'xmltv.xml'].map(get), ['mine', 'listings']);
  } finally {
    console.log = log;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('listings: programmes outside the window are counted but not kept', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-window-'));
  const file = path.join(dir, 'x.xml');
  const prog = (start, stop, title) => `<programme channel="a" start="${start} +0000"${stop ? ` stop="${stop} +0000"` : ''}><title>${title}</title></programme>`;
  fs.writeFileSync(file, `<tv><channel id="a"><display-name>ABC</display-name></channel><channel id="z"><display-name>ZZZ</display-name><lcn>none</lcn></channel>
    ${prog('20261210100000', '20261210110000', 'Old')}${prog('20261212100000', '', 'Open')}${prog('20261212123000', '20261212130000', 'Next')}
    ${prog('20261220100000', '20261220110000', 'Far')}</tv>`);
  try {
    const day = [Date.UTC(2026, 11, 12, 9), Date.UTC(2026, 11, 12, 12)];
    const [a] = (await X.parseXmltv(file, ...day)).filter((c) => c.id === 'a');
    assert.deepEqual(a.programmes.map((x) => [x.title, x.stop]), [['Open', Date.UTC(2026, 11, 12, 12, 30)]]);
    assert.deepEqual(await X.countXmltv(file), { channels: 2, programmes: 4 });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('listings: a download for an address that was changed meanwhile is thrown away', async () => {
  const { startXmltvPull } = require('../lib/listings');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-pull-'));
  const reports = [];
  let answer;
  const pull = startXmltvPull({ url: 'http://old.local/x.xml' }, dir, (s) => reports.push(s), () => new Promise((r) => { answer = r; }));
  try {
    pull.stop();
    answer({ ok: true, status: 200, headers: new Map(), arrayBuffer: async () => Buffer.from('<tv><channel id="a"/></tv>') });
    await new Promise((r) => setTimeout(r, 200));
    assert.deepEqual(reports, []);
    assert.equal(fs.existsSync(path.join(dir, 'xmltv.xml')), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('zap2it grab stops when its settings change; damaged video is reported', async () => {
  const Z = require('../lib/zap2it');
  let asked = 0;
  const fetchImpl = async () => { asked++; return { ok: true, json: async () => ({ channels: [] }) }; };
  await assert.rejects(Z.grabZap2it({ zipCode: '55555' }, { fetchImpl, delayMs: 0, cancelled: () => asked >= 2 }), /settings were changed/);
  assert.equal(asked, 2);
  assert.throws(() => V.segmenter(() => {})(Buffer.alloc(16)), /damaged/);
});

test('custom themes: the example is sound, and mistakes leave out only their own part', () => {
  const C = require('../lib/custom-themes');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "guide's themes "));
  const themes = path.join(data, 'custom', 'themes');
  const put = (file, text) => { fs.mkdirSync(path.dirname(path.join(themes, file)), { recursive: true }); fs.writeFileSync(path.join(themes, file), text); };
  try {
    assert.deepEqual(C.themeIds(data), []);
    fs.cpSync(path.join(__dirname, '..', 'examples', 'themes', 'ocean'), path.join(themes, 'ocean'), { recursive: true });
    put('mine/theme.json', JSON.stringify({ base: 'blue', blueHeader: 'nownext', sizes: { rowHeight: 60, top: 'x', depth: 1 },
      colors: { listings: '#fff', movies: { text: 'red;} body{', shadow: 'none' }, sky: 'red' },
      fonts: { header: '../ocean/x.ttf', clock: { file: 'c.ttf', size: 99 } } }));
    put('mine/c.ttf', '');
    put('mine/images/HG_Clock.png', '');
    put('mine/images/cells/shark_1x2.png', '');
    put('broken/theme.json', '{"base":');
    put('silver/theme.json', '{}'); // a built-in theme's name
    put('.hidden/theme.json', '{}');
    assert.deepEqual(C.themeIds(data), ['broken', 'mine', 'ocean']);

    const ocean = C.loadTheme(data, 'ocean');
    assert.deepEqual([ocean.name, ocean.base, ocean.problems], ['Ocean', 'silver', []]);
    assert.ok(Object.values(ocean.images).every((url) => url.startsWith('file:') && !url.includes("'")));

    const mine = C.loadTheme(data, 'mine');
    assert.deepEqual(mine.sizes, { rowHeight: 60 });
    assert.deepEqual(mine.colors, { listings: { text: '#fff' }, movies: { shadow: 'none' } });
    assert.deepEqual(Object.keys(mine.fonts), ['clock']);
    assert.ok(mine.images['cells/shark_1x2.png']);
    assert.equal(mine.problems.length, 7, mine.problems.join('\n'));

    assert.match(C.loadTheme(data, 'broken').problems[0], /theme\.json/);
    assert.equal(C.loadTheme(data, '../themes/mine'), null);

    const run = C.applyTheme({ theme: 'mine', blueHeader: 'times', message: 'Hi' }, data);
    assert.deepEqual(run.config, { theme: 'blue', blueHeader: 'nownext', message: 'Hi' });
    assert.equal(run.custom.id, 'mine');
    assert.deepEqual(C.applyTheme({ theme: 'black' }, data), { config: { theme: 'black' }, custom: null });
    const warn = console.warn;
    console.warn = () => {};
    assert.equal(C.applyTheme({ theme: 'gone' }, data).config.theme, 'silver');
    console.warn = warn;
  } finally {
    fs.rmSync(data, { recursive: true, force: true });
  }
});

test('custom themes: sizes and styles are laid over the base theme', () => {
  const S = require('../renderer/custom-theme');
  const { PARTS } = require('../lib/custom-themes');
  assert.deepEqual(Object.keys(S.SELECTORS), PARTS);
  const base = { gridTop: 240, gridHeight: 220, bar: 24, channelWidth: 148, columnWidth: 175, rowHeight: 48, pageRows: 3, expands: true };
  assert.deepEqual(S.sized(base, {}), base);
  const T = S.sized(base, { top: 200, rowHeight: 60, channelWidth: 240 });
  assert.deepEqual([T.gridTop, T.gridHeight, T.columnWidth, T.pageRows], [200, 260, 160, 3]);
  const none = { base: 'silver', colors: {}, fonts: {}, images: {} };
  assert.equal(S.css(none, base, base), '');
  const css = S.css({ ...none, colors: { background: '#123', clock: { text: 'red', shadow: 'none' } }, fonts: { header: { size: 20 } } }, base, T);
  assert.match(css, /#guide #clock \{ color: red; \}/);
  assert.match(css, /#guide \.timebar span \{ font-family: 'Custom header', sans-serif; font-size: 20px; \}/);
  assert.match(css, /\.slot \{ width: 160px; \}/);
});

test('remote control: custom themes are listed and can be chosen', async () => {
  const R = require('../lib/remote');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-data-'));
  fs.mkdirSync(path.join(data, 'custom', 'themes', 'My theme'), { recursive: true });
  const port = 20000 + (process.pid % 2000);
  const stop = R.startRemote({ root: path.join(__dirname, '..'), data, port, host: '127.0.0.1', getStatus: () => ({ status: {}, channels: [] }), onSettings: () => {} });
  try {
    await new Promise((done) => setTimeout(done, 100));
    const url = `http://127.0.0.1:${port}/api`;
    const state = await (await fetch(`${url}/state`)).json();
    assert.deepEqual(state.themes, ['silver', 'black', 'yellow', 'blue', 'My theme']);
    assert.equal(state.customThemes['My theme'].base, 'silver');
    const set = (theme) => fetch(`${url}/settings`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'hollywood' }, body: JSON.stringify({ theme }) });
    assert.equal((await set('My theme')).status, 200);
    assert.equal((await set('pink')).status, 400);
    assert.equal(JSON.parse(fs.readFileSync(path.join(data, 'config.json'), 'utf8')).theme, 'My theme');
  } finally {
    stop();
    fs.rmSync(data, { recursive: true, force: true });
  }
});

const Out = require('../lib/output');

test('output: settings are checked, and gaps and mistakes get the defaults', () => {
  assert.deepEqual(Out.checkOutput({ hls: true, port: '8091', udp: ' udp://239.1.1.1:1234 ', fps: 60, bitrate: '2500k', other: 1 }).output,
    { hls: true, port: 8091, udp: 'udp://239.1.1.1:1234', fps: 60, bitrate: '2500k' });
  for (const bad of [{ hls: 'yes' }, { port: 0 }, { port: '' }, { udp: 'http://x:1' }, { udp: 'udp://239.1.1.1' }, { udp: 'udp://a:70000' },
    { udp: 'udp://a:1|[f=mp4]/tmp/x' }, { fps: 5 }, { bitrate: '3' }, { bitrate: '0M' }]) {
    assert.ok(Out.checkOutput(bad).error, JSON.stringify(bad));
  }
  const { hls, udp, fps, problems } = Out.outputOptions({ hls: true, fps: 'fast' }, {});
  assert.deepEqual([hls, udp, fps, problems.length], [true, '', 30, 1]);
  assert.equal(Out.outputOptions(undefined, {}).hls, false);
});

test('output: in Docker HLS is always on and the environment wins', () => {
  const o = Out.outputOptions({ hls: false, port: 9000, udp: 'udp://10.0.0.1:1', fps: 60 }, { GUIDE_OUTPUT: 'docker', STREAM_FPS: '25' });
  assert.deepEqual([o.hls, o.port, o.udp, o.fps, o.locked], [true, 8090, 'udp://10.0.0.1:1', 25, ['hls', 'port', 'fps']]);
  assert.equal(Out.outputOptions({ fps: 60 }, { STREAM_FPS: '25' }).fps, 60);
});

test('output: one encode goes to each place that is on', () => {
  const list = (o) => Out.ffmpegArgs(['-i', 'pipe:0'], { ...Out.DEFAULTS, ...o }).at(-1).split('|');
  assert.equal(list({}).length, 1);
  assert.match(list({ hls: true })[1], /f=hls.*guide\.m3u8$/);
  assert.match(list({ udp: 'udp://@239.1.1.1:1234' })[1], /^\[f=mpegts:.*\]udp:\/\/239\.1\.1\.1:1234\?pkt_size=1316$/);
  assert.match(list({ udp: 'udp://239.1.1.1:1234?ttl=4' })[1], /\?ttl=4&pkt_size=1316$/);
  assert.match(list({ udp: 'rtp://10.0.0.5:5004' })[1], /^\[f=rtp_mpegts:.*\]rtp:\/\/10\.0\.0\.5:5004$/);
});

test('output: the guide must not play its own output', () => {
  const feeds = (a, b) => Out.feedsBack(a, b, ['192.168.1.5']);
  for (const [out, input] of [['udp://127.0.0.1:6767', 'udp://127.0.0.1:6767'], ['udp://192.168.1.5:6767', 'udp://@:6767'],
    ['udp://localhost:6767?pkt_size=1316', 'udp://0.0.0.0:6767'], ['udp://239.1.1.1:1234', 'udp://@239.1.1.1:1234']]) assert.ok(feeds(out, input), `${out} ${input}`);
  for (const [out, input] of [['udp://127.0.0.1:6768', 'udp://127.0.0.1:6767'], ['udp://192.168.1.9:6767', 'udp://0.0.0.0:6767'],
    ['', 'udp://0.0.0.0:6767'], ['udp://127.0.0.1:6767', 'http://127.0.0.1:6767/x.ts']]) assert.ok(!feeds(out, input), `${out} ${input}`);
});

const Mini = require('../lib/miniguide');

test('mini guide: two channels a page, now and next, as recorded at 4:24', () => {
  const channel = (number, name, ...programmes) => ({ id: name, name, number, programmes });
  const channels = [
    channel('48', 'DISNEY', p(at(16, 0), at(16, 30), { title: 'Over' }), p(at(16, 30), at(17, 0), { title: 'Hannah Montana' }), p(at(17, 0), at(17, 30), { title: 'Cory in the House' })),
    channel('49', 'DARK', p(at(16, 0), at(23, 0), { title: 'Off Air' })),
    channel('50', 'TVLAND', p(at(16, 0), at(17, 0), { title: 'Gunsmoke', shortTitle: 'Guns' }), p(at(17, 0), at(18, 0), { title: 'Gunsmoke' })),
    channel('51', 'EMPTY'),
    channel('55', 'A&E', p(at(16, 30), at(17, 0), { title: 'Parking Wars' })),
  ];
  const first = Mini.page(channels, 0, at(16, 24));
  assert.deepEqual(first.lines[0], { channel: '48', name: 'DISNEY', shows: [{ time: '4:30p', title: 'Hannah Montana' }, { time: '5:00p', title: 'Cory in the House' }] });
  assert.deepEqual(first.lines[1].shows, [{ time: '4:00p', title: 'Guns' }, { time: '5:00p', title: 'Gunsmoke' }]);
  assert.deepEqual([first.next, first.ended], [3, false]);
  // the first channel follows the last
  const second = Mini.page(channels, first.next, at(16, 24));
  assert.deepEqual([second.lines.map((l) => l.name), second.ended], [['A&E', 'DISNEY'], true]);
  // before :18 the half hour that is on still counts
  assert.equal(Mini.page(channels, 0, at(16, 10)).lines[0].shows[0].title, 'Over');
  // nothing to show, one channel, or a list that has become shorter
  assert.deepEqual(Mini.page([], 4, at(16, 24)).lines, []);
  assert.deepEqual(Mini.page([channels[1], channels[3]], 0, at(16, 24)).lines, []);
  assert.equal(Mini.page([channels[0]], 9, at(16, 24)).lines.length, 1);
});

test('mini guide settings are checked, merged and shipped at their defaults', () => {
  const R = require('../lib/remote');
  assert.equal(Mini.look('mini guide').look, 'red');
  assert.equal(Mini.look('MINIGUIDEBLACK').look, 'black');
  for (const other of ['', 'GRID 206', undefined, { top: 300, bottom: 480 }, 'constructor']) assert.equal(Mini.look(other), null);
  assert.deepEqual(Mini.options({ seconds: 'x', messages: 'no' }), Mini.DEFAULTS);
  const { patch } = R.validateSettings({ guide: 'Mini Guide', miniGuide: { seconds: '8', messages: [' On Now ', '', 5] } });
  assert.deepEqual(patch, { guide: 'MINIGUIDE', miniGuide: { seconds: 8, messages: ['On Now', '5'] } });
  assert.deepEqual(R.mergeSettings({ miniGuide: { seconds: 5, messages: ['a'] } }, { miniGuide: { seconds: 9 } }).miniGuide, { seconds: 9, messages: ['a'] });
  for (const bad of [{ seconds: 1 }, { seconds: 'x' }, { messages: 'a' }]) assert.ok(R.validateSettings({ miniGuide: bad }).error, JSON.stringify(bad));
  const shipped = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8')).miniGuide;
  assert.deepEqual(shipped, Mini.DEFAULTS);
});

test('the downloaded app writes demo listings only where there are none of the user\'s own', () => {
  const { wantsSample, inHome } = require('../lib/app-data');
  const { writeSample } = require('../scripts/make-sample');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-data-'));
  try {
    const file = path.join(inHome(dir), 'xmltv.xml');
    assert.equal(wantsSample(file), true);
    writeSample(file);
    assert.equal(wantsSample(file), false);
    assert.equal(wantsSample(file, Date.now() + 25 * 3600000), true); // a day later the demo is made again
    fs.writeFileSync(file, '<?xml version="1.0"?>\n<tv generator-info-name="mine"></tv>');
    assert.equal(wantsSample(file, Date.now() + 25 * 3600000), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
