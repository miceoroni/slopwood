'use strict';
// The guide's scroll, rewritten from the original programs (Hollywood 5.2.16: UVSTBCard.dll moves the
// picture, UVPrevueGrid.dll starts and stops it, UVScene.dll decides where). docs/scrolling.md says
// what each part follows. Nothing here draws: it works in whole lines of the 480-line frame.
(function (root) {
  const FIELD_RATE = 60000 / 1001; // NTSC fields a second

  // scroll_speed 0-9: [lines moved, every so many fields] (UVSTBCard, SetScrollSpeed)
  const SPEEDS = [[2, 7], [2, 6], [1, 3], [2, 5], [2, 4], [1, 2], [2, 3], [2, 2], [1, 1], [2, 1]];
  const DEFAULT_SPEED = 2; // the database's scroll_speed

  const isSpeed = (v) => Number.isInteger(v) && v >= 0 && v < SPEEDS.length;
  /** Lines a second at a speed of 0-9. */
  const rate = (speed) => (SPEEDS[speed][0] / SPEEDS[speed][1]) * FIELD_RATE;

  /** The speed nearest to so many lines a second; of two that are equal, the one with smaller steps. */
  function nearest(linesPerSecond) {
    let best = DEFAULT_SPEED;
    SPEEDS.forEach((step, i) => {
      const off = Math.abs(rate(i) - linesPerSecond) - Math.abs(rate(best) - linesPerSecond);
      if (off < -1e-6 || (off < 1e-6 && step[0] < SPEEDS[best][0])) best = i;
    });
    return best;
  }

  /** The speed a config asks for. One from before `speed` existed gives lines a second or a Tulsa step. */
  function speedOf(config) {
    const { speed, scrollMode, tulsa, scrollSpeed } = config || {};
    if (isSpeed(speed)) return speed;
    if (speed === undefined && scrollMode === 'tulsa' && tulsa) {
      const { lines = 1, fields = 3 } = tulsa;
      if (lines > 0 && fields > 0) return nearest((lines / fields) * FIELD_RATE);
    } else if (speed === undefined && Number(scrollSpeed) > 0 && Number(scrollSpeed) !== 22) {
      return nearest(Number(scrollSpeed)); // 22 was the default, an estimate of what speed 2 is
    }
    return DEFAULT_SPEED;
  }

  /** Counts fields, and says when the next step is due. */
  function fieldClock([lines, fields]) {
    let age = 0; // fields since the last step
    return {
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
      reset() { age = 0; },
    };
  }

  /**
   * The scroll buffer: rows are appended below, move up in whole lines, and are dropped at the top.
   * `view` is the height of the window the rows show in, without the header.
   */
  function create({ speed = DEFAULT_SPEED, view }) {
    const clock = fieldClock(SPEEDS[speed]);
    let rows = [];
    let position = 0;   // the line at the top of the window, from the top of the first row
    let end = 0;        // the last line there is
    let holding = 0;    // seconds the scroll still stands still
    let scene;          // of the last row
    let set = null;     // first row of the set being filled
    let shown = 0;      // lines in that set
    let firstSet = true;
    let owed = 0;       // hold of a bar, passed on to the row below it

    const closeSet = (seconds) => {
      if (set) set.hold = Math.max(set.hold, seconds);
      set = null;
      shown = 0;
      firstSet = false;
    };

    return {
      get position() { return position; },
      /** Seconds the scroll still stands still. */
      get holding() { return holding; },

      /**
       * Adds a row. A row's hold is timed from when its top reaches the top of the window.
       * - `bar`: takes over the header when it has passed the top of the window
       * - `hold`: seconds to hold at this row; for a bar, once it is in place as the header
       * - `scene`: rows of one scene are gathered into sets that fill the window
       * - `full`: seconds to hold at the first row of each full set
       * - `last`: the scene ends here; its first set holds even if it doesn't fill the window
       */
      append({ height, bar = false, hold = 0, scene: of, full = 0, last = false }) {
        const row = { top: end, height, bar, hold: owed, passed: false };
        owed = bar ? hold : 0;
        rows.push(row);
        end += height;
        if (bar || of !== scene) {
          scene = of;
          set = null;
          shown = 0;
          firstSet = true;
        }
        if (bar) return;
        if (hold > 0) { // a set of its own
          row.hold = Math.max(row.hold, hold);
          set = null;
          shown = 0;
          firstSet = false;
          return;
        }
        set = set || row;
        shown += height;
        if (shown >= view || (last && firstSet)) closeSet(full);
      },

      /** Lines to move after `dt` more seconds. A step that would pass a hold stops on it. */
      advance(dt) {
        if (holding > 0) {
          holding -= dt;
          if (holding < 1e-3) holding = 0;
          return 0;
        }
        let move = Math.max(0, Math.min(clock.advance(dt), end - view - position));
        const stop = rows.find((r) => r.hold > 0 && !r.passed && r.top >= position);
        if (stop && stop.top - position <= move) {
          move = stop.top - position;
          stop.passed = true;
          holding = stop.hold;
          clock.reset(); // the first step after a hold takes its full time
        }
        position += move;
        return move;
      },

      /** Which bar the header shows (its index, -1 for none yet), and how far the next has pushed it up. */
      header(barHeight) {
        let current = -1;
        for (const [i, r] of rows.entries()) {
          if (!r.bar) continue;
          if (r.top + barHeight > position) return { current, push: Math.min(0, r.top - position) };
          current = i;
        }
        return { current, push: 0 };
      },

      /** Lines ready below the window. */
      get ahead() { return end - view - position; },

      /** Takes the first row out, once it is `clear` lines above the window; false if it isn't yet. */
      drop(clear) {
        if (!rows.length || position < rows[0].height + clear) return false;
        const { height } = rows.shift();
        for (const r of rows) r.top -= height;
        position -= height;
        end -= height;
        return true;
      },

      /** Empties the buffer. */
      clear() {
        rows = [];
        position = end = holding = shown = owed = 0;
        set = null;
        scene = undefined;
        firstSet = true;
        clock.reset();
      },

      /** Goes straight to a line, to go on from there after `hold` seconds. */
      moveTo(line, hold = 0) {
        position = line;
        holding = hold;
        for (const r of rows) r.passed = r.top <= line; // their holds have been
      },
    };
  }

  const api = { FIELD_RATE, SPEEDS, DEFAULT_SPEED, isSpeed, rate, nearest, speedOf, fieldClock, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Scroll = api;
})(typeof self !== 'undefined' ? self : this);
