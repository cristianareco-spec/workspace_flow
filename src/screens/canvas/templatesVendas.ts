/**
 * Modelos de vendas, criação e dia a dia (0.18): CRM de vendas (funil com valores, gráficos ligados
 * à base e rotina do vendedor), direção de arte (do briefing à aprovação) e painel do meu dia.
 * As bases vêm com exemplos: troque pela sua no próprio card (HubSpot, Pipedrive ou Notion).
 */
type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo } : {}), ...more });
const C = (ref: string, x: number, y: number, titulo: string, texto: string, icone: string, cor: string, more: El = {}): El =>
  ({ tipo: 'card', ref, x, y, largura: 280, altura: 160, titulo, texto, icone, cor, acabamento: 'topo', ...more });
const Q = (ref: string, fonte: El): El => ({ p: 'quadro', conta: ref, ...fonte });

const crm: T = {
  id: 'vd-crm', cat: 'Vendas e CRM', name: 'CRM de vendas', desc: 'Funil com valor por etapa, gráficos ligados à base, ranking de vendedores, follow-ups do dia e hábito de prospecção. Conecte HubSpot, Pipedrive ou Notion no card.',
  els: [
    { tipo: 'crm', ref: 'b', x: 0, y: 0, largura: 880, altura: 500, titulo: 'Funil de vendas', visualizacao: 'quadro', agrupar_por: 'Etapa', colunas: [
      { nome: 'Negócio', tipo: 'title' },
      { nome: 'Etapa', tipo: 'status', opcoes: ['Lead:gray', 'Qualificação:blue', 'Proposta:orange', 'Negociação:purple', 'Ganho:green', 'Perdido:red'] },
      { nome: 'Valor', tipo: 'number' },
      { nome: 'Empresa', tipo: 'rich_text' },
      { nome: 'Responsável', tipo: 'people' },
      { nome: 'Setor', tipo: 'multi_select', opcoes: ['B2B:green', 'SaaS:pink', 'Indústria:blue', 'Varejo:yellow', 'Serviços:purple'] },
      { nome: 'Fechamento', tipo: 'date' },
    ], linhas: [
      ['Plano anual · 40 usuários', 'Proposta', '25.000', 'Metalúrgica Ribeira', 'Ana Souza', 'B2B, Indústria', '20/01/2027'],
      ['Implantação + treinamento', 'Negociação', '48.000', 'Hospital São Lucas', 'Bruno Lima', 'B2B, Serviços', '15/01/2027'],
      ['Migração de sistema', 'Qualificação', '20.000', 'Usina Boa Vista', 'Ana Souza', 'Indústria', '10/02/2027'],
      ['Licenças para 3 lojas', 'Lead', '9.600', 'Rede Bela Casa', 'Carla Dias', 'Varejo', ''],
      ['Consultoria de processos', 'Lead', '14.000', 'Clínica Vida', 'Carla Dias', 'Serviços', ''],
      ['Renovação 2027', 'Ganho', '32.000', 'Construtora Prado', 'Bruno Lima', 'B2B', '05/12/2026'],
      ['Projeto piloto', 'Ganho', '12.500', 'Agro Sul', 'Ana Souza', 'Indústria', '28/11/2026'],
      ['Módulo financeiro', 'Perdido', '18.000', 'Transportes Leal', 'Carla Dias', 'Serviços', '02/12/2026'],
      ['Expansão para filiais', 'Proposta', '56.000', 'Rede Bela Casa', 'Bruno Lima', 'Varejo, B2B', '30/01/2027'],
    ] },
    { tipo: 'widget', ref: 'v', widget: 'metrica', x: 920, y: 0, largura: 240, altura: 150, titulo: 'Valor no funil', unidade: 'R$', cor: 'azul', fonte: Q('b', { metrica: 'somar', campo: 'Valor' }) },
    { tipo: 'widget', ref: 'e', widget: 'rosca', x: 920, y: 170, largura: 340, altura: 230, titulo: 'Negócios por etapa', cor: 'roxo', fonte: Q('b', { metrica: 'contar', agrupar: 'Etapa' }) },
    { tipo: 'widget', ref: 'r', widget: 'ranking', x: 1180, y: 0, largura: 300, altura: 150, titulo: 'Valor por vendedor', unidade: 'R$', cor: 'verde', fonte: Q('b', { metrica: 'somar', campo: 'Valor', agrupar: 'Responsável' }) },
    { tipo: 'widget', ref: 'bs', widget: 'barras', x: 1280, y: 170, largura: 300, altura: 230, titulo: 'Valor por etapa', cor: 'laranja', fonte: Q('b', { metrica: 'somar', campo: 'Valor', agrupar: 'Etapa' }) },
    { tipo: 'widget', ref: 'd', widget: 'dia', x: 920, y: 430, largura: 320, altura: 400, titulo: 'Meu dia de vendas', cor: 'azul' },
    { tipo: 'widget', ref: 'a', widget: 'agenda', x: 1260, y: 430, largura: 320, altura: 400, titulo: 'Follow-ups de hoje', cor: 'azul', linhas: [
      { nome: 'Ligar para Hospital São Lucas', valor: '09:30', status: 'Ligações' }, { nome: 'Enviar proposta · Rede Bela Casa', valor: '11:00', status: 'Propostas' },
      { nome: 'Demonstração · Usina Boa Vista', valor: '14:30', status: 'Reuniões' }, { nome: 'Retorno · Clínica Vida', valor: '16:00', status: 'Ligações' }] },
    { tipo: 'widget', ref: 'h', widget: 'habito', x: 0, y: 540, largura: 340, altura: 170, titulo: 'Prospecção', detalhe: '10 contatos por dia', valor: 34, maximo: 90, valores: [1, 1, 0, 0, 0, 0, 0], cor: 'verde' },
    C('p1', 380, 540, 'Lead', 'Chegou por formulário, indicação ou anúncio. Responder em até 1 hora.', 'usuarios', 'cinza'),
    C('p2', 380, 730, 'Qualificação', 'Tem orçamento, decisão e prazo? Senão, volta para nutrição.', 'alvo', 'azul'),
    C('p3', 690, 540, 'Proposta', 'Proposta enviada com validade de 15 dias e próximo passo marcado.', 'documento', 'laranja'),
    C('p4', 690, 730, 'Negociação e fechamento', 'Ajustes, contrato e passagem para a implantação.', 'ok', 'verde'),
  ],
  links: [L('p1', 'p2'), L('p2', 'p3'), L('p3', 'p4'), L('b', 'v', 'DADOS', { etiqueta: 'pilula', cor: 'cinza', tracejada: true }), L('b', 'e', 'DADOS', { etiqueta: 'pilula', cor: 'cinza', tracejada: true })],
};

const criacao: T = {
  id: 'cr-direcao', cat: 'Vendas e CRM', name: 'Direção de arte e criação', desc: 'Do briefing à aprovação: conceito, referências, peças por status, revisão criativa, entregas no calendário e rotina do time de criação.',
  els: [
    { tipo: 'hub', ref: 'h', titulo: 'Campanha de lançamento', detalhe: 'Direção de arte · 6 semanas', icone: 'ideia', cor: 'rosa', x: 0, y: 260 },
    C('br', 300, 0, 'Briefing', 'Objetivo, público, mensagem principal, verba, prazos e o que não pode faltar.', 'documento', 'azul', { situacao: 'Aprovado', cor_situacao: 'verde', etiquetas: [{ texto: 'Estratégia', cor: 'azul' }] }),
    C('co', 300, 190, 'Conceito criativo', 'A grande ideia em uma frase, tom de voz e território visual.', 'ideia', 'rosa', { situacao: 'Em criação', cor_situacao: 'rosa', etiquetas: [{ texto: 'Criação', cor: 'rosa' }, { texto: 'Redação', cor: 'roxo' }] }),
    C('mo', 300, 380, 'Referências e moodboard', 'Paleta, tipografia, fotografia e exemplos que guiam o time.', 'imagem', 'roxo', { etiquetas: [{ texto: 'Arte', cor: 'laranja' }] }),
    C('kv', 300, 570, 'Key visual', 'A imagem mãe da campanha, de onde saem todas as peças.', 'alvo', 'laranja', { situacao: 'Revisão', cor_situacao: 'amarelo', etiquetas: [{ texto: 'Arte', cor: 'laranja' }] }),
    { tipo: 'notion', ref: 'pc', x: 640, y: 0, largura: 700, altura: 440, titulo: 'Peças da campanha', visualizacao: 'quadro', agrupar_por: 'Status', colunas: [
      { nome: 'Peça', tipo: 'title' },
      { nome: 'Status', tipo: 'status', opcoes: ['Briefing:gray', 'Em criação:pink', 'Revisão:yellow', 'Aprovado:green'] },
      { nome: 'Formato', tipo: 'select', opcoes: ['Vídeo:purple', 'Post:blue', 'Banner:orange', 'E-mail:green', 'Impresso:gray'] },
      { nome: 'Responsável', tipo: 'people' },
      { nome: 'Entrega', tipo: 'date' },
    ], linhas: [
      ['Filme de 30 s', 'Em criação', 'Vídeo', 'Lia Prado', '12/01/2027'], ['Carrossel de lançamento', 'Revisão', 'Post', 'Rafa Costa', '08/01/2027'],
      ['Banner do site', 'Aprovado', 'Banner', 'Rafa Costa', '05/01/2027'], ['E-mail para a base', 'Briefing', 'E-mail', 'Davi Rocha', '14/01/2027'],
      ['Stories com contagem', 'Em criação', 'Post', 'Lia Prado', '10/01/2027'], ['Cartaz de loja', 'Briefing', 'Impresso', 'Davi Rocha', '18/01/2027'],
      ['Teaser de 6 s', 'Aprovado', 'Vídeo', 'Lia Prado', '04/01/2027'],
    ] },
    { tipo: 'checklist', ref: 'rv', x: 1380, y: 0, titulo: 'Revisão criativa (antes de aprovar)', completo: true, itens: ['A peça entrega a mensagem do briefing em 3 segundos', 'Marca aplicada certo: logo, cores e tipografia', 'Texto revisado e sem promessa que não se cumpre', 'Funciona no formato pequeno (celular)', 'Legendas e contraste para acessibilidade', 'Cliente e jurídico aprovaram'] },
    { tipo: 'widget', ref: 'ro', widget: 'rosca', x: 640, y: 470, largura: 340, altura: 230, titulo: 'Peças por status', cor: 'rosa', fonte: Q('pc', { metrica: 'contar', agrupar: 'Status' }) },
    { tipo: 'widget', ref: 'me', widget: 'mes', x: 1000, y: 470, largura: 320, altura: 380, titulo: 'Entregas', cor: 'rosa', linhas: [{ nome: 'Teaser', valor: '04/01/2027' }, { nome: 'Banner do site', valor: '05/01/2027' }, { nome: 'Carrossel', valor: '08/01/2027' }, { nome: 'Filme 30 s', valor: '12/01/2027' }, { nome: 'E-mail', valor: '14/01/2027' }] },
    { tipo: 'widget', ref: 'ag', widget: 'agenda', x: 1380, y: 300, largura: 320, altura: 400, titulo: 'Hoje na criação', cor: 'rosa', linhas: [
      { nome: 'Daily do time', valor: '09:15', status: 'Time' }, { nome: 'Revisão do carrossel', valor: '11:00', status: 'Revisão' }, { nome: 'Apresentar key visual', valor: '15:00', status: 'Cliente' }, { nome: 'Fechar roteiro do filme', valor: '17:00', status: 'Time' }] },
    { tipo: 'widget', ref: 'ps', widget: 'persona', x: 0, y: 470, titulo: 'Camila, 29', detalhe: 'Compra pelo celular, segue marcas com propósito', linhas: [{ nome: 'Objetivo', valor: 'Descobrir novidades que combinam com ela' }, { nome: 'Dor', valor: 'Anúncio genérico que parece igual a todos' }, { nome: 'Canal', valor: 'Instagram, TikTok e e-mail' }], cor: 'rosa' },
  ],
  links: [L('h', 'br'), L('br', 'co'), L('co', 'mo'), L('mo', 'kv'), L('kv', 'pc', 'PEÇAS', { etiqueta: 'pilula', cor: 'rosa' }), L('pc', 'rv', 'REVISÃO', { etiqueta: 'pilula', cor: 'amarelo' })],
};

const meuDia: T = {
  id: 'dd-meudia', cat: 'Vendas e CRM', name: 'Meu dia (tarefas, hábitos e calendário)', desc: 'Painel pessoal: resumo do dia lido do quadro, linha do tempo de tarefas, hábitos da semana e calendário do mês. Tudo clicável.',
  els: [
    { tipo: 'widget', ref: 'd', widget: 'dia', x: 0, y: 0, largura: 320, altura: 400, titulo: 'Meu dia', cor: 'azul' },
    { tipo: 'widget', ref: 'a', widget: 'agenda', x: 350, y: 0, largura: 330, altura: 400, titulo: 'Tarefas e eventos', cor: 'azul', linhas: [
      { nome: 'Diário por 3 minutos', valor: '07:50', status: 'feito' }, { nome: 'Terminar o livro (faltam 64 páginas)', valor: '11:40', status: 'Pessoal' }, { nome: 'Treino', valor: '15:30', status: 'Pessoal' }, { nome: 'Reunião de planejamento', valor: '17:00', status: 'Trabalho' }, { nome: 'Jantar com a família', valor: '19:00', status: 'Casa' }] },
    { tipo: 'widget', ref: 'h1', widget: 'habito', x: 710, y: 0, largura: 340, altura: 170, titulo: 'Meditação', detalhe: 'Diário', valor: 34, maximo: 90, valores: [1, 0, 0, 0, 0, 0, 0], cor: 'azul' },
    { tipo: 'widget', ref: 'h2', widget: 'habito', x: 710, y: 200, largura: 340, altura: 170, titulo: 'Treino', detalhe: '4 vezes por semana', valor: 73, maximo: 90, valores: [1, 1, 0, 0, 0, 0, 0], cor: 'verde' },
    { tipo: 'widget', ref: 'm', widget: 'mes', x: 1080, y: 0, largura: 320, altura: 380, titulo: 'Meditação', maximo: 90, valor: 34, cor: 'azul' },
    C('c1', 0, 440, 'Prioridade da semana', 'Uma coisa que, se feita, deixa a semana ganha.', 'alvo', 'laranja', { situacao: 'Em andamento', cor_situacao: 'laranja', prioridade: 'alta' }),
    C('c2', 310, 440, 'Ideias soltas', 'Anote aqui e organize na sexta.', 'ideia', 'amarelo'),
  ],
};

const operacao: T = {
  id: 'op-painel', cat: 'Vendas e CRM', name: 'Painel de operação do plano', desc: 'Cada frente do plano vira uma placa com o número em cima. A que está abaixo do esperado acende em vermelho e já oferece Criar tarefa. Serve para canais, vendedores, lojas, projetos ou equipamentos.',
  els: [
    { tipo: 'widget', ref: 'p1', widget: 'operacao', x: 0, y: 0, largura: 660, altura: 540, titulo: 'Canais de venda', detalhe: 'Plano comercial / Dezembro', unidade: 'vendas', linhas: [
      { nome: 'Instagram', valor: '42' }, { nome: 'Google', valor: '39' }, { nome: 'Indicação', valor: '44' }, { nome: 'WhatsApp', valor: '37' }, { nome: 'E-mail', valor: '9' }, { nome: 'Site', valor: '41' },
      { nome: 'Eventos', valor: '34' }, { nome: 'Parcerias', valor: '38' }, { nome: 'TikTok', valor: '31' }, { nome: 'YouTube', valor: '36' }, { nome: 'LinkedIn', valor: '40' }, { nome: 'Loja', valor: '45' },
      { nome: 'Revendas', valor: '33' }, { nome: 'Feiras', valor: '35' }, { nome: 'Outbound', valor: '43' }, { nome: 'Marketplace', valor: '38' }], valores: [28, 31, 30, 35, 38, 36, 41, 39, 44, 42, 37, 40] },
    { tipo: 'widget', ref: 'p2', widget: 'operacao', x: 700, y: 0, largura: 560, altura: 540, titulo: 'Projetos em andamento', detalhe: 'Entrega / % concluído', unidade: '%', maximo: 70, linhas: [
      { nome: 'Site novo', valor: '82' }, { nome: 'App', valor: '64' }, { nome: 'Campanha', valor: '75' }, { nome: 'CRM', valor: '28', status: 'Atrasado' }, { nome: 'Treinamento', valor: '90' }, { nome: 'Loja 2', valor: '58' }, { nome: 'Catálogo', valor: '71' }, { nome: 'Automação', valor: '66' }] },
    C('c1', 0, 580, 'Como usar', 'Clique numa placa para ver o número. A vermelha está abaixo do esperado: clique em Criar tarefa e a ação aparece ligada ao painel.', 'ideia', 'amarelo'),
    C('c2', 310, 580, 'Ligue a dados reais', 'Botão direito no painel → Configurar → Dados. Dá para ler uma base do quadro, o CRM, o ClickUp ou uma planilha.', 'alvo', 'azul'),
  ],
};

export const TEMPLATES_VENDAS: T[] = [crm, criacao, meuDia, operacao];
