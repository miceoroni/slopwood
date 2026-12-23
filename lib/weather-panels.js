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
  /** The id of a panel there is: the one asked for, or TV Guide Network's. */
  const pick = (id) => (Object.hasOwn(PANELS, id || '') ? id : 'network');

  const api = { PANELS, pick };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WeatherPanels = api;
})(typeof self !== 'undefined' ? self : this);
