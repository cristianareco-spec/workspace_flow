/**
 * Editor de telas (0.42): a sessão de verdade com um disco e uma página de mentira. A "página" é montada do arquivo que
 * está no disco naquele instante, como se o servidor do projeto recarregasse na hora. Serve para provar o que não
 * precisa de navegador: quem pode mandar gravar, o que acontece quando a página some, e o desfazer do que foi salvo.
 */
import { Sessao } from '../../src/data/telas/sessao.ts';
import { atributo, classesEm, colunaDe, ler, linhaDe } from '../../src/data/telas/codigo.ts';

export const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
export async function ate(f, ms = 4000) { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await pausa(20); } }

const PX = { 'padding-left': /paddingLeft:\s*(\d+)/, 'padding-top': /paddingTop:\s*(\d+)/ };

export function mundo(arquivos, { arquivo = Object.keys(arquivos)[0], op = {} } = {}) {
  const disco = new Map(Object.entries(arquivos).map(([a, t], i) => [a, { texto: t, mtime: 1000 + i }])), gravados = [], chamadas = []; let relogio = 5000;
  /** O que dá errado de propósito: a página não mede (`cega`), não responde (`muda`), não diz o esperado, ou quebrou. */
  const defeito = { cega: false, muda: false, semEsperado: false, quebrou: false };
  const io = {
    root: '/p/loja', ler: async (a) => (disco.has(a) ? { ...disco.get(a) } : null), buscar: async (t) => [...disco].filter(([, d]) => d.texto.includes(t)).map(([a]) => ({ arquivo: a, linha: 1 })),
    gravar: async (a, t, m) => { const d = disco.get(a); if (d && m && Math.abs(d.mtime - m) > 2) throw new Error('O arquivo mudou no disco depois que foi lido.'); const mtime = ++relogio; disco.set(a, { texto: t, mtime }); gravados.push({ a, t }); return { mtime }; },
  };
  /** De fora: outra pessoa, o servidor ou um agente mexe no arquivo. */
  const mexer = (a, t) => disco.set(a, { texto: t, mtime: ++relogio });
  // a "página": um elemento por elemento do arquivo, com o estilo que o código manda
  const dom = () => {
    const t = disco.get(arquivo).texto, l = ler(t, arquivo), out = [], filhos = new Map(); if (!l) return out;
    l.elementos.forEach((e, i) => {
      const n = filhos.get(e.pai) ?? 0; filhos.set(e.pai, n + 1); const lugar = e.pai >= 0 ? [...out[e.pai].lugar, n] : [n], abre = t.slice(e.de, e.abreAte);
      out.push({ i, tag: e.tag.toLowerCase(), classes: classesEm(l, atributo(e, 'className', 'class')).flatMap((p) => p.fichas.map((f) => f.t)), textos: e.textos.map((x) => x.valor.replace(/\s+/g, ' ').trim()), css: Object.fromEntries(Object.entries(PX).map(([p, re]) => [p, `${re.exec(abre)?.[1] ?? 0}px`])), chave: `S|${arquivo}:${linhaDe(t, e.de)}:${colunaDe(t, e.de) + 1}`, lugar, pai: e.pai });
    });
    return out;
  };
  const em = (lugar) => dom().find((e) => JSON.stringify(e.lugar) === JSON.stringify(lugar)) ?? null;
  let sel = null, atual = [], n = 0;
  const trilha = (e) => { const d = dom(), l = []; for (let x = e; x; x = d[x.pai]) l.unshift({ tag: x.tag, componente: '', classes: x.classes.join(' ') }); return [{ tag: 'body', componente: '', classes: '' }, ...l]; };
  const curto = (e) => ({ chave: e.chave, tag: e.tag, classes: e.classes, textos: e.textos, trilha: trilha(e), lugar: e.lugar });
  const comPrevia = (e) => { const c = { ...e.css }; for (const p of atual) if (p.chaves.includes(e.chave)) Object.assign(c, p.por); return c; };
  const ficha = (e) => e && ({ n: ++n, tag: e.tag, tipo: '', componente: 'L', classes: e.classes, nasceu: { chave: e.chave }, donos: [], iguais: 1, outras: [], textos: e.textos, caixa: { x: 0, y: 0, w: 100, h: 20 }, css: e.css, agora: comPrevia(e), manda: Object.fromEntries(Object.keys(PX).map((p) => [p, { linha: true }])), ativas: e.classes, regras: [], trilha: trilha(e), lugar: e.lugar, pai: 'block row', filhos: 0, solta: false });
  const api = {
    servidor: () => ({ vite: false, next: false, vivo: true }), tema: () => null, valores: (l) => l.map(() => ''), pegar: () => null, modulos: () => [], marcar: () => null, deFora: () => null, sair: () => null, escrever: () => null, tecla: () => null,
    chaves: () => dom().map(curto), parecidos: (tag) => dom().filter((e) => e.tag === tag).map(curto), quebrou: () => defeito.quebrou,
    fichaDe: (lugar, tag) => { const e = em(lugar); return e && e.tag === tag ? ficha(e) : null; }, ficha: () => (sel ? ficha(em(sel)) : null), escolher: (lugar) => { sel = lugar; return null; },
    mostrar: (l) => { atual = l; const e = sel && em(sel); return e ? { caixa: { x: 0, y: 0, w: 100, h: 20 }, css: comPrevia(e) } : null; },
    esperado: () => (defeito.semEsperado ? null : dom().filter((e) => atual.some((p) => p.chaves.includes(e.chave))).map((e) => ({ lugar: e.lugar, tag: e.tag, css: Object.fromEntries(atual.filter((p) => p.chaves.includes(e.chave)).flatMap((p) => Object.keys(p.por)).map((k) => [k, comPrevia(e)[k]])) }))),
    medir: (l) => l.map((x) => { if (defeito.cega) return null; const e = em(x.lugar); return e && e.tag === x.tag ? { css: Object.fromEntries(x.props.map((p) => [p, e.css[p] ?? ''])), texto: e.textos.join(' ') } : null; }),
    quantos: (p) => dom().filter((e) => p.chaves.includes(e.chave)).length,
  };
  const pagina = {
    url: () => 'http://localhost:5173/', recarregar: () => { chamadas.push('recarregar'); setTimeout(() => { void s.carregou().then(() => s.aviso({ t: 'pronta' })); }, 30); },
    rodar: async (c) => { if (defeito.muda) return null; const m = /^window\.__telas\?\.(\w+)\(([\s\S]*)\)$/.exec(c); if (!m) return null; chamadas.push(m[1]); const f = api[m[1]]; return f ? f(...JSON.parse(`[${m[2]}]`)) ?? null : null; },
  };
  const s = new Sessao(io, { pressa: 0.06, ...op }); s.ligar(pagina);
  const abrir = async () => { await s.carregou(); s.aviso({ t: 'pronta' }); await pausa(900); };
  /** Escolhe o elemento que tem este texto, como a página avisa quando a pessoa clica. */
  const escolher = async (texto) => { const e = dom().find((x) => x.textos.includes(texto)); sel = e.lugar; s.aviso({ t: 'escolheu', el: ficha(e) }); await ate(() => !s.vista().achando && s.vista().el); await pausa(60); return s.vista().lugar; };
  /** Muda e espera o plano ficar pronto. */
  const mudar = async (valores) => { s.mudar(valores); await pausa(80); };
  return { s, io, disco, mexer, dom, abrir, escolher, mudar, texto: (a = arquivo) => disco.get(a).texto, gravados, chamadas, api, ficha, defeito, pagina };
}
