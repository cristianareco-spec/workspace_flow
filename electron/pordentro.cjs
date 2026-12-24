/**
 * Por dentro (0.43), do lado do app: abre o leitor (electron/sistema/leitor.cjs) num processo separado, repassa o andamento
 * e fecha o processo quando a resposta chega. Uma leitura por vez. Se o leitor travar, passar do tempo ou encher a memória,
 * só ele fecha: a pessoa recebe um aviso claro e o app segue inteiro.
 *
 * A pasta também pode ser a cópia de um agente da Frota, "frota:<id>": a tela só conhece esse nome. O caminho dela vem de
 * `ensure`, e o commit de onde ela saiu vem de `origem`. A tela não escolhe nenhum dos dois.
 *
 * Enquanto um projeto está na tela, o vigia (electron/sistema/vigia.cjs) diz quando o código dele muda. As cópias dos
 * agentes não precisam: a Frota já acompanha cada uma.
 */
const os = require('node:os'), path = require('node:path');
const LEITOR = path.join(__dirname, 'sistema', 'leitor.cjs'), LIMITE = 120000, ORIGEM = 'origem';
const eCopia = (root) => /^frota:/.test(String(root ?? '')), nomeDe = (root) => (eCopia(root) ? String(root) : path.resolve(String(root || '')));

function setup({ ipcMain, trusted, ensure, send, abre, origem, limite = LIMITE, vigia: criar = require('./sistema/vigia.cjs').criarVigia }) {
  const lendo = new Map(); // pedido -> { quem, base, pronto, parou, para (fecha o processo), solta (responde a quem pediu) }
  let vez = Promise.resolve();
  const abrir = abre ?? (() => require('electron').utilityProcess.fork(LEITOR, [], { serviceName: 'trama leitor', stdio: 'ignore', execArgv: [`--max-old-space-size=${os.totalmem() < 5e9 ? 900 : 1800}`] }));

  function roda(it, antes) {
    return new Promise((ok, falha) => {
      if (it.parou) return falha(new Error('Leitura parada.'));
      const filho = abrir();
      let acabou = false;
      const fim = (f, x) => { if (acabou) return; acabou = true; clearTimeout(tempo); try { filho.kill(); } catch { /* já fechou */ } f(x); };
      const tempo = setTimeout(() => fim(falha, new Error('A leitura passou de dois minutos e foi parada. Tente abrir só a pasta do app, sem os outros projetos juntos.')), limite);
      it.para = () => fim(falha, new Error('Leitura parada.'));
      filho.on('message', (m) => { if (m.p) send('proj:sistema-andou', it.quem, m.p); else if (m.ok) fim(ok, m.ok); else fim(falha, new Error(m.erro || 'Não deu para ler este projeto.')); });
      filho.on('exit', () => fim(falha, new Error('A leitura parou no meio. O projeto pode ser grande demais para a memória livre agora.')));
      filho.postMessage({ base: it.base, antes });
    });
  }
  ipcMain.handle('proj:sistema', async (e, root, antes) => {
    trusted(e);
    const copia = eCopia(root), quem = nomeDe(root), quando = !antes ? '' : copia ? ORIGEM : String(antes), chave = `${quem}\n${quando}`;
    if (lendo.has(chave)) return lendo.get(chave).pronto;
    const it = { quem };
    const le = async () => {
      if (it.parou) throw new Error('Leitura parada.');
      // Confere a pasta de novo, já na vez: enquanto esperava, a cópia pode ter sido juntada ou descartada.
      it.base = await ensure(root);
      if (!copia || !quando || it.parou) return roda(it, quando || undefined);
      if (!origem) throw new Error('A Frota ainda está abrindo.');
      const r = await roda(it, await origem(quem));
      return r?.mudou ? { ...r, mudou: { ...r.mudou, desde: ORIGEM } } : r;
    };
    const corre = async () => { it.base = await ensure(root); const minha = vez.then(le); vez = minha.catch(() => undefined); return minha; };
    // Entra na lista antes de qualquer espera, e parar responde na hora: vale também para quem está na fila ou na pergunta da pasta.
    it.pronto = new Promise((ok, falha) => { it.solta = () => falha(new Error('Leitura parada.')); corre().then(ok, falha); }).finally(() => { if (lendo.get(chave) === it) lendo.delete(chave); });
    lendo.set(chave, it);
    return it.pronto;
  });
  ipcMain.handle('proj:sistema-parar', async (e, root) => {
    trusted(e);
    const quem = nomeDe(root);
    para((it) => it.quem === quem);
    return true;
  });
  // Sai da lista na hora: pedir de novo a mesma leitura começa outra, em vez de receber a que foi parada.
  const para = (qual) => { for (const [chave, it] of lendo) if (qual(it)) { lendo.delete(chave); it.parou = true; it.para?.(); it.solta(); } };
  const vigia = criar({ avisa: (base, n) => send('proj:sistema-mexeu', base, n), avisaVisual: (base, n) => send('proj:sistema-visual', base, n) });
  let naTela = null; // o projeto que a tela quer acompanhar agora
  ipcMain.handle('proj:sistema-vigiar', async (e, root) => {
    trusted(e);
    if (eCopia(root)) return false;
    const quem = naTela = nomeDe(root), base = await ensure(root);
    return naTela === quem && vigia.vigiar(base);
  });
  ipcMain.handle('proj:sistema-desvigiar', async (e, root) => {
    trusted(e);
    if (naTela === nomeDe(root)) naTela = null;
    vigia.largar(nomeDe(root));
    return true;
  });
  /** Esta pasta vai ser apagada: o Windows não apaga uma pasta com arquivo aberto, então quem a lê ou vigia sai antes. */
  const soltar = (pasta) => { const dela = (b) => b === pasta || !!b?.startsWith(pasta + path.sep); para((it) => dela(it.base)); if (dela(naTela)) { vigia.largar(naTela); naTela = null; } };
  return { soltar };
}

module.exports = { setup };
