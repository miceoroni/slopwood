'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('guide', {
  init: () => ipcRenderer.invoke('init'),
  load: () => ipcRenderer.invoke('load'),
  startVideo: () => ipcRenderer.send('video-start'),
  onVideo: (fn) => ipcRenderer.on('video', (_event, msg) => fn(msg)),
  getWeather: () => ipcRenderer.invoke('weather-get'),
  onWeather: (fn) => ipcRenderer.on('weather', (_event, summary) => fn(summary)),
  report: (counts) => ipcRenderer.send('heartbeat', counts),
  onChange: (fn) => ipcRenderer.on('xmltv-changed', () => fn()),
});
