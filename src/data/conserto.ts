/**
 * Conserto automático (0.45): o que a pessoa lê sobre a conferência que o trama faz quando um agente termina.
 * electron/conserto.cjs manda só fatos; aqui eles viram título, cor, selo e próximo passo, sempre calculados na hora.
 * Nenhum texto técnico passa por aqui sem tradução: o que o comando escreveu aparece à parte, como saída dele.
 * Duas regras valem para toda frase: ela só manda fazer algo quando a tela tem o botão para isso, e fala do que aconteceu
 * com o nome de quem fez, porque a tarefa pode ter passado para outro agente depois.
 */
import type { ConfereFrota, FalaFrota, PassoConferencia, TarefaFrota, TipoConferencia } from '../platform';
import type { IconName } from '../components/icons';
import { NOME_FROTA } from './agentesFrota.ts';
import { naVez } from './frotaConversa.ts';
import { vozDoErro } from './voz.ts';

export type TomConferencia = 'ok' | 'atencao' | 'erro' | 'neutro' | 'vivo';
type Conferida = Pick<TarefaFrota, 'confere' | 'retrato' | 'juntada' | 'viva' | 'atividade' | 'agente'>;
const EM_CURSO = /^(?:fila|preparando|rodando)$/, FALHOU = /^(?:falhou|desistiu)$/;
/** A conferência chegou a um resultado sobre o trabalho. Os outros finais dizem por que ela não chegou. */
const RESULTADO = /^(?:passou|antes|duvida|falhou|desistiu)$/;

/** O trama está conferindo esta tarefa agora. */
export const conferindoAgora = (t: Conferida) => !t.juntada && EM_CURSO.test(t.confere?.estado ?? '');
/**
 * O resultado fala do trabalho como ele está agora. Sem as duas impressões não dá para dizer que mudou: na dúvida, vale.
 * No que já está no projeto quem responde é o motor, que comparou o conteúdo das duas versões na hora de juntar.
 */
export const confereVale = (t: Conferida) => !!t.confere && (t.juntada ? !t.juntada.outra : !t.confere.retrato || !t.retrato || t.confere.retrato === t.retrato);
/** O trabalho mudou depois do resultado. */
const mudouDepois = (t: Conferida) => RESULTADO.test(t.confere?.estado ?? '') && !confereVale(t);
/** Há um resultado, e ele é do trabalho de agora: o agente não voltou a mexer nele. */
export const resultadoDeAgora = (t: Conferida) => RESULTADO.test(t.confere?.estado ?? '') && confereVale(t) && !(naVez(t) && !t.juntada);
/** Quem fez o trabalho conferido. */
const quemFez = (c: ConfereFrota, agente: string) => (c.quem && NOME_FROTA[c.quem]) || agente;
/** A conferência falhou por causa do trabalho, e ninguém está consertando: a decisão é da pessoa. */
export const quebrou = (t: Conferida) => !t.juntada && FALHOU.test(t.confere?.estado ?? '') && !t.confere?.mandou && confereVale(t);
/** A falha voltou para o agente. */
export const consertando = (t: Conferida) => !t.juntada && !!t.confere?.mandou;
/** "Consertando o que falhou", e da segunda volta em diante com a conta. */
export const dizConsertando = (c: Pick<ConfereFrota, 'vez' | 'de'>) => (c.vez > 1 ? `Consertando de novo (${c.vez} de ${c.de})` : 'Consertando o que falhou');

/* ---------- os comandos ---------- */
const NOMES: Record<TipoConferencia, string> = { tipos: 'Tipos', lint: 'Escrita', teste: 'Testes', build: 'Montagem', geral: 'Geral' };
export const nomeConferencia = (tipo: string) => NOMES[tipo as TipoConferencia] ?? NOMES.geral;
const PORQUE = { aberto: 'Fica aberto e não termina sozinho.', fora: 'Parece publicar, instalar ou mexer num banco de dados.', escuro: 'Parte do que ele roda está num arquivo que o trama não lê.' };
/** Por que um comando achado no projeto não vem ligado. */
export const porQueNaoRoda = (fora?: string) => PORQUE[fora as keyof typeof PORQUE] ?? '';
export function tempoPasso(ms: number) {
  if (ms < 1000) return 'menos de 1 s';
  const s = Math.round(ms / 1000), m = Math.floor(s / 60);
  return m ? `${m} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`;
}
/** Um comando em palavras: esperando, rodando, quanto levou ou o que falhou. */
export function dizPassoConf(p: Pick<PassoConferencia, 'estado' | 'ms' | 'resumo' | 'nNovos' | 'nVelhos' | 'motivo' | 'alvo' | 'instavel'>): string {
  switch (p.estado) {
    case 'espera': return 'Na fila';
    case 'rodando': return 'Rodando';
    case 'passou': return p.instavel ? 'Passou na segunda vez' : p.ms ? `Passou em ${tempoPasso(p.ms)}` : 'Passou';
    case 'antes': return `${p.resumo || 'Falhou'}, e já falhava antes`;
    case 'duvida': return `${p.resumo || 'Falhou'}, e ${p.motivo === 'semResposta' ? 'não deu para ver se já falhava antes' : 'falha também sem este trabalho'}`;
    case 'naodeu': return ambiente(p)[0];
    case 'pulou': return p.motivo === 'parou' ? 'Não rodou' : 'Não rodou: outra falhou antes';
    case 'demorou': return 'Demorou demais';
    default: return `${p.resumo || 'Falhou'}${p.nNovos && p.nVelhos ? `, ${p.nNovos} por causa deste trabalho` : ''}`;
  }
}
/** O que o trama faz neste instante, numa linha. */
export function dizAndamento(c: Pick<ConfereFrota, 'estado' | 'copiados' | 'antes' | 'denovo' | 'passos'>): string {
  if (c.estado === 'fila') return 'Na fila para conferir';
  if (c.estado === 'preparando') return c.copiados ? `Copiando ${c.copiados.toLocaleString('pt-BR')} arquivos` : 'Preparando uma cópia à parte';
  if (c.antes) return 'Comparando com a versão sem este trabalho';
  if (c.denovo) return 'Rodando de novo o que falhou, para ter certeza';
  const p = c.passos.find((x) => x.estado === 'rodando'); return p ? `Rodando ${p.cmd}` : 'Conferindo';
}

/* ---------- o resultado ---------- */
const ponto = (s: string) => (/[.?]$/.test(s) ? s : `${s}.`);
/** O que este trabalho quebrou, em poucas palavras: "1 erro de tipo. 2 testes falharam." */
export const oQueQuebrou = (c: Pick<ConfereFrota, 'passos'>) => c.passos.filter((p) => p.estado === 'falhou' && p.nNovos !== 0).map((p) => ponto(dizPassoConf(p))).join(' ');
/** Por que a falha não voltou sozinha para o agente: curto, para o cartão e o aviso. */
function motivoCurto(t: Conferida) {
  const c = t.confere!, outro = !!c.quem && c.quem !== t.agente, quem = outro ? 'O agente anterior' : 'O agente';
  switch (c.motivo) {
    case 'limite': return `${quem} tentou ${c.de} vezes.`;
    case 'igual': return 'A mesma falha voltou depois do conserto.';
    case 'parado': return `${quem} não mudou nada.`;
  }
  if (outro) return ''; // a pergunta, o terminal e o recado eram com o agente de antes
  switch (c.motivo) {
    case 'pergunta': return 'O agente fez uma pergunta.';
    case 'fechado': return t.viva ? '' : 'O agente está fechado.';
    case 'naoFoi': return 'O recado não chegou ao agente.';
    case 'digitando': return 'Há um texto seu sem enviar no terminal.';
    case 'noTerminal': return 'Pode haver algo seu aberto no terminal.';
    case 'meio': return 'O agente parou no meio do conserto.';
    default: return '';
  }
}
/** A nota do cartão de uma tarefa que falhou na conferência. */
export const notaDaFalha = (t: Conferida) => [oQueQuebrou(t.confere!), motivoCurto(t)].filter(Boolean).join(' ') || undefined;

/* ---------- o que não é certeza ---------- */
const VELHA = 'O que falha também falha sem este trabalho', UMA_VEZ = 'Um teste falhou uma vez e passou na outra', INSTAVEL = `${UMA_VEZ}, sem ninguém mudar nada.`;
/** Falhou, e não dá para dizer que foi este trabalho, nem que não foi. */
const duvida = (motivo?: string) => (motivo === 'env' ? `${VELHA}. Pode ser a falta do seu .env, que não vai para a conferência.` : motivo === 'antes' ? `${VELHA}, e pode esconder outra falha.` : 'Falhou, e o trama não conseguiu ver se já falhava antes.');
/** Por que um trabalho entrou no projeto sem conferência. */
const SEM_CONFERIR: Partial<Record<string, string>> = { licenca: 'Faltava a sua permissão para rodar os comandos.', ambiente: 'Não deu para conferir neste computador.', demorou: 'O comando passou de 10 minutos, e o trama parou.', nada: 'O projeto não tinha teste nem verificação ligados.', ...Object.fromEntries(['parou', 'fila', 'preparando', 'rodando'].map((e) => [e, 'A conferência não terminou.'])) };

export type DizConferencia = { tom: TomConferencia; icone: IconName; titulo: string; texto: string };
const d = (tom: TomConferencia, icone: IconName, titulo: string, texto: string): DizConferencia => ({ tom, icone, titulo, texto });
/** O título e a explicação da conferência no detalhe da tarefa. null = nunca foi conferida, ou é um estado que esta versão não conhece. */
export function dizConferencia(t: Conferida, agente: string): DizConferencia | null {
  const c = t.confere; if (!c) return null;
  if (conferindoAgora(t)) return d('vivo', 'reload', 'O trama está conferindo', dizAndamento(c));
  if (consertando(t) && FALHOU.test(c.estado)) return d('vivo', 'reload', `O ${agente} está consertando`, c.vez > 1 ? `Volta ${c.vez} de ${c.de}. O trama confere de novo no fim.` : 'O trama mandou a falha para ele, e confere de novo no fim.');
  const sem = SEM_CONFERIR[c.estado], deu = RESULTADO.test(c.estado); if (!sem && !deu) return null;
  // já está no projeto: não há mais o que mandar fazer, só o que aconteceu
  if (t.juntada) return sem ? d('neutro', 'minus', 'Entrou no projeto sem conferência', sem) : mudouDepois(t) ? d('neutro', 'history', 'Mudou depois da última conferência', 'O trabalho entrou no projeto sem conferir de novo.')
    : t.juntada.junto && /^(?:passou|antes)$/.test(c.estado) && !atalhoDe(c) ? d('neutro', 'history', 'Conferido antes de entrar', 'O projeto já tinha recebido outro trabalho, e os dois juntos não foram conferidos.') : resultado(t, agente);
  // com o agente trabalhando a tela não tem botão nenhum
  if (naVez(t)) return deu ? d('neutro', 'history', 'Este resultado é de antes', `O ${agente} voltou a trabalhar depois desta conferência.`) : d('neutro', 'history', 'Este trabalho ainda não foi conferido', `O ${agente} está trabalhando agora.`);
  if (mudouDepois(t)) return d('neutro', 'history', 'O trabalho mudou depois da conferência', 'Confira de novo para o resultado valer.');
  switch (c.estado) {
    case 'licenca': return !c.motivo ? d('atencao', 'lock', 'Falta a sua permissão', 'Veja os comandos e permita uma vez neste projeto.')
      : d('atencao', 'lock', 'Os comandos da conferência mudaram', c.por === 'agente' ? `O ${quemFez(c, agente)} mexeu em ${c.motivo}, que decide o que eles fazem. Veja antes de permitir.` : `O ${c.motivo} do projeto mudou desde a sua permissão. Veja antes de permitir.`);
    case 'ambiente': return d('atencao', 'alert', ...ambiente(c));
    case 'demorou': return d('atencao', 'clock', 'A conferência demorou demais', `O trama parou ${c.alvo || 'o comando'} depois de 10 minutos.`);
    case 'nada': return d('neutro', 'minus', 'Nada para rodar neste projeto', 'Ele não tem teste nem verificação ligados.');
    case 'parou': return c.motivo === 'fechou' ? d('neutro', 'pause', 'A conferência parou no meio', 'O trama fechou antes de ela terminar.') : d('neutro', 'pause', 'A conferência não terminou', vozDoErro(c.texto ?? '').texto);
    default: return resultado(t, agente);
  }
}
/** Um resultado que vale. No que já está no projeto sobra o fato: "olhe antes" não ajuda mais ninguém. */
function resultado(t: Conferida, agente: string): DizConferencia {
  const c = t.confere!, quem = quemFez(c, agente), a = atalhoDe(c), mexeu = `O ${quem} mexeu no que confere o trabalho.`, mas = t.juntada && a ? a[1] : 'olhe antes';
  switch (c.estado) {
    case 'duvida': return d('atencao', 'alert', 'Não deu para saber se algo quebrou', `${duvida(c.motivo)}${a ? ` ${mexeu}` : ''}`);
    case 'antes': return a ? d('atencao', 'alert', `Nada novo falhou, mas ${mas}`, `${VELHA}. ${mexeu}`) : d('ok', 'check', 'Nada novo falhou', `${VELHA}.${c.instavel ? ` ${UMA_VEZ}.` : ''}`);
    case 'passou': return a ? d('atencao', 'alert', `Passou, mas ${mas}`, `Para passar, o ${quem} mexeu no que confere o trabalho.${c.instavel ? ' Um teste também falha às vezes.' : ''}`)
      : c.instavel ? d('atencao', 'alert', 'Passou, mas falha às vezes', INSTAVEL)
      : d('ok', 'check', 'A conferência passou', c.vez ? `O ${quem} consertou o que falhava, e agora nada falha.` : 'O trama rodou tudo com este trabalho, e nada falhou.');
    default: return d('erro', 'alert', 'A conferência falhou', t.juntada ? 'O trabalho entrou no projeto com esta falha.' : porQueParou(t, agente));
  }
}
function porQueParou(t: Conferida, agente: string) {
  const c = t.confere!, quem = quemFez(c, agente);
  // a tarefa passou para outro agente: o que o de antes fez é história, e o conserto vai para o de agora
  if (quem !== agente) return `${c.motivo === 'limite' ? `O ${quem} tentou ${c.de} vezes e ainda falha.` : c.motivo === 'igual' ? 'A mesma falha voltou depois do conserto.' : c.motivo === 'parado' ? `O ${quem} respondeu sem mudar nada, e a falha continua.` : `Isto quebrou com o trabalho do ${quem}.`} Peça o conserto, e a falha vai para o ${agente}.`;
  switch (c.motivo) {
    case 'limite': return `O ${agente} tentou ${c.de} vezes e ainda falha. Veja o que falta e decida.`;
    case 'igual': return 'A mesma falha voltou depois do conserto. O trama parou de pedir.';
    case 'parado': return `O ${agente} respondeu sem mudar nada, e a falha continua.`;
    case 'pergunta': return `O ${agente} terminou com uma pergunta. Responda, ou peça o conserto.`;
    case 'fechado': return t.viva ? `A falha ainda não foi para o ${agente}. Peça o conserto.` : `O ${agente} está fechado. Peça o conserto, e ele abre de novo.`;
    case 'naoFoi': return `O recado não chegou ao ${agente}. Peça o conserto de novo.`;
    case 'digitando': return `Há um texto seu sem enviar no terminal do ${agente}. Envie ou apague, e peça o conserto.`;
    case 'noTerminal': return `Pode haver um texto seu sem enviar, ou um menu aberto, no terminal do ${agente}. Veja lá, e peça o conserto.`;
    case 'meio': return `O ${agente} parou no meio do conserto. Peça o conserto de novo.`;
    default: return 'Isto quebrou com este trabalho.';
  }
}
/** O que falta neste computador. O título serve também para um comando só. */
function ambiente(c: Pick<ConfereFrota, 'motivo' | 'alvo'>): [titulo: string, texto: string] {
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
/** O atalho mais grave que o agente tomou, se tomou algum. */
const atalhoDe = (c: ConfereFrota) => ATALHOS.find((x) => c.atalhos?.some((y) => y.id === x[0]));
/** O selo do cartão. null onde a situação já diz tudo (conferindo, consertando, falhou) e no que já está no projeto. */
export function seloDe(t: Conferida): { tom: 'ok' | 'atencao' | 'neutro'; icone: IconName; texto: string } | null {
  const c = t.confere; if (!c || t.juntada || conferindoAgora(t) || consertando(t) || quebrou(t) || naVez(t)) return null;
  if (mudouDepois(t)) return { tom: 'neutro', icone: 'history', texto: 'Mudou depois da conferência' };
  const a = atalhoDe(c);
  if (a && RESULTADO.test(c.estado)) return { tom: 'atencao', icone: 'alert', texto: c.estado === 'passou' ? `Passou, mas ${a[1]}` : a[1][0].toUpperCase() + a[1].slice(1) };
  switch (c.estado) {
    case 'passou': return c.instavel ? { tom: 'atencao', icone: 'alert', texto: 'Passou, mas falha às vezes' } : { tom: 'ok', icone: 'check', texto: 'Conferido' };
    case 'antes': return { tom: 'ok', icone: 'check', texto: 'Nada novo falhou' };
    case 'duvida': return { tom: 'atencao', icone: 'alert', texto: 'Não deu para saber se quebrou' };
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
    case 'conferiu': return f.motivo === 'instavel' ? { tom: 'atencao', icone: 'alert', texto: 'O trama conferiu, e passou', detalhe: INSTAVEL } : { tom: 'ok', icone: 'check', texto: vez ? 'O trama conferiu de novo, e agora passa' : 'O trama conferiu, e passou', detalhe };
    case 'antes': return { tom: 'ok', icone: 'check', texto: 'O trama conferiu, e nada novo falhou', detalhe: `${VELHA}.${f.motivo === 'instavel' ? ` ${UMA_VEZ}.` : ''}` };
    case 'duvida': return { tom: 'atencao', icone: 'alert', texto: 'O trama conferiu, e não deu para saber se algo quebrou', detalhe: duvida(f.motivo) };
    case 'falhou': return { tom: 'erro', icone: 'alert', texto: 'O trama conferiu, e a conferência falhou', detalhe };
    case 'desistiu': return { tom: 'erro', icone: 'alert', texto: `O trama parou de pedir: ${f.motivo === 'igual' ? 'a mesma falha voltou' : f.motivo === 'parado' ? `o ${agente} não mudou nada` : `o ${agente} tentou 3 vezes`}`, detalhe };
    default: return { tom: 'neutro', icone: 'arrow', texto: `O ${agente} assumiu a tarefa`, detalhe: '' };
  }
}
