/**
 * A janela do Debug (0.44): ninguém vê, e é ela que visita as telas de um sistema. Abre um endereço por vez, espera a tela
 * assentar, escuta o que deu errado (programa, pedidos, arquivos), olha a tela como uma pessoa olharia
 * (electron/debug-olhar.cjs) e fotografa a página inteira.
 *
 * Ela só olha. Não clica, não preenche, não abre janela, não baixa, não toca som, não ganha permissão. Só anda no endereço
 * do sistema, nunca na tela de sair. E cada pedido que a tela faz passa antes por `decide` (electron/debug-regras.cjs): o que
 * gravaria, apagaria, encerraria a sessão ou contaria a visita nas métricas fica segurado, e a prova diz que ficou.
 *
 * O que vem da página é dado, nunca comando. Tudo sai daqui curto, sem credencial e sem dado de pessoa (`limpaTexto`).
 */
const path = require('node:path');
const { ASSENTOU, calar } = require('./retratos.cjs');
const { readerScript } = require('./page-reader.cjs');
const { olharScript, MAIOR } = require('./debug-olhar.cjs');
const R = require('./debug-regras.cjs');

const LARG = 1280, ALT = 800, ALT_MAX = 3600, MUNDO = 1717;
// ESPERA: até a tela montar. SOBRA: montada, quanto ainda se espera um arquivo que não termina. PEDIDO: quanto se espera uma
// resposta que a tela pediu. GIRA: quanto se dá a mais para quem ainda mostra "Carregando".
const ESPERA = 20000, SOBRA = 5000, QUIETA = 7500, PEDIDO = 9000, GIRA = 7000;
const MAX_ERROS = 20, MAX_PEDIDOS = 80, MAX_FALHAS = 40;
/** O que a página guardou no navegador, do endereço dela. Roda num mundo separado do programa dela. Só o processo principal vê. */
const LE_GUARDADO = `(() => { const pega = (g) => { const o = {}; let n = 0; try { for (let i = 0; i < g.length; i++) { const k = g.key(i), v = g.getItem(k); n += k.length + v.length; if (n > 1e6) break; o[k] = v; } } catch (e) {} return o; }; return { origem: location.origin, sessao: pega(sessionStorage), local: pega(localStorage) }; })()`;
/** Conversa que fica aberta de propósito: não é um pedido sem resposta. */
const FICA_ABERTO = /(^|\/)(listen|channel|events?|stream|sse|poll(ing)?|long-?poll|signalr|socket\.io|hub|_blazor|__webpack_hmr|_next\/webpack-hmr)(\/|$)|\/Listen\/|EventSource/i;
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const comPrazo = (p, ms, frase) => { let t; return Promise.race([p, new Promise((_, falha) => { t = setTimeout(() => falha(new Error(frase)), ms); })]).finally(() => clearTimeout(t)); };
const num = (v, max = 1e7) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(-max, Math.min(max, n)) : 0; };
const mesmaCasa = (a, b) => { try { const x = new URL(a), y = new URL(b), h = (u) => u.hostname.replace(/^www\./, ''); return h(x) === h(y) && x.port === y.port && (y.protocol === 'https:' || y.protocol === x.protocol); } catch { return false; } };

/* ---------- a escuta dos pedidos, uma por sessão ---------- */
// O Electron aceita um ouvinte por sessão. Ele entra quando a primeira janela do Debug abre e sai com a última: fora da
// visita, a sessão volta a ser só da pessoa (a janela em que ela entra no sistema usa a mesma, e nela tudo passa).
const postos = new WeakMap();
function posto(ses) {
  let p = postos.get(ses); if (p) return p;
  const janelas = new Map();
  const liga = () => {
    ses.webRequest.onBeforeRequest((d, cb) => {
      const j = janelas.get(d.webContentsId); if (j) return cb(j.antes(d) ? { cancel: true } : {});
      // sem janela é um trabalho de fundo do sistema (service worker): vale a mesma trava enquanto a visita dura
      const uma = d.webContentsId === undefined || d.webContentsId < 0 ? janelas.values().next().value : null;
      cb(uma && uma.trava(d) ? { cancel: true } : {});
    });
    ses.webRequest.onSendHeaders((d) => { janelas.get(d.webContentsId)?.saiu(d); });
    ses.webRequest.onCompleted((d) => { janelas.get(d.webContentsId)?.depois(d); });
    ses.webRequest.onErrorOccurred((d) => { janelas.get(d.webContentsId)?.depois(d); });
  };
  const desliga = () => { try { ses.webRequest.onBeforeRequest(null); ses.webRequest.onSendHeaders(null); ses.webRequest.onCompleted(null); ses.webRequest.onErrorOccurred(null); } catch { /* a sessão já foi embora */ } };
  p = { entra(id, j) { if (!janelas.size) liga(); janelas.set(id, j); }, sai(id) { if (janelas.delete(id) && !janelas.size) desliga(); } };
  postos.set(ses, p); return p;
}
const corpoDe = (d) => { try { const b = (d.uploadData ?? []).map((x) => x.bytes).filter(Boolean); return b.length ? Buffer.concat(b.slice(0, 20)).toString('utf8') : undefined; } catch { return undefined; } };

/* ---------- abrir ---------- */
function carregar(wc, url, v) {
  return new Promise((ok) => {
    let aqui = false, dom = false, fim = false, quieto, sobra; const eventos = [];
    const liga = (nome, f) => { wc.on(nome, f); eventos.push([nome, f]); };
    const acaba = (parar) => {
      if (fim) return; fim = true; clearTimeout(quieto); clearTimeout(sobra); clearTimeout(prazo);
      if (!wc.isDestroyed()) { for (const [n, f] of eventos) wc.removeListener(n, f); if (parar) wc.stop(); }
      ok(aqui && !wc.isDestroyed());
    };
    const prazo = setTimeout(() => { if (!dom) v.demorou = true; acaba(true); }, ESPERA);
    liga('did-start-loading', () => clearTimeout(quieto));
    liga('did-stop-loading', () => { clearTimeout(quieto); quieto = setTimeout(() => { if (wc.isDestroyed() || !wc.isLoading()) acaba(); }, 160); });
    liga('did-navigate', (_e, _u, codigo) => { aqui = true; dom = false; clearTimeout(sobra); v.status = codigo > 0 ? codigo : undefined; });
    liga('dom-ready', () => { if (!aqui) return; dom = true; clearTimeout(sobra); sobra = setTimeout(() => { v.presa = true; acaba(true); }, SOBRA); });
    // -3 é "desisti": acompanha a troca de endereço pela própria página e o arquivo que ia baixar
    liga('did-fail-load', (_e, codigo, nome, _onde, principal) => { if (principal && codigo !== -3) v.falhou = String(nome || codigo).slice(0, 60); });
    liga('destroyed', () => acaba());
    wc.loadURL(url).catch(() => undefined);
  });
}

/**
 * `ses`: a sessão em que a pessoa entrou no sistema. `origem`: o endereço do sistema; a janela não sai dele.
 * `regras()`: o que vale agora para os pedidos (`liberados`, `estrito`). `semente`: programa que roda antes do da página, em
 * toda página. `umaVez`: só na primeira visita. `aprende(origem, cabecalhos)`: com que cabeçalhos a tela pediu os dados dela.
 */
function janelaDe({ BrowserWindow, ses, origem, regras = () => ({}), semente = '', umaVez = '', aprende = () => undefined }) {
  let win = null, soltar = () => undefined, vez = null, casa = origem, primeiro = ''; // `vez`: a visita em curso
  const lidos = new Set(), chaves = []; // os arquivos de programa já olhados, e o que havia neles
  const fechar = () => { const w = win; win = null; soltar(); soltar = () => undefined; if (w && !w.isDestroyed()) w.destroy(); };

  const segura = (v, d, porque) => { const k = `${porque}\n${R.rotuloPedido(d.method, d.url, casa)}`, x = v.segurados.get(k); if (x) x.n++; else if (v.segurados.size < MAX_FALHAS) v.segurados.set(k, { porque, pedido: R.rotuloPedido(d.method, d.url, casa), n: 1 }); if (porque === 'grava') v.segurou ||= Date.now(); };
  const trava = (d) => R.decide({ metodo: d.method, url: d.url, corpo: corpoDe(d), tipo: d.resourceType, origem: casa, ...regras() });
  /** A tela quer trocar de endereço. Verdadeiro barra, e a prova diz por quê. */
  const barraIda = (v, url) => {
    const p = R.podeAbrir(url, casa); if (!p) return false;
    // o endereço que a pessoa deu pode levar ao mesmo lugar com https ou www: a partir daí a casa é aquela
    if (p === 'fora' && v.primeira && mesmaCasa(casa, url)) { casa = new URL(url).origin; return false; }
    if (p === 'fora') v.fora = R.limpaUrl(url).slice(0, 200); else if (p === 'sair') v.sairia = true; else v.acao = true;
    return true;
  };
  const vigia = {
    trava,
    /** Antes de o pedido sair. Verdadeiro barra. */
    antes(d) {
      if (/^(about|data|blob|devtools|chrome):/.test(d.url)) return false;
      const v = vez; if (!v) return true; // entre uma tela e outra nada mais sai
      if (d.resourceType === 'mainFrame' && barraIda(v, d.url)) return true;
      const porque = trava(d); if (porque) { segura(v, d, porque); return true; }
      if (v.vivos.size < 500) v.vivos.set(d.id, { t0: d.timestamp, tipo: d.resourceType, url: d.url, metodo: d.method });
      return false;
    },
    saiu(d) { if (vez && d.resourceType === 'xhr' && /^https?:/.test(d.url)) aprende(new URL(d.url).origin, d.requestHeaders); },
    depois(d) {
      const v = vez, a = v?.vivos.get(d.id); if (!a) return;
      v.vivos.delete(d.id);
      // a página de erro no lugar de uma foto: o navegador vê que não é imagem e larga o resto. O servidor já tinha respondido
      const largou = d.error === 'net::ERR_ABORTED' && d.statusCode >= 400, erro = d.error && d.error !== 'net::OK' && !largou ? String(d.error).replace(/^net::/, '').slice(0, 60) : '', dados = a.tipo === 'xhr';
      // desistiu, fomos nós, ou o navegador só olhou na memória dele: a letra de um site é procurada lá primeiro, e o pedido de verdade vem em seguida
      if (/ERR_ABORTED|ERR_BLOCKED_BY_CLIENT|ERR_CACHE_MISS/.test(erro)) return;
      const falhou = !!erro || d.statusCode >= 400;
      if (a.tipo === 'script' && !falhou && v.programas.length < 300) v.programas.push(d.url);
      if (a.tipo === 'mainFrame' || (!dados && !falhou)) return;
      const lista = dados ? v.pedidos : v.arquivos; if (lista.length >= (dados ? MAX_PEDIDOS : MAX_FALHAS)) return;
      lista.push({ metodo: a.metodo, url: R.limpaUrl(d.url), nome: R.rotuloPedido(a.metodo, d.url, casa), ...(dados ? {} : { tipo: a.tipo }), ...(d.statusCode ? { status: d.statusCode } : {}), ...(erro ? { erro } : {}), ms: num(d.timestamp - a.t0) });
    },
  };

  /* ---------- o que o programa da tela disse ---------- */
  const lugar = (f) => ({ arquivo: R.limpaUrl(f.url).slice(0, 300), linha: num(f.lineNumber) + 1, coluna: num(f.columnNumber) + 1, ...(f.functionName ? { em: String(f.functionName).slice(0, 80) } : {}) });
  const anota = (mapa, v, texto, quadros, extra) => {
    const t = R.limpaTexto(texto); if (!t) return;
    const k = `${t}\n${quadros?.[0]?.url ?? ''}:${quadros?.[0]?.lineNumber ?? ''}`, x = mapa.get(k); if (x) { x.n++; return; } if (mapa.size >= MAX_ERROS) return;
    mapa.set(k, { t, n: 1, pilha: (quadros ?? []).filter((f) => /^https?:/.test(f.url)).slice(0, 12).map(lugar), ...(v.segurou ? { depois: true } : {}), ...extra });
  };
  const ouve = (_e, metodo, p) => {
    const v = vez; if (!v) return;
    if (metodo === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails ?? {}, ex = d.exception ?? {}, promessa = /in promise/.test(d.text ?? '');
      const texto = ex.description ? String(ex.description).split(/\n\s+at /)[0] : ex.value !== undefined ? String(ex.value) : ex.preview?.properties?.map((q) => `${q.name}: ${q.value}`).join(', ') || d.text;
      const quadros = d.stackTrace?.callFrames?.length ? d.stackTrace.callFrames : d.url ? [{ url: d.url, lineNumber: d.lineNumber, columnNumber: d.columnNumber }] : [];
      anota(v.erros, v, texto, quadros, { id: p.exceptionDetails?.exceptionId, ...(promessa ? { promessa: true } : {}) });
    } else if (metodo === 'Runtime.exceptionRevoked') { for (const [k, x] of v.erros) if (x.id === p.exceptionId) v.erros.delete(k); } // a promessa foi tratada depois
    else if (metodo === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) {
      // o programa escreve com moldes ("%s"): cada molde recebe o valor que vem depois
      const a = (p.args ?? []).map((x) => (x.type === 'string' ? x.value : x.description ? String(x.description).split(/\n\s+at /)[0] : x.value !== undefined ? String(x.value) : x.type)); let t = String(a.shift() ?? '');
      t = t.replace(/%[sdifoOc]/g, (m) => (m === '%c' ? (a.shift(), '') : a.length ? String(a.shift()) : m)); if (a.length) t += ` ${a.join(' ')}`;
      anota(v.avisos, v, t.split(/\n\s+at /)[0], p.stackTrace?.callFrames);
    } else if (metodo === 'Log.entryAdded' && p.entry?.level === 'error' && p.entry.source !== 'network') anota(v.avisos, v, p.entry.text, p.entry.url ? [{ url: p.entry.url, lineNumber: p.entry.lineNumber ?? 0, columnNumber: 0 }] : [], { regra: String(p.entry.source ?? '').slice(0, 20) });
  };

  async function abre() {
    if (win && !win.isDestroyed()) return win;
    // desenha fora da tela: numa janela só escondida a página quase para. O `preload` é o da câmera dos retratos: tira da
    // página a caixa de imprimir e o poder de fechar a janela, e segura a troca de endereço até a resposta
    const w = win = new BrowserWindow({ show: false, width: LARG, height: ALT, useContentSize: true, skipTaskbar: true, focusable: false, webPreferences: { session: ses, offscreen: { deviceScaleFactor: 1 }, contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInSubFrames: true, webSecurity: true, disableDialogs: true, backgroundThrottling: false, spellcheck: false, autoplayPolicy: 'document-user-activation-required', preload: path.join(__dirname, 'retratos-preload.cjs') } });
    const wc = w.webContents, id = wc.id, p = posto(ses); calar(wc); p.entra(id, vigia);
    const baixar = (e, _item, quem) => { if (quem === wc) { e.preventDefault(); if (vez) vez.baixa = true; } };
    ses.on('will-download', baixar); soltar = () => { p.sai(id); ses.removeListener('will-download', baixar); };
    w.on('closed', () => { p.sai(id); if (win === w) { win = null; soltar(); soltar = () => undefined; } });
    wc.setAudioMuted(true); try { wc.setFrameRate(30); } catch { /* ritmo padrão */ }
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-prevent-unload', (e) => e.preventDefault());
    // barrada aqui, a tela fica como estava e ainda dá para olhar. A escuta dos pedidos é a segunda trava
    for (const nome of ['will-frame-navigate', 'will-redirect']) wc.on(nome, (e) => { if (e.isMainFrame !== false && (!vez || barraIda(vez, e.url))) e.preventDefault(); });
    wc.on('render-process-gone', (_e, d) => { if (vez && d?.reason !== 'clean-exit' && d?.reason !== 'killed') vez.caiu = String(d?.reason ?? 'crashed').slice(0, 40); });
    // a tela que troca de endereço sem recarregar não passa pela escuta dos pedidos. Ela espera a resposta parada, e para a
    // tela de sair a resposta é a janela fechar
    const barra = (u) => { if (R.podeAbrir(u, casa) !== 'sair') return false; if (vez && win === w) vez.sairia = true; setImmediate(() => { if (win === w) fechar(); else if (!w.isDestroyed()) w.destroy(); }); return true; };
    wc.ipc.on('trama:retrato-vai', (e, u) => { if (!barra(u)) e.returnValue = 0; });
    wc.on('did-navigate-in-page', (_e, u, principal) => { if (principal) barra(u); });
    wc.on('did-navigate', (_e, u) => { if (/^https?:/i.test(u) && new URL(u).origin !== casa) { if (vez) vez.fora = R.limpaUrl(u).slice(0, 200); fechar(); return; } try { wc.navigationHistory.clear(); } catch { /* vale o que a tela mostrar */ } });
    await wc.loadURL('about:blank').catch(() => undefined);
    const dbg = wc.debugger; dbg.attach('1.3'); dbg.on('message', ouve);
    for (const [c, a] of [['Runtime.enable'], ['Log.enable'], ['Page.enable'], ['Emulation.setScrollbarsHidden', { hidden: true }], ...(semente ? [['Page.addScriptToEvaluateOnNewDocument', { source: semente }]] : [])]) await comPrazo(dbg.sendCommand(c, a), 4000, 'escuta').catch(() => undefined);
    if (umaVez) { primeiro = (await comPrazo(dbg.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: umaVez }), 4000, 'escuta').catch(() => null))?.identifier ?? ''; umaVez = ''; }
    return w;
  }
  const roda = (wc, code, ms, frase) => comPrazo(wc.executeJavaScriptInIsolatedWorld(MUNDO, [{ code }], false), ms, frase);

  /** A tela parou de mexer, e o que ela pediu respondeu. */
  async function assenta(wc, v) {
    const t0 = Date.now();
    for (;;) {
      if (!await comPrazo(wc.executeJavaScript(ASSENTOU, false), QUIETA, 'espera').then(() => true, () => false)) return false;
      const pendentes = [...v.vivos.values()].filter((x) => x.tipo === 'xhr' && !FICA_ABERTO.test(x.url));
      if (!pendentes.length || wc.isDestroyed()) return true;
      if (Date.now() - t0 > PEDIDO) { for (const x of pendentes.slice(0, 10)) v.pedidos.push({ metodo: x.metodo, url: R.limpaUrl(x.url), nome: R.rotuloPedido(x.metodo, x.url, casa), erro: 'SEM_RESPOSTA', ms: Date.now() - t0 }); return true; }
      await dorme(150);
    }
  }
  async function fotografar(wc, alt) {
    const tira = async (height, scale, quality) => { const r = await comPrazo(wc.debugger.sendCommand('Page.captureScreenshot', { format: 'jpeg', quality, captureBeyondViewport: true, clip: { x: 0, y: 0, width: LARG, height, scale } }), 9000, 'A foto demorou demais.'); return Buffer.from(r.data, 'base64'); };
    const alta = Math.min(ALT_MAX, Math.max(ALT, num(alt, 1e6)));
    return { mini: await tira(ALT, 0.4, 70), inteira: await tira(alta, 0.75, 68), altura: alta };
  }
  /** Os arquivos de programa que chegaram ao navegador têm alguma chave secreta escrita? Cada arquivo é olhado uma vez. */
  async function procuraChaves(v, soltos) {
    const poe = (l, arquivo) => { for (const k of l) if (!chaves.some((c) => c.tipo === k.tipo && c.comeco === k.comeco)) { const x = { ...k, arquivo }; chaves.push(x); v.chaves.push(x); } };
    for (const t of soltos ?? []) poe(R.chavesExpostas(t), 'escrito na própria página');
    const ate = Date.now() + 2500;
    for (const u of v.programas) {
      if (Date.now() > ate || lidos.size > 600) break; if (lidos.has(u) || /\/node_modules\/|\/@vite\/|\/@react-refresh/.test(u)) continue; lidos.add(u);
      try { const r = await comPrazo(ses.fetch(u, { cache: 'force-cache' }), 1500, 'x'); if (!r.ok || Number(r.headers.get('content-length')) > 6e6) continue; poe(R.chavesExpostas((await comPrazo(r.text(), 1500, 'x')).slice(0, 6e6)), R.limpaUrl(u)); } catch { /* o arquivo não veio: fica para outra vez */ lidos.delete(u); }
    }
  }

  const posicao = (x) => ({ x: num(x?.x), y: num(x?.y), w: num(x?.w), h: num(x?.h) });
  const limpos = (l, f, max = 20) => (Array.isArray(l) ? l : []).slice(0, max).map((x) => ({ ...f(x), ...posicao(x) }));
  /** O que o olhar trouxe, conferido campo a campo: veio de dentro da página. */
  const doOlhar = (o) => ({
    letras: num(o.letras), vazia: o.vazia === true, senha: o.senha === true, larg: num(o.larg), alt: num(o.alt), resposta: num(o.resposta), montou: num(o.montou), ...(o.cortado ? { cortado: true } : {}),
    ...(o.erroNaTela ? { erroNaTela: { tipo: ['quebrou', 'nao-achada', 'negado', 'servidor'].includes(o.erroNaTela.tipo) ? o.erroNaTela.tipo : 'quebrou', t: R.limpaTexto(o.erroNaTela.t, 300) } } : {}),
    ...(o.carregando ? { carregando: { t: R.limpaTexto(o.carregando.t, 60), ...posicao(o.carregando) } } : {}), ...(o.passa ? { passa: { sobra: num(o.passa.sobra), t: R.limpaTexto(o.passa.t, 60), ...posicao(o.passa) } } : {}),
    cortados: limpos(o.cortados, (x) => ({ t: R.limpaTexto(x.t, 90), lado: x.lado === 'baixo' ? 'baixo' : 'direita' })), vazando: limpos(o.vazando, (x) => ({ t: R.limpaTexto(x.t, 90) })), porCima: limpos(o.porCima, (x) => ({ t: R.limpaTexto(x.t, 60), em: R.limpaTexto(x.em, 60) }), 12),
    imagens: limpos(o.imagens, (x) => ({ url: R.limpaUrl(x.url), t: R.limpaTexto(x.t, 60) })), estranhos: limpos(o.estranhos, (x) => ({ qual: String(x.qual).slice(0, 20), t: R.limpaTexto(x.t, 90) })),
    semNome: limpos(o.semNome, (x) => ({ tipo: String(x.tipo).slice(0, 10) }), 10), nSemNome: num(o.nSemNome), apagados: limpos(o.apagados, (x) => ({ t: R.limpaTexto(x.t, 60), k: Math.round(Number(x.k) * 10) / 10 || 0 }), 8), nApagados: num(o.nApagados),
  });
  /** As peças da tela (menus, botões, campos), pelo nome. É o que a IA lê no lugar da foto. O valor de campo e de número não sai. */
  const pecas = (l) => (Array.isArray(l?.itens) ? l.itens : []).slice(0, 160).map((i) => ({ nome: R.limpaTexto(i.rotulo, 80), tipo: String(i.tipo).slice(0, 12), regiao: String(i.regiao || 'conteudo').slice(0, 12), ...posicao(i), ...(i.href ? { href: R.limpaUrl(i.href) } : {}), ...(i.obrigatorio ? { obrigatorio: true } : {}), ...(i.desativado ? { desativado: true } : {}) }));

  return {
    get casa() { return casa; },
    /**
     * Visita uma tela e devolve a prova: o que ela respondeu, o que quebrou, o que se vê, para onde leva e as fotos. Uma tela
     * que não abre também é uma resposta. Só dá erro quando o endereço não pode ser aberto.
     */
    async visitar(url, { primeira = false, foto = true, guarda = false } = {}) {
      const nao = R.podeAbrir(url, casa); if (nao) throw new Error(nao === 'fora' ? 'Só telas deste sistema.' : nao === 'sair' ? 'Esta tela encerra a sessão: não é visitada.' : 'Este endereço parece executar uma ação: não é visitado.');
      if (vez) throw new Error('Esta janela já está numa visita.');
      const v = vez = { primeira, erros: new Map(), avisos: new Map(), pedidos: [], arquivos: [], segurados: new Map(), vivos: new Map(), programas: [], chaves: [] };
      const p = { url: R.limpaUrl(url), quando: Date.now() }; let presa = false, wc;
      try {
        wc = (await abre()).webContents;
        const abriu = await carregar(wc, url, v);
        if (abriu) {
          if (!await assenta(wc, v)) v.travou = true;
          if (!v.travou && !wc.isDestroyed()) {
            let o = await roda(wc, olharScript({}), 9000, 'travou').catch((e) => { if (/travou/.test(e?.message)) v.travou = true; return null; });
            // ainda gira: dá mais um tempo antes de dizer que não termina
            for (const ate = Date.now() + GIRA; o?.carregando && Date.now() < ate && !wc.isDestroyed();) { await dorme(700); await assenta(wc, v); o = await roda(wc, olharScript({}), 9000, 'travou').catch(() => null) ?? o; }
            if (o) {
              p.olhar = doOlhar(o); p.maior = num(await roda(wc, MAIOR, 1500, 'x').catch(() => 0));
              const l = await roda(wc, readerScript({ mapa: true, limite: 160 }), 6000, 'x').catch(() => null);
              if (l) { p.titulo = R.limpaTexto(l.titulo, 80); p.nomeDoc = R.limpaTexto(l.nomeDoc, 80); p.pecas = pecas(l); p.links = (Array.isArray(l.links) ? l.links : []).slice(0, 500).map((x) => ({ nome: R.limpaTexto(x.nome, 80), href: String(x.href).slice(0, 500), regiao: String(x.regiao).slice(0, 12) })); }
              await procuraChaves(v, o.soltos);
              if (guarda) p.guardado = await roda(wc, LE_GUARDADO, 2000, 'x').catch(() => null);
              if (foto) { const f = await fotografar(wc, o.alt).catch(() => null); if (f) { p.mini = f.mini; p.inteira = f.inteira; p.fw = LARG; p.fh = f.altura; } }
            }
          }
          const fim = wc.isDestroyed() ? '' : wc.getURL(); if (/^https?:/.test(fim)) { p.foi = fim.slice(0, 2000); if (primeira && casa !== origem) p.casa = casa; }
        }
      } finally { vez = null; presa = !!(v.travou || v.demorou || v.caiu || v.sairia); }
      for (const k of ['status', 'fora', 'falhou', 'caiu']) if (v[k]) p[k] = v[k];
      for (const k of ['demorou', 'travou', 'sairia', 'acao', 'baixa']) if (v[k]) p[k] = true;
      p.erros = [...v.erros.values()].map(({ id: _i, ...x }) => x); p.avisos = [...v.avisos.values()]; p.pedidos = v.pedidos; p.arquivos = v.arquivos; p.segurados = [...v.segurados.values()]; p.chaves = v.chaves; p.ms = Date.now() - p.quando;
      // a janela de uma tela que travou vai embora: fechar é o que solta o programa dela
      if (primeiro && win && !win.isDestroyed()) { const id = primeiro; primeiro = ''; await comPrazo(win.webContents.debugger.sendCommand('Page.removeScriptToEvaluateOnNewDocument', { identifier: id }), 2000, 'x').catch(() => undefined); }
      if (presa) fechar(); else if (win && !win.isDestroyed()) { try { win.webContents.stop(); await comPrazo(win.webContents.loadURL('about:blank'), 3000, 'x'); } catch { fechar(); } }
      return p;
    },
    fechar,
  };
}

module.exports = { janelaDe, LARG, ALT, ALT_MAX, mesmaCasa, LE_GUARDADO };
