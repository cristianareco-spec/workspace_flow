// Modelos prontos no app instalado: a estrutura fica, os dados inventados saem.
type El = Record<string, unknown>;
const SO_NOMES = new Set(['funil', 'calendario']);

/**
 * No app instalado o modelo chega com a estrutura e sem dados inventados:
 * fases sem cards, CRM e Notion sem linhas, gráficos sem números. Os textos que explicam cada passo ficam.
 * A Jornada (0.48) também fica: os passos dela são o próprio modelo, sem número nem pessoa inventada.
 * Quem quer começar do zero usa a peça "Jornada", em Elementos, que vem com três passos para trocar.
 */
export function semDadosDeExemplo(els: El[]): El[] {
  return els.map((e0) => {
    const e = { ...e0 };
    if (e.tipo === 'fase_pipe') e.cards_pipe = [];
    if (e.tipo === 'crm' || e.tipo === 'notion') e.linhas = [];
    if (e.tipo === 'widget') {
      for (const k of ['valor', 'valores', 'tendencia', 'itens']) delete e[k];
      if (Array.isArray(e.linhas)) {
        if (SO_NOMES.has(String(e.widget))) e.linhas = (e.linhas as El[]).map((l) => (typeof l === 'string' ? l : { nome: l.nome }));
        else delete e.linhas;
      }
      if (typeof e.detalhe === 'string' && /\d+\s*de\s*\d+/.test(e.detalhe)) delete e.detalhe;
    }
    return e;
  });
}

/**
 * Os elementos de um modelo, do jeito que vão para o quadro. O que foi montado com dados da própria pessoa
 * (o projeto de código dela, a estratégia que ela respondeu) vai inteiro: só o modelo pronto perde os exemplos.
 */
export const elementosDo = (tp: { els: El[]; daPessoa?: true }, comExemplos: boolean): El[] => (comExemplos || tp.daPessoa ? tp.els : semDadosDeExemplo(tp.els));
