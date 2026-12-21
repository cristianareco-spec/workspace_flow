/**
 * Modelos de gestão de projetos (0.17): condomínio, obra, escritório de arquitetura e produto de
 * software. Cada um junta as áreas (cards com acabamento), uma base do Notion de exemplo (troque pela
 * sua no card), indicadores e a rotina em checklist.
 */
type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const CAT = 'Gestão de projetos';
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo } : {}), ...more });
const C = (ref: string, x: number, y: number, titulo: string, texto: string, icone: string, cor: string, more: El = {}): El =>
  ({ tipo: 'card', ref, x, y, largura: 300, altura: 170, titulo, texto, icone, cor, acabamento: 'dividido', ...more });
const N = (ref: string, x: number, y: number, titulo: string, visualizacao: string, colunas: El[], linhas: string[][], more: El = {}): El =>
  ({ tipo: 'notion', ref, x, y, largura: 660, altura: 440, titulo, visualizacao, colunas, linhas, ...more });
const ST = (...o: string[]) => o;

/* ---------- Condomínio ---------- */
const condominio: T = {
  id: 'gp-condominio', cat: CAT, name: 'Gestão de condomínio', desc: 'Manutenção, financeiro, assembleias, portaria e fornecedores, com chamados dos moradores, fundo de reserva e rotina do síndico.',
  els: [
    { tipo: 'hub', ref: 'h', titulo: 'Residencial Jardim das Flores', detalhe: '2 torres · 96 unidades', icone: 'predio', cor: 'azul', x: 0, y: 250 },
    C('m', 300, 0, 'Manutenção', 'Preventiva mensal de elevadores, bombas e portões. Chamados em até 48 h.', 'engrenagem', 'laranja', { situacao: '3 abertos', cor_situacao: 'amarelo' }),
    C('f', 300, 200, 'Financeiro', 'Boletos, inadimplência, fundo de reserva e prestação de contas mensal.', 'dinheiro', 'verde', { situacao: 'Em dia', cor_situacao: 'verde' }),
    C('a', 300, 400, 'Assembleias', 'Pauta, edital com 10 dias, ata e votações registradas.', 'usuarios', 'roxo', { situacao: '12/03', cor_situacao: 'roxo' }),
    C('p', 630, 0, 'Portaria e segurança', 'Controle de acesso, câmeras, ronda e encomendas.', 'cadeado', 'azul'),
    C('v', 630, 200, 'Fornecedores', 'Contratos, seguros, laudos (AVCB, SPDA) e vencimentos.', 'caminhao', 'cinza', { situacao: 'AVCB vence em 40 dias', cor_situacao: 'rosa' }),
    C('c', 630, 400, 'Comunicação com moradores', 'Avisos no grupo de WhatsApp (painel Conversas) e no mural.', 'chat', 'verde'),
    N('ch', 980, 0, 'Chamados dos moradores', 'quadro', [
      { nome: 'Chamado', tipo: 'title' },
      { nome: 'Status', tipo: 'status', opcoes: ['Aberto:red', 'Em andamento:yellow', 'Resolvido:green'] },
      { nome: 'Área', tipo: 'select', opcoes: ['Elétrica:blue', 'Hidráulica:purple', 'Portaria:gray', 'Limpeza:green', 'Áreas comuns:orange'] },
      { nome: 'Unidade', tipo: 'rich_text' },
      { nome: 'Responsável', tipo: 'people' },
      { nome: 'Abertura', tipo: 'date' },
    ], [
      ST('Lâmpada queimada no hall', 'Aberto', 'Elétrica', 'Torre A', 'Marcos Lima', '18/12/2026'),
      ST('Vazamento na garagem G2', 'Em andamento', 'Hidráulica', 'Garagem', 'Hidro Sul', '16/12/2026'),
      ST('Interfone sem áudio', 'Aberto', 'Portaria', '804 B', 'Ana Souza', '17/12/2026'),
      ST('Portão da garagem lento', 'Em andamento', 'Áreas comuns', 'Garagem', 'Portões Max', '15/12/2026'),
      ST('Limpeza da caixa d’água', 'Resolvido', 'Hidráulica', 'Torre A e B', 'Hidro Sul', '02/12/2026'),
      ST('Troca de areia do parquinho', 'Resolvido', 'Áreas comuns', 'Lazer', 'Marcos Lima', '28/11/2026'),
      ST('Barulho após 22 h', 'Aberto', 'Portaria', '302 A', 'Ana Souza', '18/12/2026'),
      ST('Lixeira quebrada', 'Resolvido', 'Limpeza', 'Torre B', 'Equipe limpeza', '10/12/2026'),
    ]),
    { tipo: 'widget', ref: 'in', widget: 'metrica', x: 300, y: 640, titulo: 'Inadimplência', valor: 4.2, unidade: '%', tendencia: '-1,1 pt', valores: [7, 6.4, 5.9, 5.1, 4.8, 4.2], cor: 'verde' },
    { tipo: 'widget', ref: 'fr', widget: 'anel', x: 550, y: 640, titulo: 'Fundo de reserva', valor: 68, maximo: 100, unidade: '%', detalhe: 'R$ 204 mil de 300 mil', cor: 'azul' },
    { tipo: 'widget', ref: 'eq', widget: 'status', x: 800, y: 640, largura: 300, titulo: 'Equipamentos', linhas: [{ nome: 'Elevador A', valor: 'Revisado 05/12', status: 'OK' }, { nome: 'Elevador B', valor: 'Ruído', status: 'Atenção' }, { nome: 'Bombas d’água', valor: 'OK', status: 'OK' }, { nome: 'Gerador', valor: 'Teste vencido', status: 'Alerta' }] },
    { tipo: 'checklist', ref: 'r', x: 1140, y: 480, titulo: 'Rotina do síndico (mês)', completo: true, itens: ['Conferir prestação de contas', 'Vistoria das áreas comuns', 'Ler os chamados abertos há mais de 7 dias', 'Renovar laudos que vencem em 60 dias', 'Aviso do mês no grupo dos moradores'] },
  ],
  links: [
    L('h', 'm'), L('h', 'f'), L('h', 'a'),
    L('m', 'p'), L('f', 'v'), L('a', 'c'),
    L('p', 'ch', 'CHAMADOS', { etiqueta: 'pilula', cor: 'cinza' }),
  ],
};

/* ---------- Obra ---------- */
const etapas = [
  ['e1', 'Projeto e aprovação', 'Projetos, alvará e ART.', 'documento', 'Concluída', 'verde'],
  ['e2', 'Fundação', 'Sondagem, estacas e baldrames.', 'engrenagem', 'Concluída', 'verde'],
  ['e3', 'Estrutura', 'Pilares, vigas e lajes.', 'predio', 'Em andamento', 'amarelo'],
  ['e4', 'Alvenaria e telhado', 'Paredes, contrapiso e cobertura.', 'casa', 'A fazer', 'cinza'],
  ['e5', 'Instalações', 'Elétrica, hidráulica e gás.', 'energia', 'A fazer', 'cinza'],
  ['e6', 'Acabamento', 'Revestimentos, pintura e louças.', 'pincel', 'A fazer', 'cinza'],
  ['e7', 'Entrega', 'Limpeza, vistoria e habite-se.', 'chave', 'A fazer', 'cinza'],
] as const;
const obra: T = {
  id: 'gp-obra', cat: CAT, name: 'Obra do início à entrega', desc: 'As 7 etapas da obra com status, avanço físico, orçado x gasto, diário de obra (Notion) e checklist de concretagem.',
  els: [
    ...etapas.map(([ref, t, txt, ic, st, c], i): El => ({ tipo: 'card', ref, x: i * 270, y: 0, largura: 240, altura: 170, titulo: t, texto: txt, icone: ic === 'pincel' ? 'ideia' : ic, cor: c === 'cinza' ? 'azul' : c, acabamento: 'topo', situacao: st, cor_situacao: c })),
    { tipo: 'widget', ref: 'av', widget: 'anel', x: 0, y: 240, titulo: 'Avanço físico', valor: 46, maximo: 100, unidade: '%', detalhe: 'Previsto: 50%', cor: 'laranja' },
    { tipo: 'widget', ref: 'cu', widget: 'metrica', x: 0, y: 490, titulo: 'Gasto até agora', valor: 412000, unidade: 'R$', tendencia: '+3%', valores: [40, 110, 190, 260, 340, 412], cor: 'laranja' },
    { tipo: 'widget', ref: 'og', widget: 'barras', x: 250, y: 240, largura: 360, altura: 230, titulo: 'Gasto por etapa (R$ mil)', valores: [62, 148, 202, 0, 0, 0, 0], rotulos: ['Proj', 'Fund', 'Estr', 'Alv', 'Inst', 'Acab', 'Entr'], cor: 'laranja' },
    { tipo: 'widget', ref: 'fo', widget: 'status', x: 250, y: 490, largura: 360, titulo: 'Equipes e fornecedores', linhas: [{ nome: 'Concreto usinado', valor: 'Entrega sex 7h', status: 'OK' }, { nome: 'Armação', valor: '2 dias atrasada', status: 'Atenção' }, { nome: 'Esquadrias', valor: 'Pedido não fechado', status: 'Alerta' }, { nome: 'Equipe de alvenaria', valor: 'Começa dia 05', status: 'OK' }] },
    N('di', 650, 240, 'Diário de obra', 'tabela', [
      { nome: 'Atividade', tipo: 'title' },
      { nome: 'Data', tipo: 'date' },
      { nome: 'Etapa', tipo: 'select', opcoes: ['Fundação:brown', 'Estrutura:orange', 'Alvenaria:yellow', 'Instalações:blue'] },
      { nome: 'Clima', tipo: 'select', opcoes: ['Sol:yellow', 'Nublado:gray', 'Chuva:blue'] },
      { nome: 'Equipe', tipo: 'number' },
      { nome: 'Ocorrência', tipo: 'rich_text' },
    ], [
      ST('Concretagem da laje do 2º piso', '18/12/2026', 'Estrutura', 'Sol', '14', 'Sem ocorrências'),
      ST('Armação dos pilares P10 a P18', '17/12/2026', 'Estrutura', 'Nublado', '9', 'Falta de aço CA-50 de 10 mm'),
      ST('Forma da escada', '16/12/2026', 'Estrutura', 'Chuva', '6', 'Trabalho parado 2 h'),
      ST('Impermeabilização dos baldrames', '12/12/2026', 'Fundação', 'Sol', '5', ''),
      ST('Reaterro e compactação', '10/12/2026', 'Fundação', 'Sol', '7', 'Vistoria do engenheiro ok'),
      ST('Recebimento do bloco cerâmico', '09/12/2026', 'Alvenaria', 'Nublado', '3', '12 paletes conferidos'),
    ], { altura: 400 }),
    { tipo: 'checklist', ref: 'ck', x: 1350, y: 240, titulo: 'Antes de concretar', completo: true, itens: ['Formas travadas e niveladas', 'Armação conferida com o projeto', 'Espaçadores e cobrimento', 'Eletrodutos e passagens na laje', 'Corpo de prova agendado', 'Previsão do tempo sem chuva'] },
  ],
  links: etapas.slice(1).map(([ref], i) => L(etapas[i][0], ref)),
};

/* ---------- Arquitetura ---------- */
const fases = [
  ['b', 'Briefing', 'Programa de necessidades, orçamento e visita ao terreno.', 'chat', 'verde'],
  ['ep', 'Estudo preliminar', 'Implantação, volumetria e 2 opções de planta.', 'ideia', 'verde'],
  ['ap', 'Anteprojeto', 'Planta, cortes, fachadas e imagens 3D aprovadas.', 'casa', 'amarelo'],
  ['pf', 'Aprovação na prefeitura', 'Projeto legal, taxas e protocolo.', 'documento', 'azul'],
  ['ex', 'Projeto executivo', 'Detalhamentos, paginação e caderno de especificações.', 'planilha', 'azul'],
  ['co', 'Compatibilização', 'Estrutural, elétrico e hidráulico sem conflitos.', 'integracao', 'roxo'],
] as const;
const arquitetura: T = {
  id: 'gp-arquitetura', cat: CAT, name: 'Projeto de arquitetura (escritório)', desc: 'Fases do briefing à compatibilização, entregáveis por status (Notion), horas por fase e documentos da prefeitura.',
  els: [
    ...fases.map(([ref, t, txt, ic, c], i): El => ({ tipo: 'card', ref, x: (i % 3) * 330, y: Math.floor(i / 3) * 210, largura: 300, altura: 180, titulo: t, texto: txt, icone: ic, cor: c, acabamento: 'sombra' })),
    N('en', 1020, 0, 'Entregáveis — Casa Lima', 'quadro', [
      { nome: 'Entregável', tipo: 'title' },
      { nome: 'Status', tipo: 'status', opcoes: ['A fazer:gray', 'Em desenho:blue', 'Revisão do cliente:purple', 'Aprovado:green'] },
      { nome: 'Fase', tipo: 'select', opcoes: ['Estudo:green', 'Anteprojeto:yellow', 'Legal:blue', 'Executivo:purple'] },
      { nome: 'Responsável', tipo: 'people' },
      { nome: 'Prazo', tipo: 'date' },
    ], [
      ST('Planta de layout — opção B', 'Aprovado', 'Estudo', 'Júlia Reis', '20/11/2026'),
      ST('Imagens 3D da fachada', 'Revisão do cliente', 'Anteprojeto', 'Pedro Alves', '19/12/2026'),
      ST('Cortes AA e BB', 'Em desenho', 'Anteprojeto', 'Júlia Reis', '22/12/2026'),
      ST('Memorial descritivo', 'A fazer', 'Legal', 'Pedro Alves', '10/01/2027'),
      ST('Quadro de áreas', 'Em desenho', 'Legal', 'Júlia Reis', '08/01/2027'),
      ST('Paginação de pisos', 'A fazer', 'Executivo', 'Carla Nunes', '30/01/2027'),
      ST('Detalhe da escada', 'A fazer', 'Executivo', 'Carla Nunes', '05/02/2027'),
    ]),
    { tipo: 'widget', ref: 'hr', widget: 'ranking', x: 0, y: 450, titulo: 'Horas por fase', unidade: 'h', cor: 'roxo', linhas: [{ nome: 'Anteprojeto', valor: '86' }, { nome: 'Estudo preliminar', valor: '54' }, { nome: 'Briefing', valor: '12' }, { nome: 'Aprovação', valor: '8' }] },
    { tipo: 'widget', ref: 'pc', widget: 'anel', x: 330, y: 450, titulo: 'Projeto concluído', valor: 38, maximo: 100, unidade: '%', detalhe: '3 de 8 fases', cor: 'roxo' },
    { tipo: 'checklist', ref: 'dp', x: 600, y: 450, titulo: 'Documentos para a prefeitura', completo: true, itens: ['Matrícula atualizada do imóvel', 'ART/RRT do responsável técnico', 'Planta de situação e implantação', 'Quadro de áreas e taxa de ocupação', 'Comprovante das taxas pagas'] },
  ],
  links: [L('b', 'ep'), L('ep', 'ap'), L('ap', 'pf', undefined, { saida: 'baixo', entrada: 'cima' }), L('pf', 'ex'), L('ex', 'co'), L('ap', 'en', 'ENTREGÁVEIS', { etiqueta: 'pilula', cor: 'roxo' })],
};

/* ---------- Software ---------- */
const software: T = {
  id: 'gp-software', cat: CAT, name: 'Produto de software (sprints)', desc: 'Do descobrimento ao lançamento, com backlog por status (Notion), burndown, velocidade do time e saúde dos serviços.',
  els: [
    { tipo: 'hub', ref: 'h', titulo: 'App de agendamentos', detalhe: 'Sprint 14 · 2 semanas', icone: 'celular', cor: 'roxo', x: 0, y: 250 },
    C('d', 300, 0, 'Descoberta', 'Entrevistas com 8 clientes e mapa de oportunidades.', 'usuarios', 'verde', { situacao: 'Feito', cor_situacao: 'verde' }),
    C('ds', 300, 200, 'Design', 'Fluxo de agendamento e telas no Figma.', 'ideia', 'rosa', { situacao: 'Em revisão', cor_situacao: 'roxo' }),
    C('dv', 300, 400, 'Desenvolvimento', 'API de horários, app e painel do lojista.', 'codigo', 'azul', { situacao: 'Sprint 14', cor_situacao: 'azul' }),
    C('t', 630, 100, 'Testes e qualidade', 'Testes automáticos, beta com 20 lojas e correções.', 'ok', 'amarelo'),
    C('l', 630, 300, 'Lançamento', 'Lojas de apps, página do produto e aviso aos clientes.', 'alvo', 'laranja', { situacao: '15/02', cor_situacao: 'laranja' }),
    N('bk', 980, 0, 'Backlog da sprint', 'quadro', [
      { nome: 'Tarefa', tipo: 'title' },
      { nome: 'Status', tipo: 'status', opcoes: ['Backlog:gray', 'Em progresso:blue', 'Revisão:purple', 'Pronto:green'] },
      { nome: 'Tipo', tipo: 'select', opcoes: ['Feature:blue', 'Bug:red', 'Melhoria:green'] },
      { nome: 'Responsável', tipo: 'people' },
      { nome: 'Pontos', tipo: 'number' },
    ], [
      ST('Escolher horário no calendário', 'Pronto', 'Feature', 'Rafa Costa', '5'),
      ST('Lembrete por WhatsApp 1 h antes', 'Em progresso', 'Feature', 'Lia Prado', '8'),
      ST('Cancelamento pelo link', 'Revisão', 'Feature', 'Rafa Costa', '3'),
      ST('Horário duplicado no fuso', 'Em progresso', 'Bug', 'Davi Rocha', '3'),
      ST('Painel do lojista: agenda do dia', 'Backlog', 'Feature', 'Lia Prado', '8'),
      ST('Carregar agenda mais rápido', 'Backlog', 'Melhoria', 'Davi Rocha', '5'),
      ST('Login com Google', 'Pronto', 'Feature', 'Davi Rocha', '3'),
    ]),
    { tipo: 'widget', ref: 'bd', widget: 'linha', x: 980, y: 480, largura: 330, altura: 180, titulo: 'Burndown (pontos)', unidade: 'pts', tendencia: 'no prazo', valores: [35, 33, 29, 27, 22, 19, 15, 12], rotulos: ['1', '2', '3', '4', '5', '6', '7', '8'], cor: 'roxo' },
    { tipo: 'widget', ref: 've', widget: 'metrica', x: 1330, y: 480, titulo: 'Velocidade', valor: 34, unidade: 'pts', tendencia: '+6', valores: [24, 27, 26, 30, 28, 34], cor: 'azul' },
    { tipo: 'widget', ref: 'sv', widget: 'status', x: 630, y: 500, largura: 320, titulo: 'Serviços', linhas: [{ nome: 'API', valor: '99,9%', status: 'OK' }, { nome: 'App iOS', valor: 'Em revisão na loja', status: 'Atenção' }, { nome: 'Envio de WhatsApp', valor: 'OK', status: 'OK' }, { nome: 'Banco de dados', valor: '62% usado', status: 'OK' }] },
  ],
  links: [L('h', 'd'), L('h', 'ds'), L('h', 'dv'), L('ds', 't'), L('dv', 't'), L('t', 'l'), L('t', 'bk', 'BACKLOG', { etiqueta: 'pilula', cor: 'azul' })],
};

export const TEMPLATES_GESTAO: T[] = [condominio, obra, arquitetura, software];
