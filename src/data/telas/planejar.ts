/**
 * O coração do Editor de telas (0.42): recebe o que a pessoa (ou a IA) quer mudar e diz que trecho de que arquivo trocar.
 *
 * Cada mudança é uma operação simples, em JSON, igual para a mão e para a IA: onde (arquivo, linha e coluna), o quê
 * (estilo ou texto) e os valores. A mesma função serve para a prévia, o código ao lado, o desfazer e o salvar.
 * Quando não dá para saber com certeza, ela não escreve: devolve o motivo, e a pessoa pede à IA.
 */
import { aplicar, atributo, classesEm, classesSoltas, colunaDe, conferir, linhaDe, stringsIguais, type Edicao, type Elemento, type Escrito, type Ficha, type Lido, type Pedaco } from './codigo.ts';
import { acharRegra, assunto, estilosDentro, estiloNovo, mudarBloco, mudarEstiloHtml, mudarEstiloJsx, nomesDo, normal, type Valores } from './css.ts';
import { podeEscrever } from './mapa.ts';
import { grupoDe, trocasPara, type Tema } from './tailwind.ts';
import { degradeCss, lerDegrade, lerSombra, sombraCss } from './valores.ts';

/** Onde mexer. Linha de 1 e coluna de 0, como estavam no arquivo quando a mudança nasceu. */
export type Lugar = { arquivo: string; linha: number; coluna: number; tag: string; componente?: string; /** As classes que ele tinha na tela, quando o código escolhe entre algumas. */ caso?: string };
export type Operacao = { tipo: 'estilo'; em: Lugar; valores: Valores } | { tipo: 'texto'; em: Lugar; de: string; para: string };

/** Quem manda agora numa propriedade, dito pela página: o próprio elemento, uma regra, ou ninguém. */
export type Manda = ({ linha?: boolean; /** A classe do elemento que a regra usa. */ classe?: string; /** A margem é automática: ela centraliza ou empurra. */ auto?: boolean } & Partial<RegraVista>) | null;
export type RegraVista = { /** A folha de estilo, como a página conhece. */ folha: string; /** Os @media e seletores da regra, de fora para dentro. */ caminho: string[]; /** O seletor inteiro: pega todos os elementos da regra. */ seletor: string; /** O arquivo do projeto em que ela está escrita. */ arquivo?: string };
/** O que a página conta do elemento. */
export type NaPagina = { classes: string[]; ativas: string[]; css: Valores; manda: Record<string, Manda>; /** Regras de estilo que pegam este elemento, na ordem. */ regras: RegraVista[] };
export type NoCodigo = { lido: Lido; el: Elemento };
export type Alvo = NoCodigo & { pagina: NaPagina; /** Quem usa o componente deste elemento: <Botao …>. */ donos: NoCodigo[] };
export type Projeto = { tema: Tema | null; /** Arquivos de estilo já lidos, pelo caminho no projeto. */ estilos: Record<string, Lido>; /** Variáveis de cor e sombra do projeto: nome e valor. */ vars: [string, string][]; /** Lugares do projeto com o texto igual ao da tela, quando ele não está no elemento. */ textos?: (de: string) => { lido: Lido; em: Escrito }[] };

/** Em quem a mudança aparece. `fonte`: os que nasceram na mesma linha (e têm estas classes); `regra`: todos os que a regra pega. */
export type Pega = { jeito: 'fonte'; tem: string[]; /** Só os que vêm deste uso do componente: 0 é o mais perto. */ dono?: number; /** O pedaço do código só vale para um tipo ou uma situação (variant="outline", ativo ? … : …). */ asVezes?: boolean } | { jeito: 'regra'; regra: RegraVista };
/** `em`: a chave do elemento em que a mudança nasceu (vazia quando a regra é de vários). */
export type Previa = { em?: string; /** Numa regra: os elementos que pediram a mudança. A regra pode ser de vários. */ de?: string[]; pega: Pega; tirar: string[]; por: Valores; texto?: { de: string; para: string } };
export type Plano = { trocas: { arquivo: string; edicoes: Edicao[] }[]; previas: Previa[]; /** O que ficou de fora, e por quê. */ nao: { em?: string; props: string[]; motivo: string }[] };

const MOTIVO = {
  montada: 'A classe deste elemento é montada enquanto o projeto roda.', duas: 'Esta classe aparece em mais de um lugar do código.', estilo: 'O estilo deste elemento é montado enquanto o projeto roda.',
  fora: 'Este estilo não está escrito nos arquivos do projeto.', dados: 'Este texto vem dos dados do projeto, não da tela.', textos: 'Este texto aparece em mais de um lugar do código.', valor: 'Este valor não tem um jeito certo de escrever aqui.', briga: 'Outra mudança já usa este mesmo pedaço do código.',
  jeito: 'Este elemento está escrito de um jeito que o trama não sabe mudar sozinho.',
};
/**
 * Cabe um atributo novo logo depois do nome da tag? Só quando ali vem espaço, barra ou o fim da abertura. Num
 * <Caixa<Item> …> o que vem é o tipo, e o leitor nem enxerga os atributos que estão depois dele.
 */
const cabeAtributo = (a: NoCodigo) => /[\s/>]/.test(a.lido.texto[a.el.nomeAte] ?? '');
type Bloco = NonNullable<ReturnType<typeof acharRegra>>;
type Regra = { lido: Lido; /** Onde o estilo começa, quando ele está dentro de outro arquivo. */ mais: number; bloco: Bloco };
/** As trocas de todas as mudanças. Dois elementos que usam a mesma regra ou a mesma classe caem no mesmo pedaço do código. */
class Soma {
  mapa = new Map<string, Edicao[]>(); regras = new Map<string, Regra & { vista: RegraVista; v: Valores; de: string[] }>();
  /** O elemento que está pedindo agora: a regra guarda de quem veio cada mudança. */
  agora = '';
  /** Falso quando outra mudança já quis outra coisa no mesmo pedaço: aí nada entra. */
  por(l: { arquivo: string; e: Edicao }[]): boolean {
    const novas = l.filter(({ arquivo, e }) => !(this.mapa.get(arquivo) ?? []).some((x) => x.de === e.de && x.ate === e.ate && x.novo === e.novo));
    if (novas.some(({ arquivo, e }) => (this.mapa.get(arquivo) ?? []).some((x) => (x.de < e.ate && e.de < x.ate) || (x.de === e.de && x.ate === e.ate)))) return false;
    for (const { arquivo, e } of novas) this.mapa.set(arquivo, [...(this.mapa.get(arquivo) ?? []), e]);
    return true;
  }
  regra(r: Regra, vista: RegraVista, v: Valores) { const k = `${r.lido.arquivo}:${r.mais + r.bloco.from}`, x = this.regras.get(k); if (x) { Object.assign(x.v, v); if (!x.de.includes(this.agora)) x.de.push(this.agora); } else this.regras.set(k, { ...r, vista, v: { ...v }, de: [this.agora] }); }
}

/* ---------- classes ---------- */
type Achada = { lido: Lido; ficha: Ficha; pedaco: Pedaco; dono?: number };
const CLASSE = ['className', 'class'];
/** O lugar do código em que esta classe está escrita. Só vale quando é um só. */
function acharClasse(a: Alvo, t: string): Achada | 'duas' | null {
  const tem = (l: Pedaco[], lido: Lido, dono?: number): Achada[] => l.flatMap((p) => p.fichas.filter((f) => f.t === t).map((ficha) => ({ lido, ficha, pedaco: p, dono })));
  const na = new Set(a.pagina.classes), vale = (p: Pedaco) => p.fichas.every((f) => na.has(f.t));
  const um = (l: Achada[]) => { if (l.length < 2) return l[0] ?? null; const v = l.filter((x) => vale(x.pedaco)); return v.length === 1 ? v[0] : 'duas' as const; };
  const minhas = tem(classesEm(a.lido, atributo(a.el, ...CLASSE)), a.lido), deles = a.donos.flatMap((d, i) => tem(classesEm(d.lido, atributo(d.el, ...CLASSE)), d.lido, i));
  if (minhas.length || deles.length) return minhas.length && deles.length ? 'duas' : um(minhas.length ? minhas : deles);
  // const base = '…' ou cva('…') no mesmo arquivo: vale se a maior parte das classes dali está no elemento
  return um(tem(classesSoltas(a.lido), a.lido).filter((x) => x.pedaco.fichas.filter((f) => na.has(f.t)).length * 2 >= x.pedaco.fichas.length));
}
function porClasses(a: Alvo, valores: Valores, p: Projeto, soma: Soma, plano: Plano): void {
  const props = Object.keys(valores), nao = (motivo: string) => { plano.nao.push({ props, motivo }); };
  // os outros lados contam: "p-6" manda nos quatro, e mudar um só pede uma classe ao lado
  const manda = Object.fromEntries(props.flatMap((x) => grupoDe(x)?.partes ?? [x]).map((x) => { const m = a.pagina.manda[x]; return [x, m?.classe && !regraEscrita(a, m, p) ? m.classe : null]; }));
  const s = trocasPara(valores, { tema: p.tema!, manda, ativas: a.pagina.ativas, css: a.pagina.css }); if (s.nao.length) return nao(MOTIVO.valor);
  const ed = new Map<string, { lido: Lido; de: number; ate: number; novo: string[] }>(), tem = new Set<string>(); let dono: number | undefined, asVezes = false;
  const junta = (lido: Lido, de: number, ate: number, novo: string) => { const k = `${lido.arquivo}:${de}:${ate}`, x = ed.get(k) ?? { lido, de, ate, novo: [] }; x.novo.push(novo); ed.set(k, x); };
  // class=a sem aspas (HTML): o valor só aguenta uma classe. Com um espaço dentro, ou vazio, ele ganha as aspas
  const semAspas = new Map<string, { lido: Lido; p: Pedaco }>(), aspas = (lido: Lido, p: Pedaco, novo: string) => { if (p.solto && (!novo || /\s/.test(novo))) semAspas.set(`${lido.arquivo}:${p.de}`, { lido, p }); };
  const at = atributo(a.el, ...CLASSE), novas: string[] = [];
  for (const t of s.trocas) {
    const ancora = t.sai ?? t.depois; if (!ancora) { novas.push(t.entra!); continue; }
    const x = acharClasse(a, ancora); if (!x) return nao(MOTIVO.montada); if (x === 'duas') return nao(MOTIVO.duas);
    if (!podeEscrever(x.lido.arquivo)) return nao(MOTIVO.fora);
    if (x.dono !== undefined) dono = Math.min(dono ?? 99, x.dono); tem.add(ancora); if (!x.pedaco.sempre) asVezes = true;
    if (!t.sai) { junta(x.lido, x.ficha.ate, x.ficha.ate, ` ${t.entra}`); aspas(x.lido, x.pedaco, ' '); continue; }
    if (t.entra) { junta(x.lido, x.ficha.de, x.ficha.ate, t.entra); aspas(x.lido, x.pedaco, t.entra); continue; }
    // tirar uma classe leva um espaço junto
    const tx = x.lido.texto, dir = /^[ \t]+/.exec(tx.slice(x.ficha.ate, x.pedaco.ate))?.[0].length ?? 0, esq = dir ? 0 : /[ \t]+$/.exec(tx.slice(x.pedaco.de, x.ficha.de))?.[0].length ?? 0; junta(x.lido, x.ficha.de - esq, x.ficha.ate + dir, ''); aspas(x.lido, x.pedaco, '');
  }
  if (novas.length) {
    const l = classesEm(a.lido, at).filter((p) => p.sempre), p = l.find((x) => x.fichas.length) ?? l[0];
    // num pedaço vazio, o que está colado nele (`${base}`, {nome}, base + '') pede um espaço daquele lado: senão duas classes viram uma
    if (p) { const u = p.fichas[p.fichas.length - 1]; if (!u && (p.de !== p.ate)) return nao(MOTIVO.montada); junta(a.lido, u?.ate ?? p.de, u?.ate ?? p.de, u ? ` ${novas.join(' ')}` : `${p.esq ? ' ' : ''}${novas.join(' ')}${p.dir ? ' ' : ''}`); aspas(a.lido, p, ' '); }
    else if (at || a.el.espalha) return nao(MOTIVO.montada);
    else if (!cabeAtributo(a)) return nao(MOTIVO.jeito);
    else junta(a.lido, a.el.nomeAte, a.el.nomeAte, ` ${a.lido.lingua === 'jsx' ? 'className' : 'class'}="${novas.join(' ')}"`);
  }
  for (const { lido, p } of semAspas.values()) { junta(lido, p.de, p.de, '"'); junta(lido, p.ate, p.ate, '"'); }
  if (!soma.por([...ed.values()].map((x) => ({ arquivo: x.lido.arquivo, e: { de: x.de, ate: x.ate, novo: x.novo.join('') } })))) return nao(MOTIVO.briga);
  plano.previas.push({ pega: { jeito: 'fonte', tem: [...tem], ...(dono !== undefined ? { dono } : {}), ...(asVezes ? { asVezes } : {}) }, tirar: s.tirar, por: s.por });
}

/* ---------- estilo ---------- */
/** A regra está escrita num arquivo do projeto? O que o Tailwind cria só existe na página. */
function regraEscrita(a: Alvo, r: { arquivo?: string; caminho?: string[] }, p: Projeto): Regra | null {
  if (!r.caminho?.length) return null;
  const l = r.arquivo ? p.estilos[r.arquivo] : undefined;
  if (l) { if (l.lingua === 'css') { const bloco = acharRegra(l, r.caminho); return bloco && { lido: l, mais: 0, bloco }; } }
  else if (r.arquivo && r.arquivo !== a.lido.arquivo) return null;
  // regra dentro do <style> da própria página ou do componente
  for (const x of estilosDentro(l ?? a.lido).reverse()) { const bloco = acharRegra(x.lido, r.caminho); if (bloco) return { lido: { ...x.lido, arquivo: (l ?? a.lido).arquivo }, mais: x.mais, bloco }; }
  return null;
}
/** A regra é deste elemento, e não de todo título ou de todo botão da página. */
const eSoDele = (seletor: string, classes: string[]) => { const s = normal(seletor); return !/^@/.test(s) && s.split(',').every((x) => classes.some((c) => new RegExp(`\\.${c.replace(/[^\w-]/g, '\\$&')}(?![\\w-])[^ >+~]*$`).test(x)) || /#[\w-]+$/.test(x)) && !/:(hover|focus|active|disabled|before|after)/i.test(s); };

function estilo(a: Alvo, valores: Valores, p: Projeto, soma: Soma, plano: Plano): void {
  const classe: Valores = {}, linha: Valores = {}, solto: Valores = {};
  for (const [prop, v] of Object.entries(valores)) {
    const m = a.pagina.manda[prop] ?? null, r = m && !m.linha ? regraEscrita(a, m, p) : null;
    if (m?.linha) linha[prop] = v;
    else if (r && podeEscrever(r.lido.arquivo)) soma.regra(r, m as RegraVista, { [prop]: v });
    else if (m?.classe && p.tema) classe[prop] = v;
    else solto[prop] = v;
  }
  if (Object.keys(solto).length) {
    // ninguém manda ainda: classe no projeto com Tailwind; senão, a regra que já é dele; senão, no próprio elemento
    if (p.tema) Object.assign(classe, solto);
    else {
      const minhas = [...a.pagina.regras].reverse().flatMap((vista) => { const r = eSoDele(vista.caminho[vista.caminho.length - 1] ?? '', a.pagina.classes) && vista.caminho.length === 1 ? regraEscrita(a, vista, p) : null; return r ? [{ r, vista, tem: nomesDo(r.lido.texto, r.bloco) }] : []; });
      for (const [prop, v] of Object.entries(solto)) {
        // a que já cuida do mesmo assunto (tamanho, cor, letra, borda); se nenhuma cuida, a que mais define este elemento
        const f = assunto(prop), x = minhas.find((m) => m.tem.some((n) => assunto(n) === f)) ?? minhas.reduce<(typeof minhas)[number] | null>((m, y) => (!m || y.tem.length >= m.tem.length ? y : m), null);
        if (x) soma.regra(x.r, x.vista, { [prop]: v }); else linha[prop] = v;
      }
    }
  }
  if (Object.keys(classe).length) porClasses(a, classe, p, soma, plano);
  if (Object.keys(linha).length) {
    const at = atributo(a.el, 'style'), props = Object.keys(linha), semJeito = !at && !cabeAtributo(a);
    const e = at ? (a.lido.lingua === 'jsx' && at.valor?.jeito === 'expr' ? mudarEstiloJsx(a.lido, at, linha, p.vars) : mudarEstiloHtml(a.lido, at, linha, p.vars)) : semJeito || a.el.espalha || props.some((x) => a.pagina.manda[x]?.linha) ? null : [{ de: a.el.nomeAte, ate: a.el.nomeAte, novo: estiloNovo(a.lido, linha, p.vars) }];
    if (!e || !soma.por(e.map((x) => ({ arquivo: a.lido.arquivo, e: x })))) plano.nao.push({ props, motivo: e ? MOTIVO.briga : semJeito ? MOTIVO.jeito : MOTIVO.estilo }); else plano.previas.push({ pega: { jeito: 'fonte', tem: [] }, tirar: [], por: linha });
  }
}

/* ---------- texto ---------- */
const limpo = (t: string) => t.replace(/\s+/g, ' ').trim();
/** O texto novo escrito do jeito que aquele lugar do código aceita. */
export function escreverTexto(jeito: Escrito['jeito'], cru: string, novo: string, aspas: string, molde: boolean): string {
  const e = (t: string) => t.replace(/&(?=#\d+;|#x[\da-f]+;|\w+;)/gi, '&amp;');
  if (jeito === 'js') { const t = novo.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n'); return aspas === '`' ? t.replace(/`|\$\{/g, '\\$&') : t.replaceAll(aspas, `\\${aspas}`); }
  if (jeito === 'attr') return aspas === "'" ? e(novo).replace(/'/g, '&#39;') : e(novo).replace(/"/g, '&quot;');
  const antes = /^\s*/.exec(cru)![0], depois = cru.trim() ? /\s*$/.exec(cru)![0] : '';
  // chaves no JSX abrem código: o texto inteiro vai entre aspas, e continua sendo um texto só na página
  if (jeito === 'jsx' && /[{}]/.test(novo)) return `${antes}{${JSON.stringify(novo)}}${depois}`;
  const t = jeito === 'jsx' ? e(novo).replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;')) : e(novo).replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(molde ? /[{}]/g : /$^/, (c) => (c === '{' ? '&#123;' : '&#125;'));
  return antes + t + depois;
}
function texto(a: Alvo, de: string, para: string, p: Projeto, soma: Soma, plano: Plano): void {
  const quer = limpo(de), nao = (motivo: string) => { plano.nao.push({ props: ['texto'], motivo }); };
  const aqui = (n: NoCodigo, dono?: number): { lido: Lido; em: Escrito; dono?: number }[] => {
    const l = n.el.textos.filter((x) => limpo(x.valor) === quer).map((em) => ({ lido: n.lido, em, dono }));
    // o texto pode ter entrado por um atributo: <Cartao titulo="Cimento" />
    if (dono !== undefined && !l.length) for (const x of n.el.attrs) if (x.valor && !CLASSE.includes(x.nome)) for (const em of stringsIguais(n.lido, quer)) if (em.de >= x.valor.de && em.ate <= x.valor.ate) l.push({ lido: n.lido, em, dono });
    return l;
  };
  let l = aqui(a); for (let i = 0; !l.length && i < a.donos.length; i++) l = aqui(a.donos[i], i);
  const dados = !l.length; if (dados) l = p.textos?.(quer) ?? [];
  l = l.filter((x) => podeEscrever(x.lido.arquivo)); if (l.length !== 1) return nao(l.length ? MOTIVO.textos : MOTIVO.dados);
  const { lido, em, dono } = l[0], t = lido.texto, molde = /\.(vue|svelte|astro)$/i.test(lido.arquivo); if (molde && /\{\{|\}\}/.test(para)) return nao(MOTIVO.valor);
  if (!soma.por([{ arquivo: lido.arquivo, e: { de: em.de, ate: em.ate, novo: escreverTexto(em.jeito, t.slice(em.de, em.ate), para, em.jeito === 'js' || em.jeito === 'attr' ? t[em.de - 1] : '', molde) } }])) return nao(MOTIVO.briga);
  plano.previas.push({ pega: { jeito: 'fonte', tem: [], ...(dono !== undefined ? { dono } : {}) }, tirar: [], por: {}, texto: { de: quer, para: limpo(para) } });
}

/* ---------- o que pode ser pedido ---------- */
const MEDIDA = /^-?\d+(\.\d+)?px$/, PALAVRA: Record<string, RegExp> = { 'text-align': /^(left|center|right|justify|start|end)$/, 'border-style': /^(none|solid|dashed|dotted|double)$/, 'font-weight': /^[1-9]00$/, 'flex-direction': /^(row|column)(-reverse)?$/, 'justify-content': /^(normal|flex-start|flex-end|start|end|center|space-between|space-around|space-evenly|stretch)$/, 'align-items': /^(normal|flex-start|flex-end|start|end|center|stretch|baseline)$/, 'justify-items': /^(normal|start|end|center|stretch)$/, 'flex-grow': /^\d+(\.\d+)?$/, 'flex-basis': /^(auto|0%|\d+(\.\d+)?px)$/ };
/**
 * O valor é um dos que o painel, a mão ou a IA podem pedir? Nada vindo da página ou da IA vai ao código sem passar por
 * aqui: só propriedade conhecida, e o valor tem de ser um que o próprio editor saberia escrever, do começo ao fim.
 */
const COR = /^#[\da-f]{6}([\da-f]{2})?$/i, CORES = new Set(['color', 'background-color', 'border-color']), SEM_SINAL = /^\d+(\.\d+)?px$/, PARADA = /^(|-?\d+(\.\d+)?(%|px))$/;
export function valido(prop: string, v: string): boolean {
  if (typeof prop !== 'string' || typeof v !== 'string') return false;
  if (CORES.has(prop)) return COR.test(v); if (Object.hasOwn(PALAVRA, prop)) return PALAVRA[prop].test(v);
  if (prop === 'font-size') return SEM_SINAL.test(v) && parseFloat(v) > 0; if (prop === 'opacity') return /^(0(\.\d+)?|1(\.0+)?)$/.test(v); if (prop === 'line-height') return /^\d+(\.\d+)?(px)?$/.test(v); if (prop === 'letter-spacing') return /^-?\d+(\.\d+)?(px|em)$/.test(v);
  // sombra e degradê: cada cor tem de ser uma cor lida, e cada pedaço um número. Um texto solto ali iria cru para o arquivo
  if (prop === 'box-shadow') { if (v === 'none') return true; const s = lerSombra(v); return s.length > 0 && s.every((c) => COR.test(c.cor)) && sombraCss(s) === v; }
  if (prop === 'background-image') { if (v === 'none') return true; const d = lerDegrade(v); return !!d && d.cores.every((c) => COR.test(c.cor) && PARADA.test(c.pos)) && degradeCss(d) === v; }
  if (prop === 'width' || prop === 'height') return SEM_SINAL.test(v) || v === '100%' || v === 'auto' || v === 'fit-content'; if (!grupoDe(prop)) return false;
  // só a margem existe para menos de zero
  return prop.startsWith('margin') ? MEDIDA.test(v) || v === 'auto' : SEM_SINAL.test(v);
}

/* ---------- tudo junto ---------- */
export const chaveDe = (l: Lugar) => `${l.arquivo}:${l.linha}:${l.coluna}${l.caso ? `:${l.caso}` : ''}`;
export const lugarDe = (n: NoCodigo): Lugar => ({ arquivo: n.lido.arquivo, linha: linhaDe(n.lido.texto, n.el.de), coluna: colunaDe(n.lido.texto, n.el.de), tag: n.el.tag, ...(n.el.componente ? { componente: n.el.componente } : {}) });
/** Várias mudanças no mesmo elemento valem pelo resultado final: arrastar dez vezes ainda é uma troca só no código. */
export function somar(ops: Operacao[]): Operacao[] {
  const out: Operacao[] = [];
  for (const o of ops) {
    const ja = out.find((x) => x.tipo === o.tipo && chaveDe(x.em) === chaveDe(o.em) && (x.tipo !== 'texto' || o.tipo !== 'texto' || limpo(x.para) === limpo(o.de) || limpo(x.de) === limpo(o.de))); // a página conta o texto que está no código: trocar duas vezes antes de salvar é a mesma troca
    if (!ja) out.push(o.tipo === 'estilo' ? { ...o, valores: { ...o.valores } } : { ...o }); else if (ja.tipo === 'estilo' && o.tipo === 'estilo') Object.assign(ja.valores, o.valores); else if (ja.tipo === 'texto' && o.tipo === 'texto') ja.para = o.para;
  }
  return out.filter((o) => o.tipo !== 'texto' || limpo(o.de) !== limpo(o.para));
}
/** As trocas no código para todas estas mudanças. Sempre a partir do arquivo como estava antes da primeira. */
export function planejar(ops: Operacao[], alvo: (l: Lugar) => Alvo | null, p: Projeto): Plano {
  const soma = new Soma(), plano: Plano = { trocas: [], previas: [], nao: [] };
  for (const op of somar(ops)) {
    const a = alvo(op.em), n = [plano.previas.length, plano.nao.length], em = chaveDe(op.em); soma.agora = em;
    if (!a || !podeEscrever(a.lido.arquivo)) plano.nao.push({ props: op.tipo === 'estilo' ? Object.keys(op.valores) : ['texto'], motivo: MOTIVO.fora });
    else if (op.tipo === 'estilo') {
      const l = Object.entries(op.valores), bons = l.filter(([x, v]) => valido(x, v)), maus = l.filter(([x, v]) => !valido(x, v)).map(([x]) => x);
      if (maus.length) plano.nao.push({ props: maus, motivo: MOTIVO.valor }); if (bons.length) estilo(a, Object.fromEntries(bons), p, soma, plano);
    } else texto(a, op.de, op.para, p, soma, plano);
    for (const x of plano.previas.slice(n[0])) x.em = em; for (const x of plano.nao.slice(n[1])) x.em = em;
  }
  for (const r of soma.regras.values()) {
    const e = mudarBloco(r.lido.texto, r.bloco, r.v, p.vars)?.map((x) => ({ arquivo: r.lido.arquivo, e: { de: x.de + r.mais, ate: x.ate + r.mais, novo: x.novo } }));
    if (!e || !soma.por(e)) plano.nao.push({ props: Object.keys(r.v), motivo: e ? MOTIVO.briga : MOTIVO.valor }); else plano.previas.push({ de: r.de, pega: { jeito: 'regra', regra: { folha: r.vista.folha, caminho: r.vista.caminho, seletor: r.vista.seletor, arquivo: r.lido.arquivo } }, tirar: [], por: r.v });
  }
  const lidos = new Map([...Object.values(p.estilos), ...somar(ops).flatMap((o) => { const a = alvo(o.em); return a ? [a.lido, ...a.donos.map((d) => d.lido)] : []; })].map((l) => [l.arquivo, l.texto]));
  // o que voltou ao valor de antes não é mudança
  plano.trocas = [...soma.mapa].map(([arquivo, edicoes]) => ({ arquivo, edicoes: edicoes.filter((e) => lidos.get(arquivo)?.slice(e.de, e.ate) !== e.novo) })).filter((t) => t.edicoes.length);
  return plano;
}
/** O arquivo como vai ficar. Para com um erro se a troca deixasse o arquivo quebrado. */
export function resultado(texto: string, arquivo: string, edicoes: Edicao[]): string {
  const d = aplicar(texto, edicoes), erro = conferir(texto, d, arquivo); if (erro) throw new Error(erro);
  return d;
}
