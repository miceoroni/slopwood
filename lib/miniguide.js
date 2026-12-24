'use strict';
// The mini guide: a strip at the bottom of a full-screen picture, with two channels at a time and the
// two programmes that are on each now and next. TV Guide Network showed it during live shows, instead of
// the scrolling grid. Pure logic, shared by the renderer (as a <script>), the remote page's checks and the
// tests. The rules follow the original's stored procedures usp_bar_minigrid and usp_bar_minigrid_display.
(function (root) {
  const Layout = typeof module !== 'undefined' ? require('./layout') : root.Layout;

  // By their name in config.guide. lines: [top, bottom] in the 720x480 frame. The first is measured from a
  // recording of February 2008, the second is the scene "TickerBarListing 2Line" of the 2010 database.
  const LOOKS = {
    MINIGUIDE: { look: 'red', lines: [394, 484], art: 'bg_tickerbar_message.png' },
    MINIGUIDEBLACK: { look: 'black', lines: [390, 480], art: 'hg_tickerbar.png' },
  };
  const CHANNELS = 2; // on a page
  const DAY = 24 * 60 * 60000;
  const DEFAULTS = { seconds: 6, messages: [] }; // a page stayed for 6.0 seconds in the recording
  const LIMITS = { seconds: [2, 60], messages: 20, letters: 100 };

  const keyOf = (guide) => (typeof guide === 'string' ? guide.toUpperCase().replace(/\s+/g, '') : '');
  /** The look config.guide asks for, or null when it is a size of the scrolling grid. */
  const look = (guide) => (Object.hasOwn(LOOKS, keyOf(guide)) ? LOOKS[keyOf(guide)] : null);

  const cleanMessages = (list) => (Array.isArray(list) ? list : [])
    .map((m) => String(m ?? '').trim().slice(0, LIMITS.letters)).filter(Boolean).slice(0, LIMITS.messages);

  /** config.miniGuide with everything unusable replaced by its default. */
  function options(own) {
    const o = own && typeof own === 'object' ? own : {};
    const seconds = Number(o.seconds);
    const [lo, hi] = LIMITS.seconds;
    return {
      seconds: seconds > 0 ? Math.min(hi, Math.max(lo, seconds)) : DEFAULTS.seconds,
      messages: cleanMessages(o.messages),
    };
  }

  /**
   * A channel's line: its first two programmes that end after the current half hour starts (which moves on
   * at :18 and :48, as in the grid). Null when there are none, or nothing but "Off Air".
   */
  function line(channel, now) {
    const start = Layout.windowStart(now);
    const shows = channel.programmes.filter((p) => p.stop > start && p.start < start + DAY)
      .sort((a, b) => a.start - b.start).slice(0, 2);
    if (shows.every((p) => /^off[ -]air$/i.test(p.title || ''))) return null;
    return {
      channel: String(channel.number || ''),
      name: Layout.callLetters(channel.name),
      // the short title wherever the listings have one
      shows: shows.map((p) => ({ time: Layout.shortTime(p.start), title: p.shortTitle || p.title || 'To Be Announced' })),
    };
  }

  /** The next page from channel number `from` of the list on: { lines, next, ended }; the first channel follows the last. */
  function page(channels, from, now) {
    const lines = [];
    let at = from < channels.length ? from : 0;
    let ended = false;
    for (let tried = 0; tried < channels.length && lines.length < CHANNELS; tried++) {
      const found = line(channels[at], now);
      if (found) lines.push(found);
      at = (at + 1) % channels.length;
      if (at === 0) ended = true;
    }
    return { lines, next: at, ended };
  }

  const api = { LOOKS, DEFAULTS, LIMITS, look, options, cleanMessages, line, page };
  if (typeof module !== 'undefined') module.exports = api;
  else root.MiniGuide = api;
})(this);
