/**
 * A porta do Editor de telas (0.42): tudo o que a página avisa passa por aqui antes de valer. A página é o projeto da
 * pessoa e o que ele carrega de fora (anúncio, medidor de visitas, biblioteca): o que vem dela é um pedido, nunca uma
 * ordem. Aqui só passa o que tem a forma certa. O resto é jogado fora, sem derrubar a sessão.
 */
import { PROPS, type Aviso, type Caixa, type NaTela } from './pagina.ts';
import { valido } from './planejar.ts';

type V = (x: unknown) => boolean;
const MAX = 3_000_000;
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const txt: V = (x) => typeof x === 'string' && x.length <= MAX, num: V = (x) => typeof x === 'number' && Number.isFinite(x), sim: V = (x) => typeof x === 'boolean';
const lista = (de: V, max = 5000): V => (x) => Array.isArray(x) && x.length <= max && x.every(de);
/** Nome de propriedade de estilo. Fica de fora o que todo objeto já tem de nascença. */
const NOME = /^[a-z][a-z-]{0,60}$/;
const mapa = (de: V): V => (x) => obj(x) && Object.keys(x).length <= 400 && Object.entries(x).every(([k, v]) => NOME.test(k) && k !== 'constructor' && de(v));
const forma = (certos: Record<string, V>, talvez: Record<string, V> = {}): V => (x) => obj(x) && Object.entries(certos).every(([k, v]) => v(x[k])) && Object.entries(talvez).every(([k, v]) => x[k] === undefined || v(x[k]));

const CAIXA = forma({ x: num, y: num, w: num, h: num }), NASCEU = forma({ chave: txt }, { nome: txt, arquivo: txt });
const REGRA = { folha: txt, caminho: lista(txt, 60), seletor: txt };
const MANDA: V = (x) => x === null || forma({}, { linha: sim, classe: txt, auto: sim, arquivo: txt, ...REGRA })(x);
const FICHA = forma({
  n: num, tag: txt, tipo: txt, componente: txt, classes: lista(txt), nasceu: NASCEU, donos: lista(NASCEU, 200), iguais: num, outras: lista(txt), textos: lista(txt), caixa: CAIXA,
  css: mapa(txt), agora: mapa(txt), manda: mapa(MANDA), ativas: lista(txt), regras: lista(forma(REGRA, { arquivo: txt }), 400),
  trilha: lista(forma({ tag: txt, componente: txt, classes: txt }), 400), lugar: lista(num, 400), pai: txt, filhos: num, solta: sim,
});

/** Um valor de estilo só tem letras, números e a pontuação de uma medida, de uma cor, de uma sombra ou de um degradê. */
const VALOR = /^[\w#(),.%\- ]{1,400}$/;
/**
 * Só as propriedades que o editor conhece, com um valor que ele mesmo saberia escrever. O resto não entra nem como
 * pedido para a IA: um texto qualquer no lugar de um valor chegaria ao agente como se fosse ordem da pessoa.
 */
export function valoresLimpos(v: unknown): Record<string, string> {
  const o: Record<string, string> = {}; if (!obj(v)) return o;
  for (const p of PROPS) { const x = Object.hasOwn(v, p) ? v[p] : undefined; if (typeof x === 'string' && VALOR.test(x) && valido(p, x)) o[p] = x; }
  return o;
}
const TEXTO: V = (x) => typeof x === 'string' && x.length <= 20_000;

/** O aviso com a forma certa, ou nada. */
export function avisoLimpo(o: unknown): Aviso | null {
  if (!obj(o)) return null;
  switch (o.t) {
    case 'pronta': case 'nada': case 'larga': case 'mexeu': return { t: o.t };
    case 'escolheu': return FICHA(o.el) ? { t: 'escolheu', el: o.el as NaTela } : null;
    case 'caixa': return o.caixa === null || o.caixa === undefined ? { t: 'caixa', caixa: null } : CAIXA(o.caixa) ? { t: 'caixa', caixa: o.caixa as Caixa } : null;
    case 'pega': return typeof o.parte === 'string' && /^[a-z-]{1,40}$/.test(o.parte) ? { t: 'pega', parte: o.parte } : null;
    case 'muda': { const valores = valoresLimpos(o.valores); return Object.keys(valores).length && num(o.gesto) && sim(o.fim) ? { t: 'muda', valores, gesto: o.gesto as number, fim: o.fim as boolean } : null; }
    case 'texto?': return TEXTO(o.de) && o.de !== '' ? { t: 'texto?', de: o.de as string } : null;
    case 'texto': return TEXTO(o.de) && TEXTO(o.para) && (o.fim === '' || o.fim === 'sim' || o.fim === 'nao') ? { t: 'texto', de: o.de as string, para: o.para as string, fim: o.fim } : null;
    case 'tecla': return o.k === 'desfazer' || o.k === 'refazer' || o.k === 'salvar' || o.k === 'sair' ? { t: 'tecla', k: o.k } : null;
    default: return null;
  }
}
