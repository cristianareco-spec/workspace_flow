/**
 * O que um site quer baixar (0.47.1).
 *
 * O arquivo que a pessoa clicou para baixar abre a caixa de salvar, com o nome do site em cima. O que o site baixa sozinho, o que vem em
 * série e o que é programa perguntam antes: enquanto a resposta não vem, o arquivo espera numa pasta passageira, com um nome sem sentido e
 * sem o final que o faria abrir. Nada que foi baixado abre sozinho. A janela que ninguém vê não baixa nada.
 */
const fs = require('./disco.cjs'), path = require('node:path'), crypto = require('node:crypto');
const { perguntar } = require('./pergunta-segura.cjs');
const { calada } = require('./retratos.cjs');
const { origemDe } = require('./endereco.cjs');
const { limpa } = require('./nomes-arquivo.cjs');

/** Um clique vale um arquivo: outro logo em seguida já é série. */
const SERIE = 1200;
/** Quantos esperam a mesma resposta. O resto nem começa. */
const CABEM = 12;
const paginas = new WeakMap();
const pagina = (quem) => { let p = paginas.get(quem); if (!p) { p = { ultimo: 0, nao: false, fila: [] }; paginas.set(quem, p); quem.on?.('did-navigate', () => { p.nao = false; }); } return p; };

let passageira = '';
/** A pasta onde o arquivo espera a resposta. O que sobrou da última vez sai daqui. */
function pasta(app) { if (!passageira) { passageira = path.join(app.getPath('userData'), 'baixando'); fs.rmSync(passageira, { recursive: true, force: true }); fs.mkdirSync(passageira, { recursive: true, mode: 0o700 }); } return passageira; }
/** Outra unidade de disco não aceita mudar de lugar: aí copia e apaga. */
async function leva(de, para) { try { await fs.promises.rename(de, para); } catch (e) { if (e.code !== 'EXDEV') throw e; await fs.promises.copyFile(de, para); await fs.promises.rm(de, { force: true }); } }

function ligar(ses, { getMain }) {
  const { app, BrowserWindow, dialog } = require('electron');
  // a janelinha que só servia para baixar se fecha: a pergunta fica com a janela que a abriu
  const janelaDe = (wc) => { const w = wc && !wc.isDestroyed() ? BrowserWindow.fromWebContents(wc.hostWebContents || wc) : null, dona = w?.getParentWindow?.() || w || getMain(); return dona && !dona.isDestroyed() ? dona : null; };
  const siteDe = (item, wc) => (origemDe((wc && !wc.isDestroyed() && wc.getURL()) || item.getURL()) || origemDe(item.getURL())).replace(/^https?:\/\//, '') || 'uma página';

  /** Pergunta por tudo o que está esperando, de uma vez. Depois, uma caixa de salvar para cada arquivo. */
  async function resolve(p, site, win) {
    await new Promise((r) => { setTimeout(r, 150); }); // o site que baixa em série pede todos quase juntos
    while (p.fila.length) {
      const vez = p.fila.slice(), programas = vez.filter((x) => x.programa), disfarce = vez.some((x) => x.disfarce), um = vez.length === 1;
      const sim = await perguntar({
        titulo: programas.length ? `${site} quer baixar ${um ? 'um programa' : `${vez.length} arquivos, e há programa entre eles`}.` : `${site} quer baixar ${um ? 'um arquivo' : `${vez.length} arquivos`}.`,
        detalhe: disfarce ? 'O nome parece o de um documento, mas é um programa. Isso é comum em golpe. Se você não tem certeza, não baixe.' : programas.length ? 'Um programa pode mexer em tudo neste computador. Só baixe se você pediu este arquivo e confia no site.' : 'Se você não pediu, não baixe.',
        codigo: vez.map((x) => x.nome).join('\n'), nota: 'O trama nunca abre sozinho o que foi baixado.', sim: 'Baixar', nao: 'Não baixar', perigo: programas.length > 0, licenca: true, icone: 'folder', semResposta: null,
      }, win);
      p.fila.splice(0, vez.length); if (sim === false) p.nao = true;
      let segue = sim === true;
      for (const x of vez) {
        if (segue) { const r = await dialog.showSaveDialog(win, { title: `Salvar arquivo de ${site}`, defaultPath: path.join(app.getPath('downloads'), x.nome) }); segue = !r.canceled && !!r.filePath; if (segue) { x.guarda(r.filePath); continue; } }
        x.larga();
      }
    }
  }

  ses.on('will-download', (e, item, wc) => {
    if (calada(wc)) { e.preventDefault(); return; }
    const p = pagina(wc ?? ses), { nome, programa, disfarce } = limpa(item.getFilename()), agora = Date.now(), tocou = item.hasUserGesture(), site = siteDe(item, wc);
    const livre = tocou && agora - p.ultimo > SERIE && !p.fila.length; p.ultimo = agora;
    if (livre && !programa) { item.setSaveDialogOptions({ title: `Salvar arquivo de ${site}`, defaultPath: path.join(app.getPath('downloads'), nome) }); return; }
    if (p.fila.length >= CABEM || (p.nao && !tocou)) { e.preventDefault(); return; }
    const parte = path.join(pasta(app), `${crypto.randomBytes(12).toString('hex')}.parte`), win = janelaDe(wc);
    item.setSavePath(parte); item.pause();
    const fim = new Promise((r) => { item.once('done', (_e, como) => r(como)); });
    p.fila.push({
      nome, programa, disfarce,
      guarda: (para) => { if (item.isPaused()) item.resume(); void fim.then((como) => (como === 'completed' ? leva(parte, para) : Promise.reject(new Error(como)))).catch(() => { fs.rmSync(parte, { force: true }); if (win && !win.isDestroyed()) void perguntar({ aviso: true, titulo: `Não deu para baixar “${nome}”.`, detalhe: 'O arquivo não chegou inteiro. Tente baixar de novo.' }, win); }); },
      larga: () => { if (item.getState() === 'progressing') item.cancel(); void fim.then(() => fs.rmSync(parte, { force: true })); },
    });
    if (p.fila.length === 1) void resolve(p, site, win).catch(() => { for (const x of p.fila.splice(0)) x.larga(); });
  });
}

module.exports = { ligar };
