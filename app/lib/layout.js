'use strict';
// Pure grid logic, shared by the renderer (as a <script>) and the tests.
(function (root) {
  const SLOT = 30 * 60000;
  const ROLLOVER = 12 * 60000; // at :18 / :48 the grid moves on to the next half hour
  const SLOTS = 3;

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

  const duration = (p) => {
    const m = Math.round((p.stop - p.start) / 60000);
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  };

  const RATINGS = ['g', 'pg', 'pg-13', 'r', 'nc-17', 'nr', 'x', 'adult', 'tv-y', 'tv-y7', 'tv-7',
    'tv-g', 'tv-pg', 'tv-14', 'tv-ma', 'tv-r', 'tv-nc-17', 'tv-nr', 'tv-none', 'tv-adult'];
  const LETTERS = ['d', 'dl', 'dls', 'dlsv', 'ds', 'dsv', 'dv', 'fv', 'l', 'ls', 'lsv', 'lv', 's', 'sv', 'v'];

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
   */
  function cellText(cell) {
    const p = cell.programme;
    if (!p) return ['To Be Announced'];
    const kind = genre(p);
    const movie = kind === 'movies' || kind === 'ppv';
    const sports = kind === 'sports';
    const expanded = cell.span === SLOTS && kind !== '';
    const title = p.title || 'To Be Announced';
    const parts = [movie ? `"${title}"` : title];
    if (sports && p.subTitle && !(expanded && p.desc)) parts[0] += `: ${p.subTitle}`;
    if (expanded && sports && p.desc) parts.push(p.desc);
    if (p.isNew) parts.push({ badge: 'air_type_new.png' });
    if (!sports || expanded) ratingAssets(p.rating).forEach((badge) => parts.push({ badge }));
    if (new Date(p.start).getMinutes() % 30 !== 0) parts.push(`(${shortTime(p.start)})`);
    if ((movie || (sports && expanded)) && p.year) parts.push(`(${p.year})`);
    if (movie && p.actors.length) parts.push(`${p.actors.slice(0, 2).join(', ')}.`);
    if (movie && expanded && p.desc) parts.push(p.desc);
    if (p.hd && !sports) parts.push({ badge: 'hdtv_white.png' });
    if (p.cc && !sports) parts.push({ badge: 'cc_white_y.png' });
    if (movie || (sports && expanded)) parts.push(`(${duration(p)})`);
    return parts;
  }

  /**
   * The yellow grid's templates (the Gold package's GridProgram, MovieProgram, ExpandedProgram,
   * PPVProgram): "(h:mm)" first when the show starts off the half hour, quoted movie titles, the
   * rating, then for movies the year (expanded and PPV), two actors, the synopsis (movies always;
   * other shows only when expanded), CC and the running time.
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
    const title = p.title || 'To Be Announced';
    parts.push(movie ? `"${title}"` : sports && p.subTitle && !(expanded && p.desc) ? `${title}: ${p.subTitle}` : title);
    ratingAssets(p.rating).forEach((badge) => parts.push({ badge }));
    if (movie && (expanded || kind === 'ppv') && p.year) parts.push(`(${p.year})`);
    if (movie && p.actors.length) parts.push(`${p.actors.slice(0, 2).join(', ')}.`);
    if ((movie || expanded) && p.desc) parts.push(p.desc);
    if (p.cc) parts.push({ badge: 'cc_white_y.png' });
    if (movie || (sports && expanded)) parts.push(`(${duration(p)})`);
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
    const title = p.title || 'To Be Announced';
    const parts = [movie ? `"${title}"` : sports && p.subTitle && !expanded ? `${title}: ${p.subTitle}` : title];
    if (!sports || expanded) ratingAssets(p.rating).forEach((badge) => parts.push({ badge }));
    if (d.getMinutes() % 30 !== 0) {
      parts.push(`(${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}\u00a0${d.getHours() < 12 ? 'am' : 'pm'})`);
    }
    if ((movie || (sports && expanded)) && p.year) parts.push(`(${p.year})`);
    if (movie && p.actors.length) parts.push(`${p.actors.slice(0, 2).join(', ')}.`);
    if (expanded && p.desc) parts.push(p.desc);
    if (!sports || expanded) {
      if (p.hd) parts.push({ badge: 'hdtv_white.png' });
      if (p.cc) parts.push({ badge: 'cc_white_y.png' });
    }
    if (movie || (sports && expanded)) parts.push(`(${duration(p)})`);
    return parts;
  }

  /**
   * The black (2010 "Gold") guide's single "Standard Grid Program" template: every programme,
   * movies included, is title, NEW, rating, (start time), HD, CC.
   */
  function plainCellText(cell) {
    const p = cell.programme;
    if (!p) return ['To Be Announced'];
    const parts = [p.title || 'To Be Announced'];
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
  // Which programmes each summary lists. Windows and the 5-entry cap follow grd_grid_schedule_detail
  // (maximum 5; the SportsStop row has a 360-minute window).
  const SUMMARY_WINDOWS = { movies: 120, sports: 360, kids: 180, hdtv: 120, hotlist: 180, plex: 180, ppv: 240, specials: 360 };
  const SUMMARY_MAX = 5;
  // Premium "multiplex" services for the Digital Plex summary (override with summaries.premium)
  const PREMIUM = /^(hbo|max|cinemax|mmax|sho|show|starz|stz|enc|encore|tmc|epix|mgm|flix|sundance)/i;
  const wants = {
    movies: (p) => ['movies', 'ppv'].includes(genre(p)),
    sports: (p) => genre(p) === 'sports',
    kids: (p) => genre(p) === 'family',
    hdtv: (p) => !!p.hd,
    hotlist: (p) => !!p.isNew && genre(p) !== 'sports',
    plex: (p, c, o) => genre(p) === 'movies' && (o.premium ? new RegExp(o.premium, 'i') : PREMIUM).test(c.name),
    ppv: (p, c) => genre(p) === 'ppv' || /ppv|pay.?per.?view|in ?demand/i.test(c.name),
    specials: (p) => p.categories.some((x) => /\bspecials?\b/i.test(x)),
  };

  /** Up to five entries ({ channel, programme }) starting in the summary's window, soonest first. */
  function summaryEntries(kind, channels, from, max = SUMMARY_MAX, options = {}) {
    const to = from + SUMMARY_WINDOWS[kind] * 60000;
    const out = [];
    for (const channel of channels) {
      for (const p of channel.programmes) {
        if (p.start >= from && p.start < to && wants[kind](p, channel, options)) out.push({ channel, programme: p });
      }
    }
    const num = (c) => parseFloat(String(c.number).replace('-', '.')) || Infinity;
    out.sort((a, b) => a.programme.start - b.programme.start || num(a.channel) - num(b.channel));
    return out.slice(0, max);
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
  const channelTag = (c) => `${c.name}${c.number ? ` Ch.${c.number}` : ''}`;
  const badges = (p, letters) => {
    const out = [];
    if (p.isNew) out.push({ badge: 'air_type_new.png' });
    const r = ratingAssets(p.rating);
    (letters ? r : r.slice(0, 1)).forEach((badge) => out.push({ badge }));
    return out;
  };
  const cast = (p) => (p.actors.length ? [`${p.actors.slice(0, 2).join(', ')}.`] : []);

  /**
   * Text of one summary entry, after the original templates: strings, {badge}, {color, text}
   * (coloured runs), {br} (line break) and {title} (the kids summary's large blue title).
   */
  function summaryText(kind, { channel, programme: p }, plain = false) {
    const movie = ['movies', 'ppv'].includes(genre(p));
    const sports = genre(p) === 'sports';
    const title = movie ? `"${p.title}"` : p.title;
    if (kind === 'kids' || kind === 'hotlist') {
      return [{ title: p.title, color: kind === 'kids' ? '#66ccff' : '#ff9966' }, ...badges(p, true), { br: true },
        { color: '#cccccc', text: `${timeOf(p.start)} ${channel.name} ${channel.number}`.trim() },
        ...cast(p), ...(p.desc ? [p.desc] : []), ...(p.year ? [`(${p.year})`] : []), `(${duration(p)})`];
    }
    if (kind === 'sports') {
      return [p.subTitle ? `${title}: ${p.subTitle}` : title, ...badges(p, true),
        ...(p.desc ? [p.desc] : []), `(${duration(p)})`];
    }
    if (kind === 'plex' || kind === 'ppv' || kind === 'specials') {
      // DMPMoviesSummary / Digital PPV / Condensed SBE: specials show their title in pink
      const parts = [kind === 'specials' ? { color: '#FFB7FF', text: title } : title, ...badges(p, !plain)];
      if (new Date(p.start).getMinutes() % 30 !== 0) parts.push(`(${timeOf(p.start)})`);
      if (p.year) parts.push(`(${p.year})`);
      parts.push(...cast(p));
      if (p.desc) parts.push(p.desc);
      if (p.hd) parts.push({ badge: 'hdtv_white.png' });
      if (p.cc) parts.push({ badge: 'cc_white_y.png' });
      parts.push(`(${duration(p)})`);
      parts.push({ color: '#FFB7FF', text: kind === 'plex' ? channelTag(channel) : `${timeOf(p.start)} ${channelTag(channel)}` });
      return parts;
    }
    // movies (Condensed Movie Summary) and hdtv
    const parts = [kind === 'hdtv' && sports && p.subTitle ? `${title}: ${p.subTitle}` : title, ...badges(p, !plain)];
    if (movie && p.year) parts.push(`(${p.year})`);
    if (movie || kind === 'hdtv') parts.push(...cast(p));
    if (p.desc) parts.push(p.desc);
    if (p.hd) parts.push({ badge: 'hdtv_white.png' });
    if (p.cc) parts.push({ badge: 'cc_white_y.png' });
    if (kind === 'hdtv') parts.push(`(${duration(p)})`);
    const color = movie ? '#FFB7FF' : sports ? '#85D852' : '#DADADA';
    parts.push({ color, text: `${timeOf(p.start)} ${channelTag(channel)}` });
    return parts;
  }

  /**
   * The spotlight banners (HOT List, FAMILY FAVES, SPORTS STOP, TV Guide): a large coloured
   * "8:00p HBO Title" line, then cast, description, year, length, NEW and rating.
   */
  function bannerText(kind, { channel, programme: p }) {
    const color = { hotlist: '#ff9966', family: '#66ccff', sports: '#3F9520' }[kind];
    const head = color ? [{ big: true, color, text: `${timeOf(p.start)} ${channel.name}` }] : [];
    const title = kind === 'sports' ? p.title : p.title;
    const parts = [...head, { big: true, text: title }, { br: true }];
    if (kind === 'sports') { if (p.subTitle) parts.push(p.subTitle); } else { parts.push(...cast(p)); if (p.desc) parts.push(p.desc); }
    if (p.year) parts.push(`(${p.year})`);
    parts.push(`(${duration(p)})`, ...badges(p, false));
    return parts;
  }

  const api = { lineup, summaryEntries, summaryText, bannerText, showAirings, onChannel, sportsArt, kidsAge, SUMMARY_WINDOWS, SLOT, SLOTS, windowStart, cells, genre, shortTime, duration, ratingAssets, cellText, plainCellText, goldCellText, blueCellText };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Layout = api;
})(this);
