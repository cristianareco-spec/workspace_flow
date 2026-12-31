/**
 * A ponte do APK Star: a tela pede, e o programa em Rust (electron/star-cliente.cjs) lê o APK, fala com o adb e liga na tela
 * do app. Sem Android nenhum, ler um APK funciona inteiro. O celular só entra se um adb já estiver rodando neste computador:
 * o trama não baixa nem abre o adb.
 *
 * - Todo APK é de fora. A tela recebe a ficha e um tíquete; o caminho do arquivo fica aqui.
 * - Instalar pede a palavra da pessoa, na pergunta que nem a tela nem a IA respondem. O que vai para o aparelho é uma cópia
 *   guardada na pasta do trama, lida de novo: se a ficha não for a mesma que a pessoa viu, nada é instalado.
 * - Só entram comandos numa tela ligada por aqui, e só os que o programa em Rust aceita. Nenhuma ferramenta da IA chega nisto.
 */
const path = require('node:path'), crypto = require('node:crypto');
const fs = require('./disco.cjs'), { criarCliente, acharPrograma } = require('./star-cliente.cjs'), { visivel } = require('./frota-regras.cjs');

const MAX_TIQUETES = 40, PRAZO_LER = 300_000, PRAZO_INSTALAR = 660_000, PRAZO_TELA = 30_000;
const texto = (v, max) => { if (typeof v !== 'string' || !v || v.length > max) throw new Error('Pedido inválido.'); return v; };
/** O nome que o app diz ter, numa linha só e sem letra escondida. */
const nomeLimpo = (v, n) => { const s = visivel(String(v ?? '').replace(/[\s\p{Cc}]+/gu, ' ').trim()); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const digital = (info) => crypto.createHash('sha256').update(JSON.stringify(info)).digest('hex');
/** As páginas abertas ali, menos as vazias quando há outra. Só valem as que moram na porta que foi pedida. */
function paginasDe(alvos, porta) {
  const daqui = (ws) => { try { const u = new URL(ws); return u.protocol === 'ws:' && ['127.0.0.1', 'localhost'].includes(u.hostname) && Number(u.port || 80) === porta; } catch { return false; } };
  const l = (Array.isArray(alvos) ? alvos : []).filter((a) => a?.tipo === 'page' && daqui(a.ws) && !/^(?:devtools|chrome-extension):/.test(a.url));
  const cheias = l.filter((a) => a.url && a.url !== 'about:blank'); return cheias.length ? cheias : l.slice(0, 1);
}

function setup({ getMain, DATA, electron = require('electron'), perguntar = require('./pergunta-segura.cjs').perguntar, cliente: opcoes = {} }) {
  const { app, dialog, ipcMain } = electron, COPIAS = path.join(DATA, 'apk-star');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const contar = (a) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send('star:aviso', a); };
  const apagar = (alvo) => { try { fs.rmSync(alvo, { recursive: true, force: true }); } catch { /* sai na próxima abertura */ } };
  apagar(COPIAS); // sobra de uma instalação que o fechamento do app interrompeu

  /* ---------- Telas ligadas: o número que a tela do trama conhece → a sessão no programa ---------- */
  const telas = new Map(); // numero -> { dentro, serial, porta, fila }
  let soltas = []; // portas abertas no adb que ainda não deu para fechar
  const daSessao = (dentro) => [...telas].find(([, t]) => t.dentro === dentro)?.[0];
  const avisar = (numero, a) => { const t = telas.get(numero); if (t?.fila) t.fila.push(a); else contar(a); };
  const soltarPorta = async (t) => {
    if (!t.serial) return;
    const p = { serial: t.serial, porta_local: t.porta };
    try { await cliente.chamar('adb.desencaminhar', p); } catch { soltas.push(p); }
  };
  const soltarAntigas = () => { const l = soltas; soltas = []; for (const p of l) cliente.chamar('adb.desencaminhar', p).catch(() => { /* o aparelho saiu, e a porta foi com ele */ }); };
  function fechou(numero) { avisar(numero, { tipo: 'fechou', sessao: numero }); const t = telas.get(numero); if (t?.fila) t.acabou = true; else telas.delete(numero); return t; }

  const cliente = criarCliente({
    achar: () => acharPrograma({ instalado: app.isPackaged, recursos: process.resourcesPath, raiz: path.join(__dirname, '..'), impressao: require('./apk-star.json') }),
    cwd: DATA,
    aoAviso(nome, d) {
      const numero = daSessao(d.sessao); if (!numero) return;
      if (nome === 'cdp.evento') avisar(numero, { tipo: 'cdp', sessao: numero, metodo: String(d.metodo ?? ''), params: d.params ?? {} });
      else if (nome === 'cdp.fechou') void soltarPorta(fechou(numero));
    },
    aoCair(registro) {
      if (registro) console.warn(`[apk-star] ${registro.trim()}`);
      for (const n of [...telas.keys()]) { const t = fechou(n); if (t.serial) soltas.push({ serial: t.serial, porta_local: t.porta }); }
    },
    ...opcoes,
  });

  async function desligar(numero) {
    const t = telas.get(numero); if (!t) return;
    telas.delete(numero);
    await cliente.chamar('cdp.desligar', { sessao: t.dentro }).catch(() => { /* já tinha fechado */ });
    await soltarPorta(t);
  }

  /* ---------- APK ---------- */
  const lidos = new Map(); // tíquete -> { caminho, nome, info (o que a pergunta mostra), digital }
  async function ler(caminho) {
    texto(caminho, 4096);
    if (!path.isAbsolute(caminho) || !/\.apk$/i.test(caminho)) throw new Error('Escolha um arquivo .apk.');
    const info = await cliente.chamar('apk.ler', { caminho }, { prazo: PRAZO_LER }), token = crypto.randomUUID(), arquivo = path.basename(caminho);
    const { pacote, rotulo, versao_nome, versao_codigo, assinaturas } = info;
    lidos.set(token, { caminho, arquivo, digital: digital(info), pacote, rotulo, versao: versao_nome || String(versao_codigo), assinado: Object.values(assinaturas ?? {}).some(Boolean) });
    while (lidos.size > MAX_TIQUETES) lidos.delete(lidos.keys().next().value);
    return { token, arquivo, info };
  }

  async function aparelhos() {
    try { const lista = await cliente.chamar('adb.aparelhos', {}); soltarAntigas(); return { lista, semAdb: false }; }
    catch (e) { if (e.detalhe === 'adb_sem_servidor') return { lista: [], semAdb: true }; throw e; }
  }

  /** Copia para a pasta do trama e lê a cópia: é ela que vai para o aparelho, e ninguém mais mexe nela. */
  async function copiar(apk) {
    const f = path.join(COPIAS, `${crypto.randomUUID()}.apk`);
    try {
      await fs.promises.mkdir(COPIAS, { recursive: true, mode: 0o700 });
      await fs.promises.copyFile(apk.caminho, f, fs.constants.COPYFILE_EXCL);
      await fs.promises.chmod(f, 0o600);
    } catch (e) {
      apagar(f);
      if (e.code === 'ENOSPC') throw new Error('Falta espaço no disco para preparar a instalação.');
      if (e.code === 'ENOENT') throw new Error('O arquivo não está mais no lugar. Escolha o APK de novo.');
      throw new Error('Não deu para ler o arquivo de novo. Confira se ele não está aberto em outro programa.');
    }
    let igual = false;
    try { igual = digital(await cliente.chamar('apk.ler', { caminho: f }, { prazo: PRAZO_LER })) === apk.digital; } catch (e) { if (e.codigo !== 'apk') { apagar(f); throw e; } }
    if (!igual) { apagar(f); throw new Error('O arquivo mudou depois que você viu a ficha. Escolha o APK de novo.'); }
    return f;
  }

  const instalando = new Set();
  async function instalar(token, serial) {
    const apk = lidos.get(texto(token, 64)); if (!apk) throw new Error('Escolha o APK de novo.');
    texto(serial, 255);
    if (instalando.has(serial)) throw new Error('Já tem uma instalação em andamento neste aparelho.');
    instalando.add(serial);
    try {
      const { lista, semAdb } = await aparelhos(), a = lista.find((x) => x.serial === serial);
      if (semAdb || !a) throw new Error('O aparelho não está mais ligado a este computador.');
      if (a.estado !== 'device') throw new Error(a.estado === 'unauthorized' ? 'Aceite o aviso de depuração na tela do aparelho e tente de novo.' : 'O aparelho ainda não está pronto. Tente de novo em instantes.');
      const nome = nomeLimpo(apk.rotulo, 60) || apk.pacote, onde = nomeLimpo((a.modelo || a.aparelho || '').replace(/_/g, ' '), 60) || serial;
      const sim = await perguntar({
        titulo: `Instalar “${nome}” em ${onde}?`,
        detalhe: 'Confira se você confia em quem fez este app. Depois de instalado, ele funciona no aparelho como qualquer outro.',
        codigo: `${apk.pacote}\nversão ${nomeLimpo(apk.versao, 60)}\n${apk.arquivo}`,
        nota: `Aparelho: ${onde === serial ? serial : `${onde} (${serial})`}.${apk.assinado ? '' : ' Este APK não tem assinatura, e o Android costuma recusar.'}`,
        sim: 'Instalar', nao: 'Cancelar', licenca: true, icone: 'upload', janela: 'Instalar app',
      }, getMain());
      if (sim !== true) return false;
      const f = await copiar(apk);
      try { await cliente.chamar('adb.instalar', { serial, caminho: f }, { prazo: PRAZO_INSTALAR }); } finally { apagar(f); }
      return true;
    } finally { instalando.delete(serial); }
  }

  /* ---------- A tela do app ---------- */
  const vigiadas = new WeakSet();
  /** A página do trama recarregou ou fechou: ninguém mais ouve as telas que ela ligou. */
  function vigiar(wc) {
    if (vigiadas.has(wc)) return; vigiadas.add(wc);
    const todas = () => { for (const n of [...telas.keys()]) void desligar(n); };
    wc.on('did-navigate', todas); wc.once('destroyed', todas);
  }
  /** A porta em que a tela atende: a do Chrome, ou uma que o adb abre até o aparelho. */
  async function chegar(onde) {
    if (onde && Number.isInteger(onde.porta) && onde.porta > 0 && onde.porta < 65536) return { porta: onde.porta };
    const serial = texto(onde?.serial, 255), soquete = texto(onde?.soquete, 255);
    soltarAntigas();
    return { serial, porta: (await cliente.chamar('adb.encaminhar', { serial, soquete })).porta_local };
  }
  async function verPaginas(porta) {
    const l = paginasDe(await cliente.chamar('cdp.alvos', { porta }), porta);
    if (!l.length) throw new Error('Não achei uma página aberta para ligar. Abra a tela do app e tente de novo.');
    return l;
  }
  const dizer = (a) => ({ url: String(a.url ?? '').slice(0, 4096), titulo: String(a.titulo ?? '').slice(0, 300) });
  /** O que está aberto lá, para a pessoa escolher. Só a lista: nenhuma página é ligada. */
  async function paginas(onde) {
    const t = await chegar(onde);
    try { return (await verPaginas(t.porta)).filter((a) => typeof a.id === 'string' && a.id && a.id.length <= 255).slice(0, 100).map((a) => ({ id: a.id, ...dizer(a) })); } finally { void soltarPorta(t); }
  }
  /** Com mais de uma página aberta, `onde.pagina` diz qual. O trama nunca liga na que calhar: ela pode ser a do banco. */
  async function ligarTela(e, onde) {
    const qual = onde?.pagina == null ? '' : texto(onde.pagina, 255), { porta, serial } = await chegar(onde);
    vigiar(e.sender);
    const numero = crypto.randomUUID(), t = { dentro: '', serial, porta, fila: [] };
    try {
      const l = await verPaginas(porta), a = qual ? l.find((x) => x.id === qual) : l[0];
      if (!a) throw new Error('Esta página não está mais aberta. Escolha outra.');
      if (!qual && l.length > 1) throw new Error('Há mais de uma página aberta. Escolha em qual o trama vai ligar.');
      await cliente.chamar('cdp.ligar', { ws: a.ws, ...(a.url && a.url.length <= 2000 ? { url: a.url } : {}) }, { aoChegar: (r) => { t.dentro = r.sessao; telas.set(numero, t); } });
      // o que chegar antes da resposta espera: a tela primeiro conhece o número, depois ouve os avisos dele
      setImmediate(() => { const fila = t.fila; t.fila = null; if (t.acabou) telas.delete(numero); for (const x of fila) contar(x); });
      return { sessao: numero, ...dizer(a) };
    } catch (x) { void soltarPorta(t); throw x; }
  }

  /* ---------- O que a tela do trama pode pedir ---------- */
  const ouve = (nome, f) => ipcMain.handle(`star:${nome}`, async (e, ...a) => { trusted(e); return f(e, ...a); });
  ouve('estado', async () => { try { return { pronto: true, versao: await cliente.versao() }; } catch (x) { return { pronto: false, erro: x.message }; } });
  ouve('escolher', async () => {
    await cliente.versao(); // sem o programa não adianta escolher
    const r = await dialog.showOpenDialog(getMain(), { title: 'Escolher um APK', buttonLabel: 'Abrir', properties: ['openFile'], filters: [{ name: 'App de Android (.apk)', extensions: ['apk'] }] });
    return r.canceled || !r.filePaths[0] ? null : ler(r.filePaths[0]);
  });
  ouve('ler', (_e, caminho) => ler(caminho));
  ouve('aparelhos', () => aparelhos());
  ouve('instalar', (_e, token, serial) => instalar(token, serial));
  ouve('abrir', async (_e, serial, pacote) => { await cliente.chamar('adb.abrir', { serial: texto(serial, 255), pacote: texto(pacote, 255) }); });
  ouve('telas', async (_e, serial) => (await cliente.chamar('adb.webviews', { serial: texto(serial, 255) })).map((s) => ({ soquete: s.nome, ...(s.pacote ? { pacote: s.pacote } : {}) })));
  ouve('paginas', (_e, onde) => paginas(onde));
  ouve('ligar', (e, onde) => ligarTela(e, onde));
  ouve('enviar', (_e, sessao, metodo, params) => {
    const t = telas.get(texto(sessao, 64)); if (!t || t.acabou) throw new Error('Esta tela não está mais ligada.');
    if (params != null && (typeof params !== 'object' || Array.isArray(params))) throw new Error('Pedido inválido.');
    return cliente.chamar('cdp.enviar', { sessao: t.dentro, metodo: texto(metodo, 128), params: params ?? {}, prazo_ms: PRAZO_TELA }, { prazo: PRAZO_TELA + 5000 });
  });
  ouve('desligar', (_e, sessao) => desligar(sessao));

  // Saindo: as portas que o trama abriu no adb fecham junto. Sem a entrada dele, o programa sai sozinho.
  app.on('will-quit', () => {
    const portas = [...soltas, ...[...telas.values()].filter((t) => t.serial).map((t) => ({ serial: t.serial, porta_local: t.porta }))];
    void cliente.fechar(portas.map((p) => ['adb.desencaminhar', p]));
  });
}

module.exports = { setup, paginasDe };
