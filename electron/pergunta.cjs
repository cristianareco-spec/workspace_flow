/**
 * Pergunta no visual do trama (0.42.1, pedido do dono): o que abria como caixa do Windows passa a aparecer dentro do app.
 * O processo principal continua sendo quem pergunta: ele pede à tela que mostre e espera a resposta.
 *
 * - Só a janela principal responde, e só o `true` de verdade confirma.
 * - A tela acusa o recebimento. Sem isso em `espera` ms (app ainda abrindo, tela sem o lugar da pergunta), cai na caixa
 *   do sistema: a pergunta nunca fica sem dono.
 * - Janela fechada ou recarregada no meio vale como "não".
 *
 * p = { titulo, detalhe?, botao?, perigo?, aviso?, icone?, janela? }. `aviso` tem um botão só. `janela` é o título da
 * caixa do sistema, quando ela for usada.
 */
function criarPergunta({ ipcMain, dialog, getMain, espera = 1500 }) {
  const abertas = new Map(); let seq = 0;
  const nativa = async (p) => {
    const w = getMain(), viva = w && !w.isDestroyed();
    const o = { type: p.perigo ? 'warning' : 'question', buttons: p.aviso ? [p.botao || 'Entendi'] : [p.botao || 'Confirmar', 'Cancelar'], defaultId: p.perigo && !p.aviso ? 1 : 0, cancelId: p.aviso ? 0 : 1, title: p.janela || 'trama', message: p.titulo, detail: p.detalhe, ...(p.aviso ? { noLink: true } : {}) };
    const r = viva ? await dialog.showMessageBox(w, o) : await dialog.showMessageBox(o);
    return p.aviso ? true : r.response === 0;
  };
  ipcMain.on('pergunta:vista', (e, id) => { const a = abertas.get(id); if (a && e.sender === a.wc) a.vista(); });
  ipcMain.on('pergunta:resposta', (e, id, sim) => { const a = abertas.get(id); if (a && e.sender === a.wc) a.fim(sim === true); });
  return function perguntar(p) {
    const w = getMain(), wc = w && !w.isDestroyed() ? w.webContents : null;
    if (!wc || wc.isDestroyed() || wc.isLoading()) return nativa(p);
    const id = ++seq;
    return new Promise((res) => {
      let visto = false, acabou = false, t = null;
      const sumiu = () => fim(false), EVENTOS = ['destroyed', 'render-process-gone', 'did-navigate'];
      const limpar = () => { abertas.delete(id); clearTimeout(t); for (const ev of EVENTOS) wc.removeListener(ev, sumiu); };
      function fim(v) { if (acabou) return; acabou = true; limpar(); res(v); }
      t = setTimeout(() => {
        if (visto || acabou) return;
        acabou = true; limpar();
        try { wc.send('pergunta:fechar', id); } catch { /* a janela já saiu */ }
        res(nativa(p));
      }, espera);
      abertas.set(id, { wc, vista: () => { visto = true; clearTimeout(t); }, fim });
      for (const ev of EVENTOS) wc.once(ev, sumiu);
      wc.send('pergunta:abrir', id, { titulo: String(p.titulo ?? ''), detalhe: p.detalhe ? String(p.detalhe) : undefined, botao: p.botao ? String(p.botao) : undefined, perigo: !!p.perigo, aviso: !!p.aviso, icone: p.icone ? String(p.icone) : undefined });
    });
  };
}

/** Liga a pergunta à janela do trama. */
function setup({ getMain }) {
  const { ipcMain, dialog } = require('electron');
  return criarPergunta({ ipcMain, dialog, getMain });
}

module.exports = { criarPergunta, setup };
