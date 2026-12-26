/**
 * Retratos das telas (0.43, parte 2 do Editor de telas): a foto de cada tela do projeto, para os cartões da vista Telas.
 *
 * Uma janela que ninguém vê abre os endereços do projeto, um de cada vez, e fotografa. Ela só abre endereço deste computador
 * (localhost e 127.0.0.1): se a página tenta sair daí, a ida é barrada e o cartão conta para onde ela ia. Usa a sessão das
 * páginas do projeto, a mesma do Editor de telas: o login que a pessoa faz lá vale aqui, e as contas dela no navegador do
 * trama ficam de fora. Por isso a tela de sair não é fotografada: abrir encerraria a sessão de quem entrou. Não abre outra
 * janela, não mostra caixa de aviso nem a de imprimir, não baixa arquivo, não toca som e não ganha permissão nenhuma. A
 * tela que trava, ou que demora demais, perde a janela: a foto seguinte começa numa janela nova. O que a página escreve
 * nunca vira comando: daqui só sai a foto.
 *
 * As fotos ficam na memória e numa pasta do próprio app (retratos, nos dados do trama), para aparecerem na hora da próxima
 * vez. A fila, a memória e o disco não dependem do Electron (`criar`), e por isso têm teste próprio; a câmera de verdade é
 * `cameraDe`.
 */
const fs = require('./disco.cjs'), fsp = fs.promises, path = require('node:path'), crypto = require('node:crypto');
const { noTamanho } = require('./janela-escondida.cjs');

// A sessão das páginas do projeto: a mesma do Editor de telas (src/components/telas/Quadro.tsx) e das janelas da Frota.
// Quem cuida das permissões dela é electron/accounts.cjs; quem deixa uma página embutida entrar nela é electron/browser.cjs.
const PARTITION = 'persist:trama-local';
const LARG = 1280, ALT = 800, FOTO = 640, MAX_TELAS = 60, GUARDA_DIAS = 45, MAX_PROJETOS = 40;
// ESPERA: até a tela montar. SOBRA: montada, quanto ainda se espera um pedido que não termina. QUIETA: até ela parar de mexer.
// ESPERA_CURTA: o prazo de quem vem depois de duas telas lentas seguidas (`PRESSA`). `DESISTE` lentas seguidas param a rodada.
const ESPERA = 20000, ESPERA_CURTA = 6000, SOBRA = 5000, QUIETA = 7500, PRESSA = 2, DESISTE = 6;
// o que vem da página (um caminho, o nome de um site) e o endereço pedido têm tamanho: nada disso cresce sem limite na memória nem no disco
const MAX_FATO = 300, MAX_URL = 2000;
const DEMOROU = 'A tela demorou demais para abrir.';
const BAIXA = 'Este endereço baixa um arquivo. Não é uma tela.';
const SAIRIA = 'Esta tela manda para a tela de sair. Fica sem retrato, para não encerrar a sua sessão no projeto.';
const FECHOU = 'A janela do retrato fechou antes da foto.';
/** Um erro de prazo: a janela que tirava a foto não serve mais, e a fila conta as lentas seguidas. */
const lento = (frase) => Object.assign(new Error(frase), { lento: true });
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const h16 = (s) => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 16);
const comPrazo = (p, ms, frase) => { let t; return Promise.race([p, new Promise((_, falha) => { t = setTimeout(() => falha(new Error(frase)), ms); })]).finally(() => clearTimeout(t)); };

/** Só endereço deste computador, sem usuário nem senha. A mesma regra de `enderecoLocal` (src/data/telas/gente.ts). */
function local(t) {
  try { const u = new URL(String(t)); return /^https?:$/.test(u.protocol) && !u.username && !u.password && /^(([a-z0-9-]+\.)*localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) ? u.href : ''; } catch { return ''; }
}
/**
 * Abrir este endereço tira a pessoa da conta dela no projeto (sair, logout)? A mesma regra de `encerraSessao`
 * (src/data/telasProjeto.ts). Vale o endereço inteiro, com o começo do projeto: a palavra de sair em qualquer pedaço
 * barra. Um projeto que diz ser servido em /auth/logout não abre a tela de sair de ninguém.
 */
const SAI = /^(sair|deslogar|desconectar|log[-_]?(out|off)|sign[-_]?(out|off)|encerrar[-_]?sess[aã]o)$/;
function encerra(u) {
  let caminho = ''; try { caminho = new URL(String(u)).pathname; } catch { return false; }
  return caminho.split('/').some((p) => { let x = p; try { x = decodeURIComponent(p); } catch { /* fica como veio */ } return SAI.test(x.toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '')); });
}
/** As janelas que só fotografam. A sessão não concede nem pergunta nada por elas (electron/accounts.cjs). */
const caladas = new WeakSet();
const calada = (wc) => !!wc && typeof wc === 'object' && caladas.has(wc);
/** A janela do Debug (electron/debug-janela.cjs) também só olha: entra na mesma lista. */
const calar = (wc) => { caladas.add(wc); };
const lugarDe = (u) => { try { return new URL(u).hostname.slice(0, MAX_FATO) || 'outro endereço'; } catch { return 'outro endereço'; } };
/**
 * O que a tela pediu, já conferido: no máximo 60 telas, cada uma com um nome curto e um endereço deste computador. A tela
 * de sair fica de fora.
 */
function pedidos(itens) {
  const out = [], vistos = new Set();
  for (const x of Array.isArray(itens) ? itens : []) {
    const id = typeof x?.id === 'string' ? x.id : '', url = local(x?.url);
    if (!id || id.length > 400 || !url || url.length > MAX_URL || vistos.has(id) || encerra(url)) continue;
    vistos.add(id); out.push({ id, url }); if (out.length >= MAX_TELAS) break;
  }
  return out;
}
/** Duas fotos pequenas da mesma tela são diferentes? Um cursor piscando não conta; um bloco que mudou, sim. */
function difere(a, b) {
  if (!a || !b || a.length !== b.length || !a.length) return false;
  let soma = 0, fortes = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); soma += d; if (d > 40) fortes++; }
  return soma / a.length > 3 || fortes > a.length * 0.02;
}

/* ---------- a página parou de mexer? ---------- */
// Roda dentro da página. Espera as letras, depois um instante sem pedido novo e sem pedaço novo na tela, e por fim as
// animações de entrada que têm fim. Tudo com limite: uma página que não para nunca também ganha foto, e a que espera para
// sempre um programa de fora (um chat que não responde) nunca dá as letras por prontas.
const ASSENTOU = `new Promise((ok) => {
  let ult = performance.now(); const t0 = ult, toca = () => { ult = performance.now(); };
  try { new PerformanceObserver(toca).observe({ type: 'resource' }); } catch (e) {}
  try { new MutationObserver(toca).observe(document.documentElement, { subtree: true, childList: true }); } catch (e) {}
  const anima = () => { try {
    const l = document.getAnimations().filter((a) => a.playState === 'running' && a.effect && Number.isFinite(a.effect.getComputedTiming().endTime));
    return l.length ? Promise.race([Promise.allSettled(l.map((a) => a.finished)), new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve();
  } catch (e) { return Promise.resolve(); } };
  const fim = () => { let foi = false; const vai = () => { if (!foi) { foi = true; ok(true); } }; anima().then(() => { try { requestAnimationFrame(() => requestAnimationFrame(vai)); } catch (e) {} setTimeout(vai, 260); }, vai); };
  const olha = () => { const a = performance.now(); if (a - ult > 520 || a - t0 > 4500) fim(); else setTimeout(olha, 90); };
  const comeca = () => setTimeout(olha, 180);
  try { Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2000))]).then(comeca, comeca); } catch (e) { comeca(); }
})`;

/* ---------- a câmera de verdade: uma janela do Electron que ninguém vê ---------- */
/**
 * Abre o endereço e espera a tela assentar. Olha os avisos da própria janela, e não a resposta do `loadURL`: ela dá erro
 * quando a página troca de endereço sozinha (um login) e quando chega um aviso atrasado da tela anterior.
 * Devolve se alguma tela chegou a abrir. `r` recebe o que a guarda viu (`fora`, `sairia`, `baixa`) e a resposta do servidor (`status`).
 */
function abrir(wc, url, r, espera = ESPERA) {
  return new Promise((ok, falha) => {
    let aqui = false, dom = false, erro = null, fim = false, quieto, sobra;
    const eventos = [];
    const liga = (nome, f) => { wc.on(nome, f); eventos.push([nome, f]); };
    const acaba = (parar) => {
      if (fim) return; fim = true; clearTimeout(quieto); clearTimeout(sobra); clearTimeout(prazo);
      if (!wc.isDestroyed()) { for (const [n, f] of eventos) wc.removeListener(n, f); if (parar) wc.stop(); }
      if (erro) falha(erro); else ok(aqui && !wc.isDestroyed());
    };
    // a tela não montou no prazo: não há o que fotografar. Montada e ainda carregando: vale a foto do que há
    const prazo = setTimeout(() => { if (!dom) erro = lento(DEMOROU); acaba(true); }, espera);
    liga('did-start-loading', () => clearTimeout(quieto));
    // parou de carregar. Uma página que manda para outro endereço por conta própria começa de novo logo em seguida: espera um instante
    liga('did-stop-loading', () => { clearTimeout(quieto); quieto = setTimeout(() => { if (wc.isDestroyed() || !wc.isLoading()) acaba(); }, 160); });
    liga('did-navigate', (_e, _u, codigo) => { aqui = true; dom = false; clearTimeout(sobra); r.status = codigo > 0 ? codigo : undefined; });
    liga('dom-ready', () => { if (!aqui) return; dom = true; clearTimeout(sobra); sobra = setTimeout(() => acaba(true), SOBRA); });
    liga('did-fail-load', (_e, codigo, nome, _onde, principal) => {
      // -3 é "desisti": acompanha a ida barrada pela guarda, a troca de endereço pela própria página e o arquivo que ia baixar
      if (!principal || codigo === -3) return;
      erro = Object.assign(new Error(`A tela não abriu (${nome || codigo}).`), { calado: /^ERR_(CONNECTION_(REFUSED|RESET|CLOSED|FAILED)|ADDRESS_UNREACHABLE|EMPTY_RESPONSE)$/.test(String(nome)) });
    });
    liga('destroyed', () => acaba());
    wc.loadURL(url).catch(() => undefined);
  }).then((abriu) => { if (r.sairia) throw new Error(SAIRIA); if (wc.isDestroyed()) throw new Error(FECHOU); if (!abriu && !r.fora) throw new Error(r.baixa ? BAIXA : 'A tela não abriu.'); return abriu; });
}
/** Tira a tela da janela: os relógios e os pedidos dela param, e nada dela respinga na foto seguinte. */
async function limpar(wc) {
  if (wc.isDestroyed()) return;
  try { wc.stop(); await comPrazo(wc.loadURL('about:blank'), 3000, 'espera'); } catch { /* segue: o que importa é ela ter saído */ }
  for (let n = 0; n < 40 && !wc.isDestroyed() && wc.isLoading(); n++) await dorme(25);
  await dorme(15); // os avisos que já estavam a caminho chegam antes da próxima tela
}

// A janela desenha fora da tela (offscreen). Numa janela só escondida a página quase para: as animações de entrada ficam
// pela metade e a foto sai apagada. Assim a página anima como se estivesse aberta, e nada aparece para a pessoa.
function cameraDe({ BrowserWindow }) {
  let win = null, soltar = () => undefined, vez = null; // `vez`: a foto que está sendo tirada agora
  const fechar = () => { const w = win; win = null; soltar(); soltar = () => undefined; if (w && !w.isDestroyed()) w.destroy(); };
  const abre = () => {
    if (win && !win.isDestroyed()) return win;
    // o `preload` tira da página a caixa de imprimir e o poder de fechar a janela (electron/retratos-preload.cjs), também nos
    // quadros embutidos. Som e fala só tocariam com um clique da pessoa, e aqui ninguém clica
    const w = win = new BrowserWindow({ show: false, width: LARG, height: ALT, useContentSize: true, skipTaskbar: true, focusable: false, webPreferences: { partition: PARTITION, offscreen: { deviceScaleFactor: 1 }, contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInSubFrames: true, webSecurity: true, disableDialogs: true, backgroundThrottling: false, autoplayPolicy: 'document-user-activation-required', preload: path.join(__dirname, 'retratos-preload.cjs') } });
    noTamanho(w, LARG, ALT);
    const wc = win.webContents, ses = wc.session;
    caladas.add(wc);
    // a janela fechou sem ser por aqui (o app fechando as janelas, ou um defeito): a próxima foto abre outra
    w.on('closed', () => { if (win === w) { win = null; soltar(); soltar = () => undefined; } });
    wc.setAudioMuted(true);
    try { wc.setFrameRate(30); } catch { /* sem isto ela desenha no ritmo padrão */ }
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-prevent-unload', (e) => e.preventDefault()); // "quer mesmo sair?" não segura a fila
    // A página só anda dentro deste computador. A guarda fica até a janela fechar: a página pode tentar sair a qualquer
    // momento, e este aviso chega depois de a abertura já ter dado erro. Um quadro embutido de outro site (um vídeo, um
    // mapa) faz parte da tela e fica; o que abre a tela de sair do projeto fica em branco.
    // A tela de sair também é barrada: a câmera usa a sessão do Editor de telas, e seguir até lá tiraria a pessoa da conta dela.
    const sai = (e, u, _noLugar, principal) => {
      const para = e?.url ?? u, topo = e?.isMainFrame ?? principal ?? true;
      if (!topo) { if (local(para) && encerra(para)) e.preventDefault(); return; }
      if (!local(para)) { e.preventDefault(); if (vez) vez.fora = lugarDe(para); } else if (encerra(para)) { e.preventDefault(); if (vez) vez.sairia = true; }
    };
    wc.on('will-navigate', sai); wc.on('will-redirect', sai); wc.on('will-frame-navigate', (e) => { if (!e.isMainFrame) sai(e); });
    // Trocar de endereço sem recarregar (pushState) não passa pela guarda acima. A página espera parada pela resposta
    // (electron/retratos-preload.cjs), e para a tela de sair a resposta é a janela fechar: a tela de sair não chega a montar.
    const daqui = (u) => { if (!local(u) || !encerra(u)) return false; if (vez && win === w) vez.sairia = true; setImmediate(() => { if (win === w) fechar(); else if (!w.isDestroyed()) w.destroy(); }); return true; };
    wc.ipc.on('trama:retrato-vai', (e, u) => { if (!daqui(u)) e.returnValue = 0; });
    wc.on('did-navigate-in-page', (_e, u) => { daqui(u); }); // última trava: foi mesmo assim
    wc.on('did-navigate', (_e, u) => {
      // última trava: se mesmo assim uma página de outro lugar abrir aqui, a janela fecha na hora
      if (/^https?:/i.test(String(u)) && !local(u)) { if (vez) vez.fora = lugarDe(u); fechar(); return; }
      // a tela que manda "voltar" ao abrir não tem para onde: a tela anterior (ou a folha em branco) não vira o retrato dela
      try { wc.navigationHistory.clear(); } catch { /* sem isto, vale o que a tela mostrar */ }
    });
    const baixar = (e, _item, quem) => { if (quem === wc) { e.preventDefault(); if (vez) vez.baixa = true; } };
    ses.on('will-download', baixar); soltar = () => ses.removeListener('will-download', baixar);
    return win;
  };
  return {
    /**
     * Abre o endereço e devolve a foto. `fora`: para onde a página tentou sair. `foi`: o caminho em que ela parou, quando é outro.
     * `pressa`: as telas de antes demoraram demais, e esta espera menos para montar.
     */
    async tirar(url, { pressa = false } = {}) {
      if (!local(url)) throw new Error('Só fotografo endereços deste computador.');
      if (encerra(url)) throw new Error('Esta tela encerra a sessão. Fica sem retrato.');
      const wc = abre().webContents, r = {};
      // começa de uma folha em branco: sem isto, o mesmo endereço (ou só o # diferente) não recarrega
      if (wc.getURL() && wc.getURL() !== 'about:blank') await limpar(wc);
      vez = r;
      let presa = false; // a tela não respondeu no prazo: pode estar travada, e a janela dela não serve para a próxima
      try {
        const abriu = await abrir(wc, url, r, pressa ? ESPERA_CURTA : ESPERA);
        // a ida para fora foi barrada antes de qualquer tela abrir: não há foto
        if (!abriu) return semSobras(r);
        // sem emprestar um clique da pessoa à página (o `false`): ela não abre seletor de arquivo, não toca som e não pede aparelho
        if (!await comPrazo(wc.executeJavaScript(ASSENTOU, false), QUIETA, 'espera').then(() => true, () => false)) presa = true;
        if (r.sairia) throw new Error(SAIRIA);
        if (wc.isDestroyed()) throw new Error(FECHOU);
        const fim = local(wc.getURL()); if (fim) { const a = new URL(fim), b = new URL(url); if (a.pathname.replace(/\/$/, '') !== b.pathname.replace(/\/$/, '')) r.foi = a.pathname.slice(0, MAX_FATO); }
        const foto = () => comPrazo(wc.capturePage(), 8000, 'A foto demorou demais.').catch((e) => { throw wc.isDestroyed() ? new Error(FECHOU) : lento(String(e?.message ?? e)); });
        let img = await foto();
        if (img.isEmpty()) { await dorme(300); img = await foto(); }
        if (img.isEmpty()) throw new Error('A foto saiu vazia.');
        r.jpg = img.resize({ width: FOTO, quality: 'good' }).toJPEG(76);
        r.marca = img.resize({ width: 24, height: 15, quality: 'good' }).toBitmap();
        return semSobras(r);
      } catch (e) { if (r.sairia) throw new Error(SAIRIA); if (e?.lento) presa = true; if (r.baixa && !e?.calado) throw new Error(BAIXA); throw e; }
      // a janela de uma tela que travou vai embora: fechar é o que solta o programa dela, e a próxima foto abre outra
      finally { vez = null; if (presa) fechar(); else if (win && !win.isDestroyed()) await limpar(wc); }
    },
    fechar,
  };
}
const semSobras = (r) => { delete r.baixa; delete r.sairia; if (!(r.status > 0)) delete r.status; return r; };

/* ---------- a fila, a memória e o disco ---------- */
/**
 * `camera`: quem fotografa (`tirar(url)` e `fechar()`). `pasta`: onde as fotos ficam guardadas. `avisa(quem, id, retrato)`: conta
 * à tela cada foto que chega. `vivo()`: ainda há uma janela do trama para mostrar as fotos? Sem ela, a fila para. Uma foto
 * por vez, de todos os projetos: a janela é uma só.
 */
function criar({ camera, pasta, avisa = () => undefined, agora = Date.now, vivo = () => true }) {
  const mem = new Map(), marcas = new Map(), fila = [];
  // `esquecidos`: quantas vezes as fotos de cada projeto foram esquecidas. `some`: a promessa de apagar as dele do disco
  const esquecidos = new Map(), some = new Map();
  let rodando = false, emCurso = '', atual = null; // `emCurso`: o projeto da foto que está sendo tirada agora; `atual`: a rodada dela
  const curto = (v) => String(v).slice(0, MAX_FATO);
  const dirDe = (base) => path.join(pasta, h16(base)), arqDe = (base, id) => path.join(dirDe(base), `${h16(id)}.jpg`);
  const emUrl = (jpg) => `data:image/jpeg;base64,${jpg.toString('base64')}`;

  async function doDisco(base) {
    const m = new Map();
    try {
      const ix = JSON.parse(await fsp.readFile(path.join(dirDe(base), 'indice.json'), 'utf8'));
      // de um índice grande demais entram as mais novas
      const validos = Object.entries(ix?.itens ?? {}).filter(([, x]) => x && typeof x === 'object' && local(x.url));
      for (const [id, x] of validos.sort((a, b) => (Number(b[1].quando) || 0) - (Number(a[1].quando) || 0)).slice(0, MAX_TELAS * 2)) {
        let foto = ''; try { foto = emUrl(await fsp.readFile(arqDe(base, id))); } catch { /* a foto sumiu: fica só o que se sabe dela */ }
        m.set(id, { foto, quando: Number(x.quando) || 0, url: x.url, ...(typeof x.foi === 'string' ? { foi: curto(x.foi) } : {}), ...(typeof x.fora === 'string' ? { fora: curto(x.fora) } : {}), ...(Number(x.status) >= 400 ? { status: Number(x.status) } : {}) });
      }
    } catch { /* primeira vez neste projeto */ }
    return m;
  }
  async function daBase(base) {
    await some.get(base); // as fotos deste projeto estão sendo apagadas: só depois se lê o que ficou
    if (!mem.has(base)) {
      mem.set(base, await doDisco(base));
      // guarda poucos projetos na memória; o que está na fila, ou com a foto sendo tirada agora, não sai
      for (const k of mem.keys()) { if (mem.size <= 4) break; if (k !== base && k !== emCurso && !fila.some((j) => j.rodada.base === k)) mem.delete(k); }
    }
    return mem.get(base);
  }
  async function guardaIndice(base) {
    const m = mem.get(base); if (!m) return;
    // telas que saíram do projeto não ficam para sempre: guardam-se as mais novas, e a foto das outras é apagada
    if (m.size > MAX_TELAS * 2) for (const [id] of [...m].sort((a, b) => b[1].quando - a[1].quando).slice(MAX_TELAS * 2)) { m.delete(id); marcas.delete(`${base}\n${id}`); await fsp.rm(arqDe(base, id), { force: true }).catch(() => undefined); }
    const itens = Object.fromEntries([...m].map(([id, { foto: _f, erro: _e, mudou: _m, ...x }]) => [id, x]));
    try { await fsp.mkdir(dirDe(base), { recursive: true }); await fsp.writeFile(path.join(dirDe(base), 'indice.json'), JSON.stringify({ versao: 1, itens })); } catch { /* sem disco: as fotos valem até fechar o app */ }
  }
  const acabou = (r) => { if (r.falta > 0 || r.fim) return; r.fim = true; void guardaIndice(r.base).finally(() => r.ok({ total: r.total, feitos: r.feitos, ...(r.parou ? { parou: r.parou } : {}) })); };

  async function roda() {
    if (rodando) return; rodando = true;
    try {
      for (let j = fila.shift(); j; j = fila.shift()) {
        const r = j.rodada;
        // a janela do trama fechou (no Mac o app continua aberto): não há para quem mostrar, e a câmera não abre mais nada
        if (!r.parou && !vivo()) r.parou = 'parado';
        if (r.parou) { r.falta--; acabou(r); continue; }
        avisa(r.quem, j.id, { andando: true });
        emCurso = r.base; atual = r;
        const m = await daBase(r.base), antes = m.get(j.id), vez = esquecidos.get(r.base) ?? 0; let x;
        try { x = await camera.tirar(j.url, { pressa: r.lentos >= PRESSA }); } catch (e) { x = { erro: String(e?.message ?? e).slice(0, 200), calado: !!e?.calado, lento: !!e?.lento }; }
        // as fotos deste projeto foram esquecidas no meio desta: ela não fica guardada nem aparece na tela
        if ((esquecidos.get(r.base) ?? 0) !== vez) { r.falta--; acabou(r); continue; }
        // o servidor do projeto parou de responder: não adianta tentar as outras telas
        if (x.calado) { if (++r.calados >= 2) r.parou = 'sem-resposta'; } else r.calados = 0;
        // telas lentas em seguida: as próximas esperam menos, e muitas seguidas param a rodada. Uma que responde devolve a paciência
        if (x.lento) { if (++r.lentos >= DESISTE) r.parou = 'sem-resposta'; } else r.lentos = 0;
        const k = `${r.base}\n${j.id}`, mudou = !!x.jpg && difere(marcas.get(k), x.marca); if (x.marca) marcas.set(k, x.marca);
        // a foto nova não saiu e a de antes continua: ela segue contando o que contava (para onde mandou, para onde tentou sair)
        const de = !x.jpg && !x.fora && antes?.foto ? antes : x;
        const ret = {
          foto: x.jpg ? emUrl(x.jpg) : x.fora ? '' : antes?.foto ?? '', quando: x.jpg ? agora() : x.fora ? 0 : antes?.quando ?? 0, url: j.url,
          ...(de.foi ? { foi: curto(de.foi) } : {}), ...(de.fora ? { fora: curto(de.fora) } : {}), ...(de.status >= 400 ? { status: de.status } : {}), ...(x.erro ? { erro: x.calado ? 'O projeto não respondeu.' : x.erro } : {}), ...(mudou ? { mudou: true } : {}),
        };
        m.set(j.id, ret);
        if (x.jpg) { try { await fsp.mkdir(dirDe(r.base), { recursive: true }); await fsp.writeFile(arqDe(r.base, j.id), x.jpg); } catch { /* sem disco */ } r.feitos++; }
        avisa(r.quem, j.id, ret);
        r.falta--; acabou(r);
      }
    } finally { rodando = false; emCurso = ''; atual = null; try { camera.fechar(); } catch { /* já fechou */ } if (fila.length) void roda(); }
  }

  return {
    /** As fotos que já existem deste projeto, da memória ou do disco. */
    async ver(base) { return Object.fromEntries(await daBase(base)); },
    /**
     * Fotografa estas telas. Um pedido novo do mesmo projeto fica no lugar do que ainda esperava. Com `junta`, ele entra na
     * fila sem largar o resto: só as telas que ele repete trocam de lugar. Responde quando termina.
     */
    tirar(base, quem, itens, junta = false) {
      const repete = new Set(itens.map((x) => x.id));
      for (let i = fila.length - 1; i >= 0; i--) if (fila[i].rodada.base === base && (!junta || repete.has(fila[i].id))) { const [j] = fila.splice(i, 1); if (!junta) j.rodada.parou ||= 'trocado'; j.rodada.falta--; acabou(j.rodada); }
      return new Promise((ok) => {
        const r = { base, quem, total: itens.length, falta: itens.length, feitos: 0, calados: 0, lentos: 0, ok };
        if (!itens.length) { ok({ total: 0, feitos: 0 }); return; }
        for (const it of itens) fila.push({ ...it, rodada: r });
        void roda();
      });
    },
    /** Larga o que ainda esperava deste projeto. A foto que está sendo tirada termina. */
    parar(base) { for (const j of fila) if (j.rodada.base === base) j.rodada.parou ||= 'parado'; },
    /**
     * Esquece as fotos deste projeto, na memória e no disco: eram de outro projeto, que respondia no endereço dele.
     * A rodada dele para, e a foto que estava sendo tirada não é guardada. Só mexe na pasta das fotos.
     */
    esquecer(base) {
      esquecidos.set(base, (esquecidos.get(base) ?? 0) + 1);
      if (atual?.base === base) atual.parou ||= 'parado';
      for (let i = fila.length - 1; i >= 0; i--) if (fila[i].rodada.base === base) { const [j] = fila.splice(i, 1); j.rodada.parou ||= 'parado'; j.rodada.falta--; acabou(j.rodada); }
      mem.delete(base);
      for (const k of [...marcas.keys()]) if (k.startsWith(`${base}\n`)) marcas.delete(k);
      const antes = some.get(base) ?? Promise.resolve(), p = antes.then(() => fsp.rm(dirDe(base), { recursive: true, force: true })).catch(() => undefined).finally(() => { if (some.get(base) === p) some.delete(base); });
      some.set(base, p);
      return p;
    },
    /** Apaga do disco as fotos de projetos que ninguém abre há muito tempo. Só mexe na pasta das fotos. */
    async faxina() {
      try {
        // a idade de uma pasta é a do índice dela. Na primeira rodada de um projeto o índice ainda não existe: vale a da própria pasta
        const idade = async (nome) => (await fsp.stat(path.join(pasta, nome, 'indice.json')).catch(() => fsp.stat(path.join(pasta, nome))).catch(() => ({ mtimeMs: 0 }))).mtimeMs;
        const l = (await Promise.all((await fsp.readdir(pasta, { withFileTypes: true })).filter((d) => d.isDirectory() && /^[0-9a-f]{16}$/.test(d.name)).map(async (d) => ({ nome: d.name, t: await idade(d.name) })))).sort((a, b) => b.t - a.t);
        // o que está na memória está em uso agora: não se apaga, nem quando é o projeto de número 41
        const velho = agora() - GUARDA_DIAS * 864e5, emUso = new Set([...mem.keys()].map(h16));
        for (const [i, d] of l.entries()) if (!emUso.has(d.nome) && (i >= MAX_PROJETOS || d.t < velho)) await fsp.rm(path.join(pasta, d.nome), { recursive: true, force: true });
      } catch { /* a pasta ainda não existe */ }
    },
  };
}

/** Liga a fila ao app. A tela só diz a pasta do projeto e os endereços; os dois são conferidos aqui. */
function setup({ ipcMain, trusted, ensure, send, userData, camera, vivo }) {
  const m = criar({ camera: camera ?? cameraDe(require('electron')), pasta: path.join(userData, 'retratos'), avisa: (quem, id, r) => send('telas:retrato', quem, id, r), vivo });
  // as fotos são do projeto que está no ar; a cópia de um agente não roda aqui
  const base = async (root) => { if (/^frota:/.test(String(root ?? ''))) throw new Error('Os retratos são do projeto, não da cópia de um agente.'); return ensure(root); };
  ipcMain.handle('telas:retratos', async (e, root) => { trusted(e); return m.ver(await base(root)); });
  ipcMain.handle('telas:retratar', async (e, root, itens, junta) => { trusted(e); return m.tirar(await base(root), String(root), pedidos(itens), junta === true); });
  ipcMain.handle('telas:retratos-parar', async (e, root) => { trusted(e); m.parar(await base(root)); });
  ipcMain.handle('telas:retratos-esquecer', async (e, root) => { trusted(e); await m.esquecer(await base(root)); });
  setTimeout(() => void m.faxina(), 45000).unref?.();
  return m;
}

module.exports = { setup, criar, cameraDe, calada, calar, local, encerra, pedidos, difere, ASSENTOU, PARTITION, LARG, ALT, FOTO, MAX_TELAS };
