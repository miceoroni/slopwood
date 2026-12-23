'use strict';
// The backgrounds of the silver and black weather panel (config.weather.background): TV Guide's own
// two and the sponsors' ones (Weather_BKG_*). In the original the weather_sponsor setting names the
// file, and a sponsor booked for the date takes its place (usp_grd_weather_display). `top` is the
// line of the picture that the 72-line panel starts at.
(function (root) {
  const PANELS = {
    network: { name: 'TV Guide Network', file: 'weather_bkg_tvgn.png', top: 29 },
    channel: { name: 'TV Guide Channel', file: 'weather_bkg_generic.png', top: 29 },
    ricola: { name: 'Ricola', file: 'weather_bkg_ricola.png', top: 0 },
    oxiclean: { name: 'OxiClean', file: 'weather_bkg_oxiclean.png', top: 0 },
    oxiclean2: { name: 'OxiClean: What\'s your Stain Story?', file: 'weather_bkg_oxiclean_a.png', top: 0 },
    oxiclean3: { name: 'OxiClean: Tell us your Stain Story!', file: 'weather_bkg_oxiclean_b.png', top: 0 },
    kaboom: { name: 'Kaboom', file: 'weather_bkg_kaboom.png', top: 0 },
    proactiv: { name: 'Proactiv', file: 'weather_bkg_proactiv.png', top: 0 },
  };
  const TURNS = 'turns'; // weather.background: the panels in weather.sponsors, one after the other
  const SPONSORS = ['ricola', 'oxiclean', 'kaboom', 'proactiv'];
  // In all of these, `own` lists the ids of the user's own sponsors (lib/own-sponsors.js).
  const known = (id, own = []) => typeof id === 'string' && (Object.hasOwn(PANELS, id) || own.includes(id));

  /** The choice as set, or TV Guide Network's panel for one there isn't. */
  const pick = (id, own) => (id === TURNS || known(id, own) ? id : 'network');
  /** The panels that take turns: the known ones in the list, or the usual four sponsors. */
  function sponsors(list, own) {
    const ids = Array.isArray(list) ? list.filter((id) => known(id, own)) : [];
    return ids.length ? [...new Set(ids)] : SPONSORS;
  }
  /** The ids of the panels to show in turn, for the weather section of config.json; one when they don't change. */
  function shown(weather, own) {
    const { background, sponsors: list } = weather || {};
    const id = pick(background, own);
    return id === TURNS ? sponsors(list, own) : [id];
  }
  /** An image this wide is a whole panel; any other is a logo, which goes on the left of a plain one. */
  const isWhole = (width, height) => width >= height * 7;

  const api = { PANELS, TURNS, known, isWhole, pick, sponsors, shown };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WeatherPanels = api;
})(typeof self !== 'undefined' ? self : this);
