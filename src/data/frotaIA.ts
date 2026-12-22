/**
 * Frota (0.41): o que a IA do trama lê, confere e propõe. Ela acompanha as tarefas, deixa um parecer e propõe
 * tarefas novas. Começar, permitir comando, juntar e descartar continuam sendo só da pessoa: nada aqui faz isso.
 */
import { create } from 'zustand';
import type { ArquivoFrota, TarefaFrota } from '../platform';
import { situacao, tempoCurto } from './frota.ts';
import { disputas } from './frotaTeia.ts';

export type PropostaFrota = { id: string; root: string; projeto: string; titulo: string; pedido: string; agente: 'claude' | 'codex'; em: number; exemplo?: boolean };
export type ParecerFrota = { veredito: 'aprovado' | 'ajustar'; resumo: string; pontos: string[]; /** Ajuste sugerido: só vai para o agente se a pessoa mandar. */ recado?: string; em: number; /** Retrato do trabalho conferido. */ marca: string };
type Rec = Record<string, unknown>;

export const MAX_PROPOSTAS = 8;
/** Arquivos de chaves e senhas: a IA nunca recebe o conteúdo (mesma lista do electron/frota-regras.cjs). */
export const SEGREDO = /(^|\/)(\.env(\.(?!example$|sample$|template$)[\w.-]+)?|[^/]*\.pem|[^/]*\.key|id_rsa|id_ed25519|credentials\.json|[^/]*\.p12|[^/]*\.pfx)$/i;

const txt = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const igual = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;

/** Por id ou pelo nome inteiro. Na dúvida não escolhe: a IA pergunta ou lê a lista de novo. */
export function acharTarefa(l: TarefaFrota[], ref: unknown) {
  const r = txt(ref, 200); if (!r) return undefined;
  const nome = l.filter((t) => igual(t.titulo, r));
  return l.find((t) => t.id === r) ?? (nome.length === 1 ? nome[0] : undefined);
}

const marcaDe = (t: TarefaFrota) => `${t.turnos}-${t.mudou.arquivos}-${t.mudou.mais}-${t.mudou.menos}`;
/** O parecer vale enquanto o trabalho for o mesmo que a IA leu. */
export const parecerVale = (p: ParecerFrota | undefined, t: TarefaFrota) => !!p && p.marca === marcaDe(t);

export function resumoParaIA(l: TarefaFrota[], { propostas, pareceres, agora }: { propostas: PropostaFrota[]; pareceres: Record<string, ParecerFrota>; agora: number }) {
  return {
    tarefas: l.map((t) => {
      const s = situacao(t, agora), p = pareceres[t.id];
      return {
        id: t.id, titulo: t.titulo, projeto: t.projeto, agente: t.agente === 'claude' ? 'Claude Code' : 'Codex', situacao: s.texto, espera_a_pessoa: s.precisa, ha: tempoCurto(agora - t.desde),
        pedido: t.pedido.slice(0, 1500), ...(t.fazendo ? { fazendo: t.fazendo } : {}), ...(s.nota ? { nota: s.nota } : {}), ...(t.permissao ? { pede_permissao_para: t.permissao.texto.slice(0, 300), risco: t.permissao.perigo || undefined } : {}),
        ...(t.resposta ? { resposta_do_agente: t.resposta.slice(0, 1200) } : {}), mudou: t.mudou, arquivos: (t.arquivos ?? []).slice(0, 40).map((a) => a.arquivo), ...(t.conflito?.length ? { conflito_em: t.conflito } : {}),
        ...(parecerVale(p, t) ? { parecer: p.veredito } : {}),
      };
    }),
    arquivos_disputados: [...disputas(l)].map(([k, v]) => ({ arquivo: k.slice(k.indexOf('|') + 1), tarefas: v.map((t) => t.titulo) })),
    propostas_esperando: propostas.map((p) => ({ titulo: p.titulo, projeto: p.projeto || 'a escolher', agente: p.agente })),
  };
}

/** O pedido aparece inteiro no cartão (três linhas curtas)? Se não, a pessoa abre e lê antes de começar. */
export const pedidoCabe = (p: string) => p.length <= 110 && p.split('\n').length <= 3;

export function normParecer(a: Rec, t: TarefaFrota, agora: number): ParecerFrota {
  if (a.veredito !== 'aprovado' && a.veredito !== 'ajustar') throw new Error('O veredito é "aprovado" ou "ajustar".');
  if (t.juntada) throw new Error('Esta tarefa já está no projeto.');
  if (t.atividade !== 'parado') throw new Error('O agente ainda está trabalhando nesta tarefa. Espere ele terminar para dar o parecer.');
  const resumo = txt(a.resumo, 400); if (!resumo) throw new Error('Escreva o resumo do parecer.');
  const recado = txt(a.recado, 4000);
  return { veredito: a.veredito, resumo, pontos: (Array.isArray(a.pontos) ? a.pontos : []).map((x) => (typeof x === 'number' ? String(x) : txt(x, 300))).filter(Boolean).slice(0, 8), ...(recado && a.veredito === 'ajustar' ? { recado } : {}), em: agora, marca: marcaDe(t) };
}

/** Propostas da IA. O projeto vem pelo nome, e só entre os que a pessoa já usou aqui: caminho nenhum vem da IA. */
export function normPropostas(a: Rec, conhecidos: [root: string, nome: string][], agora: number): PropostaFrota[] {
  const nome = txt(a.projeto, 120), certos = nome ? conhecidos.filter(([, n]) => igual(n, nome)) : conhecidos;
  const [root, projeto] = certos.length === 1 ? certos[0] : ['', ''];
  const l = (Array.isArray(a.tarefas) ? a.tarefas : []).map((x) => (x && typeof x === 'object' ? (x as Rec) : {})).filter((x) => txt(x.pedido, 10)).slice(0, MAX_PROPOSTAS);
  if (!l.length) throw new Error('Mande pelo menos uma tarefa com o pedido escrito.');
  return l.map((x, i) => { const pedido = txt(x.pedido, 12_000); return { id: `p${agora.toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`, root, projeto, titulo: txt(x.titulo, 80) || pedido.split('\n')[0].slice(0, 80), pedido, agente: x.agente === 'codex' ? 'codex' as const : 'claude' as const, em: agora }; });
}

/** As mudanças em texto, até o limite, sem abrir arquivo de chaves. */
export async function textoDasMudancas(l: ArquivoFrota[], ler: (arquivo: string) => Promise<string>, limite = 60_000) {
  const mudancas: { arquivo: string; texto: string }[] = [], nao_lidos: string[] = [];
  let sobra = limite;
  for (const a of l) {
    if (SEGREDO.test(a.arquivo) || sobra <= 0) { nao_lidos.push(a.arquivo); continue; }
    const s = await ler(a.arquivo);
    mudancas.push({ arquivo: a.arquivo, texto: s.length > sobra ? s.slice(0, sobra) + '\n[cortado]' : s || '[não é texto]' });
    sobra -= s.length;
  }
  return { mudancas, nao_lidos };
}

/** Demonstração da versão web: uma proposta esperando e um parecer na tarefa pronta para revisar. */
export function exemplosIA(l: TarefaFrota[], agora = Date.now()): Guardado {
  const t = l.find((x) => x.atividade === 'parado' && !x.juntada);
  return {
    propostas: [{ id: 'exp1', root: l[0]?.raiz ?? '', projeto: l[0]?.projeto ?? '', titulo: 'Avisar quando o Pix cair', pedido: 'Quando o pagamento por Pix for confirmado, mostre um aviso na tela do pedido.', agente: 'claude', em: agora, exemplo: true }],
    pareceres: t ? { [t.id]: normParecer({ veredito: 'ajustar', resumo: 'O login faz o que você pediu. Falta um cuidado antes de juntar.', pontos: ['O código do e-mail não expira.'], recado: 'Faça o código do e-mail valer por 10 minutos e avise quando ele expirar.' }, t, agora) } : {},
  };
}

/* ---------- guardado neste computador ---------- */
const CHAVE = 'trama.frota.ia';
type Guardado = { propostas: PropostaFrota[]; pareceres: Record<string, ParecerFrota> };
function abrir(): Guardado {
  try { const x = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<Guardado>; return { propostas: Array.isArray(x.propostas) ? x.propostas.slice(0, 40) : [], pareceres: x.pareceres && typeof x.pareceres === 'object' ? x.pareceres : {} }; } catch { return { propostas: [], pareceres: {} }; }
}
export const useFrotaIA = create<Guardado & { propor: (l: PropostaFrota[]) => void; dispensar: (id: string) => void; parecer: (tarefa: string, p: ParecerFrota) => void; limpar: (vivas: string[]) => void; /** Tarefas que a IA está lendo agora (não fica guardado). */ lendo: Record<string, number>; ler: (id: string, sim: boolean) => void }>((set, get) => {
  const por = (x: Partial<Guardado>) => { set(x); try { const { propostas, pareceres } = get(); localStorage.setItem(CHAVE, JSON.stringify({ propostas: propostas.filter((p) => !p.exemplo), pareceres })); } catch { /* sem armazenamento */ } };
  return {
    ...abrir(), lendo: {},
    ler: (id, sim) => {
      const { [id]: _, ...resto } = get().lendo, em = Date.now();
      set({ lendo: sim ? { ...resto, [id]: em } : resto });
      // se a conversa parar no meio, o selo não fica preso
      if (sim) setTimeout(() => { if (get().lendo[id] === em) get().ler(id, false); }, 90_000);
    },
    propor: (l) => por({ propostas: [...get().propostas, ...l].slice(-40) }),
    dispensar: (id) => por({ propostas: get().propostas.filter((p) => p.id !== id) }),
    parecer: (tarefa, p) => { get().ler(tarefa, false); por({ pareceres: { ...get().pareceres, [tarefa]: p } }); },
    /** Parecer de tarefa que saiu do quadro não fica guardado. */
    limpar: (vivas) => { const s = new Set(vivas), e = Object.entries(get().pareceres), f = e.filter(([id]) => s.has(id)); if (f.length !== e.length) por({ pareceres: Object.fromEntries(f) }); },
  };
});
