'use strict';
// Writes a demo xmltv.xml around the current time. Never overwrites an existing one
// unless run with --force.
const fs = require('fs');
const path = require('path');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const stamp = (ms) => `${new Date(ms).toISOString().replace(/[-:T]/g, '').slice(0, 14)} +0000`;
const M = 60000;

const show = (title, mins = 30, extra = {}) => ({ title, mins, ...extra });
const movie = (title, year, mins, rating, actors, desc) =>
  ({ title, year, mins, rating, actors, desc, category: 'Movie' });
const sport = (title, sub, mins) => ({ title, sub, mins, category: 'Sports' });

const lineup = [
  ['KLJB', 11, [show('The Orville', 60), show("FOX 18 Nine O'Clock News", 30, { isNew: true, cc: true, hd: true }), show('Fox 18 News at 9:30')]],
  ['IPTV', 12, [show('In Situ: Impressions'), show('Elizabeth Murray: American Masters', 90, { rating: 'TV-PG', cc: true })]],
  ['TBS', 13, [movie('Night of the Lantern', '2016', 180, 'PG-13', ['Dana Reyes', 'Cole Whitman'],
    'A lighthouse keeper and a stranded pilot race to restore the only signal on the coast before the worst storm in a century arrives.'),
  { ...movie('Paper Harbor', '2011', 90, 'PG', ['Mina Cross'], 'A mapmaker finds a town that is not on the map.'), stars: { Critics: '2/4', Viewers: '4/5' } }]],
  ['SHO', 15, [{ ...movie('Sweet Marigold', '2017', 95, 'R', ['Jon Avery', 'Christine Vale'], 'A florist returns home.'), stars: { 'TV Guide': '3/4', Viewers: '3/4', Critics: '2/4' } },
    { ...movie('Crossing', '2000', 145, 'R', ['Luis Ortega'], 'Three couriers, one border.'), stars: { 'TV Guide': '4/4' } }]],
  ['HBO', 17, [show('Drew Michael', 60), show('Real Time', 60, { rating: 'TV-MA', isNew: true })]],
  ['ESPN', 26, [sport('MLB Baseball', 'Chicago Cubs at St. Louis Cardinals', 180), show('SportsCenter', 60)]],
  ['DISNEY', 28, [show('Stuck in the Middle', 40, { rating: 'TV-G', category: 'Children' }), show("Bunk'd", 25, { category: 'Children' }), show("Bunk'd", 25, { category: 'Children' })]],
  ['TOON', 32, [show('American Dad!', 30, { rating: 'TV-14 LV' }), show("Bob's Burgers", 30, { rating: 'TV-PG' })]],
  ['HIST', 37, [show('Ancient Aliens: Declassified', 60), show('In Search Of', 60)]],
  ['UNIV', 40, [show('Noticias Univision', 30), show('Amor Eterno', 60)]],
  ['TVGN', 46, [show('Look-A-Like', 30, { isNew: true, desc: 'Fans get a star makeover.' }), show('Hollywood on Set', 30, { desc: 'Behind the scenes of new movies.' })]],
  ['FOOD', 50, [show('Holiday Baking Championship', 60, { isNew: true, category: 'Special' }), show('Kitchen Shortcuts for Busy Weeknights', 30, { short: 'Kitchen Shortcuts' }), show('Holiday Baking Championship', 60, { isNew: true, category: 'Special' })]],
  ['PPV1', 100, [{ ...movie('Midnight Express Lane', '2025', 120, 'R', ['Ava Cole', 'Tom Reyes'], 'Two drivers, one last run.'), category: 'Pay-Per-View' }]],
];

function writeSample(out) {
  const base = Math.floor(Date.now() / (30 * M)) * 30 * M - 120 * M;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<tv generator-info-name="sample">\n';
  for (const [name, num] of lineup) {
    xml += `  <channel id="${name}"><display-name>${name}</display-name><display-name>${num}</display-name></channel>\n`;
  }
  for (const [name, , shows] of lineup) {
    let t = base;
    for (let i = 0; t < base + 36 * 60 * M; i++) {
      const s = shows[i % shows.length];
      xml += `  <programme channel="${name}" start="${stamp(t)}" stop="${stamp(t + s.mins * M)}">`
        + `<title>${esc(s.title)}</title>`
        + (s.short ? `<title>${esc(s.short)}</title>` : '')
        + (s.sub ? `<sub-title>${esc(s.sub)}</sub-title>` : '')
        + (s.desc ? `<desc>${esc(s.desc)}</desc>` : '')
        + (s.actors ? `<credits>${s.actors.map((a) => `<actor>${esc(a)}</actor>`).join('')}</credits>` : '')
        + (s.year ? `<date>${s.year}</date>` : '')
        + (s.category ? `<category>${s.category}</category>` : '')
        + (s.category === 'Pay-Per-View' ? '<category>Movie</category>' : '')
        + (s.rating ? `<rating><value>${s.rating}</value></rating>` : '')
        + Object.entries(s.stars || {}).map(([system, value]) => `<star-rating system="${system}"><value>${value}</value></star-rating>`).join('')
        + (s.hd ? '<video><quality>HDTV</quality></video>' : '')
        + (s.isNew ? '<new />' : '')
        + (s.cc ? '<subtitles type="teletext" />' : '')
        + '</programme>\n';
      t += s.mins * M;
    }
  }
  fs.writeFileSync(out, `${xml}</tv>\n`);
}

if (require.main === module) {
  const out = path.join(process.env.GUIDE_DATA || path.join(__dirname, '..'), 'xmltv.xml');
  if (fs.existsSync(out) && !process.argv.includes('--force')) {
    console.error('xmltv.xml already exists; use "npm run sample -- --force" to replace it.');
    process.exit(1);
  }
  writeSample(out);
  console.log(`Wrote ${out}`);
}

module.exports = { writeSample };
