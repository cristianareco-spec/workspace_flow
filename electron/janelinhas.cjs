// As janelinhas que um site abre (0.45): "Entrar com…", escolher a conta, pagar.
// Elas são janelas de verdade, ligadas à página que as abriu: é por essa ligação que a outra página avisa quem entrou. Sem ela, a
// entrada não termina. As regras valem para todo lugar do trama que mostra um site, e também para a janelinha que outra janelinha abre:
//  - só abre depois de um toque da pessoa, uma por toque, e o toque é de quem foi tocado: o anúncio do lado não gasta o clique em "Entrar"
//  - a que o site tenta abrir sozinho fica guardada. A faixa diz de quem ela é, e é essa mesma que abre se a pessoa quiser
//  - a janela é do trama: do pedido do site só entra o tamanho. Ela tem sempre a moldura do sistema, fecha quando a pessoa fecha, e o nome
//    começa pelo endereço de quem é a página, para ninguém escrever a senha no lugar errado
//  - ela não troca a página de quem a abriu pela de um terceiro site
//  - link comum não é janelinha: quem chama diz para onde ele vai
//  - página com texto por salvar: antes de sair, a faixa pergunta. A palavra é da pessoa, nunca do site nem da IA
// O Google às vezes recusa a entrada por este navegador ("pode não ser seguro"). O trama não tenta contornar: fecha a janelinha e conta.
const { BrowserWindow, screen, webContents } = require('electron');

/** Por quanto tempo um toque na página ainda vale: há site que pergunta algo ao servidor antes de abrir a janelinha. */
const VALE = 10_000;
/** Quem tocou no trama depois de tocar na página já saiu dela. A folga é para um toque só não contar como dois. */
const FOLGA = 250;
/** Quanto dura o "Abrir a janela" da faixa: o tempo de a página repetir o pedido. */
const LICENCA = 2_000;
/** Quanto dura o "Sair mesmo assim": dá tempo de a pessoa repetir o clique, quando o trama não sabe para onde ela ia. */
const SAIDA = 10_000;
/** Até quando a última ordem explica a saída que a página segurou. */
const ORDEM = 3_000;
const web = (u) => /^https?:/i.test(u), daMaquina = (h) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(h);
const qualquer = (u) => web(u) || u === 'about:blank';
/** O arquivo que a página montou (`blob:`: um boleto, uma nota) é de quem o montou. */
const semBlob = (u) => String(u ?? '').replace(/^blob:/i, '');
const ler = (f, nada = '') => { try { return f() ?? nada; } catch { return nada; } };
const recusouEntrada = (u) => { try { const { hostname: h, pathname: c } = new URL(u); return h === 'accounts.google.com' && /\/(signin\/)?(rejected|deniedsigninrejected)\b/.test(c); } catch { return false; } };
/** Um pedido de entrada em outro serviço (OAuth) traz sempre quem pede e para onde voltar. Ele precisa da ligação com a página, mesmo quando o site não diz o tamanho da janela. */
const pedeEntrada = (u) => { try { const q = new URL(u).searchParams; return q.has('client_id') && (q.has('redirect_uri') || q.has('response_type')); } catch { return false; } };

/** Finais em que o nome da empresa vem um pedaço antes: loja.com.br, loja.vercel.app. */
const FINAL = /^(?:(?:com|net|org|gov|edu|co|ac|ne|or|go|mil)\.[a-z]{2}|(?:adv|agr|app|arq|art|bio|blog|coop|def|dev|eco|emp|eng|esp|far|fm|ind|inf|jor|jus|leg|log|med|mp|mus|nom|not|odo|ong|pro|psi|rec|seg|srv|tec|tmp|tur|tv|vet|wiki)\.br|(?:vercel|netlify|web|lovable|replit|railway)\.app|(?:pages|workers|fly)\.dev|(?:onrender|herokuapp|firebaseapp|myshopify|blogspot)\.com|(?:github|gitlab)\.io|(?:azurewebsites|cloudfront)\.net)$/;
/** A casa de um endereço: loja.com.br, www.loja.com.br e app.loja.com.br são a mesma. */
const casa = (u) => { try { const h = new URL(semBlob(u)).hostname.replace(/\.$/, ''), p = h.split('.'); return /^[\d.]+$|^\[/.test(h) ? h : p.slice(FINAL.test(p.slice(-2).join('.')) ? -3 : -2).join('.'); } catch { return ''; } };
/** De quem é um quadro. O que nasceu vazio é de quem o encheu. */
const donoDe = (q) => { const u = ler(() => q.url); return web(semBlob(u)) ? u : ler(() => q.origin); };

/** A página do site antes de a pessoa ir para a entrada do Google: é para lá que ela volta, e é ela que abre no navegador do computador. */
function siteAntes(wc) {
  const h = wc.navigationHistory, todas = h.getAllEntries();
  for (let i = h.getActiveIndex(); i >= 0; i--) { try { const u = new URL(todas[i].url); if (web(u.href) && u.hostname !== 'accounts.google.com') return { i, url: u.href, aqui: i === h.getActiveIndex() }; } catch { /* endereço que não é de site */ } }
  return null;
}

const entre = (min, v, max) => Math.max(min, Math.min(max, v));
/** O tamanho que o site pediu, dentro do que cabe na tela, no meio da janela que chamou. */
function medida(pedido, mae) {
  const quer = (nome, padrao) => { const m = new RegExp(`(?:^|,)\\s*(?:inner)?${nome}\\s*=\\s*(\\d{2,4})`, 'i').exec(pedido || ''); return m ? Number(m[1]) : padrao; };
  const b = mae.getBounds(), tela = screen.getDisplayMatching(b).workArea;
  const width = Math.min(tela.width, entre(420, quer('width', 520), 1100)), height = Math.min(tela.height, entre(480, quer('height', 680), 900));
  return { width, height, x: entre(tela.x, Math.round(b.x + (b.width - width) / 2), tela.x + tela.width - width), y: entre(tela.y, Math.round(b.y + (b.height - height) / 2), tela.y + tela.height - height) };
}
/** Endereço comprido mostra o fim, que é o que diz de quem é o site: "accounts.google.com.outrosite.com" é de outrosite.com. */
const curto = (h) => (h.length > 40 ? `…${h.slice(-33)}` : h);
/** O nome da janela: primeiro de quem é a página, depois o título dela, sem letra escondida. */
const nomeDa = (url, titulo) => {
  try {
    const u = new URL(semBlob(url)), t = String(titulo ?? '').replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, '').replace(/\s+/g, ' ').trim(); if (!web(u.href)) return 'Abrindo…';
    return `${curto(u.host)}${u.protocol === 'https:' || daMaquina(u.hostname) ? '' : ' (sem cadeado)'}${t && t !== u.host && !t.startsWith(`${u.host}/`) && !/^blob:/i.test(t) ? ` · ${t}` : ''}`;
  } catch { return 'Abrindo…'; }
};

/** O que a janelinha mostra quando o site não abre. Devolve o código que escreve isso na página de erro, que nasce vazia. */
function naoAbriu(codigo, url) {
  const e = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), h = e(curto(ler(() => new URL(url).host, 'este site')));
  const [titulo, texto, insiste] = codigo <= -200 && codigo > -300 ? [`O certificado de ${h} não confere`, 'Alguém pode estar no meio do caminho. Não escreva senha nem dado seu. Feche esta janela.', false]
    : codigo === -106 ? ['Sem internet', 'Este computador está desconectado. Volte a conectar e tente de novo.', true] : [`${h} não respondeu`, 'O site pode estar fora do ar, ou o endereço mudou.', true];
  const html = `<head><title>Não abriu</title></head><body style="margin:0;min-height:100vh;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:32px;box-sizing:border-box;font:15px/1.5 system-ui,sans-serif;color:#0A0A0A;background:#FFF"><h1 style="font-size:20px;line-height:1.3;margin:0;overflow-wrap:anywhere">${titulo}</h1><p style="margin:0;color:#525252">${texto}</p>${insiste ? `<a href="${e(url)}" style="align-self:flex-start;margin-top:8px;padding:10px 16px;border-radius:10px;background:#FF5A36;color:#0A0A0A;font-weight:600;text-decoration:none">Tentar de novo</a>` : ''}</body>`;
  return `document.documentElement.lang = 'pt-BR'; document.documentElement.innerHTML = ${JSON.stringify(html)}; void 0`;
}

/** Teclas que não pedem nada à página. */
const MUDAS = new Set(['Escape', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock']);
const tocou = (i) => i.type === 'mouseDown' || i.type === 'gestureTap' || (/^(rawKeyDown|keyDown)$/.test(i.type) && !i.isAutoRepeat && !MUDAS.has(i.key));
/** Quando a pessoa mexeu pela última vez no próprio trama, em volta da página. Uma escuta por janela, por mais páginas que ela mostre. */
const voltas = new WeakMap();
const emVolta = (wc) => { if (!wc) return { quando: 0 }; let v = voltas.get(wc); if (!v) { v = { quando: 0 }; voltas.set(wc, v); wc.on('input-event', (_e, i) => { if (tocou(i)) v.quando = Date.now(); }); } return v; };

/** Janelinha que ainda não mostrou nada: se o endereço dela era um arquivo para baixar, ela fecha quando a pessoa escolhe onde guardar. */
const vazias = new WeakMap(), ouvidas = new WeakSet();
function ouvirDownloads(sessao) {
  if (!sessao || ouvidas.has(sessao)) return; ouvidas.add(sessao);
  sessao.on('will-download', (_e, item, quem) => {
    const fecha = quem && vazias.get(quem); if (!fecha) return;
    const ve = () => { if (vazias.get(quem) === fecha && (item.getSavePath() || item.getState() !== 'progressing')) fecha(); };
    item.on('updated', ve); item.once('done', ve);
  });
}

const paginas = new WeakMap(), semToque = () => ({ quando: 0, fora: false, gasto: true, semNome: true });
/**
 * Liga as regras numa página.
 * `mae()`: a janela onde ela está. `barra`: a página do trama em volta dela, quando não é a que a contém. `pode(url)`: endereços aceitos (sem ele, qualquer site).
 * `link(url, jeito)`: a página pediu outra aba. Sem ele, ou se ele devolver 'janela', o pedido também vira janelinha. `fora(url)`: o mesmo, pedido de dentro da janelinha.
 * `guardou(url)`: o site quis abrir sozinho. `guardou(url, 'leva')`: a janelinha quis levar a página para outro site. `abriu()`: a pessoa abriu, e o guardado perdeu a vez.
 * `recusou()`: o Google recusou a entrada dentro da janelinha.
 * `segurou(repete)`: a página tem algo por salvar e não saiu. `repete`: o trama sabe refazer o que a pessoa pediu.
 */
function ligar(wc, { mae, barra, pode = qualquer, link, fora = link, guardou, abriu, recusou, segurou }) {
  const volta = emVolta(barra ?? wc.hostWebContents), dela = { toque: semToque(), pedido: null, avisou: new Map(), licenca: '', teve: false, ordem: null, alvo: '', livre: -SAIDA }; paginas.set(wc, dela);
  // Três avisos porque nenhum vê tudo. O clique e a tecla numa caixinha de outro site (o botão do Google mora numa) só aparecem nos dois
  // primeiros; na própria página vem também o terceiro, logo depois. É assim que se sabe de que lado foi o toque.
  const anota = (deFora) => (_e, i) => { if (tocou(i)) dela.toque = { quando: Date.now(), fora: deFora, gasto: false, semNome: false }; };
  wc.on('before-mouse-event', anota(true)); wc.on('before-input-event', anota(true)); wc.on('input-event', anota(false));
  // o toque vale para a página em que ele aconteceu, e não para a próxima
  wc.on('did-navigate', () => { dela.toque = semToque(); dela.pedido = null; dela.licenca = ''; dela.avisou.clear(); dela.ordem = null; dela.alvo = ''; });

  // A página pode pedir para a pessoa confirmar a saída (texto por salvar). O Electron espera a resposta na hora; sem ela, fica onde está e
  // não conta a ninguém: o endereço, o Voltar e o link parecem quebrados. Aqui ela fica, a faixa pergunta, e o "sim" refaz o pedido.
  if (segurou) {
    const anotar = (o, nomes) => { for (const n of nomes) { const f = o?.[n]; if (typeof f === 'function') o[n] = (...a) => { const faz = () => f.apply(o, a); dela.ordem = { quando: Date.now(), faz }; return faz(); }; } };
    anotar(wc, ['loadURL', 'reload', 'reloadIgnoringCache']); anotar(wc.navigationHistory, ['goBack', 'goForward', 'goToIndex', 'goToOffset']);
    // o endereço do link embaixo do mouse, ou do que está com o foco: é o que o navegador mostraria no rodapé
    wc.on('update-target-url', (_e, u) => { dela.alvo = u; });
    wc.on('will-prevent-unload', (e) => {
      const agora = Date.now(); if (agora - dela.livre < SAIDA) { dela.livre = -SAIDA; e.preventDefault(); return; }
      const { ordem, alvo } = dela, faz = ordem && agora - ordem.quando < ORDEM ? ordem.faz : agora - dela.toque.quando < ORDEM && web(alvo) ? () => wc.loadURL(alvo) : null;
      dela.pedido = { sai: true, certo: true, faz }; segurou(!!faz);
    });
  }

  const aqui = () => donoDe(ler(() => wc.mainFrame, null)) || ler(() => wc.getURL());
  /** Há na página uma caixinha de outro site? */
  const temDeFora = () => ler(() => wc.mainFrame.framesInSubtree.some((q) => { const c = casa(donoDe(q)); return !!c && c !== casa(aqui()); }), false);
  /** O pedido é da página, ou da caixinha que a pessoa tocou? A caixinha pode chamar o foco para si; o lado do toque ela não muda. */
  const deQuemTocou = (quem) => {
    const c = casa(quem), eu = casa(aqui()); if (c === eu || !eu) return true;
    if (!dela.toque.fora) return false;
    const foco = casa(donoDe(ler(() => wc.focusedFrame, null))); return !foco || foco === eu || foco === c;
  };
  /** Uma faixa por toque para quem tem razão, e uma por página para o resto: ninguém fica insistindo, nem toma o lugar do pedido da pessoa. */
  const guarda = (p) => {
    const ja = dela.avisou.get(p.dono); if (p.certo ? ja === dela.toque.quando : ja !== undefined || dela.pedido?.certo) return;
    dela.avisou.set(p.dono, dela.toque.quando); dela.pedido = p; guardou?.(semBlob(p.url));
  };

  /** Faz a janela. `o`: a página que o Electron já criou para ela, ou só a sessão, quando quem carrega é o trama. */
  dela.faz = (o, u, features, quem) => {
    const dona = mae(), de = web(quem) ? quem : aqui(), real = semBlob(u), casaDe = (x) => ler(() => new URL(x).host); let indo = web(real) && casaDe(real) !== casaDe(de) ? curto(casaDe(real)) : '';
    const w = new BrowserWindow({
      ...medida(features || (pedeEntrada(u) ? '' : 'width=900,height=720'), dona), minWidth: 360, minHeight: 420, parent: dona, show: true, autoHideMenuBar: true, fullscreenable: false, backgroundColor: '#FFFFFF',
      title: nomeDa(de, indo && `abrindo ${indo}…`), ...(o.webContents && { webContents: o.webContents }), webPreferences: { ...o.webPreferences, nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false },
    });
    const f = w.webContents, fecha = () => { if (!w.isDestroyed()) w.close(); };
    // Enquanto o site pedido não chega, a janela é de quem a abriu, que pode escrever nela o que quiser.
    const nome = () => { if (w.isDestroyed()) return; const onde = f.getURL(); w.setTitle(!indo && web(semBlob(onde)) ? nomeDa(onde, f.getTitle()) : nomeDa(de, indo ? `abrindo ${indo}…` : f.getTitle())); };
    const chegou = (x) => { nome(); if (recusouEntrada(x)) { fecha(); recusou?.(); } };
    dela.teve = true; w.setMenu(null); w.on('page-title-updated', (e) => { e.preventDefault(); nome(); });
    if (web(real)) { vazias.set(f, fecha); ouvirDownloads(f.session); }
    f.on('did-navigate', (_e, x) => { indo = ''; vazias.delete(f); chegou(x); }); f.on('did-navigate-in-page', (_e, x, principal) => { if (principal) chegou(x); });
    f.on('did-fail-load', (_e, codigo, _d, x, principal) => { if (!principal || codigo === -3 || w.isDestroyed()) return; indo = ''; w.setTitle(nomeDa(x, 'não abriu')); void Promise.resolve(ler(() => f.mainFrame.executeJavaScript(naoAbriu(codigo, x)), null)).catch(() => {}); });
    f.on('will-navigate', (e, x) => { if (!pode(semBlob(x))) e.preventDefault(); });
    // a página não segura a janela aberta ("quer mesmo sair?"), não muda o tamanho nem o lugar dela
    f.on('will-prevent-unload', (e) => e.preventDefault()); f.on('content-bounds-updated', (e) => e.preventDefault());
    f.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.control || k.meta) && String(k.key).toLowerCase() === 'w') { e.preventDefault(); fecha(); } });
    ligar(f, { mae: () => w, pode, link: fora && ((x) => fora(x, 'foreground-tab')), recusou: () => { fecha(); recusou?.(); } });
    return f;
  };

  wc.setWindowOpenHandler(({ url, features, frameName, disposition, referrer, postBody }) => {
    const u = url || 'about:blank', quem = referrer?.url || '', nao = { action: 'deny' }, sim = { action: 'allow', createWindow: (o) => dela.faz(o, u, features, quem) }, dona = mae();
    if (!dona || dona.isDestroyed() || !pode(semBlob(u))) return nao;
    if (dela.licenca && dela.licenca === u) { dela.licenca = ''; return sim; }
    // Quem não diz quem é (link com `noreferrer`, o mais comum da web) abre um por toque, sem gastar o toque de quem diz.
    const t = dela.toque, calado = !quem && temDeFora(), certo = !calado && (!quem || deQuemTocou(quem));
    if (Date.now() - t.quando > VALE || volta.quando - t.quando > FOLGA || (calado ? t.semNome : t.gasto || !certo)) { if (web(semBlob(u))) guarda({ url: u, nome: frameName, medidas: features, quem, dono: ler(() => new URL(quem).origin), certo, corpo: postBody }); return nao; }
    t[calado ? 'semNome' : 'gasto'] = true; if (dela.pedido && !dela.pedido.leva && !dela.pedido.sai) { dela.pedido = null; abriu?.(); }
    // Com medidas, vazia, com formulário ou pedindo entrada: a página vai conversar com ela. O resto é link que quer outra aba.
    const janela = !web(u) || !!postBody || (disposition === 'new-window' && !!features) || pedeEntrada(u);
    return link && !janela && link(u, disposition) !== 'janela' ? nao : sim;
  });
  // A janelinha pode mandar a página que a abriu para qualquer endereço. Voltar ao site é o fim normal de uma entrada; ir para um terceiro,
  // enquanto a pessoa olha a janela, é o golpe da página trocada. Quem manda e se fecha em seguida chega aqui sem dono.
  wc.on('will-navigate', (e) => {
    if (!dela.teve) return; const dono = e.initiator ? ler(() => webContents.fromFrame(e.initiator), null) : null, eu = casa(aqui());
    if (casa(e.url) === eu || (dono && casa(donoDe(ler(() => dono.mainFrame, null))) === eu)) return;
    e.preventDefault(); if (web(e.url)) { dela.pedido = { leva: true, certo: true, url: e.url }; guardou?.(e.url, 'leva'); }
  });
}
/**
 * A pessoa disse sim ao que a faixa mostrava. Quem abre a janela é a própria página, no quadro que pediu, para a ligação entre as duas existir.
 * Só passa o endereço que a faixa mostrou.
 */
async function abrirGuardada(wc) {
  const d = paginas.get(wc), p = d?.pedido; if (!p) return false; d.pedido = null;
  if (p.sai) { d.livre = Date.now(); void Promise.resolve(p.faz?.()).catch(() => {}); return true; }
  if (p.leva) { void wc.loadURL(p.url).catch(() => {}); return true; }
  // Formulário: quem envia é o trama, com o que a pessoa preencheu. Pedir de novo à página abriria o endereço vazio.
  if (p.corpo) { const { contentType: tipo, boundary, data } = p.corpo, f = d.faz({ webPreferences: { session: wc.session } }, p.url, p.medidas, p.quem); void f.loadURL(p.url, { postData: data, extraHeaders: `Content-Type: ${tipo}${boundary ? `; boundary=${boundary}` : ''}`, httpReferrer: p.quem }).catch(() => {}); return true; }
  const e = (q) => ler(() => new URL(donoDe(q)).origin) === p.dono, foco = ler(() => wc.focusedFrame, null), quadro = p.dono && ((foco && e(foco) && foco) || ler(() => wc.mainFrame.framesInSubtree.find(e), null));
  d.licenca = p.url; await (quadro || wc).executeJavaScript(`void window.open(${[p.url, p.nome || '_blank', p.medidas || ''].map((x) => JSON.stringify(x)).join(', ')})`, true);
  setTimeout(() => { if (d.licenca === p.url) d.licenca = ''; }, LICENCA); return true;
}

module.exports = { ligar, abrirGuardada, recusouEntrada, siteAntes, nomeDa, medida, casa, curto };
