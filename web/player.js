'use strict';
// Plays /guide.m3u8, and starts over if the container restarts.
(function () {
  const video = document.getElementById('video');
  const url = 'guide.m3u8';

  function start() {
    if (!Hls.isSupported()) { // iPhone Safari plays HLS itself
      video.src = url;
      video.onerror = () => setTimeout(start, 3000);
      return;
    }
    const hls = new Hls({ liveSyncDurationCount: 2, liveMaxLatencyDurationCount: 5 });
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      hls.destroy();
      setTimeout(start, 3000);
    });
    hls.loadSource(url);
    hls.attachMedia(video);
  }
  start();
})();
