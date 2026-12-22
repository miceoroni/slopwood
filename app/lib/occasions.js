'use strict';
// Special grid cells, shared by the renderer (as a <script>) and the tests. The original could swap a
// programme's cell for other art for a while (usp_gridcell_update): during the holidays, Halloween, the
// Oscars and the season finales the marked programmes got a seasonal cell with their usual text on it,
// and a few promoted shows got a picture with their name in place of the text.
(function (root) {
  const TITLES = typeof module !== 'undefined' ? require('./occasion-titles') : root.OccasionTitles;
  const lists = Object.fromEntries(Object.entries(TITLES).map(([k, v]) => [k, new Set(v.trim().split('\n'))]));

  // from/to: [month, day], both included, spanning the stored groups of 2007-2010. `words` finds the
  // seasonal programmes of today's listings, which the original's people marked by hand. Shark Week
  // has art but no stored group or dates: those are ours.
  const SEASONS = {
    christmas: { from: [12, 1], to: [12, 31], words: /\b(christmas|xmas|santa|hanukkah|chanukah|kwanzaa|holidays?|nutcracker|grinch|rudolph|frosty|scrooge|mistletoe)\b/i },
    halloween: { from: [10, 17], to: [10, 31], words: /\b(halloween|haunt(ed|ing|ings)|spooky|spooktacular|trick[- ]or[- ]treat|horror)\b/i },
    oscar: { from: [2, 1], to: [3, 8], words: /\b(oscars?|academy awards?)\b/i },
    finale: { from: [4, 16], to: [5, 25], words: /\b(season|series) finale\b/i },
    shark: { from: [7, 1], to: [8, 31], words: /\bshark(s|nado)?\b/i },
  };

  // Promoted shows: title -> picture (they come one and two half hours wide)
  const PICTURES = {
    'academy awards preview special with joey fatone': 'academy-preview',
    'the andromeda strain': 'andromeda-strain',
    'ellen degeneres show': 'ellen', 'the ellen degeneres show': 'ellen',
    '2007 emmy awards fashion wrap with lisa rinna': 'emmy-fashion-wrap',
    '2007 primetime emmy nightlife': 'emmy-nightlife',
    '2007 emmy awards preview': 'emmy-preview',
    'the singing office': 'singing-office',
    'grammy awards fashion wrap with lisa rinna': 'grammy-fashion-wrap',
    'hgtv design star': 'design-star',
    'idol tonight': 'idol-tonight',
    'jump the shark': 'jump-the-shark',
    'look a like': 'look-a-like',
    'mothers day hollywood style': 'mothers-day',
    'americas next producer': 'next-producer',
    'the secret life of a soccer mom': 'soccer-mom',
    'tvs sexiest men of all time': 'sexiest-men',
    'tvs sexiest women of all time': 'sexiest-women',
    'making news texas style': 'texas-style',
    'tyra banks': 'tyra', 'the tyra banks show': 'tyra',
    'the closer': 'the-closer',
  };

  const plain = (s) => String(s || '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  const inSeason = ({ from, to }, ms) => {
    const d = new Date(ms);
    const day = (d.getMonth() + 1) * 100 + d.getDate();
    return day >= from[0] * 100 + from[1] && day <= to[0] * 100 + to[1];
  };

  function marked(name, p) {
    const title = plain(p.title);
    const list = lists[name];
    if (list && (list.has(title) || (p.subTitle && list.has(`${title}|${plain(p.subTitle)}`)))) return true;
    return [p.title, p.subTitle, ...(p.categories || [])].some((s) => SEASONS[name].words.test(s || ''));
  }

  /**
   * The special cell for a programme: { season } (art behind the usual text), { picture } (art
   * instead of the text) or null. setting: "auto" (each season in its dates), "off", or a season's
   * name to have that one all year.
   */
  function special(p, setting = 'auto') {
    if (!p || setting === 'off') return null;
    const picture = PICTURES[plain(p.title)];
    if (picture) return { picture };
    const season = Object.keys(SEASONS).find((k) => (setting === k || (setting === 'auto' && inSeason(SEASONS[k], p.start))) && marked(k, p));
    return season ? { season } : null;
  }

  const api = { special, SEASONS: Object.keys(SEASONS) };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Occasions = api;
})(this);
