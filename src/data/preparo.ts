/**
 * Primeira abertura (0.41): o que falta neste computador para os agentes trabalharem e como a tela conta isso.
 * Só regras. Quem procura, instala e abre a conta é electron/preparo.cjs. Testado em tests/preparo-dados-0.41.mjs.
 */
import type { JeitoTear } from './tear.ts';
import { juntarNomes } from './agentesFrota.ts';
export type ProgramaId = 'git' | 'gh' | 'claude' | 'codex' | 'cursor' | 'opencode' | 'antigravity' | 'copilot' | 'aider' | 'gemini';
/** falta: não está no computador · velho: está, mas não serve · entrar: sem conta · instalado: não dá para saber da conta. */
export type EstadoPrograma = 'procurando' | 'falta' | 'velho' | 'entrar' | 'instalado' | 'pronto';
export type Rodada = { acao: 'instalar' | 'entrar' | 'atualizar'; /** Terminal onde o comando roda, à vista da pessoa. */ terminal: string; /** Código de saída; sem ele, ainda está rodando. */ saiu?: number | null };
/** Onde o agente está em uso. Enquanto isso o trama não troca o programa dele. */
export type Ocupado = { onde: 'frota' | 'terminal' | 'conversa' | 'conta'; n: number; /** O título da tarefa, na Frota. */ nome?: string };
export type Programa = {
  id: ProgramaId; estado: EstadoPrograma; versao?: string; rodando?: Rodada | null; /** O que precisa existir antes de instalar ('node', 'winget', 'brew'). */ precisa?: string;
  /** Versão nova, lida na fonte oficial (electron/versoes.cjs). */ nova?: string; ocupado?: Ocupado; /** Espera a vez de atualizar. */ fila?: boolean;
};

type Info = { nome: string; papel: 'base' | 'agente'; faz: string; /** Trabalha na Frota. Os outros abrem no terminal do quadro. */ frota?: boolean; /** Dito sempre, antes de instalar. */ nota?: string; /** Dito quando está instalado e não dá para saber da conta. */ sem?: string };
export const INFO: Record<ProgramaId, Info> = {
  git: { nome: 'Git', papel: 'base', faz: 'Guarda as versões e separa a cópia de cada agente.' },
  gh: { nome: 'GitHub', papel: 'base', faz: 'Para baixar seus repositórios fechados. Opcional.' },
  claude: { nome: 'Claude Code', papel: 'agente', faz: 'Da Anthropic. Usa a sua assinatura do Claude.', frota: true },
  codex: { nome: 'Codex', papel: 'agente', faz: 'Da OpenAI. Usa a sua assinatura do ChatGPT.', frota: true },
  cursor: { nome: 'Cursor', papel: 'agente', faz: 'Do Cursor. Usa a sua assinatura do Cursor.', frota: true, sem: 'Instalado. A conta é conferida ao abrir' },
  opencode: { nome: 'opencode', papel: 'agente', faz: 'Código aberto. Liga em várias IAs.', sem: 'Instalado. A conta é conferida ao abrir' },
  antigravity: { nome: 'Antigravity', papel: 'agente', faz: 'Do Google. Usa a sua conta do Google.', frota: true, sem: 'Instalado. A conta é conferida ao abrir' },
  copilot: { nome: 'Copilot', papel: 'agente', faz: 'Do GitHub. Precisa de assinatura do Copilot.', frota: true, sem: 'Instalado. A conta é conferida ao abrir' },
  aider: { nome: 'Aider', papel: 'agente', faz: 'Código aberto. Usa chave de API.', sem: 'Instalado. Usa chave de API' },
  gemini: { nome: 'Gemini CLI', papel: 'agente', faz: 'Do Google, para contas de empresa.', nota: 'Só para contas de empresa. Conta pessoal usa o Antigravity.' },
};
export const IDS = Object.keys(INFO) as ProgramaId[];

const rodando = (p?: Programa) => !!p?.rodando && p.rodando.saiu === undefined;
const serve = (p?: Programa) => p?.estado === 'pronto' || p?.estado === 'instalado';
const agentes = (l: Programa[]) => l.filter((p) => INFO[p.id].papel === 'agente');

/** O que ainda falta para seguir. Vazio quando já dá. Um agente e o Git bastam. */
export function falta(l: Programa[]): string {
  const git = l.find((p) => p.id === 'git'), ag = agentes(l), algum = ag.some(serve);
  if (git?.estado === 'pronto' && algum) return '';
  if (!git || git.estado === 'procurando' || (!algum && ag.some((p) => p.estado === 'procurando'))) return 'Procurando os agentes…';
  if (git.estado === 'velho') return 'O Git deste computador é antigo.';
  if (git.estado !== 'pronto') return algum ? 'Falta o Git.' : 'Falta o Git e um agente.';
  const quase = ag.find((p) => p.estado === 'entrar');
  return quase ? `Falta entrar na conta do ${INFO[quase.id].nome}.` : 'Falta um agente.';
}
/** Com agente pronto, mas nenhum dos que trabalham na Frota. */
export function avisoFrota(l: Programa[]): string {
  const bons = agentes(l).filter(serve);
  return bons.length && !bons.some((p) => INFO[p.id].frota) ? `O ${INFO[bons[0].id].nome} abre no terminal do quadro. Na Frota trabalham ${juntarNomes(IDS.filter((id) => INFO[id].frota).map((id) => INFO[id].nome))}.` : '';
}

/** Por que a atualização espera: onde o agente está aberto, trabalhando ou parado à espera da pessoa. É ali que ele se fecha. */
export function dizerOcupado({ onde, n, nome }: Ocupado): string {
  if (onde === 'frota') return n > 1 ? `Aberto em ${n} tarefas da Frota` : `Aberto na tarefa “${nome}”`;
  if (onde === 'terminal') return n > 1 ? `Aberto em ${n} terminais do quadro` : 'Aberto num terminal do quadro';
  return onde === 'conta' ? 'Espera você entrar na conta' : 'Espera a conversa terminar';
}

export type Tom = 'neutro' | 'ok' | 'atencao' | 'erro' | 'ia';
export function dizer(p: Programa): { texto: string; tom: Tom } {
  const i = INFO[p.id], r = p.rodando;
  if (rodando(p)) return r!.acao === 'entrar' ? { texto: 'Esperando você entrar na conta', tom: 'atencao' } : { texto: r!.acao === 'instalar' ? 'Instalando…' : 'Atualizando…', tom: 'ia' };
  if (r?.acao === 'atualizar') return { texto: p.estado === 'falta' ? 'Não atualizou, e o programa parou de abrir. Instale de novo' : `Não atualizou. A versão ${p.versao} continua funcionando`, tom: 'erro' };
  if (r && r.saiu && p.estado !== 'pronto') return { texto: r.acao === 'instalar' ? 'Não instalou. O motivo está no terminal' : 'Não entrou na conta. O motivo está no terminal', tom: 'erro' };
  if (p.fila) return { texto: 'Na fila para atualizar', tom: 'ia' };
  if (p.estado === 'procurando') return { texto: 'Procurando…', tom: 'neutro' };
  if (p.estado === 'velho') return { texto: `Versão ${p.versao || 'antiga'}. A Frota precisa de uma mais nova`, tom: 'atencao' };
  if (p.estado === 'entrar') return { texto: 'Falta entrar na conta', tom: 'atencao' };
  if (p.nova && serve(p)) return { texto: `Versão ${p.versao} → ${p.nova}${p.ocupado ? `. ${dizerOcupado(p.ocupado)}` : ''}`, tom: 'neutro' };
  if (p.estado === 'instalado') return { texto: i.sem ?? 'Instalado', tom: 'neutro' };
  // "Pronto" quem diz é a etiqueta verde ao lado
  if (p.estado === 'pronto') return { texto: p.versao ? `Versão ${p.versao}` : i.faz, tom: 'neutro' };
  if (p.precisa) return { texto: p.precisa === 'node' ? 'Precisa do Node.js antes' : 'Instale pela página oficial', tom: 'neutro' };
  return { texto: i.nota ?? i.faz, tom: 'neutro' };
}
export type Acao = { acao: 'instalar' | 'entrar' | 'site'; texto: string };
export function acaoDe(p: Programa): Acao | null {
  if (rodando(p) || p.estado === 'procurando' || p.estado === 'pronto') return null;
  if (p.estado === 'falta' || p.estado === 'velho') return p.precisa ? { acao: 'site', texto: 'Página oficial' } : { acao: 'instalar', texto: p.estado === 'velho' ? 'Atualizar' : 'Instalar' };
  return p.id === 'aider' ? null : { acao: 'entrar', texto: 'Entrar na conta' };
}

/** O botão de atualizar da linha. null: não há versão nova, ou a troca já começou. */
export const trocaDe = (p: Programa): { texto: string; livre: boolean } | null => (!p.nova || rodando(p) || p.fila ? null : { texto: p.rodando?.acao === 'atualizar' ? 'Tentar de novo' : 'Atualizar', livre: !p.ocupado });

/** A lista curta: os que trabalham na Frota e o que já existe aqui. A ordem é fixa: a linha não foge do clique. */
export const vistos = (l: Programa[], todos: boolean) => IDS.flatMap((id) => {
  const p = l.find((x) => x.id === id);
  return p && INFO[id].papel === 'agente' && (todos || INFO[id].frota || p.rodando || p.fila || !['procurando', 'falta'].includes(p.estado)) ? [p] : [];
});

/* ---------- o tear da esquerda ----------
 * Cada agente é um fio do urdume, pendurado. O Git, o GitHub e o projeto são a trama: passam deitados e prendem os
 * agentes que estão prontos. O desenho é o estado do computador, e não um enfeite. */
export function jeitoFio(p: Programa): JeitoTear {
  if (rodando(p)) return 'puxando';
  if (p.estado === 'procurando') return 'procurando';
  if (p.estado === 'entrar') return 'meio';
  return serve(p) ? 'firme' : 'solto';
}
export type FaixaPreparo = { id: 'git' | 'gh' | 'projeto'; nome: string; jeito: JeitoTear; /** Quanto do repositório já chegou, de 0 a 1. */ parte?: number };
/** Onde fica o logo de cada agente, em duas alturas (o fio de cima passa entre os de baixo), e as três faixas da trama. */
export function tearAgentes(l: Programa[], o: { larg: number; esq: number; topo: number; degrau: number; projetos: string[]; /** Escolhido, mas ainda sem histórico: a Frota não consegue separar cópias dele. */ pendente?: string; clone?: { nome: string; parte: number } }) {
  const ag = IDS.flatMap((id) => l.filter((p) => p.id === id && INFO[id].papel === 'agente')), a = o.esq + 40, vao = (o.larg - 40 - a) / Math.max(1, ag.length - 1);
  const fios = ag.map((p, i) => ({ id: p.id, x: Math.round(a + i * vao), y: o.topo + (i % 2) * o.degrau, jeito: jeitoFio(p) }));
  const de = (id: 'git' | 'gh') => { const p = l.find((x) => x.id === id); return p ? jeitoFio(p) : ('procurando' as const); };
  const faixas: FaixaPreparo[] = [
    { id: 'git', nome: 'Git', jeito: de('git') }, { id: 'gh', nome: 'GitHub', jeito: de('gh') },
    o.clone ? { id: 'projeto', nome: o.clone.nome, jeito: 'puxando', parte: o.clone.parte }
      : { id: 'projeto', nome: o.projetos.length > 1 ? `${o.projetos.length} projetos` : o.projetos[0] || o.pendente || 'Projeto', jeito: o.projetos.length ? 'firme' : o.pendente ? 'meio' : 'solto' },
  ];
  return { fios, faixas };
}

/* ---------- quando abre ---------- */
export const CHAVE_PREPARO = 'trama-preparo';
export type EstadoPreparo = { v: 1; /** Já apareceu sozinha uma vez. */ visto: boolean; /** Foi até o fim. */ feito: boolean };
export function lerPreparo(txt: string | null | undefined): EstadoPreparo {
  try { const o = JSON.parse(txt ?? ''); return { v: 1, visto: !!o?.visto, feito: !!o?.feito }; } catch { return { v: 1, visto: false, feito: false }; }
}
/** Abre sozinha na primeira vez na Frota. Quem já tem tarefas não é interrompido, e na web ela só abre a pedido. */
export const deveAbrirPreparo = (e: EstadoPreparo, f: { real: boolean; lida: boolean; tarefas: number }) => f.real && f.lida && !e.visto && f.tarefas === 0;

export type PassoPreparo = 'preparar' | 'ferramentas' | 'comecar';
export const PASSOS: { id: PassoPreparo; nome: string }[] = [{ id: 'preparar', nome: 'Os agentes' }, { id: 'ferramentas', nome: 'As ferramentas' }, { id: 'comecar', nome: 'O projeto' }];
export const fases = (p: PassoPreparo) => ({ lista: PASSOS, atual: PASSOS.findIndex((x) => x.id === p) });
