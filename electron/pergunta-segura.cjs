/**
 * A pergunta que só a pessoa responde (0.44.1, pedido do dono): licença para a IA, para uma pasta, para um site, para gravar
 * fora deste computador. Antes era a caixa do Windows; agora tem o visual do trama, numa camada própria por cima da janela.
 *
 * - A camada é outra página, em outro processo e em outra sessão. A tela do quadro, os sites e a IA não leem nem clicam nela.
 * - Quem responde é só a camada aberta, pelo canal dela, e só o `true` de verdade confirma.
 * - Os botões acordam depois de meio segundo: o clique ou o Enter que já vinha no caminho não responde por ninguém.
 * - Uma por vez em cada janela. Janela fechada no meio vale como "não".
 * - Se a camada não abrir, a caixa do sistema assume com o mesmo texto: a pergunta nunca fica sem dono.
 *
 * As perguntas que não são licença (descartar uma tarefa, fechar sem salvar) continuam em electron/pergunta.cjs e
 * src/data/pergunta.ts, na própria tela.
 *
 * p = { titulo, detalhe?, codigo?, nota?, sim?, nao?, foco?, perigo?, aviso?, licenca?, icone?, janela?, opcoes?, sinal?, semResposta?, area?, fila? }
 *   codigo   o que vai ser liberado (pasta, endereço, comando), inteiro e em letra de código. Uma letra invisível aparece pelo
 *            número dela: ninguém libera o que não dá para ver
 *   nota     letra menor, embaixo do código: até quando vale, o que fica de fora
 *   foco     'sim' começa no botão que confirma; sem isso, começa no "não"
 *   aviso    um botão só, para ler
 *   licenca  mostra que só a pessoa responde
 *   janela   o título da caixa do sistema, quando ela for usada
 *   opcoes   uma lista para escolher (o certificado digital). O "sim" devolve o lugar da escolhida, a partir de 0, e não `true`
 *   sinal    AbortSignal: quem perguntou desistiu (a página mudou, a aba fechou), e a pergunta sai da tela
 *   semResposta  o que volta quando a pessoa não chegou a responder: a janela fechou ou `sinal` disparou. Sem isso, vale "não"
 *   area     () => { x, y, width, height } | null: a pergunta cobre só este pedaço, e null a esconde (a página é de outra aba)
 *   fila     quem espera quem. Sem isso, uma pergunta por vez em cada janela
 */
const path = require('node:path');
const { visivel } = require('./frota-regras.cjs');
const PASTA = path.join(__dirname, 'pergunta');
const ACORDA = 500, ESPERA = 5000;

const filas = new WeakMap(); // janela → a última pergunta dela
const inteiras = new WeakSet(); // as que cobrem a janela toda: a que cobre só um pedaço não passa por cima delas
let cores = { tema: 'light', puro: false };
/** O tema do app, para a pergunta sair na mesma cor. */
const tema = (t, puro) => { cores = { tema: t === 'dark' ? 'dark' : 'light', puro: !!puro }; };
const texto = (v, n) => { const s = String(v ?? '').replace(/\r/g, ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

const semResposta = (p) => (p.semResposta === undefined ? !!p.aviso : p.semResposta);

/** A caixa do sistema: só quando não há janela, ou quando a camada não abre. */
async function nativa({ dialog }, win, p) {
  if (p.opcoes || String(p.codigo ?? '').length > 20000) return false; // a caixa do sistema não tem lista nem rolagem: sem a pessoa ver tudo, nada vai
  const o = {
    type: p.perigo ? 'warning' : p.aviso ? 'info' : 'question', buttons: p.aviso ? [p.sim || 'Entendi'] : [p.sim || 'Continuar', p.nao || 'Cancelar'],
    defaultId: p.aviso || p.foco === 'sim' ? 0 : 1, cancelId: p.aviso ? 0 : 1, noLink: true, title: p.janela || 'trama',
    message: p.titulo, detail: [p.detalhe, p.codigo && visivel(String(p.codigo)), p.nota].filter(Boolean).join('\n\n') || undefined, ...(p.sinal ? { signal: p.sinal } : {}),
  };
  const r = win ? await dialog.showMessageBox(win, o) : await dialog.showMessageBox(o);
  if (p.sinal?.aborted) return semResposta(p);
  return p.aviso ? true : r.response === 0;
}

function camada(electron, win, p) {
  return new Promise((res) => {
    const view = new electron.WebContentsView({ webPreferences: { partition: 'trama-pergunta', preload: path.join(PASTA, 'janela-preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false, spellcheck: false, transparent: true } });
    const wc = view.webContents; let acabou = false, aberta = false, vigia = null, posta = 0;
    let visto = true; if (!p.area) inteiras.add(view);
    const caber = () => {
      const { width, height } = win.getContentBounds(), a = p.area ? p.area() : { x: 0, y: 0, width, height }; if (a) view.setBounds(a);
      if (!!a !== visto) { visto = !!a; view.setVisible(visto); if (visto && aberta && win.isFocused()) { posta = performance.now(); wc.focus(); } }
    };
    const focar = () => { win.flashFrame(false); if (aberta && visto) wc.focus(); };
    const largar = () => {
      acabou = true; clearTimeout(prazo); clearInterval(vigia); p.sinal?.removeEventListener('abort', fechou);
      if (!win.isDestroyed()) {
        win.removeListener('resize', caber); win.removeListener('focus', focar); win.removeListener('closed', fechou);
        try { win.contentView.removeChildView(view); } catch { /* a janela está saindo */ }
        if (aberta) { win.flashFrame(false); if (visto && win.isFocused()) win.webContents.focus(); }
      }
      if (!wc.isDestroyed()) wc.close();
    };
    const responder = (v) => { if (acabou) return; largar(); res(v); };
    const reserva = () => { if (acabou) return; largar(); res(nativa(electron, win.isDestroyed() ? null : win, p)); };
    const fechou = () => responder(semResposta(p));
    const prazo = setTimeout(reserva, ESPERA);
    win.on('resize', caber); win.on('focus', focar); win.once('closed', fechou); p.sinal?.addEventListener('abort', fechou);

    // a página só sabe o que está escrito nela, e só fala por estes três recados
    wc.ipc.handle('pergunta-segura:dados', () => ({
      titulo: texto(p.titulo, 300), detalhe: texto(p.detalhe, 1600), codigo: visivel(texto(p.codigo, 620000)), nota: texto(p.nota, 1600), sim: texto(p.sim || (p.aviso ? 'Entendi' : 'Continuar'), 40), nao: p.aviso ? '' : texto(p.nao || 'Cancelar', 40),
      foco: p.aviso || p.foco === 'sim' ? 'sim' : 'nao', perigo: !!p.perigo, licenca: !!p.licenca, icone: texto(p.icone, 20), opcoes: (p.opcoes ?? []).slice(0, 30).map((o) => visivel(texto(o, 300))), ...cores,
    }));
    wc.ipc.on('pergunta-segura:pronta', () => {
      if (acabou || aberta) return;
      aberta = true; clearTimeout(prazo); win.contentView.addChildView(view); caber(); posta = performance.now();
      if (win.isFocused()) { if (visto) wc.focus(); } else win.flashFrame(true);
      // uma aba que abre sozinha entraria por cima: a pergunta volta para a frente
      vigia = setInterval(() => { const cima = win.contentView.children.at(-1); if (cima !== view && !(p.area && inteiras.has(cima))) win.contentView.addChildView(view); caber(); }, 400);
    });
    wc.ipc.on('pergunta-segura:resposta', (_e, sim, qual) => {
      if (!aberta || !visto || performance.now() - posta < ACORDA) return; if (!p.opcoes || sim !== true) { responder(sim === true); return; }
      if (Number.isInteger(qual) && qual >= 0 && qual < p.opcoes.length) responder(qual);
    });

    wc.setWindowOpenHandler(() => ({ action: 'deny' })); wc.on('will-navigate', (e) => e.preventDefault());
    wc.on('render-process-gone', reserva); wc.on('did-fail-load', (_e, _c, _d, _u, principal) => { if (principal) reserva(); });
    view.setBackgroundColor('#00000000'); wc.loadFile(path.join(PASTA, 'janela.html')).catch(reserva);
  });
}

/** Pergunta em cima da janela `win` e espera. Devolve true só quando a pessoa confirmou. */
function perguntar(p, win) {
  const electron = require('electron'), viva = win && !win.isDestroyed?.() ? win : null;
  if (!viva?.contentView || !electron.WebContentsView) return nativa(electron, viva, p);
  const fila = p.fila ?? viva, vez = (filas.get(fila) ?? Promise.resolve()).then(() => (viva.isDestroyed() || p.sinal?.aborted ? semResposta(p) : camada(electron, viva, p)));
  filas.set(fila, vez.catch(() => false));
  return vez;
}

module.exports = { perguntar, tema };
