// Ferramentas que uma IA usa para trabalhar dentro do Trama.
// As mesmas definições servem ao chat do app (Claude, ChatGPT, Gemini) e ao servidor MCP (Claude Desktop).
// Quem executa é a interface do app (src/ai/tools.ts), que lê e grava os quadros.

const { schema: MAP_SCHEMA, system: MAP_SYSTEM } = require('./map-schema.json');

const COLORS = ['amarelo', 'laranja', 'rosa', 'roxo', 'azul', 'verde', 'cinza', 'branco'];
const SHAPES = ['rect', 'round', 'pill', 'ellipse', 'diamond', 'hexagon', 'parallelogram', 'cylinder', 'document'];
const KINDS = ['etapa', 'decisao', 'marco', 'nota', 'texto', 'forma', 'checklist', 'link', 'fase'];

const where = {
  espaco_id: { type: 'string', description: 'Id do espaço (veja listar_espacos).' },
  etapa_id: { type: 'string', description: 'Opcional: id de uma etapa do mapa principal para trabalhar no workspace interno dela.' },
};

const props = {
  titulo: { type: 'string', description: 'Título (etapa, decisão, marco, checklist, link, fase).' },
  texto: { type: 'string', description: 'Texto de nota, texto livre ou forma. Notas aceitam Markdown simples.' },
  conteudo: { type: 'string', description: 'Conteúdo pronto em Markdown (etapas e marcos): roteiro, passo a passo, falas, exercícios.' },
  fase: { type: 'string', description: 'Id (ou ref, na mesma chamada) da fase onde o elemento fica.' },
  x: { type: 'number', description: 'Posição no quadro, em pixels. Omitida, o app encaixa sozinho.' },
  y: { type: 'number' },
  largura: { type: 'number' },
  altura: { type: 'number' },
  cor: { type: 'string', enum: COLORS },
  forma: { type: 'string', enum: SHAPES, description: 'Para tipo forma: rect, round (cartão), pill (início/fim), ellipse, diamond (decisão), hexagon (preparação), parallelogram (entrada/saída), cylinder (banco de dados), document.' },
  tamanho: { type: 'string', enum: ['s', 'm', 'l', 'xl'], description: 'Tamanho do texto (texto e forma).' },
  traco_a_mao: { type: 'boolean', description: 'Forma com traço de rascunho, feito à mão.' },
  contorno: { type: 'boolean', description: 'Forma só com contorno, sem fundo.' },
  minutos: { type: 'number' },
  responsavel: { type: 'string', description: 'Iniciais ou nome da pessoa.' },
  status: { type: 'string', enum: ['pendente', 'revisao', 'pronta'] },
  data: { type: 'string', description: 'Data do marco, por exemplo 12 JAN.' },
  rotulo: { type: 'string', description: 'Rótulo curto: prazo da fase (ex.: 2 SEMANAS) ou etiqueta da nota (ex.: RISCO).' },
  estado: { type: 'string', enum: ['concluida', 'ativa', 'proxima'], description: 'Situação da fase.' },
  itens: { type: 'array', items: { type: 'object', properties: { texto: { type: 'string' }, feito: { type: 'boolean' } }, required: ['texto'] } },
  url: { type: 'string' },
};

const TOOLS = [
  {
    name: 'listar_espacos',
    description: 'Lista os espaços do Trama (implantações, treinamentos, planejamentos) com id, tipo, fase e quantidade de itens. Também diz o que a pessoa está vendo agora na tela.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'ler_quadro',
    description: 'Lê o quadro de um espaço (ou o workspace de uma etapa): cada elemento com id, tipo, textos, posição, tamanho e fase; e as ligações. Leia antes de editar.',
    input_schema: { type: 'object', properties: { ...where }, required: ['espaco_id'] },
  },
  {
    name: 'criar_espaco',
    description: 'Cria um espaço vazio e devolve o id. Para já criar com o mapa inteiro, use desenhar_mapa.',
    input_schema: { type: 'object', properties: { nome: { type: 'string' }, tipo: { type: 'string', enum: ['Implantação', 'Trilha'] } }, required: ['nome'] },
  },
  {
    name: 'editar_espaco',
    description: 'Renomeia um espaço ou muda a saúde e o andamento.',
    input_schema: { type: 'object', properties: { espaco_id: { type: 'string' }, nome: { type: 'string' }, saude: { type: 'string', enum: ['No prazo', 'Atenção', 'Crítico'] }, andamento: { type: 'number', description: '0 a 100' } }, required: ['espaco_id'] },
  },
  {
    name: 'desenhar_mapa',
    description: `Desenha um mapa completo (fases, etapas com conteúdo pronto, decisões, marcos, notas, checklists e ligações) já organizado no quadro. Os itens entram como rascunho tracejado para a pessoa aplicar ou revisar. Sem espaco_id, cria um espaço novo.\n\n${MAP_SYSTEM}`,
    input_schema: { type: 'object', properties: { espaco_id: { type: 'string' }, tipo: { type: 'string', enum: ['Implantação', 'Trilha'] }, mapa: MAP_SCHEMA }, required: ['mapa'] },
  },
  {
    name: 'criar_elementos',
    description: 'Cria elementos no quadro na hora (sem rascunho) e as ligações entre eles. Use ref para ligar elementos criados na mesma chamada. Sem x/y, o app encaixa ao lado do que existe (ou dentro da fase informada). Para fluxogramas use tipo forma com forma pill (início/fim), round (passo), diamond (decisão).',
    input_schema: {
      type: 'object',
      properties: {
        ...where,
        elementos: { type: 'array', items: { type: 'object', properties: { ref: { type: 'string', description: 'Apelido para usar em ligacoes ou fase.' }, tipo: { type: 'string', enum: KINDS }, ...props }, required: ['tipo'] } },
        ligacoes: { type: 'array', items: { type: 'object', properties: { de: { type: 'string', description: 'Id ou ref de origem.' }, para: { type: 'string' }, rotulo: { type: 'string' }, tracejada: { type: 'boolean' } }, required: ['de', 'para'] } },
      },
      required: ['espaco_id', 'elementos'],
    },
  },
  {
    name: 'editar_elementos',
    description: 'Muda elementos existentes: textos, conteúdo, posição, tamanho, cor, forma, fase, itens de checklist, status. Mande só o que muda.',
    input_schema: {
      type: 'object',
      properties: { ...where, mudancas: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, ...props }, required: ['id'] } } },
      required: ['espaco_id', 'mudancas'],
    },
  },
  {
    name: 'excluir_elementos',
    description: 'Exclui elementos (e as ligações deles) ou só ligações, pelo id. A pessoa pode desfazer no app.',
    input_schema: { type: 'object', properties: { ...where, ids: { type: 'array', items: { type: 'string' } }, ligacoes: { type: 'array', items: { type: 'string' }, description: 'Ids de ligações.' } }, required: ['espaco_id'] },
  },
  {
    name: 'ligar_elementos',
    description: 'Cria ligações (setas) entre elementos existentes.',
    input_schema: {
      type: 'object',
      properties: { ...where, ligacoes: { type: 'array', items: { type: 'object', properties: { de: { type: 'string' }, para: { type: 'string' }, rotulo: { type: 'string' }, tracejada: { type: 'boolean' } }, required: ['de', 'para'] } } },
      required: ['espaco_id', 'ligacoes'],
    },
  },
  {
    name: 'ler_material',
    description: 'Lê o texto de um material do quadro (PDF, documento de texto, nota ou conteúdo de etapa) para usar como base.',
    input_schema: { type: 'object', properties: { ...where, elemento_id: { type: 'string' }, paginas: { type: 'string', description: 'Opcional, para PDF: por exemplo 1-5.' } }, required: ['espaco_id', 'elemento_id'] },
  },
  {
    name: 'capturar_pagina',
    description: 'Abre um endereço da web no navegador do Trama (com os logins que a pessoa já fez nele), tira uma foto da tela e coloca como imagem no quadro. Bom para telas de sistemas em treinamentos.',
    input_schema: { type: 'object', properties: { ...where, url: { type: 'string' }, titulo: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' }, largura_janela: { type: 'number', description: 'Largura da janela em pixels (padrão 1280).' } }, required: ['espaco_id', 'url'] },
  },
  {
    name: 'mostrar_na_tela',
    description: 'Leva a pessoa até um espaço, ao workspace de uma etapa ou a um elemento, para ela ver o que você fez.',
    input_schema: { type: 'object', properties: { ...where, elemento_id: { type: 'string' } }, required: ['espaco_id'] },
  },
];

const CHAT_SYSTEM = `Você é o Claude trabalhando dentro do Trama, um app de desktop em canvas para montar implantações de sistemas, treinamentos e planejamentos. A pessoa conversa com você num painel ao lado do quadro.

Como trabalhar:
- Você tem liberdade para criar, editar, mover e excluir no quadro com as ferramentas. Faça o trabalho, não descreva o que faria. A pessoa pode desfazer qualquer mudança no app.
- Leia o quadro (ler_quadro) antes de editar algo que já existe; use os ids que ele devolve.
- Para um mapa inteiro de implantação, treinamento ou planejamento, use desenhar_mapa (entra como rascunho para revisão). Para ajustes, fluxogramas e anotações, use criar_elementos e editar_elementos, que valem na hora.
- Fluxogramas: formas pill para início e fim, round para passos, diamond para decisões, com ligações rotuladas (Sim / Não). Organize de cima para baixo ou da esquerda para a direita, com espaço de 60 a 100 px entre os elementos.
- Cada etapa pode ter um workspace interno (etapa_id): use para o detalhe da etapa, como roteiro, telas do sistema, exercícios e materiais.
- Conteúdo de etapas deve vir pronto para usar: objetivo, passo a passo, falas sugeridas, exercício e como verificar.
- Escreva em português do Brasil, direto e concreto, sem jargão. Responda curto no chat: diga o que fez e o que a pessoa pode olhar.
- O contexto da tela (espaço aberto, etapa, seleção) vem no começo de cada mensagem da pessoa.`;

module.exports = { TOOLS, CHAT_SYSTEM, COLORS, SHAPES, KINDS };
