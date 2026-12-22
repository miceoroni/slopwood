'use strict';
// Plays the fragmented MP4 sent by the main process, staying close to the live edge.
(function () {
  const video = document.getElementById('video');
  const status = document.getElementById('video-status');
  let buffer = null;
  let queue = [];
  let restarting = 0;
  const MAX_WAITING = 150; // pieces (30 seconds) the player hasn't taken: it is stuck

  function reset() {
    buffer = null;
    queue = [];
    if (video.src) URL.revokeObjectURL(video.src);
    video.removeAttribute('src');
    video.load();
  }

  // Without a new start segment nothing more can be played, so ask for the stream from the beginning.
  function restart(why) {
    console.warn('video:', why);
    reset();
    clearTimeout(restarting);
    restarting = setTimeout(() => window.guide.startVideo(), 1000);
  }

  function open(msg) {
    reset();
    const source = new MediaSource();
    queue.push(msg.data);
    source.addEventListener('sourceopen', () => {
      if (video.src !== address || source.readyState !== 'open') return; // replaced meanwhile
      const codecs = msg.hasAudio ? 'avc1.42E01F,mp4a.40.2' : 'avc1.42E01F';
      try {
        buffer = source.addSourceBuffer(`video/mp4; codecs="${codecs}"`);
      } catch (err) { restart(err.message); return; }
      buffer.addEventListener('updateend', pump);
      pump();
    }, { once: true });
    const address = URL.createObjectURL(source);
    video.src = address;
  }

  function pump() {
    if (!buffer || buffer.updating) return;
    try {
      const { buffered } = buffer;
      if (buffered.length) {
        const last = buffered.length - 1;
        const end = buffered.end(last);
        // Skip start-up gaps and lost packets, and catch up if playback has drifted behind.
        if (video.currentTime < buffered.start(last)) video.currentTime = buffered.start(last);
        else if (end - video.currentTime > 2) video.currentTime = end - 0.5;
        if (video.currentTime - buffered.start(0) > 20) {
          buffer.remove(0, video.currentTime - 10);
          return;
        }
      }
      if (queue.length) buffer.appendBuffer(queue.shift());
    } catch (err) {
      restart(err.message);
      return;
    }
    if (video.paused) video.play().catch(() => {});
  }

  window.guide.onVideo((msg) => {
    status.textContent = msg.type === 'error' ? msg.message : '';
    if (msg.type === 'init') open(msg);
    else if (msg.type !== 'segment') reset();
    else if (video.src) { // without one, these are the last pieces of a stream that has been dropped
      queue.push(msg.data);
      if (queue.length > MAX_WAITING) restart('the player is stuck');
      else pump();
    }
  });

  addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey) video.muted = !video.muted; });

  window.guide.init().then(({ config }) => {
    const options = config.video || {};
    video.volume = Math.min(1, Math.max(0, options.volume ?? 1));
    // letterboxed pictures are shown whole, with black around them, as on air
    video.style.objectFit = options.fit === 'original' ? 'fill'
      : options.letterbox !== false ? 'contain'
        : { contain: 'contain', stretch: 'fill' }[options.fit] || 'cover';
    // "Enhanced Scroll" (Display_Type on the Tulsa card): a 500-wide picture between grey side bars
    if (options.enhanced) {
      document.body.classList.add('enhanced');
      document.getElementById('enhanced-bars').hidden = false;
    }
    window.guide.startVideo();
  });
})();
