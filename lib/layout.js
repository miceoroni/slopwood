'use strict';
// Pure grid logic, shared by the renderer (as a <script>) and the tests.
(function (root) {
  const SLOT = 30 * 60000;
  const ROLLOVER = 12 * 60000; // at :18 / :48 the grid moves on to the next half hour
  const SLOTS = 3;

  const MAX_CALL_LETTERS = 6; // KWQCHD, COMEDY: the longest that TV Guide Network's own listings used

  /** Call letters short enough for the channel box: FREFMHD is FREFM, as the original had it. */
  function callLetters(name) {
    const full = String(name || '').trim();
    if (full.length <= MAX_CALL_LETTERS) return full;
    const plain = full.replace(/[\s-]*(UHD|HD|SD|DT\d*)$/i, '') || full;
    return plain.slice(0, MAX_CALL_LETTERS).replace(/[\s-]+$/, '');
  }

  const windowStart = (now) => Math.floor((now + ROLLOVER) / SLOT) * SLOT;

  /** Snap a channel's programmes onto the three half-hour columns. */
  function cells(programmes, start) {
    const out = [];
    for (let i = 0; i < SLOTS; i++) {
      const a = start + i * SLOT;
      let best = null;
      let overlap = 0;
      for (const p of programmes) {
        const o = Math.min(p.stop, a + SLOT) - Math.max(p.start, a);
        if (o > overlap) { best = p; overlap = o; }
      }
      const last = out[out.length - 1];
      if (last && last.programme === best) last.span++;
      else out.push({ programme: best, col: i, span: 1 });
    }
    const end = start + SLOTS * SLOT;
    for (const c of out) {
      const p = c.programme;
      c.before = !!p && c.col === 0 && p.start < start;
      c.after = !!p && c.col + c.span === SLOTS && p.stop > end;
    }
    return out;
  }

  /** Which artwork family (ng_<genre>_...) a programme uses; '' is the plain grey cell. */
  function genre(p) {
    const has = (re) => !!p && p.categories.some((c) => re.test(c));
    if (has(/\bppv\b|pay.?per.?view/i)) return 'ppv';
    if (has(/\b(movie|film)s?\b/i)) return 'movies';
    if (has(/\bsports?\b/i)) return 'sports';
    if (has(/\b(children('s)?|kids|family)\b/i)) return 'family';
    return '';
  }

  /** "8:30p" */
  function shortTime(ms) {
    const d = new Date(ms);
    const h = d.getHours();
    return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}${h < 12 ? 'a' : 'p'}`;
  }

  /** The programme's name in a cell: the short title, if the listings have one, in a half-hour cell. */
  const titleIn = (cell) => ((cell.span === 1 && cell.programme.shortTitle) || cell.programme.title || 'To Be Announced');

  const duration = (p) => {
    const m = Math.round((p.stop - p.start) / 60000);
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  };

  const RATINGS = ['g', 'pg', 'pg-13', 'r', 'nc-17', 'nr', 'x', 'adult', 'tv-y', 'tv-y7', 'tv-7',
    'tv-g', 'tv-pg', 'tv-14', 'tv-ma', 'tv-r', 'tv-nc-17', 'tv-nr', 'tv-none', 'tv-adult'];
  const LETTERS = ['d', 'dl', 'dls', 'dlsv', 'ds', 'dsv', 'dv', 'fv', 'l', 'ls', 'lsv', 'lv', 's', 'sv', 'v'];

  /** ["A B,", " C D."]: the actors, a field each. */
  const cast = (p, lead = ' ', most = 2) => p.actors.slice(0, most)
    .map((name, i, list) => `${i ? ' ' : lead}${name}${i < list.length - 1 ? ',' : '.'}`);

  /** "TV-14 LV" -> the rating badge and the content-letter badge. */
  function ratingAssets(value) {
    const v = String(value || '').trim().toLowerCase()
      .replace(/^tv[\s-]*(?=[a-z0-9])/, 'tv-');
    const base = RATINGS.filter((r) => v === r || (v.startsWith(r) && /[^a-z0-9]/.test(v[r.length])))
      .sort((a, b) => b.length - a.length)[0];
    if (!base) return [];
    const letters = v.slice(base.length).replace(/[^a-z]/g, '');
    const files = [`rating_white_${base}.png`];
    if (LETTERS.includes(letters)) files.push(`rating_white_${letters}.png`);
    return files;
  }

  /**
   * Text of one cell as strings and {badge} entries, in the order the original
   * guide's text templates use. Overflow is clipped by the cell, as there.
   *
   * Each string is one field with its own leading spaces, as the templates store them (" (%s)" for
   * the year but "(%s)" for the start time): the engine adds a sliver of its own between fields, so
   * both show on screen. See joint() in renderer/guide.js.
   */
  function cellText(cell) {
    const p = cell.programme;
    if (!p) return ['To Be Announced'];
    const kind = genre(p);
    const movie = kind === 'movies' || kind === 'ppv';
    const sports = kind === 'sports';
    const expanded = cell.span === SLOTS && kind !== '';
    const title = titleIn(cell);
    const parts = [movie ? `"${title}"` : title];
    if (sports && p.subTitle && !(expanded && p.desc)) parts.push(`: ${p.subTitle}`);
    if (expanded && sports && p.desc) parts.push(` ${p.desc}`);
    if (p.isNew) parts.push({ badge: 'air_type_new.png' });
    if (!sports || expanded) ratingAssets(p.rating).forEach((badge) => parts.push({ badge }));
    if (new Date(p.start).getMinutes() % 30 !== 0) parts.push(`(${shortTime(p.start)})`);
    if ((movie || (sports && expanded)) && p.year) parts.push(` (${p.year})`);
    if (movie) parts.push(...cast(p, expanded ? '' : ' '));
    if (movie && expanded && p.desc) parts.push(` ${p.desc}`);
    if (p.hd && !sports) parts.push({ badge: 'hdtv_white.png' });
    if (p.cc && !sports) parts.push({ badge: 'cc_white_y.png' });
    if (movie || (sports && expanded)) parts.push(` (${duration(p)})`);
    return parts;
  }

  /**
   * The yellow grid's templates (the Gold package's GridProgram, MovieProgram, ExpandedProgram,
   * PPVProgram): "(h:mm)" first when the show starts off the half hour, quoted movie titles, the
   * rating, then for movies the year (expanded and PPV), two actors, the synopsis (movies always;
   * other shows only when expanded), CC and the running time. These templates have a plain space
   * between all fields; a second one here is the wider gap the captures show
   * after the actors (and before a badge: badgeLead in themes.js).
   */
  function goldCellText(cell) {
    const p = cell.programme;
    if (!p) return ['To Be Announced'];
    const kind = genre(p);
    const movie = kind === 'movies' || kind === 'ppv';
    const sports = kind === 'sports';
    const expanded = cell.span === SLOTS && kind !== '';
    const d = new Date(p.start);
    const parts = [];
    if (d.getMinutes() % 30 !== 0) parts.push(`(${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')})`);
    const title = titleIn(cell);
    parts.push(`${parts.length ? ' ' : ''}${movie ? `"${title}"` : title}`);
    if (sports && p.subTitle && !(expanded && p.desc)) parts.push(`: ${p.subTitle}`);
    ratingAssets(p.rating).forEach((badge) => parts.push({ badge }));
    if (movie && (expanded || kind === 'ppv') && p.year) parts.push(` (${p.year})`);
    if (movie) parts.push(...cast(p));
    if ((movie || expanded) && p.desc) parts.push(`${movie && p.actors.length ? '  ' : ' '}${p.desc}`);
    if (p.cc) parts.push({ badge: 'cc_white_y.png' });
    if (movie || (sports && expanded)) parts.push(` (${duration(p)})`);
    return parts;
  }

  /**
   * The blue grid's templates (GridProgram, MovieProgram, SportsProgram, PPVProgram and the
   * Expanded* ones of the PCTV/Dish/DirecTV packages): title, rating, "(8:15 pm)" for an
   * off-the-half-hour start, then for movies the year, two actors (and the synopsis when
   * expanded), HD, CC and the running time. No NEW badge.
   */
  function blueCellText(cell) {
    const p = cell.programme;
    if (!p) return ['To Be Announced'];
    const kind = genre(p);
    const movie = kind === 'movies' || kind === 'ppv';
    const sports = kind === 'sports';
    const expanded = cell.span === SLOTS && kind !== '';
    const d = new Date(p.start);
    const title = titleIn(cell);
    const parts = [movie ? `"${title}"` : title];
    if (sports && p.subTitle && !expanded) parts.push(`: ${p.subTitle}`);
    if (!sports || expanded) ratingAssets(p.rating).forEach((badge) => parts.push({ badge }));
    if (d.getMinutes() % 30 !== 0) {
      parts.push(`(${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}\u00a0${d.getHours() < 12 ? 'am' : 'pm'})`);
    }
    // the space before the year belongs to the start time in the short cells: "(8:15 pm) (2002)"
    const timed = String(parts[parts.length - 1]).startsWith('(');
    if ((movie || (sports && expanded)) && p.year) parts.push(`${expanded || timed ? ' ' : ''}(${p.year})`);
    if (movie) parts.push(...cast(p, expanded ? '' : ' '));
    if (expanded && p.desc) parts.push(` ${p.desc}`);
    if (!sports || expanded) {
      if (p.hd) parts.push({ badge: 'hdtv_white.png' });
      if (p.cc) parts.push({ badge: 'cc_white_y.png' });
    }
    if (movie || (sports && expanded)) parts.push(` (${duration(p)})`);
    return parts;
  }

  /**
   * The black (2010 "Gold") guide's single "Standard Grid Program" template: every programme,
   * movies included, is title, NEW, rating, (start time), HD, CC.
   */
  function plainCellText(cell) {
    const p = cell.programme;
    if (!p) return ['To Be Announced'];
    const parts = [titleIn(cell)];
    if (p.isNew) parts.push({ badge: 'air_type_new.png' });
    const [rating] = ratingAssets(p.rating); // this set has no content-letter badges
    if (rating) parts.push({ badge: rating });
    if (new Date(p.start).getMinutes() % 30 !== 0) parts.push(`(${shortTime(p.start)})`);
    if (p.hd) parts.push({ badge: 'hdtv_white.png' });
    if (p.cc) parts.push({ badge: 'cc_white_y.png' });
    return parts;
  }

  const matches = (channel, anchor) => {
    const a = String(anchor).trim().toLowerCase();
    return [channel.number, channel.name, channel.id].some((v) => String(v).toLowerCase() === a);
  };

  /** Channels in order with the message blocks that are due at `now` slotted in. */
  function lineup(channels, messages, now) {
    const due = (messages || []).filter((m) => (m.from === null || now >= m.from) && (m.until === null || now < m.until));
    const out = [];
    const block = (m) => ({ type: 'message', text: m.text });
    due.filter((m) => m.where === 'at' && m.anchor === 'start').forEach((m) => out.push(block(m)));
    const placed = new Set();
    for (const channel of channels) {
      const here = (where) => due.filter((m) => m.where === where && !placed.has(m) && matches(channel, m.anchor));
      for (const m of here('before')) { placed.add(m); out.push(block(m)); }
      out.push({ type: 'channel', channel });
      for (const m of here('after')) { placed.add(m); out.push(block(m)); }
    }
    due.filter((m) => m.where === 'at' && m.anchor === 'end').forEach((m) => out.push(block(m)));
    return out;
  }

  // ---- Summaries --------------------------------------------------------------------------------
  // How far ahead each summary looks, in minutes, from the stored grd_vw_*_lookahead and
  // *_lookahead_more settings: the first window, then each wider one until there is enough. The
  // movies summary wants a full set before it stops; the others stop at the first entry.
  const HOUR = 60;
  const DAY = 24 * HOUR;
  const LOOKAHEAD = {
    movies: [60, 90, 120, 150],
    sports: [60, 90, 120], kids: [60, 90, 120], hdtv: [60, 90, 120], plex: [60, 90, 120], ppv: [60, 90, 120],
    hotlist: [240], source: [240],
    specials: [DAY, 7 * DAY, 14 * DAY, 21 * DAY],
    // the SportsStop banner's 360 is its row in grd_grid_schedule_detail
    hotlistBanner: [120], familyBanner: [120], moviePicks: [120], sportsBanner: [360],
  };
  const SUMMARY_MAX = 5; // grd_grid_schedule_detail.maximum
  // Premium "multiplex" services for the Digital Plex summary (override with summaries.premium)
  const PREMIUM = /^(hbo|max|cinemax|mmax|sho|show|starz|stz|enc|encore|tmc|epix|mgm|flix|sundance)/i;
  const isPpv = (p, c) => genre(p) === 'ppv' || /ppv|pay.?per.?view|in ?demand/i.test(c.name);
  const wants = {
    movies: (p) => ['movies', 'ppv'].includes(genre(p)),
    sports: (p) => genre(p) === 'sports',
    kids: (p) => genre(p) === 'family',
    hdtv: (p) => !!p.hd,
    hotlist: (p) => !!p.isNew && genre(p) !== 'sports',
    plex: (p, c, o) => genre(p) === 'movies' && (o.premium ? new RegExp(o.premium, 'i') : PREMIUM).test(c.name),
    ppv: isPpv,
    specials: (p) => p.categories.some((x) => /\bspecials?\b/i.test(x)),
    // usp_grd_star_picks: only movies that somebody has rated
    moviePicks: (p) => ['movies', 'ppv'].includes(genre(p)) && !!p.stars && Object.keys(p.stars).length > 0,
    // usp_grd_sports_picks: needs the teams or event, and leaves pay-per-view out
    sportsBanner: (p, c) => genre(p) === 'sports' && !!p.subTitle && !isPpv(p, c),
  };
  wants.hotlistBanner = wants.hotlist;
  wants.familyBanner = wants.kids;

  const isAdult = (p) => /^(x|adult|tv-?adult)\b/i.test(String(p.rating || '').trim()) || p.categories.some((c) => /^adult/i.test(c));
  const titleKey = (p) => String(p.title).trim().toLowerCase();
  const channelNumber = (c) => parseFloat(String(c.number).replace('-', '.')) || Infinity;
  const byAirTime = (a, b) => a.programme.start - b.programme.start || channelNumber(a.channel) - channelNumber(b.channel);

  /**
   * Up to `max` entries ({ channel, programme }) starting in the summary's window, soonest first.
   * As in the original's procedures: each title once, no adult titles, and when there are more
   * than fit, the titles that were shown longest ago go first. options.lastShown is a Map of
   * titleKey -> when it was last shown (any rising number); options.lookahead overrides a window.
   */
  function summaryEntries(kind, channels, from, max = SUMMARY_MAX, options = {}) {
    const own = Number((options.lookahead || {})[kind]);
    const windows = own > 0 ? [own] : LOOKAHEAD[kind];
    const enough = kind === 'movies' ? max : 1;
    const found = [];
    const last = from + windows[windows.length - 1] * 60000;
    for (const channel of channels) {
      for (const p of channel.programmes) {
        if (p.start >= from && p.start < last && !isAdult(p) && wants[kind](p, channel, options)) found.push({ channel, programme: p });
      }
    }
    found.sort(byAirTime);
    const titles = new Set();
    const airings = found.filter((e) => !titles.has(titleKey(e.programme)) && titles.add(titleKey(e.programme)));
    let list = [];
    for (const minutes of windows) {
      list = airings.filter((e) => e.programme.start < from + minutes * 60000);
      if (list.length >= enough) break;
    }
    const shown = (e) => (options.lastShown && options.lastShown.get(titleKey(e.programme))) || 0;
    list = list.map((e, i) => ({ e, i })).sort((a, b) => shown(a.e) - shown(b.e) || a.i - b.i).slice(0, max).map((x) => x.e);
    // the hot list runs in channel order (usp_dv_summary_by_source); the rest by time
    return list.sort(kind === 'hotlist'
      ? (a, b) => channelNumber(a.channel) - channelNumber(b.channel) || a.programme.start - b.programme.start
      : byAirTime);
  }

  /**
   * Source Summary: what is coming up on one channel in the next four hours, each title once with
   * its next showings (up to three, within twelve hours: grd_vw_sum_sbs_addl_showings).
   */
  function sourceEntries(channels, anchor, from, max = SUMMARY_MAX) {
    const channel = channels.find((c) => matches(c, anchor));
    if (!channel) return [];
    const out = new Map();
    for (const p of channel.programmes) {
      if (p.start < from || p.start >= from + 12 * HOUR * 60000 || isAdult(p)) continue;
      const entry = out.get(titleKey(p));
      if (entry) { if (entry.times.length < 3) entry.times.push(p.start); }
      else if (p.start < from + LOOKAHEAD.source[0] * 60000 && out.size < max) out.set(titleKey(p), { channel, programme: p, times: [p.start] });
    }
    return [...out.values()];
  }

  /** Kids summary badge: PRESCHOOLERS, SCHOOLKIDS, TWEENS, TEENS or FAMILY. */
  function kidsAge(p) {
    const cats = p.categories.join(' ').toLowerCase();
    const r = String(p.rating || '').toLowerCase().replace(/\s+/g, '');
    if (/preschool/.test(cats) || /^tv-?y$/.test(r)) return 'pre';
    if (/\bteens?\b/.test(cats)) return 'teen';
    if (/tween/.test(cats)) return 'tween';
    if (/child|kids/.test(cats) || /^tv-?y7/.test(r)) return 'kids';
    return 'fam';
  }

  /** The next airings of one show (Sponsored Group banner), up to three. */
  function showAirings(channels, title, from, max = 3) {
    const t = String(title || '').trim().toLowerCase();
    if (!t) return [];
    const out = [];
    for (const channel of channels) {
      for (const p of channel.programmes) {
        if (p.start >= from && p.title.toLowerCase() === t) out.push({ channel, programme: p });
      }
    }
    return out.sort((a, b) => a.programme.start - b.programme.start).slice(0, max);
  }

  /** The show on now, for the TV Guide banner: it needs a description and at least ten minutes to run. */
  function bannerShow(channels, anchor, now) {
    const e = onChannel(channels, anchor, now);
    return e && e.programme.start <= now && e.programme.stop - now >= 10 * 60000 && e.programme.desc ? e : null;
  }

  /** What is on (or next) on one channel, matched by call letters, number or id. */
  function onChannel(channels, anchor, from) {
    const channel = channels.find((c) => matches(c, anchor));
    if (!channel) return null;
    const p = channel.programmes.find((x) => x.stop > from);
    return p ? { channel, programme: p } : null;
  }

  // SPORTS STOP backgrounds (grd_sps_bkg_*), by words in the title or categories
  const SPORTS_ART = [
    [/baseball|\bmlb\b/, 'baseball'], [/basketball|\bnba\b|\bwnba\b/, 'basketball'],
    [/hockey|\bnhl\b/, 'hockey'], [/soccer|\bmls\b|f[uú]tbol|premier league|uefa|fifa/, 'soccer'],
    [/golf|\bpga\b|\blpga\b/, 'golf'], [/tennis|\batp\b|\bwta\b/, 'tennis'],
    [/racing|nascar|indycar|formula|motorsport|\bf1\b/, 'racing'],
    [/boxing|\bufc\b|\bmma\b|wrestling|fight/, 'fighting'], [/rodeo|\bpbr\b|bull riding/, 'rodeo'],
    [/football|\bnfl\b/, 'football'],
  ];
  function sportsArt(p) {
    const text = [p.title, p.subTitle, ...p.categories].join(' ').toLowerCase();
    const hit = SPORTS_ART.find(([re]) => re.test(text));
    return hit ? hit[1] : 'generic';
  }

  const timeOf = (ms) => shortTime(ms);
  const channelTag = (c) => [` ${c.name}`, ...(c.number ? [` Ch.${c.number}`] : [])];
  // summary fields, or nothing when the listings lack them
  const synopsis = (p) => (p.desc ? [` ${p.desc}`] : []);
  const year = (p) => (p.year ? [` (${p.year})`] : []);
  const teams = (p) => (p.subTitle ? [`: ${p.subTitle}`] : []);
  /** "Today", "Tonight", "Tomorrow" or "Sat", for entries that can be days away. */
  function dayName(ms, now) {
    const d = new Date(ms);
    const n = new Date(now);
    const days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
    if (days <= 0) return d.getHours() >= 17 ? 'Tonight' : 'Today';
    return days === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
  }
  /** "8:30 PM" */
  const longTime = (ms) => { const d = new Date(ms); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}\u00a0${d.getHours() < 12 ? 'AM' : 'PM'}`; };
  const badges = (p, letters) => {
    const out = [];
    if (p.isNew) out.push({ badge: 'air_type_new.png' });
    const r = ratingAssets(p.rating);
    (letters ? r : r.slice(0, 1)).forEach((badge) => out.push({ badge }));
    return out;
  };

  /**
   * Text of one summary entry, after the original templates: strings, {badge}, {color, text}
   * (coloured runs), {br} (line break) and {title} (the kids summary's large blue title).
   */
  function summaryText(kind, { channel, programme: p, times }, plain = false, now = p.start) {
    const movie = ['movies', 'ppv'].includes(genre(p));
    const sports = genre(p) === 'sports';
    const title = movie ? `"${p.title}"` : p.title;
    if (kind === 'kids' || kind === 'hotlist') {
      return [{ title: p.title, color: kind === 'kids' ? '#66ccff' : '#ff9966' }, ...badges(p, true), { br: true },
        ...[timeOf(p.start), ` ${callLetters(channel.name)}`, ...(channel.number ? [` ${channel.number}`] : [])].map((text) => ({ color: '#cccccc', text })),
        ...cast(p), ...synopsis(p), ...year(p), ` (${duration(p)})`];
    }
    if (kind === 'source') {
      // the Dish/DirecTV/PCTV packages' SBSGridSummary, SBSMoviesSummary and SBSSportsSummary
      return [title, ...(sports ? teams(p) : []), ...ratingAssets(p.rating).map((badge) => ({ badge })),
        ...(sports ? [] : cast(p)), ...synopsis(p),
        ...(p.hd ? [{ badge: 'hdtv_white.png' }] : []), ...(p.cc ? [{ badge: 'cc_white_y.png' }] : []),
        ...(movie ? [` (${duration(p)})`] : []),
        { color: '#FAE94B', text: ` Showing at ${(times || [p.start]).map(longTime).join(', ')}` }];
    }
    if (kind === 'sourceGold') {
      // the yellow grid's: the time first, then title, rating, year, three actors, synopsis, CC
      return [{ color: '#FAE94B', text: longTime(p.start).replace('\u00a0', ' ') }, ` ${title}`, ...ratingAssets(p.rating).map((badge) => ({ badge })),
        ...year(p), ...cast(p, ' ', 3), ...synopsis(p), ...(p.cc ? [{ badge: 'cc_white_y.png' }] : [])];
    }
    if (kind === 'sports') {
      return [title, ...teams(p), ...badges(p, true), ...synopsis(p), ` (${duration(p)})`];
    }
    if (kind === 'plex' || kind === 'ppv' || kind === 'specials') {
      // DMPMoviesSummary / Digital PPV / Condensed SBE: specials show their title in pink
      const parts = [kind === 'specials' ? { color: '#FFB7FF', text: title } : title, ...badges(p, !plain)];
      if (new Date(p.start).getMinutes() % 30 !== 0) parts.push(`(${timeOf(p.start)})`);
      parts.push(...year(p), ...cast(p, ''), ...synopsis(p));
      if (p.hd) parts.push({ badge: 'hdtv_white.png' });
      if (p.cc) parts.push({ badge: 'cc_white_y.png' });
      parts.push(` (${duration(p)})`);
      // a special can be weeks away, so its line starts with the day ("<br>%t 8:00p" in the template)
      if (kind === 'specials') parts.push({ br: true });
      const when = kind === 'specials' ? `${dayName(p.start, now)} ${timeOf(p.start)}` : kind === 'plex' ? '' : ` ${timeOf(p.start)}`;
      parts.push(...[when, ...channelTag(channel)].filter(Boolean).map((text) => ({ color: '#FFB7FF', text })));
      return parts;
    }
    // movies (Condensed Movie Summary) and hdtv
    const parts = [title, ...(kind === 'hdtv' && sports ? teams(p) : []), ...badges(p, !plain)];
    if (movie) parts.push(...year(p));
    if (movie || kind === 'hdtv') parts.push(...cast(p, kind === 'hdtv' ? ' ' : ''));
    parts.push(...synopsis(p));
    if (p.hd) parts.push({ badge: 'hdtv_white.png' });
    if (p.cc) parts.push({ badge: 'cc_white_y.png' });
    if (kind === 'hdtv') parts.push(` (${duration(p)})`);
    const color = movie ? '#FFB7FF' : sports ? '#85D852' : '#DADADA';
    // pay-per-view movies go by "PPV" here, whichever of its channels they are on
    const tag = kind === 'movies' && isPpv(p, channel) ? channelTag({ ...channel, name: 'PPV' }) : channelTag(channel);
    parts.push(...[` ${timeOf(p.start)}`, ...tag].map((text) => ({ color, text })));
    return parts;
  }

  /**
   * The spotlight banners (HOT List, FAMILY FAVES, SPORTS STOP, TV Guide): a large coloured
   * "8:00p HBO Title" line, then cast, description, year, length, NEW and rating.
   */
  function bannerText(kind, { channel, programme: p }) {
    const color = { hotlist: '#ff9966', family: '#66ccff', sports: '#3F9520', moviepicks: '#FFB7FF' }[kind];
    const head = color ? [timeOf(p.start), ` ${callLetters(channel.name)}`].map((text) => ({ big: true, color, text })) : [];
    // over 32 characters the original switches to the short title
    const name = p.title.length > 32 && p.shortTitle ? p.shortTitle : p.title;
    const title = kind === 'moviepicks' ? `"${name}"` : name;
    const parts = [...head, { big: true, text: ` ${title}` }, { br: true }];
    if (kind === 'sports') { if (p.subTitle) parts.push(p.subTitle); } else parts.push(...cast(p, ''), ...synopsis(p));
    parts.push(...year(p), ` (${duration(p)})`, ...badges(p, false));
    if (kind === 'moviepicks') {
      // MovieScore: a strip of stars for each rating the listings have, in the header banner's order
      parts.push({ br: true }, ...['v', 'c', 'tvg'].filter((k) => p.stars && p.stars[k] !== undefined)
        .map((k) => ({ badge: `grd_mp_rating_${k}${p.stars[k]}.png` })));
    }
    return parts;
  }

  const api = { isAdult, isPpv, callLetters, lineup, summaryEntries, sourceEntries, bannerShow, titleKey, dayName, summaryText, bannerText, showAirings, onChannel, sportsArt, kidsAge, LOOKAHEAD, SLOT, SLOTS, windowStart, cells, genre, shortTime, duration, ratingAssets, cellText, plainCellText, goldCellText, blueCellText };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Layout = api;
})(this);
