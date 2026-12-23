'use strict';
// Runs in the hidden window of lib/capture.js: records the guide's window, picture and sound together.
/* exported record */
async function record() {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    // as large as the window, up to twice the guide's size; ffmpeg makes it 720x480 (fitFilter)
    // always 60, as the guide draws: at 30 the capture skips frames unevenly. ffmpeg brings it down evenly.
    video: { width: { max: 1440 }, height: { max: 960 }, frameRate: 60 },
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 },
  });
  for (const track of stream.getTracks()) track.onended = () => window.capture.ended(`${track.kind} ended`);
  // ffmpeg encodes it again for the stream, so this copy is kept far better than what is sent out
  const recorder = new MediaRecorder(stream, {
    mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 15e6, audioBitsPerSecond: 256e3,
  });
  let last = Promise.resolve(); // one after the other, so the pieces stay in order
  recorder.ondataavailable = ({ data }) => {
    last = last.then(async () => window.capture.data(new Uint8Array(await data.arrayBuffer())));
  };
  recorder.onerror = ({ error }) => window.capture.ended(error ? error.message : 'recorder error');
  recorder.start(100);
}
