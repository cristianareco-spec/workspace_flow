/**
 * O que o tramapify. dev inclui: o que já funciona, o que está sendo construído e o que vem do plano trama.
 * Regra: em PRONTO_DEV só entra o que tem tópico no guia (`guia`, conferido em tests/planos-dados-0.41.mjs).
 * Quando uma peça ficar pronta, ela sai de EM_CONSTRUCAO e entra no grupo dela.
 */
import type { IconName } from '../components/icons';
import type { NomeIconeDev } from '../components/plano/iconesDev';

export type ItemDev = { icone: NomeIconeDev; texto: string; nota: string; /** Tópico do guia que mostra a peça funcionando. */ guia?: string; /** Aparece no card resumido, na escolha do plano. */ destaque?: boolean };
export type GrupoDev = { id: string; nome: string; tom: 'agente' | 'codigo' | 'ok'; icone: IconName; itens: ItemDev[] };

export const PRONTO_DEV: GrupoDev[] = [
  { id: 'agentes', nome: 'Os agentes trabalhando', tom: 'agente', icone: 'terminal', itens: [
    { icone: 'terminal', texto: 'Frota de agentes', nota: 'Vários de uma vez, uma tarefa cada.', guia: 'frota', destaque: true },
    { icone: 'chave', texto: 'As suas assinaturas', nota: 'Cinco agentes, cada um na conta dele.', guia: 'varias-assinaturas' },
    { icone: 'automacao', texto: 'Agentes em dia', nota: 'Versão nova, um clique e pronto.', guia: 'agentes-em-dia' },
    { icone: 'pacote', texto: 'Uma cópia para cada tarefa', nota: 'Um não mexe no trabalho do outro.', guia: 'frota' },
    { icone: 'automacao', texto: 'Conserto automático', nota: 'Quebrou um teste, o agente arruma.', guia: 'conserto-automatico', destaque: true },
    { icone: 'cadeado', texto: 'Só entra o que você aprova', nota: 'Comando perigoso também pergunta.', guia: 'frota', destaque: true },
    { icone: 'cadeado-aberto', texto: 'Permissão do seu jeito', nota: 'Cada projeto lembra o que você deixa.', guia: 'permissao-projeto' },
    { icone: 'rede', texto: 'A teia ao vivo', nota: 'Quem mexe em qual arquivo, na hora.', guia: 'frota-workspace', destaque: true },
    { icone: 'recibo', texto: 'Conversa que não se perde', nota: 'Em balões, mesmo fechando o app.', guia: 'conversa-tarefa' },
    { icone: 'auditoria', texto: 'Conversas dos agentes', nota: 'O que cada um fez neste computador.', guia: 'sessoes-agentes' },
  ] },
  { id: 'codigo', nome: 'O código na sua mão', tom: 'codigo', icone: 'doc', itens: [
    { icone: 'automacao', texto: 'Editor de telas', nota: 'Mexa na tela, o código muda junto.', guia: 'editor-telas', destaque: true },
    { icone: 'rede', texto: 'Telas do projeto', nota: 'Importou, cada tela vira um cartão.', guia: 'telas-projeto' },
    { icone: 'debug', texto: 'Debug do sistema', nota: 'Abre cada tela e acha o que quebrou.', guia: 'debug', destaque: true },
    { icone: 'teste', texto: 'Conserto conferido', nota: 'Juntou, e ele vê se o erro sumiu.', guia: 'debug-conserto' },
    { icone: 'pipes', texto: 'Saúde da API', nota: 'Cada chamada conferida, só lendo.', guia: 'debug-api' },
    { icone: 'pacote', texto: 'APK Star', nota: 'Solte um APK e veja o que ele pede.', guia: 'apk-star', destaque: true },
    { icone: 'dev', texto: 'Editor de código', nota: 'Busca, definição e depurador.', guia: 'oficina-codigo', destaque: true },
    { icone: 'terminal', texto: 'Terminal de verdade', nota: 'No quadro, ao lado do plano.', guia: 'terminal' },
    { icone: 'rede', texto: 'Mapa do projeto', nota: 'Telas, APIs, tabelas, total de linhas.', guia: 'modo-dev' },
    { icone: 'pipes', texto: 'O sistema por dentro', nota: 'Da tela ao dado, com arquivo e linha.', guia: 'frota-por-dentro' },
    { icone: 'auditoria', texto: 'Raio-X', nota: 'Pergunte e veja onde está no código.', guia: 'raio-x' },
    { icone: 'teste', texto: 'Relatório de QA', nota: 'Um agente testa e anota o que achou.', guia: 'qa-agente' },
    { icone: 'automacao', texto: 'Edição visual', nota: 'Clique na tela e mude o estilo.', guia: 'edicao-visual' },
  ] },
  { id: 'no-ar', nome: 'Do projeto ao ar', tom: 'ok', icone: 'globe', itens: [
    { icone: 'pipes', texto: 'Conexões da IA', nota: 'Vercel, Supabase e mais, por MCP.', guia: 'conexoes-ia', destaque: true },
    { icone: 'pipes', texto: 'Trazer um projeto', nota: 'Do GitHub, de uma pasta ou do zero.', guia: 'primeira-abertura' },
    { icone: 'pipes', texto: 'GitHub no quadro', nota: 'Os pull requests e como estão.', guia: 'github', destaque: true },
    { icone: 'pacote', texto: 'Ambientes', nota: 'Produção, teste e prévias no ar.', guia: 'ambientes-nuvem', destaque: true },
    { icone: 'recibo', texto: 'Base de dados', nota: 'As tabelas e as linhas do Supabase.', guia: 'base-dados' },
    { icone: 'rede', texto: 'Agentes na nuvem', nota: 'Claude e Codex fora do computador.', guia: 'sessoes-nuvem' },
    { icone: 'chave', texto: 'Chaves no cofre', nota: 'Cifradas, só no seu computador.', guia: 'integracoes' },
  ] },
];

/** Ainda não funciona. Fica separado e com o nome certo: quem assina sabe o que recebe hoje e o que vem. */
export const EM_CONSTRUCAO: ItemDev[] = [
  { icone: 'automacao', texto: 'Editar o app no celular', nota: 'Mude a tela no aparelho, ao vivo.' },
  { icone: 'pacote', texto: 'Usar um APK no trama', nota: 'O app aberto no seu computador.' },
  { icone: 'automacao', texto: 'Conserto pelo GitHub', nota: 'Falhou lá, o erro volta ao agente.' },
  { icone: 'rede', texto: 'Um chefe para a equipe', nota: 'Um divide o trabalho, outro revisa.' },
  { icone: 'cadeado', texto: 'Aprovar vendo a tela', nota: 'O antes e o depois, lado a lado.' },
  { icone: 'pacote', texto: 'Peças prontas no editor', nota: 'Cartões, botões e opções da IA.' },
];

export const DESTAQUES_DEV = PRONTO_DEV.flatMap((g) => g.itens).filter((i) => i.destaque);
