/**
 * Frota (0.41): vários agentes ao mesmo tempo, cada um na sua cópia do projeto.
 * O processo principal (electron/frota.cjs) guarda só fatos; aqui eles viram a situação que a pessoa lê e a
 * coluna do quadro. Nada fica gravado como "status": é sempre calculado na hora.
 */
import type { ConfereFrota, PassoConferencia, PassoFrota, TarefaFrota } from '../platform';
import { NOME_FROTA } from './agentesFrota.ts';
import { conferindoAgora, confereVale, consertando, dizConsertando, notaDaFalha, quebrou, seloDe } from './conserto.ts';

/** Quantas letras cabem no pedido de uma proposta (frotaIA.ts). Quem escreve um pedido pronto conta com isto: o que passasse seria cortado sem aviso. */
export const MAX_PEDIDO = 12_000;

export type ColunaId = 'construindo' | 'validando' | 'revisao' | 'pronto';
export const COLUNAS: { id: ColunaId; nome: string; dica: string; vazio: string }[] = [
  { id: 'construindo', nome: 'Construindo', dica: 'O agente escreve', vazio: 'Nenhum agente escrevendo agora.' },
  { id: 'validando', nome: 'Validando', dica: 'Os testes rodam', vazio: 'Quando o agente ou o trama rodar os testes, a tarefa aparece aqui.' },
  { id: 'revisao', nome: 'Em revisão', dica: 'A vez é sua', vazio: 'Nada esperando a sua revisão.' },
  { id: 'pronto', nome: 'Pronto', dica: 'Já está no projeto', vazio: 'O que você aprovar fica aqui.' },
];

export type SituacaoId = 'abrindo' | 'sem_sinal' | 'confianca' | 'conta' | 'ferramentas' | 'comeco' | 'trabalhando' | 'conferindo' | 'permissao' | 'pergunta' | 'falhou' | 'parou' | 'interrompida' | 'conferencia' | 'quebrou' | 'revisar' | 'respondeu' | 'conflito' | 'pronta';
export type Situacao = {
  id: SituacaoId; coluna: ColunaId; texto: string;
  /** A tarefa só anda com uma ação da pessoa. */
  precisa: boolean; tom: 'neutro' | 'vivo' | 'atencao' | 'erro' | 'ok'; nota?: string;
};
/** Antes de começar, o programa parou numa tela dele. Só dá para responder no terminal. */
const NA_TELA: Record<NonNullable<TarefaFrota['naTela']>, (nome: string) => { texto: string; nota: string }> = {
  conta: (n) => ({ texto: 'Falta entrar na conta', nota: `Entre na conta do ${n} pelo terminal. É só uma vez.` }),
  ferramentas: (n) => ({ texto: 'Quer usar as ferramentas do projeto', nota: `Este projeto liga o ${n} a ferramentas de fora. Responda no terminal.` }),
  comeco: (n) => ({ texto: 'Primeira vez neste computador', nota: `O ${n} mostra as cores e os termos de uso no terminal. É só uma vez.` }),
};
const ESPERA_SINAL = 45_000, SILENCIO = 10 * 60_000;

/** De fatos para situação. A ordem importa: o que já acabou vence, depois o que trava, depois o que anda. */
export function situacao(t: TarefaFrota, agora = Date.now()): Situacao {
  const onde: ColunaId = (t.atividade === 'permissao' ? t.antes : t.atividade) === 'conferindo' ? 'validando' : 'construindo';
  const mudou = t.mudou.arquivos > 0;
  if (t.juntada) return { id: 'pronta', coluna: 'pronto', texto: 'No projeto', precisa: false, tom: 'ok' };
  if (!t.viva && t.atividade !== 'parado' && t.atividade !== 'falhou') return { id: 'parou', coluna: 'construindo', texto: 'Parou no meio', precisa: true, tom: 'atencao' };
  if (t.atividade === 'falhou') return { id: 'falhou', coluna: 'construindo', texto: 'Não conseguiu continuar', precisa: true, tom: 'erro', nota: t.falha };
  if (t.naTela) return { id: t.naTela, coluna: 'construindo', precisa: true, tom: 'atencao', ...NA_TELA[t.naTela](NOME_FROTA[t.agente]) };
  if (t.confianca) return { id: 'confianca', coluna: 'construindo', texto: 'Quer saber se você confia na pasta', precisa: true, tom: 'atencao' };
  if (t.atividade === 'permissao') return { id: 'permissao', coluna: onde, texto: `Pede para ${t.permissao?.oque ?? 'continuar'}`, precisa: true, tom: 'atencao' };
  if (t.atividade === 'pergunta') return { id: 'pergunta', coluna: 'construindo', texto: 'Tem uma pergunta', precisa: true, tom: 'atencao', nota: t.pergunta };
  if (t.atividade === 'parado') {
    if (t.conflito?.length) return { id: 'conflito', coluna: 'revisao', texto: 'Bateu com outra mudança', precisa: true, tom: 'atencao' };
    if (t.interrompida) return { id: 'interrompida', coluna: 'revisao', texto: 'Você interrompeu', precisa: true, tom: 'atencao' };
    // conserto automático: o agente terminou, e a vez ainda não é da pessoa
    if (conferindoAgora(t)) return { id: 'conferencia', coluna: 'validando', texto: 'O trama está conferindo', precisa: false, tom: 'vivo' };
    if (consertando(t)) return { id: 'trabalhando', coluna: 'construindo', texto: dizConsertando(t.confere!), precisa: false, tom: 'vivo' };
    if (quebrou(t)) return { id: 'quebrou', coluna: 'revisao', texto: 'A conferência falhou', precisa: true, tom: 'erro', nota: notaDaFalha(t.confere!) };
    return mudou ? { id: 'revisar', coluna: 'revisao', texto: 'Pronto para você revisar', precisa: true, tom: 'vivo' }
      : { id: 'respondeu', coluna: 'revisao', texto: 'Respondeu sem mudar arquivos', precisa: true, tom: 'neutro' };
  }
  if (t.atividade === 'abrindo') {
    return agora - t.desde > ESPERA_SINAL ? { id: 'sem_sinal', coluna: 'construindo', texto: 'Abriu, mas não deu sinal', precisa: true, tom: 'atencao', nota: 'Veja no terminal se ele espera alguma resposta.' }
      : { id: 'abrindo', coluna: 'construindo', texto: 'Abrindo o agente', precisa: false, tom: 'neutro' };
  }
  const calado = agora - (t.ultimoSinal ?? t.desde);
  const nota = calado > SILENCIO ? `Sem sinal há ${tempoCurto(calado)}. Pode ser uma tarefa longa.` : undefined;
  return t.atividade === 'conferindo' ? { id: 'conferindo', coluna: 'validando', texto: consertando(t) ? 'Conferindo o conserto' : 'Conferindo o trabalho', precisa: false, tom: 'vivo', nota }
    : { id: 'trabalhando', coluna: 'construindo', texto: consertando(t) ? dizConsertando(t.confere!) : 'Trabalhando', precisa: false, tom: 'vivo', nota };
}

/** O agente está trabalhando agora? */
export const emAndamento = (t: TarefaFrota) => t.viva && !t.juntada && t.atividade !== 'parado' && t.atividade !== 'falhou';
/** Fechar o app agora interromperia alguma coisa: o agente, a conferência, ou uma falha a caminho dele. (segura a atualização automática) */
export const ocupada = (t: TarefaFrota) => emAndamento(t) || conferindoAgora(t) || (t.viva && t.atividade === 'parado' && !t.interrompida && consertando(t));

/** Travada esperando a pessoa (não conta o que só está pronto para revisar). */
export const travada = (s: Situacao) => s.precisa && s.id !== 'revisar' && s.id !== 'respondeu';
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

/** O que dizer de um arquivo que mudou e não tem nenhuma linha para mostrar. */
export function semLinhas(texto: string) {
  if (!texto.trim() || /^(Binary files |GIT binary patch)/m.test(texto)) return 'Este arquivo não é de texto.';
  if (/^too large/.test(texto)) return 'O arquivo é grande demais para mostrar aqui. Abra no editor.';
  if (/^new file mode/m.test(texto)) return 'O arquivo é novo e está vazio.';
  if (/^deleted file mode/m.test(texto)) return 'O arquivo foi apagado. Ele já estava vazio.';
  if (/^(old|new) mode/m.test(texto)) return 'Só a permissão do arquivo mudou. O texto é o mesmo.';
  return 'O texto do arquivo ficou igual.';
}

/** Aviso quando a tarefa passa a depender da pessoa (null = nada a avisar). */
export function avisoDe(t: TarefaFrota, antes: SituacaoId | undefined, agora = Date.now()): { title: string; body: string; tone: 'ok' | 'erro' | 'andamento' } | null {
  const s = situacao(t, agora);
  if (!s.precisa || s.id === antes || s.id === 'conflito' || s.id === 'interrompida') return null; // foi a própria pessoa, agora mesmo
  const selo = s.id === 'revisar' && confereVale(t) ? seloDe(t) : null; // o que a conferência disse, quando ela diz alguma coisa
  const body = s.id === 'permissao' && t.permissao ? `${s.texto}: ${t.permissao.texto.slice(0, 120)}` : s.id === 'quebrou' ? [`${s.texto}.`, s.nota].filter(Boolean).join(' ') : selo && selo.tom !== 'neutro' ? `${selo.texto}. ${s.texto}.` : s.nota ?? s.texto;
  return { title: t.titulo, body, tone: s.tom === 'erro' ? 'erro' : s.id === 'revisar' || s.id === 'respondeu' ? 'ok' : 'andamento' };
}

/** Demonstração da versão web, onde nenhum agente roda. Sempre marcada como exemplo na tela. */
/** Linhas de demonstração, para a versão web mostrar como as mudanças aparecem. */
export const diffExemplo = (arquivo: string) => { const nome = (arquivo.split('/').pop() ?? 'Tela').replace(/\..*$/, '').replace(/[^\w]/g, ''); return arquivo.endsWith('.css')
  ? `@@ -4,5 +4,6 @@\n .botao {\n-  background: #1677FF;\n+  background: var(--marca);\n+  border-radius: 10px;\n   color: white;\n }`
  : `@@ -1,9 +1,11 @@\n import { useState } from 'react';\n+import { Campo } from '../ui/Campo';\n \n export function ${nome}() {\n-  const [valor, setValor] = useState(null);\n+  const [valor, setValor] = useState('');\n+  const pronto = valor.trim().length > 0;\n \n   return (\n-    <input value={valor} onChange={(e) => setValor(e.target.value)} />\n+    <Campo valor={valor} aoMudar={setValor} pronto={pronto} />\n   );\n }`; };
/** Passos de demonstração: [tipo, onde, vezes, deu certo, erro]. */
type PassoEx = [PassoFrota['tipo'], string, number?, boolean?, string?];
const passosEx = (l: PassoEx[], fim: number): PassoFrota[] => l.map(([tipo, alvo, vezes, ok, erro], i) => ({ n: i + 1, tipo, alvo, em: fim - (l.length - i) * 9000, ...(ok === undefined ? {} : { ok, fim: fim - (l.length - i) * 9000 + 2600 }), ...(vezes ? { vezes } : {}), ...(erro ? { erro } : {}) }));
/** O que os agentes de exemplo vão "fazendo" na versão web, em roda. */
const RODA: Record<string, PassoEx[]> = {
  ex1: [['leu', 'src/checkout/Total.tsx'], ['editou', 'src/checkout/Pix.tsx'], ['editou', 'src/ui/Campo.tsx'], ['conferiu', 'npm test'], ['editou', 'src/checkout/Pix.tsx']],
};
/** O conserto automático na demonstração: o agente termina, o trama confere, a falha volta para ele, ele conserta e passa. */
const LINT: PassoConferencia = { cmd: 'npm run lint', tipo: 'lint', estado: 'passou', ms: 2100 }, TESTE: PassoConferencia = { cmd: 'npm test', tipo: 'teste', estado: 'rodando' };
const conferida = (estado: ConfereFrota['estado'], vez: number, em: number, passos: PassoConferencia[] = [], mais: Partial<ConfereFrota> = {}): ConfereFrota => ({ estado, vez, de: 3, retrato: '', em, passos, ...mais });
const FALHOU: PassoConferencia = { ...TESTE, estado: 'falhou', ms: 8400, codigo: 1, resumo: '1 teste falhou', novos: ['relatorio › soma do mês: esperava 1250, veio 0'], nNovos: 1, velhos: [], nVelhos: 0, fim: 'FAIL src/relatorio/pdf.test.ts\n  soma do mês\n  Esperado: 1250\n  Recebido: 0' };
type Cena = { atividade: TarefaFrota['atividade']; passo?: PassoEx; confere?: (em: number) => ConfereFrota };
const pdf = 'src/relatorio/pdf.ts', pronta: Cena = { atividade: 'parado', confere: (em) => conferida('passou', 1, em, [LINT, { ...TESTE, estado: 'passou', ms: 8100 }]) };
const CENAS: Cena[] = [
  { atividade: 'trabalhando', passo: ['editou', pdf] }, { atividade: 'parado', passo: ['terminou', ''], confere: (em) => conferida('preparando', 0, em) },
  { atividade: 'parado', confere: (em) => conferida('rodando', 0, em, [{ ...LINT, estado: 'rodando' }, { ...TESTE, estado: 'espera' }]) }, { atividade: 'parado', confere: (em) => conferida('rodando', 0, em, [LINT, TESTE]) },
  { atividade: 'trabalhando', passo: ['conserta', ''], confere: (em) => conferida('falhou', 1, em, [LINT, FALHOU], { mandou: true }) }, { atividade: 'trabalhando', passo: ['leu', pdf] }, { atividade: 'trabalhando', passo: ['editou', pdf] },
  { atividade: 'parado', passo: ['terminou', ''], confere: (em) => conferida('rodando', 1, em, [{ ...LINT, estado: 'rodando' }, { ...TESTE, estado: 'espera' }]) }, { atividade: 'parado', confere: (em) => conferida('rodando', 1, em, [LINT, TESTE]) },
  pronta, pronta, pronta, pronta, { atividade: 'conferindo', passo: ['conferiu', 'npm test'] },
];
/** Um passo a mais na demonstração da versão web, para ver as luzes correrem. No app isto nunca roda: lá os sinais são dos agentes. */
export function exemploAnda(l: TarefaFrota[], k: number, agora = Date.now()): TarefaFrota[] {
  return l.map((t) => {
    const r = RODA[t.id], c = t.id === 'ex3' ? CENAS[k % CENAS.length] : undefined; if (!r && !c) return t;
    const passo = c ? c.passo : r[k % r.length]; let passos = t.passos ?? [];
    if (passo) passos = [...passos.map((p, i, a) => (i === a.length - 1 && p.ok === undefined && !SEM_FIM.test(p.tipo) ? { ...p, ok: true, fim: agora } : p)), { n: (passos.at(-1)?.n ?? 0) + 1, tipo: passo[0], alvo: passo[1], em: agora }].slice(-24);
    const [tipo, alvo] = passo ?? ['', ''], fazendo = tipo === 'editou' ? `Editando ${alvo}` : tipo === 'conferiu' ? `Rodando ${alvo}` : tipo === 'leu' ? `Lendo ${alvo}` : undefined;
    if (!c) return { ...t, ultimoSinal: agora, atividade: tipo === 'conferiu' ? 'conferindo' : 'trabalhando', fazendo, passos };
    // enquanto ele conserta, a falha continua à vista; começou outro trabalho, ela sai
    const confere = c.confere ? c.confere(agora) : c.atividade === 'trabalhando' && t.confere?.mandou ? t.confere : undefined;
    return { ...t, ultimoSinal: agora, atividade: c.atividade, fazendo, passos, confere, ...(c.atividade === t.atividade ? {} : { desde: agora }), ...(c.atividade === 'parado' ? { turnos: 1, resposta: 'O relatório do mês agora sai em PDF, com a soma no fim.' } : {}) };
  });
}
/** Marcas do caminho: não são ações, e por isso não acabam. */
const SEM_FIM = /^(?:voce|conserta|terminou)$/;
export function exemplosFrota(agora = Date.now()): TarefaFrota[] {
  const m = 60_000;
  const a = (arquivo: string, mais: number, menos = 0, novo = false) => ({ arquivo, mais, menos, novo });
  const b = { root: 'exemplo', raiz: 'exemplo', projeto: 'loja', base: 'main', viva: true, exemplo: true, turnos: 0, mudou: { arquivos: 0, mais: 0, menos: 0 } };
  return [
    { ...b, id: 'ex1', passos: passosEx([['voce', ''], ['leu', 'src/checkout/Total.tsx', 6, true], ['procurou', 'pagamento', 2, true], ['editou', 'src/checkout/Pix.tsx', 3, true], ['conferiu', 'npm test', 1, false, 'FAIL src/checkout/Pix.test.tsx\n  O código Pix deveria ter 32 letras\n  Esperado: 32\n  Recebido: 0'], ['editou', 'src/checkout/Pix.tsx', 1, true], ['conferiu', 'npm test', 1, true], ['editou', 'src/checkout/Pix.tsx']], agora), titulo: 'Pagamento por Pix no checkout', pedido: 'Troque o cartão pelo Pix como primeira opção no checkout.', agente: 'claude', ramo: 'trama/pagamento-por-pix-ex1', criada: agora - 12 * m, atividade: 'trabalhando', desde: agora - 11 * m, ultimoSinal: agora, fazendo: 'Editando src/checkout/Pix.tsx', mudou: { arquivos: 4, mais: 126, menos: 18 }, arquivos: [a('src/checkout/Pix.tsx', 84, 0, true), a('src/checkout/Checkout.tsx', 27, 14), a('src/checkout/checkout.css', 12, 4), a('src/ui/Campo.tsx', 3)] },
    { ...b, id: 'ex2', passos: [...passosEx([['voce', ''], ['leu', 'src/clientes/Lista.tsx', 4, true], ['editou', 'src/ui/Campo.tsx', 1, true]], agora - 60_000), { n: 4, tipo: 'rodou', alvo: 'npm install fuse.js', em: agora - 50_000, pediu: true }], titulo: 'Busca por nome na lista de clientes', pedido: 'Coloque um campo de busca na lista de clientes.', agente: 'codex', ramo: 'trama/busca-por-nome-ex2', criada: agora - 8 * m, atividade: 'permissao', antes: 'trabalhando', desde: agora - m, ultimoSinal: agora, permissao: { id: 'ex', ferramenta: 'Bash', oque: 'rodar um comando', texto: 'npm install fuse.js', motivo: 'Instala a busca aproximada', perigo: '', sempre: false, em: agora - m }, mudou: { arquivos: 2, mais: 41, menos: 3 }, arquivos: [a('src/clientes/Lista.tsx', 33, 3), a('src/ui/Campo.tsx', 8)] },
    { ...b, id: 'ex3', passos: passosEx([['voce', ''], ['leu', 'src/relatorio/Mensal.tsx', 9, true], ['editou', 'src/relatorio/pdf.ts', 4, true], ['editou', 'src/relatorio/Mensal.tsx', 2, true], ['rodou', 'npm run build', 1, false, "src/relatorio/pdf.ts(18,9): error TS2345\n  O valor da soma veio como texto, e a função espera um número."], ['conferiu', 'npm test']], agora), titulo: 'Relatório mensal em PDF', pedido: 'Gere o relatório do mês em PDF.', agente: 'cursor', ramo: 'trama/relatorio-mensal-ex3', criada: agora - 25 * m, atividade: 'conferindo', desde: agora - 2 * m, ultimoSinal: agora, fazendo: 'Rodando npm test', mudou: { arquivos: 6, mais: 210, menos: 12 }, arquivos: [a('src/relatorio/pdf.ts', 118, 0, true), a('src/relatorio/Mensal.tsx', 52, 9), a('src/relatorio/dados.ts', 21, 3), a('src/relatorio/pdf.teste.ts', 15, 0, true), a('src/menu.ts', 3), a('package.json', 1)] },
    { ...b, id: 'ex4', passos: passosEx([['voce', ''], ['leu', 'src/login/Login.tsx', 5, true], ['editou', 'src/login/Login.tsx', 2, true], ['editou', 'src/login/codigo.ts', 1, true], ['conferiu', 'npm test', 1, true], ['terminou', '']], agora - 5 * m), titulo: 'Tela de login mais simples', pedido: 'Deixe a tela de login com um campo só.', agente: 'claude', ramo: 'trama/tela-de-login-ex4', criada: agora - 41 * m, atividade: 'parado', desde: agora - 5 * m, ultimoSinal: agora - 5 * m, turnos: 1, resposta: 'A tela de login agora pede só o e-mail e manda um código. Os testes passaram.', confere: conferida('passou', 0, agora - 5 * m + 12_000, [LINT, { ...TESTE, estado: 'passou', ms: 8100 }]), mudou: { arquivos: 3, mais: 64, menos: 88 }, arquivos: [a('src/login/Login.tsx', 41, 76), a('src/login/codigo.ts', 21, 12), a('src/ui/Campo.tsx', 2)] },
    { ...b, id: 'ex5', titulo: 'Cor da marca nos botões', pedido: 'Use a cor da marca nos botões.', agente: 'antigravity', ramo: 'trama/cor-da-marca-ex5', viva: false, criada: agora - 95 * m, atividade: 'parado', desde: agora - 70 * m, turnos: 1, mudou: { arquivos: 5, mais: 32, menos: 30 }, juntada: { em: agora - 60 * m, commit: 'a1b2c3d' } },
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
