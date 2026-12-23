/**
 * Jeitos de trabalhar (0.41): estratégias de uso, uma para cada aperto do dia a dia, nas duas frentes da primeira
 * pergunta (organizar o trabalho e criar software com agentes). Aparecem em Ajuda, nas telas onde o aperto acontece e
 * nas respostas da IA do trama.
 *
 * - Só entra o que o trama faz hoje. Cada foto é um card ou um logo de verdade, e cada botão abre a tela certa.
 * - Um passo só fica pronto com um fato (agente com conta, projeto trazido, tarefa criada). O resto não se marca sozinho.
 * - A fonte é a página oficial de quem faz o agente, quando a dica vem de lá.
 *
 * Testado em tests/jeitos-dados-0.41.mjs.
 */
import type { IconeAgenteId } from '../components/AgenteIcone';
import type { IconName } from '../components/icons';
import type { CaminhoBV } from './boasvindas.ts';
import type { QuickKind } from './criar';
import type { FerramentaId } from './ferramentas';

/** Para onde o botão do passo leva, e o que está escrito nele. */
export const BOTAO = {
  'novo-espaco': 'Novo espaço', espaco: 'Abrir o espaço', cronograma: 'Abrir o Cronograma', pessoas: 'Abrir Pessoas', novelos: 'Abrir Novelos', conversas: 'Abrir Conversas',
  integracoes: 'Ver as ferramentas', avisos: 'Ajustar os avisos', agentes: 'Preparar os agentes', projeto: 'Trazer um projeto', 'nova-tarefa': 'Nova tarefa', modelo: 'Usar o modelo', frota: 'Abrir a Frota', teia: 'Ver a teia',
} as const;
export type Ida = keyof typeof BOTAO;

/** O que já aconteceu neste computador. Número de exemplo não entra. */
export type Fatos = { espacos: number; pessoas: number; ferramentas: number; conversa: boolean; crm: boolean; pipe: boolean; novelos: number; plantonista: boolean; agentes: number; projetos: number; tarefas: number; juntas: number };
export const SEM_FATOS: Fatos = { espacos: 0, pessoas: 0, ferramentas: 0, conversa: false, crm: false, pipe: false, novelos: 0, plantonista: false, agentes: 0, projetos: 0, tarefas: 0, juntas: 0 };

export type Foto = { card: QuickKind } | { ferramentas: FerramentaId[] } | { agentes: IconeAgenteId[] };
export type PassoJeito = { titulo: string; texto: string; foto: Foto; ir?: Ida; /** Prova de que este passo já foi dado. */ feito?: (f: Fatos) => boolean };
export type Jeito = {
  id: string; frente: CaminhoBV; nome: string; /** O aperto, nas palavras de quem vive ele. */ quando: string; icone: IconName;
  passos: PassoJeito[]; faca: string[]; evite: string[];
  /** O mesmo pedido, escrito de dois jeitos. */ exemplo?: { ruim: string; bom: [string, string][] };
  /** Outras palavras que levam até aqui. */ busca: string; guia: string[]; fonte?: { nome: string; url: string };
};

export const FRENTES: { id: CaminhoBV; nome: string }[] = [{ id: 'trabalho', nome: 'Organizar o trabalho' }, { id: 'software', nome: 'Criar software com agentes' }];

const CLAUDE = { nome: 'Boas práticas do Claude Code, da Anthropic', url: 'https://code.claude.com/docs/en/best-practices' };
const CURSOR = { nome: 'Boas práticas com agentes, do Cursor', url: 'https://cursor.com/blog/agent-best-practices' };
const GITHUB = { nome: 'Como pedir bem a um agente, do GitHub', url: 'https://docs.github.com/en/copilot/tutorials/coding-agent/get-the-best-results' };

export const JEITOS: Jeito[] = [
  /* ---------- organizar o trabalho ---------- */
  {
    id: 'espaco-cliente', frente: 'trabalho', nome: 'Um espaço por cliente', quando: 'As coisas de um cliente se misturam com as de outro.', icone: 'grid', busca: 'projeto organizar começar separar modelo equipe', guia: ['novo-espaco', 'abas-espacos', 'reservado', 'quadro-html'],
    passos: [
      { titulo: 'Crie o espaço', texto: 'Escolha a área e um modelo pronto. Ele já nasce com as peças no lugar.', foto: { card: 'group' }, ir: 'novo-espaco', feito: (f) => f.espacos > 0 },
      { titulo: 'Ligue as ferramentas', texto: 'Notion, ClickUp e outras entram no quadro como card.', foto: { ferramentas: ['notion', 'clickup', 'google'] }, ir: 'integracoes', feito: (f) => f.ferramentas > 0 },
      { titulo: 'Traga quem trabalha nele', texto: 'Cada etapa ganha um responsável e um prazo.', foto: { card: 'w-pessoa' }, ir: 'pessoas', feito: (f) => f.pessoas > 1 },
      { titulo: 'Mostre ao cliente', texto: 'Em Compartilhar, exporte como página. Ela abre em qualquer navegador, com senha se você quiser.', foto: { card: 'app-navegador' }, ir: 'espaco' },
    ],
    faca: ['Dê ao espaço o nome do cliente.', 'Deixe abertos em abas os espaços do dia. Ctrl+Tab troca de um para outro.', 'Assunto delicado? Reserve o espaço: só o dono dele, Dono e Admin veem.'],
    evite: ['Um quadro só para todos os clientes.'],
  },
  {
    id: 'conversa-tarefa', frente: 'trabalho', nome: 'Da conversa para o quadro', quando: 'O pedido chega na conversa e some no meio das mensagens.', icone: 'chat', busca: 'whatsapp slack telegram mensagem pedido cliente aviso zap', guia: ['conversas', 'avisos', 'criar-aqui'],
    passos: [
      { titulo: 'Abra a conversa ao lado', texto: 'WhatsApp, Slack e outros ficam do lado do quadro, na mesma janela.', foto: { ferramentas: ['whatsapp', 'slack', 'discord'] }, ir: 'conversas', feito: (f) => f.conversa },
      { titulo: 'Anote enquanto lê', texto: 'No quadro, aperte / e escolha Etapa ou Checklist. Escreva o pedido e o prazo.', foto: { card: 'checklist' }, ir: 'espaco' },
      { titulo: 'Prenda a conversa na tarefa', texto: 'No alto da conversa, "Colocar no quadro como card". Depois puxe um fio até a tarefa.', foto: { card: 'com-whatsapp' } },
      { titulo: 'Deixe o aviso chamar você', texto: 'Pode fechar o painel. Mensagem nova aparece num cartão, no canto da tela.', foto: { card: 'app-chat' }, ir: 'avisos' },
    ],
    faca: ['Anote na hora, com a data que a pessoa pediu.'],
    evite: ['Usar a conversa como lista de tarefas. O trama não lê as suas mensagens: quem anota é você.'],
  },
  {
    id: 'reuniao', frente: 'trabalho', nome: 'Reunião que começa pronta', quando: 'A equipe se junta e ninguém sabe em que pé está cada coisa.', icone: 'users', busca: 'semana segunda status andamento cronograma apresentar gestor equipe', guia: ['cronograma-colunas', 'gestor', 'quadro-html'],
    passos: [
      { titulo: 'Abra o Cronograma', texto: 'O mesmo espaço em lista: o que vem primeiro, quem faz e o que falta.', foto: { card: 'w-calendario' }, ir: 'cronograma' },
      { titulo: 'Veja como está cada pessoa', texto: 'Em Pessoas, Dono e Admin veem o que cada um concluiu e em quais espaços está.', foto: { card: 'w-anel' }, ir: 'pessoas' },
      { titulo: 'Apresente por fases', texto: 'No alto do espaço, Apresentar mostra uma fase de cada vez, em tela cheia.', foto: { card: 'app-painel' }, ir: 'espaco' },
      { titulo: 'Mande para quem faltou', texto: 'Em Compartilhar, exporte como página. A pessoa abre no navegador, sem instalar nada.', foto: { card: 'app-email' } },
    ],
    faca: ['Comece pelo que está parado.', 'Termine com responsável e data em cada etapa.'],
    evite: ['Gastar a reunião contando o que o quadro já mostra.'],
  },
  {
    id: 'clientes', frente: 'trabalho', nome: 'Nenhum cliente esquecido', quando: 'O negócio esfria porque ninguém voltou a falar com a pessoa.', icone: 'target', busca: 'crm venda vender lead funil proposta retorno follow up comercial', guia: ['crm-vivo', 'crm-vendas', 'pipe-regras'],
    passos: [
      { titulo: 'Crie o CRM vivo', texto: 'No quadro, aperte / e escolha CRM vivo, no grupo Vendas.', foto: { card: 'crm-vivo' }, ir: 'espaco', feito: (f) => f.crm },
      { titulo: 'Dê um próximo passo a cada um', texto: 'Todo negócio aberto precisa de um passo com data. Sem isso, ele aparece na lista do dia.', foto: { card: 'step' } },
      { titulo: 'Comece o dia pela tela Hoje', texto: 'Ela põe em ordem com quem falar agora, a começar pelo que está atrasado.', foto: { card: 'w-agenda' } },
      { titulo: 'Chame no WhatsApp', texto: 'A conversa abre com a mensagem já escrita. Quem envia é você.', foto: { card: 'com-whatsapp' }, ir: 'conversas' },
    ],
    faca: ['Falou com a pessoa? Clique em Feito e marque o próximo passo na hora.'],
    evite: ['Deixar negócio aberto sem data.', 'Guardar cliente só na sua cabeça ou na conversa.'],
  },
  {
    id: 'atrasos', frente: 'trabalho', nome: 'Um vigia para os atrasos', quando: 'Você só descobre o atraso quando o cliente reclama.', icone: 'bell', busca: 'atrasado parado plantonista novelo ronda prazo pipe processo aviso vigiar', guia: ['plantonista', 'pipes', 'pipe-regras', 'novelos'],
    passos: [
      { titulo: 'Diga quanto cada fase aguenta', texto: 'Nos três pontinhos da fase, ponha o limite de dias. Passou disso, o card conta como parado.', foto: { card: 'pipe-fase' }, ir: 'espaco', feito: (f) => f.pipe },
      { titulo: 'Crie o Plantonista', texto: 'Ele passa nos seus pipes a cada 30 minutos, com o trama aberto. Só lê e não gasta IA.', foto: { card: 'novelo' }, ir: 'novelos', feito: (f) => f.plantonista },
      { titulo: 'Atenda o aviso', texto: 'Achou algo novo, um cartão aparece no canto da tela. "Ver" leva até a ronda.', foto: { card: 'w-status' } },
      { titulo: 'Passe a bola', texto: 'O Despachante cobra o que falta e destrava os cards. O que ele muda espera a sua aprovação.', foto: { card: 'w-funil' }, ir: 'novelos' },
    ],
    faca: ['Escolha só os espaços que precisam de vigia.'],
    evite: ['O mesmo limite para todas as fases. Proposta e entrega têm tempos diferentes.'],
  },
  /* ---------- criar software com agentes ---------- */
  {
    id: 'primeira-tarefa', frente: 'software', nome: 'A primeira tarefa', quando: 'Você nunca trabalhou com um agente de código.', icone: 'play', busca: 'começar início iniciante primeiro agente instalar preparar projeto github pasta', guia: ['primeira-abertura', 'frota', 'tramapify-dev'], fonte: GITHUB,
    passos: [
      { titulo: 'Prepare um agente', texto: 'O trama acha, instala e abre a conta com você. Um só já basta para começar.', foto: { agentes: ['claude', 'codex', 'cursor'] }, ir: 'agentes', feito: (f) => f.agentes > 0 },
      { titulo: 'Traga o projeto', texto: 'Do GitHub, de uma pasta deste computador ou do zero.', foto: { card: 'dev-arquivos' }, ir: 'projeto', feito: (f) => f.projetos > 0 },
      { titulo: 'Peça uma mudança pequena', texto: 'Um texto, uma cor, um campo. Algo que você consegue conferir olhando a tela.', foto: { card: 'dev-agente' }, ir: 'nova-tarefa', feito: (f) => f.tarefas > 0 },
      { titulo: 'Confira e junte', texto: 'O agente trabalha numa cópia. Nada entra no projeto sem o seu clique.', foto: { card: 'dev-frota' }, ir: 'frota', feito: (f) => f.juntas > 0 },
    ],
    faca: ['Uma mudança por tarefa.', 'Deixe o agente terminar antes de pedir outra coisa na mesma tarefa.'],
    evite: ['Começar por senha, pagamento ou dados de clientes.', '"Refaça o sistema": ninguém consegue conferir uma mudança desse tamanho.'],
  },
  {
    id: 'pedido-claro', frente: 'software', nome: 'Um pedido que o agente entende', quando: 'O agente entrega uma coisa diferente da que você queria.', icone: 'pen', busca: 'prompt pedido escrever pedir modelo errado entendeu explicar', guia: ['frota'], fonte: CLAUDE,
    passos: [
      { titulo: 'Diga onde', texto: 'O nome da tela ou do botão, do jeito que aparece para quem usa.', foto: { card: 'app-navegador' } },
      { titulo: 'Conte o que acontece hoje', texto: 'Escreva o que você vê. Deu erro? Cole a mensagem inteira.', foto: { card: 'dev-qa' } },
      { titulo: 'Diga o que você quer', texto: 'O resultado final. Como fazer é com o agente.', foto: { card: 'note' } },
      { titulo: 'Diga como saber que deu certo', texto: 'Com isso, o agente consegue testar o próprio trabalho antes de entregar.', foto: { card: 'checklist' }, ir: 'modelo' },
    ],
    exemplo: { ruim: 'Arrume a busca de clientes.', bom: [['Onde', 'Tela Clientes, campo de busca.'], ['Hoje', 'Digito "jose" e o José não aparece.'], ['Quero', 'Achar o nome com ou sem acento.'], ['Está certo quando', '"jose" e "José" mostram a mesma pessoa.']] },
    faca: ['Um assunto por pedido.', 'Já corrigiu duas vezes e não ficou bom? Comece outra tarefa, com um pedido melhor.'],
    evite: ['"Melhore a tela": o agente escolhe por você o que é melhor.'],
  },
  {
    id: 'agentes-juntos', frente: 'software', nome: 'Vários agentes sem briga', quando: 'Uma tarefa de cada vez está devagar.', icone: 'users', busca: 'paralelo ao mesmo tempo conflito briga arquivo disputado teia workspace rápido', guia: ['frota-workspace', 'varias-assinaturas', 'frota'], fonte: CLAUDE,
    passos: [
      { titulo: 'Separe por parte do sistema', texto: 'Uma tarefa na tela de clientes, outra no relatório. Cada agente trabalha na cópia dele.', foto: { card: 'dev-raiox' } },
      { titulo: 'Comece duas ou três', texto: 'Cabem até oito de uma vez. Comece só o que você consegue conferir hoje.', foto: { agentes: ['claude', 'codex', 'antigravity'] }, ir: 'nova-tarefa', feito: (f) => f.tarefas > 1 },
      { titulo: 'Acompanhe pela teia', texto: 'O arquivo em que dois agentes mexeram aparece ligado aos dois.', foto: { card: 'dev-agentes' }, ir: 'teia' },
      { titulo: 'Junte uma de cada vez', texto: 'Bateu com outra mudança? O trama não junta e oferece pedir ao agente que acerte as duas.', foto: { card: 'dev-frota' }, ir: 'frota', feito: (f) => f.juntas > 1 },
    ],
    faca: ['Junte primeiro a menor.', 'Use agentes diferentes: cada um gasta o plano dele.'],
    evite: ['Duas tarefas na mesma tela ao mesmo tempo.'],
  },
  {
    id: 'dividir', frente: 'software', nome: 'Uma ideia grande em partes', quando: 'O que você quer é grande demais para um agente só.', icone: 'spark', busca: 'planejar plano dividir ia propostas grande sistema inteiro app novo etapas', guia: ['frota', 'frota-workspace'], fonte: CURSOR,
    passos: [
      { titulo: 'Escreva a ideia inteira', texto: 'Na barra da Frota, conte o que você quer, do jeito que vier.', foto: { card: 'dev-frota' }, ir: 'frota' },
      { titulo: 'Toque em Dividir com a IA', texto: 'A IA do trama propõe as partes, uma para cada agente. Nenhuma começa sozinha.', foto: { card: 'decision' } },
      { titulo: 'Ajuste cada proposta', texto: 'Mude o texto, troque o agente ou dispense a que não faz sentido.', foto: { card: 'note' } },
      { titulo: 'Comece pela base', texto: 'Cada cópia parte do projeto de agora. Junte primeiro a parte de que as outras precisam.', foto: { card: 'group' }, ir: 'teia' },
    ],
    faca: ['Leia o plano antes de começar. Mudar a proposta é mais barato que mudar o código.'],
    evite: ['Começar tudo junto quando uma parte depende da outra.'],
  },
  {
    id: 'conferir', frente: 'software', nome: 'Conferir sem saber programar', quando: 'O agente diz que terminou e você não sabe se ficou bom.', icone: 'check', busca: 'revisar revisão aprovar não sei código parecer testar juntar qualidade certo', guia: ['frota', 'qa-agente'], fonte: CURSOR,
    passos: [
      { titulo: 'Compare com o pedido', texto: 'No Resumo da tarefa ficam o que você pediu e o que o agente respondeu.', foto: { card: 'dev-sessoes' }, ir: 'frota' },
      { titulo: 'Toque em Conferir com a IA', texto: 'Outra IA lê as mudanças e conta, em português simples, o que falta ou sobra.', foto: { card: 'dev-raiox' } },
      { titulo: 'Peça a prova', texto: 'Escreva: "rode os testes e diga o que passou". A resposta vem na mesma tarefa.', foto: { card: 'dev-terminal' } },
      { titulo: 'Ajuste ou junte', texto: 'Não ficou bom, escreva o que mudar. Ficou, toque em Juntar ao projeto.', foto: { card: 'dev-qa' }, feito: (f) => f.juntas > 0 },
    ],
    faca: ['Desconfie de mudança grande para um pedido pequeno.', 'Olhe a lista de arquivos: ela combina com o que você pediu?'],
    evite: ['Juntar só porque o agente disse que está pronto.'],
  },
  {
    id: 'limite', frente: 'software', nome: 'Acabou o limite? Passe adiante', quando: 'O plano de um agente acaba no meio do trabalho.', icone: 'arrow', busca: 'limite cota assinatura plano acabou trocar passar outro agente claude codex cursor antigravity conta', guia: ['varias-assinaturas'],
    passos: [
      { titulo: 'Deixe dois agentes prontos', texto: 'Claude Code e Codex, por exemplo, cada um na sua assinatura.', foto: { agentes: ['claude', 'codex'] }, ir: 'agentes', feito: (f) => f.agentes > 1 },
      { titulo: 'O cartão avisa', texto: 'Quando o limite acaba, a tarefa para e mostra quem pode continuar. O que foi feito fica na cópia.', foto: { card: 'w-medidor' } },
      { titulo: 'Toque em Continuar', texto: 'O outro agente recebe o seu pedido, a última resposta e as mudanças já feitas.', foto: { agentes: ['codex', 'cursor'] }, ir: 'frota' },
      { titulo: 'Confira com calma', texto: 'A conversa do primeiro não vai junto. Veja se nada ficou pela metade.', foto: { card: 'dev-qa' } },
    ],
    faca: ['Guarde o agente do plano maior para as tarefas maiores.'],
    evite: ['Descartar a tarefa porque o limite acabou. O trabalho está lá.'],
  },
];

export const jeito = (id: string): Jeito => JEITOS.find((j) => j.id === id) ?? JEITOS[0];
export const jeitosDe = (f: CaminhoBV) => JEITOS.filter((j) => j.frente === f);

/** O que já foi feito e qual é o próximo. Jeito sem nada para medir não aponta próximo (-1). */
export function andamento(j: Jeito, f: Fatos): { feitos: boolean[]; proximo: number } {
  const feitos = j.passos.map((p) => !!p.feito?.(f));
  return { feitos, proximo: j.passos.some((p) => p.feito) ? feitos.indexOf(false) : -1 };
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const LIGACAO = new Set('a o as os e de do da dos das um uma no na nos nas em para por com que se ao meu minha'.split(' '));
export const palavras = (t: string) => semAcento(t).split(/[^a-z0-9]+/).filter((p) => p.length > 1 && !LIGACAO.has(p));
/** Raiz curta: "atrasado", "atrasos" e "atrasar" contam como a mesma palavra. */
const raizes = (t: string) => new Set(palavras(t).map((p) => p.slice(0, 5)));
/** Até três jeitos, do que mais combina para o que menos combina. */
export function buscarJeitos(q: string): Jeito[] {
  const ps = [...raizes(q)]; if (!ps.length) return [];
  return JEITOS.map((j, i) => {
    const nome = raizes(j.nome), aperto = raizes(j.quando), busca = raizes(j.busca), corpo = raizes(j.passos.map((p) => `${p.titulo} ${p.texto}`).join(' '));
    return { j, i, n: ps.reduce((s, p) => s + (nome.has(p) ? 5 : 0) + (busca.has(p) ? 3 : 0) + (aperto.has(p) ? 3 : 0) + (corpo.has(p) ? 1 : 0), 0) };
  }).filter((x) => x.n > 2).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 3).map((x) => x.j);
}

/** Os tópicos do guia que combinam, para a IA explicar um recurso com o que está escrito lá. */
export function buscarTopicos<T extends { title: string; what: string; steps: string[] }>(q: string, guia: T[]): T[] {
  const ps = [...raizes(q)]; if (!ps.length) return [];
  const lidos = guia.map((t) => ({ t, nome: raizes(t.title), para: raizes(t.what), corpo: raizes(t.steps.join(' ')) }));
  // palavra que está em todo canto ("abrir", "card") pesa pouco: quem decide é a que só aparece em poucos tópicos
  const raro = (p: string) => Math.log(guia.length / Math.max(1, lidos.filter((x) => x.nome.has(p) || x.para.has(p) || x.corpo.has(p)).length));
  return lidos.map(({ t, nome, para, corpo }, i) => ({ t, i, n: ps.reduce((s, p) => s + raro(p) * ((nome.has(p) ? 4 : 0) + (para.has(p) ? 3 : 0) + (corpo.has(p) ? 1 : 0)), 0) }))
    .filter((x) => x.n > 3).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 3).map((x) => x.t);
}

/** O pedido com quatro linhas, para preencher. O exemplo de "Um pedido que o agente entende" usa as mesmas. */
export const LINHAS_PEDIDO = ['Onde', 'Hoje', 'Quero', 'Está certo quando'] as const;
export const MODELO_PEDIDO = LINHAS_PEDIDO.map((l) => `${l}: `).join('\n');
/** O que a pessoa já escreveu fica em cima. */
export const comModelo = (texto: string) => (LINHAS_PEDIDO.every((l) => texto.includes(`${l}:`)) ? texto : texto.trim() ? `${texto.trimEnd()}\n\n${MODELO_PEDIDO}` : MODELO_PEDIDO);

/** O que a IA do trama recebe para explicar um jeito. */
export const paraIA = (j: Jeito) => ({
  nome: j.nome, quando_usar: j.quando, onde_ver: `Ajuda → Jeitos de trabalhar → ${FRENTES.find((f) => f.id === j.frente)!.nome} → ${j.nome}`,
  passos: j.passos.map((p) => `${p.titulo}. ${p.texto}${p.ir ? ` [botão: ${BOTAO[p.ir]}]` : ''}`), faca: j.faca, evite: j.evite, ...(j.fonte ? { fonte: j.fonte.url } : {}),
});
