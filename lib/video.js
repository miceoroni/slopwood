'use strict';
// Receives a UDP stream with ffmpeg and hands it to the window as fragmented MP4,
// which Chromium can play through Media Source Extensions (it cannot open UDP itself).
const { spawn } = require('child_process');
const fs = require('fs');

const RETRY_MS = 1000;
const MAX_BOX = 64 * 1024 * 1024; // no 200 ms piece is this large: the stream is damaged

function findFfmpeg(configured) {
  if (configured) return configured;
  // The static Linux build segfaults on network input, so Linux uses the system's ffmpeg.
  if (process.platform === 'linux') return 'ffmpeg';
  try {
    const bundled = require('ffmpeg-static');
    if (bundled && fs.existsSync(bundled)) return bundled;
  } catch { /* optional dependency not installed */ }
  return 'ffmpeg';
}

/** Accepts VLC-style udp://@:1234 too, and gives up on a silent stream so it can be reopened. */
const HTTP = /^https?:\/\//i;

function inputUrl(url) {
  let out = String(url).trim().replace(/^(udp|rtp):\/\/@?(:)/i, '$1://0.0.0.0$2').replace(/^(udp|rtp):\/\/@/i, '$1://');
  if (!/^(udp|rtp|https?):\/\//i.test(out)) {
    throw new Error(`video url must start with udp://, rtp://, http:// or https://, got "${url}"`);
  }
  if (/^udp:/i.test(out)) {
    for (const [key, value] of [['timeout', 5000000], ['fifo_size', 200000], ['overrun_nonfatal', 1]]) {
      if (!new RegExp(`[?&]${key}=`).test(out)) out += `${out.includes('?') ? '&' : '?'}${key}=${value}`;
    }
  }
  return out;
}

/** HLS playlist? By extension, ignoring any query string (".m3u8?token=..."). */
const isHls = (url) => /\.m3u8?(?:$|[?#])/i.test(String(url).trim());

/**
 * Options before -i. HTTP sources (MPEG-TS over HTTP, or an HLS .m3u8 playlist) get ffmpeg's
 * reconnects and a read timeout, and are read at their own pace (-re), so a recorded file or a
 * finished playlist plays in real time instead of being pulled down as fast as the network allows.
 * Live HLS starts three segments from the end, as players do.
 */
function inputArgs(url) {
  const src = inputUrl(url);
  if (!HTTP.test(src)) return ['-i', src];
  const args = ['-re', '-rw_timeout', '15000000', '-reconnect', '1', '-reconnect_streamed', '1',
    '-reconnect_on_network_error', '1', '-reconnect_delay_max', '5', '-user_agent', 'Hollywood-Guide'];
  if (isHls(src)) args.push('-live_start_index', '-3', '-f', 'hls');
  return [...args, '-i', src];
}

function ffmpegArgs({ url, fit, letterbox }) {
  // Deinterlace broadcast material and square up anamorphic pixels.
  const filters = ['yadif=deint=interlaced', 'scale=trunc(iw*sar/2)*2:ih', 'setsar=1'];
  // "original" repeats the source crop stored in the guide's database.
  if (fit === 'original') filters.push('scale=720:480', 'crop=672:372:24:0');
  else {
    // Letterbox: like the original LetterboxOverlay, keep only the widescreen band of a 4:3 feed
    // (lines 60-410 of 486). A feed that is already widescreen is left whole.
    if (letterbox !== false) {
      filters.push("crop=iw:'if(gt(iw/ih,1.6),ih,trunc(ih*350/486/2)*2)':0:'if(gt(iw/ih,1.6),0,trunc(ih*60/486/2)*2)'");
    }
    filters.push("scale='min(960,iw)':-2");
  }
  return [
    '-hide_banner', '-loglevel', 'error', '-nostdin',
    '-fflags', 'nobuffer', '-probesize', '2000000', '-analyzeduration', '2000000',
    ...inputArgs(url),
    '-map', '0:v:0', '-map', '0:a:0?',
    '-vf', filters.join(','),
    '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-pix_fmt', 'yuv420p',
    '-profile:v', 'baseline', '-g', '30',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-ar', '48000',
    '-f', 'mp4', '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
    '-frag_duration', '200000', '-flush_packets', '1', 'pipe:1',
  ];
}

/**
 * Regroups ffmpeg's byte stream into whole MP4 segments: one init, then moof+mdat pairs. Throws when
 * the bytes aren't MP4, instead of collecting them for a box that never ends.
 */
function segmenter(emit) {
  let pending = Buffer.alloc(0);
  let held = [];
  return (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= 8) {
      const size = pending.readUInt32BE(0);
      if (size < 8 || size > MAX_BOX) throw new Error('damaged MP4 stream');
      if (pending.length < size) return;
      const type = pending.toString('latin1', 4, 8);
      held.push(pending.subarray(0, size));
      pending = pending.subarray(size);
      if (type === 'moov') {
        const data = Buffer.concat(held);
        held = [];
        emit({ type: 'init', hasAudio: data.includes('mp4a'), data });
      } else if (type === 'mdat') {
        const data = Buffer.concat(held);
        held = [];
        emit({ type: 'segment', data });
      }
    }
  };
}

function startVideo(options, send) {
  const command = findFfmpeg(options.ffmpegPath);
  let child = null;
  let timer = null;
  let stopped = false;
  let lastError = '';

  const run = () => {
    let args;
    try {
      args = ffmpegArgs(options);
    } catch (err) {
      send({ type: 'error', message: err.message });
      return;
    }
    let errors = '';
    let got = false;
    const proc = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    child = proc;
    const take = segmenter((msg) => { got = true; if (!stopped) send(msg); });
    let damaged = false;
    child.stdout.on('data', (chunk) => {
      if (damaged) return;
      try { take(chunk); } catch (err) { damaged = true; errors = err.message; proc.kill('SIGKILL'); } // "close" starts it again
    });
    child.stderr.on('data', (d) => { errors = (errors + d).slice(-2000); });
    child.on('error', (err) => {
      if (stopped) return;
      stopped = true; // ffmpeg itself could not be started; retrying will not help
      const help = err.code !== 'ENOENT' ? '' : options.ffmpegPath ? ': check video.ffmpegPath'
        : process.platform === 'linux' ? ': install ffmpeg' : ': run npm install again, or install ffmpeg';
      send({ type: 'error', message: `ffmpeg could not be started (${err.code || err.message})${help}` });
    });
    child.on('close', (code) => {
      if (stopped) return;
      if (got) send({ type: 'reset' });
      // A quiet port times out every few seconds; only report anything else, once.
      const why = (errors.trim().split('\n').pop() || `exit ${code}`).replace(/ @ 0x[0-9a-f]+/g, '');
      if (!/timed? ?out|I\/O error|Input\/output/i.test(errors) && why !== lastError) {
        console.warn('video:', why);
        lastError = why;
      }
      timer = setTimeout(run, RETRY_MS);
    });
  };
  run();

  return () => {
    stopped = true;
    clearTimeout(timer);
    if (child) child.kill('SIGKILL');
  };
}

module.exports = { startVideo, findFfmpeg, ffmpegArgs, inputUrl, inputArgs, isHls, segmenter };
