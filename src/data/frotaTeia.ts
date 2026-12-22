/**
 * Frota (0.41), modo Workspace: transforma as tarefas numa teia. O projeto fica no meio, as tarefas em volta
 * e os arquivos em que elas mexem nas pontas, ligados por fios que dizem em que pé cada uma está.
 * Só conta, sem React: a tela (src/components/frota/Workspace.tsx) desenha o que sai daqui.
 */
import type { ArquivoFrota, TarefaFrota } from '../platform';
import type { PropostaFrota } from './frotaIA';
import { situacao } from './frota.ts';

export type Jeito = 'corre' | 'espera' | 'revisar' | 'erro' | 'parado' | 'feito' | 'proposta' | 'toque' | 'disputa';
export type DadosFio = { jeito: Jeito; /** Fio em movimento: alguém trabalha nele agora. */ vivo?: boolean; /** Muda a cada sinal do agente: um ponto percorre o fio. */ pulso?: number };
/** As pontas: 'd' sai ou chega pela direita do cartão, 'e' pela esquerda. */
export type Fio = { id: string; source: string; target: string; sourceHandle: 'd' | 'e'; targetHandle: 'd' | 'e'; type: 'fio'; data: DadosFio };
type Base = { altura: number };
export type NoTeia =
  | { id: string; type: 'projeto'; position: XY; data: Base & { root: string; nome: string; ramo: string; prontas: number; trabalhando: number; esperando: number } }
  | { id: string; type: 'tarefa'; position: XY; data: Base & { t: TarefaFrota } }
  | { id: string; type: 'proposta'; position: XY; data: Base & { p: PropostaFrota } }
  | { id: string; type: 'arquivo'; position: XY; data: Base & { arquivo: string; mais: number; menos: number; novo: boolean; donas: TarefaFrota[]; agora: string[]; /** Quantos ficaram de fora (nó "e mais N"). */ resto?: number } };
export type XY = { x: number; y: number };

export const LARG = { projeto: 216, tarefa: 288, proposta: 288, arquivo: 232 } as const;
const VAO_X = 92, VAO_Y = 22, VAO_ARQ = 10, VAO_GRUPO = 72, POR_TAREFA = 4, PRONTAS = 4;
/** O projeto fica no meio; as tarefas e os arquivos abrem para os dois lados. */
type Lado = 'd' | 'e';
const X = {
  d: { tarefa: LARG.projeto + VAO_X, arquivo: LARG.projeto + LARG.tarefa + 2 * VAO_X },
  e: { tarefa: -VAO_X - LARG.tarefa, arquivo: -2 * VAO_X - LARG.tarefa - LARG.arquivo },
};

/** O arquivo em que o agente está mexendo agora ('' = nenhum). */
export function mexendoEm(t: TarefaFrota) {
  if (!t.viva || t.juntada || t.atividade !== 'trabalhando') return '';
  return /^Editando (.+)$/.exec(t.fazendo ?? '')?.[1] ?? '';
}
const mesmo = (arquivo: string, visto: string) => !!visto && (arquivo === visto || (visto.endsWith('…') && arquivo.startsWith(visto.slice(0, -1))));

/** Arquivos em que mais de uma tarefa aberta do mesmo projeto mexeu: ali as mudanças podem bater. */
export function disputas(l: TarefaFrota[]) {
  const m = new Map<string, TarefaFrota[]>();
  for (const t of l) if (!t.juntada) for (const a of t.arquivos ?? []) { const k = `${t.root}|${a.arquivo}`; m.set(k, [...(m.get(k) ?? []), t]); }
  for (const [k, v] of m) if (v.length < 2) m.delete(k);
  return m;
}

function jeitoDe(t: TarefaFrota, agora: number): DadosFio {
  const s = situacao(t, agora), pulso = t.ultimoSinal;
  if (s.id === 'pronta') return { jeito: 'feito' };
  if (s.tom === 'erro') return { jeito: 'erro' };
  if (s.id === 'parou') return { jeito: 'parado' };
  if (s.id === 'revisar' || s.id === 'respondeu') return { jeito: 'revisar' };
  if (s.precisa) return { jeito: 'espera', pulso };
  return { jeito: 'corre', vivo: true, pulso };
}

/** Altura de cada cartão antes de a tela medir de verdade. */
const palpite = (t: TarefaFrota) => (t.atividade === 'permissao' ? 232 : t.juntada ? 96 : 132);

/** Tarefas que mexem no mesmo arquivo ficam juntas, para os fios da disputa não cruzarem a teia. */
function juntas(l: TarefaFrota[], brigas: Map<string, TarefaFrota[]>) {
  const grupo = new Map(l.map((t, i) => [t.id, i]));
  for (const v of brigas.values()) {
    const ids = v.map((t) => grupo.get(t.id)).filter((x) => x !== undefined), menor = Math.min(...ids);
    for (const [k, g] of grupo) if (ids.includes(g)) grupo.set(k, menor);
  }
  const m = new Map<number, TarefaFrota[]>();
  for (const t of l) { const g = grupo.get(t.id)!; m.set(g, [...(m.get(g) ?? []), t]); }
  return [...m.values()];
}

type Item = { id: string; h: number; t?: TarefaFrota; p?: PropostaFrota };
/** donas: todas as que mexem no arquivo; daqui: as deste lado da teia. */
type Arq = { id: string; a: ArquivoFrota; donas: TarefaFrota[]; daqui: TarefaFrota[]; agora: string[]; resto?: number; alvo: number; h: number };
const pilha = (l: { h: number }[], vao: number) => l.reduce((s, x) => s + x.h + vao, l.length ? -vao : 0);

/**
 * Onde cada cartão ficou da última vez: lado, ordem e vaga. Quem já está na tela não troca de lugar porque outro
 * mudou de estado, e o botão que a pessoa vai apertar não sai debaixo do cursor.
 */
export type Lugares = { itens: Record<string, { lado: Lado; n: number; vaga: number }>; comeco: Record<string, { y: number; quem: string }> };
export const SEM_LUGARES: Lugares = { itens: {}, comeco: {} };

export function montarTeia(l: TarefaFrota[], { propostas, agora, alturas, movidos, lugares = SEM_LUGARES }: { propostas: PropostaFrota[]; agora: number; alturas: Map<string, number>; movidos: Record<string, XY>; lugares?: Lugares }): { nos: NoTeia[]; fios: Fio[]; lugares: Lugares } {
  const novos: Lugares = { itens: {}, comeco: {} };
  let ultimo = Math.max(0, ...Object.values(lugares.itens).map((x) => x.n));
  const nos: NoTeia[] = [], fios: Fio[] = [], brigas = disputas(l);
  const roots = [...new Set([...[...l].sort((a, b) => a.criada - b.criada).map((t) => t.raiz), ...propostas.map((p) => p.root)])];
  const alt = (id: string, p: number) => alturas.get(id) ?? p;
  const por = (n: NoTeia) => { const m = movidos[n.id]; if (m) n.position = m; nos.push(n); };
  const ligar = (source: string, target: string, lado: Lado, data: DadosFio) => fios.push({ id: `${source}>${target}`, source, target, sourceHandle: lado, targetHandle: lado === 'd' ? 'e' : 'd', type: 'fio', data });
  let topo = 0;

  for (const root of roots) {
    // a ordem é a de criação, e não a do estado: o cartão não muda de lugar enquanto o agente trabalha
    const todas = l.filter((t) => t.raiz === root).sort((a, b) => a.criada - b.criada || a.id.localeCompare(b.id)), props = propostas.filter((p) => p.root === root);
    const abertas = todas.filter((t) => !t.juntada), prontas = todas.filter((t) => t.juntada).sort((a, b) => b.juntada!.em - a.juntada!.em);
    const idR = `r:${root}`;
    const deTarefa = (t: TarefaFrota): Item => ({ id: `t:${t.id}`, h: alt(`t:${t.id}`, palpite(t)), t });
    const blocos: Item[][] = [...juntas(abertas, brigas).map((g) => g.map(deTarefa)), ...props.map((p) => [{ id: `i:${p.id}`, h: alt(`i:${p.id}`, 150), p }]), ...prontas.slice(0, PRONTAS).map((t) => [deTarefa(t)])];
    const lados: Record<Lado, Item[]> = { d: [], e: [] };
    const dois = blocos.flat().length > 2;
    // primeiro quem já tem lugar; os novos entram onde há menos gente, ou do lado de quem disputa arquivo com eles
    for (const x of blocos.flat()) { const de = lugares.itens[x.id]; if (de) { novos.itens[x.id] = { ...de }; lados[de.lado].push(x); } }
    for (const b of blocos) {
      const chegou = b.filter((x) => !lugares.itens[x.id]); if (!chegou.length) continue;
      const lado = b.map((x) => lugares.itens[x.id]?.lado).find(Boolean) ?? (dois && lados.d.length > lados.e.length ? 'e' : 'd');
      for (const x of chegou) { novos.itens[x.id] = { lado, n: ++ultimo, vaga: 0 }; lados[lado].push(x); }
    }
    for (const lado of ['d', 'e'] as Lado[]) {
      lados[lado].sort((a, b) => novos.itens[a.id].n - novos.itens[b.id].n);
      // com alguém esperando a decisão da pessoa deste lado, as vagas não encolhem: os de baixo não sobem
      const espera = lados[lado].some((x) => x.t?.permissao);
      for (const x of lados[lado]) { const g = novos.itens[x.id]; g.vaga = espera ? Math.max(g.vaga, x.h) : x.h; }
    }

    const pilhaDe = (v: Item[]) => pilha(v.map((x) => ({ h: novos.itens[x.id].vaga })), VAO_Y);
    const altura = alt(idR, 132), alto = Math.max(altura, pilhaDe(lados.d), pilhaDe(lados.e));
    let fim = topo + alto;
    for (const lado of ['d', 'e'] as Lado[]) {
      const centro = new Map<string, number>();
      // o começo da coluna só muda quando alguém entra ou sai dela
      const quem = lados[lado].map((x) => x.id).join(), c = `${root}|${lado}`, antes = lugares.comeco[c];
      let y = topo + (antes?.quem === quem ? antes.y : (alto - pilhaDe(lados[lado])) / 2);
      novos.comeco[c] = { y: y - topo, quem };
      for (const x of lados[lado]) {
        centro.set(x.id, (movidos[x.id]?.y ?? y) + x.h / 2);
        const position = { x: X[lado].tarefa, y };
        if (x.t) por({ id: x.id, type: 'tarefa', position, data: { altura: x.h, t: x.t } }); else por({ id: x.id, type: 'proposta', position, data: { altura: x.h, p: x.p! } });
        ligar(idR, x.id, lado, x.t ? jeitoDe(x.t, agora) : { jeito: 'proposta' });
        y += novos.itens[x.id].vaga + VAO_Y;
      }
      const arqs = arquivosDe(lados[lado].flatMap((x) => (x.t && !x.t.juntada ? [x.t] : [])), root, brigas, centro, alt);
      let livre = topo;
      for (const g of agrupar(arqs)) {
        let yy = Math.max(livre, g.alvo - g.h / 2);
        for (const x of g.itens) {
          por({ id: x.id, type: 'arquivo', position: { x: X[lado].arquivo, y: yy }, data: { altura: x.h, arquivo: x.a.arquivo, mais: x.a.mais, menos: x.a.menos, novo: x.a.novo, donas: x.donas, agora: x.agora, ...(x.resto ? { resto: x.resto } : {}) } });
          for (const t of x.daqui) { const vivo = x.agora.includes(t.id); ligar(`t:${t.id}`, x.id, lado, { jeito: x.donas.length > 1 ? 'disputa' : 'toque', vivo, ...(vivo ? { pulso: t.ultimoSinal } : {}) }); }
          yy += x.h + VAO_ARQ;
        }
        livre = yy; fim = Math.max(fim, yy - VAO_ARQ);
      }
    }
    const sit = abertas.map((t) => situacao(t, agora));
    por({ id: idR, type: 'projeto', position: { x: 0, y: topo + (alto - altura) / 2 }, data: { altura, root, nome: todas[0]?.projeto ?? (props[0]?.projeto || 'Projeto a escolher'), ramo: todas[0]?.base ?? '', prontas: prontas.length, trabalhando: sit.filter((s) => !s.precisa).length, esperando: sit.filter((s) => s.precisa).length } });
    topo = fim + VAO_GRUPO;
  }
  return { nos, fios, lugares: novos };
}

/** Os arquivos de um lado da teia: os disputados e o que está sendo editado sempre; dos outros, os que mais mudaram. */
function arquivosDe(tarefas: TarefaFrota[], root: string, brigas: Map<string, TarefaFrota[]>, centro: Map<string, number>, alt: (id: string, p: number) => number): Arq[] {
  const arqs = new Map<string, Arq>();
  for (const t of tarefas) {
    const editando = mexendoEm(t), lista = [...(t.arquivos ?? [])].sort((a, b) => b.mais + b.menos - a.mais - a.menos), cy = centro.get(`t:${t.id}`)!;
    const fixos = lista.filter((a) => brigas.has(`${t.root}|${a.arquivo}`) || mesmo(a.arquivo, editando));
    const mostra = [...fixos, ...lista.filter((a) => !fixos.includes(a)).slice(0, Math.max(0, POR_TAREFA - fixos.length))];
    for (const a of mostra) {
      const id = `a:${root}|${a.arquivo}`, x = arqs.get(id) ?? { id, a, donas: [], daqui: [], agora: [], alvo: 0, h: 0 };
      x.donas = brigas.get(`${t.root}|${a.arquivo}`) ?? [t];
      x.daqui.push(t); x.alvo += cy; if (mesmo(a.arquivo, editando)) x.agora.push(t.id);
      arqs.set(id, x);
    }
    const resto = Math.max(lista.length, t.mudou.arquivos) - mostra.length;
    if (resto > 0) arqs.set(`m:${t.id}`, { id: `m:${t.id}`, a: { arquivo: '', mais: 0, menos: 0, novo: false }, donas: [t], daqui: [t], agora: [], resto, alvo: cy, h: 0 });
  }
  return [...arqs.values()].map((x) => ({ ...x, alvo: x.alvo / x.daqui.length, h: alt(x.id, x.resto ? 30 : x.donas.length > 1 ? 74 : 44) })).sort((a, b) => a.alvo - b.alvo || Number(!!a.resto) - Number(!!b.resto));
}
/** Cada arquivo na altura de quem mexe nele. Os que encostariam viram um grupo só, centrado entre as tarefas. */
function agrupar(l: Arq[]) {
  const g: { itens: Arq[]; h: number; alvo: number }[] = [];
  for (const x of l) {
    g.push({ itens: [x], h: x.h, alvo: x.alvo });
    while (g.length > 1) {
      const b = g[g.length - 1], a = g[g.length - 2];
      if (a.alvo + a.h / 2 + VAO_ARQ <= b.alvo - b.h / 2) break;
      g.splice(-2, 2, { itens: [...a.itens, ...b.itens], h: a.h + VAO_ARQ + b.h, alvo: (a.alvo * a.itens.length + b.alvo * b.itens.length) / (a.itens.length + b.itens.length) });
    }
  }
  return g;
}
