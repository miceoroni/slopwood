'use strict';
// The guide used to live in the app/ folder of the repository. Updating moves the program out, but git
// leaves the files it doesn't track behind. This brings them along the first time the guide starts.
const fs = require('fs');
const path = require('path');

const FILES = ['xmltv.xml', 'custom'];             // never part of the program
const SETTINGS = ['config.json', 'messages.json']; // there only if the old folder was kept or copied over

/** Moves what is left in <root>/app to <root>. Nothing newer is lost: a file it replaces is kept as *.before-move. */
function moveOldFiles(root) {
  const old = path.join(root, 'app');
  const moved = [];
  const take = (name, replace) => {
    const from = path.join(old, name);
    const to = path.join(root, name);
    if (!fs.existsSync(from)) return;
    if (fs.existsSync(to)) {
      if (!replace || fs.existsSync(`${to}.before-move`)) return;
      fs.copyFileSync(to, `${to}.before-move`);
    }
    fs.renameSync(from, to);
    moved.push(name);
  };
  try {
    for (const name of FILES) take(name, false);
    for (const name of SETTINGS) take(name, true);
  } catch (err) {
    console.warn(`could not bring everything over from ${old}: ${err.message}`);
  }
  if (moved.length) console.log(`brought over from the old app folder: ${moved.join(', ')}`);
  return moved;
}

module.exports = { moveOldFiles };
