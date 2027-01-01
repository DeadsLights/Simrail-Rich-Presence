const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('simrail', {
  getLocale: () => ipcRenderer.invoke('app:get-locale'),
  setLocale: (locale) => ipcRenderer.invoke('app:set-locale', locale),
  getState: () => ipcRenderer.invoke('app:get-state'),
  setSoundEnabled: (enabled) => ipcRenderer.invoke('app:set-sound-enabled', enabled),
  hide: () => ipcRenderer.invoke('window:minimize'),
  start: (testMode) => ipcRenderer.invoke('simrail:start', testMode),
  stop: () => ipcRenderer.invoke('simrail:stop'),
  soundFinished: (id) => ipcRenderer.invoke('app:sound-finished', id),
  onPlaySound: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('simrail:play-sound', listener);
    return () => ipcRenderer.removeListener('simrail:play-sound', listener);
  },
  onStatus: (callback) => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('simrail:status', listener);
    return () => ipcRenderer.removeListener('simrail:status', listener);
  },
});
