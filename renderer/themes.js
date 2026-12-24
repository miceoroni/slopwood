'use strict';
// The two looks, as stored in the original guide database.
//   silver: TV Guide Network/Pop "Digital Niche" grid (GRID240): 720x240 video, grid [0,240,720,460].
//   black:  (blackStyle "genre") GRID366 of the same Channel OSG package, last changed January 2012: the
//           "bg" art set, 720x366 video, grid [0,366,720,484], 48-line rows with purple movies and green
//           sports. It is THEMES.black.genre, laid over the Gold look below.
//   black:  TV Guide Network 2010 "Gold" package (GRID SCROLLING118): 720x366 video, grid [0,366,720,456].
//   yellow: TV Guide Channel's "yellow grid" (packagesetup15, Hollywood with ps_ art, (c) 1999-2000).
//           That package carries no database, so sizes come from the artwork itself (34-line header,
//           62-line rows, a 145-line channel column, 175-line half hours) and from on-air captures:
//           video [0,0,720,252] (the package's 720x252 insertion art), grid from line 252.
/* exported THEMES, clockTime */
/* global Layout */
// yellow: programmes, summaries and messages on yellow art take black text and black badges
const dark = (kind) => !kind || kind === 'family' || kind === 'plain';
const clockTime = (t) => { const d = new Date(t); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };
const THEMES = {
  silver: {
    videoHeight: 240,
    gridTop: 240,
    gridHeight: 220,
    bar: 24,
    channelWidth: 148,
    columnWidth: 175,
    rowHeight: 48,
    pageRows: 3,
    messageLine: 20,
    messageHeights: [32, 48, 72, 94, 114, 136],
    expands: true,       // taller movie/sports rows and genre colours
    summaries: ['movies', 'sports', 'kids', 'hdtv', 'hotlist', 'plex', 'ppv', 'specials', 'ondemand', 'hotlistBanner',
      'familyBanner', 'moviePicks', 'sportsBanner', 'tvguideBanner', 'group', 'events', 'espanol'],
    promo: true,         // the website promo in the station break
    logo: true,          // the logo panel in the station break
    specialCells: true,  // seasonal and promoted-show cells (lib/occasions.js)
    logoHeight: 116,
    clock: (t) => `${Layout.shortTime(t)}m`,
    images: {
      timebar: 'ngnd_tab_header_timebox_full.png',
      banner: 'ngnd_tab_header_timebox_red.png',
      weather: 'ngnd_tab_header_timebox_grey.png',
      tab: (color) => (color === 'sponsored' ? 'tgnd_tab_header_timebox_summary.png' : `ngnd_tab_header_timebox_${color}.png`),
      summary: (kind, p, lines) => {
        const g = Layout.genre(p);
        const own = { plex: 'dmp', ppv: 'dppv', specials: 'csbe' }[kind];
        const art = own || (kind === 'movies' ? 'cmv' : kind === 'sports' ? 'sports'
          : g === 'movies' || g === 'ppv' ? 'dmp' : g === 'sports' ? 'sports' : 'grid');
        return `ng_${art}_summary_sx${lines}.png`;
      },
      clock: 'ngnd_tab_clock_fixed.png',
      channel: 'ng_channel_box_fixed.png',
      cell: (kind, span, lines, expanded) => (expanded
        ? `ng_${kind ? `${kind}_` : ''}expanded_program_3x${lines}.png`
        : `ng_${kind ? `${kind}_` : ''}grid_program_${span}x2.png`),
      left: 'ng_white_leftarrow.png',
      right: 'ng_white_rightarrow.png',
      dateline: 'ng_dateline_sx1.png',
      footer: 'ng_copyright_sx1.png',
      // Message Channel art by line count: 32, 48, 72, 94, 114, 136 lines tall
      message: (lines) => `ng_message_channel_sx${lines}.png`,
      badge: (file) => file,
    },
  },
  black: {
    videoHeight: 366,
    gridTop: 366,
    gridHeight: 90,
    bar: 18,
    channelWidth: 162,
    columnWidth: 186,
    rowHeight: 36,
    pageRows: 2,
    messageLine: 18,
    messageHeights: [18, 36, 54, 72],
    expands: false,
    summaries: ['movies'], // the only summary scene in the Gold package
    logo: false,
    logoHeight: 90,
    copyrightTab: true,  // Pop, January 2016: the copyright line takes over the header, above the logo
    // "3:11pm" over plain "3:00" slots, as on Pop in April 2016 (the stored clock-format is "%#I:%M")
    clock: (t) => `${Layout.shortTime(t)}m`,
    slotLabel: (t) => Layout.shortTime(t).slice(0, -1),
    images: {
      timebar: 'ognd_tab_header_timebox_full.png',
      banner: 'ognd_tab_header_timebox_summary.png',
      weather: 'ognd_tab_header_timebox_summary.png',
      tab: () => 'ognd_tab_header_timebox_summary.png',
      // Gold's Condensed Movie Summary has no art of its own ("og" key): the message art
      summary: (_kind, _p, lines) => `og_message_channel_sx${lines}.png`,
      clock: 'ognd_tab_clock_fixed.png',
      channel: 'ogs_channel_box_fixed.png',
      cell: (_kind, span) => `ogs_grid_program_${span}x1.png`,
      left: 'ogs_white_leftarrow.png',
      right: 'ogs_white_rightarrow.png',
      dateline: 'og_dateline_sx1.png',
      footer: 'og_copyright_sx1.png',
      // 18, 36, 54, 72 lines tall; the Gold style allows 4 lines (max-lines)
      message: (lines) => `og_message_channel_sx${lines}.png`,
      badge: (file) => `og_${file.replace(/^rating_white_/, 'rating_')}`,
    },
    // What GRID366 changes. Header, clock and tabs stay Gold's (ognd_tab_*); the Normal style's
    // bkgnd-bitmap-key "bg" gives the cells, channel boxes, messages and bars the bg art.
    genre: {
      gridHeight: 114,      // [366, 484], cut at the frame's last line
      rowHeight: 48,
      messageLine: 20,
      messageHeights: [32, 48, 72, 94, 114, 136],
      summaryLine: 18,
      summaryHeights: [18, 36, 54, 72],
      expands: true,
      expandKinds: ['movies', 'sports'],
      cellGenre: (g) => ({ movies: 'movies', ppv: 'movies', sports: 'sports' }[g] || ''), // no ppv or family bg art
      plainSummaries: true, // its Condensed Movie Summary is Gold's: og art, og badges, DIN Medium 18
      summaries: ['movies', 'group'],
      promo: true,
      logo: true,
      logoHeight: 72,
      copyrightTab: false,
      images: {
        channel: 'bg_channel_box_fixed.png',
        // bg_movies_expanded_program_3x2 and 3x3 were left plain black, unlike the taller movie art
        // and all the sports art: use the 48-line movie cell and the 3x4 one, stretched, instead
        cell: (kind, span, lines, expanded) => (expanded && !(kind === 'movies' && lines === 2)
          ? `bg_${kind}_expanded_program_3x${kind === 'movies' ? Math.max(4, lines) : lines}.png`
          : `bg_${kind ? `${kind}_` : ''}grid_program_${span}x2.png`),
        left: 'bg_white_leftarrow.png',
        right: 'bg_white_rightarrow.png',
        dateline: 'bg_dateline_sx1.png',
        footer: 'bg_copyright_sx1.png',
        message: (lines) => `bg_message_channel_sx${lines}.png`,
        badge: (file) => file,
        summaryBadge: (file) => `og_${file.replace(/^rating_white_/, 'rating_')}`,
      },
    },
  },
  // TV Guide Channel's blue grid (c. 2004-2007): the "hg" art set, styled as the guide database's
  // PCTV, Dish and DirecTV packages: GRID [0,252,720,484], 24-line header with the clock in
  // [0,0,148,24], 47-line cells, white Humanist 521 Bold 19 text with a 22,24,26 shadow centred
  // in the cell. The clock's seconds, the channel boxes and the header and weather text follow a
  // recording of the cable version (Tampa, May 2004). blueHeader "nownext" gives the satellite
  // (Dish/DirecTV) header: "Now / Next / Later" baked into the bar and the clock in ET.
  blue: {
    videoHeight: 252,
    gridTop: 252,
    gridHeight: 228,
    bar: 24,
    channelWidth: 148,
    columnWidth: 175,
    rowHeight: 48,
    pageRows: 4,
    messageLine: 20,
    messageHeights: [47, 52, 72, 93, 114],   // hg_message_channel_sx1-5
    summaryLine: 20,
    summaryHeights: [32, 47, 72, 93, 114, 135], // hg_*_summary_SX1-6
    expands: true,
    expandKinds: ['movies', 'sports', 'ppv', 'family'],
    rowHeights: { 2: 48, 3: 72, 4: 93, 5: 114, 6: 135 },
    cellText: 'blue',
    cellLine: 20,
    maxLines: 6,
    fixedSummaries: false,
    summaries: ['movies', 'sports', 'kids', 'hdtv', 'plex', 'ppv', 'ondemand', 'source', 'group', 'events', 'espanol'],
    promo: true,         // the website promo in the station break
    titles: { plex: 'Movies on Digital Cable' }, // DigitalPlexHeader
    logo: true,
    specialCells: true,
    logoHeight: 116,
    weatherTitle: 'Local Weather',
    clock: (t) => `${clockTime(t)}:${String(new Date(t).getSeconds()).padStart(2, '0')}`,
    images: {
      timebar: 'hgnd_tab_header_timebox_full.png',
      // every other header ("You're watching", weather, summary tabs) on the same bar without the
      // half-hour dividers: hgnd_tab_header_timebox_full_sl, as the packages' Sports/HDTV headers
      banner: 'hgnd_tab_header_timebox_full_sl.png',
      weather: 'hgnd_tab_header_timebox_full_sl.png',
      tab: () => 'hgnd_tab_header_timebox_full_sl.png',
      titleBar: { file: 'hg_header_text_sx1.png', height: 47 },
      summary: (kind, p, lines) => {
        const g = Layout.genre(p);
        // Source Summary: a grid, dmp (movies) or sports row by the programme's genre
        if (kind === 'source') return `hg_${g === 'movies' || g === 'ppv' ? 'dmp' : g === 'sports' ? 'sports' : 'grid'}_summary_sx${lines}.png`;
        const art = { movies: 'movie', sports: 'sports', kids: 'family', plex: 'dmp', ppv: 'dppv', ondemand: 'vod' }[kind]
          || (g === 'movies' ? 'movie' : g === 'sports' ? 'sports' : g === 'family' ? 'family' : 'grid');
        // (hg_dngrid, the satellite packages' HDTV art, has the Dish logo where the text goes)
        return `hg_${art}_summary_sx${Math.min(6, Math.max(1, lines))}.png`;
      },
      clock: 'hgnd_tab_clock_fixed.png',
      channel: 'hg_channel_box_fixed.png',
      background: 'hg_background_fixed2.png',
      cell: (kind, span, lines, expanded) => {
        const k = { movies: 'movies_', sports: 'sports_', ppv: 'ppv_', family: 'family_' }[kind] || '';
        return expanded ? `hg_${k}expanded_program_3x${lines}.png` : `hg_${k}grid_program_${span}x2.png`;
      },
      left: 'hg_white_leftarrow.png',
      right: 'hg_white_rightarrow.png',
      dateline: 'hg_dateline_sx1.png',
      footer: 'hg_copyright_sx1.png',
      message: (lines) => `hg_message_channel_sx${Math.min(5, lines)}.png`,
      badge: (file) => file,
      blueWeather: true,
    },
  },
  yellow: {
    videoHeight: 252,
    gridTop: 252,
    gridHeight: 228,       // [252, 484] cut at the frame's last line: header and three rows
    bar: 34,
    channelWidth: 145,
    columnWidth: 175,
    rowHeight: 62,
    pageRows: 3,
    messageLine: 24,
    messageHeights: [36, 60, 88],                  // ps_message_channel_Sx1-3
    summaryLine: 22,
    summaryHeights: [62, 62, 91, 113, 135, 157, 179], // ps_*_summary_Sx2-7 (one line uses Sx2)
    expands: true,
    expandKinds: ['movies', 'ppv'],                 // only these have *_expanded_program art
    rowHeights: { 2: 62, 3: 91, 4: 113, 5: 135, 6: 157, 7: 179 },
    badgeLead: 2,          // the gap before a badge on air: two spaces' worth (.gap2 in style.css)
    cellText: 'gold',      // the Gold package's own cell templates (lib/layout.js goldCellText)
    cellLine: 24,          // Humanist 777 Bold 22 (the Gold style); 23 to 24 a line in three captures
    maxLines: 7,
    fixedSummaries: false, // no 100-line HOT List / kids art in this package
    summaries: ['movies', 'sports', 'plex', 'ppv', 'hotlist', 'source'],
    sourceText: 'sourceGold', // its Source Summary has its own template
    // header texts stored in the Gold package (DigitalPPVHeader, DigitalPlexHeader, TVGC_WeatherHeader)
    titles: { plex: 'Movies on Digital Cable', ppv: 'Summary of Digital PPV Channels' },
    weatherTitle: 'Local Weather',
    logo: true,
    logoHeight: 190,
    // on air: a running clock with seconds ("10:51:36") and slots as "11:00 PM"
    clock: (t) => `${clockTime(t)}:${String(new Date(t).getSeconds()).padStart(2, '0')}`,
    slotLabel: (t) => `${clockTime(t)} ${new Date(t).getHours() < 12 ? 'AM' : 'PM'}`,
    images: {
      timebar: 'psnd_header_timebox_full.png', // the one with half-hour dividers
      // summary, weather and logo headers use the "_sl" bar (the Gold package's *Header styles)
      banner: 'psnd_header_timebox_full_sl.png',
      weather: 'psnd_header_timebox_full_sl.png',
      tab: () => 'psnd_header_timebox_full_sl.png', // every tab is yellow; the colour is in the rows
      titleBar: { file: 'ps_header_text_sx1.png', height: 36 },
      summary: (kind, p, lines) => {
        const g = Layout.genre(p);
        const art = { movies: 'movie', sports: 'sports', plex: 'dmp', ppv: 'dppv', hotlist: 'sbs', source: 'sbs' }[kind]
          || (g === 'movies' ? 'movie' : g === 'sports' ? 'sports' : g === 'ppv' ? 'dppv' : 'movie');
        return `ps_${art}_summary_sx${Math.min(7, Math.max(2, lines))}.png`;
      },
      clock: 'psnd_clock_fixed.png', // plain: the time-slot bar brings its own divider at x=145
      channel: 'ps_channel_box_fixed.png',
      cell: (kind, span, lines, expanded) => {
        const k = { movies: 'movies_', sports: 'sports_', ppv: 'ppv_', family: 'childrens_' }[kind] || '';
        return expanded ? `ps_${k}expanded_program_3x${lines}.png` : `ps_${k}grid_program_${span}x2.png`;
      },
      // black arrows and badges on the yellow cells, white ones on red, green and purple
      left: (kind) => `ps_${dark(kind) ? 'black' : 'white'}_leftarrow.png`,
      right: (kind) => `ps_${dark(kind) ? 'black' : 'white'}_rightarrow.png`,
      background: 'ps_background_fixed.png', // the tan behind the grid's rounded cells
      dateline: 'ps_dateline_sx1.png',
      footer: 'ps_footer_text_sx1.png',
      logo: { file: 'ps_tvguide_logo_background.png', height: 190 },
      logoPanel: 'ps_tvguide_background.png', // LogoBackground: an uploaded logo goes on this
      message: (lines) => `ps_message_channel_sx${lines}.png`,
      // no NEW or HD art in this package
      badge: (file, kind) => {
        if (/^(air_type_new|hdtv)/.test(file)) return null;
        const shade = dark(kind) ? 'black' : 'white';
        return `ps_${file.replace(/^rating_white_/, `rating_${shade}_`).replace(/^cc_white_y/, `cc_${shade}_y`)}`;
      },
      weatherIcon: (name, little) => `ps_wx_${name === 'sleet' ? 'snow' : name}${little ? '_little' : ''}.png`,
    },
  },
};
