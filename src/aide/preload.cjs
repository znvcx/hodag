const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aide', {
  config: () => ipcRenderer.invoke('config'),
  ready: () => ipcRenderer.send('ready'), close: () => ipcRenderer.send('close'), edit: () => ipcRenderer.send('edit'),
});
