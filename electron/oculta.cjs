/**
 * A janela que ninguém vê e que lê ou fotografa um site para a IA (0.47.1).
 *
 * Um texto escondido numa página pode convencer a IA a abrir outra. Por isso, sem a pessoa liberar, a janela não leva nenhum login dela:
 * nasce numa sessão vazia, que some no fim. Ela só abre http e https, não mostra caixa, não baixa, não toca som, não ganha permissão e
 * tem prazo para tudo. O que é da rede da casa ou da empresa fica de fora, inclusive o que a página tenta buscar lá.
 *
 * `comLogin`: a pessoa liberou o login dela em UM site (`origem`). Aí vale a sessão do navegador, e a página só pode terminar nesse mesmo
 * site: qualquer desvio, em qualquer momento, encerra com "Outro site:" antes de uma letra sair daqui.
 */
const { BrowserWindow, session } = require('electron');
const { calar } = require('./retratos.cjs');
const { noTamanho } = require('./janela-escondida.cjs');
const { assina } = require('./escuta.cjs');
const { prende, saida, serve } = require('./porta-saida.cjs');
const { deste, hostInterno, levaParaDentro, origemDe, web } = require('./endereco.cjs');

const PRAZO = 45_000, ABRE = 30_000, VAGAS = 4;
const POR_DENTRO = 'Este endereço é da rede deste computador, da casa ou da empresa. A IA só abre se você liberar este site.';
const anotado = (e) => String(e?.message || e).replace(/^Error: /, '');
/** Sessões vazias que se revezam: uma nova a cada leitura ficaria na memória até fechar o trama. */
const vagas = Array.from({ length: VAGAS }, (_, i) => ({ nome: `trama-leitura-${i}`, ocupada: false, guarda: null, regra: null, porta: null })), espera = [];
const pegaVaga = async () => { for (;;) { const v = vagas.find((x) => !x.ocupada); if (v) { v.ocupada = true; return v; } await new Promise((r) => { espera.push(r); }); } };
const soltaVaga = async (v) => { v.guarda = v.regra = null; const s = session.fromPartition(v.nome); await Promise.allSettled([s.clearStorageData(), s.clearCache(), s.clearAuthCache()]); v.ocupada = false; espera.shift()?.(); };

/** O pedido, conferido. `origem` é o site que a pessoa liberou. */
function pedido(url, { comLogin = false, origem = '' } = {}) {
  let u; try { u = new URL(String(url ?? '').trim()); } catch { throw new Error('Endereço inválido.'); }
  if (!web(u.href)) throw new Error('Só dá para ler páginas que começam com http ou https.');
  if (u.username || u.password) throw new Error('Este endereço leva usuário e senha junto. Tire os dois e tente de novo.');
  const casa = origemDe(origem); if (origem && casa !== u.origin) throw new Error(`Outro site: o endereço é de ${u.host}, e o liberado foi ${casa ? new URL(casa).host : 'outro'}.`);
  if (comLogin && !casa) throw new Error('Para usar o login da pessoa, falta dizer qual site ela liberou.');
  return { url: u.href, casa, comLogin: comLogin === true };
}

/** O que uma sessão de leitura deixa sair. Uma escuta por sessão: quem decide é a leitura que está nela agora. */
const ouvidas = new WeakSet();
function vigiaRede(ses, daVaga) {
  if (ouvidas.has(ses)) return; ouvidas.add(ses);
  ses.setPermissionRequestHandler((_wc, _p, responde) => responde(false)); ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', (e) => e.preventDefault());
  assina(ses, 'onBeforeRequest', async (d) => { const g = daVaga(); return { cancel: !g || !await g(d.url, d.resourceType === 'mainFrame') }; });
}

/** A sessão de leitura sai pela porta que confere cada ligação. `sistema`: a saída da empresa pede senha, e só o Chromium sabe responder. */
async function saiPor(vaga, ses, sistema) {
  vaga.porta ??= { regra: (u) => vaga.regra?.(u) ?? '', sistema: null }; if (vaga.porta.sistema === sistema) return;
  if (sistema) await ses.setProxy({ mode: 'system' }); else await prende(ses, vaga.porta.regra);
  await ses.closeAllConnections(); vaga.porta.sistema = sistema;
}

/**
 * Onde a porta de saída não serve (a leitura com login, na sessão do navegador, e a saída de empresa com senha), a página perde os dois
 * caminhos que a escuta de rede não vê. É pelo protocolo de depuração porque ele chega antes da página em todo quadro, também no vazio
 * criado na hora, e nos trabalhadores de fundo. Numa página só lida, ninguém liga para ninguém.
 */
// travada, e não apagada: o trabalhador de fundo põe de volta a que falta quando o código dele começa
const SEM_ATALHO = "for (const n of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport']) Object.defineProperty(globalThis, n, { value: undefined });";
/** O service worker da sessão da pessoa fica fora do filtro: ele é dela, continua vivo depois da leitura, e a mudança ficaria presa nele. */
const FILTRO = [...['browser', 'tab', 'service_worker'].map((type) => ({ type, exclude: true })), {}];
async function semAtalho(wc, daPessoa) {
  const d = wc.debugger, cuida = async (tipo, s, parado = true) => {
    if (/^(page|iframe)$/.test(tipo)) { await d.sendCommand('Page.enable', {}, s); await d.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: SEM_ATALHO, runImmediately: true }, s); }
    // o service worker parado só responde depois de solto: esperar a resposta o prenderia para sempre. O pedido já está na fila, na frente do código dele
    else if (tipo === 'service_worker') d.sendCommand('Runtime.evaluate', { expression: SEM_ATALHO }, s).catch(() => undefined);
    // o compartilhado que já rodava é de uma aba da pessoa
    else if (parado || !daPessoa) await d.sendCommand('Runtime.evaluate', { expression: SEM_ATALHO }, s);
    await d.sendCommand('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, ...(daPessoa ? { filter: FILTRO } : {}) }, s);
  };
  d.attach('1.3');
  // o que não ficou sem os atalhos não é solto: continua parado, esperando
  d.on('message', (_e, m, p) => { if (m === 'Target.attachedToTarget') cuida(p.targetInfo.type, p.sessionId, p.waitingForDebugger).then(() => d.sendCommand('Runtime.runIfWaitingForDebugger', {}, p.sessionId)).catch(() => undefined); });
  await cuida('page');
}

/** O que a página mostra, resumido num número, e se ela ainda diz que carrega. Relógio e contador não contam como mudança. */
const COMO_ESTA = `(() => { const t = (document.body?.innerText ?? '').slice(0, 200000).replace(/\\d+/g, ''); let n = t.length; for (let i = 0; i < t.length; i++) n = (n * 31 + t.charCodeAt(i)) | 0;
  return { n, carrega: !t.trim() || /^[^\\p{L}\\n]*(?:carregando|loading|aguarde|please wait)(?![\\p{L}])[^\\n]{0,24}$/imu.test(t) }; })()`;
const TETO = 6000, PASSO = 400;
/** Espera a calma de sempre. Se a página ainda muda ou diz que carrega, espera mais, até o teto. */
async function assenta(wc, calma) {
  const dorme = (ms) => new Promise((r) => { setTimeout(r, ms); }), fim = Date.now() + TETO;
  const olha = () => Promise.race([wc.executeJavaScriptInIsolatedWorld(1718, [{ code: COMO_ESTA }]).catch(() => null), dorme(1500).then(() => null)]);
  await dorme(calma - PASSO);
  for (let antes = await olha(); ;) { await dorme(PASSO); const v = await olha(); if (Date.now() >= fim || (v && !v.carrega && v.n === antes?.n)) return; antes = v; }
}

/** Com o login, a sessão é a do navegador, onde a pessoa também está: a trava só decide pela janela dela, e sai com ela. */
const vigiaLogin = (ses, id, deixa) => assina(ses, 'onBeforeRequest', async (d) => (d.webContentsId === id ? { cancel: !await deixa(d.url, d.resourceType === 'mainFrame') } : null));

/**
 * Abre `url` escondida, espera, e devolve o que `faz(wc)` trouxer, com `urlFinal` e `semLogin`.
 * `sistema`: sai pela rede do sistema, e não pela porta de saída. `prepara()`: deixa a sessão do navegador pronta, quando é ela que vale. `sessao`: o nome dela. `veste(sessão)`: a vazia se apresenta como a do navegador.
 */
async function leitura(url, opcoes, sistema, { width, height, calma, sessao, prepara, veste }, faz) {
  const p = pedido(url, opcoes), host = new URL(p.url).hostname, vaga = p.comLogin ? null : await pegaVaga();
  let w = null, erro = null, falha, solta = null; const desiste = new Promise((_, nao) => { falha = nao; }); desiste.catch(() => {});
  const para = (e) => { erro ??= e; falha(erro); if (w && !w.isDestroyed()) { w.webContents.stop(); w.destroy(); } };
  const outro = (u) => new Error(`Outro site: a página levou para ${origemDe(u) ? new URL(u).host : 'um endereço que não é de site'}, e não para ${new URL(p.casa).host}. Nada foi lido.`);
  // o projeto que roda neste computador tem a tela numa porta e os dados em outra: liberado o endereço, vale o computador, e não a rede em volta
  const liberado = (u) => { if (!p.casa) return false; const h = new URL(u).hostname; return origemDe(u) === p.casa || h === host || (deste(h) && deste(host)); };
  const dentro = new Map(), porDentro = async (u) => { const h = new URL(u).host; if (!dentro.has(h)) dentro.set(h, levaParaDentro(saida(), u)); return dentro.get(h); };
  const certo = (u) => web(u) && (!p.casa || origemDe(u) === p.casa);
  const prazo = setTimeout(() => para(new Error('A página demorou demais.')), PRAZO);
  try {
    const ses = session.fromPartition(vaga ? vaga.nome : sessao);
    if (!vaga) prepara?.();
    const deixa = async (u, principal) => {
      if (!/^(https?|wss?):/i.test(u)) return /^(data|blob|about):/i.test(u) && !principal;
      if (principal && !certo(u)) { para(outro(u)); return false; }
      const onde = !liberado(u) && await porDentro(u); if (!onde) return true;
      if (principal) para(new Error(onde === 'nome' ? 'Este endereço não foi encontrado.' : POR_DENTRO)); return false;
    };
    if (vaga) { vaga.guarda = deixa; vaga.regra = (u) => (liberado(u.href) ? 'livre' : 'publico'); if (!ouvidas.has(ses)) veste?.(ses); vigiaRede(ses, () => vaga.guarda); await saiPor(vaga, ses, sistema); }
    if (hostInterno(host) && !liberado(p.url)) throw new Error(POR_DENTRO);
    w = noTamanho(new BrowserWindow({ show: false, width, height, useContentSize: true, webPreferences: { partition: vaga ? vaga.nome : sessao, contextIsolation: true, sandbox: true, disableDialogs: true, safeDialogs: true, autoplayPolicy: 'document-user-activation-required' } }), width, height);
    const wc = w.webContents; if (!vaga) solta = vigiaLogin(ses, wc.id, deixa); wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    calar(wc); wc.setAudioMuted(true); wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-prevent-unload', (e) => e.preventDefault());
    if (!vaga || sistema) { await wc.loadURL('about:blank'); await semAtalho(wc, !vaga); }
    // a sessão do navegador tem outras páginas dentro: nela, quem confere cada ida é a própria janela
    const ida = (e) => { const u = e.url; if (!e.isMainFrame && e.isMainFrame !== undefined) return; if (!certo(u)) { e.preventDefault(); para(p.casa ? outro(u) : new Error('Só dá para ler páginas que começam com http ou https.')); } else if (hostInterno(new URL(u).hostname) && !liberado(u)) { e.preventDefault(); para(new Error(POR_DENTRO)); } };
    wc.on('will-navigate', ida); wc.on('will-redirect', ida);
    wc.on('did-navigate', (_e, u) => { if (!certo(u)) para(p.casa ? outro(u) : new Error('Só dá para ler páginas que começam com http ou https.')); });
    wc.on('render-process-gone', () => para(new Error('A página travou.')));
    const trabalho = (async () => {
      let t; await Promise.race([wc.loadURL(p.url), new Promise((_, nao) => { t = setTimeout(() => nao(new Error('A página demorou demais para abrir.')), ABRE); })]).finally(() => clearTimeout(t));
      await assenta(wc, calma);
      const r = await faz(wc), urlFinal = wc.getURL(); // o texto já está aqui, mas só sai se a página ainda for a que a pessoa liberou
      if (!certo(urlFinal)) throw p.casa ? outro(urlFinal) : new Error('A página saiu da internet.');
      return { ...r, urlFinal, semLogin: !p.comLogin };
    })(); trabalho.catch(() => {});
    return await Promise.race([trabalho, desiste]);
  } catch (e) { throw erro ?? new Error(/ERR_(BLOCKED_BY_CLIENT|FAILED|ABORTED)|Object has been destroyed/.test(anotado(e)) ? 'Não deu para abrir esta página.' : /ERR_(EMPTY_RESPONSE|TUNNEL_CONNECTION_FAILED|CONNECTION_\w+)/.test(anotado(e)) ? 'Este endereço não respondeu.' : anotado(e)); } finally { clearTimeout(prazo); if (w && !w.isDestroyed()) w.destroy(); solta?.(); if (vaga) void soltaVaga(vaga); }
}

/** Pela porta de saída. Se no caminho a empresa pedir a senha da pessoa, uma segunda vez pela saída do sistema. */
async function abrir(url, opcoes, janela, faz) {
  const alvo = pedido(url, opcoes).url, sistema = !await serve(alvo);
  try { return await leitura(url, opcoes, sistema, janela, faz); } catch (e) { if (sistema || await serve(alvo)) throw e; return leitura(url, opcoes, true, janela, faz); }
}

module.exports = { abrir };
