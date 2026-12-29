const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fond', {
  ready: () => ipcRenderer.send('ready'),
  painted: () => ipcRenderer.send('painted'),
  failed: (message) => ipcRenderer.send('failed', message),
  on: (name, fn) => ['scene', 'pan', 'pause'].includes(name) && ipcRenderer.on(name, (_e, v) => fn(v)),
});
