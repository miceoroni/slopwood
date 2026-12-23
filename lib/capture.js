'use strict';
// Takes the picture and sound of the guide's window for lib/output.js. A hidden window records it with
// Chromium's own tab capture, so it works the same on Windows, macOS and Linux, needs no sound card
// loopback, and goes on when the guide page is restarted or its window is covered.
const { BrowserWindow, session } = require('electron');
const path = require('path');

const MAX_WAITING = 32 * 1024 * 1024; // bytes ffmpeg hasn't taken: it is stuck
const INPUT = ['-fflags', 'nobuffer', '-probesize', '500000', '-analyzeduration', '1000000', '-f', 'matroska', '-i', 'pipe:0'];

/** Cuts off the black bars of a full-screen window, and brings any window size back to the guide's own. */
const fitFilter = (w, h) => `crop='min(iw,ih*${w}/${h})':'min(ih,iw*${h}/${w})',scale=${w}:${h},setsar=1`;

/** Records `win` into the stdin of `child` (an ffmpeg run). Returns a function that ends it. */
function feedWindow(win, child) {
  const own = session.fromPartition('guide-output'); // not saved; keeps the handler away from the guide's page
  own.setDisplayMediaRequestHandler((_request, reply) => {
    if (win.isDestroyed()) return reply({});
    const { mainFrame } = win.webContents;
    // local echo: without it the guide's own computer would go silent
    return reply({ video: mainFrame, audio: mainFrame, enableLocalEcho: true });
  });
  const hidden = new BrowserWindow({
    show: false,
    webPreferences: { session: own, preload: path.join(__dirname, '..', 'preload-capture.js'), backgroundThrottling: false },
  });
  const fail = (why) => {
    console.warn('output: recording the guide stopped:', why);
    child.kill('SIGKILL'); // lib/output.js starts both again
  };
  hidden.webContents.ipc.on('capture-data', (_event, data) => {
    if (child.stdin.destroyed) return;
    if (child.stdin.writableLength > MAX_WAITING) fail('ffmpeg is stuck');
    else child.stdin.write(data);
  });
  hidden.webContents.ipc.on('capture-ended', (_event, why) => fail(why));
  hidden.webContents.on('render-process-gone', (_event, { reason }) => fail(reason));
  hidden.loadFile(path.join(__dirname, '..', 'renderer', 'capture.html'))
    // "true": as if the user had clicked, which starting a capture asks for
    .then(() => hidden.webContents.executeJavaScript('record()', true))
    .catch((err) => { if (!hidden.isDestroyed()) fail(err.message); });
  return () => { if (!hidden.isDestroyed()) hidden.destroy(); };
}

module.exports = { feedWindow, fitFilter, INPUT };
