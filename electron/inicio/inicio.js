// A página inicial do navegador e a página que diz por que um site não abriu (0.46). Quem manda os dados é electron/browser.cjs, em `nav:state`.
// Nome e endereço de site vêm da internet: entram na tela sempre como texto, nunca como código da página.
const Inicio = (() => {
  const S = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = {
    star: S('<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>'), grade: S('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    abas: S('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M10 4v5.5"/>'), hora: S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), mais: S('<path d="M12 5v14M5 12h14"/>'), x: S('<path d="M18 6 6 18M6 6l12 12"/>'), seta: S('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    volta: S('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'), tela: S('<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>'), foto: S('<path d="M4 8a2 2 0 0 1 2-2h2l2-2h4l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>'),
    copiloto: S('<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'),
  };
  const $ = (id) => document.getElementById(id), ICONES = Object.create(null);
  /** Monta um pedaço da tela. `html` só recebe os desenhos daqui de cima. */
  const h = (tag, p = {}, ...f) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(p)) { if (v == null || v === false) continue; if (k === 'html') e.innerHTML = v; else if (typeof v === 'function') e.addEventListener(k, v); else e.setAttribute(k, v === true ? '' : v); } e.append(...f.filter((x) => x != null && x !== false)); return e; };
  // as cores livres do trama, para o site que não tem ícone
  const CORES = ['#FFEBDD #8A3A06', '#FDE7EF #8C1D47', '#EFEAFD #4A2F9E', '#E6EEFD #1F3F94', '#E3F5EA #0C5B32', '#FFF7DB #6B5300'];
  const letra = (site, tam) => { const s = site || '?', [fundo, tinta] = CORES[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % CORES.length].split(' '); return h('span', { class: 'ini-letra', style: `--t:${tam}px;--fundo:${fundo};--tinta:${tinta}`, 'aria-hidden': 'true' }, (s.match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase()); };
  const icone = (site, tam) => { if (!ICONES[site]) return letra(site, tam); const i = h('img', { src: ICONES[site], width: tam, height: tam, alt: '', draggable: 'false' }); i.addEventListener('error', () => i.replaceWith(letra(site, tam))); return i; };
  const quando = (em) => { const m = Math.floor((Date.now() - em) / 60000), d = new Date(em), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(em).setHours(0, 0, 0, 0)) / 86400000); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : dias < 1 || m < 720 ? `há ${Math.floor(m / 60)} h` : dias === 1 ? 'ontem' : dias < 7 ? `há ${dias} dias` : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', ''); };
  const titulo = (ic, texto, tom, ...lado) => h('div', { class: `ini-tit${tom ? ` t-${tom}` : ''}` }, h('i', { html: ic, 'aria-hidden': 'true' }), h('h2', {}, texto), ...lado);
  /** Botão que leva a um site: clique abre aqui, Ctrl ou o botão do meio abre ao fundo. */
  const leva = (url, p, ...f) => h('button', { type: 'button', title: url, click: (e) => (e.ctrlKey || e.metaKey ? nav.fundo(url) : nav.go(url)), auxclick: (e) => { if (e.button === 1) nav.fundo(url); }, ...p }, ...f);

  /* ---------- as partes: cada uma só se refaz quando o que ela mostra muda, e o teclado não perde o lugar ---------- */
  const parte = (nome, faz) => { const e = h('section', { id: `ini-${nome}`, hidden: true }); let k = ''; return { e, pinta: (dado) => {
    // o ícone conta só para quem o mostra: o de outro site que chega não refaz a lista embaixo do clique
    const n = JSON.stringify(dado, (c, v) => (c === 'site' ? [v, ICONES[v]?.length, ICONES[v]?.slice(-24)] : v)); if (n === k) return; k = n;
    const b = () => [...e.querySelectorAll('button')], onde = b().indexOf(document.activeElement); e.replaceChildren(...faz(dado).filter(Boolean)); e.hidden = !e.childNodes.length; if (onde >= 0) (b()[Math.min(onde, b().length - 1)] ?? campo).focus();
  } }; };
  const favoritos = parte('favs', (l) => [titulo(IC.star, 'Favoritos', 'voce'), !l.length ? h('button', { type: 'button', class: 'ini-primeiro', id: 'ini-novo', click: () => abreForm(true) }, h('span', { html: IC.mais, style: 'display:contents' }), 'Guardar o primeiro favorito') : h('div', { class: 'ini-favs' },
    ...l.map((f) => leva(f.url, { class: 'ini-fav', contextmenu: (e) => { e.preventDefault(); nav.favMenu(f.url, e.clientX, e.clientY); } }, icone(f.site, 34), h('span', {}, f.titulo))),
    h('button', { type: 'button', class: 'ini-fav novo', id: 'ini-novo', click: () => abreForm(true) }, h('i', { html: IC.mais, 'aria-hidden': 'true' }), h('span', {}, 'Adicionar')))]);
  const espacos = parte('esps', (l) => (l.length ? [titulo(IC.grade, 'Dos seus espaços'), h('div', { class: 'ini-esps' }, ...l.map((e) => h('div', { class: 'ini-esp' }, h('b', { title: e.nome }, h('span', {}, e.nome)), h('ul', {}, ...e.sites.map((s) => h('li', {}, leva(s.url, { class: 'ini-chip' }, icone(s.site, 18), h('span', {}, s.titulo))))))))] : []));
  const linha = (item, ic, nome, site, fim, ...mais) => h('li', { class: 'ini-l' }, item(ic, h('b', {}, nome), site && site !== nome && h('small', {}, site), fim), ...mais);
  const abertas = parte('abertas', (l) => (l.length ? [titulo(IC.abas, 'Abertas agora'), h('ul', {}, ...l.map((a) => linha((...f) => h('button', { type: 'button', click: () => nav.troca(a.id) }, ...f), icone(a.site, 20), a.titulo, a.site)))] : []));
  const recentes = parte('recentes', (l) => (l.length ? [titulo(IC.hora, 'Visitados há pouco', '', h('button', { type: 'button', click: () => { nav.esquece(''); avisa('O histórico foi limpo.', true); } }, 'Limpar')), h('ul', {}, ...l.map((r) => linha((...f) => leva(r.url, {}, ...f), icone(r.site, 20), r.titulo, r.site, h('time', { 'data-em': r.em }, quando(r.em)),
    h('button', { type: 'button', class: 'fora', html: IC.x, title: 'Tirar da lista', 'aria-label': `Tirar ${r.titulo} da lista`, click: () => { nav.esquece(r.url); avisa('Saiu dos visitados.', true); } }))))] : []));
  const dicas = parte('dicas', (sim) => (sim ? [titulo(IC.seta, 'O que dá para fazer com uma página aberta'), h('ul', { class: 'ini-dicas' }, ...[[IC.tela, 'Tela ao vivo', 'Leva a página para o quadro, funcionando.'], [IC.foto, 'Capturar', 'Guarda a imagem da página no quadro.'], [IC.copiloto, 'Copiloto', 'Explica a tela e cada botão dela.']].map(([ic, b, t]) => h('li', { html: ic }, h('div', {}, h('b', {}, b), t))))] : []));
  const volta = parte('volta', (n) => (n ? [h('div', { class: 'ini-volta' }, h('button', { type: 'button', click: () => nav.reabre(true) }, h('span', { html: IC.volta, style: 'display:contents' }), n === 1 ? 'Reabrir a aba da última vez' : `Reabrir as ${n} abas da última vez`), h('button', { type: 'button', html: IC.x, title: 'Não reabrir', 'aria-label': 'Não reabrir', click: () => { nav.reabre(false); campo.focus(); } }))] : []));

  /* ---------- o campo, com o fio em volta ---------- */
  const campo = h('input', { id: 'inicio-campo', placeholder: 'Pesquise ou digite um endereço', 'aria-label': 'Pesquise ou digite um endereço', autocomplete: 'off', spellcheck: 'false' }), sugs = h('div', { class: 'ini-sugs', id: 'inicio-sugs', role: 'listbox' });
  const form = h('form', { class: 'ini-campo', submit: (e) => { e.preventDefault(); if (campo.value.trim()) vai(campo.value); } },
    h('div', { class: 'ini-caixa' }, h('span', { html: S('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'), style: 'display:contents' }), campo, h('button', { class: 'ini-ir', html: IC.seta, title: 'Abrir', 'aria-label': 'Abrir' }), h('span', { html: '<svg class="ini-fio" aria-hidden="true"><rect x="1" y="1" rx="28" pathLength="100" style="width:calc(100% - 2px);height:calc(100% - 2px)"/></svg>', style: 'display:contents' })), sugs);

  /* ---------- guardar um favorito escrito à mão ---------- */
  const url = h('input', { placeholder: 'Endereço, como loja.com.br', 'aria-label': 'Endereço do site', spellcheck: 'false', autocomplete: 'off' }), nome = h('input', { placeholder: 'Nome (se quiser)', 'aria-label': 'Nome do favorito', maxlength: '80', autocomplete: 'off' }), falta = h('p', { role: 'alert' });
  const add = h('form', { class: 'ini-add', hidden: true, submit: async (e) => { e.preventDefault(); const r = await nav.favorita(url.value.trim(), nome.value.trim()); if (r === 'ok') abreForm(false); else { falta.textContent = r === 'ja' ? 'Este site já está nos favoritos.' : 'Escreva o endereço do site, como loja.com.br.'; url.focus(); } }, keydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); abreForm(false); } } }, url, nome, h('button', { class: 'p' }, 'Guardar'), h('button', { type: 'button', click: () => abreForm(false) }, 'Cancelar'), falta);
  const abreForm = (sim) => { add.hidden = !sim; url.value = nome.value = falta.textContent = ''; if (sim) url.focus(); else $('ini-novo')?.focus(); };
  add.addEventListener('input', () => { falta.textContent = ''; });

  const capa = h('main', { class: 'capa', id: 'capa' }), casa = h('div', { class: 'ini' },
    h('div', { class: 'ini-marca', html: '<svg viewBox="0 0 512 512" aria-hidden="true"><g transform="translate(110.83 394.99) scale(1.6890)"><path fill="#FFFFFF" d="M80.6 2.86Q61.1 2.86 48.49 -3.12Q35.88 -9.1 29.64 -21.19Q23.4 -33.28 23.4 -51.48V-93.86H14.56Q6.24 -93.86 1.69 -98.28Q-2.86 -102.7 -2.86 -111.02Q-2.86 -119.34 1.69 -123.63Q6.24 -127.92 14.56 -127.92H23.4V-144.04Q23.4 -155.48 29.38 -161.46Q35.36 -167.44 46.54 -167.44Q57.72 -167.44 63.7 -161.46Q69.68 -155.48 69.68 -144.04V-127.92H91.0Q99.58 -127.92 104.13 -123.63Q108.68 -119.34 108.68 -111.02Q108.68 -102.7 104.13 -98.28Q99.58 -93.86 91.0 -93.86H69.68V-53.04Q69.68 -43.42 74.23 -38.87Q78.78 -34.32 88.66 -34.32Q92.3 -34.32 95.68 -35.1Q99.06 -35.88 101.92 -35.88Q106.08 -36.14 108.68 -33.41Q111.28 -30.68 111.28 -21.06Q111.28 -13.26 108.94 -7.93Q106.6 -2.6 100.62 -0.26Q96.98 1.04 90.74 1.95Q84.5 2.86 80.6 2.86Z"/><circle fill="#0A0A0A" cx="146.76" cy="-28" r="28"/></g></svg>' }),
    form, volta.e, favoritos.e, add, espacos.e, h('div', { class: 'ini-duas' }, abertas.e, recentes.e), dicas.e);
  favoritos.e.after(add);

  /* ---------- por que não abriu ---------- */
  const nao = h('div', { class: 'nao' }); let motivo = null, naoK = '';
  const pintaNao = (f) => { const k = JSON.stringify(f); if (k === naoK) return; naoK = k; nao.replaceChildren(
    h('span', { html: '<svg viewBox="0 0 220 92" aria-hidden="true"><path d="M4 40C34 40 44 22 66 30s18 26 30 20M216 40c-30 0-38-18-60-12s-14 24-24 24"/><circle cx="114" cy="80" r="8"/></svg>', style: 'display:contents' }),
    h('h2', { role: 'alert' }, f.titulo), h('p', {}, f.texto), h('code', { title: f.url }, f.url), h('div', {}, h('button', { type: 'button', class: 'p', click: () => nav.reload() }, f.botao || 'Tentar de novo'), h('button', { type: 'button', click: () => nav.inicio() }, 'Página inicial'))); };
  // a internet voltou: a página que esperava por ela abre sozinha
  addEventListener('online', () => nav.online());
  setInterval(() => { for (const t of capa.querySelectorAll('time[data-em]')) t.textContent = quando(Number(t.dataset.em)); }, 60000);

  /* ---------- o que a pessoa escreveu e ainda não mandou fica com a aba ---------- */
  const rascunhos = new Map(); let mexeu = false, sobrou = null;
  campo.addEventListener('input', () => { mexeu = !!campo.value; });
  const guarda = () => { if (tipo !== 'inicio' || aba == null) return; const r = { campo: mexeu ? campo.value : '', aberto: !add.hidden, url: url.value, nome: nome.value }; if (r.campo || r.aberto) rascunhos.set(aba, r); else rascunhos.delete(aba); };
  const devolve = (id) => { const r = rascunhos.get(id); campo.value = r?.campo ?? ''; mexeu = !!campo.value; add.hidden = !r?.aberto; url.value = r?.url ?? ''; nome.value = r?.nome ?? ''; falta.textContent = ''; };

  let vai = () => {}, avisa = () => {}, aba = null, tipo = '', quer = false, ultimo = null;
  const foca = () => { if (tipo === 'inicio') { quer = false; campo.focus(); } };
  return {
    /** `sugestoes(campo, lista, aoEscolher)` é a mesma busca da barra de endereço. `toast(texto, desfazer)` é o aviso da janela. */
    monta: ({ sugestoes, toast, ir }) => { avisa = toast; $('chrome').after(capa); const lista = sugestoes(campo, sugs, ir); vai = (v) => { lista.esconde(); mexeu = false; ir(v); }; nav.onFocusInicio(() => { quer = true; foca(); }); nav.onIcones((m, todos) => { if (todos) for (const k of Object.keys(ICONES)) delete ICONES[k]; Object.assign(ICONES, m); if (ultimo) Inicio.mostra(ultimo); }); },
    icone, tem: (site) => !!ICONES[site],
    foca: () => { quer = true; foca(); },
    /** O texto que estava pela metade no campo do meio quando o site chegou nesta aba. Vai para a barra, uma vez só. */
    sobra: () => { const t = tipo === 'inicio' ? (mexeu ? campo.value : '') : sobrou?.aba === aba ? sobrou.texto : ''; sobrou = null; return t; },
    mostra: (s) => {
      ultimo = s; const c = s.cobre, mudou = (c?.tipo ?? '') !== tipo || (c && s.current !== aba);
      if (mudou || s.current !== aba) {
        guarda(); if (tipo === 'inicio' && s.current === aba) { sobrou = mexeu ? { aba, texto: campo.value } : null; rascunhos.delete(aba); mexeu = false; }
        for (const k of rascunhos.keys()) if (!s.tabs.some((t) => t.id === k)) rascunhos.delete(k);
      }
      if (c && mudou) { capa.replaceChildren(c.tipo === 'falha' ? nao : casa); capa.scrollTop = 0; devolve(c.tipo === 'inicio' ? s.current : null); capa.classList.remove('entra'); void capa.offsetWidth; capa.classList.add('entra'); }
      tipo = c?.tipo ?? ''; aba = s.current; motivo = tipo === 'falha' ? c : null; capa.classList.toggle('on', !!c); capa.classList.toggle('abrindo', !!c && s.loading && s.url !== 'about:blank');
      if (tipo === 'falha') pintaNao(c);
      if (tipo === 'inicio') { volta.pinta(c.ultimas.length); favoritos.pinta(c.favoritos); espacos.pinta(c.espacos); abertas.pinta(c.abertas.map(({ id, titulo: t, site }) => ({ id, titulo: t, site }))); recentes.pinta(c.recentes); dicas.pinta(!c.favoritos.length && !c.espacos.length && !c.abertas.length && !c.recentes.length && !c.ultimas.length); if (quer) foca(); }
    },
  };
})();
