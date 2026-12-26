'use strict';
// The downloaded app keeps its settings and listings in a folder of the user's own, not inside the program: an
// update replaces the program, and it may be somewhere that can't be written to.
const fs = require('fs');
const path = require('path');

const FOLDER = 'Hollywood Guide';
const DAY = 86400000;

/** The demo listings from scripts/make-sample.js? They say so in their first lines. */
function isSample(file) {
  const start = Buffer.alloc(300);
  const fd = fs.openSync(file, 'r');
  try { fs.readSync(fd, start, 0, start.length, 0); } finally { fs.closeSync(fd); }
  return start.includes('<tv generator-info-name="sample">');
}

/**
 * Should demo listings be written? Yes when there are none at all, so the first start shows a guide, and when
 * the demo is a day old, because it covers about a day and a half. The user's own file is never touched.
 */
function wantsSample(file, now = Date.now()) {
  if (!fs.existsSync(file)) return true;
  return isSample(file) && now - fs.statSync(file).mtimeMs > DAY;
}

module.exports = { FOLDER, wantsSample, inHome: (home) => path.join(home, FOLDER) };
