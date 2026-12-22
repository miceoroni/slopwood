'use strict';
// Scroll stepping as on the STB Tulsa card (STB Tulsa SDK 1.2, SURFACEDESCEXT): the picture moves
// `lines` whole lines (lScrollPixelsPerStep) every `fields` NTSC fields (dwScrollVerticalsPerStep)
// and stands still in between.
(function (root) {
  const FIELD_RATE = 60000 / 1001;
  // Defaults: the 2009 US capture moves 1 line every 3 fields (19.98 lines a second).
  const DEFAULTS = { lines: 1, fields: 3 };
  const LIMITS = { lines: [1, 8], fields: [1, 60] };

  const whole = (v, key) => {
    const n = Math.round(Number(v));
    const [lo, hi] = LIMITS[key];
    return n >= lo && n <= hi ? n : DEFAULTS[key];
  };

  function create(step) {
    const lines = whole((step || {}).lines, 'lines');
    const fields = whole((step || {}).fields, 'fields');
    let age = 0; // fields since the last step
    return {
      /** Lines to move after `dt` more seconds: 0 or a multiple of `lines`. */
      advance(dt) {
        const passed = dt * FIELD_RATE;
        // A 60 Hz screen is taken as showing one field per frame (120 Hz: half a field, and so on).
        // Counting real time instead would stretch one step by a frame every 17 seconds.
        const quarter = Math.round(passed * 4) / 4;
        age += quarter > 0 && Math.abs(passed - quarter) < 0.04 ? quarter : passed;
        const steps = Math.floor(age / fields + 1e-6);
        age = Math.max(0, age - steps * fields);
        return steps * lines;
      },
      /** Start a full step again, as after a pause. */
      reset() { age = 0; },
    };
  }

  const api = { FIELD_RATE, DEFAULTS, LIMITS, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FieldClock = api;
})(typeof self !== 'undefined' ? self : this);
