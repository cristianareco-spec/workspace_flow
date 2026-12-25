/**
 * O Debug (0.44): a pessoa entra num sistema (neste computador ou de teste), e o trama abre cada tela dele para dizer o que
 * está quebrado. Aqui ficam as mãos: a sessão em que ela entrou, as janelas escondidas que visitam (electron/debug-janela.cjs),
 * o que pode passar (electron/debug-regras.cjs) e o cofre (electron/debug-cofre.cjs). Quem decide a ordem das telas e tira as
 * conclusões é a tela do trama (src/data/debug).
 *
 * Quem entra é a pessoa, na página do próprio sistema. O trama não lê nem guarda a senha. Cada sistema tem a sua sessão, longe
 * das contas do navegador do trama, e ela some quando o app fecha. Lembrar a entrada é escolha dela, e fica no cofre.
 * O projeto deste computador é diferente: ele usa a sessão das páginas do projeto, a mesma do Editor de telas, que o navegador
 * guarda. Em "só até fechar", ou sem um lugar seguro para a chave, ele também ganha uma sessão só na memória.
 *
 * Nada aqui grava no sistema visitado. No sistema de verdade (produção) cada visita pede a palavra da pessoa.
 */
const crypto = require('node:crypto'), path = require('node:path');
const A = require('./debug-api.cjs'), { cofreDe } = require('./debug-cofre.cjs'), { janelaDe, LE_GUARDADO } = require('./debug-janela.cjs'), R = require('./debug-regras.cjs');

/** As páginas do projeto deste computador (Editor de telas, Frota): quem entrou por lá já está dentro aqui. */
const LOCAL = 'persist:trama-local';
const VIAS = 2, MAX_SISTEMAS = 60, MAX_RESULTADO = 32e6, MAX_CHAMADAS = 1200;
/** Por quanto tempo a ficha que as telas mandam à API ainda serve sem abrir uma tela de novo. */
const FRESCA = 10 * 60_000;
/** As sessões que uma página de entrada pode usar: só as que o Debug preparou (electron/browser.cjs confere). */
const entradas = new Set(), daEntrada = (particao) => entradas.has(particao);
/** Esta página embutida é a de entrada de um sistema com sessão própria? */
const paginaDeEntrada = (wc) => { const { session } = require('electron'); return [...entradas].some((p) => p !== LOCAL && session.fromPartition(p) === wc.session); };
/** A janela de "Entrar com…" que a página de entrada abre: comum, sem poder nenhum, e uma só (dela não sai outra). */
function janelaDeEntrada(wc, mae) {
  const pode = (u) => /^https:/i.test(u) || u === 'about:blank' || R.ambienteDe(u) === 'maquina';
  wc.setWindowOpenHandler(({ url }) => (pode(url) ? { action: 'allow', overrideBrowserWindowOptions: { parent: mae, width: 520, height: 700, minWidth: 360, minHeight: 420, autoHideMenuBar: true, title: 'Entrar', webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true } } } : { action: 'deny' }));
  wc.on('did-create-window', (w) => { w.setMenu(null); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e, u) => { if (!pode(u)) e.preventDefault(); }); wc.once('destroyed', () => { if (!w.isDestroyed()) w.close(); }); });
}

/**
 * A página de entrada ainda pede alguma coisa? Depois da senha pode vir um código, um aviso no celular ou a escolha da empresa.
 * `dentro`: a página já tem o menu de um sistema (quatro caminhos ou mais, fora do rodapé). Só os nomes dos campos são olhados,
 * nunca o que está escrito neles.
 */
const LE_ENTRADA = `(() => {
  const ve = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }, todos = (s) => [...document.querySelectorAll(s)].filter(ve);
  if (todos('input[type=password]').length) return { pede: 'senha' };
  const nomes = new Set(); for (const e of todos('a[href], nav button, [role=navigation] button, [role=menuitem]').slice(0, 400)) if (!e.closest('footer, [role=contentinfo]') && (!e.href || e.origin === location.origin)) nomes.add((e.textContent || e.getAttribute('aria-label') || e.title || e.href || '').trim());
  if (nomes.size >= 4) return { pede: '', dentro: true };
  const campos = todos('input:not([type=hidden],[type=checkbox],[type=radio],[type=submit],[type=button],[type=image],[type=file])');
  const codigo = campos.filter((e) => e.maxLength === 1).length >= 4 || (campos.length <= 3 && campos.some((e) => e.autocomplete === 'one-time-code' || /otp|otc|c[oó]digo|code|token|totp|2fa|mfa|(^|[^a-z])pin([^a-z]|$)/i.test([e.name, e.id, e.placeholder, e.getAttribute('aria-label')].join(' '))));
  return { pede: codigo ? 'codigo' : '' };
})()`;
/** Põe de volta o que a aba da pessoa tinha: há sistema que guarda a entrada só na aba (sessionStorage), e aba nova nasce vazia. */
const planta = (g, onde) => (g && Object.keys(g[onde] ?? {}).length ? `(() => { try { if (location.origin !== ${JSON.stringify(g.origem)} || top !== self) return; const g = ${onde === 'sessao' ? 'sessionStorage' : 'localStorage'}, o = ${JSON.stringify(g[onde])}; for (const k of Object.keys(o)) if (g.getItem(k) === null) g.setItem(k, o[k]); } catch (e) {} })()` : '');
const texto = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'string').slice(0, 400)) : {});

function setup({ getMain, DATA, electron = require('electron') }) {
  const { app, ipcMain, net, session, BrowserWindow, safeStorage, webContents } = electron;
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  let config = { guardar: 'cifrado', fotos: true };
  // no Linux sem um chaveiro o Electron "cifra" com uma senha fixa: isso não protege, e conta como não ter
  const cofre = cofreDe({ pasta: path.join(DATA, 'debug'), soMemoria: () => config.guardar === 'memoria', os: { pode: () => safeStorage.isEncryptionAvailable() && (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'), cifra: (s) => safeStorage.encryptString(s), decifra: (b) => safeStorage.decryptString(b) } });

  /* ---------- os sistemas ---------- */
  let sistemas = null; const guardado = new Map(), prontas = new Map(), corridas = new Map(), porteiros = new Map(), tentou = new Map();
  /** Com que cabeçalhos as telas pedem os dados: por sistema, e em cada um por endereço. Só aqui, na memória. `viu`: quando foi a última tela. */
  const fichas = new Map(), viu = new Map();
  /** A conta que vale em cada sistema. Sair troca esta marca: o que começou com a conta de antes percebe, e não grava mais. */
  const contas = new Map();
  /** A leitura da descrição que vale em cada sistema: outra leitura, ou a folha fechada, faz a de antes parar. */
  const lendo = new Map();
  const carregar = async () => {
    if (sistemas) return sistemas;
    const j = await cofre.lerJson('sistemas'), l = []; if (j?.config) config = { guardar: j.config.guardar === 'memoria' ? 'memoria' : 'cifrado', fotos: j.config.fotos !== false };
    for (const s of Array.isArray(j?.sistemas) ? j.sistemas : []) try { l.push({ ...R.limpaSistema(s), ...(Number(s.visto) ? { visto: Number(s.visto) } : {}) }); } catch { /* um registro estragado não derruba os outros */ }
    return sistemas ??= l;
  };
  const gravarLista = () => cofre.gravar('sistemas', { config, sistemas }, { sempre: true });
  const pega = async (id) => { const s = (await carregar()).find((x) => x.id === String(id)); if (!s) throw new Error('Este sistema não está mais na lista.'); return s; };
  const daMaquina = (s) => !!s.root && s.ambiente === 'maquina';
  /** A pessoa deixou o Debug gravar, e este computador guarda bem a chave? Sem isso, nada vai para o disco, nem pelo navegador. */
  const noDisco = () => config.guardar === 'cifrado' && cofre.protegido();
  const particaoDe = (s) => (daMaquina(s) && noDisco() ? LOCAL : `trama-debug-${s.id}`);

  /* ---------- a sessão em que a pessoa entra ---------- */
  function sessaoDe(s) {
    const p = particaoDe(s), ses = session.fromPartition(p); entradas.add(p);
    if (p !== LOCAL && !prontas.has(p)) {
      require('./identity.cjs').apply(ses); // o mesmo navegador comum das outras abas do trama
      ses.setPermissionRequestHandler((_wc, _pede, cb) => cb(false)); ses.setPermissionCheckHandler(() => false);
      ses.on('will-download', (e) => e.preventDefault());
      prontas.set(p, s.lembrar && !daMaquina(s) ? repor(s, ses).catch(() => undefined) : Promise.resolve());
    }
    return { ses, p, pronta: prontas.get(p) ?? Promise.resolve() };
  }
  async function lembrar(s, ses) {
    const conta = contas.get(s.id), cookies = (await ses.cookies.get({})).slice(0, 400);
    // ler leva um tempo. Se no meio a pessoa saiu da conta, tirou o sistema da lista ou pediu para não lembrar, nada é gravado
    if (conta !== contas.get(s.id) || !sistemas.some((x) => x.id === s.id && x.lembrar)) return;
    const g = guardado.get(s.id), f = [...(fichas.get(s.id) ?? [])].slice(0, 20); if (!g && !f.length && !cookies.length) { await cofre.apagar(`entrada-${s.id}`); return; }
    await cofre.gravar(`entrada-${s.id}`, { origem: g?.origem ?? '', sessao: g?.sessao ?? {}, local: g?.local ?? {}, fichas: Object.fromEntries(f), cookies });
  }
  async function repor(s, ses) {
    const e = await cofre.lerJson(`entrada-${s.id}`); if (!e) return; const agora = Date.now() / 1000;
    for (const c of Array.isArray(e.cookies) ? e.cookies : []) { if (c.expirationDate && c.expirationDate < agora) continue; const { hostOnly, session: _s, domain, ...r } = c; await ses.cookies.set({ ...r, url: `${c.secure ? 'https' : 'http'}://${String(domain).replace(/^\./, '')}${c.path || '/'}`, ...(hostOnly ? {} : { domain }) }).catch(() => undefined); }
    if (e.origem) guardado.set(s.id, { origem: String(e.origem), sessao: texto(e.sessao), local: texto(e.local), reposto: true });
    if (!fichas.has(s.id)) fichas.set(s.id, new Map(Object.entries(e.fichas ?? {}).map(([o, h]) => [o, A.daTela(texto(h))])));
  }
  /** `tudo`: a pessoa pediu para sair. Num projeto deste computador, isso tira a entrada dele também do Editor de telas. */
  async function esquecer(s, { p = particaoDe(s), tudo = false } = {}) {
    await prontas.get(p); // a entrada que ainda voltava do cofre termina de chegar, para sair junto
    const some = () => { contas.set(s.id, {}); guardado.delete(s.id); fichas.delete(s.id); viu.delete(s.id); porteiros.delete(p); return cofre.apagar(`entrada-${s.id}`); };
    await some(); const ses = session.fromPartition(p), limpa = (o) => ses.clearStorageData(o).catch(() => undefined); await ses.clearAuthCache().catch(() => undefined);
    if (p !== LOCAL) await limpa();
    else if (tudo) { for (const origin of new Set([new URL(s.url).origin, s.casa ?? new URL(s.url).origin])) await limpa({ origin }); await ses.clearCache().catch(() => undefined); }
    await some(); // quem leu a entrada antes de o navegador esquecer não a põe de volta
  }
  /** O servidor pede usuário e senha antes de qualquer página (comum em endereço de teste). Só na memória, e só para ele. */
  app.on('login', (e, wc, d, info, cb) => {
    if (!wc) return; const p = [...entradas].find((x) => session.fromPartition(x) === wc.session), dele = p && porteiros.get(p); if (!dele || !R.daPorta(info, d.url, dele.origem)) return;
    const k = `${wc.id}\n${dele.origem}`; if (Date.now() - (tentou.get(k) ?? 0) < 4000) return; // recusou agora: tentar de novo não muda nada
    tentou.set(k, Date.now()); e.preventDefault(); cb(dele.usuario, dele.senha);
  });

  /* ---------- a visita ---------- */
  const anotaGuardado = (s, g, origem) => { if (g && g.origem === origem) guardado.set(s.id, { origem, sessao: texto(g.sessao), local: texto(g.local) }); };
  const pararDe = (id) => { if (id) lendo.delete(id); else lendo.clear(); for (const [vez, c] of corridas) if (!id || c.s.id === id) parar(vez); };
  function parar(vez) {
    const c = corridas.get(vez); if (!c) return; corridas.delete(vez); c.vale = false; for (const j of c.janelas) j.janela.fechar();
    // na sessão que o navegador guarda, a cópia das páginas e das respostas não fica no disco depois da visita
    if (c.ses === session.fromPartition(LOCAL)) void c.ses.clearCache().catch(() => undefined);
  }
  /** O endereço que a pessoa escreveu leva a outro (https, www): depois da primeira visita, cada tela abre direto nele. */
  const escrito = (c, url) => url === c.escrito || url.startsWith(`${c.escrito}/`), naCasa = (c, url) => (c.origem !== c.escrito && escrito(c, url) ? c.origem + url.slice(c.escrito.length) : url);
  const vigiadas = new WeakSet(), comAJanela = () => { const w = getMain(); if (!w || vigiadas.has(w)) return; vigiadas.add(w); w.once('closed', () => pararDe()); };
  app.on('before-quit', () => { pararDe(); });

  const ouve = (nome, f) => ipcMain.handle(`debug:${nome}`, async (e, ...a) => { trusted(e); await carregar(); return f(...a); });
  ouve('estado', () => ({ protegido: cofre.protegido(), config, sistemas }));
  ouve('config', async (c) => {
    const antes = config.guardar, onde = sistemas.map(particaoDe); config = { guardar: c?.guardar === 'memoria' ? 'memoria' : 'cifrado', fotos: c?.fotos !== false };
    // o projeto deste computador troca de sessão junto com a escolha: a visita em pé para, e a sessão que era só na memória some
    for (const [i, s] of sistemas.entries()) if (onde[i] !== particaoDe(s)) { pararDe(s.id); await esquecer(s, { p: onde[i] }); }
    if (antes !== config.guardar && config.guardar === 'memoria') await cofre.tirarDoDisco(['sistemas']);
    await gravarLista(); return config;
  });
  ouve('guardar', async (s) => {
    const novo = R.limpaSistema(s), i = sistemas.findIndex((x) => x.id === novo.id), antes = sistemas[i];
    if (i < 0 && sistemas.length >= MAX_SISTEMAS) throw new Error('Muitos sistemas na lista. Tire algum que você não usa.');
    const mudou = !!antes && new URL(antes.url).origin !== new URL(novo.url).origin; delete novo.casa; // aonde o endereço leva quem anota é a visita
    if (antes && !mudou) { if (antes.visto) novo.visto = antes.visto; if (antes.casa) novo.casa = antes.casa; }
    // a lista muda antes de tudo: a gravação que já estava a caminho olha para ela, e respeita o que a pessoa acabou de pedir
    if (i < 0) sistemas.push(novo); else sistemas[i] = novo;
    if (antes) {
      pararDe(antes.id); if (mudou || particaoDe(antes) !== particaoDe(novo)) await esquecer(antes);
      if (antes.lembrar && !novo.lembrar) await cofre.apagar(`entrada-${antes.id}`); if (novo.api?.entrada !== 'chave') await cofre.apagar(`chave-${antes.id}`);
      // outro endereço é outro sistema, nem que só a porta mude: o que se viu no de antes não vale para ele
      if (mudou) for (const n of [`r-${antes.id}`, `f-${antes.id}/`]) await cofre.apagar(n);
    }
    await gravarLista(); return novo;
  });
  ouve('apagar', async (id) => {
    const s = await pega(id); sistemas = sistemas.filter((x) => x.id !== s.id); pararDe(s.id); await esquecer(s);
    for (const n of [`r-${s.id}`, `chave-${s.id}`, `f-${s.id}/`]) await cofre.apagar(n); await gravarLista();
  });
  ouve('esvaziar', async () => { const todos = sistemas; sistemas = []; pararDe(); for (const s of todos) await esquecer(s, { tudo: true }); config = { guardar: 'cifrado', fotos: true }; await cofre.esvaziar(); });

  /** Prepara a sessão e diz à tela qual usar na página de entrada. */
  ouve('entrada', async (id) => { const s = await pega(id), x = sessaoDe(s); await x.pronta; return { particao: x.p, url: s.url }; });
  /** A página de entrada ainda pede senha ou código? Só vale para uma página aberta na sessão deste sistema. */
  const daPagina = async (id, wcId) => { const s = await pega(id), wc = webContents.fromId(Number(wcId)); if (!wc || wc.isDestroyed() || wc.hostWebContents !== getMain()?.webContents || wc.session !== session.fromPartition(particaoDe(s))) throw new Error('Esta página não é a deste sistema.'); return { s, wc }; };
  const roda = (wc, code) => Promise.race([wc.executeJavaScriptInIsolatedWorld(1717, [{ code }], false), new Promise((_, x) => { setTimeout(() => x(new Error('A página não respondeu.')), 4000); })]);
  /** `dentro`: a página é do próprio sistema, e já mostra o menu dele. */
  ouve('entrada-olhar', async (id, wcId) => { const { s, wc } = await daPagina(id, wcId); const { pede, dentro } = (await roda(wc, LE_ENTRADA).catch(() => null)) ?? {}, url = wc.getURL(); return { pede: pede === 'senha' || pede === 'codigo' ? pede : '', dentro: dentro === true && R.mesmaCasa(s.url, url), url, recusou: require('./browser.cjs').recusouEntrada(url) }; });
  /** A pessoa entrou: a visita usa a mesma sessão, com o que a aba dela guardou. Se ela pediu para lembrar, vai para o cofre. */
  ouve('entrou', async (id, wcId) => {
    const { s, wc } = await daPagina(id, wcId); anotaGuardado(s, await roda(wc, LE_GUARDADO).catch(() => null), new URL(wc.getURL()).origin);
    await wc.session.cookies.flushStore().catch(() => undefined); if (s.lembrar && !daMaquina(s)) await lembrar(s, wc.session);
  });
  ouve('porteiro', async (id, usuario, senha) => { const s = await pega(id), p = particaoDe(s); await session.fromPartition(p).clearAuthCache().catch(() => undefined); if (!usuario) { porteiros.delete(p); return; } porteiros.set(p, { origem: new URL(s.url).origin, usuario: String(usuario).slice(0, 200), senha: String(senha ?? '').slice(0, 500) }); tentou.clear(); });
  ouve('sair', async (id) => { const s = await pega(id); pararDe(s.id); await esquecer(s, { tudo: true }); });

  ouve('comecar', async (id, o = {}) => {
    // a tela de teste que conversa com a API de verdade pede o mesmo cuidado que o sistema de verdade
    const s = await pega(id), estrito = s.ambiente === 'producao' || s.api?.ambiente === 'producao';
    if (estrito && o?.palavra !== true) throw new Error(s.ambiente === 'producao' ? 'Este é o sistema de verdade: a visita só começa com a sua palavra.' : 'Esta API é a de verdade: a visita só começa com a sua palavra.');
    pararDe(s.id); const x = sessaoDe(s); await x.pronta;
    const vez = crypto.randomUUID(); corridas.set(vez, { s, ses: x.ses, conta: contas.get(s.id), estrito, vias: estrito ? 1 : VIAS, escrito: new URL(s.url).origin, origem: s.casa ?? new URL(s.url).origin, janelas: [], vale: true, chamando: 0, chamadas: 0 });
    comAJanela(); return { vez, vias: estrito ? 1 : VIAS, limite: s.limite, ...(s.api ? { api: { chave: !!await chaveDoCofre(s), fresca: Date.now() - (viu.get(s.id) ?? 0) < FRESCA } } : {}) };
  });
  ouve('visitar', async (vez, endereco, o = {}) => {
    const url = String(endereco), c = corridas.get(String(vez)); if (!c?.vale) throw new Error('A visita parou.');
    // a passada nova começa do endereço que a pessoa escreveu, e aprende de novo aonde ele leva
    const primeira = o?.primeira === true; if (primeira && !c.janelas.length && escrito(c, url)) c.origem = c.escrito;
    let j = c.janelas.find((x) => !x.ocupada);
    if (!j) {
      if (c.janelas.length >= c.vias) throw new Error('As janelas desta visita estão ocupadas.');
      // a entrada lembrada volta para o navegador uma vez só: se o sistema a recusar e apagar, ela não é posta de novo
      const g = guardado.get(c.s.id), local = g?.reposto ? planta(g, 'local') : ''; if (g) g.reposto = false;
      j = { ocupada: false, janela: janelaDe({ BrowserWindow, ses: c.ses, origem: c.origem, pasta: R.pastaDe(c.s), semente: planta(g, 'sessao'), umaVez: local, regras: () => ({ liberados: c.s.liberados, estrito: c.estrito }), aprende: (onde, h) => { if (c.conta === contas.get(c.s.id)) anotaFicha(c.s, onde, h); } }) }; c.janelas.push(j);
    }
    j.ocupada = true; let p; try { p = await j.janela.visitar(naCasa(c, url), { primeira, foto: o?.foto !== false, guarda: c.s.lembrar }); } finally { j.ocupada = false; }
    if (p.casa) c.origem = p.casa; if (primeira && p.status) { if (c.origem !== c.escrito) c.s.casa = c.origem; else delete c.s.casa; }
    if (p.guardado && !p.olhar?.senha && c.conta === contas.get(c.s.id)) anotaGuardado(c.s, p.guardado, c.origem); delete p.guardado; // o sistema troca a ficha de entrada de tempos em tempos: vale a última
    if (!c.vale) throw new Error('A visita parou.'); if (p.status) viu.set(c.s.id, Date.now());
    // cada visita tem a sua foto: se a passada parar na porta, o resultado de antes continua com as dele. A que ninguém usa sai em `resultado-guardar`
    if (p.mini) { const k = crypto.randomBytes(12).toString('hex'), f = { nunca: !config.fotos }; await Promise.all([cofre.gravar(`f-${c.s.id}/m-${k}`, p.mini, f), cofre.gravar(`f-${c.s.id}/${k}`, p.inteira, f)]); p.foto = k; delete p.inteira; }
    return p;
  });
  ouve('parar', (vez) => { parar(String(vez)); });

  /* ---------- a API ---------- */
  /** O que a tela mandou por último é o que vale: a ficha de entrada é trocada de tempos em tempos. */
  const anotaFicha = (s, onde, h) => { const x = A.daTela(h); if (!Object.keys(x).length) return; const m = fichas.get(s.id) ?? new Map(); if (m.has(onde) || m.size < 20) m.set(onde, x); fichas.set(s.id, m); };
  const chaveDoCofre = async (s) => { if (s.api?.entrada !== 'chave') return null; const k = await cofre.lerJson(`chave-${s.id}`); return k && k.origem === new URL(s.api.base).origin && typeof k.valor === 'string' ? k : null; };
  const ninguem = () => { const v = session.fromPartition('trama-debug-ninguem'); if (!prontas.has('ninguem')) { prontas.set('ninguem', true); require('./identity.cjs').apply(v); v.setPermissionRequestHandler((_w, _p, cb) => cb(false)); } return v; };
  /** Acha a descrição da API: no endereço que a pessoa deu, ou nos lugares de costume do sistema. Só lê, e não segue o que age. */
  ouve('api-ler', async (id, url, o = {}) => {
    const s = await pega(id), u = url ? R.limpaApi({ base: String(url).split(/[?#]/)[0] }) && new URL(String(url)) : null, estrito = R.ondeRoda(s, u?.href ?? s.url) === 'producao', comeco = (u ?? new URL(s.casa ?? s.url)).origin;
    const pode = (v) => { try { const x = new URL(v); return R.mesmaCasa(comeco, v) && !x.username && !x.password && !R.decide({ metodo: 'GET', url: v, tipo: 'xhr', origem: x.origin }); } catch { return false; } };
    if (u && !pode(u.href)) throw new Error('Este endereço parece executar uma ação: não é aberto.');
    if (estrito && o?.palavra !== true) throw new Error(u ? 'Este é um endereço de verdade: ler nele só com a sua palavra.' : 'Este é o sistema de verdade: procurar nele só com a sua palavra.');
    const esta = {}, vale = () => lendo.get(s.id) === esta; lendo.set(s.id, esta); const x = sessaoDe(s); await x.pronta;
    const faz = (v) => A.pedir({ net, ses: x.ses, url: v, cabecalhos: fichas.get(s.id)?.get(comeco) ?? {}, porteiro: porteiros.get(x.p), max: A.MAX_DESCRICAO, prazo: 8000, vai: pode });
    try { return await A.achar({ casa: s.casa ?? s.url, url: u?.href, faz, pode, vale, vias: estrito ? 1 : 3 }); } finally { if (vale()) lendo.delete(s.id); }
  });
  ouve('api-parar', (id) => { lendo.delete(String(id)); });
  /** A chave que a API pede. Vai para o cofre (ou fica na memória, se este computador não protege), e não volta para a tela. */
  ouve('api-chave', async (id, c) => { const s = await pega(id); if (!c) { await cofre.apagar(`chave-${s.id}`); return ''; } return cofre.gravar(`chave-${s.id}`, A.chaveDe(c, s.api?.base)); });
  ouve('api-chamar', async (vez, o = {}) => {
    const c = corridas.get(String(vez)); if (!c?.vale) throw new Error('A visita parou.'); if (!c.s.api) throw new Error('Este sistema não tem uma API ligada.');
    const url = String(o?.url), b = new URL(c.s.api.base), nao = R.podeAbrir(url, b.origin), pre = b.pathname.replace(/\/+$/, ''), caminho = nao ? '' : new URL(url).pathname;
    if (nao === 'fora' || (!nao && pre && caminho !== pre && !caminho.startsWith(`${pre}/`))) throw new Error('Só a API deste sistema.'); if (nao) throw new Error('Esta chamada parece executar uma ação: não é feita.');
    if (c.chamando >= c.vias || ++c.chamadas > MAX_CHAMADAS) throw new Error('A API já está sendo conferida.');
    c.chamando++;
    try {
      const k = await chaveDoCofre(c.s), r = await A.chamar({ net, ses: c.ses, url, cabecalhos: k ? { [k.cabecalho]: k.valor } : c.s.api.entrada === 'chave' ? {} : fichas.get(c.s.id)?.get(b.origin) ?? {}, porteiro: porteiros.get(particaoDe(c.s)), forma: o?.forma, pagina: o?.pagina === true, fechada: o?.fechada === true, ninguem: c.estrito ? null : ninguem() });
      if (!c.vale) throw new Error('A visita parou.'); return r;
    } finally { c.chamando--; }
  });
  ouve('foto', async (id, k, qual) => { const s = await pega(id); return cofre.ler(`f-${s.id}/${qual === 'mini' ? 'm-' : ''}${String(k)}`); });

  ouve('resultado', async (id) => { const s = await pega(id), b = await cofre.ler(`r-${s.id}`); return b ? b.toString('utf8') : null; });
  ouve('resultado-guardar', async (id, json, fotos) => {
    const s = await pega(id); if (typeof json !== 'string' || json.length > MAX_RESULTADO) throw new Error('O resultado passou do tamanho.'); JSON.parse(json);
    const onde = await cofre.gravar(`r-${s.id}`, Buffer.from(json)); s.visto = Date.now(); await gravarLista();
    if (Array.isArray(fotos)) await cofre.limpar(`f-${s.id}`, fotos.flatMap((k) => [String(k), `m-${k}`]));
    if (s.lembrar && !daMaquina(s) && prontas.has(particaoDe(s))) await lembrar(s, session.fromPartition(particaoDe(s))).catch(() => undefined);
    return { onde, visto: s.visto, ...(s.casa ? { casa: s.casa } : {}) };
  });
  return { pararTudo: () => pararDe(), sistemas: carregar };
}

module.exports = { setup, daEntrada, paginaDeEntrada, janelaDeEntrada, LOCAL };
