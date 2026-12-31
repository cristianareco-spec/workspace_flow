/**
 * Modelos de Jornada (0.48): processos comuns, com conteúdo inventado e útil, no mesmo formato da IA (tipo jornada).
 * Cada modelo é um elemento só: a pessoa troca os textos, e o desenho se arruma sozinho.
 */
type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const CAT = 'Processos';
/** Passo: código, papel, texto e o que mais tiver. A fase vem do grupo em que ele está. */
type P = [id: string, papel: string, texto: string, mais?: El];
/** Ligação: "a1 a2" é o caminho principal, "a1 x a2" é recusa ou erro e "a1 ~ a2" é outro caminho; depois, o rótulo. */
type L = [caminho: string, rotulo?: string];
const jornada = (titulo: string, subtitulo: string, papeis: El[], fases: [nome: string, certo: string, passos: P[]][], ligas: L[]): El[] => [{
  tipo: 'jornada', titulo, jornada: {
    subtitulo, papeis, fases: fases.map(([nome, certo], i) => ({ id: `f${i + 1}`, nome, certo })),
    passos: fases.flatMap(([, , ps], i) => ps.map(([id, papel, texto, mais]) => ({ id, fase: `f${i + 1}`, papel, texto, ...mais }))),
    ligacoes: ligas.map(([c, rotulo]) => { const p = c.split(' '), tipo = p[1] === 'x' ? 'erro' : p[1] === '~' ? 'alternativo' : undefined; return { de: p[0], para: p[p.length - 1], ...(tipo ? { tipo } : {}), ...(rotulo ? { rotulo } : {}) }; }),
  },
}];
const erro = { tipo: 'erro' }, fim = { tipo: 'fim' };

export const TEMPLATES_JORNADA: T[] = [
  {
    id: 'j-pedido', cat: CAT, name: 'Jornada do pedido', desc: 'Do pedido à entrega: quem faz o quê em cada fase, com item em falta e volta.',
    els: jornada('Jornada do pedido', 'Da compra na loja até a entrega na casa do cliente', [{ nome: 'Cliente', cor: 'azul' }, { nome: 'Atendimento', detalhe: 'loja', cor: 'laranja' }, { nome: 'Estoque', cor: 'verde' }, { nome: 'Entrega', cor: 'roxo' }], [
      ['Pedir', 'O pedido tem item, endereço e contato.', [['a1', 'Cliente', 'Escolhe os itens e informa o endereço'], ['a2', 'Atendimento', 'Confere os dados e confirma o pagamento'], ['a3', 'Atendimento', 'Pagamento recusado: pede outra forma', erro]]],
      ['Separar', 'A caixa está fechada, conferida e etiquetada.', [['b1', 'Estoque', 'Separa os itens da lista'], ['b2', 'Atendimento', 'Item em falta: oferece troca ou devolução', erro], ['b3', 'Estoque', 'Confere, embala e cola a etiqueta']]],
      ['Entregar', 'O cliente confirmou que recebeu tudo.', [['c1', 'Entrega', 'Coleta a caixa e segue a rota do dia'], ['c2', 'Entrega', 'Ninguém em casa: marca nova data', erro], ['c3', 'Cliente', 'Recebe, confere e confirma', fim]]],
    ], [['a1 a2'], ['a2 x a3', 'recusado'], ['a3 ~ a2', 'nova forma'], ['a2 b1', 'pago'], ['b1 x b2', 'em falta'], ['b2 ~ b1', 'troca aceita'], ['b1 b3'], ['b3 c1'], ['c1 c3'], ['c1 x c2', 'ausente'], ['c2 ~ c1', 'nova data']]),
  },
  {
    id: 'j-admissao', cat: CAT, name: 'Jornada de admissão', desc: 'Da proposta aceita ao fim da primeira semana, com RH, gestor, TI e a pessoa nova.',
    els: jornada('Admissão de uma pessoa', 'Da proposta aceita ao fim da primeira semana', [{ nome: 'Pessoa nova', cor: 'azul' }, { nome: 'RH', cor: 'laranja' }, { nome: 'Gestor', cor: 'verde' }, { nome: 'TI', detalhe: 'contas e equipamentos', cor: 'petroleo' }], [
      ['Combinar', 'A proposta foi aceita por escrito.', [['a1', 'RH', 'Envia a proposta com salário, benefícios e data'], ['a2', 'Pessoa nova', 'Lê e responde por escrito'], ['a3', 'RH', 'Proposta recusada: volta aos finalistas', erro]]],
      ['Preparar', 'Tudo pronto um dia antes do início.', [['b1', 'Pessoa nova', 'Envia os documentos da lista'], ['b2', 'RH', 'Confere os documentos e faz o registro'], ['b3', 'TI', 'Cria as contas e separa o computador'], ['b4', 'Gestor', 'Escolhe quem acompanha a primeira semana']]],
      ['Receber', 'Ela entrou em todos os sistemas no primeiro dia.', [['c1', 'RH', 'Apresenta a empresa e as regras da casa'], ['c2', 'Gestor', 'Apresenta a equipe e o primeiro trabalho']]],
      ['Acompanhar', 'Ela sabe a quem pedir ajuda.', [['d1', 'Gestor', 'Conversa no fim da primeira semana'], ['d2', 'Pessoa nova', 'Conta o que faltou'], ['d3', 'RH', 'Registra os ajustes e encerra', fim]]],
    ], [['a1 a2'], ['a2 x a3', 'recusou'], ['a2 b1', 'aceitou'], ['b1 b2'], ['b2 ~ b1', 'falta algo'], ['b2 b3'], ['b2 b4'], ['b3 c1'], ['b4 c1'], ['c1 c2'], ['c2 d1'], ['d1 d2'], ['d2 d3']]),
  },
  {
    id: 'j-manutencao', cat: CAT, name: 'Jornada de manutenção', desc: 'Do aviso de defeito ao equipamento de volta: operação, planejamento, oficina e almoxarifado.',
    els: jornada('Manutenção de um equipamento', 'Do aviso de defeito à volta ao trabalho', [{ nome: 'Operação', cor: 'azul' }, { nome: 'Planejamento', cor: 'laranja' }, { nome: 'Oficina', cor: 'verde' }, { nome: 'Almoxarifado', cor: 'petroleo' }], [
      ['Avisar', 'O aviso diz qual equipamento e qual defeito.', [['a1', 'Operação', 'Para o equipamento e abre o aviso com foto'], ['a2', 'Planejamento', 'Confere o aviso e define a prioridade'], ['a3', 'Operação', 'Aviso incompleto: completa os dados', erro]]],
      ['Planejar', 'A ordem tem data, equipe e peças.', [['b1', 'Oficina', 'Avalia o defeito no local'], ['b2', 'Planejamento', 'Abre a ordem de serviço com a lista de peças'], ['b3', 'Almoxarifado', 'Separa as peças da ordem'], ['b4', 'Almoxarifado', 'Peça em falta: pede a compra e informa o prazo', erro]]],
      ['Consertar', 'O teste passou e foi registrado.', [['c1', 'Oficina', 'Bloqueia a energia e troca as peças'], ['c2', 'Oficina', 'Testa com o equipamento em carga'], ['c3', 'Oficina', 'Teste reprovado: refaz o ajuste', erro]]],
      ['Devolver', 'A operação aceitou o equipamento.', [['d1', 'Operação', 'Confere e volta a usar'], ['d2', 'Planejamento', 'Encerra a ordem com horas e peças', fim]]],
    ], [['a1 a2'], ['a2 x a3', 'faltam dados'], ['a3 ~ a2'], ['a2 b1'], ['b1 b2'], ['b2 b3'], ['b3 x b4', 'sem estoque'], ['b4 ~ b3', 'chegou'], ['b3 c1'], ['c1 c2'], ['c2 x c3', 'reprovado'], ['c3 ~ c2'], ['c2 d1', 'aprovado'], ['d1 d2']]),
  },
  {
    id: 'j-chamado', cat: CAT, name: 'Jornada do chamado', desc: 'Suporte em dois níveis: o que se resolve na hora, o que sobe e como o cliente fica sabendo.',
    els: jornada('Chamado de suporte', 'Da primeira mensagem à confirmação do cliente', [{ nome: 'Cliente', cor: 'azul' }, { nome: 'Primeiro nível', detalhe: 'atendimento', cor: 'laranja' }, { nome: 'Segundo nível', detalhe: 'especialista', cor: 'roxo' }], [
      ['Entender', 'O chamado tem exemplo e prioridade.', [['a1', 'Cliente', 'Conta o problema e manda um exemplo'], ['a2', 'Primeiro nível', 'Repete o problema e procura na base de respostas']]],
      ['Resolver', 'O problema não acontece mais.', [['b1', 'Primeiro nível', 'Passa a resposta pronta e acompanha'], ['b2', 'Segundo nível', 'Investiga a causa e corrige'], ['b3', 'Primeiro nível', 'Passou do prazo: avisa o cliente e dá nova data', erro]]],
      ['Encerrar', 'O cliente disse que resolveu.', [['c1', 'Cliente', 'Testa e confirma'], ['c2', 'Primeiro nível', 'Guarda a solução na base e encerra', fim]]],
    ], [['a1 a2'], ['a2 b1', 'já conhecido'], ['a2 ~ b2', 'caso novo'], ['b2 x b3', 'atrasou'], ['b3 ~ b2'], ['b1 c1'], ['b2 c1'], ['c1 ~ a2', 'não resolveu'], ['c1 c2', 'resolvido']]),
  },
];
