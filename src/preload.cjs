const { contextBridge, ipcRenderer } = require('electron');
const call = (name) => async (...args) => {
  const { value, error } = await ipcRenderer.invoke(name, ...args);
  if (error) throw new Error(error);
  return value;
};
contextBridge.exposeInMainWorld('riz', {
  startInfo: call('start-info'), preflight: call('preflight'), tools: call('tools'), apply: call('apply'), undo: call('undo'), repair: call('repair'), diagnose: call('diagnose'),
  styles: call('styles'), saveStyle: call('save-style'), removeStyle: call('remove-style'), tidyStyles: call('tidy-styles'), runningApps: call('running-apps'),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  start: call('start'), stop: call('stop'), pickImage: call('pick-image'), readImage: call('read-image'),
  exportRice: call('export'), importRice: call('import'), open: call('open'),
  hush: call('hush'), onGo: (fn) => ipcRenderer.on('go', (_e, id) => fn(id)),
  changelog: call('changelog'), participate: call('participate'), findUpdate: call('find-update'), update: call('update'), onUpdateProgress: (fn) => ipcRenderer.on('update-progress', (_e, pct) => fn(pct)),
  chrome: (colors) => ipcRenderer.send('chrome', colors),
  onProgress: (fn) => ipcRenderer.on('progress', (_e, p) => fn(p)),
  onRender: (fn) => ipcRenderer.on('render', async (_e, job) => {
    try { ipcRenderer.send('rendered', { images: await fn(job) }); } catch (e) { ipcRenderer.send('rendered', { error: e.message }); }
  }),
});
