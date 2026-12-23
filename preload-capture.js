'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('capture', {
  data: (bytes) => ipcRenderer.send('capture-data', bytes),
  ended: (why) => ipcRenderer.send('capture-ended', why),
});
