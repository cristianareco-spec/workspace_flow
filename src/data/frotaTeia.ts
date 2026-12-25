/**
 * Frota (0.41), modo Workspace: transforma as tarefas numa teia. O projeto fica no meio, as tarefas em volta
 * e os arquivos em que elas mexem nas pontas, ligados por fios que dizem em que pé cada uma está.
 * Só conta, sem React: a tela (src/components/frota/Workspace.tsx) desenha o que sai daqui.
 */
import type { ArquivoFrota, TarefaFrota } from '../platform';
import type { PropostaFrota } from './frotaIA';
import { mesmaPasta } from './comecar.ts';
import { situacao } from './frota.ts';

export type Jeito = 'corre' | 'espera' | 'revisar' | 'erro' | 'parado' | 'feito' | 'proposta' | 'toque' | 'disputa' | 'passou' | 'remendo' | 'usa';
export type DadosFio = { jeito: Jeito; /** Fio em movimento: alguém trabalha nele agora. */ vivo?: boolean; /** Muda a cada ação do agente: uma luz percorre o fio. */ pulso?: number; /** A luz corre ao contrário: o agente devolve algo (terminou, respondeu). */ volta?: boolean; /** Tarefa do fio: quem conserta ou responde a partir dele. */ tarefa?: string; /** 1 a 3: fio mais grosso liga mais coisas. */ peso?: number; /** Vai reto até este ponto antes de curvar, para não passar por trás de outros cartões. */ ate?: number; /** Passa por cima de outras colunas: fica mais claro. */ longe?: boolean };
/** As pontas: 'd' sai ou chega pela direita do cartão, 'e' pela esquerda. */
export type Fio = { id: string; source: string; target: string; sourceHandle: 'd' | 'e'; targetHandle: 'd' | 'e'; type: 'fio'; data: DadosFio };
type Base = { altura: number; /** Aberto ali mesmo, com o conteúdo inteiro. */ aberto?: boolean; /** Aberto do lado esquerdo do projeto, no lugar que a teia deu: ele cresce para a esquerda. */ paraEsq?: boolean };
export type NoTeia =
  | { id: string; type: 'projeto'; position: XY; data: Base & { root: string; nome: string; ramo: string; prontas: number; trabalhando: number; esperando: number; /** Escolhido pela pessoa e ainda sem tarefa: o fio dele está solto. */ vazio?: boolean } }
  | { id: string; type: 'tarefa'; position: XY; data: Base & { t: TarefaFrota } }
  | { id: string; type: 'proposta'; position: XY; data: Base & { p: PropostaFrota } }
  | { id: string; type: 'arquivo'; position: XY; data: Base & { arquivo: string; mais: number; menos: number; novo: boolean; donas: TarefaFrota[]; agora: string[]; /** Quantos ficaram de fora (nó "e mais N"). */ resto?: number; /** Destes, quantos outra tarefa também mudou. */ brigas?: number } };
export type XY = { x: number; y: number };

export const LARG = { projeto: 216, tarefa: 288, proposta: 288, arquivo: 232 } as const;
/** Medida de um cartão aberto no lugar. Os vizinhos abrem espaço para ele. */
export const ABERTO = { tarefa: { w: 500, h: 520 }, arquivo: { w: 560, h: 400 } } as const;
/** A pessoa estica o cartão aberto pelo canto (0.42.1). O tamanho fica guardado por cartão. */
export type Tam = { w: number; h: number };
/** O menor tamanho depende do que há dentro: na tarefa têm de caber as quatro abas numa linha, um pedaço da conversa e o campo de recado. */
export const LIMITE_ABERTO = { tarefa: { minW: 420, minH: 400 }, arquivo: { minW: 380, minH: 280 }, maxW: 1100, maxH: 900 } as const;
export const CHAVE_TAMANHOS = 'trama.frota.aberto';
const dentro = (v: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, v)));
const ehTarefa = (id: string) => id.startsWith('t:');
/** `id`: de quem é o tamanho (os ids de tarefa começam com "t:"). */
export const caberAberto = ({ w, h }: Tam, id: string): Tam => { const m = LIMITE_ABERTO[ehTarefa(id) ? 'tarefa' : 'arquivo']; return { w: dentro(w, m.minW, LIMITE_ABERTO.maxW), h: dentro(h, m.minH, LIMITE_ABERTO.maxH) }; };
/** O tamanho de um cartão aberto: o que a pessoa deixou, ou o de sempre. */
export function tamanhoAberto(id: string, tamanhos: Record<string, Tam> = {}): Tam {
  const x = tamanhos[id]; return x ? caberAberto(x, id) : ehTarefa(id) ? ABERTO.tarefa : ABERTO.arquivo;
}
/** Tarefa que saiu da frota leva o tamanho do cartão dela. O dos arquivos fica: é do projeto. Sem nada para tirar, devolve o mesmo objeto. */
export function semTamanhosDe(tam: Record<string, Tam>, vivas: ReadonlySet<string>): Record<string, Tam> {
  const ks = Object.keys(tam), fica = ks.filter((k) => !ehTarefa(k) || vivas.has(k.slice(2)));
  return fica.length === ks.length ? tam : Object.fromEntries(fica.map((k) => [k, tam[k]]));
}
/** O que ficou guardado no computador. Qualquer coisa torta fica de fora. */
export function lerTamanhos(cru: string | null): Record<string, Tam> {
  let x: unknown; try { x = JSON.parse(cru ?? ''); } catch { return {}; }
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {};
  return Object.fromEntries(Object.entries(x as Record<string, Tam>).filter(([, v]) => !!v && Number.isFinite(v.w) && Number.isFinite(v.h)).map(([k, v]) => [k, caberAberto(v, k)]));
}
const VAO_X = 92, VAO_Y = 22, VAO_ARQ = 10, VAO_GRUPO = 72, POR_TAREFA = 4, PRONTAS = 4, POR_GRUPO = 4, DISPUTAS = 12;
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
export const mesmo = (arquivo: string, visto: string) => !!visto && (arquivo === visto || (visto.endsWith('…') && arquivo.startsWith(visto.slice(0, -1))));

/** Arquivos em que mais de uma tarefa aberta do mesmo projeto mexeu: ali as mudanças podem bater. */
export function disputas(l: TarefaFrota[]) {
  const m = new Map<string, TarefaFrota[]>();
  for (const t of l) if (!t.juntada) for (const a of t.arquivos ?? []) { const k = `${t.root}|${a.arquivo}`; m.set(k, [...(m.get(k) ?? []), t]); }
  for (const [k, v] of m) if (v.length < 2) m.delete(k);
  return m;
}

function jeitoDe(t: TarefaFrota, agora: number): DadosFio {
  const s = situacao(t, agora), pulso = t.ultimoSinal, tarefa = t.id;
  if (s.id === 'pronta') return { jeito: 'feito' };
  if (s.tom === 'erro' || s.id === 'conflito') return { jeito: 'erro', tarefa };
  if (s.id === 'parou' || s.id === 'interrompida') return { jeito: 'parado', tarefa };
  if (s.id === 'revisar' || s.id === 'respondeu') return { jeito: 'revisar', pulso, volta: true };
  if (s.precisa) return { jeito: 'espera', pulso, tarefa };
  // o agente entregou, e é o trama que trabalha: a luz vem do cartão para o projeto
  if (s.id === 'conferencia') return { jeito: 'corre', vivo: true, pulso: t.confere?.em ?? pulso, volta: true };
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
type Arq = { id: string; a: ArquivoFrota; donas: TarefaFrota[]; daqui: TarefaFrota[]; agora: string[]; resto?: number; brigas?: number; alvo: number; h: number };
const pilha = (l: { h: number }[], vao: number) => l.reduce((s, x) => s + x.h + vao, l.length ? -vao : 0);

/**
 * Onde cada cartão ficou da última vez: lado, ordem e vaga. Quem já está na tela não troca de lugar porque outro
 * mudou de estado, e o botão que a pessoa vai apertar não sai debaixo do cursor.
 */
export type Lugares = { itens: Record<string, { lado: Lado; n: number; vaga: number }>; comeco: Record<string, { y: number; quem: string }> };
export const SEM_LUGARES: Lugares = { itens: {}, comeco: {} };
const NENHUM: ReadonlySet<string> = new Set();

export function montarTeia(l: TarefaFrota[], { propostas, agora, alturas, movidos, abertos = NENHUM, tamanhos = {}, lugares = SEM_LUGARES, projetos = [] }: { propostas: PropostaFrota[]; agora: number; alturas: Map<string, number>; movidos: Record<string, XY>; abertos?: ReadonlySet<string>; /** O tamanho que a pessoa deu a cada cartão aberto. */ tamanhos?: Record<string, Tam>; lugares?: Lugares; /** Projetos que a pessoa trouxe, com ou sem tarefa: [pasta, nome]. */ projetos?: [string, string][] }): { nos: NoTeia[]; fios: Fio[]; lugares: Lugares } {
  const novos: Lugares = { itens: {}, comeco: {} };
  let ultimo = Math.max(0, ...Object.values(lugares.itens).map((x) => x.n));
  const nos: NoTeia[] = [], fios: Fio[] = [], brigas = disputas(l);
  const roots = [...new Set([...[...l].sort((a, b) => a.criada - b.criada).map((t) => t.raiz), ...propostas.map((p) => p.root)])];
  for (const [r] of projetos) if (!roots.some((x) => mesmaPasta(x, r))) roots.push(r);
  const tam = (id: string) => tamanhoAberto(id, tamanhos);
  const alt = (id: string, p: number) => (abertos.has(id) ? tam(id).h : alturas.get(id) ?? p);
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
      // com um cartão aberto na coluna, a de fora se afasta; do lado esquerdo ele cresce para fora do projeto
      const largo = Math.max(0, ...lados[lado].filter((x) => abertos.has(x.id)).map((x) => tam(x.id).w - LARG.tarefa));
      const centro = new Map<string, number>();
      // o começo da coluna só muda quando alguém entra ou sai dela
      const quem = lados[lado].map((x) => x.id).join(), c = `${root}|${lado}`, antes = lugares.comeco[c];
      let y = topo + (antes?.quem === quem ? antes.y : (alto - pilhaDe(lados[lado])) / 2);
      novos.comeco[c] = { y: y - topo, quem };
      for (const x of lados[lado]) {
        centro.set(x.id, (movidos[x.id]?.y ?? y) + x.h / 2);
        const aberto = abertos.has(x.id), position = { x: X[lado].tarefa - (aberto && lado === 'e' ? tam(x.id).w - LARG.tarefa : 0), y };
        if (x.t) por({ id: x.id, type: 'tarefa', position, data: { altura: x.h, t: x.t, ...(aberto ? { aberto, ...(lado === 'e' && !movidos[x.id] ? { paraEsq: true } : {}) } : {}) } }); else por({ id: x.id, type: 'proposta', position, data: { altura: x.h, p: x.p! } });
        ligar(idR, x.id, lado, x.t ? jeitoDe(x.t, agora) : { jeito: 'proposta' });
        y += novos.itens[x.id].vaga + VAO_Y;
      }
      const arqs = arquivosDe(lados[lado].flatMap((x) => (x.t && !x.t.juntada ? [x.t] : [])), root, brigas, centro, alt);
      let livre = topo;
      for (const g of agrupar(arqs)) {
        let yy = Math.max(livre, g.alvo - g.h / 2);
        for (const x of g.itens) {
          por({ id: x.id, type: 'arquivo', position: { x: X[lado].arquivo + (lado === 'd' ? largo : -largo - (abertos.has(x.id) ? tam(x.id).w - LARG.arquivo : 0)), y: yy }, data: { altura: x.h, ...(abertos.has(x.id) ? { aberto: true, ...(lado === 'e' && !movidos[x.id] ? { paraEsq: true } : {}) } : {}), arquivo: x.a.arquivo, mais: x.a.mais, menos: x.a.menos, novo: x.a.novo, donas: x.donas, agora: x.agora, ...(x.resto ? { resto: x.resto } : {}), ...(x.brigas ? { brigas: x.brigas } : {}) } });
          for (const t of x.daqui) { const vivo = x.agora.includes(t.id); ligar(`t:${t.id}`, x.id, lado, { jeito: x.donas.length > 1 ? 'disputa' : 'toque', vivo, ...(vivo ? { pulso: t.ultimoSinal } : {}) }); }
          yy += x.h + VAO_ARQ;
        }
        livre = yy; fim = Math.max(fim, yy - VAO_ARQ);
      }
    }
    const sit = abertas.map((t) => situacao(t, agora));
    por({ id: idR, type: 'projeto', position: { x: 0, y: topo + (alto - altura) / 2 }, data: { altura, root, nome: todas[0]?.projeto ?? (props[0]?.projeto || projetos.find(([r]) => r === root)?.[1] || 'Projeto a escolher'), ramo: todas[0]?.base ?? '', prontas: prontas.length, trabalhando: sit.filter((s) => !s.precisa).length, esperando: sit.filter((s) => s.precisa).length, ...(todas.length || props.length ? {} : { vazio: true }) } });
    topo = fim + VAO_GRUPO;
  }
  return { nos, fios, lugares: novos };
}

/**
 * Os arquivos disputados que aparecem na teia. Dois agentes que mexeram nos mesmos 60 arquivos encheriam a tela: cada
 * grupo de tarefas mostra os que mais mudaram, um grupo por vez até o limite, e o resto entra na conta de "e mais N".
 */
function disputasEmVista(tarefas: TarefaFrota[], brigas: Map<string, TarefaFrota[]>) {
  const peso = new Map<string, number>(), grupos = new Map<string, string[]>(), sai = new Set<string>();
  for (const t of tarefas) for (const a of t.arquivos ?? []) {
    const k = `${t.root}|${a.arquivo}`, donas = brigas.get(k); if (!donas) continue;
    if (!peso.has(k)) { const g = donas.map((x) => x.id).join(), l = grupos.get(g); if (l) l.push(k); else grupos.set(g, [k]); }
    peso.set(k, (peso.get(k) ?? 0) + a.mais + a.menos);
  }
  for (const l of grupos.values()) l.sort((a, b) => peso.get(b)! - peso.get(a)! || a.localeCompare(b));
  for (let i = 0; i < POR_GRUPO; i++) for (const l of grupos.values()) if (l[i] && sai.size < DISPUTAS) sai.add(l[i]);
  return sai;
}
/** Os arquivos de um lado da teia: a disputa e o que está sendo editado primeiro; dos outros, os que mais mudaram. */
function arquivosDe(tarefas: TarefaFrota[], root: string, brigas: Map<string, TarefaFrota[]>, centro: Map<string, number>, alt: (id: string, p: number) => number): Arq[] {
  const arqs = new Map<string, Arq>(), vista = disputasEmVista(tarefas, brigas);
  for (const t of tarefas) {
    const editando = mexendoEm(t), lista = [...(t.arquivos ?? [])].sort((a, b) => b.mais + b.menos - a.mais - a.menos), cy = centro.get(`t:${t.id}`)!;
    const disputado = (a: ArquivoFrota) => brigas.has(`${t.root}|${a.arquivo}`), fixos = lista.filter((a) => vista.has(`${t.root}|${a.arquivo}`) || mesmo(a.arquivo, editando));
    const mostra = [...fixos, ...lista.filter((a) => !fixos.includes(a) && !disputado(a)).slice(0, Math.max(0, POR_TAREFA - fixos.length))];
    for (const a of mostra) {
      const id = `a:${root}|${a.arquivo}`, x = arqs.get(id) ?? { id, a, donas: [], daqui: [], agora: [], alvo: 0, h: 0 };
      x.donas = brigas.get(`${t.root}|${a.arquivo}`) ?? [t];
      x.daqui.push(t); x.alvo += cy; if (mesmo(a.arquivo, editando)) x.agora.push(t.id);
      arqs.set(id, x);
    }
    const resto = Math.max(lista.length, t.mudou.arquivos) - mostra.length, brigam = lista.filter(disputado).length - mostra.filter(disputado).length;
    if (resto > 0) arqs.set(`m:${t.id}`, { id: `m:${t.id}`, a: { arquivo: '', mais: 0, menos: 0, novo: false }, donas: [t], daqui: [t], agora: [], resto, ...(brigam ? { brigas: brigam } : {}), alvo: cy, h: 0 });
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
