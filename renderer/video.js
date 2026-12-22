'use strict';
// Plays the fragmented MP4 sent by the main process, staying close to the live edge.
(function () {
  const video = document.getElementById('video');
  const status = document.getElementById('video-status');
  let buffer = null;
  let queue = [];

  function reset() {
    buffer = null;
    queue = [];
    if (video.src) URL.revokeObjectURL(video.src);
    video.removeAttribute('src');
    video.load();
  }

  function open(msg) {
    reset();
    const source = new MediaSource();
    queue.push(msg.data);
    source.addEventListener('sourceopen', () => {
      if (!video.src || source.readyState !== 'open') return;
      const codecs = msg.hasAudio ? 'avc1.42E01F,mp4a.40.2' : 'avc1.42E01F';
      buffer = source.addSourceBuffer(`video/mp4; codecs="${codecs}"`);
      buffer.addEventListener('updateend', pump);
      pump();
    }, { once: true });
    video.src = URL.createObjectURL(source);
  }

  function pump() {
    if (!buffer || buffer.updating) return;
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
    if (queue.length) {
      try {
        buffer.appendBuffer(queue.shift());
      } catch (err) {
        console.warn('video buffer:', err.message);
        reset();
      }
    }
    if (video.paused) video.play().catch(() => {});
  }

  window.guide.onVideo((msg) => {
    status.textContent = msg.type === 'error' ? msg.message : '';
    if (msg.type === 'init') open(msg);
    else if (msg.type === 'segment' && video.src) { queue.push(msg.data); pump(); }
    else reset();
  });

  addEventListener('keydown', (e) => { if (e.key === 'm') video.muted = !video.muted; });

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
