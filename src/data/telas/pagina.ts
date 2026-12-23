/**
 * O que roda dentro da página do projeto enquanto a pessoa mexe nela (0.42): escolher, esticar, puxar os espaços,
 * escrever, mostrar a prévia e contar quem manda em cada estilo. Quem decide o que muda no código é data/telas/planejar.ts.
 *
 * A função vai inteira como texto para a página: ela não pode usar nada de fora dela mesma, só o que chega em `cfg`.
 * Nada daqui fica no projeto: a prévia é desfeita antes de salvar e ao sair, e a página volta a ser como era.
 */
import { DE_FORA } from './mapa.ts';
import { GRUPOS } from './tailwind.ts';
import type { Manda, RegraVista } from './planejar.ts';

export type Caixa = { x: number; y: number; w: number; h: number };
/** Onde o elemento nasceu. `chave` é igual em todos os que vieram da mesma linha do código. */
export type Nasceu = { chave: string; /** O componente usado ali, quando não é uma tag da página. */ nome?: string; /** Arquivo que a página conta, sem a linha (Vue). */ arquivo?: string };
export type NaTela = {
  /** Número da escolha: resposta de uma escolha antiga não vale. */ n: number; tag: string; tipo: string; /** A função que desenha o elemento. */ componente: string; classes: string[];
  nasceu: Nasceu; donos: Nasceu[]; /** Quantos elementos vieram da mesma linha. */ iguais: number; /** Outras chaves da página que apontam para os mesmos arquivos (versões antigas do módulo). */ outras: string[];
  /** Textos escritos direto nele. */ textos: string[]; caixa: Caixa; /** Como está no código. */ css: Record<string, string>; /** Como a tela mostra agora, com as mudanças. */ agora: Record<string, string>; manda: Record<string, Manda>; ativas: string[]; regras: RegraVista[];
  /** De fora para dentro, até ele. */ trilha: { tag: string; componente: string; classes: string }[]; /** Caminho na página: serve para achar de novo depois de recarregar. */ lugar: number[];
  /** Em volta dele: flex, grid ou outro. */ pai: string; filhos: number; solta: boolean;
};
/** Um elemento da página contado em poucas palavras, para achar os que vieram do mesmo lugar do código. */
export type Curto = Pick<NaTela, 'tag' | 'classes' | 'textos' | 'trilha' | 'lugar'> & { chave: string };
/** Como um elemento tem de ficar depois de salvo: só o que mudou nele. */
export type Medida = { lugar: number[]; tag: string; css: Record<string, string>; /** O texto direto dele, de ponta a ponta. */ texto?: string };
export type TemaDaPagina = { rem: number; vars: Record<string, string>; cores: [string, number][]; nomes: [string, number][]; sombras: [string, number][]; raios: [number, number][]; tw: '' | '3' | '4'; react: string; vue: boolean };
/** O servidor de desenvolvimento. `vivo`: a página se atualiza sozinha quando um arquivo muda. */
export type Servidor = { vite: boolean; next: boolean; vivo: boolean };
/** O que a página avisa. */
export type Aviso =
  | { t: 'pronta' } | { t: 'nada' } | { t: 'escolheu'; el: NaTela } | { t: 'caixa'; caixa: Caixa | null }
  | { t: 'muda'; valores: Record<string, string>; gesto: number; fim: boolean } | { t: 'pega'; parte: string } | { t: 'larga' }
  | { t: 'texto?'; de: string } | { t: 'texto'; de: string; para: string; fim: '' | 'sim' | 'nao' } | { t: 'mexeu' } | { t: 'tecla'; k: 'desfazer' | 'refazer' | 'salvar' | 'sair' };
/** Uma mudança a mostrar: em quem, o que sai e o que entra. */
export type NaPrevia = { chaves: string[]; /** Só os que têm estas classes. */ tem?: string[]; /** Só os que vêm deste uso do componente. */ dono?: { i: number; chaves: string[] }; regra?: { folha: string; caminho: string[] }; tirar: string[]; por: Record<string, string>; texto?: { de: string; para: string } };

/** As propriedades que o painel mexe. `border-color` e `border-style` valem pelos quatro lados. */
export const PROPS = [...GRUPOS.flatMap((g) => g.partes), 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align', 'color', 'background-color', 'background-image', 'border-color', 'border-style', 'opacity', 'box-shadow', 'justify-content', 'align-items', 'justify-items', 'flex-direction'];
type Cfg = { fora: string; props: string[]; escala: number; modo: 'editar' | 'usar'; css: string };
const ESTILO = `
:host{all:initial}
*{box-sizing:border-box;font:600 11px/1.45 "Inter Variable",Inter,system-ui,sans-serif}
.vidro{position:fixed;inset:0;pointer-events:auto;cursor:default;touch-action:none}
.c{position:fixed;left:0;top:0;pointer-events:none;display:none}
.v{display:block}
.passa{outline:calc(1.5px*var(--k)) dashed #d93a17;outline-offset:calc(-1px*var(--k))}
.irmao{outline:calc(1px*var(--k)) solid rgba(217,58,23,.5)}
.eu{outline:calc(2px*var(--k)) solid #d93a17}
.nome{background:#d93a17;color:#fff;padding:calc(1px*var(--k)) calc(6px*var(--k));border-radius:calc(5px*var(--k));font-size:calc(11px*var(--k));white-space:nowrap}
.val{background:#d93a17;color:#fff;padding:calc(2px*var(--k)) calc(8px*var(--k));border-radius:calc(6px*var(--k));font-size:calc(12px*var(--k));font-variant-numeric:tabular-nums;white-space:nowrap}
.pega{pointer-events:auto;width:calc(18px*var(--k));height:calc(18px*var(--k));margin:calc(-9px*var(--k)) 0 0 calc(-9px*var(--k));display:none;place-items:center}
.pega.v{display:grid}
.pega i{width:calc(9px*var(--k));height:calc(9px*var(--k));background:#fff;border:calc(2px*var(--k)) solid #d93a17;border-radius:calc(2.5px*var(--k))}
.pega:hover i,.pega.on i{background:#d93a17}
.faixa{pointer-events:auto;background:rgba(255,106,61,.26)}
.faixa.vazia{background:transparent}
.faixa:hover,.faixa.on{background:rgba(255,106,61,.5)}
.faixa::after{content:"";position:absolute;left:50%;top:50%;translate:-50% -50%;background:#d93a17;border-radius:9px;opacity:0;width:calc(3px*var(--k));height:min(60%,calc(18px*var(--k)))}
.faixa.y::after{height:calc(3px*var(--k));width:min(60%,calc(18px*var(--k)))}
.faixa:hover::after,.faixa.on::after{opacity:1}
.faixa.x{cursor:ew-resize}.faixa.y{cursor:ns-resize}
.vao{background:rgba(124,92,214,.24)}.vao:hover,.vao.on{background:rgba(124,92,214,.46)}
.vao::after{background:#7c5cd6}
textarea{position:fixed;pointer-events:auto;margin:0;padding:0;border:0;outline:calc(2px*var(--k)) solid #d93a17;outline-offset:calc(4px*var(--k));border-radius:calc(2px*var(--k));resize:none;overflow:hidden;background:#fff;color:#18181b;white-space:pre-wrap;box-shadow:0 0 0 calc(4px*var(--k)) #fff}
`;

/** O texto que entra na página. */
export const roteiro = (escala: number, modo: 'editar' | 'usar') => `(${naPagina.toString()})(${JSON.stringify({ fora: DE_FORA.source, props: PROPS, escala, modo, css: ESTILO } satisfies Cfg)})`;

/* eslint-disable @typescript-eslint/no-explicit-any */
function naPagina(cfg: Cfg) {
  const W = window as any, D = document, R = D.documentElement; try { W.__telas?.sair(); } catch { /* sobra de antes */ }
  const diz = (o: unknown) => { try { if (window.parent !== window) window.parent.postMessage({ __telas: o }, location.origin); } catch { /* página de outro endereço */ } console.debug(`__TELAS__${JSON.stringify(o)}`); };
  const fora = new RegExp(cfg.fora), estilo = (e: Element) => getComputedStyle(e), px = (v: string) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; }, r1 = (n: number) => Math.round(n * 10) / 10;
  const limpo = (t: string | null) => (t ?? '').replace(/\s+/g, ' ').trim();

  /* ---------- a camada por cima da página ---------- */
  const casa = D.createElement('trama-telas'), raiz = casa.attachShadow({ mode: 'open' }), folha = new CSSStyleSheet();
  folha.replaceSync(cfg.css); raiz.adoptedStyleSheets = [folha];
  for (const [p, v] of Object.entries({ all: 'initial', position: 'fixed', inset: '0', width: 'auto', height: 'auto', margin: '0', padding: '0', border: '0', background: 'transparent', overflow: 'visible', 'pointer-events': 'none', 'z-index': '2147483647', display: 'block' })) casa.style.setProperty(p, v, 'important');
  casa.setAttribute('popover', 'manual'); casa.tabIndex = -1;
  const novo = (c: string, dentro: Node = raiz) => { const e = D.createElement('div'); e.className = c; dentro.appendChild(e); return e; };
  const vidro = novo('vidro'), passa = novo('c passa'), passaNome = novo('c nome'), irmaos: HTMLElement[] = [], faixas: Record<string, HTMLElement> = {}, vaos: HTMLElement[] = [], eu = novo('c eu');
  for (const l of ['top', 'right', 'bottom', 'left']) { faixas[l] = novo(`c faixa ${l === 'left' || l === 'right' ? 'x' : 'y'}`); faixas[l].dataset.p = `padding-${l}`; }
  const pegas: Record<string, HTMLElement> = {}; for (const [k, c] of Object.entries({ n: 'ns', s: 'ns', e: 'ew', w: 'ew', nw: 'nwse', se: 'nwse', ne: 'nesw', sw: 'nesw' })) { pegas[k] = novo('c pega'); pegas[k].dataset.p = k; pegas[k].style.cursor = `${c}-resize`; pegas[k].appendChild(D.createElement('i')); }
  const val = novo('c val'), sonda = novo('c');
  // enquanto a pessoa mexe, nada desliza de um valor para o outro: o que se lê da página é sempre o valor final
  const parada = new CSSStyleSheet(); parada.replaceSync('*,*::before,*::after{transition:none!important}');
  const parar = (sim: boolean) => { const l = D.adoptedStyleSheets.filter((x) => x !== parada); D.adoptedStyleSheets = sim ? [...l, parada] : l; };
  /** Uma janela aberta com showModal() deixa o resto da página parado: aí a camada mora dentro dela. */
  const alojar = () => { const m = [...D.querySelectorAll('dialog')].filter((d) => { try { return d.matches(':modal'); } catch { return false; } }).pop() ?? R; if (casa.parentNode !== m) m.appendChild(casa); try { if (casa.matches(':popover-open')) casa.hidePopover(); casa.showPopover(); } catch { /* sem popover: fica pelo z-index */ } };
  let k = 1; const escala = (n: number) => { k = 1 / Math.max(0.1, n || 1); casa.style.setProperty('--k', String(k)); }; escala(cfg.escala);

  /* ---------- cores: tudo em #rrggbb ---------- */
  const vistas = new Map<string, string>(), COR = /\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color|color-mix)\((?:[^()]|\([^()]*\))*\)/g;
  const dois = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  const cor = (c: string): string => {
    const t = c.trim(), ja = vistas.get(t); if (ja !== undefined) return ja; let out = '';
    const m = /^rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?\)$/.exec(t);
    if (m) out = `#${dois(+m[1])}${dois(+m[2])}${dois(+m[3])}${m[4] === undefined || +m[4] >= 1 ? '' : dois(+m[4] * 255)}`;
    else if (CSS.supports('color', t)) { sonda.style.color = ''; sonda.style.color = `color-mix(in srgb, ${t} 100%, transparent 0%)`; const s = estilo(sonda).color, x = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/.exec(s); out = x ? `#${dois(+x[1] * 255)}${dois(+x[2] * 255)}${dois(+x[3] * 255)}${x[4] === undefined || +x[4] >= 1 ? '' : dois(+x[4] * 255)}` : s === t || !/^rgb/.test(s) ? '' : cor(s); }
    vistas.set(t, out); return out;
  };
  const emHex = (v: string) => v.replace(COR, (c) => cor(c) || c);
  const DE: Record<string, string> = { 'border-color': 'border-top-color', 'border-style': 'border-top-style' };
  /** As propriedades que uma animação da página está mexendo agora. Transição não conta: ela acaba sozinha. */
  const animadas = (e: Element): Set<string> => { const s = new Set<string>(); try { for (const a of e.getAnimations()) { if (a.playState !== 'running' || (typeof CSSTransition !== 'undefined' && a instanceof CSSTransition)) continue; for (const q of (a.effect as KeyframeEffect | null)?.getKeyframes() ?? []) for (const k of Object.keys(q)) if (!/^(offset|easing|composite|computedOffset)$/.test(k)) s.add(k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)); } } catch { /* navegador sem esta leitura */ } return s; };
  const lerCss = (e: Element) => { const s = estilo(e), o: Record<string, string> = {}; for (const p of [...cfg.props, 'display', 'position', 'flex-wrap', 'grid-template-columns']) { const v = s.getPropertyValue(DE[p] ?? p); o[p] = /color$|shadow$|image$/.test(p) ? emHex(v) : v; } return o; };

  /* ---------- onde o elemento nasceu ---------- */
  const fibraDe = (e: any) => { for (const x of Object.keys(e)) if (x.startsWith('__reactFiber$')) { const f = e[x], p = e[`__reactProps$${x.slice(13)}`], a = f?.alternate; return a && p && f.memoizedProps !== p && a.memoizedProps === p ? a : f; } return null; };
  const nomeDo = (t: any): string => (!t ? '' : typeof t === 'string' ? '' : t.displayName || t.name || nomeDo(t.type) || nomeDo(t.render) || '');
  const quadro = (f: any): string => { try { const s = f?._debugStack?.stack ?? f?.debugStack?.stack; if (typeof s !== 'string') return ''; return s.split('\n').find((l) => /:\d+:\d+\)?\s*$/.test(l) && !fora.test(l) && !/^\s*at (?:[\w$]+\.)?(?:jsx|jsxs|jsxDEV|jsxsDEV|createElement|cloneElement|fakeJSXCallSite|react[-_]stack[-_]bottom[-_]frame) \(/.test(l))?.trim() ?? ''; } catch { return ''; } };
  /** Lugares que o editor descobriu que são de uma biblioteca, mesmo misturados no pacote do projeto. */
  const estranhas = new Set<string>();
  const daFibra = (f: any): string => { const s = f?._debugSource, q = s?.fileName ? '' : quadro(f), c = s?.fileName ? (fora.test(s.fileName) ? '' : `S|${s.fileName}:${s.lineNumber}:${s.columnNumber || 0}`) : q && `P|${q}`; return estranhas.has(c) ? '' : c; };
  const lugarDo = (e: Element) => { const l: number[] = []; for (let x: Element | null = e; x && x !== R; x = x.parentElement) l.unshift(x.parentElement ? [...x.parentElement.children].indexOf(x) : 0); return l; };
  const doLugar = (l: number[]) => { let e: Element | undefined = R; for (const i of l) e = e?.children[i]; return e ?? null; };
  /** De quem é o elemento, e quem usa esse componente. O que nasceu dentro de uma biblioteca vale pelo lugar em que ela foi usada. */
  const origem = (e: Element): { nasceu: Nasceu; donos: Nasceu[]; componente: string } => {
    const f = fibraDe(e);
    if (f) {
      const donos: Nasceu[] = []; let chave = daFibra(f), nome = '', componente = nomeDo(f._debugOwner?.type) || f._debugOwner?.name || '', o = f._debugOwner;
      for (let i = 0; o && i < 14; i++) { const n = nomeDo(o.type) || o.name || '', c = daFibra(o); if (!chave && c) { chave = c; nome = n; componente = nomeDo((o._debugOwner ?? o.owner)?.type) || (o._debugOwner ?? o.owner)?.name || ''; } else if (chave) donos.push({ chave: c, nome: n }); o = o._debugOwner ?? o.owner; }
      return { nasceu: { chave: chave || `N|${e.tagName}|${e.getAttribute('class') ?? ''}`, ...(nome ? { nome } : {}) }, donos: donos.slice(0, 6), componente };
    }
    const s = (e as any).__svelte_meta?.loc; if (s?.file) return { nasceu: { chave: `V|${s.file}:${s.line}:${s.column}` }, donos: [], componente: '' };
    const v = (e as any).__vueParentComponent?.type; if (v?.__file) return { nasceu: { chave: `U|${v.__file}|${e.tagName}|${classeDe(e)}`, arquivo: v.__file }, donos: [], componente: v.__name || v.name || '' };
    return { nasceu: { chave: `H|${lugarDo(e).join('.')}` }, donos: [], componente: '' };
  };
  /** A classe como está no código, sem o que a prévia tirou. */
  const classeDe = (e: Element) => previas.get(e)?.classe ?? e.getAttribute('class') ?? '';
  let mapa: Map<string, Element[]> | null = null, react: boolean | null = null, nasc = new WeakMap<Element, { f: any; s: any; c: string }>();
  const marcadas = new WeakMap<Element, string>();
  const chaveDe = (e: Element) => { const m = marcadas.get(e); if (m) return m; const f = fibraDe(e), ja = nasc.get(e); if (ja && ja.f === (f && (f._debugStack ?? f)) && ja.s === f?._debugSource && f) return ja.c; const c = origem(e).nasceu.chave; nasc.set(e, { f: f && (f._debugStack ?? f), s: f?._debugSource, c }); return c; };
  /** Todos os elementos da página por lugar do código. Refeito só quando a página muda. */
  const indice = () => { if (mapa) return mapa; mapa = new Map(); for (const e of D.body ? [D.body, ...D.body.querySelectorAll('*')] : []) { if (e === casa || e.closest('trama-telas')) continue; const c = chaveDe(e), l = mapa.get(c); if (l) l.push(e); else mapa.set(c, [e]); } return mapa; };

  /* ---------- as regras de estilo que pegam um elemento ---------- */
  type Vista = { estilo: CSSStyleDeclaration; caminho: string[]; seletor: string; folha: string; ativa: boolean; classe: string };
  const casa2 = (e: Element, s: string) => { try { return e.matches(s); } catch { return false; } };
  const fichas = (s: string) => (s.match(/\.(?:\\[\da-f]{1,6}\s?|\\.|[\w-]|[\u0080-\uffff])+/gi) ?? []).map((c) => c.slice(1).replace(/\\([\da-f]{1,6})\s?|\\(.)/gi, (_, h: string, x: string) => (h ? String.fromCodePoint(parseInt(h, 16)) : x)));
  const arquivoDa = (s: CSSStyleSheet, de = ''): string => { const o = s.ownerNode as Element | null; return o?.getAttribute?.('data-vite-dev-id') || o?.getAttribute?.('data-file') || (s.href ?? '') || de; };
  /** Chama `cb` para cada regra, com o caminho dela. `quer`: só desce nas que pegam o elemento. */
  const andar = (quer: Element | null, cb: (r: Vista) => void) => {
    const desce = (lista: CSSRuleList, caminho: string[], seletor: string, folha: string, ativa: boolean) => {
      for (const r of lista as any) {
        const t = r.constructor.name;
        if (t === 'CSSStyleRule') {
          const s = r.selectorText as string, cheio = seletor ? (s.includes('&') ? s.replace(/&/g, `:is(${seletor})`) : `:is(${seletor}) ${s}`) : s, pega = !quer || casa2(quer, cheio), c = [...caminho, s];
          if (pega && r.style.length) cb({ estilo: r.style, caminho: c, seletor: cheio, folha, ativa, classe: '' });
          if (r.cssRules?.length) desce(r.cssRules, c, cheio, folha, ativa);
        } else if (t === 'CSSNestedDeclarations') { if (seletor && (!quer || casa2(quer, seletor))) cb({ estilo: r.style, caminho, seletor, folha, ativa, classe: '' }); }
        else if (t === 'CSSImportRule') { try { if (r.styleSheet) desce(r.styleSheet.cssRules, caminho, seletor, arquivoDa(r.styleSheet, folha), ativa && (!r.media?.mediaText || matchMedia(r.media.mediaText).matches)); } catch { /* de outro endereço */ } }
        else if (t === 'CSSMediaRule') desce(r.cssRules, [...caminho, `@media ${r.media.mediaText}`], seletor, folha, ativa && matchMedia(r.media.mediaText).matches);
        else if (t === 'CSSSupportsRule') desce(r.cssRules, [...caminho, `@supports ${r.conditionText}`], seletor, folha, ativa && CSS.supports(r.conditionText));
        else if (t === 'CSSContainerRule') desce(r.cssRules, [...caminho, `@container ${r.conditionText}`], seletor, folha, ativa);
        else if (t === 'CSSLayerBlockRule' || t === 'CSSScopeRule') desce(r.cssRules, caminho, seletor, folha, ativa);
      }
    };
    for (const s of [...D.styleSheets, ...D.adoptedStyleSheets]) { try { if (s !== parada && !s.disabled && (!s.media?.mediaText || matchMedia(s.media.mediaText).matches)) desce(s.cssRules, [], '', arquivoDa(s), true); } catch { /* folha de outro endereço: a página não deixa ler */ } }
  };
  const GEMEAS: Record<string, string> = { 'padding-inline-start': 'padding-left', 'padding-inline-end': 'padding-right', 'padding-block-start': 'padding-top', 'padding-block-end': 'padding-bottom', 'margin-inline-start': 'margin-left', 'margin-inline-end': 'margin-right', 'margin-block-start': 'margin-top', 'margin-block-end': 'margin-bottom', 'inline-size': 'width', 'block-size': 'height', 'border-inline-start-width': 'border-left-width', 'border-inline-end-width': 'border-right-width', 'border-block-start-width': 'border-top-width', 'border-block-end-width': 'border-bottom-width', 'border-start-start-radius': 'border-top-left-radius', 'border-start-end-radius': 'border-top-right-radius', 'border-end-end-radius': 'border-bottom-right-radius', 'border-end-start-radius': 'border-bottom-left-radius', 'border-top-color': 'border-color', 'border-block-start-color': 'border-color', 'border-top-style': 'border-style', 'border-block-start-style': 'border-style' };
  for (const p of cfg.props) { try { CSS.registerProperty({ name: `--tl-${p}`, syntax: '*', inherits: false }); } catch { /* já registrada */ } }
  /**
   * Quem manda em cada propriedade, com certeza: cada regra ganha uma marca invisível ao lado do que ela define, com a
   * mesma importância, e o próprio navegador diz qual marca venceu. Depois as marcas saem.
   */
  const quemManda = (e: HTMLElement) => {
    const l: Vista[] = [], classes = new Set(e.classList), conta: Record<string, string> = { ...GEMEAS }, props = new Set(cfg.props), marcas: [CSSStyleDeclaration, string][] = [];
    if (estilo(e).direction === 'rtl') for (const [a, b] of [['padding-left', 'padding-right'], ['margin-left', 'margin-right'], ['border-left-width', 'border-right-width']]) for (const x in conta) conta[x] = conta[x] === a ? b : conta[x] === b ? a : conta[x];
    andar(e, (r) => { const ultimo = r.caminho.find((c) => !c.startsWith('@')) ?? '', f = fichas(ultimo).filter((c) => classes.has(c)).sort((a, b) => a.length - b.length); r.classe = f.pop() ?? ''; l.push(r); });
    const marcar = (s: CSSStyleDeclaration, v: string) => { const feitas = new Set<string>(); for (const q of [...s] as string[]) { const p = conta[q] ?? q; if (!props.has(p)) continue; const imp = s.getPropertyPriority(q), n = `--tl-${p}`; if (feitas.has(n) && !imp) continue; feitas.add(n); s.setProperty(n, v, imp); marcas.push([s, n]); } };
    const manda: Record<string, Manda> = {};
    try {
      l.forEach((r, i) => marcar(r.estilo, String(i))); marcar(e.style, 'eu'); const c = estilo(e);
      for (const p of cfg.props) { const v = c.getPropertyValue(`--tl-${p}`).trim(), r = v === '' || v === 'eu' ? null : l[Number(v)]; const auto = (s: CSSStyleDeclaration) => (p.startsWith('margin') && [p, ...Object.keys(conta).filter((x) => conta[x] === p)].some((x) => s.getPropertyValue(x) === 'auto') ? { auto: true } : {});
        manda[p] = v === 'eu' ? { linha: true, ...auto(e.style) } : r ? { folha: r.folha, caminho: r.caminho, seletor: r.seletor, ...(r.classe ? { classe: r.classe } : {}), ...auto(r.estilo) } : null; }
    } finally { for (const [s, n] of marcas) s.removeProperty(n); if (!e.getAttribute('style')) e.removeAttribute('style'); }
    return { manda, ativas: [...new Set(l.filter((r) => r.ativa && r.classe).map((r) => r.classe))], regras: l.filter((r) => r.ativa).slice(-40).map(({ folha, caminho, seletor }) => ({ folha, caminho, seletor })) };
  };

  /* ---------- a prévia ---------- */
  type Antes = { classe: string | null; estilo: string | null; pos: { classe: string | null; estilo: string | null }; tirou: string[]; /** O que cada propriedade tinha no próprio elemento. */ era: Map<string, [string, string]>; textos: [Text, string, string][] };
  const previas = new Map<Element, Antes>(), regrasMexidas: [CSSStyleDeclaration, string][] = []; let atual: NaPrevia[] = [];
  const guarda = (e: Element) => { let a = previas.get(e); if (!a) { a = { classe: e.getAttribute('class'), estilo: e.getAttribute('style'), pos: { classe: null, estilo: null }, tirou: [], era: new Map(), textos: [] }; previas.set(e, a); } return a; };
  const volta = (e: Element, n: string, v: string | null) => { if (v === null) e.removeAttribute(n); else e.setAttribute(n, v); };
  /** React, Vue e Svelte escrevem a classe inteira: se ela mudou, o que está lá já é o código novo. */
  const montado = (e: Element) => !!fibraDe(e) || !!(e as any).__vueParentComponent || !!(e as any).__svelte_meta;
  /** Tira a prévia e deixa a página como estava. O que a própria página mudou no meio do caminho fica. */
  const tirar = () => {
    for (const [e, a] of previas) {
      const s = (e as HTMLElement).style;
      if (e.getAttribute('class') === a.pos.classe) volta(e, 'class', a.classe); else if (!montado(e)) for (const c of a.tirou) e.classList.add(c);
      if (e.getAttribute('style') === a.pos.estilo) volta(e, 'style', a.estilo); else { for (const [p, [v, i]] of a.era) if (s.getPropertyPriority(p) === 'important') { if (v) s.setProperty(p, v, i); else s.removeProperty(p); } if (!s.length) e.removeAttribute('style'); }
      for (const [t, de, para] of a.textos) if (t.data === para) t.data = de;
    }
    previas.clear(); for (const [s, t] of regrasMexidas.splice(0).reverse()) s.cssText = t;
  };
  const alvosDe = (p: NaPrevia) => {
    let l = p.chaves.flatMap((c) => indice().get(c) ?? []); const tem = p.tem ?? []; if (tem.length) l = l.filter((e) => { const c = new Set((previas.get(e)?.classe ?? e.getAttribute('class') ?? '').split(/\s+/)); return tem.every((t) => c.has(t)); });
    return p.dono ? l.filter((e) => p.dono!.chaves.includes(origem(e).donos[p.dono!.i]?.chave ?? '')) : l;
  };
  const igual = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  const por = () => {
    // primeiro escolhe em quem cada uma vale, com as classes ainda no lugar; só depois muda
    const l = atual.map((p) => ({ p, l: p.regra ? [] : alvosDe(p) }));
    for (const { p, l: alvos } of l) {
      if (p.regra) { andar(null, (r) => { if (!igual(r.caminho, p.regra!.caminho) || r.folha !== p.regra!.folha) return; regrasMexidas.push([r.estilo, r.estilo.cssText]); for (const [x, v] of Object.entries(p.por)) r.estilo.setProperty(x, v, r.estilo.getPropertyPriority(x)); }); continue; }
      for (const e of alvos) {
        const a = guarda(e), s = (e as HTMLElement).style; for (const c of p.tirar) if (e.classList.contains(c)) { e.classList.remove(c); a.tirou.push(c); }
        for (const [x, v] of Object.entries(p.por)) { if (!a.era.has(x)) a.era.set(x, [s.getPropertyValue(x), s.getPropertyPriority(x)]); s.setProperty(x, v, 'important'); }
        if (p.texto) for (const t of textosDe(e)) if (limpo(t.data) === p.texto.de) { const n = (/^\s*/.exec(t.data)![0]) + p.texto.para + (t.data.trim() ? /\s*$/.exec(t.data)![0] : ''); a.textos.push([t, t.data, n]); t.data = n; }
        a.pos = { classe: e.getAttribute('class'), estilo: e.getAttribute('style') };
      }
    }
  };
  const textosDe = (e: Element) => [...e.childNodes].filter((x): x is Text => x.nodeType === 3 && !!limpo((x as Text).data));
  const textoTodo = (e: Element) => limpo([...e.childNodes].filter((x) => x.nodeType === 3).map((x) => (x as Text).data).join(''));
  /** Faz algo com a página sem a prévia e põe a prévia de volta, sem piscar. */
  const semPrevia = <T,>(f: () => T): T => meu(() => { tirar(); try { return f(); } finally { por(); } });

  /* ---------- a escolha ---------- */
  let sel: HTMLElement | null = null, n = 0, modo = cfg.modo, parte = '', gesto = 0, indo = false, escrevendo: null | (() => void) = null, irmaosDe: Element[] = [], trilhaSel: number[] = [];
  const nosso = (e: Element | null) => !!e && (e === casa || casa.contains(e));
  const embaixo = (x: number, y: number): HTMLElement | null => {
    let e = D.elementsFromPoint(x, y).find((o) => !nosso(o)) ?? null; if (!e || e === R) return null; const svg = e.closest('svg'); if (svg) e = svg.parentElement?.closest('svg') ?? svg;
    // o que um código de fora montou dentro de uma página do React vale pelo elemento do projeto em volta
    react ??= [...(D.body?.querySelectorAll('*') ?? [])].slice(0, 60).some((o) => fibraDe(o)); if (react) while (e && e !== D.body && !fibraDe(e)) e = e.parentElement;
    return e as HTMLElement | null;
  };
  const caixaDe = (e: Element): Caixa => { const r = e.getBoundingClientRect(); return { x: r1(r.x), y: r1(r.y), w: r1(r.width), h: r1(r.height) }; };
  const nomeado = (e: Element) => { const o = origem(e); return { tag: e.tagName.toLowerCase(), componente: o.componente, classes: classeDe(e) }; };
  const trilhaDe = (e: Element) => { const l: NaTela['trilha'] = []; for (let x: Element | null = e; x && x !== R; x = x.parentElement) l.unshift(nomeado(x)); return l.slice(-60); };
  const curto = (e: Element): Curto => ({ chave: chaveDe(e), tag: e.tagName.toLowerCase(), classes: classeDe(e).split(/\s+/).filter(Boolean), textos: textosDe(e).map((t) => limpo(previas.get(e)?.textos.find((x) => x[0] === t)?.[1] ?? t.data)), trilha: trilhaDe(e), lugar: lugarDo(e) });
  const arquivoNa = (c: string) => c.replace(/^[A-Z]\|/, '').replace(/^at .*?\(?(?=[a-z][\w+.-]*:\/\/)/i, '').replace(/(\?[^:)]*)?:\d+:\d+\)?$/, '');
  const ficha = (e: HTMLElement | null = sel): NaTela | null => {
    if (!e) return null;
    const f = semPrevia(() => {
      const o = origem(e), ind = indice(), donosArq = [o.nasceu, ...o.donos].map((x) => arquivoNa(x.chave)).filter(Boolean), p = e.parentElement, cp = p ? estilo(p) : null;
      return { n, tag: e.tagName.toLowerCase(), tipo: e.getAttribute('type') ?? '', componente: o.componente, classes: [...e.classList], nasceu: o.nasceu, donos: o.donos, iguais: ind.get(chaveDe(e))?.length ?? 1,
        outras: /^P\|/.test(o.nasceu.chave) ? [...ind.keys()].filter((c) => c !== o.nasceu.chave && c.startsWith('P|') && /\?/.test(c + o.nasceu.chave) && donosArq.includes(arquivoNa(c))) : [],
        textos: textosDe(e).map((t) => limpo(t.data)), caixa: caixaDe(e), css: lerCss(e), ...quemManda(e), trilha: trilhaDe(e), lugar: lugarDo(e), pai: cp ? `${cp.display} ${cp.flexDirection}` : '', filhos: e.children.length, solta: !e.isConnected };
    });
    return { ...f, agora: atual.length ? lerCss(e) : f.css };
  };
  const marcaIrmaos = () => { irmaosDe = sel ? (indice().get(chaveDe(sel)) ?? []).filter((e) => e !== sel).slice(0, 60) : []; };
  /** As setas do teclado: toques seguidos são um gesto só, e ele fecha no elemento em que começou, nunca no seguinte. */
  let solta2 = 0, andando: { p: string; v: number } | null = null; const largaSetas = () => { clearTimeout(solta2); const a = andando; if (!a) return; andando = null; muda({ [a.p]: `${a.v}px` }, true); };
  const escolher = (e: HTMLElement | null) => { fecharTexto(); largaSetas(); sel = e; trilhaSel = e ? lugarDo(e) : []; n++; parte = ''; marcaIrmaos(); assina = assinatura(); diz(e ? { t: 'escolheu', el: ficha() } : { t: 'nada' }); passaEm(null); desenha(true); };

  /* ---------- o desenho por cima ---------- */
  let emPassa: Element | null = null, ultima = '', ultCaixa = '';
  const poe = (e: HTMLElement, c: Caixa) => { e.style.transform = `translate(${c.x}px,${c.y}px)`; e.style.width = `${Math.max(0, c.w)}px`; e.style.height = `${Math.max(0, c.h)}px`; e.classList.add('v'); };
  const some = (...l: HTMLElement[]) => { for (const e of l) e.classList.remove('v'); };
  const passaEm = (e: Element | null) => { emPassa = e; if (!e) { some(passa, passaNome); return; } const c = caixaDe(e), o = nomeado(e); poe(passa, c); passaNome.textContent = `${o.componente && e.parentElement && origem(e.parentElement).componente !== o.componente ? o.componente : o.tag}  ${Math.round(c.w)} × ${Math.round(c.h)}`; passaNome.style.transform = `translate(${Math.max(0, c.x)}px,${c.y > 20 * k ? c.y - 20 * k : c.y + c.h + 3 * k}px)`; passaNome.classList.add('v'); };
  /** Os vãos entre os filhos de um flex ou grid. */
  const vaosDe = (e: Element) => {
    const s = estilo(e), out: { eixo: 'x' | 'y'; c: Caixa }[] = []; if (!/flex|grid/.test(s.display)) return out;
    const l = [...e.children].filter((x) => { const p = estilo(x); return !/absolute|fixed/.test(p.position) && p.display !== 'none' && !nosso(x); }).map(caixaDe), gx = px(s.columnGap), gy = px(s.rowGap); if (l.length < 2 || l.length > 80) return out;
    const dentro = caixaDe(e), vis = new Set<string>();
    for (let i = 1; i < l.length && out.length < 16; i++) {
      const a = l[i - 1], b = l[i];
      if (b.x >= a.x + a.w - 1) { const y = Math.min(a.y, b.y), h = Math.max(a.y + a.h, b.y + b.h) - y, x = gx > 1 ? b.x - gx : (a.x + a.w + b.x) / 2 - 3 * k; out.push({ eixo: 'x', c: { x, y, w: gx > 1 ? gx : 6 * k, h } }); }
      else if (b.y >= a.y + a.h - 1) { const y = gy > 1 ? b.y - gy : (a.y + a.h + b.y) / 2 - 3 * k, id = String(Math.round(y)); if (!vis.has(id)) { vis.add(id); out.push({ eixo: 'y', c: { x: dentro.x + px(s.paddingLeft), y, w: dentro.w - px(s.paddingLeft) - px(s.paddingRight), h: gy > 1 ? gy : 6 * k } }); } }
    }
    return out;
  };
  const desenha = (tudo = false) => {
    if (!sel || !sel.isConnected || modo !== 'editar') { some(eu, val, ...Object.values(pegas), ...Object.values(faixas), ...vaos, ...irmaos); if (ultima) { ultima = ultCaixa = ''; diz({ t: 'caixa', caixa: null }); } return; }
    const c = caixaDe(sel), s = estilo(sel), b = ['top', 'right', 'bottom', 'left'].map((l) => px(s.getPropertyValue(`border-${l}-width`))), p = ['top', 'right', 'bottom', 'left'].map((l) => px(s.getPropertyValue(`padding-${l}`)));
    const g = vaosDe(sel), id = JSON.stringify([c, b, p, k, g, parte, indo]); if (id === ultima && !tudo) return; ultima = id;
    poe(eu, c); const vazio = s.display === 'inline' || /^(img|input|textarea|select|video|canvas|svg|br|hr|iframe)$/i.test(sel.tagName) && !p.some(Boolean);
    // faixa sem espaço ainda: uma beirada fina que dá para puxar
    const fina = Math.min(7 * k, c.w / 5, c.h / 5), em = (i: number) => (p[i] > 1 ? p[i] : fina), dx = c.x + b[3], dy = c.y + b[0], dw = c.w - b[1] - b[3], dh = c.h - b[0] - b[2];
    const onde: Record<string, Caixa> = { top: { x: dx, y: dy, w: dw, h: em(0) }, bottom: { x: dx, y: dy + dh - em(2), w: dw, h: em(2) }, left: { x: dx, y: dy + (p[0] > 1 ? p[0] : 0), w: em(3), h: dh - (p[0] > 1 ? p[0] : 0) - (p[2] > 1 ? p[2] : 0) }, right: { x: dx + dw - em(1), y: dy + (p[0] > 1 ? p[0] : 0), w: em(1), h: dh - (p[0] > 1 ? p[0] : 0) - (p[2] > 1 ? p[2] : 0) } };
    ['top', 'right', 'bottom', 'left'].forEach((l, i) => { const f = faixas[l]; if (vazio || c.w < 14 * k || c.h < 14 * k) { some(f); return; } poe(f, onde[l]); f.classList.toggle('vazia', p[i] <= 1); f.classList.toggle('on', parte === `padding-${l}`); });
    const meio: Record<string, [number, number]> = { nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5], se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5] };
    for (const [q, [x, y]] of Object.entries(meio)) { const h = pegas[q], curto = c.h <= 28 * k, fino = c.w <= 36 * k; if (s.display === 'inline' || (curto && fino ? q !== 'se' : (curto || fino) && q.length > 1)) { some(h); continue; } h.style.transform = `translate(${c.x + c.w * x}px,${c.y + c.h * y}px)`; h.classList.add('v'); h.classList.toggle('on', parte === q); }
    while (vaos.length < g.length) { const v = novo('c faixa vao'); raiz.insertBefore(v, eu); vaos.push(v); }
    vaos.forEach((v, i) => { const x = g[i]; if (!x) { some(v); return; } v.className = `c faixa vao ${x.eixo}${parte === (x.eixo === 'x' ? 'column-gap' : 'row-gap') ? ' on' : ''}`; v.dataset.p = x.eixo === 'x' ? 'column-gap' : 'row-gap'; poe(v, x.c); });
    while (irmaos.length < irmaosDe.length) { const v = novo('c irmao'); raiz.insertBefore(v, eu); irmaos.push(v); }
    irmaos.forEach((v, i) => { const e = irmaosDe[i]; if (e?.isConnected) poe(v, caixaDe(e)); else some(v); });
    const nova = JSON.stringify(c); if (nova !== ultCaixa) { ultCaixa = nova; diz({ t: 'caixa', caixa: c }); }
  };
  /** O valor que está mudando, ao lado de onde a pessoa puxa. */
  const mostraValor = (t: string) => { if (!sel || !t) { some(val); return; } const c = caixaDe(sel); val.textContent = t; val.style.width = val.style.height = 'auto'; val.classList.add('v'); const w = val.getBoundingClientRect(); val.style.transform = `translate(${Math.max(2, c.x + c.w / 2 - w.width / 2)}px,${c.y - w.height - 12 * k > 0 ? c.y - w.height - 12 * k : c.y + c.h + 12 * k}px)`; };
  let vivo = true; const laco = () => { if (!vivo) return; if (sel && !sel.isConnected) reachar(); desenha(); if (emPassa && !emPassa.isConnected) passaEm(null); requestAnimationFrame(laco); };

  /* ---------- puxar ---------- */
  const val2 = (e: Element, p: string) => px(estilo(e).getPropertyValue(p));
  const texto = (v: Record<string, string>) => { const l = Object.entries(v), t = (x: string) => String(Math.round(parseFloat(x))); return v.width && v.height ? `${t(v.width)} × ${t(v.height)}` : l.length ? t(l[0][1]) : ''; };
  const muda = (valores: Record<string, string>, fim: boolean) => { diz({ t: 'muda', valores, gesto, fim }); mostraValor(fim ? '' : texto(valores)); };
  /** Quanto o tamanho precisa crescer para a borda andar um ponto: num elemento centralizado, o dobro. */
  const fator = (e: HTMLElement, eixo: 'width' | 'height', lado: 'left' | 'right' | 'top' | 'bottom') => meu(() => {
    const s = e.style, a = e.getBoundingClientRect(), v = s.getPropertyValue(eixo), i = s.getPropertyPriority(eixo), t = s.getPropertyValue('transition'), ti = s.getPropertyPriority('transition');
    s.setProperty('transition', 'none', 'important'); s.setProperty(eixo, `${val2(e, eixo) + 10}px`, 'important'); const d = Math.abs(e.getBoundingClientRect()[lado] - a[lado]);
    if (v) s.setProperty(eixo, v, i); else s.removeProperty(eixo); if (t) s.setProperty('transition', t, ti); else s.removeProperty('transition'); if (!s.length && !previas.get(e)?.estilo) e.removeAttribute('style');
    const g = previas.get(e); if (g) g.pos.estilo = e.getAttribute('style'); return d > 1 ? Math.min(2.5, 10 / d) : 1;
  });
  type Mexida = { clientX: number; clientY: number; altKey: boolean; shiftKey: boolean; buttons?: number };
  /** O puxão em andamento. Fora da página o mouse é do trama, que conta por aqui onde ele está. */
  let puxao: { anda: (m: Mexida) => void; solta: () => void } | null = null;
  const puxar = (ev: PointerEvent, p: string, alvo: HTMLElement) => {
    if (!sel) return; const e = sel, s = estilo(e), x0 = ev.clientX, y0 = ev.clientY, caixaBorda = s.boxSizing === 'border-box', w0 = px(s.width), h0 = px(s.height), limite = (v: number) => Math.max(0, Math.round(v));
    largaSetas(); parte = p; gesto++; indo = true; alvo.setPointerCapture(ev.pointerId); diz({ t: 'pega', parte: p }); vidro.style.cursor = alvo.style.cursor || getComputedStyle(alvo).cursor;
    const eixoX = /e|w/.test(p), eixoY = /n|s/.test(p), pega = p.length <= 2, fx = pega && eixoX ? fator(e, 'width', p.includes('e') ? 'right' : 'left') : 1, fy = pega && eixoY ? fator(e, 'height', p.includes('s') ? 'bottom' : 'top') : 1;
    const minX = caixaBorda ? px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth) : 0, minY = caixaBorda ? px(s.paddingTop) + px(s.paddingBottom) + px(s.borderTopWidth) + px(s.borderBottomWidth) : 0, v0 = pega ? 0 : px(s.getPropertyValue(p)), op: Record<string, string> = { 'padding-left': 'padding-right', 'padding-right': 'padding-left', 'padding-top': 'padding-bottom', 'padding-bottom': 'padding-top' };
    let ult: Record<string, string> = {}, quadroPed = 0, ultimoEv: Mexida = ev;
    const conta = (m: Mexida): Record<string, string> => {
      const dx = m.clientX - x0, dy = m.clientY - y0;
      if (pega) return { ...(eixoX ? { width: `${Math.max(Math.round(minX), limite(w0 + (p.includes('e') ? dx : -dx) * fx))}px` } : {}), ...(eixoY ? { height: `${Math.max(Math.round(minY), limite(h0 + (p.includes('s') ? dy : -dy) * fy))}px` } : {}) };
      const d = p === 'padding-left' || p === 'column-gap' ? dx : p === 'padding-right' ? -dx : p === 'padding-top' || p === 'row-gap' ? dy : -dy, v = `${limite(v0 + d)}px`;
      // Alt puxa os dois lados juntos; com Shift, os quatro
      return p.startsWith('padding') && m.shiftKey ? { 'padding-top': v, 'padding-right': v, 'padding-bottom': v, 'padding-left': v } : p.startsWith('padding') && m.altKey ? { [p]: v, [op[p]]: v } : { [p]: v };
    };
    // sem botão apertado, a pessoa soltou onde a página não viu
    const anda = (m: Mexida) => { if (m.buttons === 0) { solta(); return; } ultimoEv = m; if (quadroPed) return; quadroPed = requestAnimationFrame(() => { quadroPed = 0; const v = conta(ultimoEv); if (JSON.stringify(v) !== JSON.stringify(ult)) { ult = v; muda(v, false); } }); };
    const solta = () => { if (puxao?.solta !== solta) return; puxao = null; cancelAnimationFrame(quadroPed); alvo.removeEventListener('pointermove', anda); alvo.removeEventListener('pointerup', solta); alvo.removeEventListener('pointercancel', solta); alvo.removeEventListener('lostpointercapture', solta); indo = false; vidro.style.cursor = ''; const v = conta(ultimoEv), moveu = Math.abs(ultimoEv.clientX - x0) + Math.abs(ultimoEv.clientY - y0) > 1; if (moveu || Object.keys(ult).length) muda(v, true); else mostraValor(''); diz({ t: 'larga' }); desenha(true); };
    puxao = { anda, solta }; alvo.addEventListener('pointermove', anda); alvo.addEventListener('pointerup', solta); alvo.addEventListener('pointercancel', solta); alvo.addEventListener('lostpointercapture', solta);
  };
  /** As setas mexem no que a pessoa tocou por último: um espaço, um vão ou o tamanho. */
  const seta = (t: string, passo: number) => {
    if (!sel) return; const deitada = t === 'ArrowLeft' || t === 'ArrowRight', p = parte.length > 2 ? parte : deitada ? 'width' : 'height', mais = t === 'ArrowRight' || t === (p === 'height' ? 'ArrowDown' : 'ArrowUp') ? 1 : -1;
    // toques seguidos são um gesto só: um "desfazer" volta todos
    if (andando && andando.p !== p) largaSetas(); if (!andando) { gesto++; andando = { p, v: px(estilo(sel).getPropertyValue(p)) }; }
    andando.v = Math.max(0, Math.round(andando.v + mais * passo)); muda({ [p]: `${andando.v}px` }, false); clearTimeout(solta2); solta2 = window.setTimeout(largaSetas, 450);
  };

  /* ---------- escrever ---------- */
  const fecharTexto = () => { const f = escrevendo; escrevendo = null; f?.(); };
  let pontoTexto: Text | null = null;
  // Quem dá dois cliques e já sai digitando: o app ainda está achando o texto no código. As letras esperam aqui e entram quando ele abre.
  let fila = '', filaAte = 0, filaEnter = false; const largaFila = () => { fila = ''; filaAte = 0; filaEnter = false; };
  const naFila = (e: KeyboardEvent): boolean => {
    if (!filaAte) return false; if (performance.now() > filaAte || e.key === 'Escape') { largaFila(); return false; }
    if ((e.ctrlKey || e.metaKey || e.altKey) && !e.getModifierState?.('AltGraph')) return false;
    if (e.key === 'Enter') { if (fila) filaEnter = true; return true; } if (filaEnter) return true;
    if (e.key.length === 1) { fila += e.key; return true; } if (e.key === 'Backspace') { fila = fila.slice(0, -1); return true; }
    return false;
  };
  const escrever = () => {
    if (!sel || !pontoTexto?.isConnected) return; fecharTexto(); const t = pontoTexto, e = t.parentElement ?? sel, s = estilo(e), de = limpo(previas.get(e)?.textos.find((x) => x[0] === t)?.[1] ?? t.data), a = D.createElement('textarea'), era = limpo(t.data); a.value = era; a.spellcheck = false; raiz.appendChild(a);
    for (const p of ['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-transform']) a.style.setProperty(p, s.getPropertyValue(p));
    const claro = (h: string) => { const x = cor(h); return x ? (parseInt(x.slice(1, 3), 16) * 3 + parseInt(x.slice(3, 5), 16) * 6 + parseInt(x.slice(5, 7), 16)) / 2550 : 0; }; if (claro(s.color) > 0.72) { a.style.background = '#18181b'; a.style.color = '#fff'; a.style.boxShadow = '0 0 0 4px #18181b'; }
    const cabe = () => { const r = D.createRange(); r.selectNodeContents(t); const c = r.getBoundingClientRect(), dono = e.getBoundingClientRect(), w = Math.max(c.width + 4, 24 * k); a.style.left = `${c.width ? c.left : dono.left}px`; a.style.top = `${c.height ? c.top : dono.top}px`; a.style.width = `${w}px`; a.style.height = 'auto'; a.style.height = `${Math.max(c.height, px(s.lineHeight) || px(s.fontSize) * 1.3)}px`; };
    let fim: 'sim' | 'nao' = 'sim'; const manda = (f: '' | 'sim' | 'nao') => diz({ t: 'texto', de, para: f === 'nao' ? era : limpo(a.value), fim: f });
    // apagar o texto todo não é uma troca de texto: volta ao que era
    escrevendo = () => { if (!limpo(a.value)) fim = 'nao'; a.remove(); manda(fim); desenha(true); }; cabe(); a.focus(); a.select();
    a.addEventListener('input', () => { if (/\n/.test(a.value)) { a.value = a.value.replace(/\s*\n\s*/g, ' '); } manda(''); requestAnimationFrame(() => requestAnimationFrame(cabe)); });
    a.addEventListener('keydown', (x) => { x.stopPropagation(); if (x.isComposing || x.keyCode === 229) return; if (x.key === 'Enter' || x.key === 'Tab') { x.preventDefault(); fecharTexto(); casa.focus(); } if (x.key === 'Escape') { x.preventDefault(); fim = 'nao'; fecharTexto(); casa.focus(); } });
    a.addEventListener('blur', () => { if (escrevendo) fecharTexto(); });
    const veio = fila, enter = filaEnter; largaFila(); if (veio) { a.value = veio; a.setSelectionRange(veio.length, veio.length); a.dispatchEvent(new Event('input')); } if (enter) { fecharTexto(); casa.focus(); }
  };

  /* ---------- o mouse e o teclado ---------- */
  const liga = <K extends string>(a: EventTarget, t: K, f: (e: any) => void, o: AddEventListenerOptions = {}) => { a.addEventListener(t, f, o); desliga.push(() => a.removeEventListener(t, f, o)); }; const desliga: (() => void)[] = [];
  liga(raiz, 'pointerdown', (e: PointerEvent) => {
    const a = e.target as HTMLElement; if (a.tagName === 'TEXTAREA') return; if (e.button) return; e.preventDefault(); e.stopPropagation(); largaFila(); fecharTexto(); casa.focus({ preventScroll: true });
    const p = a.closest<HTMLElement>('[data-p]'); if (p) { puxar(e, p.dataset.p!, p); return; }
    const alvo = embaixo(e.clientX, e.clientY); if (alvo !== sel) escolher(alvo);
  });
  liga(raiz, 'pointermove', (e: PointerEvent) => { if (indo) return; const a = e.target as HTMLElement; if (a !== vidro) { passaEm(null); return; } const x = embaixo(e.clientX, e.clientY); if (x !== emPassa) passaEm(x === sel ? null : x); });
  liga(raiz, 'pointerleave', () => passaEm(null)); liga(D, 'mouseleave', () => passaEm(null));
  liga(raiz, 'dblclick', (e: MouseEvent) => {
    if ((e.target as HTMLElement).tagName === 'TEXTAREA') return; e.preventDefault(); e.stopPropagation(); if (!sel) return;
    casa.style.setProperty('display', 'none', 'important'); const r = (D as any).caretPositionFromPoint?.(e.clientX, e.clientY), q = r?.offsetNode ?? D.caretRangeFromPoint?.(e.clientX, e.clientY)?.startContainer; casa.style.setProperty('display', 'block', 'important'); alojar();
    const l = textosDe(sel), t = q?.nodeType === 3 && sel.contains(q) ? q as Text : l[0]; if (!t) return; if (t.parentElement !== sel) escolher(t.parentElement as HTMLElement);
    pontoTexto = t; diz({ t: 'texto?', de: limpo(previas.get(t.parentElement!)?.textos.find((x) => x[0] === t)?.[1] ?? t.data) }); largaFila(); filaAte = performance.now() + 4000;
  });
  for (const t of ['click', 'mousedown', 'mouseup', 'contextmenu', 'auxclick']) liga(raiz, t, (e: MouseEvent) => { if ((e.target as HTMLElement).tagName !== 'TEXTAREA') { e.preventDefault(); e.stopPropagation(); } });
  // a roda do mouse passa para o que rola embaixo (o ouvinte fica num elemento: na raiz da sombra o navegador nem avisa)
  liga(casa, 'wheel', (e: WheelEvent) => { for (let x: Element | null = embaixo(e.clientX, e.clientY); x && x !== D.body && x !== R; x = x.parentElement) { const s = estilo(x), y = /auto|scroll/.test(s.overflowY) && x.scrollHeight > x.clientHeight, h = /auto|scroll/.test(s.overflowX) && x.scrollWidth > x.clientWidth, a = [x.scrollTop, x.scrollLeft]; if (y || h) { x.scrollBy(h ? e.deltaX : 0, y ? e.deltaY : 0); if (a[0] !== x.scrollTop || a[1] !== x.scrollLeft) { e.preventDefault(); return; } } } }, { passive: false });
  const tecla = (e: { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; repeat?: boolean }): boolean => {
    const c = e.ctrlKey || e.metaKey, t = e.key.toLowerCase();
    if (c && t === 'z') { diz({ t: 'tecla', k: e.shiftKey ? 'refazer' : 'desfazer' }); return true; } if (c && t === 'y') { diz({ t: 'tecla', k: 'refazer' }); return true; } if (c && t === 's') { diz({ t: 'tecla', k: 'salvar' }); return true; }
    if (e.key === 'Escape') { if (sel) escolher(null); else diz({ t: 'tecla', k: 'sair' }); return true; }
    if (/^Arrow/.test(e.key) && sel) { seta(e.key, e.shiftKey ? 8 : 1); return true; }
    return false;
  };
  liga(window, 'keydown', (e: KeyboardEvent) => { if (modo !== 'editar' || escrevendo) return; if (naFila(e)) { e.preventDefault(); e.stopImmediatePropagation(); return; } const f = tecla(e); if (f || !(e.ctrlKey || e.metaKey || /^F\d/.test(e.key))) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });
  for (const t of ['keyup', 'keypress']) liga(window, t, (e: KeyboardEvent) => { if (modo === 'editar' && !escrevendo) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });

  /* ---------- a página muda sozinha: o servidor recarregou, um dado chegou ---------- */
  let folhas = 0, assina = '', espera = 0; const assinatura = () => (sel ? [classeDe(sel), previas.has(sel) ? previas.get(sel)!.estilo : sel.getAttribute('style'), limpo(sel.textContent).slice(0, 200), folhas, sel.isConnected].join('|') : `${folhas}`);
  /** A página mudou sozinha. Um texto que ela escreveu deixa de ser prévia, mesmo que tenha ficado igual. */
  const viu = (l: MutationRecord[]) => { if (!l.length) return; mapa = react = null; for (const m of l) if (m.type === 'characterData') for (const a of previas.values()) a.textos = a.textos.filter((x) => x[0] !== m.target); };
  const obs = new MutationObserver((l) => { viu(l); if (sel?.isConnected) trilhaSel = lugarDo(sel); if (l.some((m) => m.target === D.head || (m.target.parentElement ?? m.target as Element)?.closest?.('head,style'))) folhas++; clearTimeout(espera); espera = window.setTimeout(() => { if (sel) marcaIrmaos(); const a = assinatura(); if (a !== assina && !indo && !escrevendo) { assina = a; diz({ t: 'mexeu' }); } desenha(true); }, 140); });
  const meu = <T,>(f: () => T): T => { viu(obs.takeRecords()); try { return f(); } finally { obs.takeRecords(); } };
  /** O elemento escolhido saiu da página: procura o que ficou no lugar dele. */
  const reachar = () => { const e = doLugar(trilhaSel) as HTMLElement | null; if (e && sel && e.tagName === sel.tagName) { sel = e; marcaIrmaos(); } else sel = null; if (!sel) escolher(null); };
  obs.observe(R, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'href'] });

  const temaDaPagina = (): TemaDaPagina => semPrevia(() => {
    const vars: Record<string, string> = {}, cs = estilo(R), conta = <T,>() => { const m = new Map<T, number>(); return { m, mais: (x: T, q = 1) => m.set(x, (m.get(x) ?? 0) + q), lista: (q: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, q) }; }, cores = conta<string>(), nomes = conta<string>(), sombras = conta<string>(), raios = conta<number>();
    andar(null, (r) => { if (/^(:root|:host|html|\.dark|body)(?![\w-])/.test(r.caminho[0] ?? '')) for (const p of [...r.estilo] as string[]) if (p.startsWith('--') && !p.startsWith('--tw-') && !p.startsWith('--tl-') && !(p in vars) && Object.keys(vars).length < 900) vars[p] = cs.getPropertyValue(p).trim(); });
    let q = 0; for (const e of D.body?.querySelectorAll<HTMLElement>('*') ?? []) { if (nosso(e) || q++ > 2500) continue; const s = estilo(e), bg = cor(s.backgroundColor); if (bg && !bg.endsWith('00', 9)) cores.mais(bg); if (textosDe(e).length) cores.mais(cor(s.color)); if (px(s.borderTopWidth)) cores.mais(cor(s.borderTopColor)); if (s.boxShadow !== 'none') sombras.mais(emHex(s.boxShadow)); const r = px(s.borderTopLeftRadius); if (r) raios.mais(r); for (const c of e.classList) { const m = /^(?:[\w-]+:)*!?(?:bg|text|border|from|via|to|ring|fill|stroke|divide)-([a-z][\w-]*?)(?:\/[\d.]+)?!?$/.exec(c); if (m) nomes.mais(m[1]); } }
    const raizReact = [D.body, ...(D.body?.querySelectorAll('*') ?? [])].slice(0, 60).map((e) => e && fibraDe(e)).find(Boolean), src = [...D.scripts].map((s) => s.src).join(' ');
    return { rem: px(cs.fontSize) || 16, vars, cores: cores.lista(40).filter(([c]) => c && c !== '#00000000'), nomes: nomes.lista(80), sombras: sombras.lista(12), raios: raios.lista(12), tw: /cdn\.tailwindcss\.com/.test(src) ? '3' : /@tailwindcss\/browser/.test(src) ? '4' : '', react: raizReact ? ('_debugStack' in raizReact ? '19' : '_debugSource' in raizReact ? '18' : 'pronta') : '', vue: !!D.querySelector('[data-v-app]') || [...(D.body?.children ?? [])].some((e) => '__vue_app__' in e) };
  });
  const api = {
    modo(m: 'editar' | 'usar') { modo = m; parar(m === 'editar'); vidro.style.display = m === 'editar' ? '' : 'none'; if (m === 'usar') { fecharTexto(); passaEm(null); } else alojar(); desenha(true); },
    escala(x: number) { escala(x); desenha(true); },
    ficha: () => ficha(), escrever, tecla,
    /** O botão "Escrever" do painel: o mesmo que dois cliques no primeiro texto do escolhido. */
    querEscrever() { const t = sel && textosDe(sel)[0]; if (!t) return false; pontoTexto = t; diz({ t: 'texto?', de: limpo(previas.get(sel!)?.textos.find((x) => x[0] === t)?.[1] ?? t.data) }); return true; },
    /** Escolhe pelo caminho na página, ou alguém da trilha do escolhido. */
    escolher(l: number[] | null) { const e = l && (doLugar(l) as HTMLElement | null); escolher(e && e !== R && !nosso(e) ? e : null); return !!sel; },
    subir(quantos = 1) { let e = sel; for (let i = 0; i < quantos && e?.parentElement && e.parentElement !== R; i++) e = e.parentElement; if (e && e !== sel) { escolher(e); e.scrollIntoView({ block: 'nearest' }); } },
    /** Põe as mudanças na página. Devolve como o escolhido ficou. */
    mostrar(l: NaPrevia[]) { meu(() => { tirar(); atual = l; por(); }); if (sel) marcaIrmaos(); desenha(true); return sel ? { caixa: caixaDe(sel), css: lerCss(sel) } : null; },
    /** O que se sabe de um elemento que não é o escolhido. */
    fichaDe(l: number[], tag: string) { const e = doLugar(l) as HTMLElement | null; return e && e.tagName.toLowerCase() === tag && !nosso(e) ? ficha(e) : null; },
    /** Este lugar é de uma biblioteca: o que nasceu ali passa a valer pelo ponto do projeto em que ela foi usada. */
    deFora(chave: string) { estranhas.add(chave); nasc = new WeakMap(); mapa = null; marcaIrmaos(); return ficha(); },
    /** Um elemento de cada lugar do código que esta página mostra. */
    chaves() { return [...indice()].slice(0, 1500).map(([, l]) => curto(l[0])); },
    /** Todos os elementos com esta tag: quem veio do mesmo lugar do código o editor descobre pelas classes e pelo texto. */
    parecidos(tag: string) { return [...D.querySelectorAll(tag)].filter((e) => !nosso(e)).slice(0, 400).map(curto); },
    /** O editor descobriu que estes vieram do mesmo lugar: a partir daqui eles têm a mesma chave. */
    marcar(chave: string, l: number[][]) { for (const x of l) { const e = doLugar(x); if (e) marcadas.set(e, chave); } mapa = null; marcaIrmaos(); desenha(true); },
    /** Como estes lugares estão no código agora, sem a prévia. */
    arrasta(x: number, y: number, alt: boolean, shift: boolean, fim: boolean) { puxao?.anda({ clientX: x, clientY: y, altKey: alt, shiftKey: shift }); if (fim) puxao?.solta(); },
    medir(l: { lugar: number[]; tag: string; props: string[] }[]) { return semPrevia(() => l.map((x) => { const e = doLugar(x.lugar); if (!e || e.tagName.toLowerCase() !== x.tag) return null; const c = lerCss(e); return { css: Object.fromEntries(x.props.map((p) => [p, c[p] ?? ''])), texto: textoTodo(e) }; })); },
    /** O aviso de erro do servidor do projeto está na tela: o código que está no disco não monta. */
    quebrou() { return !!D.querySelector('vite-error-overlay, #webpack-dev-server-client-overlay') || [...D.querySelectorAll('nextjs-portal')].some((x) => !!x.shadowRoot?.querySelector('[data-nextjs-dialog], [data-nextjs-dialog-overlay], [data-nextjs-error-overlay]')); },
    /** Os elementos que as mudanças pegam e como eles estão agora, com a prévia: é o que o código tem de mostrar depois de salvo. O que uma animação está mexendo fica de fora: o valor muda sozinho. */
    esperado(max = 14): Medida[] {
      return meu(() => {
        const vis = new Map<Element, Set<string>>(), txt = new Set<Element>(), junta = (e: Element, l: string[]) => { if (nosso(e)) return; const s = vis.get(e) ?? new Set<string>(); for (const x of l) s.add(x); vis.set(e, s); };
        for (const p of atual) { const l = Object.keys(p.por); if (p.regra) { const r = p.regra; andar(null, (x) => { if (igual(x.caminho, r.caminho) && x.folha === r.folha) { try { for (const e of [...D.querySelectorAll(x.seletor)].slice(0, max)) junta(e, l); } catch { /* seletor que só o servidor entende */ } } }); } else for (const e of [...previas.keys()].filter((x) => p.chaves.includes(chaveDe(x)))) { junta(e, l); if (p.texto) txt.add(e); } }
        return [...(sel && vis.has(sel) ? [sel] : []), ...[...vis.keys()].filter((e) => e !== sel)].slice(0, max).map((e) => { const c = lerCss(e), an = animadas(e); return { lugar: lugarDo(e), tag: e.tagName.toLowerCase(), css: Object.fromEntries([...vis.get(e)!].filter((x) => !an.has(x)).map((x) => [x, c[x] ?? ''])), ...(txt.has(e) ? { texto: textoTodo(e) } : {}) }; });
      });
    },
    /** Quantos elementos da página cada mudança pega. */
    quantos(p: NaPrevia) { return semPrevia(() => { if (!p.regra) return alvosDe(p).length; let q = 0; andar(null, (x) => { if (igual(x.caminho, p.regra!.caminho) && x.folha === p.regra!.folha) { try { q = D.querySelectorAll(x.seletor).length; } catch { /* não dá para contar */ } } }); return q; }); },
    /** Transforma valores do tema (cor, medida, sombra) no que a tela mostra. */
    valores(l: ['cor' | 'medida' | 'sombra', string][]) { return meu(() => l.map(([t, v]) => { if (t === 'cor') { const c = /var\(|calc\(/.test(v) ? (sonda.style.color = '', sonda.style.color = v, sonda.style.color ? estilo(sonda).color : '') : v; return c ? cor(c) : ''; } if (t === 'medida') { sonda.style.width = ''; sonda.style.width = v; sonda.classList.add('v'); const w = sonda.style.width ? String(px(estilo(sonda).width)) : ''; some(sonda); return w; } sonda.style.boxShadow = ''; sonda.style.boxShadow = v; return sonda.style.boxShadow ? emHex(estilo(sonda).boxShadow) : ''; })); },
    tema: temaDaPagina,
    /** Quem serve a página, e se ela se atualiza sozinha quando o código muda. */
    servidor(): Servidor { const s = [...D.scripts].map((x) => x.src).join(' '), vite = /\/@vite\/client/.test(s) || !!W.__vite_plugin_react_preamble_installed__ || performance.getEntriesByType('resource').some((x) => /\/@vite\/client/.test(x.name)); const next = !!(W.__NEXT_DATA__ || W.next || W.__next_f); return { vite, next, vivo: vite || next || !!(W.__VUE_HMR_RUNTIME__ || W.LiveReload || W.__TURBOPACK__ || W.___browserSync___) || /livereload|browser-sync|hot-update|_next\/|parcel|astro/i.test(s) || Object.keys(W).some((x) => /^(webpackHotUpdate|webpackChunk|parcelRequire|__turbopack)/i.test(x)) }; },
    /** Os endereços em que a página pegou este arquivo do projeto, do mais novo ao mais velho. */
    modulos(arquivo: string) { const l = performance.getEntriesByType('resource').map((x) => x.name).filter((u) => { try { const p = decodeURIComponent(new URL(u).pathname).replace(/^\/@fs/, ''); return p.length > 4 && (`/${arquivo}`.endsWith(p) || p.endsWith(`/${arquivo}`)); } catch { return false; } }); return [...new Set([...l.reverse(), `${location.origin}/${arquivo.split('/').map(encodeURIComponent).join('/')}`])]; },
    pegar: (u: string, guardado: boolean) => fetch(u, guardado ? { cache: 'only-if-cached', mode: 'same-origin' } : { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : null), () => null),
    sair() { puxao?.solta(); largaSetas(); vivo = false; escrevendo = null; meu(tirar); atual = []; obs.disconnect(); clearTimeout(espera); clearTimeout(solta2); for (const f of desliga) f(); parar(false); casa.remove(); delete W.__telas; },
  };
  try { performance.setResourceTimingBufferSize(5000); } catch { /* navegador antigo */ }
  W.__telas = api; alojar(); api.modo(modo); assina = assinatura(); laco(); diz({ t: 'pronta' }); return 'ok';
}
