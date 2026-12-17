// Ponte da barra do navegador interno.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nav', {
  go: (url) => ipcRenderer.send('nav:go', url),
  back: () => ipcRenderer.send('nav:back'),
  forward: () => ipcRenderer.send('nav:forward'),
  reload: () => ipcRenderer.send('nav:reload'),
  external: () => ipcRenderer.send('nav:external'),
  capture: (mode) => ipcRenderer.invoke('nav:capture', mode),
  onState: (cb) => ipcRenderer.on('nav:state', (_e, s) => cb(s)),
});
