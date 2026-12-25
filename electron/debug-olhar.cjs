/**
 * O olhar do Debug (0.44): roda dentro da tela visitada, num mundo separado do programa dela, e só lê. Acha o que uma pessoa
 * veria de errado: texto cortado, texto por cima de texto, coisa para fora da tela, imagem quebrada, tela em branco, tela de
 * erro, "undefined" onde devia ter um valor, botão sem nome, texto apagado demais.
 *
 * A regra é errar para menos: cada verificação sai de cena quando há uma explicação boa para o que viu (reticências,
 * carrossel, "ler mais", lista que rola, menu aberto por cima). Aviso falso faz a pessoa parar de ler os verdadeiros.
 * Cada achado leva a posição na página inteira, para aparecer marcado na foto.
 */

/* eslint-disable no-undef */
function olhar(o) {
  const t0 = performance.now(), PRAZO = o.prazo || 1500, MAX_TXT = 2500, passou = () => performance.now() - t0 > PRAZO;
  const de = document.documentElement, corpo = document.body || de, larg = de.clientWidth, sx = scrollX, sy = scrollY;
  const limpo = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const curto = (s, n = 90) => { const t = limpo(s); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
  const caixa = (r) => ({ x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.right - r.left), h: Math.round(r.bottom - r.top) });
  const estilos = new Map(), st = (el) => { let s = estilos.get(el); if (!s) { s = getComputedStyle(el); estilos.set(el, s); } return s; };
  const aVista = (el) => { try { return el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }); } catch (e) { const s = st(el); return !!el.getClientRects().length && s.visibility !== 'hidden' && Number(s.opacity) !== 0; } };
  // a tela e, por dentro, os componentes dela (shadow DOM aberto): para a pessoa, tudo é uma tela só
  const raizes = [corpo]; for (let i = 0, k = 0; i < raizes.length && raizes.length < 400; i++) for (const el of raizes[i].querySelectorAll('*')) { if (++k > 30000) break; if (el.shadowRoot) raizes.push(el.shadowRoot); }
  const todos = (sel) => (raizes.length === 1 ? [...corpo.querySelectorAll(sel)] : raizes.flatMap((r) => [...r.querySelectorAll(sel)]));
  /** Quem contém este elemento, também quando ele está dentro de um componente. */
  const pai = (n) => n.assignedSlot || n.parentElement || (n.getRootNode() || {}).host || null;
  const acima = (el, sel) => { for (let n = el; n; n = (n.getRootNode() || {}).host) { const a = n.closest(sel); if (a) return a; } return null; };
  // o que é feito só para o leitor de tela (uma caixa de um ponto, ou jogada para fora) não é texto à vista
  const escondido = (el) => { for (let n = el, i = 0; n && n !== corpo && i < 5; n = pai(n), i++) { if ((n.offsetWidth <= 2 || n.offsetHeight <= 2) && st(n).overflow !== 'visible') return true; if (/rect\(0|inset\((50%|100%)/.test(`${st(n).clip} ${st(n).clipPath}`)) return true; } return false; };
  const PASSA = /carousel|swiper|slider|slick|marquee|ticker|embla|splide|glide|keen-|letreiro|carrossel/i;
  const passaDeLado = (el) => { for (let n = el, i = 0; n && n !== corpo && i < 14; n = pai(n), i++) if (PASSA.test(`${n.className && n.className.baseVal === undefined ? n.className : ''} ${n.getAttribute('aria-roledescription') || ''}`) || (st(n).scrollSnapType && st(n).scrollSnapType !== 'none')) return true; return false; };
  /**
   * O texto cortado na borda de `n` faz parte de algo que passa: um letreiro que anda sozinho, ou uma fileira de cartões iguais
   * que continua para fora (carrossel), com o nome que tiver. Numa fileira que devia caber, os cartões encolhem; na que passa, não.
   */
  const passaAqui = (el, n, d) => {
    for (let k = el, i = 0; k && k !== n && i < 14; k = pai(k), i++) {
      if (k.getAnimations && k.getAnimations().some((a) => a.playState === 'running' && !Number.isFinite(a.effect && a.effect.getComputedTiming().endTime))) return true;
      const fila = pai(k); if (!fila || fila.childElementCount < 3 || fila.childElementCount > 400) continue;
      const b = k.getBoundingClientRect(), f = st(fila); if (b.width < 100 || !(st(k).flexShrink === '0' && /flex/.test(f.display)) && f.transform === 'none' && !/transform/.test(`${f.willChange} ${f.transitionProperty}`)) continue;
      const iguais = [...fila.children].map((c) => c.getBoundingClientRect()).filter((c) => Math.abs(c.width - b.width) < 3 && Math.abs(c.top - b.top) < 6);
      if (iguais.length >= 3 && iguais.some((c) => c.left >= d.right - 4 || c.right <= d.left + 4)) return true;
    }
    return false;
  };
  const MAIS = /(^|\s)(ler|leia|ver|veja|mostrar|exibir|saiba) (o )?(mais|tudo|todos|todas|resto|completo)(\s|$)|\b(read|show|see|view) (more|all)\b|^expandir$/i;
  /** A altura é limitada de propósito: o texto some num degradê, ou há um "ler mais" logo ali. */
  const temMais = (n) => {
    if (/gradient/.test(`${st(n).maskImage} ${st(n).webkitMaskImage}`) || ['::before', '::after'].some((q) => /gradient/.test(getComputedStyle(n, q).backgroundImage))) return true;
    if ([...n.querySelectorAll('*')].slice(0, 200).some((e) => st(e).position === 'absolute' && /gradient/.test(st(e).backgroundImage))) return true;
    const p = pai(n); return !!p && [...p.querySelectorAll('button,a,[role=button],summary')].slice(0, 40).some((b) => MAIS.test(limpo(b.innerText)));
  };
  const rgba = (c) => { const m = /^rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const p = m[1].split(/[,/ ]+/).filter(Boolean).map(Number); return p.length < 3 || p.some(Number.isNaN) ? null : { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };

  /* ---------- os textos à vista ---------- */
  // `miolo`: o que não é menu, topo nem rodapé. É por ele que se sabe se a tela mostra só um recado de erro. `recados`: o mesmo,
  // vazio onde o texto é um dado ou um caminho: a linha "Não autorizada" de uma tabela de notas é a situação da nota
  const textos = [], miolo = [], recados = []; let letras = 0, letrasMiolo = 0, cortado = false;
  for (const raiz of raizes) for (let anda = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), n = anda.nextNode(); n && !cortado; n = anda.nextNode()) {
    const t = limpo(n.nodeValue), el = n.parentElement;
    if (!t || !el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA|OPTION|TITLE)$/.test(el.tagName) || el.closest('svg')) continue;
    if (textos.length >= MAX_TXT || passou()) { cortado = true; break; }
    if (!aVista(el)) continue;
    const g = document.createRange(); g.selectNodeContents(n);
    const linhas = [...g.getClientRects()].filter((r) => r.width > 1 && r.height > 1); if (!linhas.length) continue;
    const r = { left: Math.min(...linhas.map((x) => x.left)), top: Math.min(...linhas.map((x) => x.top)), right: Math.max(...linhas.map((x) => x.right)), bottom: Math.max(...linhas.map((x) => x.bottom)) };
    if (r.right + sx < 0 || r.bottom + sy < 0 || escondido(el)) continue;
    textos.push({ el, t, linhas, r }); const n1 = t.replace(/\s/g, '').length; letras += n1;
    if (!acima(el, 'nav,aside,header,footer,[role=navigation],[role=banner],[role=contentinfo]')) {
      letrasMiolo += n1; if (miolo.length >= 80) continue;
      const dado = acima(el, 'td,th,a,button,label,option,[role=cell],[role=gridcell]') || (acima(el, 'li') && !acima(el, '[role=alert],[data-sonner-toast]'));
      miolo.push(t.slice(0, 400)); recados.push(dado ? '' : t.slice(0, 400));
    }
  }

  /* ---------- texto cortado, ou para fora da caixa dele ---------- */
  const cortados = [], vazando = [];
  const dentroDe = (n) => { const b = n.getBoundingClientRect(), s = st(n); return { left: b.left + parseFloat(s.borderLeftWidth), right: b.right - parseFloat(s.borderRightWidth), top: b.top + parseFloat(s.borderTopWidth), bottom: b.bottom - parseFloat(s.borderBottomWidth) }; };
  for (const x of textos) {
    if (passou() || cortados.length + vazando.length >= 40) break;
    if (x.t.length < 2 || x.el.closest('pre,code,[contenteditable=true]')) continue;
    let solto = false, caixaDele = null, fim = false;
    for (let n = x.el, i = 0; n && n !== corpo && n !== de && i < 14 && !fim; n = pai(n), i++) {
      const s = st(n);
      if (s.display === 'inline' || s.display === 'contents') continue;
      const rola = /auto|scroll/, corta = /hidden|clip/;
      if (rola.test(s.overflowX) || rola.test(s.overflowY)) break; // dá para rolar até o resto
      if (corta.test(s.overflowX) || corta.test(s.overflowY)) {
        const d = dentroDe(n);
        if (d.right - d.left > 2 && d.bottom - d.top > 2) {
          const lado = corta.test(s.overflowX) && s.textOverflow !== 'ellipsis' && x.r.right > d.right + 3 && x.r.left < d.right - 8 && x.r.top < d.bottom - 2 && x.r.bottom > d.top + 2;
          // no alto e embaixo só conta a linha fatiada ao meio: as que ficam inteiras para fora podem ser um "ver mais"
          const meio = corta.test(s.overflowY) && (!s.webkitLineClamp || s.webkitLineClamp === 'none') && x.linhas.some((l) => l.top < d.bottom - 4 && l.bottom > d.bottom + Math.max(4, l.height * 0.3) && l.left < d.right && l.right > d.left);
          if ((lado || meio) && !passaDeLado(n) && !passaAqui(x.el, n, d) && !(meio && !lado && temMais(n))) { cortados.push({ t: curto(x.t), ...caixa({ left: Math.max(x.r.left, d.left), top: x.r.top, right: Math.min(x.r.right, d.right), bottom: Math.min(x.r.bottom, d.bottom) }), lado: lado ? 'direita' : 'baixo' }); fim = true; }
          else if (s.textOverflow === 'ellipsis' && x.r.right > d.right + 3) fim = true;
        }
      }
      if (/absolute|fixed|sticky/.test(s.position) || (s.transform && s.transform !== 'none') || s.float !== 'none') solto = true;
      if (!caixaDele && !solto && !fim) {
        const fundo = rgba(s.backgroundColor), borda = parseFloat(s.borderRightWidth) > 0 && s.borderRightStyle !== 'none' && parseFloat(s.borderLeftWidth) > 0;
        if (/^(BUTTON|TD|TH)$/.test(n.tagName) || borda || (fundo && fundo.a > 0.05 && parseFloat(s.borderTopLeftRadius) > 0)) {
          caixaDele = n; const b = n.getBoundingClientRect();
          if (b.width > 8 && x.r.left < b.right - 4 && x.r.right > b.right + 5 && !passaDeLado(n)) { vazando.push({ t: curto(x.t), ...caixa({ left: x.r.left, top: x.r.top, right: x.r.right, bottom: x.r.bottom }) }); fim = true; }
        }
      }
    }
  }

  /* ---------- texto por cima de texto ---------- */
  const porCima = [], pares = [];
  const lin = textos.flatMap((x) => (x.t.length > 1 || /\w/.test(x.t) ? x.linhas.map((l) => ({ x, l })) : [])).slice(0, 3000).sort((a, b) => a.l.top - b.l.top);
  for (let i = 0; i < lin.length && pares.length < 24 && !passou(); i++) for (let k = i + 1; k < lin.length && lin[k].l.top < lin[i].l.bottom - 3; k++) {
    const a = lin[i], b = lin[k]; if (a.x === b.x || a.x.el === b.x.el || a.x.el.contains(b.x.el) && st(b.x.el).position === 'static' || b.x.el.contains(a.x.el) && st(a.x.el).position === 'static') continue;
    const w = Math.min(a.l.right, b.l.right) - Math.max(a.l.left, b.l.left), h = Math.min(a.l.bottom, b.l.bottom) - Math.max(a.l.top, b.l.top);
    if (w < 8 || h < Math.min(a.l.height, b.l.height) * 0.45) continue;
    if (w * h < 0.22 * Math.min(a.l.width * a.l.height, b.l.width * b.l.height) || (a.x.t === b.x.t && Math.abs(a.l.left - b.l.left) < 6)) continue;
    if (pares.some((p) => (p.a === a.x && p.b === b.x) || (p.a === b.x && p.b === a.x))) continue;
    pares.push({ a: a.x, b: b.x, cx: (Math.max(a.l.left, b.l.left) + Math.min(a.l.right, b.l.right)) / 2 + scrollX, cy: (Math.max(a.l.top, b.l.top) + Math.min(a.l.bottom, b.l.bottom)) / 2 + scrollY, r: { left: Math.min(a.l.left, b.l.left), top: Math.min(a.l.top, b.l.top), right: Math.max(a.l.right, b.l.right), bottom: Math.max(a.l.bottom, b.l.bottom) } });
  }
  // os dois só se embaralham quando nada com fundo tapa um deles: menu aberto, janela e topo fixo tapam, e está certo
  const achados = pares.map((p) => ({ ...p, onde: caixa(p.r) }));
  for (const p of achados) {
    if (passou() || porCima.length >= 12) break;
    if (p.cy < scrollY + 1 || p.cy > scrollY + innerHeight - 1) scrollTo({ top: Math.max(0, p.cy - innerHeight / 2), left: 0, behavior: 'instant' });
    const pilha = document.elementsFromPoint(p.cx - scrollX, p.cy - scrollY), ia = pilha.findIndex((e) => e === p.a.el || p.a.el.contains(e)), ib = pilha.findIndex((e) => e === p.b.el || p.b.el.contains(e));
    if (ia < 0 || ib < 0) continue;
    const deCima = ia < ib ? p.a.el : p.b.el, deBaixo = ia < ib ? p.b.el : p.a.el, ate = Math.max(ia, ib); let tapa = false;
    for (const e of pilha.slice(0, ate)) { if (e.contains(deBaixo)) continue; const s = st(e), f = rgba(s.backgroundColor); if ((f && f.a > 0.85) || (s.backgroundImage && s.backgroundImage !== 'none') || /^(IMG|VIDEO|CANVAS|IFRAME)$/.test(e.tagName) || s.backdropFilter && s.backdropFilter !== 'none') { tapa = true; break; } }
    if (!tapa) porCima.push({ t: curto(deCima === p.a.el ? p.a.t : p.b.t, 60), em: curto(deCima === p.a.el ? p.b.t : p.a.t, 60), ...p.onde });
  }
  if (scrollY !== sy || scrollX !== sx) scrollTo({ top: sy, left: sx, behavior: 'instant' });

  /* ---------- a tela passa da largura ---------- */
  let passa = null;
  const sobra = de.scrollWidth - larg;
  if (sobra > 4 && !/hidden|clip/.test(`${st(de).overflowX} ${st(corpo).overflowX}`)) {
    let culpa = null, n = 0;
    for (const el of corpo.querySelectorAll('*')) { if (++n > 6000 || passou()) break; const r = el.getBoundingClientRect(); if (r.right + scrollX <= larg + 4 || r.width < 2) continue; const pai = el.parentElement, rp = pai && pai !== corpo && pai !== de ? pai.getBoundingClientRect() : null; if (rp && rp.right + scrollX > larg + 4) continue; if (!culpa || r.right > culpa.r.right) culpa = { el, r }; }
    passa = { sobra: Math.round(sobra), ...(culpa ? { t: curto(culpa.el.getAttribute('aria-label') || culpa.el.innerText || culpa.el.tagName.toLowerCase(), 60), ...caixa(culpa.r) } : {}) };
  }

  /* ---------- imagens que não vieram ---------- */
  const imagens = [];
  for (const im of todos('img')) { if (imagens.length >= 20) break; if (!im.complete || im.naturalWidth || !(im.currentSrc || im.src) || !aVista(im)) continue; const r = im.getBoundingClientRect(); if (r.width < 3 || r.height < 3) continue; imagens.push({ url: String(im.currentSrc || im.src).slice(0, 600), t: curto(im.alt, 60), ...caixa(r) }); }

  /* ---------- valor que faltou, à mostra ---------- */
  const ESTRANHO = [[/\bundefined\b/, 'undefined'], [/\bNaN\b/, 'NaN'], [/\[object [A-Z]\w*\]/, '[object Object]'], [/\bInvalid Date\b/, 'Invalid Date'], [/^\W{0,4}(R\$\s*)?null\W{0,2}$/, 'null'], [/\{\{\s*[\w.$[\]'"| ()]{1,60}\}\}/, '{{ }}'], [/lorem ipsum/i, 'lorem ipsum']];
  const estranhos = [];
  for (const x of textos) { if (estranhos.length >= 20) break; if (x.t.length > 400 || x.el.closest('pre,code,kbd,samp,[contenteditable=true]')) continue; const e = ESTRANHO.find(([re]) => re.test(x.t)); if (e) estranhos.push({ qual: e[1], t: curto(x.t), ...caixa(x.r) }); }

  /* ---------- tela em branco, tela de erro, tela que não termina de carregar ---------- */
  const temForma = todos('img,canvas,svg,video,iframe,frame,input,select,textarea,button,object,embed').some((el) => { const r = el.getBoundingClientRect(); return r.width > 8 && r.height > 8 && aVista(el); });
  const vazia = letras < 2 && !temForma && /html/.test(document.contentType); // um PDF ou um desenho aberto direto não é uma tela
  // a página que mora dentro desta não é olhada por aqui: quando é do sistema, ela vira uma tela à parte. A prova diz quantas há
  const molduras = todos('iframe,frame').filter((f) => { const r = f.getBoundingClientRect(); return f.tagName === 'FRAME' || (r.width > 120 && r.height > 80 && aVista(f)); }).length;
  let erroNaTela = null;
  const capa = document.querySelector('vite-error-overlay,#webpack-dev-server-client-overlay,nextjs-portal');
  if (capa) {
    const sh = capa.shadowRoot, tx = curto(sh ? (sh.querySelector('.message-body,[data-nextjs-dialog-content],[data-nextjs-dialog]') || {}).textContent : '', 300);
    if (capa.tagName !== 'NEXTJS-PORTAL' || tx) erroNaTela = { tipo: 'quebrou', t: tx };
  }
  if (!erroNaTela) {
    // o erro do servidor à mostra conta sempre; as frases de erro só valem numa tela que não tem quase mais nada
    const curta = letrasMiolo < 420, frase = (re) => { const i = curta ? recados.findIndex((x) => x && x.length < 160 && re.test(x)) : -1; return i < 0 ? '' : curto(miolo.slice(i, i + 2).join(' · '), 200); }, t = miolo.join('\n'); let f;
    if (/Traceback \(most recent call last\)|\bSQLSTATE\[|Whitelabel Error Page|Server Error in '|\bORA-\d{5}\b|(Fatal error|Parse error|Warning|Notice): .{3,200} on line \d+|at [\w.$]+\([\w.]+\.java:\d+\)|System\.\w+Exception/.test(t)) erroNaTela = { tipo: 'servidor', t: curto(t, 300) };
    else if ((f = frase(/Application error: a (client|server)-side exception|Unexpected Application Error|(algo|alguma coisa) (deu|saiu) errado|something went wrong|ocorreu um erro|an error (has )?occurred|internal server error|erro interno|bad gateway|service unavailable|serviço indisponível/i))) erroNaTela = { tipo: 'quebrou', t: f };
    else if ((f = frase(/(p[áa]gina|tela|endere[çc]o|rota) (que .{1,40} )?n[ãa]o (foi )?(encontrad|existe|localizad)|page (was )?not found|page could not be found|^(error )?404\W*$|\b404\b.{0,30}(not found|n[ãa]o)|^not found\W*$|^cannot get \//i))) erroNaTela = { tipo: 'nao-achada', t: f };
    else if ((f = frase(/acesso negado|sem permiss[ãa]o|n[ãa]o tem (permiss[ãa]o|acesso)|access denied|^(403 )?forbidden\W*$|not authorized|^(401 )?unauthorized\W*$|n[ãa]o autorizad/i))) erroNaTela = { tipo: 'negado', t: f };
  }
  let carregando = null;
  for (const el of todos('[aria-busy=true],[role=progressbar],[class*=spinner i],[class*=loading i],[class*=loader i],[class*=skeleton i],[class*=shimmer i],[class*=carregando i]')) {
    // a barra que mostra um valor ("62% da meta") e o pontinho que pulsa ("ao vivo") não estão carregando nada
    const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 2 || (r.width < 14 && r.height < 14) || r.top + scrollY > innerHeight || !aVista(el) || acima(el, '[aria-valuenow]')) continue;
    // só conta o que ainda mexe: um elemento parado que se chama "loader" não está carregando nada
    const mexe = el.getAttribute('aria-busy') === 'true' || el.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && !Number.isFinite(a.effect && a.effect.getComputedTiming().endTime));
    if (mexe) { carregando = { t: curto(el.innerText, 60), ...caixa(r) }; break; }
  }
  if (!carregando) { const x = textos.find((y) => /^(carregando|loading|aguarde|please wait|buscando)( [\w ]{0,24})?(\.{1,3}|…)?$/i.test(y.t)); if (x) carregando = { t: curto(x.t, 60), ...caixa(x.r) }; }

  /* ---------- botão e campo sem nome ---------- */
  const semNome = []; let nSemNome = 0;
  const nomeDe = (el) => {
    const ids = el.getAttribute('aria-labelledby'), raiz = el.getRootNode(), dono = raiz.host;
    // o texto do botão de um componente vem de fora dele (<slot>), e o nome às vezes está no próprio componente
    const deFora = dono ? [dono.getAttribute('aria-label'), dono.getAttribute('label'), dono.title, ...[...el.querySelectorAll('slot')].flatMap((s) => s.assignedNodes({ flatten: true })).map((x) => x.textContent)].filter(Boolean).join(' ') : '';
    const alt = [...el.querySelectorAll('img[alt],svg title,[aria-label]')].map((x) => x.getAttribute('alt') || x.getAttribute('aria-label') || x.textContent).join(' ');
    return limpo([el.getAttribute('aria-label'), ids && ids.split(/\s+/).map((i) => (raiz.getElementById(i) || {}).textContent || '').join(' '), deFora, el.title, el.labels && [...el.labels].map((l) => l.textContent).join(' '), el.placeholder, el.innerText, /^(submit|button|reset)$/.test(el.type) ? el.value || (el.type === 'button' ? '' : el.type) : '', el.alt, alt].filter(Boolean).join(' '));
  };
  for (const el of todos('button,a[href],[role=button],input:not([type=hidden]),select,textarea')) { if (passou()) break; if (!aVista(el) || acima(el, '[aria-hidden=true]') || escondido(el)) continue; const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || nomeDe(el)) continue; nSemNome++; if (semNome.length < 10) semNome.push({ tipo: /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? 'campo' : el.tagName === 'A' ? 'link' : 'botão', ...caixa(r) }); }

  /* ---------- texto apagado demais para ler ---------- */
  const apagados = []; let nApagados = 0;
  const luz = (c) => { const f = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  for (const x of textos.slice(0, 700)) {
    if (passou()) break; if (x.t.length < 3 || x.el.closest('[disabled],[aria-disabled=true],fieldset:disabled')) continue;
    const s = st(x.el), cor = rgba(s.color); if (!cor || cor.a < 0.05) continue;
    let fundo = null, sabe = true, op = 1;
    for (let n = x.el; n; n = pai(n)) { const e = st(n), f = rgba(e.backgroundColor); op *= Number(e.opacity); if ((e.backgroundImage && e.backgroundImage !== 'none') || (e.backdropFilter && e.backdropFilter !== 'none') || e.mixBlendMode !== 'normal' || (e.filter && e.filter !== 'none')) { sabe = false; break; } if (f && f.a >= 0.98) { fundo = f; break; } if (f && f.a > 0.02) { sabe = false; break; } if (/absolute|fixed/.test(e.position)) { sabe = false; break; } }
    if (!sabe || op < 0.98) continue; if (!fundo) fundo = { r: 255, g: 255, b: 255 };
    const mix = (a, b) => a * cor.a + b * (1 - cor.a), l1 = luz({ r: mix(cor.r, fundo.r), g: mix(cor.g, fundo.g), b: mix(cor.b, fundo.b) }), l2 = luz(fundo), k = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (k < 2.4) { nApagados++; if (apagados.length < 8) apagados.push({ t: curto(x.t, 60), k: Math.round(k * 10) / 10, ...caixa(x.r) }); }
  }

  /* ---------- entrada, tempos e o programa escrito na página ---------- */
  const senha = todos('input[type=password]').some((el) => aVista(el)), nav = performance.getEntriesByType('navigation')[0] || {};
  const soltos = []; let q = 0; for (const s of document.scripts) if (!s.src && !/json/i.test(s.type)) { const t = String(s.textContent || '').slice(0, 200000); if (q + t.length > 400000) break; q += t.length; soltos.push(t); }
  return {
    url: location.href, letras, vazia, molduras, erroNaTela, carregando, senha, larg, alt: Math.max(de.scrollHeight, corpo.scrollHeight),
    cortados: cortados.slice(0, 20), vazando: vazando.slice(0, 20), porCima, passa, imagens, estranhos, semNome, nSemNome, apagados, nApagados,
    resposta: Math.round(nav.responseStart || 0), montou: Math.round(nav.domContentLoadedEventEnd || 0), soltos, cortado: cortado || passou(), ms: Math.round(performance.now() - t0),
  };
}
/** Em milissegundos: quanto levou até o maior pedaço da tela aparecer (a medida LCP dos navegadores), e a vez em que ela ficou mais tempo sem responder a nada. */
const MAIOR = `new Promise((ok) => { let v = 0, parou = 0; const ve = (type, f) => { try { new PerformanceObserver((l) => { for (const e of l.getEntries()) f(e); }).observe({ type, buffered: true }); } catch (e) {} }; ve('largest-contentful-paint', (e) => { v = e.startTime; }); ve('longtask', (e) => { parou = Math.max(parou, e.duration); }); setTimeout(() => ok([Math.round(v), Math.round(parou)]), 60); })`;

/** Código para rodar dentro da tela, com as opções embutidas. */
const olharScript = (opts) => `(${olhar.toString()})(${JSON.stringify(opts || {})})`;

module.exports = { olharScript, MAIOR };
