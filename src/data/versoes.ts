/**
 * Agentes em dia (0.41): quando o aviso de versão nova aparece, o que ele diz e como cada agente está. Só regras.
 * Quem descobre a versão nova é electron/versoes.cjs, e quem atualiza é electron/preparo.cjs. Testado em
 * tests/versoes-dados-0.41.mjs.
 */
import { dizerOcupado, INFO, type Programa, type ProgramaId, type Tom } from './preparo.ts';

const VERSAO = /^\d{1,4}(?:\.\d{1,6}){1,3}$/;
const partes = (v?: string) => { const x = String(v ?? '').trim(); return VERSAO.test(x) ? x.split('.').map(Number) : null; };
/** Número a número, igual ao motor: 2.10 é mais nova que 2.9. O que não é versão não é mais novo que nada. */
export function maisNova(a?: string, b?: string): boolean {
  const x = partes(a), y = partes(b); if (!x || !y) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/* ---------- "Agora não" ----------
 * Vale para aquela versão daquele agente. Quando sair a próxima, o aviso volta, só com ele. Fica só neste computador. */
export const CHAVE_EM_DIA = 'trama-em-dia';
export type Vistas = Partial<Record<ProgramaId, string>>;
export function lerVistas(txt: string | null | undefined): Vistas {
  try {
    const o = JSON.parse(txt ?? '')?.vistas, v: Vistas = {};
    for (const id of Object.keys(INFO) as ProgramaId[]) if (typeof o?.[id] === 'string' && partes(o[id])) v[id] = o[id];
    return v;
  } catch { return {}; }
}
export const guardarVistas = (vistas: Vistas) => JSON.stringify({ v: 1, vistas });

/** Um agente no cartão: de que versão para qual. */
export type Item = { id: ProgramaId; de: string; para: string };
export const itensDe = (l: Programa[]): Item[] => l.flatMap((p) => (p.nova && p.versao ? [{ id: p.id, de: p.versao, para: p.nova }] : []));
export const juntarVistas = (v: Vistas, itens: Item[]): Vistas => itens.reduce((s, i) => (s[i.id] && !maisNova(i.para, s[i.id]) ? s : { ...s, [i.id]: i.para }), v);
/** A pessoa quis atualizar e o agente estava ocupado: ainda vale avisar dele. */
export const tirarVistas = (v: Vistas, ids: ProgramaId[]): Vistas => Object.fromEntries(Object.entries(v).filter(([id]) => !ids.includes(id as ProgramaId)));

const mexendo = (p: Programa) => !!p.fila || p.rodando?.acao === 'atualizar';
/** Quem tem versão que a pessoa ainda não viu. O ocupado vem junto: o cartão diz por que ele espera. */
export const porAvisar = (l: Programa[], v: Vistas) => l.filter((p) => p.nova && !mexendo(p) && (!v[p.id] || maisNova(p.nova, v[p.id])));
/** Com todos trabalhando não há o que clicar: espera um ficar livre. */
export const deveAnunciar = (l: Programa[], v: Vistas) => porAvisar(l, v).some((p) => !p.ocupado);

/* ---------- andamento ---------- */
export type Andamento = 'livre' | 'fila' | 'indo' | 'pronto' | 'falhou' | 'esperando';
/** Como este agente está agora. null: saiu do computador, ou não há mais o que atualizar. */
export function andamento(p: Programa | undefined, i: Item): Andamento | null {
  if (!p) return null;
  if (p.rodando?.acao === 'atualizar') return p.rodando.saiu === undefined ? 'indo' : 'falhou';
  if (p.fila) return 'fila';
  // só está em dia quem já responde com uma versão maior que a de antes
  if (maisNova(p.versao, i.de)) return 'pronto';
  return p.nova ? (p.ocupado ? 'esperando' : 'livre') : null;
}
export type Fase = 'novo' | 'indo' | 'falhou' | 'esperando' | 'fim';
export const faseDe = (l: Andamento[]): Fase => (l.some((a) => a === 'indo' || a === 'fila') ? 'indo' : l.includes('falhou') ? 'falhou' : l.includes('livre') ? 'novo' : l.includes('esperando') ? 'esperando' : 'fim');

type Linha = { id: ProgramaId; a: Andamento };
/** Quem o título de cada fase conta. */
const CONTA: Record<Fase, Andamento[]> = { novo: ['livre', 'esperando'], indo: ['indo', 'fila', 'pronto'], falhou: ['falhou'], esperando: ['esperando'], fim: ['pronto'] };
export function tituloDe(fase: Fase, l: Linha[]): string {
  const q = l.filter((x) => CONTA[fase].includes(x.a)), n = q.length, um = n === 1 ? INFO[q[0].id].nome : '';
  switch (fase) {
    case 'novo': return um ? `${um} tem versão nova` : `${n} agentes têm versão nova`;
    case 'indo': return um ? `Atualizando o ${um}` : 'Atualizando os agentes';
    case 'falhou': return um ? `${um} não atualizou` : `${n} agentes não atualizaram`;
    case 'esperando': return um ? `${um} ficou esperando` : `${n} agentes ficaram esperando`;
    case 'fim': return um ? `${um} em dia` : 'Tudo em dia';
  }
}
/** A linha pequena de quem precisa de explicação. '' = as versões bastam. */
export const dizerItem = (a: Andamento, p: Programa | undefined, i: Item) => (a === 'esperando' && p?.ocupado ? dizerOcupado(p.ocupado) : a === 'falhou' ? (p?.estado === 'falta' ? 'Precisa instalar de novo' : `Continua na ${i.de}`) : '');
/** A palavra curta à direita, na cor do estado. O desenho em volta do logo diz o mesmo. */
export const ESTADO: Record<Andamento, { texto: string; tom: Tom }> = {
  livre: { texto: '', tom: 'neutro' }, fila: { texto: 'Na fila', tom: 'neutro' }, indo: { texto: 'Atualizando', tom: 'ia' },
  pronto: { texto: 'Em dia', tom: 'ok' }, falhou: { texto: 'Falhou', tom: 'erro' }, esperando: { texto: '', tom: 'atencao' }, // o motivo já está na linha
};
