const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('simrail', {
  minimize: () => ipcRenderer.invoke('window:minimize'),
  start: (testMode) => ipcRenderer.invoke('simrail:start', testMode),
  stop: () => ipcRenderer.invoke('simrail:stop'),
  onStatus: (callback) => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('simrail:status', listener);
    return () => ipcRenderer.removeListener('simrail:status', listener);
  },
});
