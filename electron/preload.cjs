// Ponte segura entre a interface e o processo principal (window.trama).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('trama', {
  desktop: true,
  state: {
    load: () => ipcRenderer.sendSync('state:load'),
    save: (json) => ipcRenderer.send('state:save', json),
  },
  saveFile: (name, bytes) => ipcRenderer.invoke('file:save', name, bytes),
  ai: {
    status: () => ipcRenderer.invoke('ai:status'),
    setKey: (provider, key) => ipcRenderer.invoke('ai:setKey', provider, key),
    models: (provider) => ipcRenderer.invoke('ai:models', provider),
    generate: (req) => ipcRenderer.invoke('ai:generate', req),
  },
  app: {
    info: () => ipcRenderer.invoke('app:info'),
    openData: () => ipcRenderer.invoke('app:openData'),
    exportFile: (name, content) => ipcRenderer.invoke('app:exportFile', name, content),
    importFile: (filters) => ipcRenderer.invoke('app:importFile', filters),
  },
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    install: () => ipcRenderer.invoke('update:install'),
    onStatus: (cb) => {
      const h = (_e, s) => cb(s);
      ipcRenderer.on('update:status', h);
      return () => ipcRenderer.removeListener('update:status', h);
    },
  },
  mcp: {
    installClaudeDesktop: () => ipcRenderer.invoke('mcp:installClaudeDesktop'),
    onCall: (cb) => {
      const h = async (_e, id, tool, args) => {
        try { ipcRenderer.send('mcp:reply', id, true, await cb(tool, args)); } catch (err) { ipcRenderer.send('mcp:reply', id, false, String(err?.message ?? err)); }
      };
      ipcRenderer.on('mcp:call', h);
      return () => ipcRenderer.removeListener('mcp:call', h);
    },
  },
});
