/**
 * As telas do projeto para a IA (0.43, parte 2 do Editor de telas): a cola entre a leitura do projeto, os retratos e o
 * Editor de telas. As contas ficam em data/telasParaIA.ts. Quem confere a licença de ler o projeto é quem chama (ai/tools.ts).
 *
 * O que vale aqui:
 *  - a IA nunca adivinha em que porta o projeto roda: só serve um endereço deste computador em que o trama já viu este
 *    projeto no ar (na aba Telas ou no Editor de telas), e que responde agora;
 *  - abrir uma tela não muda nada no projeto, e não o põe para rodar: com ele parado, a janela abre sem a tela e quem roda é a pessoa;
 *  - o exemplo que a pessoa digitou para um endereço entra na hora de abrir, mas não volta na resposta;
 *  - a tela de sair a IA não abre: isso tiraria a pessoa da conta dela no projeto. Quem abre é ela;
 *  - a tela sem endereço próprio (projeto sem rotas no código) aparece por dentro do app: o editor abre na entrada, e a IA é avisada.
 */
import { desktop } from '../../platform';
import { abrirTelas, useAbertos } from '../../data/frotaAbertos';
import type { Indice } from '../../data/porDentro';
import { enderecoLocal } from '../../data/telas/gente';
import { acharTela, DO_CODIGO, exemploDaIA, telasParaIA } from '../../data/telasParaIA';
import { comecoDe, encerraSessao, enderecoDaTela, exemplosDe, rotaDe, telasDe } from '../../data/telasProjeto';
import { leituras } from '../frota/lido';
import { enderecoGuardado, exemplosGuardados } from './guardado';
import { retratosDe, verRetratos } from './retratos';
import { enderecoTelaExemplo, sessaoAberta } from './sessoes';
import { responde } from './useRodar';

const ESPERA_LEITURA = 90_000, ESPERA_TELA = 6000, pausa = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** A leitura do projeto: a que já está pronta, ou uma feita agora. */
async function indiceDe(root: string): Promise<Indice> {
  const solta = leituras.olhar(root), de = () => leituras.st.getState()[root];
  try {
    if (!de()?.ix) {
      if (!de()?.lendo) void leituras.ler(root);
      await new Promise<void>((fim) => {
        const pronto = () => { const e = de(); return !!e && !e.lendo; };
        if (pronto()) { fim(); return; }
        const sai = leituras.st.subscribe(() => { if (pronto()) { window.clearTimeout(t); sai(); fim(); } }), t = window.setTimeout(() => { sai(); fim(); }, ESPERA_LEITURA);
      });
    }
    const e = de(); if (e?.ix) return e.ix;
    throw new Error(e?.lendo ? 'O projeto ainda está sendo lido. Tente de novo em instantes.' : e?.erro ? `Não deu para ler o projeto: ${e.erro}` : 'Não deu para ler o projeto.');
  } finally { solta(); }
}

const editorDe = (root: string) => useAbertos.getState().janelas.find((j) => j.c.k === 'card' && j.c.d.kind === 'telas' && !j.c.d.remoto && j.c.d.root === root);
/** O endereço em que o projeto responde agora, entre os que o trama já viu no ar para ele. Vazio: parado, ou nunca visto no ar. */
async function noAr(root: string): Promise<string> {
  const e = editorDe(root), vistos = [e?.c.k === 'card' ? e.c.d.url ?? '' : '', enderecoGuardado(root)];
  for (const u of vistos) { const local = enderecoLocal(u); if (local && await responde(local)) return local; }
  return '';
}

/** O que `ver_telas_do_projeto` devolve. */
export async function verTelasIA(root: string): Promise<Record<string, unknown>> {
  const ix = await indiceDe(root), m = telasDe(ix), demo = !desktop?.proj;
  if (desktop?.retratos) await verRetratos(root);
  const lista = telasParaIA(m, ix, { digitados: exemplosGuardados(root), ...(desktop?.retratos ? { fotos: retratosDe(root).fotos } : {}) });
  if (!lista.telas.length) return { ...lista, nada: 'Não achei telas neste projeto: pode ser só de servidor, ou de um tipo que o trama ainda não lê.' };
  const rodando = demo || !!(await noAr(root));
  return { ...lista, projeto_no_ar: rodando, ...(rodando ? {} : { para_abrir: 'O projeto está parado. A pessoa clica em "Rodar o projeto" na aba Telas do projeto, na Frota.' }), proximo_passo: 'Para ver ou mexer numa tela, abra com abrir_tela_no_editor.' };
}

/**
 * O que `abrir_tela_no_editor` faz: acha a tela pedida e abre o Editor de telas nela. `projeto` é o nome que aparece para
 * a pessoa. `mostrar` leva a pessoa até onde a janela aparece: é chamado assim que a janela existe, antes de esperar a tela.
 */
export async function abrirTelaIA(root: string, projeto: string, pedido: string, exemplo: unknown, mostrar: () => void = () => undefined): Promise<{ output: Record<string, unknown>; tela: string; aberta: boolean; /** Por que não abriu, quando não é o projeto parado. */ resumo?: string }> {
  const ix = await indiceDe(root), m = telasDe(ix), a = acharTela(m, pedido, comecoDe(ix.s));
  if ('nada' in a) throw new Error(`Não achei a tela "${pedido.slice(0, 80)}" neste projeto. Veja os nomes e os endereços em ver_telas_do_projeto.`);
  if ('candidatas' in a) throw new Error(`Há mais de uma tela assim: ${a.candidatas.map((t) => `${t.nome} (${t.solta ? 'sem endereço' : t.rota})`).join(', ')}. Peça pelo endereço.`);
  const t = a.tela, quem = (id: string) => ({ editor: { id, projeto }, tela: t.nome, ...(t.solta ? {} : { endereco: t.rota }) });
  const sair = () => ({ tela: t.nome, aberta: false, resumo: `Não abriu a tela ${t.nome}: ela encerra a sessão`, output: { tela: t.nome, endereco: t.rota, aberta: false, motivo: 'Abrir esta tela encerra a sessão da pessoa no projeto. Quem abre é ela, pelo cartão da tela.', aviso: DO_CODIGO } });
  if (!t.solta && encerraSessao(t.rota)) return sair();
  let url = '';
  if (!desktop?.proj) { url = enderecoTelaExemplo(t.rota); if (!url) throw new Error('Esta tela não tem página no exemplo da versão web. No app para computador, as telas são as do projeto.'); }
  else {
    const base = await noAr(root);
    if (!base) {
      const id = abrirTelas(root, projeto); mostrar();
      return { tela: t.nome, aberta: false, output: { ...quem(id), aberta: false, motivo: 'O projeto está parado: a tela só aparece com ele no ar.', proximo_passo: 'A janela do Editor de telas abriu, sem a tela. Quem põe o projeto para rodar é a pessoa, nessa janela ou na aba Telas. Com o projeto no ar, chame abrir_tela_no_editor de novo.', aviso: DO_CODIGO } };
    }
    // do exemplo mais fraco ao mais forte: o que o código escreve, o que a pessoa escolheu, e o que veio neste pedido
    // o projeto servido num caminho (/loja/): o começo vem da leitura do código, e não do que a IA mandou
    const comeco = comecoDe(ix.s);
    url = t.solta ? enderecoDaTela(base, '/', {}, comeco) : enderecoDaTela(base, t.rota, { ...exemplosDe(ix, t), ...exemplosGuardados(root)[t.id], ...exemploDaIA(t, exemplo) }, comeco);
    if (!url) throw new Error(`O endereço desta tela tem um pedaço que muda a cada vez (${t.pedacos.join(', ')}), e falta um exemplo. Mande exemplo com um valor para cada pedaço, ou peça para a pessoa escolher um no cartão da tela, na aba Telas.`);
    // o exemplo também conta: /conta/:acao com "sair" é a tela de sair
    // e o começo do projeto também: a entrada de um projeto servido em /auth/logout é a própria tela de sair
    if (encerraSessao(rotaDe(url))) return sair();
  }
  const id = abrirTelas(root, projeto, url); mostrar();
  // dá um tempo para a tela abrir: a próxima ferramenta já encontra o editor pronto
  await pausa(250); const ate = Date.now() + ESPERA_TELA; let pronta = false;
  while (!(pronta = sessaoAberta(id)?.vista().fase === 'pronta') && Date.now() < ate) await pausa(150);
  // sem endereço próprio: o que abriu foi a entrada do projeto, e a IA precisa saber disso antes de mexer
  const naEntrada = t.solta ? { sem_endereco: true as const, observacao: 'Esta tela não tem endereço próprio: o editor abriu na entrada do projeto. Confira com ver_editor_de_telas o que está à vista. Se não for esta tela, quem chega até ela é a pessoa, clicando no modo Usar.' } : {};
  return { tela: t.nome, aberta: true, ...(t.solta ? { resumo: `Abriu a entrada do projeto no editor: a tela ${t.nome} não tem endereço próprio` } : {}), output: { ...quem(id), aberta: true, ...naEntrada, ...(pronta ? {} : { situacao: 'A tela ainda está abrindo.' }), proximo_passo: 'Use ver_editor_de_telas com listar para saber o que há na tela, e mudar_no_editor_de_telas para mexer. É sempre prévia: quem salva é a pessoa.', aviso: DO_CODIGO } };
}
