'use strict';
// The styles for a theme of the user's own (lib/custom-themes.js), laid over style.css.
/* exported CustomTheme */
const CustomTheme = (() => {
  // #guide in front makes a rule win over every theme's own in style.css.
  const SELECTORS = {
    listings: ['.cell .text'], movies: ['.cell.movies .text'], sports: ['.cell.sports .text'], family: ['.cell.family .text'], ppv: ['.cell.ppv .text'],
    header: ['.timebar span'], clock: ['#clock'], channel: ['.channel', '.channel .name', '.channel .number'], bars: ['.bar', '.summarybar'],
    messages: ['.message .text'], summaries: ['.summary .text', '.summary .kidstitle'],
    banners: ['.bannerscene .btext', '.bannerscene .big', '.groupscene .gtext', '.eventsscene .esched', '.eventsscene .ecol'],
    weather: ['.weather div'],
  };
  const select = (part) => SELECTORS[part].map((s) => `#guide ${s}`).join(', ');
  const family = (part) => `Custom ${part}`;

  /** theme.sizes over the base theme's numbers. */
  function sized(T, sizes) {
    const out = { ...T };
    const bottom = sizes.bottom ?? T.gridTop + T.gridHeight;
    out.gridTop = sizes.top ?? T.gridTop;
    out.bar = sizes.headerHeight ?? T.bar;
    out.gridHeight = Math.max(out.bar + 24, bottom - out.gridTop);
    for (const k of ['rowHeight', 'channelWidth', 'columnWidth']) if (sizes[k]) out[k] = sizes[k];
    // three half hours have to fit beside the channels
    out.columnWidth = Math.min(out.columnWidth, Math.floor((720 - out.channelWidth) / 3));
    if (Object.keys(sizes).length) out.pageRows = Math.max(1, Math.floor((Math.min(480, out.gridTop + out.gridHeight) - out.gridTop - out.bar) / out.rowHeight));
    return out;
  }

  /** Style rules for the theme. `base` is the built-in theme and `T` the same after sized(). */
  function css(theme, base, T) {
    const rules = [];
    const wider = T.channelWidth - base.channelWidth;
    if (T.bar !== base.bar) rules.push(`#guide .timebar span, #guide #clock { top: 0; line-height: ${T.bar}px; }`);
    const strip = theme.base === 'black' && !T.expands; // Gold: the channel box fills the row, whatever its size
    if (!strip && (T.rowHeight !== base.rowHeight || wider)) {
      rules.push(`#guide .channel { background-size: 100% min(${T.rowHeight}px, 100%); }`);
    }
    if (wider) {
      // the text keeps its margins inside the wider or narrower box
      const { box, clock, title } = {
        silver: { box: 91, clock: 139, title: [148, 525] }, black: { box: 105, clock: 105, title: [162, 558] },
        yellow: { box: 82, clock: 138, title: [145, 555] }, blue: { box: 91, clock: T.nowNext ? 148 : 91, title: [148, 416] },
      }[theme.base];
      if (!strip) rules.push(`#guide .channel div { width: ${Math.max(20, box + wider)}px; }`);
      rules.push(`#guide #clock { width: ${Math.max(40, clock + wider)}px; }`,
        '#guide #clockbox { background-size: 100% 100%; }',
        // blue's cable header sits 3 lines further right than its cells
        ...(theme.base === 'blue' && !T.nowNext ? [`#guide .timebar .fill { left: ${T.channelWidth + 3}px; }`,
          `#guide #clockbox, #guide .timebar .corner { width: ${T.channelWidth + 3}px; }`] : []),
        `#guide .timebar .title { left: ${title[0] + wider}px; width: ${title[1] - wider}px; }`);
    }
    if (wider || T.columnWidth !== base.columnWidth) {
      // the header's art has the dividers in it: stretch it with the columns
      const width = Math.round((720 - base.channelWidth) * T.columnWidth / base.columnWidth);
      rules.push(`#guide .timebar .fill { width: ${width}px; }`, `#guide .timebar .slot { width: ${T.columnWidth}px; }`,
        '#guide .timebar.banner .fill, #guide .timebar.weatherbar .fill { width: calc(720px - var(--channel-width)); }');
    }
    const { background, ...parts } = theme.colors;
    if (background) rules.push(`#guide, #guide .row { background: ${background}; }`);
    // listings before the genres, which are more specific anyway
    for (const [part, { text, shadow }] of Object.entries(parts)) {
      if (text) rules.push(`${select(part)} { color: ${text}; }`);
      if (shadow) rules.push(`${select(part)} { text-shadow: ${shadow === 'none' ? 'none' : `2px 2px 0 ${shadow}`}; }`);
    }
    for (const [part, { size }] of Object.entries(theme.fonts)) {
      rules.push(`${select(part)} { font-family: '${family(part)}', sans-serif;${size ? ` font-size: ${size}px;` : ''} }`);
    }
    for (const name of ['network', 'pop']) {
      const url = theme.images[`logo_${name}.png`];
      if (url) rules.push(`#guide .logo.${name} { background-image: url('${url}'); }`);
    }
    return rules.join('\n');
  }

  return { SELECTORS, sized, css, family };
})();
if (typeof module !== 'undefined') module.exports = CustomTheme;
