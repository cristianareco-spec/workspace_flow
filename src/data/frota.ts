/**
 * Frota (0.41): vários agentes ao mesmo tempo, cada um na sua cópia do projeto.
 * O processo principal (electron/frota.cjs) guarda só fatos; aqui eles viram a situação que a pessoa lê e a
 * coluna do quadro. Nada fica gravado como "status": é sempre calculado na hora.
 */
import type { TarefaFrota } from '../platform';

export type ColunaId = 'construindo' | 'validando' | 'revisao' | 'pronto';
export const COLUNAS: { id: ColunaId; nome: string; dica: string; vazio: string }[] = [
  { id: 'construindo', nome: 'Construindo', dica: 'O agente está escrevendo', vazio: 'Nenhum agente escrevendo agora.' },
  { id: 'validando', nome: 'Validando', dica: 'O agente confere o próprio trabalho', vazio: 'Os testes que o agente roda aparecem aqui.' },
  { id: 'revisao', nome: 'Em revisão', dica: 'A vez é sua', vazio: 'Nada esperando a sua revisão.' },
  { id: 'pronto', nome: 'Pronto', dica: 'Já está no projeto', vazio: 'O que você aprovar fica aqui.' },
];

export type SituacaoId = 'abrindo' | 'sem_sinal' | 'confianca' | 'trabalhando' | 'conferindo' | 'permissao' | 'pergunta' | 'falhou' | 'parou' | 'revisar' | 'respondeu' | 'conflito' | 'pronta';
export type Situacao = {
  id: SituacaoId; coluna: ColunaId; texto: string;
  /** A tarefa só anda com uma ação da pessoa. */
  precisa: boolean; tom: 'neutro' | 'vivo' | 'atencao' | 'erro' | 'ok'; nota?: string;
};
const ESPERA_SINAL = 45_000, SILENCIO = 10 * 60_000;

/** De fatos para situação. A ordem importa: o que já acabou vence, depois o que trava, depois o que anda. */
export function situacao(t: TarefaFrota, agora = Date.now()): Situacao {
  const onde: ColunaId = (t.atividade === 'permissao' ? t.antes : t.atividade) === 'conferindo' ? 'validando' : 'construindo';
  const mudou = t.mudou.arquivos > 0;
  if (t.juntada) return { id: 'pronta', coluna: 'pronto', texto: 'No projeto', precisa: false, tom: 'ok' };
  if (!t.viva && t.atividade !== 'parado' && t.atividade !== 'falhou') return { id: 'parou', coluna: 'construindo', texto: 'Parou no meio', precisa: true, tom: 'atencao' };
  if (t.atividade === 'falhou') return { id: 'falhou', coluna: 'construindo', texto: 'Não conseguiu continuar', precisa: true, tom: 'erro', nota: t.falha };
  if (t.confianca) return { id: 'confianca', coluna: 'construindo', texto: 'Quer saber se você confia na pasta', precisa: true, tom: 'atencao' };
  if (t.atividade === 'permissao') return { id: 'permissao', coluna: onde, texto: `Pede para ${t.permissao?.oque ?? 'continuar'}`, precisa: true, tom: 'atencao' };
  if (t.atividade === 'pergunta') return { id: 'pergunta', coluna: 'construindo', texto: 'Tem uma pergunta', precisa: true, tom: 'atencao', nota: t.pergunta };
  if (t.atividade === 'parado') {
    if (t.conflito?.length) return { id: 'conflito', coluna: 'revisao', texto: 'Bateu com outra mudança', precisa: true, tom: 'atencao' };
    return mudou ? { id: 'revisar', coluna: 'revisao', texto: 'Pronto para você revisar', precisa: true, tom: 'vivo' }
      : { id: 'respondeu', coluna: 'revisao', texto: 'Respondeu sem mudar arquivos', precisa: true, tom: 'neutro' };
  }
  if (t.atividade === 'abrindo') {
    return agora - t.desde > ESPERA_SINAL ? { id: 'sem_sinal', coluna: 'construindo', texto: 'Abriu, mas não deu sinal', precisa: true, tom: 'atencao', nota: 'Veja no terminal se ele espera alguma resposta.' }
      : { id: 'abrindo', coluna: 'construindo', texto: 'Abrindo o agente', precisa: false, tom: 'neutro' };
  }
  const calado = agora - (t.ultimoSinal ?? t.desde);
  const nota = calado > SILENCIO ? `Sem sinal há ${tempoCurto(calado)}. Pode ser uma tarefa longa.` : undefined;
  return t.atividade === 'conferindo' ? { id: 'conferindo', coluna: 'validando', texto: 'Conferindo o trabalho', precisa: false, tom: 'vivo', nota }
    : { id: 'trabalhando', coluna: 'construindo', texto: 'Trabalhando', precisa: false, tom: 'vivo', nota };
}

/** Fechar o app agora interromperia este agente? (segura a atualização automática) */
export const emAndamento = (t: TarefaFrota) => t.viva && !t.juntada && t.atividade !== 'parado' && t.atividade !== 'falhou';

/** Travada esperando a pessoa (não conta o que só está pronto para revisar). */
const travada = (s: Situacao) => s.precisa && s.id !== 'revisar' && s.id !== 'respondeu';
export function contar(l: TarefaFrota[], agora = Date.now()) {
  const c = { trabalhando: 0, precisam: 0, revisar: 0, prontas: 0 };
  for (const t of l) { const s = situacao(t, agora); if (s.id === 'pronta') c.prontas++; else if (travada(s)) c.precisam++; else if (s.coluna === 'revisao') c.revisar++; else c.trabalhando++; }
  return c;
}
/** As quatro colunas; quem está travado vem primeiro, depois o mais recente. */
export function porColuna(l: TarefaFrota[], agora = Date.now()) {
  const x = l.map((t) => ({ t, s: situacao(t, agora) })).sort((a, b) => Number(travada(b.s)) - Number(travada(a.s)) || (b.t.juntada?.em ?? b.t.criada) - (a.t.juntada?.em ?? a.t.criada));
  return COLUNAS.map((c) => ({ ...c, tarefas: x.filter((y) => y.s.coluna === c.id).map((y) => y.t) }));
}

export function tempoCurto(ms: number) {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return 'agora';
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) return `${Math.floor(m / 60)} h`;
  return `${Math.floor(m / 1440)} dias`;
}

/** Mudanças de um arquivo prontas para mostrar: sem o cabeçalho do Git, com "Linha N" no lugar dos números de bloco. */
export function linhasDoDiff(texto: string, max = 1500): { tipo: 'h' | 'a' | 'd' | ''; texto: string }[] {
  const l = texto.replace(/\n$/, '').split('\n'), i = l.findIndex((x) => x.startsWith('@@'));
  const fora = i < 0 ? [] : l.slice(i).filter((x) => !x.startsWith('\\ No newline')).map((x) => {
    const b = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(x);
    return b ? { tipo: 'h' as const, texto: `Linha ${Math.max(1, Number(b[1]))}` } : { tipo: x[0] === '+' ? 'a' as const : x[0] === '-' ? 'd' as const : '' as const, texto: x };
  });
  return fora.length > max ? [...fora.slice(0, max), { tipo: 'h', texto: `Mais ${fora.length - max} linhas. Abra o arquivo para ver tudo.` }] : fora;
}

/** Aviso quando a tarefa passa a depender da pessoa (null = nada a avisar). */
export function avisoDe(t: TarefaFrota, antes: SituacaoId | undefined, agora = Date.now()): { title: string; body: string; tone: 'ok' | 'erro' | 'andamento' } | null {
  const s = situacao(t, agora);
  if (!s.precisa || s.id === antes || s.id === 'conflito') return null;
  return { title: t.titulo, body: s.id === 'permissao' && t.permissao ? `${s.texto}: ${t.permissao.texto.slice(0, 120)}` : s.nota ?? s.texto, tone: s.tom === 'erro' ? 'erro' : s.id === 'revisar' || s.id === 'respondeu' ? 'ok' : 'andamento' };
}

/** Demonstração da versão web, onde nenhum agente roda. Sempre marcada como exemplo na tela. */
export function exemplosFrota(agora = Date.now()): TarefaFrota[] {
  const m = 60_000;
  const a = (arquivo: string, mais: number, menos = 0, novo = false) => ({ arquivo, mais, menos, novo });
  const b = { root: 'exemplo', raiz: 'exemplo', projeto: 'loja', base: 'main', viva: true, exemplo: true, turnos: 0, mudou: { arquivos: 0, mais: 0, menos: 0 } };
  return [
    { ...b, id: 'ex1', titulo: 'Pagamento por Pix no checkout', pedido: 'Troque o cartão pelo Pix como primeira opção no checkout.', agente: 'claude', ramo: 'trama/pagamento-por-pix-ex1', criada: agora - 12 * m, atividade: 'trabalhando', desde: agora - 11 * m, ultimoSinal: agora, fazendo: 'Editando src/checkout/Pix.tsx', mudou: { arquivos: 4, mais: 126, menos: 18 }, arquivos: [a('src/checkout/Pix.tsx', 84, 0, true), a('src/checkout/Checkout.tsx', 27, 14), a('src/checkout/checkout.css', 12, 4), a('src/ui/Campo.tsx', 3)] },
    { ...b, id: 'ex2', titulo: 'Busca por nome na lista de clientes', pedido: 'Coloque um campo de busca na lista de clientes.', agente: 'codex', ramo: 'trama/busca-por-nome-ex2', criada: agora - 8 * m, atividade: 'permissao', antes: 'trabalhando', desde: agora - m, ultimoSinal: agora, permissao: { id: 'ex', ferramenta: 'Bash', oque: 'rodar um comando', texto: 'npm install fuse.js', motivo: 'Instala a busca aproximada', perigo: '', sempre: true, em: agora - m }, mudou: { arquivos: 2, mais: 41, menos: 3 }, arquivos: [a('src/clientes/Lista.tsx', 33, 3), a('src/ui/Campo.tsx', 8)] },
    { ...b, id: 'ex3', titulo: 'Relatório mensal em PDF', pedido: 'Gere o relatório do mês em PDF.', agente: 'codex', ramo: 'trama/relatorio-mensal-ex3', criada: agora - 25 * m, atividade: 'conferindo', desde: agora - 2 * m, ultimoSinal: agora, fazendo: 'Rodando npm test', mudou: { arquivos: 6, mais: 210, menos: 12 }, arquivos: [a('src/relatorio/pdf.ts', 118, 0, true), a('src/relatorio/Mensal.tsx', 52, 9), a('src/relatorio/dados.ts', 21, 3), a('src/relatorio/pdf.teste.ts', 15, 0, true), a('src/menu.ts', 3), a('package.json', 1)] },
    { ...b, id: 'ex4', titulo: 'Tela de login mais simples', pedido: 'Deixe a tela de login com um campo só.', agente: 'claude', ramo: 'trama/tela-de-login-ex4', criada: agora - 41 * m, atividade: 'parado', desde: agora - 5 * m, ultimoSinal: agora - 5 * m, turnos: 1, resposta: 'A tela de login agora pede só o e-mail e manda um código. Os testes passaram.', mudou: { arquivos: 3, mais: 64, menos: 88 }, arquivos: [a('src/login/Login.tsx', 41, 76), a('src/login/codigo.ts', 21, 12), a('src/ui/Campo.tsx', 2)] },
    { ...b, id: 'ex5', titulo: 'Cor da marca nos botões', pedido: 'Use a cor da marca nos botões.', agente: 'claude', ramo: 'trama/cor-da-marca-ex5', viva: false, criada: agora - 95 * m, atividade: 'parado', desde: agora - 70 * m, turnos: 1, mudou: { arquivos: 5, mais: 32, menos: 30 }, juntada: { em: agora - 60 * m, commit: 'a1b2c3d' } },
  ];
}

/** Nome de cada projeto para escolher numa lista: com nomes iguais, a pasta de cima entra junto ("clientes/loja"). */
export function nomesDeProjeto(l: [raiz: string, nome: string][]): [raiz: string, nome: string][] {
  const partes = (r: string) => r.split(/[\\/]+/).filter(Boolean);
  return l.map(([r, n]) => {
    const iguais = l.filter(([x, y]) => x !== r && y.toLocaleLowerCase('pt-BR') === n.toLocaleLowerCase('pt-BR'));
    if (!iguais.length) return [r, n];
    const p = partes(r); let k = 2;
    while (k < p.length && iguais.some(([x]) => partes(x).slice(-k).join('/') === p.slice(-k).join('/'))) k++;
    return [r, p.slice(-k).join('/') || n];
  });
}
