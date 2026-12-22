/**
 * Atalhos das ferramentas dos novelos (0.41): nomes curtos para o que eles mais fazem (mover card, criar card, anotar).
 * O atalho não tem caminho próprio: vira a ferramenta de sempre ANTES da trava. Assim o contrato, a pergunta à pessoa,
 * as regras da fase, a prévia e o desfazer são exatamente os mesmos.
 * As definições que a IA lê ficam em electron/tools-novelo.cjs.
 */
import { nomeDoTipo } from './recorte.ts';

type Args = Record<string, unknown>;

/** Cada atalho e a ferramenta que ele vira. Só existe para quem tem o poder dela. */
export const ATALHOS: Record<string, string> = { mover_card: 'editar_elementos', criar_card: 'criar_elementos', anotar: 'criar_elementos' };
/** Ficha dos campos de um tipo de elemento: aparece para quem cria ou edita. */
export const FERR_CAMPOS = 'ver_campos';

/** Troca os atalhos da lista pelos que os poderes dela permitem (um atalho nunca entra sem o poder dele). */
export function comAtalhos(lista: string[]): string[] {
  const base = lista.filter((f) => !Object.hasOwn(ATALHOS, f) && f !== FERR_CAMPOS);
  const pode = Object.keys(ATALHOS).filter((a) => base.includes(ATALHOS[a]));
  return [...base, ...pode, ...(pode.length ? [FERR_CAMPOS] : [])];
}

const obj = (v: unknown): Args => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Args) : {});
const texto = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
/** Só os campos dados, sem os vazios. */
const pegar = (o: Args, campos: string[]): Args => Object.fromEntries(campos.filter((k) => o[k] !== undefined && o[k] !== null).map((k) => [k, o[k]]));
/** A lista pedida; quando a IA manda um item solto (sem a lista), ele vale como lista de um. */
function lista(args: Args, nome: string, chave: string): unknown[] {
  if (Array.isArray(args[nome]) && args[nome].length) return args[nome];
  if (args[chave] !== undefined) return [args];
  throw new Error(`Mande a lista "${nome}" com pelo menos um item.`);
}
const onde = (args: Args) => pegar(args, ['espaco_id', 'etapa_id']);
const DO_CARD = ['titulo', 'responsavel', 'prazo', 'estado', 'tags', 'campos', 'checklist', 'notas'];

/** Junta os campos de "mais" ao item. Quem o item é (id e tipo; na ligação, também origem e destino) nunca vem dali. */
function abrirMais(x: unknown, ligacao: boolean): unknown {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return x;
  const { mais, ...resto } = x as Args;
  if (mais === undefined || mais === null || mais === '') return resto;
  // Algumas IAs mandam o objeto escrito como texto. O que não der para entender vira erro, nunca some.
  let m: unknown = mais;
  if (typeof m === 'string') { try { m = JSON.parse(m); } catch { m = null; } }
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw new Error('"mais" precisa ser um objeto com os campos, ex.: {"widget": "barras"}.');
  const { id: _i, tipo: _t, mais: _m, ...campos } = m as Args;
  void _i; void _t; void _m;
  if (ligacao) { delete campos.de; delete campos.para; }
  return { ...campos, ...resto };
}

/** O pedido da IA na ferramenta de verdade. Erro em português quando falta algo. */
export function traduzir(nome: string, args: Args): { nome: string; args: Args } {
  if (nome === 'mover_card') {
    const mudancas = lista(args, 'cards', 'card_id').map((c0) => {
      const c = obj(c0), id = texto(c.card_id);
      if (!id) throw new Error('Diga qual card (card_id, como veio do ler_quadro).');
      const fase = texto(c.para_fase);
      return { ...pegar(c, DO_CARD), id, ...(fase ? { fase_pipe: fase } : {}) };
    });
    return { nome: 'editar_elementos', args: { ...onde(args), mudancas } };
  }
  if (nome === 'criar_card') {
    const elementos = lista(args, 'cards', 'fase_id').map((c0) => {
      const c = obj(c0), fase = texto(c.fase_id);
      if (!fase) throw new Error('Diga em qual fase o card entra (fase_id, como veio do ler_quadro).');
      return { ...pegar(c, DO_CARD), tipo: 'card_pipe', fase_pipe: fase };
    });
    return { nome: 'criar_elementos', args: { ...onde(args), elementos } };
  }
  if (nome === 'anotar') {
    const elementos = lista(args, 'notas', 'texto').map((n0) => {
      const n = typeof n0 === 'string' ? { texto: n0 } : obj(n0);
      if (!texto(n.texto)) throw new Error('A nota precisa de texto.');
      return { ...pegar(n, ['texto', 'cor', 'rotulo', 'fase', 'x', 'y']), tipo: 'nota' };
    });
    return { nome: 'criar_elementos', args: { ...onde(args), elementos } };
  }
  if (nome === FERR_CAMPOS) return { nome, args: { tipos: (Array.isArray(args.tipos) ? args.tipos : args.tipos == null ? [] : [args.tipos]).map(nomeDoTipo) } };
  const abertas = Object.fromEntries(['elementos', 'mudancas', 'ligacoes'].filter((k) => Array.isArray(args[k])).map((k) => [k, (args[k] as unknown[]).map((x) => abrirMais(x, k === 'ligacoes'))]));
  return { nome, args: { ...args, ...abertas } };
}
