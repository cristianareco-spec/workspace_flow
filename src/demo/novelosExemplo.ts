/**
 * Exemplo do painel dos Novelos: uma equipe e um dia de trabalho de mentira, só para mostrar as vistas
 * antes do primeiro trabalho de verdade. Nunca é gravado; a tela marca como "Exemplo".
 */
import { contratar, type Novelo, type Trabalho } from '../data/novelos';

export function exemploNovelos(agora = Date.now()): { novelos: Novelo[]; trabalhos: Trabalho[]; espacos: { id: string; name: string }[] } {
  const chefe: Novelo = { ...contratar('despachante', 'ex-chefe', agora - 86_400_000, 'Você'), nome: 'Bolota', funcao: 'Monta o funil de vendas', equipe: ['ex-redator', 'ex-pesquisa'], revisor: 'ex-fiscal' };
  chefe.avatar = { ...chefe.avatar, pelo: 'coral' };
  const redator: Novelo = { ...contratar('corretor', 'ex-redator', agora - 86_400_000, 'Você'), nome: 'Pena' };
  redator.avatar = { ...redator.avatar, pelo: 'azul' };
  const pesquisa: Novelo = { ...contratar('garimpeiro', 'ex-pesquisa', agora - 86_400_000, 'Você'), nome: 'Faro', perm: { ...contratar('garimpeiro', 'x', 0).perm, web: true } };
  pesquisa.avatar = { ...pesquisa.avatar, pelo: 'verde' };
  const fiscal: Novelo = { ...contratar('fiscal', 'ex-fiscal', agora - 86_400_000, 'Você'), nome: 'Lupa' };
  fiscal.avatar = { ...fiscal.avatar, pelo: 'roxo' };
  const limpeza: Novelo = { ...contratar('mestre', 'ex-limpeza', agora - 86_400_000, 'Ana'), nome: 'Vassoura', perm: { ...contratar('mestre', 'y', 0).perm, apagar: 'perguntar' } };
  limpeza.avatar = { ...limpeza.avatar, pelo: 'amarelo' };

  const T = agora - 26 * 60_000;
  const nos = (ids: string[]) => ({ 'ex-vendas': { nos: Object.fromEntries(ids.map((i) => [i, { antes: null, depois: { id: i } }])), setas: {} } }) as unknown as Trabalho['reg'];
  const m = (min: number) => T + min * 60_000;
  const principal: Trabalho = {
    id: 'ex-t1', novelo: chefe.id, espaco: 'ex-vendas', pedido: 'Montar o funil de vendas do trimestre com textos e números', status: 'rodando', inicio: m(0),
    passos: [
      { at: m(0.3), tipo: 'ferramenta', ferramenta: 'mostrar_plano', texto: 'mostrou o plano em 4 itens' },
      { at: m(0.8), tipo: 'ferramenta', ferramenta: 'ler_quadro', texto: 'leu o quadro Vendas' },
      { at: m(1.5), tipo: 'ferramenta', ferramenta: 'passar_para_novelo', texto: 'passou a pesquisa de preços para Faro' },
      { at: m(2), tipo: 'ferramenta', ferramenta: 'passar_para_novelo', texto: 'passou os textos para Pena' },
      { at: m(9), tipo: 'ferramenta', ferramenta: 'criar_elementos', texto: 'criou as 5 fases do funil' },
      { at: m(11), tipo: 'ferramenta', ferramenta: 'ligar_elementos', texto: 'ligou as fases com setas' },
      { at: m(13), tipo: 'revisao', texto: 'Lupa conferiu e pediu o rodapé com a meta' },
      { at: m(15), tipo: 'ferramenta', ferramenta: 'editar_elementos', texto: 'acrescentou a meta no rodapé' },
      { at: m(17), tipo: 'ferramenta', ferramenta: 'marcar_passo', texto: 'marcou o item 3 como feito' },
      { at: m(24), tipo: 'pensou', texto: 'está organizando os cards por valor' },
    ],
    usados: { passos: 10, tokens: 182_000 }, reg: nos(['f1', 'f2', 'f3', 'f4', 'f5', 'rod']),
    plano: [{ texto: 'Ler o quadro de vendas', feito: true }, { texto: 'Pesquisar preços e textos com a equipe', feito: true }, { texto: 'Criar as fases do funil', feito: true }, { texto: 'Organizar os cards por valor', feito: false }, { texto: 'Pedir a conferência do Fiscal', feito: false }],
    motor: 'claude',
  };
  const pesq: Trabalho = {
    id: 'ex-t2', novelo: pesquisa.id, espaco: 'ex-vendas', pedido: 'Pesquisar os preços dos 3 concorrentes', status: 'concluido', inicio: m(1.5), fim: m(7), pai: 'ex-t1',
    passos: [{ at: m(2), tipo: 'ferramenta', ferramenta: 'capturar_pagina', texto: 'abriu a página de preços do concorrente A' }, { at: m(4), tipo: 'ferramenta', ferramenta: 'capturar_pagina', texto: 'abriu a página do concorrente B' }, { at: m(6), tipo: 'pensou', texto: 'comparou os planos' }],
    usados: { passos: 3, tokens: 61_000 }, reg: {}, resposta: 'Preços dos 3 concorrentes na nota "Mercado".', plano: [{ texto: 'Concorrente A', feito: true }, { texto: 'Concorrente B', feito: true }, { texto: 'Concorrente C', feito: false }],
  };
  const texto: Trabalho = {
    id: 'ex-t3', novelo: redator.id, espaco: 'ex-vendas', pedido: 'Escrever o texto de cada fase do funil', status: 'concluido', inicio: m(2), fim: m(10), pai: 'ex-t1',
    passos: [{ at: m(3), tipo: 'pensou', texto: 'leu o tom de voz da marca' }, { at: m(8), tipo: 'ferramenta', ferramenta: 'editar_elementos', texto: 'escreveu os textos das 5 fases' }],
    usados: { passos: 2, tokens: 38_000 }, reg: nos(['f1', 'f2']), resposta: 'Textos prontos nas 5 fases.',
  };
  const conf: Trabalho = {
    id: 'ex-t4', novelo: fiscal.id, espaco: 'ex-vendas', pedido: 'Conferir a entrega de Bolota', status: 'concluido', inicio: m(12), fim: m(13.5), pai: 'ex-t1', fiscal: true,
    passos: [{ at: m(12.5), tipo: 'ferramenta', ferramenta: 'ler_quadro', texto: 'leu o quadro' }], usados: { passos: 1, tokens: 9000 }, reg: {}, resposta: 'AJUSTAR: falta a meta no rodapé.',
  };
  const pede: Trabalho = {
    id: 'ex-t5', novelo: limpeza.id, espaco: 'ex-roadmap', pedido: 'Limpar os cards duplicados do roadmap', status: 'esperando', inicio: agora - 14 * 60_000,
    passos: [{ at: agora - 13 * 60_000, tipo: 'ferramenta', ferramenta: 'ler_quadro', texto: 'leu o roadmap e achou 4 cards repetidos' }, { at: agora - 9 * 60_000, tipo: 'perguntou', ferramenta: 'excluir_elementos', texto: 'quer apagar 4 cards repetidos' }],
    usados: { passos: 2, tokens: 12_000 }, reg: {}, pergunta: { texto: 'Vassoura quer apagar 4 cards repetidos do roadmap. Apagar sempre pede a sua confirmação.', ferramenta: 'excluir_elementos', detalhe: '“Lançamento”, “Lançamento (cópia)”, “Beta”, “Beta (2)”' },
  };
  const ontem: Trabalho = {
    id: 'ex-t6', novelo: chefe.id, espaco: 'ex-roadmap', pedido: 'Organizar o roadmap por trimestre', status: 'revisao', inicio: agora - 5 * 3600_000, fim: agora - 5 * 3600_000 + 7 * 60_000,
    passos: [{ at: agora - 5 * 3600_000 + 60_000, tipo: 'ferramenta', ferramenta: 'organizar', texto: 'organizou 18 cards em 4 colunas' }, { at: agora - 5 * 3600_000 + 3 * 60_000, tipo: 'perguntou', ferramenta: 'editar_espaco', texto: 'quis mudar o andamento do espaço' }, { at: agora - 5 * 3600_000 + 6 * 60_000, tipo: 'ferramenta', ferramenta: 'editar_espaco', texto: 'mudou o andamento para 40%' }],
    usados: { passos: 3, tokens: 41_000 }, reg: { 'ex-roadmap': { nos: { a: { antes: { id: 'a' }, depois: { id: 'a' } }, b: { antes: { id: 'b' }, depois: { id: 'b' } } }, setas: {} } } as unknown as Trabalho['reg'],
    parecer: { ok: true, texto: 'APROVADO: colunas certas e nada sumiu.', por: 'Lupa' },
  };
  const velho: Trabalho = { id: 'ex-t7', novelo: redator.id, espaco: 'ex-roadmap', pedido: 'Revisar os títulos do roadmap', status: 'aprovado', inicio: agora - 3 * 3600_000, fim: agora - 3 * 3600_000 + 4 * 60_000, passos: [{ at: agora - 3 * 3600_000 + 60_000, tipo: 'ferramenta', ferramenta: 'editar_elementos', texto: 'deixou os títulos mais curtos' }], usados: { passos: 1, tokens: 15_000 }, reg: {} };
  return {
    novelos: [chefe, redator, pesquisa, fiscal, limpeza],
    trabalhos: [pede, principal, pesq, texto, conf, velho, ontem],
    espacos: [{ id: 'ex-vendas', name: 'Vendas do trimestre' }, { id: 'ex-roadmap', name: 'Roadmap 2027' }],
  };
}
