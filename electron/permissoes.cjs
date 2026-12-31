/**
 * As permissões que um site pede (0.47.1): microfone, câmera, avisos, localização, o que a pessoa copiou e os monitores.
 *
 * - A resposta vale por sessão, por site e por tipo. Permitir o microfone não liga a câmera, e o que vale no navegador não vale na conversa.
 *   Um quadro de outro site dentro da página tem a resposta dele naquela página: permitir ali não o libera em outro lugar.
 * - Antes de a pessoa responder, o site ouve "ainda não perguntei" em vez de "bloqueado" (electron/permissoes-preload.cjs). Sem isso, muito
 *   site mostra "microfone bloqueado" e nem chega a pedir.
 * - Só um botão da pergunta vira resposta. Página que mudou, aba fechada e janela que ninguém vê não gastam o "não" da pessoa.
 * - As respostas ficam em permissoes.json, nos dados do trama: a sessão, o site e o sim ou não. O cadeado do navegador mostra e muda.
 * - Sessão que ninguém preparou nega tudo, desde que nasce.
 */
const fs = require('./disco.cjs'), path = require('node:path');
const { app, BrowserWindow, ipcMain, session, shell, systemPreferences, webContents } = require('electron');
const { perguntar } = require('./pergunta-segura.cjs');
const { calada } = require('./retratos.cjs');
const { avisar } = require('./aviso-janela.cjs');
const { deste, origemDe } = require('./endereco.cjs');

// O que passa sem pergunta: copiar pelo botão do site, tela cheia e prender o ponteiro. As duas últimas avisam como sair.
const ALWAYS = new Set(['clipboard-sanitized-write', 'fullscreen', 'pointerLock']);
/** `quer`: a frase da pergunta. `nome`: como aparece no cadeado. `regra`: o nome que a própria web usa para liberar um quadro (`allow="microphone"`). */
const TIPOS = {
  audio: { quer: 'usar o microfone', nome: 'Microfone', regra: 'microphone', icone: 'mic' }, video: { quer: 'usar a câmera', nome: 'Câmera', regra: 'camera', icone: 'camera' },
  notifications: { quer: 'mostrar notificações', nome: 'Notificações', icone: 'bell' }, geolocation: { quer: 'saber sua localização', nome: 'Localização', regra: 'geolocation' },
  'clipboard-read': { quer: 'ler o que você copiou', nome: 'O que você copiou', regra: 'clipboard-read' }, 'window-management': { quer: 'saber quais monitores você usa', nome: 'Monitores', regra: 'window-management' },
};
const DA_WEB = { microphone: 'audio', camera: 'video', 'geolocation-approximate': 'geolocation' };
const tipoDe = (p) => DA_WEB[p] ?? (Object.hasOwn(TIPOS, p) ? p : '');
const SESSOES = { 'persist:trama-navegador': 'Navegador', 'persist:trama-conversas': 'Conversas', 'persist:trama-local': 'Páginas do projeto' };
const DENTRO = ' em '; // "https://quadro.exemplo em https://pagina.exemplo"

const nomes = new WeakMap(); // sessão → { nome, casa, guarda }
const frente = new WeakMap(); // página → ela está à vista? Aba de fundo espera a vez para perguntar
const paginas = new WeakMap(); // página → { vez, uso, avisou }: some quando ela troca de endereço
const abertas = new Map(); // a pergunta que está na tela: quem pede a mesma coisa espera a mesma resposta
const escuta = new Set();
let respostas = {}, arquivo = '', getMain = () => null;

/* ---------- as respostas guardadas ---------- */
const valida = (chave) => chave.split(DENTRO).every((o) => origemDe(o) === o);
function ler(texto) {
  const out = {}; let d; try { d = JSON.parse(texto).sessoes; } catch { return out; }
  for (const [nome, sites] of Object.entries(d ?? {})) if (Object.hasOwn(SESSOES, nome)) for (const [chave, r] of Object.entries(sites ?? {})) if (valida(chave)) for (const [t, v] of Object.entries(r ?? {})) if (Object.hasOwn(TIPOS, t) && typeof v === 'boolean') ((out[nome] ??= {})[chave] ??= {})[t] = v;
  return out;
}
/** O endereço deste computador é de um projeto diferente a cada dia: a resposta dele vale até fechar o trama. */
const passageira = (nome, chave) => !nomes.get(session.fromPartition(nome))?.guarda || chave.startsWith('http:');
function grava() {
  if (!arquivo) return; const sessoes = {};
  for (const [nome, sites] of Object.entries(respostas)) for (const [chave, r] of Object.entries(sites)) if (!passageira(nome, chave)) (sessoes[nome] ??= {})[chave] = r;
  try { fs.writeFileSync(`${arquivo}.tmp`, JSON.stringify({ versao: 1, sessoes }), { mode: 0o600 }); fs.renameSync(`${arquivo}.tmp`, arquivo); } catch { /* sem disco: vale até fechar */ }
}
const resposta = (nome, chave, tipo) => respostas[nome]?.[chave]?.[tipo];
const quadros = (wc) => { try { return wc.mainFrame.framesInSubtree; } catch { return []; } };
const conta = (wc) => { for (const f of escuta) f(wc); };
/** `valor`: sim, não, ou null para perguntar de novo. Quem está com o microfone aberto e perde o sim é cortado. */
function muda(nome, chave, tipo, valor) {
  if (!Object.hasOwn(SESSOES, nome) || !valida(String(chave)) || !Object.hasOwn(TIPOS, tipo)) return false;
  const sites = (respostas[nome] ??= {}), r = (sites[chave] ??= {});
  if (typeof valor === 'boolean') r[tipo] = valor; else delete r[tipo];
  if (!Object.keys(r).length) delete sites[chave];
  grava();
  const ses = session.fromPartition(nome), dono = chave.split(DENTRO)[0];
  for (const wc of webContents?.getAllWebContents?.() ?? []) if (wc.session === ses) { for (const q of quadros(wc)) { try { q.send('permissoes:mudou', valor !== true && q.origin === dono ? tipo : ''); } catch { /* o quadro já foi embora */ } } conta(wc); }
  return true;
}

/* ---------- a página ---------- */
/** O que o trama sabe desta página, até ela trocar de endereço. */
function pagina(wc) {
  let p = paginas.get(wc); if (p) return p;
  // `dados`: o que o trama acabou de permitir, por site. `quadros`: o que cada quadro diz que está aberto. Um vale até o outro chegar.
  const nova = () => ({ vez: {}, dados: new Map(), quadros: new Map(), avisou: false });
  p = nova(); paginas.set(wc, p);
  wc.on?.('did-navigate', () => { Object.assign(p, nova()); conta(wc); });
  wc.on?.('did-frame-navigate', (_e, _u, _c, _t, principal, processo, rota) => { if (!principal && p.quadros.delete(`${processo}:${rota}`)) conta(wc); });
  return p;
}
const topoDe = (wc) => origemDe(wc.mainFrame?.url || wc.getURL());
const chaveDe = (origem, topo) => (!topo || topo === origem ? origem : origem + DENTRO + topo);
const pode = (casa, origem) => origem.startsWith('https://') || (casa && origem.startsWith('http://') && deste(new URL(origem).hostname));
/** Notificação é só da página. Um quadro de outro site não pede, como nos outros navegadores. */
const soDaPagina = (tipos, origem, topo) => tipos.includes('notifications') && !!topo && origem !== topo;
const site = (o) => o.replace(/^https?:\/\//, '');
const comPrazo = (p, ms) => Promise.race([p, new Promise((_, nao) => { setTimeout(() => nao(new Error('prazo')), ms); })]);
/**
 * O próprio navegador recusa o pedido de um quadro que a página não liberou (`allow="microphone"`), mesmo com o sim da pessoa. A pergunta
 * seria à toa. Quem responde é o quadro: se ele mentir, só consegue a pergunta, e não o microfone.
 */
async function liberado(wc, origem, tipos) {
  const regras = tipos.map((t) => TIPOS[t].regra).filter(Boolean), dele = quadros(wc).filter((q) => q.origin === origem);
  if (!dele.length) return false; if (!regras.length) return true;
  const r = await Promise.all(dele.map((q) => comPrazo(q.executeJavaScript(`${JSON.stringify(regras)}.every((r) => { try { return document.featurePolicy.allowsFeature(r); } catch { return true; } })`, false), 2000).catch(() => q === wc.mainFrame)));
  return r.some((x) => x === true);
}
/**
 * Pergunta em nome de uma página, só enquanto a pessoa a vê. Aba de fundo espera a vez, e a pergunta sai da tela quando `viva()` deixa de
 * valer (a página mudou, a aba fechou). `null`: a pessoa não chegou a responder, e isso não é um "não".
 */
async function naVez(wc, viva, p) {
  const { vez } = pagina(wc), segue = () => !wc.isDestroyed?.() && pagina(wc).vez === vez && viva(), aVista = () => frente.get(wc)?.() ?? true;
  for (;;) {
    if (!segue()) return null;
    if (!aVista()) { await new Promise((r) => { setTimeout(r, 250); }); continue; }
    const desiste = new AbortController(), olha = setInterval(() => { if (!segue() || !aVista()) desiste.abort(); }, 200);
    try { const r = await perguntar({ ...p, sinal: desiste.signal, semResposta: null }, janelaDe(wc)); if (r !== null || !desiste.signal.aborted) return r; } finally { clearInterval(olha); }
  }
}
/** Uma linha quando quem pede é um quadro de outro site: a pessoa conhece a página, não ele. */
const dentroDe = (origem, topo) => (topo && topo !== origem ? `Ele aparece dentro da página de ${site(topo)}.\n` : '');
function faz(wc, chave, origem, topo, tipos) {
  const quer = tipos.length === 2 ? 'usar o microfone e a câmera' : TIPOS[tipos[0]].quer, conversa = nomes.get(wc.session)?.nome !== 'persist:trama-navegador';
  return naVez(wc, () => quadros(wc).some((q) => q.origin === origem), {
    titulo: `${site(origem)} quer ${quer}.`, detalhe: `${dentroDe(origem, topo)}Só permita se você confia neste site.`,
    nota: chave.startsWith('http:') ? 'A escolha vale até fechar o trama.' : conversa ? 'Para mudar depois: no navegador do trama, abra o menu e escolha “Permissões dos sites”.' : 'Para mudar depois, clique no cadeado ao lado do endereço.',
    sim: 'Permitir', nao: 'Bloquear', licenca: true, icone: TIPOS[tipos[0]].icone ?? 'globe',
  });
}
const janelaDe = (wc) => { const w = BrowserWindow.fromWebContents(wc.hostWebContents || wc) || getMain(); return w && !w.isDestroyed?.() ? w : null; };

async function decide(wc, tipos, origem) {
  const { nome, casa } = nomes.get(wc.session) ?? {}; if (!nome || !origem || !pode(casa, origem)) return false;
  const topo = topoDe(wc); if (soDaPagina(tipos, origem, topo)) return false;
  const chave = chaveDe(origem, topo), falta = () => tipos.filter((t) => resposta(nome, chave, t) === undefined);
  for (;;) {
    if (tipos.some((t) => resposta(nome, chave, t) === false)) return false;
    const f = falta(); if (!f.length) return true;
    if (!await liberado(wc, origem, f)) return false;
    const k = `${nome}\n${chave}\n${f}`, minha = !abertas.has(k);
    if (minha) abertas.set(k, faz(wc, chave, origem, topo, f).then((r) => { if (r !== null) for (const t of f) muda(nome, chave, t, r); return r; }).finally(() => abertas.delete(k)));
    const r = await abertas.get(k); if (r !== null) return r; if (minha) return false; // a página desta pergunta se foi; quem esperava junto pergunta de novo
  }
}

/* ---------- o Windows também manda ---------- */
/** A privacidade do Windows (ou do Mac) desligada vence o "Permitir" do trama, e o site só vê silêncio. */
const doSistema = (tipo) => { try { return /^(win32|darwin)$/.test(process.platform) && /^(denied|restricted)$/.test(systemPreferences.getMediaAccessStatus(tipo === 'audio' ? 'microphone' : 'camera')); } catch { return false; } };
const abrirSistema = (tipo) => shell.openExternal(process.platform === 'darwin' ? `x-apple.systempreferences:com.apple.preference.security?Privacy_${tipo === 'audio' ? 'Microphone' : 'Camera'}` : `ms-settings:privacy-${tipo === 'audio' ? 'microphone' : 'webcam'}`);
function avisaSistema(wc, tipos) {
  const t = tipos.find(doSistema), p = pagina(wc); if (!t || p.avisou) return; p.avisou = true; const nome = process.platform === 'darwin' ? 'Mac' : 'Windows';
  void perguntar({ titulo: `O ${nome} está bloqueando ${t === 'audio' ? 'o microfone' : 'a câmera'}.`, detalhe: `Você permitiu aqui, mas o ${nome} não deixa o trama usar. Libere na configuração dele e volte para esta página.`, sim: 'Abrir a configuração', nao: 'Agora não', foco: 'sim', icone: TIPOS[t].icone }, janelaDe(wc)).then((sim) => { if (sim) return abrirSistema(t); }).catch(() => {});
}

/* ---------- cada sessão ---------- */
/** `nome`: a partição. `casa`: a sessão das páginas do projeto, a única em que um endereço deste computador (http) também pode pedir. */
function ligar(ses, nome, { casa = false } = {}) {
  nomes.set(ses, { nome, casa, guarda: Object.hasOwn(SESSOES, nome) });
  ses.setPermissionRequestHandler((wc, permissao, responde, d) => {
    // a janela que ninguém vê (a dos retratos, a do Debug e a que lê para a IA) não ganha nem pergunta nada
    if (!wc || calada(wc)) return responde(false);
    if (ALWAYS.has(permissao)) { if (permissao === 'pointerLock') avisaPonteiro(wc); return responde(true); }
    const midia = permissao === 'media', tipos = midia ? (d.mediaTypes?.length ? [...new Set(d.mediaTypes)] : ['audio', 'video']).filter((t) => t === 'audio' || t === 'video').sort() : [tipoDe(permissao)].filter(Boolean);
    if (!tipos.length) return responde(false);
    const { vez } = pagina(wc), origem = origemDe(d.securityOrigin || d.requestingUrl || wc.getURL());
    decide(wc, tipos, origem).then((sim) => {
      if (sim && midia) { const p = pagina(wc); if (p.vez === vez) { p.dados.set(origem, new Set([...(p.dados.get(origem) ?? []), ...tipos])); conta(wc); } avisaSistema(wc, tipos); }
      responde(sim);
    }, () => responde(false));
  });
  // Aqui não dá para perguntar, só dizer o que já foi respondido. O "ainda não perguntei" quem conta ao site é a ponte.
  ses.setPermissionCheckHandler((wc, permissao, origem, d) => {
    if (calada(wc)) return false; if (ALWAYS.has(permissao)) return true;
    const quem = origemDe(origem || d?.requestingUrl), topo = origemDe(d?.embeddingOrigin) || (wc && !wc.isDestroyed?.() ? topoDe(wc) : quem); if (!quem || !pode(casa, quem)) return false;
    const chave = chaveDe(quem, topo), sim = (t) => resposta(nome, chave, t) === true;
    if (permissao === 'media') return d?.mediaType === 'audio' || d?.mediaType === 'video' ? sim(d.mediaType) : sim('audio') || sim('video');
    const t = tipoDe(permissao); return !!t && sim(t);
  });
  ses.registerPreloadScript?.({ type: 'frame', filePath: path.join(__dirname, 'permissoes-preload.cjs') });
}
/** Só o que nunca pergunta: para a sessão de um arquivo aberto do computador. */
function ligarBasica(ses) {
  ses.setPermissionRequestHandler((wc, permissao, responde) => { const sim = !!wc && !calada(wc) && ALWAYS.has(permissao); if (sim && permissao === 'pointerLock') avisaPonteiro(wc); responde(sim); });
  ses.setPermissionCheckHandler((wc, permissao) => !calada(wc) && ALWAYS.has(permissao));
}
const nomeDaPagina = (wc) => site(topoDe(wc)) || 'Esta página';
/** Uma vez por página: um jogo prende e solta o ponteiro a toda hora. */
function avisaPonteiro(wc) { const p = pagina(wc); if (p.ponteiro === p.vez) return; p.ponteiro = p.vez; avisar(janelaDe(wc), `${nomeDaPagina(wc)} prendeu o ponteiro do mouse. Aperte Esc para soltar.`); }

/* ---------- a ponte: o que o site ouve antes de perguntar ---------- */
function estado(e, permissao) {
  const tipo = tipoDe(String(permissao)), wc = e.sender, q = e.senderFrame, { nome, casa } = nomes.get(wc.session) ?? {}; if (!tipo || !nome || !q || calada(wc)) return 'denied';
  const origem = origemDe(q.origin), topo = topoDe(wc); if (!origem || !pode(casa, origem) || soDaPagina([tipo], origem, topo)) return 'denied';
  const r = resposta(nome, chaveDe(origem, topo), tipo); return r === undefined ? 'prompt' : r ? 'granted' : 'denied';
}
/** O que este quadro tem aberto agora. Quem acende o sinal é a permissão dada aqui; o quadro só diz que ele continua, ou que acabou. */
function ouveUso(e, audio, video) {
  const p = paginas.get(e.sender), q = e.senderFrame; if (!p || !q) return;
  p.dados.delete(origemDe(q.origin)); const k = `${q.processId}:${q.routingId}`; if (audio || video) p.quadros.set(k, { audio: audio === true, video: video === true }); else p.quadros.delete(k);
  conta(e.sender);
}
function uso(wc) {
  const p = paginas.get(wc), u = { audio: false, video: false }; if (!p || wc.isDestroyed()) return u;
  const vivos = new Set(quadros(wc).map((q) => `${q.processId}:${q.routingId}`)); for (const k of p.quadros.keys()) if (!vivos.has(k)) p.quadros.delete(k); // o quadro foi tirado da página
  for (const t of ['audio', 'video']) u[t] = [...p.dados.values()].some((s) => s.has(t)) || [...p.quadros.values()].some((x) => x[t]);
  return u;
}

function setup(o) {
  getMain = o.getMain; if (app.getPath) { arquivo = path.join(app.getPath('userData'), 'permissoes.json'); try { respostas = ler(fs.readFileSync(arquivo, 'utf8')); } catch { /* primeira vez */ } }
  app.on?.('session-created', (ses) => {
    // A sessão da janela principal é a do próprio trama: a tela dele grava a tela, usa o microfone e avisa. Um site embutido nela, não.
    const doTrama = (wc, d) => { const m = getMain(); return !!m && !m.isDestroyed() && wc === m.webContents && ses === session.defaultSession && d?.isMainFrame !== false; };
    ses.setPermissionRequestHandler((wc, permissao, responde, d) => responde(doTrama(wc, d) || (ses === session.defaultSession && permissao === 'fullscreen')));
    ses.setPermissionCheckHandler((wc, permissao, _origem, d) => doTrama(wc, d) || (ses === session.defaultSession && permissao === 'fullscreen'));
  });
  ipcMain.handle('permissoes:estado', (e, p) => estado(e, p));
  ipcMain.on?.('permissoes:agora', (e, p) => { e.returnValue = estado(e, p); });
  ipcMain.on?.('permissoes:uso', ouveUso);
}

/* ---------- para o cadeado e para o menu do navegador ---------- */
const linha = (nome, chave, t) => ({ tipo: t, nome: TIPOS[t].nome, valor: resposta(nome, chave, t) ?? null });
/** As respostas do site desta página, e as dos quadros que moram nela. */
function doSite(wc) {
  const { nome, casa } = nomes.get(wc.session) ?? {}, topo = topoDe(wc); if (!nome || !topo) return null;
  const outros = Object.keys(respostas[nome] ?? {}).filter((c) => c.endsWith(DENTRO + topo));
  return {
    sessao: nome, site: site(topo), pode: pode(casa, topo), grupos: [topo, ...outros].map((chave) => ({ chave, dentro: chave === topo ? '' : site(chave.split(DENTRO)[0]), itens: Object.keys(TIPOS).filter((t) => chave === topo || resposta(nome, chave, t) !== undefined).map((t) => linha(nome, chave, t)) })),
    sistema: ['audio', 'video'].filter((t) => resposta(nome, topo, t) === true && doSistema(t)),
  };
}
/** Tudo o que a pessoa já respondeu, de todas as sessões. */
const todas = () => Object.entries(respostas).flatMap(([nome, sites]) => Object.keys(sites).sort().map((chave) => { const [dono, onde] = chave.split(DENTRO); return { sessao: nome, lugar: SESSOES[nome], chave, dentro: `${site(dono)}${onde ? `, dentro de ${site(onde)}` : ''}`, itens: Object.keys(TIPOS).filter((t) => resposta(nome, chave, t) !== undefined).map((t) => linha(nome, chave, t)) }; }));
function esquece(nome, chave) { for (const t of Object.keys(respostas[nome]?.[chave] ?? {})) muda(nome, chave, t, null); }

module.exports = {
  setup, ligar, ligarBasica, naVez, dentroDe, muda, esquece, doSite, todas, abrirSistema, nomeDaPagina,
  /** `aVista()`: a página está na tela agora? A pergunta de uma aba de fundo espera a pessoa chegar nela. */
  vigiar: (wc, aVista) => { frente.set(wc, aVista); },
  /** O que a página está usando agora. */
  uso,
  /** `f(página)` toda vez que uma resposta ou um uso muda. */
  aoMudar: (f) => { escuta.add(f); },
};
