'use strict';
// The top half of the "TV Guide Software Only" (SWO) guide: six screens that take turns above the grid,
// each naming up to three programmes. Pure logic, shared by the renderer (as a <script>), the remote
// page's checks and the tests. The rules follow the original's stored procedures (usp_int_*_display).
(function (root) {
  const Layout = typeof module !== 'undefined' ? require('./layout') : root.Layout;
  const MINUTE = 60000;

  // in the order of the original's playlist (i52_screenplay_global), and of a 2019 recording
  const SCREENS = {
    now: "What's On Now", sports: 'Sports', primetime: 'Prime Time', family: "Children's/Family", next: "What's On Next", movies: 'Movies',
  };
  // The artwork came in three sets. "On Now" and "Tomorrow" are from the original's language files.
  const BRANDS = {
    tvguide: { name: 'TV Guide', words: ['On Now', 'Tomorrow'] },
    prevue: { name: 'Prevue', words: ['On Now', 'Tomorrow'] },
    spanish: { name: 'TV Guide, Spanish', words: ['Presentándose ahora', 'Mañana'] },
  };
  const MODES = ['video', 'swo'];
  const MAX = 3; // programmes a screen
  const MEMORY = 3000; // channels and titles remembered; the guide runs for weeks
  const DEFAULTS = {
    mode: 'video',
    show: Object.keys(SCREENS),
    brand: 'tvguide',
    seconds: 30,                     // a screen, shared by its programmes (screenplay_dur)
    primeTime: ['20:00', '23:00'],   // int_primetime_start and _stop; no values came with the software
  };
  const LIMITS = { seconds: [6, 300] };

  /** Minutes after midnight of "20:00", or null. */
  function clockMinutes(text) {
    const m = /^(\d{1,2}):([0-5]\d)$/.exec(String(text).trim());
    return m && Number(m[1]) < 24 ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  /** config.topHalf with everything unusable replaced by its default. */
  function options(own) {
    const o = own && typeof own === 'object' ? own : {};
    const show = Array.isArray(o.show) ? o.show.filter((k) => Object.hasOwn(SCREENS, k)) : [];
    const seconds = Number(o.seconds);
    const prime = Array.isArray(o.primeTime) && o.primeTime.length === 2 && o.primeTime.every((t) => clockMinutes(t) !== null);
    return {
      mode: MODES.includes(o.mode) ? o.mode : DEFAULTS.mode,
      show: show.length ? show : DEFAULTS.show,
      brand: Object.hasOwn(BRANDS, o.brand || '') ? o.brand : DEFAULTS.brand,
      seconds: seconds > 0 ? Math.min(LIMITS.seconds[1], Math.max(LIMITS.seconds[0], seconds)) : DEFAULTS.seconds,
      primeTime: prime ? o.primeTime : DEFAULTS.primeTime,
    };
  }

  /** The picture of a screen, by its name in the original (cut at 26 letters there); `kind` can be promo or generic. */
  function picture(kind, brand) {
    const plain = kind === 'promo' || kind === 'generic';
    const set = brand === 'tvguide' || (brand === 'spanish' && plain) ? '' : `-${brand}`; // no Spanish ones of these two
    return `tvg-int-bkg-${`${kind}${set}`.slice(0, 15)}.png`;
  }

  // The original left out programmes with no subtype or one of: other, news, local, newscast, general,
  // adult. XMLTV has no subtypes, so categories and a few titles stand in for them.
  const DULL = /^(news|newscast|local|other|general|consumer|shopping|paid programming|infomercial)\b/i;
  const FILLER = /^(paid program|to be announced|sign.?off|off.?air|local programming|no program)/i;
  const NEWS = /\b(news|newscast|noticias|noticiero)\b/i; // in a title, unless it is a film's
  const usable = (p) => !!p.title && !Layout.isAdult(p) && !FILLER.test(p.title) && !p.categories.some((c) => DULL.test(c))
    && (Layout.genre(p) === 'movies' || !NEWS.test(p.title));

  /** The prime time that is on or comes next: [start, stop]. */
  function primeWindow(now, primeTime) {
    const [from, to] = primeTime.map(clockMinutes);
    for (let day = -1; ; day++) {
      const at = (minutes, extra) => {
        const d = new Date(now);
        return new Date(d.getFullYear(), d.getMonth(), d.getDate() + day + extra, 0, minutes).getTime();
      };
      const stop = at(to, to <= from ? 1 : 0); // may run past midnight
      if (stop > now) return [at(from, 0), stop];
    }
  }

  /** The one programme that a channel can offer now, next or in prime time, or undefined. */
  const offer = {
    // on for five more minutes, or starting within the half hour
    now: (programmes, now) => programmes.find((p) => p.stop > now + 5 * MINUTE && p.start < now + 30 * MINUTE),
    next: (programmes, now) => programmes.find((p) => p.start > now && p.start <= now + 120 * MINUTE),
    primetime: (programmes, now, [from, to]) => programmes.find((p) => p.start >= from && p.start < to && p.stop > now + 5 * MINUTE),
  };
  // What starts within the first window that has enough of them, in minutes: grd_vw_sum_cmv_lookahead
  // and _lookahead_more; sports looks eight hours ahead
  const AHEAD = { movies: [60, 90, 120, 150], family: [60, 90, 120, 150], sports: [480] };
  const wants = {
    movies: (p, c) => Layout.genre(p) === 'movies' && !Layout.isPpv(p, c),
    family: (p) => Layout.genre(p) === 'family',
    sports: (p, c) => Layout.genre(p) === 'sports' && !Layout.isPpv(p, c),
  };

  /**
   * Up to three { channel, programme } for a screen, by air time. The channels (now, next, primetime)
   * or titles (the rest) that this screen showed longest ago go first, so that it works its way through
   * the lineup. `memory` is a Map that the caller keeps between calls.
   */
  function entries(kind, channels, now, memory, primeTime = DEFAULTS.primeTime) {
    const byChannel = Object.hasOwn(offer, kind);
    const keyOf = (e) => `${kind}|${byChannel ? e.channel.id : Layout.titleKey(e.programme)}`;
    const used = (e) => memory.get(keyOf(e)) || 0;
    let found = [];
    channels.forEach((channel, index) => {
      if (byChannel) {
        const programme = offer[kind](channel.programmes, now, kind === 'primetime' ? primeWindow(now, primeTime) : null);
        if (programme && usable(programme)) found.push({ channel, programme, index });
      } else {
        const last = now + AHEAD[kind][AHEAD[kind].length - 1] * MINUTE;
        for (const programme of channel.programmes) {
          if (programme.start >= now && programme.start <= last && !Layout.isAdult(programme) && wants[kind](programme, channel)) {
            found.push({ channel, programme, index });
          }
        }
      }
    });
    const byTime = (a, b) => a.programme.start - b.programme.start || a.index - b.index;
    found.sort(byTime);
    if (!byChannel) {
      // sports events that name the teams or the round, when the listings have any
      if (kind === 'sports' && found.some((e) => e.programme.subTitle)) found = found.filter((e) => e.programme.subTitle);
      const titles = new Set(); // each title once, at its first showing
      const name = (e) => `${Layout.titleKey(e.programme)}|${kind === 'sports' ? e.programme.subTitle || '' : ''}`;
      found = found.filter((e) => !titles.has(name(e)) && titles.add(name(e)));
      const all = found;
      for (const minutes of AHEAD[kind]) {
        found = all.filter((e) => e.programme.start <= now + minutes * MINUTE);
        if (found.length >= MAX) break;
      }
    }
    // prime time goes by air time first, as stored; the others by turns
    const turn = (a, b) => used(a) - used(b);
    found.sort(kind === 'primetime' ? (a, b) => a.programme.start - b.programme.start || turn(a, b) || a.index - b.index
      : (a, b) => turn(a, b) || (byChannel ? a.index - b.index : byTime(a, b)));
    const picked = found.slice(0, MAX);
    const visit = (memory.visit || 0) + 1;
    memory.visit = visit;
    for (const e of picked) {
      memory.delete(keyOf(e)); // so that the oldest stays first
      memory.set(keyOf(e), visit);
    }
    while (memory.size > MEMORY) memory.delete(memory.keys().next().value);
    return picked.sort(byTime).map(({ channel, programme }) => ({ channel, programme }));
  }

  /** The text of one programme, after the TuneInTagging template: lines of strings, {badge} and {color, text}. */
  function text({ channel, programme: p }, now, brand = DEFAULTS.brand) {
    const [onNow, tomorrow] = BRANDS[brand].words;
    const sports = Layout.genre(p) === 'sports';
    const teams = sports ? p.subTitle : '';
    const rating = Layout.ratingAssets(p.rating).map((badge) => ({ badge }));
    const name = sports && p.title.length > 32 && p.shortTitle ? p.shortTitle : p.title;
    const day = (ms) => new Date(ms).toDateString();
    const time = p.start <= now ? onNow : `${day(p.start) === day(now) ? '' : `${tomorrow} `}${Layout.shortTime(p.start)}`;
    return [
      [Layout.callLetters(channel.name)],
      [{ color: '#DAD92F', text: name }, ...(teams ? [] : rating)],
      ...(teams ? [[teams, ...rating]] : []),
      [time],
      ...(channel.number ? [[`Ch\u00a0${channel.number}`]] : []),
    ];
  }

  const api = { SCREENS, BRANDS, MODES, DEFAULTS, LIMITS, MAX, options, picture, clockMinutes, primeWindow, entries, text };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Swo = api;
})(this);
