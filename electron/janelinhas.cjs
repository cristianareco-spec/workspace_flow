// As janelinhas que um site abre (0.45): "Entrar com…", escolher a conta, pagar.
// Elas são janelas de verdade, ligadas à página que as abriu: é por essa ligação que a outra página avisa quem entrou. Sem ela, a
// entrada não termina. As regras valem para todo lugar do trama que mostra um site:
//  - só abre depois de um toque na página, uma por toque. A que o site tenta abrir sozinho fica guardada, e a pessoa decide
//  - o endereço vem primeiro no nome da janela, para ninguém escrever a senha no lugar errado
//  - link comum não é janelinha: quem chama diz para onde ele vai
// O Google às vezes recusa a entrada por este navegador ("pode não ser seguro"). O trama não tenta contornar: fecha a janelinha e conta.
const { screen } = require('electron');

/** Por quanto tempo um toque na página ainda vale: há site que pergunta algo ao servidor antes de abrir a janelinha. */
const VALE = 10_000;
/** Janelinha que abre janelinha: até a segunda. */
const FUNDO = 2;
const web = (u) => /^https?:/i.test(u), daMaquina = (h) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(h);
const qualquer = (u) => web(u) || u === 'about:blank';
const recusouEntrada = (u) => { try { const { hostname: h, pathname: c } = new URL(u); return h === 'accounts.google.com' && /\/(signin\/)?(rejected|deniedsigninrejected)\b/.test(c); } catch { return false; } };
/** Um pedido de entrada em outro serviço (OAuth) traz sempre quem pede e para onde voltar. Ele precisa da ligação com a página, mesmo quando o site não diz o tamanho da janela. */
const pedeEntrada = (u) => { try { const q = new URL(u).searchParams; return q.has('client_id') && (q.has('redirect_uri') || q.has('response_type')); } catch { return false; } };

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
/** O nome da janela: primeiro de quem é a página, depois o título dela. */
const nomeDa = (url, titulo) => { try { const u = new URL(url); return web(url) ? `${u.host}${u.protocol === 'https:' || daMaquina(u.hostname) ? '' : ' (sem cadeado)'}${titulo && titulo !== u.host ? ` · ${titulo}` : ''}` : 'Abrindo…'; } catch { return 'Abrindo…'; } };

const paginas = new WeakMap();
/**
 * Liga as regras numa página.
 * `mae()`: a janela onde ela está. `pode(url)`: endereços aceitos (sem ele, qualquer site).
 * `link(url, jeito)`: a página pediu outra aba. Sem ele, ou se ele devolver 'janela', o pedido também vira janelinha. `fora(url)`: o mesmo, pedido de dentro da janelinha.
 * `guardou(url)`: o site quis abrir sozinho. `recusou()`: o Google recusou a entrada dentro da janelinha.
 */
function ligar(wc, { mae, pode = qualquer, link, fora = link, guardou, recusou }, fundo = 1) {
  const dela = { toque: 0, pedido: null }; paginas.set(wc, dela);
  // Dois avisos porque nenhum vê tudo: o clique numa caixinha de outro site (o botão do Google mora numa) só aparece no segundo.
  const tocou = (_e, i) => { if (/^(mouseDown|rawKeyDown|keyDown|touchStart|gestureTap)$/.test(i.type)) dela.toque = Date.now(); };
  wc.on('input-event', tocou); wc.on('before-mouse-event', tocou);
  // o toque vale para a página em que ele aconteceu, e não para a próxima
  wc.on('did-navigate', () => { dela.toque = 0; dela.pedido = null; });
  wc.setWindowOpenHandler(({ url, features, frameName, disposition }) => {
    const u = url || 'about:blank', nao = { action: 'deny' }; if (!pode(u)) return nao;
    if (Date.now() - dela.toque > VALE) { dela.pedido = { url: u, nome: frameName, medidas: features }; if (web(u)) guardou?.(u); return nao; }
    dela.toque = 0; dela.pedido = null;
    // Com medidas, vazia ou pedindo entrada: a página vai conversar com ela. O resto é link que quer outra aba.
    const janela = !web(u) || (disposition === 'new-window' && !!features) || pedeEntrada(u);
    if (link && !janela && link(u, disposition) !== 'janela') return nao;
    return { action: 'allow', overrideBrowserWindowOptions: { ...medida(features || (pedeEntrada(u) ? '' : 'width=900,height=720'), mae()), minWidth: 360, minHeight: 420, parent: mae(), show: true, autoHideMenuBar: true, backgroundColor: '#FFFFFF', title: nomeDa(u), webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true } } };
  });
  wc.on('did-create-window', (w) => {
    const f = w.webContents, nome = () => { if (!w.isDestroyed()) w.setTitle(nomeDa(f.getURL(), f.getTitle())); }, fecha = () => { if (!w.isDestroyed()) w.close(); };
    w.setMenu(null); w.on('page-title-updated', (e) => { e.preventDefault(); nome(); });
    f.on('did-navigate-in-page', nome); f.on('did-navigate', (_e, u) => { nome(); if (recusouEntrada(u)) { fecha(); recusou?.(); } });
    f.on('will-navigate', (e, u) => { if (!pode(u)) e.preventDefault(); });
    f.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.control || k.meta) && String(k.key).toLowerCase() === 'w') { e.preventDefault(); fecha(); } });
    if (fundo < FUNDO) ligar(f, { mae: () => w, pode, link: (u) => fora?.(u, 'foreground-tab'), recusou: () => { fecha(); recusou?.(); } }, fundo + 1);
    else f.setWindowOpenHandler(({ url }) => { if (web(url) && pode(url)) fora?.(url, 'foreground-tab'); return { action: 'deny' }; });
    wc.once('destroyed', fecha);
  });
}
/** A pessoa disse para abrir a janelinha que estava guardada. Quem abre é a própria página, para a ligação entre as duas existir. */
async function abrirGuardada(wc) {
  const d = paginas.get(wc), p = d?.pedido; if (!p) return false;
  d.pedido = null; d.toque = Date.now(); await wc.executeJavaScript(`void window.open(${[p.url, p.nome || '_blank', p.medidas || ''].map((x) => JSON.stringify(x)).join(', ')})`, true); return true;
}

module.exports = { ligar, abrirGuardada, recusouEntrada, siteAntes, nomeDa, medida };
