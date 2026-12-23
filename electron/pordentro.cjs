/**
 * Por dentro (0.43), do lado do app: abre o leitor (electron/sistema/leitor.cjs) num processo separado, repassa o andamento
 * e fecha o processo quando a resposta chega. Uma leitura por vez. Se o leitor travar, passar do tempo ou encher a memória,
 * só ele fecha: a pessoa recebe um aviso claro e o app segue inteiro.
 */
const os = require('node:os'), path = require('node:path');
const LEITOR = path.join(__dirname, 'sistema', 'leitor.cjs'), LIMITE = 120000;

function setup({ ipcMain, trusted, ensure, send, abre, limite = LIMITE }) {
  const lendo = new Map(); // pedido -> { base, pronto, parou, para (fecha o processo), solta (responde a quem pediu) }
  let vez = Promise.resolve();
  const abrir = abre ?? (() => require('electron').utilityProcess.fork(LEITOR, [], { serviceName: 'trama leitor', stdio: 'ignore', execArgv: [`--max-old-space-size=${os.totalmem() < 5e9 ? 900 : 1800}`] }));

  function roda(it, base, antes) {
    return new Promise((ok, falha) => {
      if (it.parou) return falha(new Error('Leitura parada.'));
      const filho = abrir();
      let acabou = false;
      const fim = (f, x) => { if (acabou) return; acabou = true; clearTimeout(tempo); try { filho.kill(); } catch { /* já fechou */ } f(x); };
      const tempo = setTimeout(() => fim(falha, new Error('A leitura passou de dois minutos e foi parada. Tente abrir só a pasta do app, sem os outros projetos juntos.')), limite);
      it.para = () => fim(falha, new Error('Leitura parada.'));
      filho.on('message', (m) => { if (m.p) send('proj:sistema-andou', base, m.p); else if (m.ok) fim(ok, m.ok); else fim(falha, new Error(m.erro || 'Não deu para ler este projeto.')); });
      filho.on('exit', () => fim(falha, new Error('A leitura parou no meio. O projeto pode ser grande demais para a memória livre agora.')));
      filho.postMessage({ base, antes });
    });
  }
  ipcMain.handle('proj:sistema', async (e, root, antes) => {
    trusted(e);
    const base = path.resolve(String(root || '')), quando = antes ? String(antes) : '', chave = `${base}\n${quando}`;
    if (lendo.has(chave)) return lendo.get(chave).pronto;
    const it = { base };
    const corre = async () => { await ensure(root); const minha = vez.then(() => roda(it, base, quando || undefined)); vez = minha.catch(() => undefined); return minha; };
    // Entra na lista antes de qualquer espera, e parar responde na hora: vale também para quem está na fila ou na pergunta da pasta.
    it.pronto = new Promise((ok, falha) => { it.solta = () => falha(new Error('Leitura parada.')); corre().then(ok, falha); }).finally(() => { if (lendo.get(chave) === it) lendo.delete(chave); });
    lendo.set(chave, it);
    return it.pronto;
  });
  ipcMain.handle('proj:sistema-parar', async (e, root) => {
    trusted(e);
    const base = path.resolve(String(root || ''));
    // Sai da lista na hora: pedir de novo a mesma leitura começa outra, em vez de receber a que foi parada.
    for (const [chave, it] of lendo) if (it.base === base) { lendo.delete(chave); it.parou = true; it.para?.(); it.solta(); }
    return true;
  });
}

module.exports = { setup };
