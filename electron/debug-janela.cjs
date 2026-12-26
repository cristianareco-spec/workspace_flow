/**
 * A janela do Debug (0.44): ninguém vê, e é ela que visita as telas de um sistema. Abre um endereço por vez, espera a tela
 * assentar, escuta o que deu errado (programa, pedidos, arquivos), olha a tela como uma pessoa olharia
 * (electron/debug-olhar.cjs) e fotografa a página inteira.
 *
 * Ela só olha. Não clica, não preenche, não abre janela, não baixa, não toca som, não ganha permissão. Só anda no endereço
 * do sistema, nunca na tela de sair. E cada pedido que a tela faz passa antes por `decide` (electron/debug-regras.cjs): o que
 * gravaria, apagaria, encerraria a sessão ou contaria a visita nas métricas fica segurado, e a prova diz que ficou.
 *
 * O que vem da página é dado, nunca comando. Tudo sai daqui curto, sem credencial e sem dado de pessoa (`limpaTexto`). E nada
 * do que ela escreve, por maior que seja, segura o trama: cada texto é cortado antes de ser lido.
 */
const path = require('node:path');
const { ASSENTOU, calar } = require('./retratos.cjs');
const { noTamanho } = require('./janela-escondida.cjs');
const { readerScript } = require('./page-reader.cjs');
const { olharScript, MAIOR } = require('./debug-olhar.cjs');
const R = require('./debug-regras.cjs');

const LARG = 1280, ALT = 800, ALT_MAX = 3600, MUNDO = 1717;
// ESPERA: até a tela montar. SOBRA: montada, quanto ainda se espera um arquivo que não termina. PEDIDO: quanto se espera uma
// resposta que a tela pediu. GIRA: quanto se dá a mais para quem ainda mostra "Carregando", ou ainda não mostra nada. FOLGA:
// quanto a trava ainda fica depois que a janela fecha, porque o que a página mandou no último instante chega depois dela. PARADA: a
// partir de quanto tempo sem responder a nada a tela é dita parada. LIGA: quanto se espera uma conexão ao vivo dizer se
// abriu, desde a primeira tentativa. No Windows, a porta em que ninguém atende só diz não depois de uns 2 segundos. NEGADAS: depois
// de quantas conexões ao vivo seguidas sem abrir a janela troca de processo.
const ESPERA = 20000, SOBRA = 5000, QUIETA = 7500, PEDIDO = 9000, GIRA = 7000, FOLGA = 1500, TROCAS = 5, PARADA = 4000, LIGA = 3000, NEGADAS = 6, MAX_PROGRAMA = 6e6;
const MAX_ERROS = 20, MAX_PEDIDOS = 80, MAX_FALHAS = 40;
/** O que a página guardou no navegador, do endereço dela. Roda num mundo separado do programa dela. Só o processo principal vê. */
const LE_GUARDADO = `(() => { const pega = (g) => { const o = {}; let n = 0; try { for (let i = 0; i < g.length; i++) { const k = g.key(i), v = g.getItem(k); n += k.length + v.length; if (n > 1e6) break; o[k] = v; } } catch (e) {} return o; }; return { origem: location.origin, sessao: pega(sessionStorage), local: pega(localStorage) }; })()`;
/** Conversa que fica aberta de propósito: não é um pedido sem resposta. A que chega aos poucos se diz no próprio pedido ou na resposta (`FLUXO`). */
const FICA_ABERTO = /(^|\/)(poll(ing)?|long-?poll|subscribe|signalr|socket\.io|sockjs|cometd?|hubs?|\.lp|_blazor|__webpack_hmr|_next\/webpack-hmr)(\/|\?|$)|\/Listen\/|[?&]((wait|espera|longpoll|long_poll|lp)=|feed=longpoll)/i;
const FLUXO = /event-stream|ndjson|jsonl|json-seq|x-json-stream|stream\+json|x-mixed-replace|grpc-web/i;
/** O programa de fundo que imita a API de um projeto em construção (MSW). Sem ele, toda chamada da tela falharia. */
const IMITA = /\/mockServiceWorker\.js$/;
/** O pedido sem o relógio que alguns põem no fim ("?_=1735100000000"): o painel que pergunta de novo faz o mesmo pedido. */
const semRelogio = (u) => u.replace(/([?&])(?:_|_t|ts?|cb|rnd|nocache|time|now|timestamp)=[\d.]{6,20}(?=&|$)/g, '$1');
/** A primeira linha de um erro, sem o caminho dele no programa. */
const primeiraLinha = (x) => { const t = String(x).slice(0, 8000), i = t.search(/\n[ \t]{1,40}at /); return (i < 0 ? t : t.slice(0, i)).trimEnd(); };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const comPrazo = (p, ms, frase) => { let t; return Promise.race([p, new Promise((_, falha) => { t = setTimeout(() => falha(new Error(frase)), ms); })]).finally(() => clearTimeout(t)); };
const num = (v, max = 1e7) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(-max, Math.min(max, n)) : 0; };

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
      // sem janela é um trabalho de fundo do sistema (service worker): vale a mesma trava enquanto a visita dura. Com duas
      // telas abertas não dá para saber de qual ele é: fica segurado do mesmo jeito, e nenhuma das duas leva a culpa
      const uma = d.webContentsId === undefined || d.webContentsId < 0 ? janelas.values().next().value : null;
      cb(uma && uma.fundo(d, janelas.size === 1) ? { cancel: true } : {});
    });
    ses.webRequest.onSendHeaders((d) => { janelas.get(d.webContentsId)?.saiu(d); });
    ses.webRequest.onResponseStarted((d) => { janelas.get(d.webContentsId)?.veio(d); });
    ses.webRequest.onCompleted((d) => { janelas.get(d.webContentsId)?.depois(d); });
    ses.webRequest.onErrorOccurred((d) => { janelas.get(d.webContentsId)?.depois(d); });
  };
  const desliga = () => { try { ses.webRequest.onBeforeRequest(null); ses.webRequest.onSendHeaders(null); ses.webRequest.onResponseStarted(null); ses.webRequest.onCompleted(null); ses.webRequest.onErrorOccurred(null); } catch { /* a sessão já foi embora */ } };
  p = { entra(id, j) { if (!janelas.size) liga(); janelas.set(id, j); }, sai(id) { if (janelas.delete(id) && !janelas.size) desliga(); } };
  postos.set(ses, p); return p;
}
/** O que vai escrito no pedido. Grande demais não é lido, e a regra trata como quem não viu. */
const corpoDe = (d) => { try { const b = (d.uploadData ?? []).map((x) => x.bytes).filter(Boolean); return b.length && b.length <= 20 && b.reduce((n, x) => n + x.length, 0) <= R.MAX_CORPO ? Buffer.concat(b).toString('utf8') : undefined; } catch { return undefined; } };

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
    liga('did-navigate', () => { aqui = true; dom = false; clearTimeout(sobra); });
    liga('dom-ready', () => { if (!aqui) return; dom = true; clearTimeout(sobra); sobra = setTimeout(() => { v.presa = true; acaba(true); }, SOBRA); });
    // -3 é "desisti": acompanha a troca de endereço pela própria página e o arquivo que ia baixar
    liga('did-fail-load', (_e, codigo, nome, _onde, principal) => { if (principal && codigo !== -3) v.falhou = String(nome || codigo).slice(0, 60); });
    liga('destroyed', () => acaba());
    wc.loadURL(url).catch(() => undefined);
  });
}

/**
 * `ses`: a sessão em que a pessoa entrou no sistema. `origem`: o endereço do sistema; a janela não sai dele. `pasta`: nem dela,
 * quando o sistema de teste mora numa pasta do endereço de verdade.
 * `regras()`: o que vale agora para os pedidos (`liberados`, `estrito`). `semente`: programa que roda antes do da página, em
 * toda página. `umaVez`: só na primeira visita. `aprende(origem, cabecalhos)`: com que cabeçalhos a tela pediu os dados dela.
 */
function janelaDe({ BrowserWindow, ses, origem, pasta = '', regras = () => ({}), semente = '', umaVez = '', aprende = () => undefined }) {
  let win = null, soltar = () => undefined, vez = null, casa = origem, primeiro = '', imita = false, negadas = 0; // `vez`: a visita em curso. `negadas`: as conexões ao vivo que não abriram neste processo
  const lidos = new Set(), lendo = new Set(), chaves = []; // os arquivos de programa já olhados, o que está sendo lido, e o que havia neles
  const fundos = new Set(); // os programas de fundo (service workers) do sistema que estão rodando
  /** A janela foi embora. A trava dela só sai depois: solta antes, a página que grava sem parar aproveitaria o último instante. */
  const larga = () => { const f = soltar; soltar = () => undefined; win = null; negadas = 0; setTimeout(f, FOLGA).unref?.(); };
  const fechar = () => {
    const w = win; larga(); if (!w || w.isDestroyed()) return;
    // o programa de fundo sobrevive à janela, e mandaria de novo o que ficou segurado: para junto com ela. A próxima página o acorda
    try { if (!imita) for (const versionId of fundos) w.webContents.debugger.sendCommand('ServiceWorker.stopWorker', { versionId }).catch(() => undefined); } catch { /* a escuta já caiu */ }
    fundos.clear(); w.destroy();
  };

  const segura = (v, d, porque) => { const k = `${porque}\n${R.rotuloPedido(d.method, d.url, casa)}`, x = v.segurados.get(k); if (x) x.n++; else if (v.segurados.size < MAX_FALHAS) v.segurados.set(k, { porque, pedido: R.rotuloPedido(d.method, d.url, casa), n: 1 }); if (porque === 'grava') v.segurou ||= Date.now(); };
  const trava = (d) => R.decide({ metodo: d.method, url: d.url, corpo: corpoDe(d), tipo: d.resourceType, origem: casa, ...regras() });
  /** A tela quer trocar de endereço. Verdadeiro barra, e a prova diz por quê. */
  const barraIda = (v, url) => {
    let p = R.podeAbrir(url, casa, pasta);
    // o endereço que a pessoa deu pode levar ao mesmo lugar com https ou www: a partir daí a casa é aquela
    if (p === 'fora' && v.primeira && R.mesmaCasa(casa, url)) { const nova = new URL(url).origin, q = R.podeAbrir(url, nova, pasta); if (!q) casa = nova; p = q; }
    if (!p) return false;
    if (p === 'fora') v.fora = R.limpaUrl(url).slice(0, 200); else if (p === 'sair') v.sairia = true; else v.acao = true;
    return true;
  };
  const vigia = {
    /** O pedido de um programa de fundo. Verdadeiro barra. `sozinha`: é desta tela, e a prova dela conta. */
    fundo(d, sozinha) { if (lendo.has(d.url)) return false; const porque = trava(d); if (porque && sozinha && vez) segura(vez, d, porque); return !!porque; },
    /** Antes de o pedido sair. Verdadeiro barra. */
    antes(d) {
      if (/^(about|data|blob|devtools|chrome):/.test(d.url)) return false;
      const v = vez; if (!v) return true; // entre uma tela e outra nada mais sai
      if (d.resourceType === 'mainFrame' && barraIda(v, d.url)) return true;
      const porque = trava(d); if (porque) { segura(v, d, porque); return true; }
      if (v.vivos.size < 500) { const url = d.url.slice(0, 2000), chave = `${d.method} ${semRelogio(url)}`; v.vivos.set(d.id, { t0: d.timestamp, tipo: d.resourceType, url, metodo: d.method, chave }); if (d.resourceType === 'webSocket') { negadas++; if (!v.ligou.has(chave)) v.ligou.set(chave, d.timestamp); } }
      return false;
    },
    saiu(d) {
      const a = vez?.vivos.get(d.id); if (a) a.saiu = true;
      if (!vez || d.resourceType !== 'xhr' || !/^https?:/.test(d.url)) return;
      if (a && /event-stream/i.test(d.requestHeaders?.Accept ?? '')) a.fluxo = true;
      aprende(new URL(d.url).origin, d.requestHeaders);
    },
    /** A resposta começou a chegar. A que vem aos poucos, sem fim, não é esperada. */
    veio(d) { const a = vez?.vivos.get(d.id); if (!a) return; a.comecou = true; if (Object.entries(d.responseHeaders ?? {}).some(([k, x]) => /^content-type$/i.test(k) && FLUXO.test(String(x)))) a.fluxo = true; },
    depois(d) {
      const v = vez, a = v?.vivos.get(d.id); if (!a) return;
      v.vivos.delete(d.id);
      // a conexão ao vivo que ABRIU: o Electron conta isto com nome de erro, e resposta 101. Se ela tinha falhado antes, a nova tentativa resolveu
      if (d.error === 'net::ERR_WS_UPGRADE') { const url = R.limpaUrl(d.url); negadas = 0; v.ligou.delete(a.chave); v.arquivos = v.arquivos.filter((x) => x.tipo !== 'webSocket' || x.url !== url); return; }
      // a página de erro no lugar de uma foto: o navegador vê que não é imagem e larga o resto. O servidor já tinha respondido
      const largou = d.error === 'net::ERR_ABORTED' && d.statusCode >= 400, erro = d.error && d.error !== 'net::OK' && !largou ? String(d.error).replace(/^net::/, '').slice(0, 60) : '', dados = a.tipo === 'xhr';
      // desistiu, fomos nós, ou o navegador só olhou na memória dele: a letra de um site é procurada lá primeiro, e o pedido de verdade vem em seguida
      if (/ERR_ABORTED|ERR_BLOCKED_BY_CLIENT|ERR_CACHE_MISS/.test(erro)) return;
      if (a.dito) v.pedidos.splice(v.pedidos.indexOf(a.dito), 1); // dado como sem resposta, respondeu: vale a resposta, com a demora dela
      if (dados && !erro && v.respondeu.size < 500) v.respondeu.add(a.chave);
      const falhou = !!erro || d.statusCode >= 400;
      if (a.tipo === 'script' && !falhou && v.programas.length < 300) v.programas.push(d.url);
      if (a.tipo === 'mainFrame' || (!dados && !falhou)) return;
      const lista = dados ? v.pedidos : v.arquivos; if (lista.length >= (dados ? MAX_PEDIDOS : MAX_FALHAS)) return;
      lista.push({ metodo: a.metodo, url: R.limpaUrl(d.url), nome: R.rotuloPedido(a.metodo, d.url, casa), ...(dados ? {} : { tipo: a.tipo }), ...(d.statusCode ? { status: d.statusCode } : {}), ...(erro ? { erro } : {}), ms: num(d.timestamp - a.t0) });
    },
  };

  /**
   * O que não veio. A conexão ao vivo que não abre chega à escuta dos pedidos sempre com o mesmo nome (ERR_FAILED), até quando foi a
   * tela que a largou: fechou antes de abrir (o modo estrito do React faz isto em toda tela), ou foi para outro endereço. Quem sabe é a
   * escuta de dentro da página (`fios`). A que falhou na mão da tela conta. A que a tela fechou só conta se durou: ou ela esperou e ninguém
   * atendeu, ou o servidor recusou depois (o navegador põe em fila as conexões ao mesmo servidor, e a fechada pode segurar a vez da outra:
   * por isso vale metade do prazo). A que essa escuta não vê (worker, quadro de outra casa) conta como falha.
   */
  const naoVieram = (v) => v.arquivos.flatMap((a) => {
    const l = a.tipo === 'webSocket' ? [...v.fios.values()].filter((f) => f.url === a.url) : []; if (!l.length) return [a];
    const f = l.find((x) => x.falhou) ?? (a.ms >= LIGA / 2 ? l.find((x) => x.largou) : null); return f ? [{ ...a, ...(f.quem ? { quem: f.quem } : {}) }] : [];
  });

  /* ---------- o que o programa da tela disse ---------- */
  const lugar = (f) => ({ arquivo: R.limpaUrl(f.url).slice(0, 300), linha: num(f.lineNumber) + 1, coluna: num(f.columnNumber) + 1, ...(f.functionName ? { em: String(f.functionName).slice(0, 80) } : {}) });
  const anota = (mapa, v, texto, quadros, extra) => {
    const t = R.limpaTexto(texto); if (!t) return;
    const k = `${t}\n${String(quadros?.[0]?.url ?? '').slice(0, 300)}:${quadros?.[0]?.lineNumber ?? ''}`, x = mapa.get(k); if (x) { x.n++; return; } if (mapa.size >= MAX_ERROS) return;
    mapa.set(k, { t, n: 1, pilha: (quadros ?? []).filter((f) => /^https?:/.test(f.url)).slice(0, 12).map(lugar), ...(v.segurou ? { depois: true } : {}), ...extra });
  };
  const ouve = (_e, metodo, p) => {
    // dos pedidos quem cuida é a outra escuta (`posto`). Da conexão ao vivo ela não sabe que programa a abriu, nem se foi a tela que a largou
    if (metodo === 'Network.webSocketCreated' && vez && vez.fios.size < 500) { const quem = p.initiator?.stack?.callFrames?.[0]?.url; vez.fios.set(p.requestId, { url: R.limpaUrl(p.url), ...(quem ? { quem: R.limpaUrl(quem).slice(0, 300) } : {}) }); }
    else if (metodo === 'Network.webSocketFrameError') { const f = vez?.fios.get(p.requestId); if (f) f[/closed before the connection is established/.test(p.errorMessage ?? '') ? 'largou' : 'falhou'] = true; }
    if (metodo.startsWith('Network.')) return;
    if (metodo === 'ServiceWorker.workerVersionUpdated') {
      for (const x of (p.versions ?? []).slice(0, 50)) {
        let u; try { u = new URL(x.scriptURL); } catch { continue; } if (u.origin !== casa) continue;
        if (x.runningStatus === 'running' || x.runningStatus === 'starting') fundos.add(x.versionId); else fundos.delete(x.versionId);
        if (IMITA.test(u.pathname) && !imita) { imita = true; win?.webContents.debugger.sendCommand('Network.setBypassServiceWorker', { bypass: false }).catch(() => undefined); }
      }
      return;
    }
    const v = vez; if (!v) return;
    if (metodo === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails ?? {}, ex = d.exception ?? {}, promessa = /in promise/.test(d.text ?? '');
      const texto = ex.description ? primeiraLinha(ex.description) : ex.value !== undefined ? String(ex.value) : ex.preview?.properties?.slice(0, 10).map((q) => `${q.name}: ${String(q.value).slice(0, 200)}`).join(', ') || d.text;
      const quadros = d.stackTrace?.callFrames?.length ? d.stackTrace.callFrames : d.url ? [{ url: d.url, lineNumber: d.lineNumber, columnNumber: d.columnNumber }] : [];
      anota(v.erros, v, texto, quadros, { id: p.exceptionDetails?.exceptionId, ...(promessa ? { promessa: true } : {}) });
    } else if (metodo === 'Runtime.exceptionRevoked') { for (const [k, x] of v.erros) if (x.id === p.exceptionId) v.erros.delete(k); } // a promessa foi tratada depois
    else if (metodo === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) {
      // o programa escreve com moldes ("%s"): cada molde recebe o valor que vem depois
      const a = (p.args ?? []).slice(0, 20).map((x) => (x.type === 'string' ? String(x.value) : x.description ? primeiraLinha(x.description) : x.value !== undefined ? String(x.value) : String(x.type)).slice(0, 1000)); let t = a.shift() ?? '';
      t = t.replace(/%[sdifoOc]/g, (m) => (m === '%c' ? (a.shift(), '') : a.length ? String(a.shift()) : m)); if (a.length) t += ` ${a.join(' ')}`;
      anota(v.avisos, v, primeiraLinha(t), p.stackTrace?.callFrames);
    } else if (metodo === 'Log.entryAdded' && p.entry?.level === 'error' && p.entry.source !== 'network') anota(v.avisos, v, p.entry.text, p.entry.url ? [{ url: p.entry.url, lineNumber: p.entry.lineNumber ?? 0, columnNumber: 0 }] : [], { regra: String(p.entry.source ?? '').slice(0, 20) });
  };

  async function abre() {
    if (win && !win.isDestroyed()) return win;
    // desenha fora da tela: numa janela só escondida a página quase para. O `preload` é o da câmera dos retratos: tira da
    // página a caixa de imprimir e o poder de fechar a janela, e segura a troca de endereço até a resposta
    const w = win = new BrowserWindow({ show: false, width: LARG, height: ALT, useContentSize: true, skipTaskbar: true, focusable: false, webPreferences: { session: ses, offscreen: { deviceScaleFactor: 1 }, contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInSubFrames: true, webSecurity: true, disableDialogs: true, backgroundThrottling: false, spellcheck: false, autoplayPolicy: 'document-user-activation-required', preload: path.join(__dirname, 'retratos-preload.cjs') } });
    noTamanho(w, LARG, ALT); const wc = w.webContents, id = wc.id, p = posto(ses); calar(wc);
    p.entra(id, { ...vigia, antes: (d) => win !== w || vigia.antes(d) }); // desta janela, depois de fechada, nada mais sai
    const baixar = (e, _item, quem) => { if (quem === wc) { e.preventDefault(); if (vez) vez.baixa = true; } };
    ses.on('will-download', baixar); soltar = () => { p.sai(id); ses.removeListener('will-download', baixar); };
    w.on('closed', () => { if (win === w) larga(); });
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
    wc.on('did-navigate', (_e, u, codigo) => { if (vez) vez.status = codigo > 0 ? codigo : undefined; if (/^https?:/i.test(u) && new URL(u).origin !== casa) { if (vez) vez.fora = R.limpaUrl(u).slice(0, 200); fechar(); return; } try { wc.navigationHistory.clear(); } catch { /* vale o que a tela mostrar */ } });
    await wc.loadURL('about:blank').catch(() => undefined);
    // o que a tela pede não passa pelo programa de fundo do sistema: ele esconderia a API que falhou, e guardaria o que ficou
    // segurado para mandar mais tarde. A exceção é o que imita a API de um projeto em construção
    const dbg = wc.debugger; dbg.attach('1.3'); dbg.on('message', ouve);
    for (const [c, a] of [['ServiceWorker.enable'], ['Runtime.enable'], ['Log.enable'], ['Page.enable'], ['Network.enable', { maxTotalBufferSize: 1e6, maxResourceBufferSize: 1e5 }], ['Network.setBypassServiceWorker', { bypass: !imita }], ['Emulation.setScrollbarsHidden', { hidden: true }], ...(semente ? [['Page.addScriptToEvaluateOnNewDocument', { source: semente }]] : [])]) await comPrazo(dbg.sendCommand(c, a), 4000, 'escuta').catch(() => undefined);
    if (umaVez) { primeiro = (await comPrazo(dbg.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: umaVez }), 4000, 'escuta').catch(() => null))?.identifier ?? ''; umaVez = ''; }
    return w;
  }
  const roda = (wc, code, ms, frase) => comPrazo(wc.executeJavaScriptInIsolatedWorld(MUNDO, [{ code }], false), ms, frase);

  /** A tela ainda faz uma conta boba? A que travou não faz nenhuma. A que está trocando de endereço responde com um erro, e não travou. */
  const responde = (wc) => comPrazo(wc.debugger.sendCommand('Runtime.evaluate', { expression: '1' }), 2500, 'mudo').then(() => true, (e) => e?.message !== 'mudo');
  /** O que ainda falta para dar para olhar: os dados, o pedaço do programa que a tela foi buscar, e a conexão ao vivo que ainda não disse se abriu. Não conta o que fica aberto de propósito, o painel que pergunta de novo o que já respondeu, nem a tentativa que o navegador segura porque a tela já falhou muitas vezes. */
  const falta = (v) => [...v.vivos.values()].filter((x) => !x.fluxo && !x.dito && (x.tipo === 'xhr' ? !FICA_ABERTO.test(x.url) && !v.respondeu.has(x.chave) : x.tipo === 'webSocket' ? x.saiu && Date.now() - v.ligou.get(x.chave) < LIGA : x.tipo === 'script' && x.url.startsWith(`${casa}/`) && Date.now() - x.t0 < SOBRA));
  /** Espera a tela parar de mexer, e o que ela pediu responder. Falso: ela travou, ou não para de trocar de endereço. */
  async function assenta(wc, v) {
    const t0 = Date.now();
    for (;;) {
      const viu = await comPrazo(wc.executeJavaScript(ASSENTOU, false), QUIETA, 'espera').then(() => 'ok', (e) => (e?.message === 'espera' ? 'preso' : 'trocou'));
      if (wc.isDestroyed() || v.caiu) return true;
      // a tela trocou de endereço no meio da conta (a entrada que venceu, o idioma que se acerta): espera a nova
      if (viu === 'trocou') {
        if (++v.trocas > TROCAS || Date.now() - t0 > ESPERA) { v.recarrega = true; return false; }
        await dorme(250); while (!wc.isDestroyed() && wc.isLoadingMainFrame() && Date.now() - t0 < ESPERA) await dorme(150);
        continue;
      }
      if (viu === 'preso' && !await responde(wc)) { if (!v.caiu) v.travou = true; return false; }
      const agora = Date.now(), l = falta(v); if (!l.length || wc.isDestroyed()) return true;
      // passou do prazo: só leva a culpa quem está calado há esse tempo, e não quem acabou de sair ou já começou a responder
      if (agora - t0 > PEDIDO) { for (const x of l.filter((y) => y.tipo === 'xhr' && !y.comecou && agora - y.t0 > PEDIDO - 1500).slice(0, 10)) v.pedidos.push(x.dito = { metodo: x.metodo, url: R.limpaUrl(x.url), nome: R.rotuloPedido(x.metodo, x.url, casa), erro: 'SEM_RESPOSTA', ms: num(agora - x.t0) }); return true; }
      await dorme(150);
    }
  }
  /** Olha a tela. Se ela trocar de endereço bem na hora, olha a nova. */
  async function olha(wc, v) {
    for (let n = 0; n < 4; n++) {
      const o = await roda(wc, olharScript({}), 9000, 'mudo').catch((e) => (e?.message === 'mudo' ? 'mudo' : null)); if (o && o !== 'mudo') return o;
      if (wc.isDestroyed() || v.caiu) return null; if (o === 'mudo' && !await responde(wc)) { v.travou = true; return null; }
      if (!await assenta(wc, v)) return null;
    }
    return null;
  }
  async function fotografar(wc, alt) {
    const tira = async (height, scale, quality) => { const r = await comPrazo(wc.debugger.sendCommand('Page.captureScreenshot', { format: 'jpeg', quality, captureBeyondViewport: true, clip: { x: 0, y: 0, width: LARG, height, scale } }), 9000, 'A foto demorou demais.'); return Buffer.from(r.data, 'base64'); };
    const alta = Math.min(ALT_MAX, Math.max(ALT, num(alt, 1e6)));
    return { mini: await tira(ALT, 0.4, 70), inteira: await tira(alta, 0.75, 68), altura: alta };
  }
  /** O texto de um arquivo de programa, até o limite. O que não para de vir é largado ali. */
  async function leArquivo(u) {
    const c = new AbortController(), prazo = setTimeout(() => c.abort(), 1500), partes = []; let n = 0; lendo.add(u);
    try {
      const r = await ses.fetch(u, { cache: 'force-cache', signal: c.signal }); if (!r.ok || !r.body) return '';
      for await (const b of r.body) { partes.push(b); n += b.length; if (n >= MAX_PROGRAMA) break; }
      return Buffer.concat(partes).subarray(0, MAX_PROGRAMA).toString('utf8');
    } finally { clearTimeout(prazo); c.abort(); lendo.delete(u); }
  }
  /** Os arquivos de programa que chegaram ao navegador têm alguma chave secreta escrita? Cada arquivo é olhado uma vez. */
  async function procuraChaves(v, soltos) {
    const poe = (l, arquivo) => { for (const k of l) if (!chaves.some((c) => c.tipo === k.tipo && c.comeco === k.comeco)) { const x = { ...k, arquivo }; chaves.push(x); v.chaves.push(x); } };
    for (const t of soltos ?? []) poe(R.chavesExpostas(t), 'escrito na própria página');
    const ate = Date.now() + 2500;
    for (const u of v.programas) {
      if (Date.now() > ate || lidos.size > 600) break; if (lidos.has(u) || /\/node_modules\/|\/@vite\/|\/@react-refresh/.test(u)) continue; lidos.add(u);
      try { poe(R.chavesExpostas(await leArquivo(u)), R.limpaUrl(u)); } catch { /* o arquivo não veio: fica para outra vez */ lidos.delete(u); }
    }
  }

  const posicao = (x) => ({ x: num(x?.x), y: num(x?.y), w: num(x?.w), h: num(x?.h) });
  const limpos = (l, f, max = 20) => (Array.isArray(l) ? l : []).slice(0, max).map((x) => ({ ...f(x), ...posicao(x) }));
  /** O que o olhar trouxe, conferido campo a campo: veio de dentro da página. */
  const doOlhar = (o) => ({
    letras: num(o.letras), vazia: o.vazia === true, senha: o.senha === true, larg: num(o.larg), alt: num(o.alt), resposta: num(o.resposta), montou: num(o.montou), ...(o.cortado ? { cortado: true } : {}), ...(num(o.molduras) > 0 ? { molduras: num(o.molduras, 99) } : {}),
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
      const nao = R.podeAbrir(url, casa, pasta); if (nao) throw new Error(nao === 'fora' ? 'Só telas deste sistema.' : nao === 'sair' ? 'Esta tela encerra a sessão: não é visitada.' : 'Este endereço parece executar uma ação: não é visitado.');
      if (vez) throw new Error('Esta janela já está numa visita.');
      const v = vez = { primeira, erros: new Map(), avisos: new Map(), pedidos: [], arquivos: [], segurados: new Map(), vivos: new Map(), ligou: new Map(), fios: new Map(), respondeu: new Set(), trocas: 0, programas: [], chaves: [] };
      const p = { url: R.limpaUrl(url), quando: Date.now() }; let presa = false, wc;
      try {
        wc = (await abre()).webContents;
        const abriu = await carregar(wc, url, v);
        if (abriu) {
          if (await assenta(wc, v) && !wc.isDestroyed()) {
            let o = await olha(wc, v);
            // ainda gira, ou ainda não mostrou nada: dá mais um tempo antes de dizer que não termina, ou que ficou em branco
            for (const ate = Date.now() + GIRA; (o?.carregando || (o?.vazia && !(v.status >= 400))) && Date.now() < ate && !wc.isDestroyed();) { await dorme(700); if (!await assenta(wc, v)) break; o = await olha(wc, v) ?? o; }
            if (o && !v.travou && !v.recarrega && !wc.isDestroyed()) {
              p.olhar = doOlhar(o); const [maior, parou] = (await roda(wc, MAIOR, 1500, 'x').catch(() => null)) ?? []; p.maior = num(maior); if (num(parou) >= PARADA) p.parou = num(parou);
              const l = await roda(wc, readerScript({ mapa: true, limite: 160 }), 6000, 'x').catch(() => null);
              if (l) { p.titulo = R.limpaTexto(l.titulo, 80); p.nomeDoc = R.limpaTexto(l.nomeDoc, 80); p.pecas = pecas(l); p.links = (Array.isArray(l.links) ? l.links : []).slice(0, 500).map((x) => ({ nome: R.limpaTexto(x.nome, 80), href: String(x.href).slice(0, 500), regiao: String(x.regiao).slice(0, 12) })); }
              await procuraChaves(v, o.soltos);
              if (guarda) p.guardado = await roda(wc, LE_GUARDADO, 2000, 'x').catch(() => null);
              if (foto) { const f = await fotografar(wc, o.alt).catch(() => null); if (f) { p.mini = f.mini; p.inteira = f.inteira; p.fw = LARG; p.fh = f.altura; } }
            }
          }
          const fim = wc.isDestroyed() ? '' : wc.getURL(); if (/^https?:/.test(fim)) { p.foi = fim.slice(0, 2000); if (primeira && casa !== origem) p.casa = casa; }
        }
      } finally { vez = null; presa = !!(v.travou || v.demorou || v.recarrega || v.caiu || v.sairia); }
      for (const k of ['status', 'fora', 'falhou', 'caiu']) if (v[k]) p[k] = v[k];
      for (const k of ['demorou', 'travou', 'recarrega', 'sairia', 'acao', 'baixa']) if (v[k]) p[k] = true;
      p.erros = [...v.erros.values()].map(({ id: _i, ...x }) => x); p.avisos = [...v.avisos.values()]; p.pedidos = v.pedidos; p.arquivos = naoVieram(v); p.segurados = [...v.segurados.values()]; p.chaves = v.chaves; p.ms = Date.now() - p.quando;
      // a janela de uma tela que travou vai embora: fechar é o que solta o programa dela
      if (primeiro && win && !win.isDestroyed()) { const id = primeiro; primeiro = ''; await comPrazo(win.webContents.debugger.sendCommand('Page.removeScriptToEvaluateOnNewDocument', { identifier: id }), 2000, 'x').catch(() => undefined); }
      // o navegador castiga o processo que junta conexões ao vivo que falham: segura as próximas por segundos, e a falha das outras telas chegaria tarde
      // demais. A página vazia de outra casa troca de processo, e o que o sistema guardou nesta janela fica. Processo novo começa frio: só quando precisa
      const troca = negadas >= NEGADAS; if (troca) negadas = 0;
      if (presa) fechar(); else if (win && !win.isDestroyed()) { try { win.webContents.stop(); await comPrazo(win.webContents.loadURL(troca ? 'data:text/html,' : 'about:blank'), 3000, 'x'); } catch { fechar(); } }
      return p;
    },
    fechar,
  };
}

module.exports = { janelaDe, LARG, ALT, ALT_MAX, LE_GUARDADO };
