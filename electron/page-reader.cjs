// Leitor de tela do trama, adaptado do Copiloto (Cristian Areco, uso autorizado pelo autor).
// Roda dentro da página (executeJavaScript): lê seções, indicadores, botões, campos, menus e abas
// com o nome acessível e a posição de cada um, e acha na tela os alvos das explicações.
// Senhas, cartões e campos sensíveis nunca saem com o valor.

/* eslint-disable no-undef */
function reader(opts) {
  const o = opts || {};
  const limpo = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const norm = (s) => limpo(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
  const CONTROLES = 'a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=tab],[role=combobox],[role=textbox],[role=searchbox],[role=checkbox],[role=switch],[role=menuitem],[role=option],[contenteditable=""],[contenteditable="true"]';

  // No levantamento de uma tela inteira, os componentes dela (shadow DOM aberto) também são lidos por dentro.
  const raizes = [document];
  if (o.mapa) for (let i = 0, n = 0; i < raizes.length && raizes.length < 400; i += 1) for (const el of raizes[i].querySelectorAll('*')) { n += 1; if (n > 30000) break; if (el.shadowRoot) raizes.push(el.shadowRoot); }
  const todos = (sel) => (raizes.length === 1 ? [...document.querySelectorAll(sel)] : raizes.flatMap((r) => [...r.querySelectorAll(sel)]));
  // O mais próximo acima dele, saindo do componente quando ele acaba.
  const acima = (el, sel) => { for (let n = el; n; n = (n.getRootNode() || {}).host) { const a = n.closest(sel); if (a) return a; } return null; };
  const raizDe = (el) => { const r = el.getRootNode(); return r.getElementById ? r : document; };

  function visivel(el) {
    if (!el || !el.isConnected || !el.getClientRects().length) return false;
    if (acima(el, '[hidden],[inert],[aria-hidden="true"]')) return false;
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) !== 0;
  }
  function naTela(el) {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 1 && r.height > 1;
  }
  // Onde a pessoa escreve ou escolhe. O texto de dentro é o que ela pôs ali, e nunca serve de nome para o campo.
  const CAMPO = 'input:not([type=button]):not([type=submit]):not([type=reset]):not([type=image]),select,textarea,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"],[role=textbox],[role=searchbox],[role=combobox],[role=spinbutton]';
  // O texto de um rótulo, sem o do campo que está dentro dele.
  function rotuloDe(el) {
    if (!el || el.matches(CAMPO)) return '';
    if (!el.querySelector(CAMPO)) return limpo(el.innerText);
    const c = el.cloneNode(true);
    c.querySelectorAll(CAMPO + ',input,button').forEach((x) => x.remove());
    return limpo(c.textContent);
  }
  // O texto do botão de um componente vem de fora dele (<slot>).
  const doSlot = (el) => limpo([...el.querySelectorAll('slot')].slice(0, 10).flatMap((s) => s.assignedNodes({ flatten: true })).map((x) => (x.nodeType === 1 ? rotuloDe(x) : x.nodeValue)).join(' '));
  function nomeAcessivel(el) {
    const aria = el.getAttribute('aria-label');
    if (aria) return limpo(aria);
    const ids = el.getAttribute('aria-labelledby');
    if (ids) {
      const t = limpo(ids.split(/\s+/).map((id) => rotuloDe(raizDe(el).getElementById(id))).join(' '));
      if (t) return t;
    }
    if (el.id) {
      try {
        const l = raizDe(el).querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (l) return rotuloDe(l).slice(0, 120);
      } catch { /* id estranho */ }
    }
    const lab = el.closest('label');
    if (lab && lab !== el) {
      const t = rotuloDe(lab);
      if (t) return t.slice(0, 120);
    }
    if (el.matches('input,select,textarea')) {
      const leg = el.closest('fieldset') && el.closest('fieldset').querySelector('legend');
      if (leg) return limpo(leg.innerText);
      if (el.placeholder) return limpo(el.placeholder);
    }
    // Sem rótulo, vale a dica do campo, ou o nome que o programa deu a ele ("ctl00$corpo$txtNome" é "txtNome").
    if (el.matches(CAMPO)) return limpo(el.title || el.getAttribute('aria-placeholder') || el.getAttribute('data-placeholder') || String(el.getAttribute('name') || '').split(/[^\w-]+/).filter(Boolean).pop() || '').slice(0, 120);
    return limpo(el.innerText || el.value || (raizes.length > 1 ? doSlot(el) : '') || el.title || el.getAttribute('alt') || '').slice(0, 120);
  }
  // O nome, ou o texto que está à vista. O de um campo não conta.
  const nomeOuTexto = (el) => nomeAcessivel(el) || (el.matches(CAMPO) ? '' : limpo(el.innerText).slice(0, 80));
  function papelDe(el) {
    const r = el.getAttribute('role');
    if (r) return r;
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return 'link';
    if (tag === 'button' || tag === 'summary') return 'button';
    if (tag === 'select') return 'combobox';
    if (tag === 'textarea') return 'textbox';
    if (tag === 'input') {
      const t = (el.type || 'text').toLowerCase();
      if (t === 'checkbox' || t === 'radio') return t;
      if (['button', 'submit', 'reset'].includes(t)) return 'button';
      return t === 'search' ? 'searchbox' : 'textbox';
    }
    return el.isContentEditable ? 'textbox' : tag;
  }
  function valorDoControle(el) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'select') return limpo((el.selectedOptions && el.selectedOptions[0] && el.selectedOptions[0].text) || '');
    if (tag === 'input' || tag === 'textarea') {
      const t = (el.type || '').toLowerCase();
      const ac = (el.getAttribute('autocomplete') || '').toLowerCase();
      const quem = `${el.name} ${el.id} ${el.getAttribute('aria-label') || ''} ${el.placeholder || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (t === 'password' || /^cc-|one-time-code|password/.test(ac) || /senha|password|token|secret|cpf|cnpj|cartao|card|cvv|cvc|(^|[^a-z])(otp|pin|2fa|mfa)([^a-z]|$)|codigo.{0,6}(acesso|verific|seguran)|(verification|security|access).?code/i.test(quem)) return el.value ? '•••' : '';
      if (t === 'checkbox' || t === 'radio') return el.checked ? 'marcado' : 'desmarcado';
      if (['button', 'submit', 'reset', 'hidden'].includes(t)) return undefined;
      return limpo(el.value).slice(0, 80);
    }
    return undefined;
  }
  // Sobe do rótulo até o "cartão" que o contém (borda, sombra ou fundo arredondado).
  function cartaoDe(el) {
    let n = el;
    for (let i = 0; i < 6; i += 1) {
      n = n.parentElement;
      if (!n || n === document.body) break;
      const st = getComputedStyle(n);
      const borda = parseFloat(st.borderTopWidth) > 0 && st.borderTopStyle !== 'none';
      const sombra = st.boxShadow && st.boxShadow !== 'none';
      const fundo = st.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(st.backgroundColor);
      if (borda || sombra || (fundo && parseFloat(st.borderTopLeftRadius) > 0)) return n;
    }
    return el;
  }
  const caixa = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  };
  // Onde fica: menu lateral, topo, conteúdo...
  function regiao(el) {
    const a = acima(el, 'nav,aside,header,footer,[role=navigation],[role=banner],[role=tablist],[role=dialog],form,main');
    if (!a) return 'conteudo';
    const t = a.tagName.toLowerCase();
    const role = a.getAttribute('role') || '';
    if (t === 'nav' || role === 'navigation' || t === 'aside') return 'menu';
    if (t === 'header' || role === 'banner') return 'topo';
    if (role === 'tablist') return 'abas';
    if (role === 'dialog') return 'janela';
    if (t === 'form') return 'formulario';
    if (t === 'footer') return 'rodape';
    return 'conteudo';
  }

  /**
   * O texto que a pessoa vê. Uma página pode esconder uma ordem para a IA em letra invisível: o que não se vê não é lido, e `ocultos` conta
   * quantos pedaços ficaram de fora.
   */
  function textoVisivel(max) {
    const vistos = new Map(), cor = (c) => { const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/.exec(c || ''); return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null; };
    const fundoDe = (el) => { for (let n = el; n; n = n.parentElement) { const st = getComputedStyle(n), c = cor(st.backgroundColor); if (st.backgroundImage !== 'none') return null; if (c && c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
    const seVe = (el) => {
      if (vistos.has(el)) return vistos.get(el);
      let sim = !(el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) && !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE)$/.test(el.tagName);
      if (sim) {
        const st = getComputedStyle(el), letra = cor(st.color), fundo = letra && fundoDe(el);
        if (parseFloat(st.fontSize) < 5 || (letra && letra[3] < 0.12) || (letra && fundo && Math.abs(letra[0] - fundo[0]) + Math.abs(letra[1] - fundo[1]) + Math.abs(letra[2] - fundo[2]) < 24)) sim = false;
        let claro = 1; for (let n = el, i = 0; sim && n && i < 40; n = n.parentElement, i += 1) {
          const e = n === el ? st : getComputedStyle(n), c = n.getBoundingClientRect(); claro *= Number(e.opacity);
          if (claro < 0.1 || /inset\((?:[5-9]\d|100)%/.test(e.clipPath) || /rect\((?:0|1)px,? (?:0|1)px,? (?:0|1)px,? (?:0|1)px\)/.test(e.clip) || (e.overflow !== 'visible' && e.display !== 'inline' && e.display !== 'contents' && (c.width < 2 || c.height < 2))) sim = false;
        }
      }
      vistos.set(el, sim); return sim;
    };
    const anda = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), faixa = document.createRange(); let texto = '', ocultos = 0, bloco = null;
    for (let n = anda.nextNode(), i = 0; n && i < 20000; n = anda.nextNode(), i += 1) {
      const t = limpo(n.nodeValue), el = n.parentElement; if (!t || !el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) continue;
      let ve = seVe(el);
      if (ve) { faixa.selectNodeContents(n); const c = faixa.getBoundingClientRect(); ve = c.width > 0.5 && c.height > 0.5 && c.right + scrollX > 0 && c.bottom + scrollY > 0 && c.left + scrollX < Math.max(document.documentElement.scrollWidth, innerWidth); }
      if (!ve) { ocultos += 1; continue; }
      if (texto.length < max) { const pai = el.closest('p,li,td,th,div,section,article,h1,h2,h3,h4,h5,h6,button,a,label') || el; texto += (texto && (pai !== bloco || /^\s/.test(n.nodeValue) || /\s$/.test(texto) ) ? ' ' : '') + n.nodeValue.replace(/\s+/g, ' ').replace(/^ /, ''); bloco = pai; }
    }
    return { texto: limpo(texto).slice(0, max), ocultos };
  }

  function ler() {
    const itens = [];
    const vistos = new Set();
    const incluir = (el, rotulo, tipo, extra) => {
      const k = norm(rotulo) + '|' + tipo;
      if (!norm(rotulo) || vistos.has(k) || rotulo.length > 80 || (!o.mapa && !naTela(el))) return;
      vistos.add(k);
      const cx = caixa(el);
      // No mapa do sistema a posição é na página inteira (não só na parte visível), para casar com a foto completa.
      if (o.mapa) { cx.x += Math.round(scrollX); cx.y += Math.round(scrollY); if (cx.w < 2 || cx.h < 2) return; }
      itens.push({ rotulo, tipo, regiao: regiao(el), ...cx, ...(extra || {}) });
    };
    const h1 = todos('h1,[role=heading][aria-level="1"]')[0] || todos('h2')[0];
    for (const cab of todos('h1,h2,h3,h4,legend,dt,[role=heading]').filter(visivel).slice(0, 60)) {
      const rotulo = limpo(cab.innerText);
      const cartao = cartaoDe(cab);
      const resto = limpo(cartao.innerText).replace(rotulo, '');
      const num = resto.match(/-?\d[\d.]*(?:,\d+)?\s*%?/);
      const ehIndicador = cartao !== cab && num && resto.length < 80;
      incluir(ehIndicador ? cartao : cab, rotulo, cab.tagName === 'LEGEND' ? 'filtro' : ehIndicador ? 'indicador' : 'secao', ehIndicador ? { valor: num[0].trim() } : undefined);
    }
    const ctrls = todos(CONTROLES).filter(visivel).filter((el) => o.mapa || naTela(el)).slice(0, o.limite || 120);
    for (const el of ctrls) {
      const papel = papelDe(el);
      const tipo = ['textbox', 'searchbox', 'combobox'].includes(papel) ? 'campo' : papel === 'tab' ? 'aba' : papel === 'link' ? 'link' : ['checkbox', 'radio', 'switch'].includes(papel) ? 'opcao' : 'botao';
      const v = valorDoControle(el);
      const mais = {};
      if (o.mapa) {
        // Ajuda que o próprio sistema dá (title, descrição, exemplo do campo) e para onde o link leva.
        const d = limpo(el.getAttribute('aria-description') || el.title || (el.getAttribute('aria-describedby') || '').split(/\s+/).map((id) => (document.getElementById(id) || {}).innerText || '').join(' ') || el.placeholder || '').slice(0, 200);
        if (d && norm(d) !== norm(nomeAcessivel(el))) mais.dica = d;
        if (papel === 'link' && el.href && /^https?:/i.test(el.href)) mais.href = String(el.href).slice(0, 500);
        if (el.required || el.getAttribute('aria-required') === 'true') mais.obrigatorio = true;
      }
      incluir(el, nomeAcessivel(el), tipo, { papel, ...(v && !o.mapa ? { valor: v } : {}), ...(el.disabled ? { desativado: true } : {}), ...mais });
    }
    itens.sort((a, b) => a.y - b.y || a.x - b.x);
    return {
      titulo: limpo(h1 && h1.innerText) || document.title,
      url: location.href,
      largura: innerWidth,
      altura: innerHeight,
      itens,
      ...(o.texto ? (document.body ? textoVisivel(o.texto) : { texto: '', ocultos: 0 }) : {}),
      // Para onde a IA pode seguir dentro deste mesmo site (0.47.1). Um endereço comprido demais fica de fora, inteiro.
      ...(o.texto && !o.mapa ? { links: (() => {
        const ja = new Set(), site = (h) => h.replace(/^www\./, ''), l = [];
        for (const el of [...document.querySelectorAll('a[href]')].slice(0, 2000)) {
          if (l.length >= 80) break;
          const href = String(el.href || '').replace(/#.*$/, ''); if (!/^https?:/i.test(href) || href.length > 300 || ja.has(href) || site(el.host || '') !== site(location.host) || !visivel(el)) continue;
          ja.add(href); l.push({ nome: limpo(nomeAcessivel(el)).slice(0, 80), href });
        }
        return l;
      })() } : {}),
      ...(o.mapa ? (() => {
        const de = document.documentElement, b = document.body || de;
        const links = []; const ja = new Set();
        const poe = (href, nome, onde) => { if (!/^https?:/i.test(href) || ja.has(href) || links.length >= 500) return; ja.add(href); links.push({ nome: limpo(nome).slice(0, 80), href: href.slice(0, 500), regiao: onde }); };
        for (const el of todos('a[href]').filter(visivel).slice(0, 500)) poe(String(el.href || ''), nomeAcessivel(el), regiao(el));
        // A página que mora dentro desta (moldura) também é uma tela do sistema: ela e o que ela aponta entram na lista.
        for (const f of todos('iframe[src],frame[src]').slice(0, 20)) {
          let u; try { u = new URL(f.src); } catch { continue; }
          const r = f.getBoundingClientRect(); if (u.origin !== location.origin || (f.tagName === 'IFRAME' && (r.width < 120 || r.height < 80 || !visivel(f)))) continue;
          poe(u.href, f.title || f.name || '', 'conteudo');
          try { for (const a of [...f.contentDocument.querySelectorAll('a[href]')].filter(visivel).slice(0, 200)) poe(String(a.href || ''), nomeAcessivel(a), regiao(a)); } catch { /* ainda não abriu */ }
        }
        const p = [...document.querySelectorAll('main p, [role=main] p, p')].filter(visivel).map((x) => limpo(x.innerText)).find((t) => t.length > 40);
        const meta = document.querySelector('meta[name=description]');
        return { docW: Math.max(de.scrollWidth, innerWidth), docH: Math.max(de.scrollHeight, b.scrollHeight, innerHeight), links, resumo: limpo((meta && meta.content) || p || '').slice(0, 300), nomeDoc: limpo(document.title).slice(0, 120) };
      })() : {}),
    };
  }

  // Acha o elemento de cada alvo: nome acessível igual, depois começando igual, depois contendo; ou texto exato.
  function achar(alvo) {
    const a = norm(alvo);
    if (!a) return null;
    const cands = [...document.querySelectorAll(CONTROLES + ',h1,h2,h3,h4,legend,dt,[role=heading],label,th')].filter(visivel);
    const nomes = cands.map((el) => [el, norm(nomeAcessivel(el))]);
    let el = (nomes.find(([, n]) => n === a) || nomes.find(([, n]) => n.startsWith(a) && n.length <= a.length + 40) || nomes.find(([, n]) => n.includes(a) && n.length <= a.length + 60) || [])[0];
    if (!el) {
      const todos = document.body.getElementsByTagName('*');
      for (let i = 0; i < todos.length && i < 15000; i += 1) {
        const e = todos[i];
        if (e.childElementCount > 8 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName)) continue;
        if (norm(e.textContent) === a && visivel(e)) { if (!el || el.contains(e)) el = e; }
      }
    }
    if (!el) return null;
    const ehCab = /^(H[1-4]|LEGEND|DT)$/.test(el.tagName) || el.getAttribute('role') === 'heading';
    return o.elemento ? (ehCab ? cartaoDe(el) : el) : caixa(ehCab ? cartaoDe(el) : el);
  }

  /* ---------- Camada do Copiloto na própria página (roda num mundo isolado; o clique, no mundo das pontes, onde `tramaClique` existe) ---------- */
  if (o.camada) {
    const W = window;
    const C = W.__tramaCamada || (W.__tramaCamada = { itens: [], els: [], sel: -1, clique: false, raf: 0, host: null });
    const elDe = (alvo) => { o.elemento = true; const e = achar(alvo); o.elemento = false; return e; };
    const montar = () => {
      if (C.host && C.host.isConnected) return;
      C.host = document.createElement('trama-copiloto');
      C.host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;';
      const sh = C.host.attachShadow({ mode: 'closed' });
      sh.innerHTML = `<style>
        .m{position:fixed;border:2px solid #FF5A36;border-radius:6px;transition:all .18s;box-sizing:border-box}
        .m.on{border-width:3px;box-shadow:0 0 0 4px rgba(58,92,204,.25),0 0 0 9999px rgba(10,14,25,.32)}
        .n{position:fixed;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:#D93A17;color:#fff;font:600 11px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.3)}
        .c{position:fixed;max-width:300px;background:#fff;color:#151922;border-radius:12px;padding:12px 14px;font:13px/1.45 system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.25);border:1px solid #d5d9e1}
        .c b{display:block;font-size:13px;margin-bottom:4px}
        .c i{font-style:normal;color:#8a90a0;font-size:11px;display:block;margin-top:6px}
      </style><div id=r></div>`;
      C.root = sh.getElementById('r');
      document.documentElement.appendChild(C.host);
    };
    const desenhar = () => {
      if (!C.root) return;
      let html = '';
      C.els.forEach((el, i) => {
        if (!el || !el.isConnected) return;
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight || !r.width) return;
        html += `<div class="m${i === C.sel ? ' on' : ''}" style="left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px"></div><div class=n style="left:${r.left}px;top:${r.top}px">${i + 1}</div>`;
      });
      const it = C.itens[C.sel], el = C.els[C.sel];
      if (it && el && el.isConnected) {
        const r = el.getBoundingClientRect();
        const w = 300, below = r.bottom + 12 + 120 < innerHeight;
        const x = Math.max(8, Math.min(innerWidth - w - 8, r.left));
        const y = below ? r.bottom + 12 : Math.max(8, r.top - 12 - 110);
        const esc = (t) => String(t || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
        html += `<div class=c style="left:${x}px;top:${y}px;width:${w}px"><b>${C.sel + 1}. ${esc(it.titulo)}</b>${esc(it.texto)}<i>${C.sel + 1} de ${C.itens.length} · ← → no painel do Copiloto</i></div>`;
      }
      if (html !== C.last) { C.root.innerHTML = html; C.last = html; }
    };
    const laco = () => { desenhar(); C.raf = requestAnimationFrame(laco); };
    if (o.camada === 'mostrar') {
      montar();
      C.itens = o.itens || [];
      C.els = C.itens.map((i) => elDe(i.alvo));
      C.sel = o.sel == null ? -1 : o.sel;
      const el = C.els[C.sel];
      if (el) { const r = el.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 140) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      cancelAnimationFrame(C.raf);
      laco();
      // A página muda (SPA): procura de novo os elementos de tempos em tempos.
      clearInterval(C.busca);
      C.busca = setInterval(() => { C.els = C.itens.map((i, k) => (C.els[k] && C.els[k].isConnected ? C.els[k] : elDe(i.alvo))); }, 1200);
      return { achados: C.els.map((e) => !!e) };
    }
    if (o.camada === 'limpar') {
      cancelAnimationFrame(C.raf); clearInterval(C.busca);
      C.itens = []; C.els = []; C.sel = -1;
      if (C.host) C.host.remove();
      C.host = null; C.last = '';
      return true;
    }
    if (o.camada === 'clique') {
      C.clique = !!o.ligado;
      if (!C.ouvindo) {
        C.ouvindo = true;
        // Só observa: o clique segue normal para a página.
        document.addEventListener('click', (ev) => {
          if (!W.__tramaCamada.clique || !ev.isTrusted || !W.tramaClique) return; // clique que a própria página inventa não conta
          const t = ev.target instanceof Element ? ev.target : null;
          if (!t) return;
          const el = t.closest(CONTROLES) || t.closest('h1,h2,h3,h4,label,th,li,td') || t;
          const nome = nomeOuTexto(el);
          if (!nome || nome.length > 80) return;
          const r = el.getBoundingClientRect();
          const tag = el.tagName;
          const tipo = /^(A)$/.test(tag) ? 'link' : /^(INPUT|TEXTAREA|SELECT)$/.test(tag) ? 'campo' : el.getAttribute('role') === 'tab' ? 'aba' : 'botao';
          W.tramaClique({ rotulo: nome, tipo, x: r.left, y: r.top, w: r.width, h: r.height, largura: innerWidth, altura: innerHeight });
        }, true);
      }
      return true;
    }
    return null;
  }

  // O que está neste ponto: o controle (ou o cartão do título) mais próximo, com nome e caixa.
  if (o.ponto) {
    const el0 = document.elementFromPoint(Number(o.ponto.x) || 0, Number(o.ponto.y) || 0);
    if (!el0) return null;
    let el = el0.closest(CONTROLES);
    if (!el) {
      const cab = el0.closest('h1,h2,h3,h4,legend,dt,[role=heading],label,th');
      el = cab || el0;
      if (!cab) {
        // Sobe até um bloco com texto curto e próprio (um cartão, um indicador, um item de menu).
        for (let n = el0, i = 0; n && n !== document.body && i < 5; n = n.parentElement, i += 1) {
          const t = limpo(n.innerText);
          if (t && t.length <= 80) { el = n; break; }
        }
      }
    }
    const nome = nomeOuTexto(el);
    return { rotulo: nome.length <= 80 ? nome : '', ...caixa(el) };
  }
  if (o.alvos) {
    // Também diz o que está em foco (o último botão/campo clicado), para a explicação acompanhar o clique.
    const a = document.activeElement;
    const foco = a && a !== document.body && a !== document.documentElement ? nomeOuTexto(a) : '';
    return { largura: innerWidth, altura: innerHeight, caixas: o.alvos.map((t) => achar(t)), foco, url: location.href };
  }
  if (o.conferir) {
    // Conferência do manual: o nome real do elemento de cada alvo ('' = não existe hoje) e os nomes de tudo que é clicável.
    o.elemento = true;
    const achados = o.conferir.map((t) => { const el = achar(t); return el ? nomeOuTexto(el).slice(0, 80) : ''; });
    o.elemento = false;
    const vistos = new Set(); const nomes = [];
    for (const el of [...document.querySelectorAll(CONTROLES + ',h1,h2,h3,h4,legend,[role=heading]')].filter(visivel).slice(0, 600)) {
      const n = nomeAcessivel(el); const k = norm(n);
      if (!k || n.length > 80 || vistos.has(k)) continue;
      vistos.add(k); nomes.push(n);
    }
    return { url: location.href, achados, nomes: nomes.slice(0, 400) };
  }
  if (o.rolarAte) {
    const c = achar(o.rolarAte);
    if (c && (c.y < 0 || c.y + c.h > innerHeight)) scrollBy({ top: c.y - innerHeight / 3, behavior: 'smooth' });
    return c;
  }
  return ler();
}

/** Código para executeJavaScript, com as opções embutidas. */
const readerScript = (opts) => `(${reader.toString()})(${JSON.stringify(opts || {})})`;

module.exports = { readerScript };
