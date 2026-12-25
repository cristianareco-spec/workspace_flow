/**
 * Frota (0.41): o que a IA do trama lê, confere e propõe. Ela acompanha as tarefas, deixa um parecer e propõe
 * tarefas novas. Começar, permitir comando, juntar e descartar continuam sendo só da pessoa: nada aqui faz isso.
 */
import { create } from 'zustand';
import type { AgenteFrota, ArquivoFrota, TarefaFrota } from '../platform';
import { ehDaFrota, NOME_FROTA } from './agentesFrota.ts';
import { MAX_PEDIDO, situacao, tempoCurto } from './frota.ts';
import { recusa } from './agente.ts';
import { disputas } from './frotaTeia.ts';

export type PropostaFrota = { id: string; root: string; projeto: string; titulo: string; pedido: string; /** Sugestão da IA. Sem ela, ou se ele não está aqui, faz quem estiver pronto. */ agente?: AgenteFrota; em: number; exemplo?: boolean; /** Veio do Debug: o sistema, as telas, as chamadas da API e os problemas que ela conserta. O pedido tem o que foi visto no sistema da pessoa, e por isso não fica gravado. */ debug?: { sistema: string; telas: string[]; apis?: string[]; quais: string[]; onde?: number[][] } };
export type ParecerFrota = { veredito: 'aprovado' | 'ajustar'; resumo: string; pontos: string[]; /** Ajuste sugerido: só vai para o agente se a pessoa mandar. */ recado?: string; em: number; /** Retrato do trabalho que a IA leu. */ marca: string; /** Quantos arquivos ela leu, de quantos mudaram. */ leu?: [number, number] };
/** O que a IA leu de uma tarefa, e em que ponto o trabalho estava. Sem leitura não há parecer. */
export type LeituraFrota = { marca: string; lidos: string[]; total: number };
type Rec = Record<string, unknown>;

export const MAX_PROPOSTAS = 8;
/** Texto que aparece na tela inteiro: sem letras invisíveis, que esconderiam uma ordem de quem aprova. */
const visivel = (s: string) => s.replace(/\r\n?/g, '\n').replace(/[\p{Cf}\p{Co}\p{Cn}\u2028\u2029]|(?![\n\t])\p{Cc}/gu, '');
const txt = (v: unknown, n: number) => (typeof v === 'string' ? visivel(v).trim().slice(0, n) : '');
/** Linhas com cara de chave não vão para a IA, mesmo num arquivo comum. */
const CHAVES = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)|\b(?:sk|rk|pk)_(?:live|test)_\w{8,}|\bsk-[\w-]{20,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bxox[abprs]-[\w-]{10,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{30,}|\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}|_authToken\s*=\s*\S+|\b\w+:\/\/[^\s:/@]+:[^\s@/]+@/g;
export const semChaves = (s: string) => s.replace(CHAVES, '[chave escondida]');
const igual = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;

/** Por id ou pelo nome inteiro. Na dúvida não escolhe: a IA pergunta ou lê a lista de novo. */
export function acharTarefa(l: TarefaFrota[], ref: unknown) {
  const r = txt(ref, 200); if (!r) return undefined;
  const nome = l.filter((t) => igual(t.titulo, r));
  return l.find((t) => t.id === r) ?? (nome.length === 1 ? nome[0] : undefined);
}

/** O ponto do trabalho: a vez e o retrato dos arquivos, que muda quando qualquer um deles muda. */
export const marcaDe = (t: Pick<TarefaFrota, 'turnos' | 'retrato'>, retrato = t.retrato ?? '') => `${t.turnos}-${retrato}`;
/** Leituras do mesmo ponto se somam (arquivo por arquivo); se o trabalho andou, começa de novo. */
export const somarLeitura = (antes: LeituraFrota | undefined, marca: string, lidos: string[], total: number): LeituraFrota => ({ marca, total, lidos: [...new Set([...(antes?.marca === marca ? antes.lidos : []), ...lidos])] });
/** O parecer vale enquanto o trabalho for o mesmo que a IA leu. */
export const parecerVale = (p: ParecerFrota | undefined, t: TarefaFrota) => !!p && (!!t.juntada || t.atividade === 'parado') && p.marca === marcaDe(t);

/** Só o andamento. Comando, resposta e código ficam em ler_mudancas_frota, que pede a permissão da pessoa. */
export function resumoParaIA(l: TarefaFrota[], { propostas, pareceres, agora, prontos = [] }: { propostas: PropostaFrota[]; pareceres: Record<string, ParecerFrota>; agora: number; prontos?: AgenteFrota[] }) {
  return {
    agentes_prontos: prontos.map((id) => ({ id, nome: NOME_FROTA[id] })),
    tarefas: l.map((t) => {
      const s = situacao(t, agora), p = pareceres[t.id];
      return {
        id: t.id, titulo: t.titulo, projeto: t.projeto, agente: NOME_FROTA[t.agente], situacao: s.texto, espera_a_pessoa: s.precisa, ha: tempoCurto(agora - t.desde),
        pedido: t.pedido.slice(0, 1500), ...(t.fazendo ? { fazendo: /^Rodando /.test(t.fazendo) ? 'Rodando um comando' : t.fazendo } : {}), ...(s.nota ? { nota: s.nota } : {}), ...(t.permissao ? { pede_permissao_para: t.permissao.oque, risco: t.permissao.perigo || undefined } : {}),
        mudou: t.mudou, arquivos: (t.arquivos ?? []).slice(0, 40).map((a) => a.arquivo), ...(t.conflito?.length ? { conflito_em: t.conflito } : {}),
        ...(parecerVale(p, t) ? { parecer: p.veredito } : {}),
      };
    }),
    arquivos_disputados: [...disputas(l)].map(([k, v]) => ({ arquivo: k.slice(k.indexOf('|') + 1), tarefas: v.map((t) => t.titulo) })),
    propostas_esperando: propostas.map((p) => ({ titulo: p.titulo, projeto: p.projeto || 'a escolher', agente: p.agente ?? 'quem estiver pronto' })),
  };
}

/** O pedido aparece inteiro no cartão (três linhas curtas)? Se não, a pessoa abre e lê antes de começar. */
export const pedidoCabe = (p: string) => p.length <= 110 && p.split('\n').length <= 3;

export function normParecer(a: Rec, t: TarefaFrota, agora: number, leitura: LeituraFrota | undefined, marca = marcaDe(t)): ParecerFrota {
  if (a.veredito !== 'aprovado' && a.veredito !== 'ajustar') throw new Error('O veredito é "aprovado" ou "ajustar".');
  if (t.juntada) throw new Error('Esta tarefa já está no projeto.');
  if (t.atividade !== 'parado') throw new Error('O agente ainda está trabalhando nesta tarefa. Espere ele terminar para dar o parecer.');
  if (!leitura) throw new Error('Leia primeiro o que mudou, com ler_mudancas_frota.');
  if (!leitura.lidos.length && leitura.total) throw new Error('Nenhum arquivo desta tarefa pôde ser lido. Quem confere é a pessoa.');
  if (leitura.marca !== marca) throw new Error('O trabalho mudou depois da sua leitura. Leia de novo com ler_mudancas_frota.');
  const resumo = txt(a.resumo, 400); if (!resumo) throw new Error('Escreva o resumo do parecer.');
  const recado = txt(a.recado, 4000);
  return { veredito: a.veredito, resumo, pontos: (Array.isArray(a.pontos) ? a.pontos : []).map((x) => (typeof x === 'number' ? String(x) : txt(x, 300))).filter(Boolean).slice(0, 8), ...(recado && a.veredito === 'ajustar' ? { recado } : {}), em: agora, marca, leu: [leitura.lidos.length, leitura.total] };
}

/** Propostas da IA. O projeto vem pelo nome, e só entre os que a pessoa já usou aqui: caminho nenhum vem da IA. */
export function normPropostas(a: Rec, conhecidos: [root: string, nome: string][], agora: number): PropostaFrota[] {
  const nome = txt(a.projeto, 120), certos = nome ? conhecidos.filter(([, n]) => igual(n, nome)) : conhecidos;
  const [root, projeto] = certos.length === 1 ? certos[0] : ['', ''];
  const l = (Array.isArray(a.tarefas) ? a.tarefas : []).map((x) => (x && typeof x === 'object' ? (x as Rec) : {})).filter((x) => txt(x.pedido, 10)).slice(0, MAX_PROPOSTAS);
  if (!l.length) throw new Error('Mande pelo menos uma tarefa com o pedido escrito.');
  return l.map((x, i) => { const pedido = txt(x.pedido, MAX_PEDIDO); return { id: `p${agora.toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`, root, projeto, titulo: txt(x.titulo, 80) || pedido.split('\n')[0].slice(0, 80), pedido, ...(ehDaFrota(x.agente) ? { agente: x.agente } : {}), em: agora }; });
}

const TRAVAS = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lock|composer\.lock|Cargo\.lock|Gemfile\.lock|poetry\.lock)$|\.min\.(js|css)$|\.map$/i;
const TETO = 60_000, MAX_LIDOS = 120;
/**
 * As mudanças em texto, até o limite. Diz o que ficou de fora e por quê, para o parecer não valer pelo que não foi lido.
 * Arquivo de chave nunca é aberto; se um deles sumiu na tarefa, os arquivos novos também não (pode ser ele com outro nome).
 */
export async function textoDasMudancas(l: ArquivoFrota[], ler: (arquivo: string) => Promise<string>, { limite = TETO, aPartirDe = 1 } = {}) {
  const mudancas: { arquivo: string; texto: string; continua_na_linha?: number }[] = [], chaves: string[] = [], faltou_ler: string[] = [], sem_texto: string[] = [], lidos: string[] = [];
  const sumiu = l.some((a) => recusa(a.arquivo) && a.menos > 0);
  let sobra = limite; const fim = Date.now() + 45_000;
  for (const a of [...l].sort((x, y) => Number(TRAVAS.test(x.arquivo)) - Number(TRAVAS.test(y.arquivo)))) {
    if (recusa(a.arquivo) || (sumiu && a.novo)) { chaves.push(a.arquivo); continue; }
    if (!a.mais && !a.menos) { sem_texto.push(a.arquivo); continue; }
    if (sobra <= 0 || mudancas.length >= MAX_LIDOS || Date.now() > fim) { faltou_ler.push(a.arquivo); continue; }
    const linhas = semChaves(await ler(a.arquivo)).split('\n').slice(aPartirDe - 1);
    let texto = '', n = 0;
    while (n < linhas.length && texto.length + linhas[n].length < sobra) texto += (n ? '\n' : '') + linhas[n++];
    // uma linha maior que o limite (arquivo compactado) entra cortada, e não conta como lida
    const cortada = !n && !!linhas[0]; if (cortada) { texto = linhas[0].slice(0, sobra); n = 1; }
    sobra -= texto.length;
    const falta = n < linhas.length;
    if (falta || cortada) { faltou_ler.push(a.arquivo); sobra = 0; } else lidos.push(a.arquivo);
    mudancas.push({ arquivo: a.arquivo, texto, ...(falta ? { continua_na_linha: aPartirDe + n } : {}) });
  }
  return { mudancas, chaves, faltou_ler, sem_texto, lidos };
}

/** Demonstração da versão web: uma proposta esperando e um parecer na tarefa pronta para revisar. */
export function exemplosIA(l: TarefaFrota[], agora = Date.now()): Guardado {
  const t = l.find((x) => x.atividade === 'parado' && !x.juntada);
  return {
    propostas: [{ id: 'exp1', root: l[0]?.raiz ?? '', projeto: l[0]?.projeto ?? '', titulo: 'Avisar quando o Pix cair', pedido: 'Quando o pagamento por Pix for confirmado, mostre um aviso na tela do pedido.', agente: 'claude', em: agora, exemplo: true }],
    pareceres: t ? { [t.id]: normParecer({ veredito: 'ajustar', resumo: 'O login faz o que você pediu. Falta um cuidado antes de juntar.', pontos: ['O código do e-mail não expira.'], recado: 'Faça o código do e-mail valer por 10 minutos e avise quando ele expirar.' }, t, agora, { marca: marcaDe(t), lidos: (t.arquivos ?? []).map((a) => a.arquivo), total: (t.arquivos ?? []).length }) } : {},
  };
}

/* ---------- guardado neste computador ---------- */
const CHAVE = 'trama.frota.ia';
type Guardado = { propostas: PropostaFrota[]; pareceres: Record<string, ParecerFrota> };
const obj = (x: unknown): Rec => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Rec) : {});
/** O que veio do armazenamento passa item por item: um dado estragado some sozinho, sem derrubar a tela. */
export function lerGuardado(cru: string | null): Guardado {
  let x: Rec = {}; try { x = obj(JSON.parse(cru ?? '{}')); } catch { /* estragado: começa vazio */ }
  const propostas = (Array.isArray(x.propostas) ? x.propostas : []).map(obj).flatMap((p): PropostaFrota[] => (txt(p.id, 60) && txt(p.pedido, MAX_PEDIDO)
    ? [{ id: txt(p.id, 60), root: txt(p.root, 600), projeto: txt(p.projeto, 120), titulo: txt(p.titulo, 80) || txt(p.pedido, 80), pedido: txt(p.pedido, MAX_PEDIDO), ...(ehDaFrota(p.agente) ? { agente: p.agente } : {}), em: Number(p.em) || 0 }] : [])).slice(-40);
  const pareceres = Object.fromEntries(Object.entries(obj(x.pareceres)).flatMap(([id, v]): [string, ParecerFrota][] => { const p = obj(v), leu = Array.isArray(p.leu) ? p.leu.map(Number) : [];
    return (p.veredito === 'aprovado' || p.veredito === 'ajustar') && txt(p.resumo, 400) && txt(p.marca, 200)
      ? [[id, { veredito: p.veredito, resumo: txt(p.resumo, 400), pontos: (Array.isArray(p.pontos) ? p.pontos : []).map((y) => txt(y, 300)).filter(Boolean).slice(0, 8), ...(txt(p.recado, 4000) ? { recado: txt(p.recado, 4000) } : {}), em: Number(p.em) || 0, marca: txt(p.marca, 200), ...(leu.length === 2 && leu.every(Number.isFinite) ? { leu: [leu[0], leu[1]] } : {}) }]] : []; }));
  return { propostas, pareceres };
}
function abrir(): Guardado { try { return lerGuardado(localStorage.getItem(CHAVE)); } catch { return { propostas: [], pareceres: {} }; } }
export const useFrotaIA = create<Guardado & { propor: (l: PropostaFrota[]) => void; dispensar: (id: string) => void; parecer: (tarefa: string, p: ParecerFrota) => void; limpar: (vivas: string[]) => void; /** Tarefas que a IA está lendo agora (não fica guardado). */ lendo: Record<string, number>; ler: (id: string, sim: boolean) => void; /** O que ela leu de cada tarefa, nesta sessão. */ leituras: Record<string, LeituraFrota>; leu: (id: string, l: LeituraFrota) => void; /** Propostas virando tarefa agora: o mesmo clique não cria duas. */ indo: Record<string, true>; comecando: (id: string, sim: boolean) => void }>((set, get) => {
  const por = (x: Partial<Guardado>) => { set(x); try { const { propostas, pareceres } = get(); localStorage.setItem(CHAVE, JSON.stringify({ propostas: propostas.filter((p) => !p.exemplo && !p.debug), pareceres })); } catch { /* sem armazenamento */ } };
  return {
    ...abrir(), lendo: {}, leituras: {}, indo: {},
    leu: (id, l) => set({ leituras: { ...get().leituras, [id]: l } }),
    comecando: (id, sim) => { const { [id]: _, ...r } = get().indo; set({ indo: sim ? { ...r, [id]: true } : r }); },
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
