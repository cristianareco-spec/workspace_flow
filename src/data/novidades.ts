/**
 * Novidades do repositório (0.46): o projeto veio da internet, e o repositório de lá andou. Aqui fica o que a tela diz e o que
 * cada botão faz. Quem olha a internet, sem tocar no projeto, é electron/novidades.cjs. Regras puras, com teste em
 * tests/novidades-dados-0.46.mjs.
 */
import type { Atualizou, NovidadesRepo, TarefaFrota } from '../platform';
import { igualar, mesmaPasta } from './comecar.ts';
import { quemUsa, type Indice } from './porDentro.ts';

export type Olhada = NovidadesRepo & { root: string };
/** O que está acontecendo agora por causa de um clique. */
export type Indo = 'olhar' | 'atualizar' | 'agente';
const vezes = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
/** Nome que veio do repositório, pronto para a tela: sem letra escondida, que esconde o fim ou troca a ordem do que se lê. */
const limpa = (s: string) => s.replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, '');
/** "app.txt", "app.txt e loja.txt", "app.txt, loja.txt e mais 3". */
export function nomes(l: string[], max = 2): string {
  const curto = l.map((f) => limpa(f.split('/').pop() || f)); if (curto.length <= 1) return curto[0] ?? '';
  return curto.length <= max ? `${curto.slice(0, -1).join(', ')} e ${curto.at(-1)}` : `${curto.slice(0, max).join(', ')} e mais ${curto.length - max}`;
}
/** A casa do repositório, como a pessoa fala: "GitHub", "GitLab" ou o endereço. */
export function casaDe(e: Pick<NovidadesRepo, 'lugar' | 'github'>): string {
  const h = e.lugar.split('/')[0]; return e.github ? 'GitHub' : /(^|\.)gitlab\./.test(h) ? 'GitLab' : /^bitbucket\.org$/.test(h) ? 'Bitbucket' : h || 'repositório';
}
/** O nome curto: "ana/loja". */
export const repoDe = (e: Pick<NovidadesRepo, 'lugar' | 'github'>) => e.github || e.lugar.split('/').slice(1).join('/') || e.lugar;
/** O nome do ramo dentro de um endereço: um "#" nele não corta o caminho. */
export const ramoNoEndereco = (ramo: string) => ramo.split('/').map(encodeURIComponent).join('/');
export const enderecoWeb = (e: Pick<NovidadesRepo, 'github'>, resto = '') => (e.github ? `https://github.com/${e.github}${resto}` : '');

/** A tarefa em que um agente junta as novidades deste projeto, se houver uma por terminar. */
export const quemJunta = (l: TarefaFrota[], root: string): TarefaFrota | undefined => l.find((t) => !!t.vinda && !t.juntada && mesmaPasta(t.raiz, root));

/* ---------- o selo na linha do projeto ---------- */
export type Selo = { tom: 'novo' | 'quieto' | 'atencao' | 'anda'; texto: string; dica: string };
export function seloDe(e: NovidadesRepo | undefined, indo?: Indo, junta?: TarefaFrota): Selo | null {
  if (!e?.tem) return null;
  const onde = `${repoDe(e)}, ramo ${e.ramo}`;
  if (indo === 'atualizar') return { tom: 'anda', texto: 'Atualizando…', dica: onde };
  if (e.quantas && junta) return { tom: junta.atividade === 'parado' ? 'novo' : 'anda', texto: junta.atividade === 'parado' ? 'Pronto para juntar' : 'Juntando…', dica: junta.atividade === 'parado' ? `O agente terminou de juntar as novidades de ${onde}. Confira e aprove.` : `Um agente junta as novidades de ${onde}` };
  if (e.quantas) return { tom: 'novo', texto: vezes(e.quantas, 'novidade', 'novidades'), dica: `${vezes(e.quantas, 'versão nova', 'versões novas')} em ${onde}` };
  if (e.olhando && !e.quando) return { tom: 'anda', texto: 'Olhando…', dica: `Olhando ${onde}` };
  if (e.fechado) return { tom: 'atencao', texto: 'Sem acesso', dica: e.erro ?? onde };
  if (e.sumiu) return { tom: 'quieto', texto: 'Só aqui', dica: `O ramo ${e.ramo} ainda não existe em ${repoDe(e)}` };
  if (e.erro && !e.quando) return { tom: e.semRede ? 'quieto' : 'atencao', texto: 'Não olhou', dica: e.erro };
  if (!e.quando) return { tom: 'quieto', texto: 'Novidades', dica: onde };
  // uma queda de internet não muda o que já se sabia; um dia inteiro sem conseguir olhar, muda
  if (e.erro && (!e.semRede || Date.now() - e.quando > 24 * 3600_000)) return { tom: 'quieto', texto: 'Não olhou', dica: e.erro };
  return { tom: 'quieto', texto: 'Em dia', dica: `Nada novo em ${onde}` };
}

/* ---------- o que dá para fazer ---------- */
export type Acao = 'atualizar' | 'gravar' | 'agente' | 'agente-gravar' | 'olhar' | 'terminal' | 'tarefa';
export type Caso = { /** O que a pessoa precisa saber. Vazio quando a contagem já diz tudo. */ texto: string; tom?: 'atencao'; acao?: Acao; botao?: string };
export function casoDe(e: NovidadesRepo, junta?: TarefaFrota): Caso {
  if (!e.quantas) {
    if (e.fechado) return e.propria ? { texto: e.erro ?? '', tom: 'atencao', acao: 'terminal', botao: 'Abrir o terminal' } : { texto: e.erro ?? '', tom: 'atencao', acao: 'olhar', botao: 'Entrar e olhar' };
    if (e.sumiu) return { texto: `O ramo ${e.ramo} só existe neste computador. Quando ele for enviado, o trama avisa o que chegar de novo.` };
    if (e.erro) return { texto: e.erro, tom: 'atencao', acao: 'olhar', botao: 'Olhar de novo' };
    if (!e.quando) return { texto: 'O trama ainda não olhou este repositório.', acao: 'olhar', botao: 'Olhar agora' };
    return { texto: e.minhas ? `Nada novo por lá. ${e.minhas === 1 ? '1 versão sua ainda não foi enviada.' : `${e.minhas} versões suas ainda não foram enviadas.`}` : 'Nada novo por lá. O projeto está na última versão.' };
  }
  if (junta) return junta.atividade === 'parado' ? { texto: 'O agente terminou de juntar. Confira e aprove.', acao: 'tarefa', botao: 'Ver e aprovar' } : { texto: 'Um agente está juntando as duas versões numa cópia. O projeto só muda quando você aprovar.', acao: 'tarefa', botao: 'Ver a tarefa' };
  if (e.soltas) return { texto: 'O repositório de lá não tem nada em comum com este projeto. Clone de novo em outra pasta.', tom: 'atencao' };
  const gravar = e.mexidos.length > 0, bateu = e.conflito ?? [];
  if (bateu.length || (e.jeito === 'refeito' && !e.troca)) {
    const porque = bateu.length ? `Você e o repositório mexeram no mesmo lugar em ${nomes(bateu)}.` : `O histórico deste ramo foi refeito lá, e ${e.minhas === 1 ? 'uma versão sua só existe' : 'suas versões só existem'} aqui.`;
    return { texto: `${porque} Um agente junta os dois numa cópia, e você aprova no fim.${gravar ? ' Antes, o trama grava o que você mudou.' : ''}`, tom: 'atencao', acao: gravar ? 'agente-gravar' : 'agente', botao: gravar ? 'Gravar e pedir a um agente' : 'Pedir a um agente' };
  }
  if (gravar && e.jeito === 'refeito') return { texto: `O histórico deste ramo foi refeito lá, e você mexeu em ${nomes(e.mexidos)}. Grave ou guarde essas mudanças antes de atualizar.`, tom: 'atencao', acao: 'terminal', botao: 'Abrir o terminal' };
  if (gravar) return { texto: `Você também mexeu em ${nomes(e.mexidos)}. O trama grava o que é seu e junta os dois.`, acao: 'gravar', botao: 'Gravar o meu e atualizar' };
  const fica = e.soltos ? `${vezes(e.soltos, 'arquivo que você mexeu continua como está', 'arquivos que você mexeu continuam como estão')}.` : '';
  if (e.jeito === 'refeito') return e.minhas ? { texto: [`O histórico deste ramo foi refeito lá, sem ${e.minhas === 1 ? 'uma versão que está aqui' : `${e.minhas} versões que estão aqui`}${e.saem?.length ? ` (${e.saem.slice(0, 2).map((c) => `“${c.titulo}”`).join(', ')}${e.minhas > 2 ? ' e outras' : ''})` : ''}. O trama guarda ${e.minhas === 1 ? 'essa versão' : 'essas versões'} num ramo separado e depois troca.`, fica].filter(Boolean).join(' '), tom: 'atencao', acao: 'atualizar', botao: 'Guardar e atualizar' }
    : { texto: ['O histórico deste ramo foi refeito lá. Nada do que está aqui se perde na troca.', fica].filter(Boolean).join(' '), acao: 'atualizar', botao: 'Atualizar o projeto' };
  return { texto: [e.jeito === 'junta' && `Você tem ${vezes(e.minhas, 'versão sua que não foi enviada', 'versões suas que não foram enviadas')}. O trama junta com as de lá.`, fica].filter(Boolean).join(' '), acao: 'atualizar', botao: 'Atualizar o projeto' };
}

/** "3 versões novas, 12 arquivos mudam." */
export const contagem = (e: NovidadesRepo) => `${vezes(e.quantas, 'versão nova', 'versões novas')}, ${vezes(e.total, 'arquivo muda', 'arquivos mudam')}`;
/** O pedido que abre a tarefa. O lugar exato onde as duas bateram o motor da Frota escreve, com a cópia na mão. */
export const pedidoDeJuncao = (e: NovidadesRepo) => `Junte as novidades de ${repoDe(e)} com o que já foi feito neste projeto.\nNada do que os dois lados fizeram pode se perder.`;
/** O que aconteceu depois do clique. */
export function dizAtualizou(r: Atualizou): string {
  const presos = r.presos ?? [];
  return [`Atualizado. ${r.arquivos ? `${vezes(r.arquivos, 'arquivo mudou', 'arquivos mudaram')}.` : 'O projeto já tinha tudo.'}`, presos.length && `Um programa aberto não deixou apagar ${nomes(presos)}. Feche o programa e apague no projeto.`, r.guardado && `O que saiu ficou no ramo ${r.guardado}.`, r.submodulos && 'Este projeto usa outros repositórios dentro dele, e eles continuam na versão de antes. Um agente pode atualizar esses para você.'].filter(Boolean).join(' ');
}

/* ---------- as telas ---------- */
export type TelaQueMuda = { /** A peça no mapa do projeto. Falta na tela que ainda vai chegar. */ id?: string; nome: string; st: 'A' | 'M' | 'D'; arquivo: string };
/** Onde os jeitos mais comuns de montar um projeto guardam uma tela por arquivo. */
const LUGAR_DE_TELA: [RegExp, (m: RegExpExecArray) => string][] = [
  [/(?:^|\/)app\/(?:(.*)\/)?page\.(?:[jt]sx?|mdx?)$/, (m) => m[1] ?? ''], [/(?:^|\/)routes\/(?:(.*)\/)?\+page\.svelte$/, (m) => m[1] ?? ''],
  [/(?:^|\/)pages\/(?!api\/)(?:(.*)\/)?([^/_][^/]*)\.(?:[jt]sx|vue|astro)$/, (m) => `${m[1] ? `${m[1]}/` : ''}${m[2] === 'index' ? '' : m[2]}`], [/(?:^|\/)(?:screens|views|telas|paginas)\/(?:(.*)\/)?([^/_][^/]*)\.(?:[jt]sx|vue|dart|svelte)$/i, (m) => m[2].replace(/(?:Screen|View|Page|Tela|Pagina|_screen|_page|_view)$/, '')],
];
function nomeDaTelaNova(f: string): string | null {
  for (const [re, tira] of LUGAR_DE_TELA) {
    const m = re.exec(f); if (!m) continue;
    const p = limpa(tira(m)).split('/').filter((x) => x && !/^[([@:]/.test(x)).pop() ?? ''; if (!p) return 'Início';
    const t = p.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1);
  }
  return null;
}
/** As telas que a novidade muda: as que têm o próprio arquivo na lista, as que usam uma API que mudou, e as que ainda vão chegar. */
export function telasQueMudam(ix: Indice | undefined, e: Pick<NovidadesRepo, 'arquivos' | 'prefixo'>): TelaQueMuda[] {
  const p = e.prefixo ?? '', mudou = new Map(e.arquivos.filter((x) => x.f.startsWith(p)).map((x) => [x.f.slice(p.length), x.st])), l = new Map<string, TelaQueMuda>(), achadas = new Set<string>();
  for (const x of ix?.peca.values() ?? []) {
    const st = x.arquivo ? mudou.get(x.arquivo) : undefined; if (!st) continue; achadas.add(x.arquivo!);
    if (x.tipo === 'tela') l.set(x.id, { id: x.id, nome: x.nome, st, arquivo: x.arquivo! });
    else if (x.tipo === 'api' || x.tipo === 'acao') for (const u of quemUsa(ix!, x.id).direto.concat(quemUsa(ix!, x.id).telas)) if (u.peca.tipo === 'tela' && !l.has(u.peca.id)) l.set(u.peca.id, { id: u.peca.id, nome: u.peca.nome, st: 'M', arquivo: u.peca.arquivo ?? '' });
  }
  for (const [f, st] of mudou) { if (achadas.has(f) || (ix && st !== 'A')) continue; const nome = nomeDaTelaNova(f); if (nome) l.set(`f:${f}`, { nome, st, arquivo: f }); }
  const ordem = { A: 0, M: 1, D: 2 }; return [...l.values()].sort((a, b) => ordem[a.st] - ordem[b.st] || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/* ---------- o sino ---------- */
/** O que o sino conta: um projeto com o nome dele, ou vários numa frase só. Cada versão nova é contada uma vez. */
export function avisoDeNovidades(l: { root: string; nome: string; e: NovidadesRepo }[], jaDisse: Record<string, string>): { title: string; body: string; root?: string; /** Todos moram no GitHub: o aviso leva a marca dele. */ github: boolean; disse: Record<string, string> } | null {
  const novas = l.filter(({ root, e }) => e.tem && e.quantas > 0 && !!e.novo && jaDisse[igualar(root)] !== e.novo); if (!novas.length) return null;
  const disse = Object.fromEntries(novas.map(({ root, e }) => [igualar(root), e.novo!])), github = novas.every((x) => !!x.e.github);
  if (novas.length > 1) return { title: `Novidades em ${novas.length} projetos`, body: `${novas.slice(0, 3).map((x) => `${x.nome} (${x.e.quantas})`).join(', ')}${novas.length > 3 ? ` e mais ${novas.length - 3}` : ''}. Abra o projeto para atualizar.`, github, disse };
  const [{ root, nome, e }] = novas; return { title: `Novidades em ${nome}`, body: `${vezes(e.quantas, 'versão nova', 'versões novas')} no ${casaDe(e)}. A mais recente: ${e.commits[0]?.titulo ?? 'sem título'}`, root, github, disse };
}

/* ---------- o exemplo da versão web ---------- */
export function exemploNovidades(agora = Date.now()): NovidadesRepo {
  const c = (sha: string, autor: string, min: number, titulo: string) => ({ sha, autor, quando: agora - min * 60_000, titulo });
  return {
    tem: true, lugar: 'github.com/loja/site', github: 'loja/site', ramo: 'main', la: 'main', quantas: 3, minhas: 0, aqui: 'a', novo: 'b', quando: agora - 60_000, jeito: 'reto', bibliotecas: [], mexidos: [], total: 6,
    commits: [c('b', 'Bia', 14, 'Relatório de vendas por dia'), c('b1', 'Rafa', 95, 'Busca na lista de clientes'), c('b2', 'Bia', 60 * 26, 'Página de trocas e botão de pagar maior')],
    // os mesmos arquivos do projeto de exemplo (porDentroExemplo.json), para as telas que mudam serem as que a pessoa vê no mapa
    arquivos: [{ f: 'src/relatorio/Mensal.tsx', st: 'M' }, { f: 'src/clientes/Lista.tsx', st: 'M' }, { f: 'src/checkout/Checkout.tsx', st: 'M' }, { f: 'src/telas/Trocas.tsx', st: 'A' }, { f: 'server/rotas/clientes.ts', st: 'M' }, { f: 'src/preco.ts', st: 'M' }],
  };
}
