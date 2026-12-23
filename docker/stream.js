'use strict';
// Sends out the container's virtual screen and sound (see lib/output.js), always over HTTP on port
// 8090, and to the UDP address from the web page or STREAM_URL if there is one.
const os = require('os');
const path = require('path');
const { startOutput, outputOptions } = require('../lib/output');
const { readJson, watchFiles } = require('../lib/files');

const DATA = process.env.GUIDE_DATA;
const input = ({ fps }) => [
  '-nostdin',
  '-thread_queue_size', '512', '-f', 'x11grab', '-draw_mouse', '0', '-framerate', String(fps),
  '-video_size', `${Number(process.env.SCREEN_WIDTH || 720)}x480`, '-i', process.env.DISPLAY,
  '-thread_queue_size', '512', '-f', 'pulse', '-i', 'guide.monitor',
];

let current = '';
let output = null;
function start() {
  let config;
  try {
    config = readJson(path.join(DATA, 'config.json'), {}) || {};
  } catch (err) {
    console.warn('output: config.json ignored:', err.message);
    if (output) return; // a slip while editing it by hand must not stop the stream
    config = {};
  }
  const options = outputOptions(config.output);
  if (JSON.stringify(options) === current) return;
  current = JSON.stringify(options);
  for (const p of options.problems) console.warn('output:', p);
  if (output) output.stop();
  output = startOutput({
    ...options,
    command: 'ffmpeg',
    input: input(options),
    // always the same folder: a restarted container keeps its /tmp, and a new one each time would pile up
    folder: path.join(os.tmpdir(), 'guide-hls'),
  });
}
start();
watchFiles(DATA, ['config.json'], start);
