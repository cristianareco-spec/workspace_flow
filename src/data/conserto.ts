/**
 * Conserto automático (0.45): o que a pessoa lê sobre a conferência que o trama faz quando um agente termina.
 * electron/conserto.cjs manda só fatos; aqui eles viram título, cor, selo e próximo passo, sempre calculados na hora.
 * Nenhum texto técnico passa por aqui sem tradução: o que o comando escreveu aparece à parte, como saída dele.
 */
import type { ConfereFrota, FalaFrota, PassoConferencia, TarefaFrota, TipoConferencia } from '../platform';
import type { IconName } from '../components/icons';
import { vozDoErro } from './voz.ts';

export type TomConferencia = 'ok' | 'atencao' | 'erro' | 'neutro' | 'vivo';
type Conferida = Pick<TarefaFrota, 'confere' | 'retrato' | 'juntada'>;
const EM_CURSO = /^(?:fila|preparando|rodando)$/, FALHOU = /^(?:falhou|desistiu)$/;

/** O trama está conferindo esta tarefa agora. */
export const conferindoAgora = (t: Conferida) => !t.juntada && EM_CURSO.test(t.confere?.estado ?? '');
/** O resultado fala do trabalho como ele está agora. Sem as duas impressões não dá para dizer que mudou: na dúvida, vale. */
export const confereVale = (t: Conferida) => !!t.confere && (!t.confere.retrato || !t.retrato || t.confere.retrato === t.retrato);
/** A conferência falhou por causa do trabalho, e ninguém está consertando: a decisão é da pessoa. */
export const quebrou = (t: Conferida) => !t.juntada && FALHOU.test(t.confere?.estado ?? '') && !t.confere?.mandou && confereVale(t);
/** A falha voltou para o agente. */
export const consertando = (t: Conferida) => !t.juntada && !!t.confere?.mandou;
/** "Consertando o que falhou", e da segunda volta em diante com a conta. */
export const dizConsertando = (c: Pick<ConfereFrota, 'vez' | 'de'>) => (c.vez > 1 ? `Consertando de novo (${c.vez} de ${c.de})` : 'Consertando o que falhou');

/* ---------- os comandos ---------- */
const NOMES: Record<TipoConferencia, string> = { tipos: 'Tipos', lint: 'Escrita', teste: 'Testes', build: 'Montagem', geral: 'Geral' };
export const nomeConferencia = (tipo: string) => NOMES[tipo as TipoConferencia] ?? NOMES.geral;
const PORQUE = { aberto: 'Fica aberto e não termina sozinho.', fora: 'Parece publicar, instalar ou mexer num banco de dados.' };
/** Por que um comando achado no projeto não vem ligado. */
export const porQueNaoRoda = (fora?: string) => PORQUE[fora as keyof typeof PORQUE] ?? '';
export function tempoPasso(ms: number) {
  if (ms < 1000) return 'menos de 1 s';
  const s = Math.round(ms / 1000), m = Math.floor(s / 60);
  return m ? `${m} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`;
}
/** Um comando em palavras: esperando, rodando, quanto levou ou o que falhou. */
export function dizPassoConf(p: Pick<PassoConferencia, 'estado' | 'ms' | 'resumo' | 'nNovos' | 'nVelhos'>): string {
  switch (p.estado) {
    case 'espera': return 'Na fila';
    case 'rodando': return 'Rodando';
    case 'passou': return p.ms ? `Passou em ${tempoPasso(p.ms)}` : 'Passou';
    case 'antes': return `${p.resumo || 'Falhou'}, e já falhava antes`;
    case 'pulou': return 'Não rodou: outra falhou antes';
    case 'demorou': return 'Demorou demais';
    default: return `${p.resumo || 'Falhou'}${p.nNovos && p.nVelhos ? `, ${p.nNovos} por causa deste trabalho` : ''}`;
  }
}
/** O que o trama faz neste instante, numa linha. */
export function dizAndamento(c: Pick<ConfereFrota, 'estado' | 'copiados' | 'antes' | 'passos'>): string {
  if (c.estado === 'fila') return 'Na fila para conferir';
  if (c.estado === 'preparando') return c.copiados ? `Copiando ${c.copiados.toLocaleString('pt-BR')} arquivos` : 'Preparando uma cópia à parte';
  if (c.antes) return 'Comparando com a versão sem este trabalho';
  const p = c.passos.find((x) => x.estado === 'rodando'); return p ? `Rodando ${p.cmd}` : 'Conferindo';
}

/* ---------- o resultado ---------- */
const ponto = (s: string) => (/[.?]$/.test(s) ? s : `${s}.`);
/** O que este trabalho quebrou, em poucas palavras: "1 erro de tipo. 2 testes falharam." */
export const oQueQuebrou = (c: Pick<ConfereFrota, 'passos'>) => c.passos.filter((p) => p.estado === 'falhou' && p.nNovos !== 0).map((p) => ponto(dizPassoConf(p))).join(' ');
/** Por que a falha não voltou sozinha para o agente: curto, para o cartão e o aviso. */
function motivoCurto(c: ConfereFrota) {
  switch (c.motivo) {
    case 'limite': return `O agente tentou ${c.de} vezes.`;
    case 'igual': return 'A mesma falha voltou depois do conserto.';
    case 'parado': return 'O agente não mudou nada.';
    case 'pergunta': return 'O agente fez uma pergunta.';
    case 'fechado': return 'O agente está fechado.';
    case 'naoFoi': return 'O recado não chegou ao agente.';
    default: return '';
  }
}
/** A nota do cartão de uma tarefa que falhou na conferência. */
export const notaDaFalha = (c: ConfereFrota) => [oQueQuebrou(c), motivoCurto(c)].filter(Boolean).join(' ') || undefined;

export type DizConferencia = { tom: TomConferencia; icone: IconName; titulo: string; texto: string };
/** O título e a explicação da conferência no detalhe da tarefa. null = nunca foi conferida, ou é um estado que esta versão não conhece. */
export function dizConferencia(t: Conferida, agente: string): DizConferencia | null {
  const c = t.confere; if (!c) return null;
  const d = (tom: TomConferencia, icone: IconName, titulo: string, texto: string): DizConferencia => ({ tom, icone, titulo, texto });
  if (conferindoAgora(t)) return d('vivo', 'reload', 'O trama está conferindo', dizAndamento(c));
  if (consertando(t) && FALHOU.test(c.estado)) return d('vivo', 'reload', `O ${agente} está consertando`, c.vez > 1 ? `Volta ${c.vez} de ${c.de}. O trama confere de novo no fim.` : 'O trama mandou a falha para ele, e confere de novo no fim.');
  if (!t.juntada && !confereVale(t) && /^(?:passou|antes|falhou|desistiu)$/.test(c.estado)) return d('neutro', 'history', 'O trabalho mudou depois da conferência', 'Confira de novo para o resultado valer.');
  switch (c.estado) {
    case 'passou': case 'antes':
      if (c.atalhos?.length) return d('atencao', 'alert', 'Passou, mas olhe antes', `Para passar, o ${agente} mexeu no que confere o trabalho.`);
      return c.estado === 'antes' ? d('ok', 'check', 'Este trabalho não quebrou nada', 'O que falha já falhava antes dele.')
        : d('ok', 'check', 'A conferência passou', c.vez ? `O ${agente} consertou o que falhava, e agora nada falha.` : 'O trama rodou tudo com este trabalho, e nada falhou.');
    case 'falhou': case 'desistiu': return d('erro', 'alert', 'A conferência falhou', porQueParou(c, agente));
    case 'licenca': return c.motivo ? d('atencao', 'lock', 'Os comandos da conferência mudaram', `O ${agente} mexeu em ${c.motivo}, que decide o que eles fazem. Veja antes de permitir.`)
      : d('atencao', 'lock', 'Falta a sua permissão', 'Veja os comandos e permita uma vez neste projeto.');
    case 'ambiente': return d('atencao', 'alert', ...ambiente(c));
    case 'demorou': return d('atencao', 'clock', 'A conferência demorou demais', `O trama parou ${c.alvo || 'o comando'} depois de 10 minutos.`);
    case 'nada': return d('neutro', 'minus', 'Nada para rodar neste projeto', 'Ele não tem teste nem verificação ligados.');
    case 'parou': return c.motivo === 'fechou' ? d('neutro', 'pause', 'A conferência parou no meio', 'O trama fechou antes de ela terminar.') : d('neutro', 'pause', 'A conferência não terminou', vozDoErro(c.texto ?? '').texto);
    default: return null;
  }
}
function porQueParou(c: ConfereFrota, agente: string) {
  switch (c.motivo) {
    case 'limite': return `O ${agente} tentou ${c.de} vezes e ainda falha. Veja o que falta e decida.`;
    case 'igual': return 'A mesma falha voltou depois do conserto. O trama parou de pedir.';
    case 'parado': return `O ${agente} respondeu sem mudar nada, e a falha continua.`;
    case 'pergunta': return `O ${agente} terminou com uma pergunta. Responda, ou peça o conserto.`;
    case 'fechado': return `O ${agente} está fechado. Peça o conserto, e ele abre de novo.`;
    case 'naoFoi': return `O recado não chegou ao ${agente}. Peça o conserto de novo.`;
    default: return 'Isto quebrou com este trabalho.';
  }
}
function ambiente(c: ConfereFrota): [titulo: string, texto: string] {
  switch (c.motivo) {
    case 'instalar': return ['Faltam as bibliotecas do projeto', 'Instale as bibliotecas na pasta do projeto e confira de novo.'];
    case 'programa': return [c.alvo ? `Falta o programa ${c.alvo}` : 'Falta um programa neste computador', 'Instale neste computador e confira de novo.'];
    case 'porta': return [c.alvo ? `A porta ${c.alvo} está ocupada` : 'Uma porta está ocupada', 'Feche o que usa esta porta e confira de novo.'];
    case 'disco': return ['Falta espaço no computador', 'Libere espaço e confira de novo. A conferência usa uma cópia das bibliotecas.'];
    case 'memoria': return ['Faltou memória para conferir', 'Feche outros programas e confira de novo.'];
    default: return ['Não deu para conferir', 'O problema é deste computador, e não do trabalho. Confira de novo.'];
  }
}

/** O que o agente fez para passar, do mais grave ao mais leve. */
const ATALHOS = [['apagou', 'apagou um teste', 'Apagou'], ['teste', 'mexeu no teste', 'Mudou o teste'], ['regra', 'mexeu na regra', 'Mudou a regra'], ['calou', 'calou um aviso', 'Calou um aviso']] as const;
export const dizAtalho = (id: string) => ATALHOS.find((a) => a[0] === id)?.[2] ?? 'Mexeu';
/** O selo do cartão. null onde a situação já diz tudo (conferindo, consertando, falhou) e no que já está no projeto. */
export function seloDe(t: Conferida): { tom: 'ok' | 'atencao' | 'neutro'; icone: IconName; texto: string } | null {
  const c = t.confere; if (!c || t.juntada || conferindoAgora(t) || consertando(t) || quebrou(t)) return null;
  if (!confereVale(t) && /^(?:passou|antes|falhou|desistiu)$/.test(c.estado)) return { tom: 'neutro', icone: 'history', texto: 'Mudou depois da conferência' };
  const a = ATALHOS.find((x) => c.atalhos?.some((y) => y.id === x[0]));
  if (a && /^(?:passou|antes)$/.test(c.estado)) return { tom: 'atencao', icone: 'alert', texto: `Passou, mas ${a[1]}` };
  switch (c.estado) {
    case 'passou': return { tom: 'ok', icone: 'check', texto: 'Conferido' };
    case 'antes': return { tom: 'ok', icone: 'check', texto: 'Não quebrou nada' };
    case 'licenca': return { tom: 'atencao', icone: 'lock', texto: 'Falta permitir a conferência' };
    case 'ambiente': case 'demorou': return { tom: 'atencao', icone: 'alert', texto: 'Não deu para conferir' };
    case 'nada': return { tom: 'neutro', icone: 'minus', texto: 'Sem teste para rodar' };
    case 'parou': return { tom: 'neutro', icone: 'pause', texto: 'A conferência parou' };
    default: return null;
  }
}

/* ---------- a conversa ---------- */
/** Uma linha do trama na conversa da tarefa. */
export function dizFala(f: FalaFrota, agente: string): { tom: TomConferencia; icone: IconName; texto: string; detalhe: string } {
  const detalhe = f.texto ? ponto(f.texto) : '', vez = f.vez ?? 0;
  switch (f.oque) {
    case 'conserta': return { tom: 'vivo', icone: 'reload', texto: vez > 1 ? `O trama mandou a falha de novo para o ${agente} (${vez} de 3)` : `O trama mandou a falha para o ${agente}`, detalhe };
    case 'conferiu': return { tom: 'ok', icone: 'check', texto: vez ? 'O trama conferiu de novo, e agora passa' : 'O trama conferiu, e passou', detalhe };
    case 'antes': return { tom: 'ok', icone: 'check', texto: 'O trama conferiu: este trabalho não quebrou nada', detalhe: 'O que falha já falhava antes.' };
    case 'falhou': return { tom: 'erro', icone: 'alert', texto: 'O trama conferiu, e a conferência falhou', detalhe };
    case 'desistiu': return { tom: 'erro', icone: 'alert', texto: `O trama parou de pedir: ${f.motivo === 'igual' ? 'a mesma falha voltou' : f.motivo === 'parado' ? `o ${agente} não mudou nada` : `o ${agente} tentou 3 vezes`}`, detalhe };
    default: return { tom: 'neutro', icone: 'arrow', texto: `O ${agente} assumiu a tarefa`, detalhe: '' };
  }
}
