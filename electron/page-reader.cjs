// Leitor de tela do Trama, adaptado do Copiloto (Cristian Areco, uso autorizado pelo autor).
// Roda dentro da página (executeJavaScript): lê seções, indicadores, botões, campos, menus e abas
// com o nome acessível e a posição de cada um, e acha na tela os alvos das explicações.
// Senhas, cartões e campos sensíveis nunca saem com o valor.

/* eslint-disable no-undef */
function reader(opts) {
  const o = opts || {};
  const limpo = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const norm = (s) => limpo(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
  const CONTROLES = 'a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=tab],[role=combobox],[role=textbox],[role=searchbox],[role=checkbox],[role=switch],[role=menuitem],[role=option],[contenteditable=""],[contenteditable="true"]';

  function visivel(el) {
    if (!el || !el.isConnected || !el.getClientRects().length) return false;
    if (el.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) !== 0;
  }
  function naTela(el) {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 1 && r.height > 1;
  }
  function nomeAcessivel(el) {
    const aria = el.getAttribute('aria-label');
    if (aria) return limpo(aria);
    const ids = el.getAttribute('aria-labelledby');
    if (ids) {
      const t = limpo(ids.split(/\s+/).map((id) => (document.getElementById(id) || {}).innerText || '').join(' '));
      if (t) return t;
    }
    if (el.id) {
      try {
        const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (l) return limpo(l.innerText);
      } catch { /* id estranho */ }
    }
    const lab = el.closest('label');
    if (lab && lab !== el) return limpo(lab.innerText).slice(0, 120);
    if (el.matches('input,select,textarea')) {
      const leg = el.closest('fieldset') && el.closest('fieldset').querySelector('legend');
      if (leg) return limpo(leg.innerText);
      if (el.placeholder) return limpo(el.placeholder);
    }
    return limpo(el.innerText || el.value || el.title || el.getAttribute('alt') || '').slice(0, 120);
  }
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
      if (t === 'password' || ac.startsWith('cc-') || /senha|password|token|cpf|cartao|card/i.test(`${el.name} ${el.id}`)) return el.value ? '•••' : '';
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
    const a = el.closest('nav,aside,header,footer,[role=navigation],[role=banner],[role=tablist],[role=dialog],form,main');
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

  function ler() {
    const itens = [];
    const vistos = new Set();
    const incluir = (el, rotulo, tipo, extra) => {
      const k = norm(rotulo) + '|' + tipo;
      if (!norm(rotulo) || vistos.has(k) || rotulo.length > 80 || !naTela(el)) return;
      vistos.add(k);
      itens.push({ rotulo, tipo, regiao: regiao(el), ...caixa(el), ...(extra || {}) });
    };
    const h1 = document.querySelector('h1,[role=heading][aria-level="1"]') || document.querySelector('h2');
    for (const cab of [...document.querySelectorAll('h1,h2,h3,h4,legend,dt,[role=heading]')].filter(visivel).slice(0, 60)) {
      const rotulo = limpo(cab.innerText);
      const cartao = cartaoDe(cab);
      const resto = limpo(cartao.innerText).replace(rotulo, '');
      const num = resto.match(/-?\d[\d.]*(?:,\d+)?\s*%?/);
      const ehIndicador = cartao !== cab && num && resto.length < 80;
      incluir(ehIndicador ? cartao : cab, rotulo, cab.tagName === 'LEGEND' ? 'filtro' : ehIndicador ? 'indicador' : 'secao', ehIndicador ? { valor: num[0].trim() } : undefined);
    }
    const ctrls = [...document.querySelectorAll(CONTROLES)].filter(visivel).filter(naTela).slice(0, o.limite || 120);
    for (const el of ctrls) {
      const papel = papelDe(el);
      const tipo = ['textbox', 'searchbox', 'combobox'].includes(papel) ? 'campo' : papel === 'tab' ? 'aba' : papel === 'link' ? 'link' : ['checkbox', 'radio', 'switch'].includes(papel) ? 'opcao' : 'botao';
      const v = valorDoControle(el);
      incluir(el, nomeAcessivel(el), tipo, { papel, ...(v ? { valor: v } : {}), ...(el.disabled ? { desativado: true } : {}) });
    }
    itens.sort((a, b) => a.y - b.y || a.x - b.x);
    return {
      titulo: limpo(h1 && h1.innerText) || document.title,
      url: location.href,
      largura: innerWidth,
      altura: innerHeight,
      itens,
      ...(o.texto ? { texto: limpo(document.body ? document.body.innerText : '').slice(0, o.texto) } : {}),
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
    return caixa(ehCab ? cartaoDe(el) : el);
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
    const nome = nomeAcessivel(el) || limpo(el.innerText).slice(0, 80);
    return { rotulo: nome.length <= 80 ? nome : '', ...caixa(el) };
  }
  if (o.alvos) {
    // Também diz o que está em foco (o último botão/campo clicado), para a explicação acompanhar o clique.
    const a = document.activeElement;
    const foco = a && a !== document.body && a !== document.documentElement ? (nomeAcessivel(a) || limpo(a.innerText).slice(0, 80)) : '';
    return { largura: innerWidth, altura: innerHeight, caixas: o.alvos.map((t) => achar(t)), foco, url: location.href };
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
