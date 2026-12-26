// Navegador interno do trama: abre sistemas (inclusive telas de login), guarda o login entre usos
// e captura a página como imagem para o canvas. A IA usa a mesma sessão para capturar páginas sozinha.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { BrowserWindow, Menu, WebContentsView, app, clipboard, dialog, ipcMain, nativeImage, session, shell, webContents } = require('electron');
const { perguntar } = require('./pergunta-segura.cjs');
const { readerScript } = require('./page-reader.cjs');
const debug = require('./debug.cjs');
const { noTamanho } = require('./janela-escondida.cjs');
const janelinhas = require('./janelinhas.cjs'), { recusouEntrada, siteAntes, curto } = janelinhas;

const PARTITION = 'persist:trama-navegador';
const COM_PARTITION = 'persist:trama-conversas';
const LOCAL_PARTITION = 'persist:trama-local'; // as páginas do projeto: Editor de telas, janelas da Frota e a câmera dos retratos
const TABS = 40; // faixa das abas (também a altura dos botões da janela no Windows)
const BAR = 84; // abas + barra de endereço
/** Sem página do site por trás, a pessoa começa pela entrada de verdade do Google, lá fora. */
const ENTRADA_GOOGLE = 'https://drive.google.com/';

function setup({ FILES, getMain, overlay, explain }) {
  let win = null;

  const savePng = (img, title) => {
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}-${String(title || 'captura').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').slice(0, 60)}.png`;
    fs.writeFileSync(path.join(FILES, name), img.toPNG());
    const { width, height } = img.getSize();
    return { file: `trama://arquivos/${encodeURIComponent(name)}`, width, height };
  };
  const normalize = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return 'about:blank';
    if (/^(https?|file|data):/i.test(s) || s === 'about:blank') return s;
    if (/^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:\d+)?(\/.*)?$/.test(s)) return 'http://' + s;
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(s) || /^localhost(:\d+)?/.test(s)) return 'https://' + s;
    return 'https://www.google.com/search?q=' + encodeURIComponent(s);
  };
  /* ---------- Favoritos e histórico (para a barra de endereço sugerir) ---------- */
  const STORE = path.join(path.dirname(FILES), 'navegador.json');
  let store = { favoritos: [], historico: [], telas: {}, complementos: [] };
  try { store = { ...store, ...JSON.parse(fs.readFileSync(STORE, 'utf8')) }; } catch { /* primeira vez */ }
  let saveT = null;
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { fs.writeFileSync(STORE, JSON.stringify(store)); } catch { /* */ } }, 600); };
  const remember = (url, title) => {
    if (!/^https?:/i.test(url)) return;
    const h = store.historico.find((x) => x.url === url);
    if (h) { h.title = title || h.title; h.at = Date.now(); h.n = (h.n || 0) + 1; } else store.historico.push({ url, title: title || '', at: Date.now(), n: 1 });
    store.historico.sort((a, b) => b.at - a.at);
    store.historico = store.historico.slice(0, 500);
    persist();
  };

  const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;
  const hostDe = (u) => { try { return curto(new URL(u).host); } catch { return ''; } };
  const paginaParado = (porta) => `<!doctype html><meta charset="utf-8"><title>Servidor parado (:${porta})</title>
<style>body{margin:0;height:100vh;display:grid;place-items:center;background:#16181d;color:#e6e6e6;font:15px system-ui,sans-serif}
div{max-width:440px;text-align:center;line-height:1.5}b{display:block;font-size:19px;margin-bottom:8px}small{color:#9aa0aa}
i{display:inline-block;width:18px;height:18px;border:2px solid #FF5A36;border-top-color:transparent;border-radius:50%;animation:g 1s linear infinite;margin-bottom:14px}
@keyframes g{to{transform:rotate(360deg)}}</style>
<div><i></i><b>O servidor do projeto está parado (:${porta})</b>
Volte ao quadro do trama e clique em <b style="display:inline;font-size:inherit">Rodar agora</b> (card da Interface) ou em Iniciar no terminal "Rodar o projeto".<br>
<small>Esta página abre sozinha quando o servidor responder.</small></div>`;

  /* ---------- Abas (uma WebContentsView por aba, como no Chrome) ---------- */
  let tabs = [];
  let current = null;
  let top = BAR;
  let right = 0; // painel do Copiloto
  let seq = 0;
  /** Aba esperando o servidor local: a barra mostra o endereço pedido, não a página de aviso (0.29). */
  const urlDe = (t, wc) => { const u = wc.getURL(); return t?.espera && /^data:/i.test(u) ? t.espera : u; };
  const tabInfo = (t) => {
    const wc = t.view.webContents;
    const url = urlDe(t, wc);
    return { id: t.id, url, title: wc.getTitle() || (url === 'about:blank' ? 'Nova aba' : url), favicon: t.favicon || '', loading: wc.isLoading(), audible: wc.isCurrentlyAudible?.() || false };
  };
  const sendState = () => {
    if (!win || win.isDestroyed()) return;
    const t = tabs.find((x) => x.id === current);
    const wc = t?.view.webContents;
    win.webContents.send('nav:state', {
      tabs: tabs.map(tabInfo), current,
      url: wc ? urlDe(t, wc) : '', title: wc ? wc.getTitle() : '',
      back: !!wc && wc.navigationHistory.canGoBack(), forward: !!wc && wc.navigationHistory.canGoForward(), loading: !!wc && wc.isLoading(),
      zoom: wc ? Math.round(wc.getZoomFactor() * 100) : 100,
      starred: !!wc && store.favoritos.some((f) => f.url === wc.getURL()),
      aviso: t?.aviso ?? null,
      favoritos: store.favoritos,
    });
    if (wc) win.setTitle(wc.getTitle() || 'Navegador');
  };
  const layout = () => {
    if (!win) return;
    const [w, h] = win.getContentSize();
    for (const t of tabs) {
      t.view.setBounds({ x: 0, y: top, width: Math.max(200, w - right), height: Math.max(0, h - top) });
      t.view.setVisible(t.id === current);
    }
  };
  const activate = (id) => {
    if (!tabs.some((t) => t.id === id)) return;
    current = id;
    layout();
    const t = tabs.find((x) => x.id === id);
    if (t && win?.isFocused()) t.view.webContents.focus();
    sendState();
    sendCop();
  };
  const active = () => tabs.find((x) => x.id === current)?.view.webContents;

  function newTab(url, { background = false, after } = {}) {
    const view = new WebContentsView({ webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true } });
    const t = { id: ++seq, view, favicon: '' };
    const i = after != null ? tabs.findIndex((x) => x.id === after) : -1;
    if (i >= 0) tabs.splice(i + 1, 0, t); else tabs.push(t);
    win.contentView.addChildView(view);
    const wc = view.webContents;
    // O que a barra avisa sobre esta aba: o Google recusou a entrada, ou uma janela que pede a palavra da pessoa. Vale até a página mudar.
    const avisa = (aviso) => { t.aviso = aviso; sendState(); };
    const recusa = (u) => { if (!recusouEntrada(u)) return null; const antes = siteAntes(wc); return { tipo: 'recusa', site: !!antes, volta: !!antes }; };
    wc.on('did-navigate', (_e, u) => { t.aviso = recusa(u); });
    // o Google às vezes chega à recusa sem recarregar a página
    wc.on('did-navigate-in-page', (_e, u, principal) => { if (principal && (recusouEntrada(u) || t.aviso?.tipo === 'recusa')) t.aviso = recusa(u); });
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-start-loading', 'did-stop-loading', 'audio-state-changed']) wc.on(ev, sendState);
    wc.on('did-navigate', (_e, u) => remember(u, wc.getTitle()));
    wc.on('page-title-updated', (_e, title) => remember(wc.getURL(), title));
    wc.on('page-favicon-updated', (_e, icons) => { t.favicon = (icons || []).find((u) => /^(https?|data):/i.test(u)) || ''; sendState(); });
    wc.on('found-in-page', (_e, r) => { if (t.id === current) win?.webContents.send('nav:found', { n: r.activeMatchOrdinal, total: r.matches }); });
    wc.on('zoom-changed', (_e, dir) => { wc.setZoomFactor(Math.min(3, Math.max(0.3, wc.getZoomFactor() + (dir === 'in' ? 0.1 : -0.1)))); sendState(); });
    // Janelinhas ("Entrar com…") abrem de verdade, ligadas à página. Links que abririam outra aba abrem numa aba nova, ao lado.
    janelinhas.ligar(wc, { mae: () => win, link: (u, jeito) => newTab(u, { background: jeito === 'background-tab', after: t.id }), barra: win.webContents, guardou: (u, tipo = 'janela') => avisa({ tipo, host: hostDe(u) }), abriu: () => { if (t.aviso?.tipo === 'janela') avisa(null); }, recusou: () => avisa({ tipo: 'recusa', site: true, volta: false }), segurou: (repete) => avisa({ tipo: 'segura', repete }) });
    wc.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && shortcut(input)) e.preventDefault(); });
    wc.on('context-menu', (_e, p) => contextMenu(t, p));
    t.cop = { itens: [], sel: -1, tela: '', resumo: '', chave: '' };
    wc.on('console-message', (ev, _lvl, msg2) => {
      const msg = typeof ev?.message === 'string' ? ev.message : String(msg2 || '');
      if (msg.startsWith('__trama_clique__')) { try { onPageClick(t, JSON.parse(msg.slice(16))); } catch { /* */ } }
    });
    // Página nova: a camada some com ela. Se o Copiloto já conhece esta tela, explica de novo sozinho.
    wc.on('did-finish-load', () => afterLoad(t));
    wc.on('did-navigate-in-page', () => afterLoad(t));
    // Servidor do projeto parado (localhost recusou): em vez da página branca, um aviso que tenta de novo sozinho (0.29).
    wc.on('did-fail-load', (_e, code, _desc, url, principal) => {
      if (!principal || code === -3 || !LOCAL.test(String(url))) return;
      let porta = 80; try { porta = Number(new URL(url).port) || 80; } catch { /* */ }
      t.espera = url;
      wc.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(paginaParado(porta))).catch(() => {});
      clearInterval(t.esperaT);
      t.esperaT = setInterval(async () => {
        if (wc.isDestroyed() || !/^data:/i.test(wc.getURL()) || t.espera !== url) { clearInterval(t.esperaT); return; }
        if (await require('./rodar.cjs').portaAberta(porta).catch(() => false)) { clearInterval(t.esperaT); t.espera = ''; wc.loadURL(url).catch(() => {}); }
      }, 2000);
    });
    wc.on('destroyed', () => clearInterval(t.esperaT));
    layout();
    if (!background) activate(t.id); else { view.setVisible(false); sendState(); }
    wc.loadURL(normalize(url || 'https://www.google.com')).catch(() => {});
    return t;
  }
  function closeTab(id) {
    const i = tabs.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [t] = tabs.splice(i, 1);
    win?.contentView.removeChildView(t.view);
    t.view.webContents.close();
    if (!tabs.length) { win?.close(); return; }
    if (current === id) activate(tabs[Math.min(i, tabs.length - 1)].id); else sendState();
  }

  const zoomBy = (d) => { const wc = active(); if (!wc) return; wc.setZoomFactor(d === 0 ? 1 : Math.min(3, Math.max(0.3, Math.round((wc.getZoomFactor() + d) * 10) / 10))); sendState(); };
  /** Atalhos do Chrome, que funcionam com o foco na página ou na barra. */
  function shortcut(k) {
    const mod = k.control || k.meta;
    const key = String(k.key || '').toLowerCase();
    const wc = active();
    if (mod && key === 't') { newTab('https://www.google.com'); win.webContents.focus(); win.webContents.send('nav:focus-url'); return true; }
    if (mod && key === 'w') { closeTab(current); return true; }
    if (mod && key === 'l') { win.webContents.focus(); win.webContents.send('nav:focus-url'); return true; }
    if (mod && key === 'f') { win.webContents.focus(); win.webContents.send('nav:find'); return true; }
    if (mod && key === 'tab') { const i = tabs.findIndex((x) => x.id === current); activate(tabs[(i + (k.shift ? tabs.length - 1 : 1)) % tabs.length].id); return true; }
    if (mod && /^[1-9]$/.test(key)) { const t = key === '9' ? tabs[tabs.length - 1] : tabs[Number(key) - 1]; if (t) activate(t.id); return true; }
    if ((mod && key === 'r') || key === 'f5') { if (k.shift) wc?.reloadIgnoringCache(); else wc?.reload(); return true; }
    if (key === 'f12' || (mod && k.shift && key === 'i')) { wc?.toggleDevTools(); return true; }
    if (k.alt && key === 'arrowleft') { wc?.navigationHistory.goBack(); return true; }
    if (k.alt && key === 'arrowright') { wc?.navigationHistory.goForward(); return true; }
    if (mod && (key === '=' || key === '+')) { zoomBy(0.1); return true; }
    if (mod && key === '-') { zoomBy(-0.1); return true; }
    if (mod && key === '0') { zoomBy(0); return true; }
    if (mod && key === 'd') { toggleStar(); return true; }
    if (mod && key === 'e') { win.webContents.send('cop:toggle'); return true; }
    if (key === 'escape' && wc?.isLoading()) { wc.stop(); return false; }
    return false;
  }
  function toggleStar() {
    const wc = active();
    if (!wc) return;
    const url = wc.getURL();
    if (!/^https?:/i.test(url)) return;
    const i = store.favoritos.findIndex((f) => f.url === url);
    if (i >= 0) store.favoritos.splice(i, 1); else store.favoritos.push({ url, title: wc.getTitle() || url });
    persist();
    sendState();
  }
  function contextMenu(t, p) {
    const wc = t.view.webContents;
    const items = [];
    if (p.linkURL && /^https?:/i.test(p.linkURL)) {
      items.push({ label: 'Abrir link em nova aba', click: () => newTab(p.linkURL, { background: true, after: t.id }) });
      items.push({ label: 'Copiar endereço do link', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    }
    if (p.selectionText) items.push({ label: 'Copiar', role: 'copy' }, { label: `Pesquisar "${p.selectionText.slice(0, 24)}" no Google`, click: () => newTab('https://www.google.com/search?q=' + encodeURIComponent(p.selectionText), { after: t.id }) });
    if (p.isEditable) items.push({ label: 'Recortar', role: 'cut' }, { label: 'Copiar', role: 'copy' }, { label: 'Colar', role: 'paste' }, { label: 'Selecionar tudo', role: 'selectAll' });
    if (items.length) items.push({ type: 'separator' });
    items.push(
      { label: 'Voltar', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Avançar', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Recarregar', click: () => wc.reload() },
      { type: 'separator' },
      { label: 'Copiloto: explicar esta tela', click: () => { cop.aberto = true; win.webContents.send('cop:open'); copExplain(t); } },
      { label: 'Capturar para o canvas', click: () => capture('visible') },
      { label: 'Enviar como tela ao vivo', click: () => sendLive([t]) },
      { type: 'separator' },
      { label: 'Inspecionar', click: () => wc.inspectElement(p.x, p.y) },
    );
    Menu.buildFromTemplate(items).popup({ window: win });
  }

  async function capture(mode) {
    const t = tabs.find((x) => x.id === current);
    if (!t) return null;
    const wc = t.view.webContents;
    let img;
    if (mode === 'full') {
      // Página inteira: mede a altura e aumenta a área visível por um instante.
      const h = await wc.executeJavaScript('Math.min(document.documentElement.scrollHeight, 12000)').catch(() => 0);
      const b = t.view.getBounds();
      if (h > b.height) {
        t.view.setBounds({ ...b, height: h });
        await new Promise((r) => setTimeout(r, 350));
        img = await wc.capturePage({ x: 0, y: 0, width: b.width, height: h });
        layout();
      }
    }
    if (!img) img = await wc.capturePage();
    const shot = { ...savePng(img, wc.getTitle()), title: wc.getTitle() || wc.getURL(), url: wc.getURL() };
    const main = getMain();
    if (main && !main.isDestroyed()) main.webContents.send('browser:captured', shot);
    return shot;
  }
  /** Manda abas para o canvas como uma tela ao vivo (cada aba vira uma mini aba, com miniatura). */
  async function sendLive(list) {
    const out = [];
    for (const t of list) {
      const wc = t.view.webContents;
      const url = wc.getURL();
      if (!/^https?:/i.test(url)) continue;
      let shot = {};
      try {
        if (t.id !== current) { t.view.setVisible(true); await new Promise((r) => setTimeout(r, 120)); }
        shot = savePng((await wc.capturePage()).resize({ width: 1280, quality: 'good' }), wc.getTitle());
      } catch { /* sem miniatura */ } finally { if (t.id !== current) t.view.setVisible(false); }
      // O que o Copiloto já explicou nesta aba vai junto, como explicações da tela ao vivo.
      const notes = (t.cop?.itens || []).map((i) => ({ title: i.titulo, text: i.texto, target: i.alvo }));
      out.push({ url, title: wc.getTitle() || url, ...shot, ...(notes.length ? { notes } : {}) });
    }
    const main = getMain();
    if (out.length && main && !main.isDestroyed()) { main.webContents.send('browser:live', out); main.show(); main.focus(); }
    return out.length;
  }

  /* ---------- Copiloto no navegador (fusão com o bot de explicar telas) ---------- */
  const WORLD = 1999;
  const iso = (wc, opts) => wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: readerScript(opts) }], true);
  /** Mesma tela = mesmo endereço sem consulta e sem números de registro (ids) no caminho. */
  const screenKey = (u) => {
    try {
      const x = new URL(u);
      const clean = (p) => p.replace(/\/\d+(?=\/|$)/g, '/:id').replace(/\/[0-9a-f-]{16,}(?=\/|$)/gi, '/:id').replace(/\/$/, '');
      return (x.origin + clean(x.pathname) + clean(x.hash.split('?')[0])).toLowerCase();
    } catch { return u; }
  };
  let cop = { aberto: false, clique: true, gravando: false, passos: [], ocupado: false, erro: '' };
  const tabOf = () => tabs.find((x) => x.id === current);
  const sendCop = () => {
    if (!win || win.isDestroyed()) return;
    const t = tabOf();
    win.webContents.send('cop:state', {
      ...cop, passos: cop.passos.map(({ titulo, texto, url, tela }) => ({ titulo, texto, url, tela })),
      itens: t?.cop.itens || [], sel: t?.cop.sel ?? -1, tela: t?.cop.tela || '', resumo: t?.cop.resumo || '', conhecida: !!(t && store.telas[screenKey(t.view.webContents.getURL())]),
      telas: Object.keys(store.telas).length,
    });
  };
  const paint = async (t) => {
    const wc = t.view.webContents;
    try {
      if (cop.aberto && t.cop.itens.length) await iso(wc, { camada: 'mostrar', itens: t.cop.itens, sel: t.cop.sel });
      else await iso(wc, { camada: 'limpar' });
      await iso(wc, { camada: 'clique', ligado: cop.aberto && (cop.clique || cop.gravando) });
    } catch { /* página trocando */ }
  };
  function afterLoad(t) {
    const key = screenKey(t.view.webContents.getURL());
    if (key !== t.cop.chave) {
      const k = store.telas[key];
      t.cop = k ? { itens: k.itens, sel: -1, tela: k.tela, resumo: k.resumo, chave: key } : { itens: [], sel: -1, tela: '', resumo: '', chave: key };
    }
    paint(t);
    if (t.id === current) sendCop();
  }
  const generic = (it) => ({
    botao: 'Botão: executa uma ação nesta tela.', link: 'Link: leva para outra página ou seção.', aba: 'Aba: troca o conteúdo mostrado.',
    filtro: 'Filtro: restringe o que aparece na lista.', campo: 'Campo para preencher ou escolher.', opcao: 'Opção que liga ou desliga algo.',
    indicador: 'Indicador com um número ou situação importante.', secao: 'Bloco da tela com informações relacionadas.',
  }[it.tipo] || 'Elemento da tela.') + (it.valor ? ` Valor atual: ${it.valor}.` : '');
  async function copExplain(t, { pergunta, semIa } = {}) {
    const wc = t.view.webContents;
    cop.ocupado = true; cop.erro = ''; sendCop();
    try {
      const page = await iso(wc, { limite: 120, texto: 3000 });
      let r;
      if (semIa) {
        const itens = (page.itens || []).filter((i) => i.tipo !== 'secao' || i.rotulo.length < 40).slice(0, 24);
        r = { tela: page.titulo, resumo: `Mapa de ${itens.length} elementos desta tela. Use "Explicar com IA" para explicações completas.`, itens: itens.map((i) => ({ alvo: i.rotulo, titulo: i.rotulo, texto: generic(i) })) };
      } else {
        if (!explain) throw new Error('IA indisponível.');
        r = await explain(page, pergunta);
      }
      const key = screenKey(wc.getURL());
      t.cop = { itens: r.itens, sel: r.itens.length ? 0 : -1, tela: r.tela, resumo: r.resumo, chave: key };
      if (!pergunta) { store.telas[key] = { tela: r.tela, resumo: r.resumo, itens: r.itens, url: wc.getURL(), at: Date.now() }; persist(); }
      await paint(t);
    } catch (err) {
      cop.erro = String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    } finally { cop.ocupado = false; sendCop(); }
  }
  async function onPageClick(t, c) {
    if (t.id !== current) return;
    const nome = String(c.rotulo || '').toLowerCase();
    const i = t.cop.itens.findIndex((x) => x.alvo.toLowerCase() === nome || nome.startsWith(x.alvo.toLowerCase()));
    if (cop.clique && i >= 0) { t.cop.sel = i; paint(t); }
    if (cop.gravando) {
      const wc = t.view.webContents;
      let file = '';
      try { file = savePng((await wc.capturePage()).resize({ width: 1280, quality: 'good' }), wc.getTitle()).file; } catch { /* */ }
      const exp = i >= 0 ? t.cop.itens[i] : null;
      cop.passos.push({
        titulo: exp?.titulo || c.rotulo, texto: exp?.texto || `Clique em "${c.rotulo}".`, alvo: c.rotulo,
        url: c.url, tela: c.titulo || wc.getTitle(), file,
        x: +((c.x + c.w / 2) / Math.max(1, c.largura)).toFixed(4), y: +((c.y + c.h / 2) / Math.max(1, c.altura)).toFixed(4),
      });
    }
    win?.webContents.send('cop:clicked', { rotulo: c.rotulo, tipo: c.tipo, explicacao: i >= 0 ? t.cop.itens[i] : null, indice: i });
    sendCop();
  }
  /** Passos gravados → tela ao vivo no canvas: uma mini aba por tela visitada, um ponto por clique. */
  function sendSteps() {
    const groups = [];
    for (const p of cop.passos) {
      const k = screenKey(p.url);
      let g = groups[groups.length - 1];
      if (!g || g.k !== k) { g = { k, url: p.url, title: p.tela, file: p.file, notes: [] }; groups.push(g); }
      g.notes.push({ title: p.titulo, text: p.texto, target: p.alvo, x: p.x, y: p.y });
    }
    const main = getMain();
    if (!groups.length || !main || main.isDestroyed()) return 0;
    main.webContents.send('browser:live', groups.map(({ url, title, file, notes }) => ({ url, title, file, notes })));
    main.show(); main.focus();
    return groups.length;
  }

  /* ---------- Sessão: parece um Chrome comum (logins do Google) e carrega complementos ---------- */
  let sesReady = false;
  function ensureSession() {
    if (sesReady) return;
    sesReady = true;
    const ses = session.fromPartition(PARTITION);
    require('./identity.cjs').apply(ses);
    require('./identity.cjs').apply(session.fromPartition(COM_PARTITION));
    for (const dir of store.complementos) loadExt(dir).catch(() => {});
  }
  const exts = () => session.fromPartition(PARTITION).extensions || session.fromPartition(PARTITION);
  const loadExt = (dir) => exts().loadExtension(dir, { allowFileAccess: false });
  async function addExtension() {
    const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta do complemento (descompactado, com manifest.json)', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return;
    const dir = r.filePaths[0];
    try {
      const ext = await loadExt(dir);
      if (!store.complementos.includes(dir)) store.complementos.push(dir);
      persist();
      perguntar({ aviso: true, icone: 'globe', titulo: `Complemento “${ext.name}” ativado.`, detalhe: 'Ele vale para todas as abas do navegador do trama.' }, win);
    } catch (err) {
      perguntar({ aviso: true, perigo: true, titulo: 'Não deu para ativar este complemento.', detalhe: String(err?.message || err) }, win);
    }
  }
  function removeExtension(dir) {
    const e = exts().getAllExtensions().find((x) => x.path === dir);
    if (e) exts().removeExtension(e.id);
    store.complementos = store.complementos.filter((d) => d !== dir);
    persist();
  }

  function open(url) {
    ensureSession();
    if (win && !win.isDestroyed()) {
      if (url) newTab(url);
      win.show();
      win.focus();
      return;
    }
    const main = getMain();
    const dark = main ? ['#0A0A0A', '#000000'].includes(String(main.getBackgroundColor?.()).toUpperCase()) : false;
    win = new BrowserWindow({
      width: 1280,
      height: 860,
      minWidth: 640,
      minHeight: 420,
      title: 'Navegador',
      backgroundColor: dark ? '#000000' : '#E7E7E9',
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 14, y: 13 } } : { titleBarOverlay: { ...overlay(dark), height: TABS } }),
      webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'browser-preload.cjs') },
    });
    win.loadFile(path.join(__dirname, 'browser.html'), { query: { theme: dark ? 'dark' : 'light', os: process.platform } });
    win.on('resize', layout);
    win.webContents.on('did-finish-load', sendState);
    win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && shortcut(input)) e.preventDefault(); });
    win.on('closed', () => {
      for (const t of tabs) { try { t.view.webContents.close(); } catch { /* */ } }
      tabs = []; current = null; win = null; right = 0; cop.aberto = false;
    });
    top = BAR;
    newTab(url || 'https://www.google.com');
  }

  ipcMain.handle('browser:open', (_e, url) => open(url));
  // "Abrir no Chrome": entrega o link ao navegador padrão do computador (só https).
  ipcMain.handle('browser:external', (e, url) => {
    if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    const u = String(url || '');
    if (!/^https:\/\//i.test(u)) throw new Error('Só links https.');
    return shell.openExternal(u);
  });

  /** Leva a página para o navegador do computador. Da recusa do Google não se leva o endereço dela: vai o site de antes, ou a entrada de verdade. */
  const paraFora = (wc) => { const u = wc?.getURL() ?? '', qual = recusouEntrada(u) ? siteAntes(wc)?.url ?? ENTRADA_GOOGLE : u; if (/^https?:/.test(qual)) void shell.openExternal(qual); };
  /** Sai da entrada do Google e volta para a página do site, na mesma história de navegação. */
  const voltarAoSite = (wc) => { const s = wc && siteAntes(wc); if (s && !s.aqui) wc.navigationHistory.goToIndex(s.i); };

  // Barra do navegador (só a janela do navegador fala por estes canais)
  const fromBar = (e) => !!win && e.sender === win.webContents;
  ipcMain.on('nav:go', (e, url) => { if (fromBar(e)) active()?.loadURL(normalize(url)).catch(() => {}); });
  ipcMain.on('nav:back', (e) => { if (fromBar(e)) active()?.navigationHistory.goBack(); });
  ipcMain.on('nav:forward', (e) => { if (fromBar(e)) active()?.navigationHistory.goForward(); });
  ipcMain.on('nav:reload', (e) => { if (fromBar(e)) { const wc = active(); if (wc?.isLoading()) wc.stop(); else wc?.reload(); } });
  ipcMain.on('nav:external', (e) => {
    if (fromBar(e)) paraFora(active());
  });
  ipcMain.on('nav:site', (e) => { if (fromBar(e)) voltarAoSite(active()); });
  ipcMain.on('nav:aviso', (e, abre) => {
    const t = fromBar(e) && tabs.find((x) => x.id === current); if (!t) return;
    t.aviso = null; sendState(); if (abre) void janelinhas.abrirGuardada(t.view.webContents).catch(() => {});
  });
  ipcMain.on('nav:new', (e, url) => { if (fromBar(e)) newTab(url ? normalize(url) : 'https://www.google.com'); });
  ipcMain.on('nav:close', (e, id) => { if (fromBar(e)) closeTab(Number(id)); });
  ipcMain.on('nav:activate', (e, id) => { if (fromBar(e)) activate(Number(id)); });
  ipcMain.on('nav:move', (e, id, to) => {
    if (!fromBar(e)) return;
    const i = tabs.findIndex((x) => x.id === Number(id));
    if (i < 0) return;
    const [t] = tabs.splice(i, 1);
    tabs.splice(Math.max(0, Math.min(tabs.length, Number(to))), 0, t);
    sendState();
  });
  ipcMain.on('nav:find', (e, text, opts) => {
    if (!fromBar(e)) return;
    const wc = active();
    if (!wc) return;
    if (!text) { wc.stopFindInPage('clearSelection'); win.webContents.send('nav:found', { n: 0, total: 0 }); return; }
    wc.findInPage(String(text), { forward: !opts?.back, findNext: !!opts?.next });
  });
  ipcMain.on('nav:find-stop', (e) => { if (fromBar(e)) active()?.stopFindInPage('keepSelection'); });
  ipcMain.on('nav:zoom', (e, d) => { if (fromBar(e)) zoomBy(Number(d) || 0); });
  ipcMain.on('nav:star', (e) => { if (fromBar(e)) toggleStar(); });
  ipcMain.on('nav:unstar', (e, url) => { if (!fromBar(e)) return; store.favoritos = store.favoritos.filter((f) => f.url !== url); persist(); sendState(); });
  ipcMain.on('nav:devtools', (e) => { if (fromBar(e)) active()?.toggleDevTools(); });
  ipcMain.on('nav:height', (e, h) => { if (fromBar(e)) { top = Math.max(40, Math.min(200, Number(h) || BAR)); layout(); } });
  ipcMain.on('nav:right', (e, w) => { if (fromBar(e)) { right = Math.max(0, Math.min(640, Number(w) || 0)); layout(); } });
  ipcMain.on('nav:tab-menu', (e, id) => {
    if (!fromBar(e)) return;
    const t = tabs.find((x) => x.id === Number(id));
    if (!t) return;
    Menu.buildFromTemplate([
      { label: 'Nova aba à direita', click: () => newTab('https://www.google.com', { after: t.id }) },
      { label: 'Recarregar', click: () => t.view.webContents.reload() },
      { label: 'Duplicar', click: () => newTab(t.view.webContents.getURL(), { after: t.id }) },
      { type: 'separator' },
      { label: 'Enviar esta aba como tela ao vivo', click: () => sendLive([t]) },
      { type: 'separator' },
      { label: 'Fechar aba', click: () => closeTab(t.id) },
      { label: 'Fechar outras abas', enabled: tabs.length > 1, click: () => tabs.filter((x) => x.id !== t.id).forEach((x) => closeTab(x.id)) },
    ]).popup({ window: win });
  });
  ipcMain.on('nav:menu', (e, x, y) => {
    if (!fromBar(e)) return;
    const wc = active();
    Menu.buildFromTemplate([
      { label: 'Nova aba', accelerator: 'CmdOrCtrl+T', click: () => newTab('https://www.google.com') },
      { label: 'Enviar todas as abas como tela ao vivo', click: () => sendLive(tabs) },
      { label: 'Capturar a página inteira', click: () => capture('full') },
      { type: 'separator' },
      { label: 'Diminuir zoom', accelerator: 'CmdOrCtrl+-', click: () => zoomBy(-0.1) },
      { label: `Zoom: ${wc ? Math.round(wc.getZoomFactor() * 100) : 100}% (restaurar)`, accelerator: 'CmdOrCtrl+0', click: () => zoomBy(0) },
      { label: 'Aumentar zoom', accelerator: 'CmdOrCtrl+=', click: () => zoomBy(0.1) },
      { type: 'separator' },
      { label: 'Localizar na página…', accelerator: 'CmdOrCtrl+F', click: () => win.webContents.send('nav:find') },
      { label: 'Adicionar aos favoritos', accelerator: 'CmdOrCtrl+D', click: () => toggleStar() },
      { label: 'Ferramentas do desenvolvedor', accelerator: 'F12', click: () => wc?.toggleDevTools() },
      { label: 'Abrir no navegador do computador', click: () => paraFora(wc) },
      { type: 'separator' },
      { label: 'Complementos', submenu: [
        { label: 'Adicionar complemento (pasta descompactada)…', click: () => addExtension() },
        ...(store.complementos.length ? [{ type: 'separator' }] : []),
        ...store.complementos.map((d) => ({ label: `Remover ${path.basename(d)}`, click: () => removeExtension(d) })),
      ] },
      { label: 'Limpar histórico de endereços', click: () => { store.historico = []; persist(); } },
      { label: `Esquecer explicações salvas (${Object.keys(store.telas).length} telas)`, enabled: Object.keys(store.telas).length > 0, click: () => { store.telas = {}; persist(); tabs.forEach((t) => { t.cop = { itens: [], sel: -1, tela: '', resumo: '', chave: '' }; paint(t); }); sendCop(); } },
    ]).popup({ window: win, x: Math.round(Number(x) || 0), y: Math.round(Number(y) || 0) });
  });
  ipcMain.handle('nav:suggest', (e, text) => {
    if (!fromBar(e)) return [];
    const q = String(text || '').toLowerCase().trim();
    if (!q) return store.favoritos.slice(0, 8).map((f) => ({ ...f, fav: true }));
    const hit = (x) => x.url.toLowerCase().includes(q) || (x.title || '').toLowerCase().includes(q);
    const fav = store.favoritos.filter(hit).map((f) => ({ ...f, fav: true }));
    const hist = store.historico.filter((h) => hit(h) && !fav.some((f) => f.url === h.url)).sort((a, b) => (b.n || 0) - (a.n || 0) || b.at - a.at);
    return [...fav, ...hist].slice(0, 8).map(({ url, title, fav: f }) => ({ url, title, fav: !!f }));
  });
  ipcMain.handle('nav:capture', (e, mode) => (fromBar(e) ? capture(mode) : null));
  ipcMain.on('cop:open', (e, on) => { if (!fromBar(e)) return; cop.aberto = !!on; tabs.forEach((t) => paint(t)); sendCop(); });
  ipcMain.handle('cop:explain', (e, opts) => { const t = tabOf(); if (fromBar(e) && t) return copExplain(t, opts || {}); return null; });
  ipcMain.on('cop:select', (e, i) => { const t = tabOf(); if (!fromBar(e) || !t) return; t.cop.sel = Math.max(-1, Math.min(t.cop.itens.length - 1, Number(i))); paint(t); sendCop(); });
  ipcMain.on('cop:clear', (e) => { const t = tabOf(); if (!fromBar(e) || !t) return; delete store.telas[t.cop.chave]; persist(); t.cop = { itens: [], sel: -1, tela: '', resumo: '', chave: t.cop.chave }; paint(t); sendCop(); });
  ipcMain.on('cop:click', (e, on) => { if (!fromBar(e)) return; cop.clique = !!on; tabs.forEach((t) => paint(t)); sendCop(); });
  ipcMain.on('cop:record', (e, on) => { if (!fromBar(e)) return; cop.gravando = !!on; tabs.forEach((t) => paint(t)); sendCop(); });
  ipcMain.on('cop:steps-clear', (e) => { if (!fromBar(e)) return; cop.passos = []; sendCop(); });
  ipcMain.on('cop:step-remove', (e, i) => { if (!fromBar(e)) return; cop.passos.splice(Number(i), 1); sendCop(); });
  ipcMain.handle('cop:send', (e) => (fromBar(e) ? sendSteps() : 0));
  ipcMain.handle('nav:live', (e, all) => (fromBar(e) ? sendLive(all ? tabs : tabs.filter((x) => x.id === current)) : 0));

  /** Página lida às escondidas não abre nada na tela da pessoa. */
  const semJanelas = (w) => w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Captura sem mostrar janela (usada pela IA). Usa o mesmo login do navegador interno.
  ipcMain.handle('browser:capture', async (_e, { url, width = 1280 }) => {
    const w = Math.min(Math.max(Number(width) || 1280, 360), 2560);
    ensureSession();
    const hidden = noTamanho(new BrowserWindow({ show: false, width: w, height: 860, useContentSize: true, webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true, offscreen: false } }), w, 860); semJanelas(hidden);
    try {
      await Promise.race([
        hidden.loadURL(normalize(url)),
        new Promise((_, rej) => setTimeout(() => rej(new Error('A página demorou demais para abrir.')), 30000)),
      ]);
      await new Promise((r) => setTimeout(r, 1500));
      const img = await hidden.webContents.capturePage();
      return { ...savePng(img, hidden.webContents.getTitle()), title: hidden.webContents.getTitle() };
    } finally {
      hidden.destroy();
    }
  });

  /* ---------- Telas ao vivo: páginas embutidas no canvas (<webview>) ---------- */
  // Só as páginas embutidas na janela principal podem ser lidas, capturadas ou controladas.
  const guests = new Set();
  function guardWebviews(win) {
    win.webContents.on('will-attach-webview', (e, prefs, params) => {
      ensureSession();
      delete prefs.preload;
      prefs.nodeIntegration = false;
      prefs.nodeIntegrationInSubFrames = false;
      prefs.contextIsolation = true;
      prefs.sandbox = true;
      prefs.webSecurity = true;
      // Sem isto a página de dentro não abre nada: nem a janelinha de "Entrar com…", nem link que pede outra aba. Quem decide é o trama, logo abaixo.
      prefs.disablePopups = false;
      // Só estas sessões: a do navegador, a isolada das conversas, a das páginas do projeto e a de cada sistema do Debug, que ele
      // mesmo preparou. Qualquer outra vira a do navegador.
      // Quem vale é `prefs.partition`: o Electron lê o pedido antes deste aviso, e mudar só `params.partition` não troca a sessão.
      const sessao = params.partition === COM_PARTITION || params.partition === LOCAL_PARTITION || debug.daEntrada(params.partition) ? params.partition : PARTITION;
      params.partition = sessao; prefs.partition = sessao;
      // Nas conversas, a ponte de avisos (só repassa os avisos que o próprio site mostraria).
      if (sessao === COM_PARTITION) prefs.preload = path.join(__dirname, 'com-preload.cjs');
      if (params.src && !/^(https?|about|data):/i.test(params.src)) e.preventDefault();
    });
    win.webContents.on('did-attach-webview', (_e, wc) => {
      guests.add(wc.id);
      wc.once('destroyed', () => guests.delete(wc.id));
      const { id } = wc, conta = (tipo, mais) => { if (!win.isDestroyed()) win.webContents.send('browser:pagina', { id, tipo, ...mais }); };
      const contar = { guardou: (url, tipo = 'janela') => conta(tipo, { host: hostDe(url) }), abriu: () => conta('abriu'), recusou: () => conta('recusa', { site: true, volta: false }), segurou: (repete) => conta('segura', { repete }) };
      const isCom = wc.session === session.fromPartition(COM_PARTITION), isLocal = wc.session === session.fromPartition(LOCAL_PARTITION);
      /**
       * Link que pede outra aba. Na conversa: o do mesmo serviço abre em outra janela, com a mesma conta, e o de fora no navegador do
       * trama, para ninguém sair da conversa. Na tela do projeto: o do projeto abre ali, e o de fora no navegador do trama. No resto,
       * quem mostra a página decide.
       */
      const link = (url) => {
        const parte = (u) => { try { const x = new URL(u); return isCom ? x.hostname.split('.').slice(-2).join('.') : x.origin; } catch { return u; } }, mesmo = parte(url) === parte(wc.getURL());
        if (isCom && mesmo) return 'janela';
        if (isLocal && mesmo) void wc.loadURL(url).catch(() => {}); else if (isCom || isLocal) open(url); else conta('link', { url });
      };
      // Na entrada de um sistema do Debug, a janelinha segue a regra de lá: só endereço protegido, ou deste computador.
      if (debug.paginaDeEntrada(wc)) debug.janelaDeEntrada(wc, win, contar); else janelinhas.ligar(wc, { mae: () => win, link, fora: isCom ? link : open, ...contar });
      const olha = (u) => { const nao = recusouEntrada(u), antes = nao ? siteAntes(wc) : null; conta(nao ? 'recusa' : 'mudou', { site: !!antes, volta: !!antes }); return nao; }; let recusada = false;
      wc.on('did-navigate', (_e2, u) => { recusada = olha(u); });
      // o Google às vezes chega à recusa sem recarregar a página
      wc.on('did-navigate-in-page', (_e2, u, principal) => { if (principal && (recusada || recusouEntrada(u))) recusada = olha(u); });
      wc.once('destroyed', () => conta('mudou'));
      wc.on('will-navigate', (ev, url) => { if (!/^(https?|about|data):/i.test(url)) ev.preventDefault(); });
    });
  }
  const guest = (id, e) => {
    if (e && e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    if (!guests.has(Number(id))) throw new Error('Página não encontrada.');
    const wc = webContents.fromId(Number(id));
    if (!wc || wc.isDestroyed()) throw new Error('Página fechada.');
    return wc;
  };
  /** O que a pessoa escolheu na faixa que aparece sobre a página de dentro. */
  ipcMain.handle('browser:pagina', async (e, id, acao) => {
    const wc = guest(id, e);
    if (acao === 'fora') paraFora(wc); else if (acao === 'voltar') voltarAoSite(wc); else if (acao === 'abrir') return janelinhas.abrirGuardada(wc);
    return true;
  });
  const run = (wc, opts) => wc.executeJavaScript(readerScript(opts), true);
  ipcMain.handle('live:read', (e, id, opts) => run(guest(id, e), { limite: 120, ...(opts || {}) }));
  ipcMain.handle('live:find', (e, id, alvos) => run(guest(id, e), { alvos: (alvos || []).map(String).slice(0, 60) }));
  ipcMain.handle('live:check', (e, id, alvos) => run(guest(id, e), { conferir: (alvos || []).map(String).slice(0, 80) }));
  // Treinamento: o clique da pessoa no lugar certo é repassado para a página (o trama fica no meio para conferir).
  ipcMain.handle('live:click', (e, id, x, y) => {
    const wc = guest(id, e);
    const px = Math.round(Number(x)), py = Math.round(Number(y));
    if (!Number.isFinite(px) || !Number.isFinite(py) || px < 0 || py < 0 || px > 20000 || py > 20000) throw new Error('Ponto inválido.');
    wc.focus();
    wc.sendInputEvent({ type: 'mouseMove', x: px, y: py });
    wc.sendInputEvent({ type: 'mouseDown', x: px, y: py, button: 'left', clickCount: 1 });
    wc.sendInputEvent({ type: 'mouseUp', x: px, y: py, button: 'left', clickCount: 1 });
    return true;
  });
  /* ---------- Mapa do sistema: lê a página inteira e fotografa de cima a baixo. Só leitura: nada é clicado. ---------- */
  const PERIGO = /(sair|logout|log[-_]?out|sign[-_]?out|deslogar|encerrar|excluir|apagar|deletar|delete|remover|remove|destroy|cancelar|desativar|revogar|revoke|download|baixar|exportar|export|imprimir|print|unsubscribe)/i;
  const mesmaOrigem = (a, b) => { try { return new URL(a).origin === new URL(b).origin; } catch { return false; } };
  // Foto da página inteira: rola, fotografa cada trecho e costura numa imagem só, sobre fundo branco.
  // O que é fixo na tela (menu lateral, topo, rodapé, botões flutuantes) aparece só no primeiro trecho, para não se repetir;
  // tudo é devolvido como estava no fim. Nada é clicado.
  const ESCONDE = `(() => { let n = 0; for (const el of document.querySelectorAll('body *')) { const st = getComputedStyle(el); if (st.position !== 'fixed' && st.position !== 'sticky') continue; const r = el.getBoundingClientRect(); if (r.height < 2 || (st.position === 'sticky' && r.height >= innerHeight * 0.6)) continue; el.setAttribute('data-trama-foto', el.style.visibility || ''); el.style.visibility = 'hidden'; n += 1; } return n; })()`;
  const MOSTRA = `(() => { for (const el of document.querySelectorAll('[data-trama-foto]')) { el.style.visibility = el.getAttribute('data-trama-foto'); el.removeAttribute('data-trama-foto'); } })()`;
  async function lerEFotografar(wc) {
    // sem a barra de rolagem na foto (e as posições são lidas já sem ela)
    const semBarra = await wc.insertCSS('::-webkit-scrollbar{display:none!important}').catch(() => null);
    await new Promise((r) => setTimeout(r, 120));
    const l = await run(wc, { mapa: true, limite: 260 });
    l.docHOriginal = l.docH;
    const vw = Math.max(1, Math.round(l.largura)), vh = Math.max(1, Math.round(l.altura));
    const total = Math.min(7000, Math.max(vh, Math.round(l.docH) || vh));
    const outW = Math.min(1280, vw), k = outW / vw;
    const [sx, sy] = await wc.executeJavaScript('[scrollX, scrollY]', true);
    const faixas = [];
    try {
      for (let y = 0, i = 0; y < total && i < 12; y += vh, i += 1) {
        const topo = Math.max(0, Math.min(y, total - vh));
        await wc.executeJavaScript(`scrollTo({ left: 0, top: ${topo}, behavior: 'instant' })`, true);
        if (i === 1) await wc.executeJavaScript(ESCONDE, true);
        await new Promise((r) => setTimeout(r, i === 0 ? 180 : 260));
        const real = await wc.executeJavaScript('scrollY', true);
        const img = (await wc.capturePage()).resize({ width: outW, quality: 'good' });
        const { width, height } = img.getSize();
        const bmp = img.toBitmap();
        if (!width || bmp.length !== width * height * 4) throw new Error('foto');
        // linhas deste trecho que ainda não entraram (o último trecho costuma repetir o fim do anterior)
        const pular = Math.max(0, Math.round((y - real) * k));
        if (i > 0 && Math.abs(real - topo) > 2 && real < y - vh + 2) break; // a página não rolou: é só o que se vê
        faixas.push({ bmp, width, height, pular: Math.min(pular, height) });
        if (real + vh >= total) break;
      }
    } finally {
      await wc.executeJavaScript(MOSTRA, true).catch(() => {});
      if (semBarra) await wc.removeInsertedCSS(semBarra).catch(() => {});
      await wc.executeJavaScript(`scrollTo({ left: ${Number(sx) || 0}, top: ${Number(sy) || 0}, behavior: 'instant' })`, true).catch(() => {});
    }
    const W = faixas[0].width;
    const linhas = faixas.reduce((n, f) => n + (f.height - f.pular), 0);
    const out = Buffer.alloc(W * linhas * 4);
    let o = 0;
    for (const f of faixas) { const ini = f.pular * W * 4; f.bmp.copy(out, o, ini); o += f.bmp.length - ini; }
    // fundo branco onde a página é transparente (BGRA)
    for (let i = 0; i < out.length; i += 4) { const a = out[i + 3]; if (a !== 255) { const t = 255 - a; out[i] = Math.min(255, out[i] + t); out[i + 1] = Math.min(255, out[i + 1] + t); out[i + 2] = Math.min(255, out[i + 2] + t); out[i + 3] = 255; } }
    const img = nativeImage.createFromBitmap(out, { width: W, height: linhas });
    const altReal = linhas / k;
    l.docW = vw; l.docH = altReal;
    l.itens = l.itens.filter((i) => i.y < altReal && i.x < vw);
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}-mapa.jpg`;
    fs.writeFileSync(path.join(FILES, name), img.toJPEG(78));
    return { ...l, foto: { file: `trama://arquivos/${encodeURIComponent(name)}`, width: W, height: linhas, cortada: (Math.round(l0h(l)) || 0) > 7000 } };
  }
  const l0h = (l) => l.docHOriginal || 0;
  ipcMain.handle('live:mapa', (e, id) => lerEFotografar(guest(id, e)));
  // Vai para outra tela do MESMO sistema, só por endereço (como digitar na barra). Nunca clica em nada.
  ipcMain.handle('live:ir', async (e, id, url, opts) => {
    const wc = guest(id, e);
    const alvo = String(url || '');
    if (!/^https?:\/\//i.test(alvo) || !mesmaOrigem(alvo, wc.getURL())) throw new Error('Só telas do mesmo sistema.');
    let u; try { u = new URL(alvo); } catch { throw new Error('Endereço inválido.'); }
    if (PERIGO.test(u.pathname + u.search + u.hash)) throw new Error('Endereço que parece executar uma ação: pulado.');
    const antes = wc.getURL();
    // `recarregar`: pede a página de novo ao sistema mesmo sendo o mesmo endereço (para comparar com o que está no ar hoje)
    const soHash = antes.split('#')[0] === alvo.split('#')[0] && !(opts && opts.recarregar);
    // código de resposta da página (404, 410…): é assim que o boletim sabe que uma tela saiu do sistema
    let codigo = 0; const ouvir = (_ev, _u, c) => { codigo = c; };
    wc.once('did-navigate', ouvir);
    await Promise.race([
      soHash ? wc.executeJavaScript(`location.hash = ${JSON.stringify(u.hash)}`, true) : wc.loadURL(alvo).catch(() => null),
      new Promise((r) => setTimeout(r, 20000)),
    ]);
    for (let i = 0; i < 40 && wc.isLoading(); i += 1) await new Promise((r) => setTimeout(r, 250));
    await new Promise((r) => setTimeout(r, 1100));
    wc.removeListener('did-navigate', ouvir);
    return { url: wc.getURL(), mesma: mesmaOrigem(wc.getURL(), alvo), codigo };
  });
  // Foto guardada → dados, para entrar no manual exportado. Só arquivos da pasta do próprio trama.
  ipcMain.handle('live:arquivo', (e, file) => {
    if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    const m = /^trama:\/\/arquivos\/([^/?#]+)$/.exec(String(file || ''));
    const nome = m ? path.basename(decodeURIComponent(m[1])) : '';
    if (!nome || !/\.(png|jpe?g)$/i.test(nome)) throw new Error('Arquivo inválido.');
    const p = path.join(FILES, nome);
    if (!p.startsWith(FILES) || !fs.existsSync(p)) throw new Error('Arquivo não encontrado.');
    return `data:image/${/png$/i.test(nome) ? 'png' : 'jpeg'};base64,${fs.readFileSync(p).toString('base64')}`;
  });
  // Manual em PDF: a página do manual (sem scripts, sem rede) impressa pelo próprio Chromium.
  ipcMain.handle('manual:pdf', async (e, html) => {
    if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    const texto = String(html || '');
    if (texto.length > 120 * 1024 * 1024) throw new Error('Manual grande demais para PDF.');
    const tmp = path.join(app.getPath('temp'), `trama-manual-${crypto.randomBytes(6).toString('hex')}.html`);
    fs.writeFileSync(tmp, texto);
    const w = new BrowserWindow({ show: false, width: 1100, height: 1400, webPreferences: { javascript: false, sandbox: true, contextIsolation: true, partition: 'trama-manual-pdf' } });
    try {
      w.webContents.session.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|data):/i.test(d.url) }));
      await w.loadFile(tmp);
      const pdf = await w.webContents.printToPDF({ printBackground: true, pageSize: 'A4', margins: { top: 0.5, bottom: 0.5, left: 0.45, right: 0.45 } });
      return new Uint8Array(pdf);
    } finally { if (!w.isDestroyed()) w.destroy(); try { fs.unlinkSync(tmp); } catch { /* já saiu */ } }
  });
  ipcMain.handle('live:at', (e, id, x, y) => run(guest(id, e), { ponto: { x: Number(x), y: Number(y) } }));
  ipcMain.handle('live:scrollTo', (e, id, alvo) => run(guest(id, e), { rolarAte: String(alvo || '') }));
  ipcMain.handle('live:capture', async (e, id) => {
    const wc = guest(id, e);
    const img = (await wc.capturePage()).resize({ width: 1280, quality: 'good' });
    return { ...savePng(img, wc.getTitle()), title: wc.getTitle(), url: wc.getURL() };
  });

  /* ---------- Editor de telas: o teclado da pessoa, visto pelo trama ---------- */
  // A página do projeto consegue fingir um aviso, mas não uma tecla: quem vê Ctrl+S, Ctrl+Z e Ctrl+Y aqui é o trama,
  // antes de a página receber. Daqui só sai o nome do atalho; a tecla segue para a página como sempre.
  const comTeclas = new Map();
  ipcMain.handle('live:teclas', (e, id, ligar) => {
    const wc = guest(id, e), n = wc.id, ja = comTeclas.get(n);
    if (ja) { wc.removeListener('before-input-event', ja); comTeclas.delete(n); }
    if (!ligar) return false;
    const ouve = (_ev, k) => { const qual = atalhoDeTelas(k), main = getMain(); if (qual && main && !main.isDestroyed()) main.webContents.send('live:tecla', n, qual); };
    wc.on('before-input-event', ouve); comTeclas.set(n, ouve);
    wc.once('destroyed', () => comTeclas.delete(n));
    return true;
  });

  // Leitura sem mostrar janela (usada pela IA): abre, lê os elementos e captura, com o login do navegador.
  async function readHidden({ url, width = 1366, height = 768, texto = 3000 } = {}) {
    const w = Math.min(Math.max(Number(width) || 1366, 360), 2560);
    const h = Math.min(Math.max(Number(height) || 768, 360), 1600);
    ensureSession();
    const hidden = noTamanho(new BrowserWindow({ show: false, width: w, height: h, useContentSize: true, webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true } }), w, h); semJanelas(hidden);
    try {
      await Promise.race([
        hidden.loadURL(normalize(url)),
        new Promise((_, rej) => setTimeout(() => rej(new Error('A página demorou demais para abrir.')), 30000)),
      ]);
      await new Promise((r) => setTimeout(r, 1800));
      const tela = await run(hidden.webContents, { limite: 150, texto });
      const img = await hidden.webContents.capturePage();
      return { ...tela, ...savePng(img, hidden.webContents.getTitle()) };
    } finally {
      hidden.destroy();
    }
  }
  ipcMain.handle('browser:read', (_e, req) => readHidden(req));

  return { open, guardWebviews, clear: () => session.fromPartition(PARTITION).clearStorageData() };
}

/** Editor de telas: a tecla que a pessoa apertou é um dos três atalhos que mexem no código? */
function atalhoDeTelas(k) {
  if (!k || k.type !== 'keyDown' || k.alt || !(k.control || k.meta)) return '';
  const l = String(k.key || '').toLowerCase();
  return l === 's' && !k.shift ? 'salvar' : l === 'y' || (l === 'z' && k.shift) ? 'refazer' : l === 'z' ? 'desfazer' : '';
}

module.exports = { atalhoDeTelas, recusouEntrada, setup };
