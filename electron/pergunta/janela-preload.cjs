// A ponte da pergunta protegida: recebe o texto, diz que está pronta e devolve a resposta. Mais nada (electron/pergunta-segura.cjs).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pergunta', {
  dados: () => ipcRenderer.invoke('pergunta-segura:dados'),
  pronta: () => ipcRenderer.send('pergunta-segura:pronta'),
  responder: (sim, qual) => ipcRenderer.send('pergunta-segura:resposta', sim === true, Number.isInteger(qual) ? qual : undefined),
});
