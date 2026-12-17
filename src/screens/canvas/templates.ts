import { buildElements } from '../../ai/tools';
import type { LayoutMode } from '../../ai/autolayout';
import type { TramaEdge, TramaNode } from '../../data/types';

/**
 * Modelos prontos: escritos no mesmo formato das ferramentas da IA (tipo, ref, raia, x_m...),
 * montados por buildElements. Assim o que a IA sabe fazer e o que os modelos fazem é uma coisa só.
 */
type El = Record<string, unknown>;
export type Template = { id: string; name: string; cat: string; desc: string; mode?: LayoutMode; gap?: { x: number; y: number }; els: El[]; links?: El[] };
export const TEMPLATE_CATS = ['Elementos', 'Processos', 'Arquitetura', 'Técnicos', 'Negócios', 'Imóveis'] as const;

const f = (ref: string, text: string, more: El = {}): El => ({ ref, tipo: 'forma', forma: 'round', texto: text, ...more });
const ic = (ref: string, text: string, icone: string, detalhe?: string, more: El = {}): El => f(ref, text, { icone, ...(detalhe ? { detalhe } : {}), ...more });
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo } : {}), ...more });
const room = (nome: string, x: number, y: number, w: number, h: number, piso = 'piso'): El => ({ tipo: 'comodo', nome, x_m: x, y_m: y, largura_m: w, altura_m: h, piso });
/** Abertura numa parede: horizontal (y = linha da parede) ou vertical (x = linha da parede). */
const door = (x: number, y: number, vao: number, rot: 0 | 90 | 180 | 270, kind = 'porta'): El => ({ tipo: 'abertura', tipo_abertura: kind, x_m: x, y_m: y, largura_m: vao, rotacao: rot });
const win = (x: number, wallY: number, vao: number): El => ({ tipo: 'abertura', tipo_abertura: 'janela', x_m: x, y_m: wallY - 0.12, largura_m: vao, rotacao: 0 });
const winV = (wallX: number, y: number, vao: number): El => ({ tipo: 'abertura', tipo_abertura: 'janela', x_m: wallX - 0.12, y_m: y, largura_m: vao, rotacao: 90 });
const furn = (icone: string, x: number, y: number, w: number, h: number, texto = ''): El => ({ tipo: 'forma', forma: 'rect', icone, texto, x_m: x, y_m: y, largura_m: w, altura_m: h, cor: 'branco', tamanho: 's' });

export const TEMPLATES: Template[] = [
  /* ---------- Elementos soltos ---------- */
  { id: 'e-table', cat: 'Elementos', name: 'Tabela (entidade)', desc: 'Campos com chave primária e estrangeira.', els: [{ tipo: 'tabela', titulo: 'clientes', campos: ['id: uuid pk', 'nome: texto', 'email: texto uk', 'criado_em: data'] }] },
  { id: 'e-lanes', cat: 'Elementos', name: 'Raias', desc: 'Faixas por área ou papel para processos.', els: [{ tipo: 'raias', titulo: 'Processo', raias: ['Cliente', 'Atendimento', 'Financeiro'] }] },
  { id: 'e-comp', cat: 'Elementos', name: 'Componente com ícone', desc: 'Serviço, banco, fila… com tecnologia.', els: [ic('a', 'Serviço', 'servidor', 'Node.js')] },
  { id: 'e-room', cat: 'Elementos', name: 'Cômodo', desc: 'Paredes, piso, medidas e área em m².', els: [room('Sala', 0, 0, 4, 3)] },
  { id: 'e-door', cat: 'Elementos', name: 'Porta', desc: 'Porta de giro de 80 cm.', els: [door(0, 0, 0.8, 0)] },
  { id: 'e-door2', cat: 'Elementos', name: 'Porta de correr', desc: 'Vão de 1,60 m.', els: [door(0, 0, 1.6, 0, 'correr')] },
  { id: 'e-window', cat: 'Elementos', name: 'Janela', desc: 'Janela de 1,20 m.', els: [win(0, 0.12, 1.2)] },

  /* ---------- Processos ---------- */
  {
    id: 'p-atend', cat: 'Processos', name: 'Processo com raias', desc: 'Pedido do cliente passando por atendimento e financeiro (BPMN simples).',
    els: [
      { tipo: 'raias', ref: 'R', titulo: 'Atendimento de pedido', raias: ['Cliente', 'Atendimento', 'Financeiro'] },
      f('i', 'Início', { forma: 'pill', cor: 'verde', raia: 'Cliente', largura: 130, altura: 56 }),
      f('a', 'Faz o pedido', { raia: 'Cliente' }),
      f('b', 'Analisa o pedido', { raia: 'Atendimento' }),
      f('d', 'Aprovado?', { forma: 'diamond', cor: 'amarelo', raia: 'Atendimento', largura: 150, altura: 100 }),
      f('c', 'Emite a cobrança', { raia: 'Financeiro' }),
      f('p', 'Confirma o pagamento', { raia: 'Financeiro' }),
      f('n', 'Avisa a recusa', { raia: 'Atendimento' }),
      f('e', 'Recebe o pedido', { raia: 'Cliente' }),
      f('fim', 'Fim', { forma: 'pill', cor: 'rosa', raia: 'Cliente', largura: 130, altura: 56 }),
    ],
    links: [L('i', 'a'), L('a', 'b'), L('b', 'd'), L('d', 'c', 'SIM'), L('d', 'n', 'NÃO'), L('c', 'p'), L('p', 'e'), L('n', 'fim'), L('e', 'fim')],
  },
  {
    id: 'p-compras', cat: 'Processos', name: 'Compras com aprovação', desc: 'Solicitante, compras, aprovador e fornecedor.',
    els: [
      { tipo: 'raias', titulo: 'Processo de compras', raias: ['Solicitante', 'Compras', 'Aprovador', 'Fornecedor'], cor: 'azul' },
      f('i', 'Necessidade', { forma: 'pill', cor: 'verde', raia: 'Solicitante', largura: 140, altura: 56 }),
      f('a', 'Abre requisição', { raia: 'Solicitante' }),
      f('b', 'Cota 3 fornecedores', { raia: 'Compras' }),
      f('c', 'Aprova valor?', { forma: 'diamond', cor: 'amarelo', raia: 'Aprovador', largura: 150, altura: 100 }),
      f('d', 'Emite pedido', { raia: 'Compras' }),
      f('e', 'Entrega e nota fiscal', { raia: 'Fornecedor' }),
      f('g', 'Confere e recebe', { raia: 'Solicitante' }),
    ],
    links: [L('i', 'a'), L('a', 'b'), L('b', 'c'), L('c', 'd', 'SIM'), L('c', 'b', 'NÃO', { tracejada: true }), L('d', 'e'), L('e', 'g')],
  },
  {
    id: 'p-flow', cat: 'Processos', name: 'Fluxograma de decisão', desc: 'Início, passos, decisão sim/não e fim.', mode: 'cima-baixo',
    els: [
      f('i', 'Início', { forma: 'pill', cor: 'verde', largura: 150, altura: 56 }), f('a', 'Recebe a solicitação'), f('d', 'Dados completos?', { forma: 'diamond', cor: 'amarelo', largura: 170, altura: 110 }),
      f('b', 'Pede o que falta', { cor: 'rosa' }), f('c', 'Cadastra no sistema'), f('e', 'Envia confirmação'), f('fim', 'Fim', { forma: 'pill', cor: 'cinza', largura: 150, altura: 56 }),
    ],
    links: [L('i', 'a'), L('a', 'd'), L('d', 'c', 'SIM'), L('d', 'b', 'NÃO'), L('c', 'e'), L('e', 'fim')],
  },

  /* ---------- Arquitetura ---------- */
  {
    id: 'a-web', cat: 'Arquitetura', name: 'Aplicação web', desc: 'Usuário, CDN, API, cache, banco e arquivos.', mode: 'cima-baixo',
    els: [
      ic('u', 'Usuário', 'usuario', undefined, { cor: 'cinza' }), ic('w', 'Aplicação web', 'navegador', 'React'), ic('m', 'App mobile', 'celular', 'Flutter'),
      ic('lb', 'Balanceador / CDN', 'balanceador', 'Cloudflare', { cor: 'laranja' }), ic('api', 'API', 'api', 'Node.js · REST', { cor: 'azul' }),
      ic('auth', 'Autenticação', 'seguranca', 'OAuth 2.0', { cor: 'roxo' }), ic('cache', 'Cache', 'cache', 'Redis', { cor: 'rosa' }),
      ic('db', 'Banco de dados', 'banco', 'PostgreSQL', { cor: 'verde' }), ic('s3', 'Arquivos', 'armazenamento', 'S3', { cor: 'amarelo' }),
    ],
    links: [L('u', 'w'), L('u', 'm'), L('w', 'lb', 'HTTPS'), L('m', 'lb', 'HTTPS'), L('lb', 'api'), L('api', 'auth'), L('api', 'cache'), L('api', 'db', 'SQL'), L('api', 's3')],
  },
  {
    id: 'a-ecom', cat: 'Arquitetura', name: 'E-commerce com filas', desc: 'Microsserviços, pagamentos e eventos.', mode: 'cima-baixo', gap: { x: 50, y: 90 },
    els: [
      ic('c', 'Cliente', 'usuario', undefined, { cor: 'cinza' }), ic('loja', 'Loja virtual', 'loja', 'Next.js'),
      ic('gw', 'API Gateway', 'api', 'Kong', { cor: 'laranja' }),
      ic('cat', 'Catálogo', 'container', 'Serviço', { cor: 'azul' }), ic('ped', 'Pedidos', 'container', 'Serviço', { cor: 'azul' }), ic('pag', 'Pagamentos', 'pagamento', 'Stripe', { cor: 'roxo' }),
      ic('fila', 'Fila de eventos', 'fila', 'RabbitMQ', { cor: 'amarelo' }),
      ic('est', 'Estoque', 'container', 'Serviço', { cor: 'azul' }), ic('not', 'Notificações', 'email', 'E-mail · SMS', { cor: 'rosa' }), ic('ent', 'Logística', 'caminhao', 'Transportadora'),
      ic('dbc', 'Produtos', 'banco', 'MongoDB', { cor: 'verde' }), ic('dbp', 'Pedidos', 'banco', 'PostgreSQL', { cor: 'verde' }),
    ],
    links: [L('c', 'loja'), L('loja', 'gw', 'HTTPS'), L('gw', 'cat'), L('gw', 'ped'), L('gw', 'pag'), L('cat', 'dbc'), L('ped', 'dbp'), L('ped', 'fila', 'PEDIDO CRIADO'), L('pag', 'fila', 'PAGO'),
      L('fila', 'est', 'CONSOME'), L('fila', 'not', 'CONSOME'), L('fila', 'ent', 'CONSOME')],
  },
  {
    id: 'a-data', cat: 'Arquitetura', name: 'Pipeline de dados', desc: 'Fontes, ingestão, processamento, BI e IA.', mode: 'esquerda-direita', gap: { x: 80, y: 70 },
    els: [
      ic('erp', 'ERP', 'planilha', 'Fonte', { cor: 'cinza' }), ic('app', 'App', 'celular', 'Eventos', { cor: 'cinza' }), ic('crm', 'CRM', 'usuarios', 'Fonte', { cor: 'cinza' }),
      ic('k', 'Ingestão', 'evento', 'Kafka', { cor: 'amarelo' }), ic('etl', 'Processamento', 'funcao', 'Spark', { cor: 'azul' }),
      ic('lake', 'Data lake', 'armazenamento', 'S3', { cor: 'verde' }), ic('dw', 'Data warehouse', 'banco', 'BigQuery', { cor: 'verde' }),
      ic('bi', 'Painéis', 'grafico', 'Power BI', { cor: 'roxo' }), ic('ml', 'Modelos de IA', 'ia', 'Previsões', { cor: 'rosa' }),
    ],
    links: [L('erp', 'k'), L('app', 'k'), L('crm', 'k'), L('k', 'etl'), L('etl', 'lake'), L('etl', 'dw'), L('dw', 'bi'), L('lake', 'ml')],
  },

  /* ---------- Técnicos ---------- */
  {
    id: 't-er', cat: 'Técnicos', name: 'Banco de dados (entidades)', desc: 'Tabelas com chaves e relações 1:N.', mode: 'esquerda-direita', gap: { x: 110, y: 60 },
    els: [
      { tipo: 'tabela', ref: 'cli', titulo: 'clientes', campos: ['id: uuid pk', 'nome: texto', 'email: texto uk', 'telefone: texto'] },
      { tipo: 'tabela', ref: 'ped', titulo: 'pedidos', campos: ['id: uuid pk', 'cliente_id: uuid fk', 'status: texto', 'total: decimal', 'criado_em: data'], cor: 'roxo' },
      { tipo: 'tabela', ref: 'it', titulo: 'itens_pedido', campos: ['id: uuid pk', 'pedido_id: uuid fk', 'produto_id: uuid fk', 'qtd: int', 'preco: decimal'], cor: 'amarelo' },
      { tipo: 'tabela', ref: 'pro', titulo: 'produtos', campos: ['id: uuid pk', 'nome: texto', 'sku: texto uk', 'preco: decimal', 'estoque: int'], cor: 'verde' },
      { tipo: 'tabela', ref: 'pag', titulo: 'pagamentos', campos: ['id: uuid pk', 'pedido_id: uuid fk', 'metodo: texto', 'pago_em: data'], cor: 'rosa' },
    ],
    links: [L('cli', 'ped', '1:N'), L('ped', 'it', '1:N'), L('pro', 'it', '1:N'), L('ped', 'pag', '1:N')],
  },
  {
    id: 't-states', cat: 'Técnicos', name: 'Máquina de estados', desc: 'Ciclo de vida de um pedido.', mode: 'esquerda-direita', gap: { x: 90, y: 70 },
    els: [
      f('n', 'Novo', { forma: 'pill', cor: 'cinza', largura: 140, altura: 56 }), f('p', 'Pago', { forma: 'pill', cor: 'azul', largura: 140, altura: 56 }),
      f('s', 'Em separação', { forma: 'pill', cor: 'amarelo', largura: 160, altura: 56 }), f('e', 'Enviado', { forma: 'pill', cor: 'roxo', largura: 140, altura: 56 }),
      f('ok', 'Entregue', { forma: 'pill', cor: 'verde', largura: 140, altura: 56 }), f('x', 'Cancelado', { forma: 'pill', cor: 'rosa', largura: 140, altura: 56 }),
    ],
    links: [L('n', 'p', 'PAGAMENTO OK'), L('p', 's', 'LIBERADO'), L('s', 'e', 'COLETADO'), L('e', 'ok', 'CONFIRMADO'), L('n', 'x', 'EXPIROU', { tracejada: true }), L('p', 'x', 'ESTORNO', { tracejada: true })],
  },
  {
    id: 't-seq', cat: 'Técnicos', name: 'Diagrama de sequência', desc: 'Login: participantes, linhas de vida e mensagens.',
    els: (() => {
      const who = ['Usuário', 'App', 'API', 'Banco'];
      const icons = ['usuario', 'celular', 'api', 'banco'];
      const X = (i: number) => i * 230;
      const out: El[] = who.flatMap((w, i) => [
        { tipo: 'forma', forma: 'rect', ref: `p${i}`, texto: w, icone: icons[i], x: X(i), y: 0, largura: 150, altura: 80, cor: i === 0 ? 'cinza' : 'azul' },
        { tipo: 'seta', pontos: [[X(i) + 75, 88], [X(i) + 75, 520]], ponta_fim: 'nenhuma', estilo_traco: 'tracejado', traco: 'cinza' },
      ]);
      const msgs: [number, number, string, boolean?][] = [[0, 1, '1. Informa e-mail e senha'], [1, 2, '2. POST /login'], [2, 3, '3. Busca usuário'], [3, 2, '4. Dados do usuário', true], [2, 1, '5. Token de acesso', true], [1, 0, '6. Mostra o painel', true]];
      msgs.forEach(([a, b, t, back], k) => out.push({ tipo: 'seta', pontos: [[X(a) + 75, 140 + k * 62], [X(b) + 75, 140 + k * 62]], rotulo: t, ...(back ? { estilo_traco: 'tracejado' } : {}) }));
      return out;
    })(),
  },

  /* ---------- Negócios ---------- */
  {
    id: 'n-org', cat: 'Negócios', name: 'Organograma', desc: 'Diretoria, gerências e equipes.', mode: 'cima-baixo', gap: { x: 40, y: 70 },
    els: [
      ic('ceo', 'Ana Souza', 'usuario', 'Diretora geral', { cor: 'roxo' }),
      ic('op', 'Bruno Lima', 'usuario', 'Operações', { cor: 'azul' }), ic('com', 'Carla Dias', 'usuario', 'Comercial', { cor: 'azul' }), ic('fin', 'Diego Reis', 'usuario', 'Financeiro', { cor: 'azul' }),
      ic('sup', 'Suporte', 'usuarios', '6 pessoas'), ic('log', 'Logística', 'caminhao', '4 pessoas'), ic('ven', 'Vendas', 'usuarios', '8 pessoas'), ic('mkt', 'Marketing', 'grafico', '3 pessoas'), ic('ctb', 'Contabilidade', 'dinheiro', '2 pessoas'),
    ],
    links: [L('ceo', 'op'), L('ceo', 'com'), L('ceo', 'fin'), L('op', 'sup'), L('op', 'log'), L('com', 'ven'), L('com', 'mkt'), L('fin', 'ctb')],
  },
  {
    id: 'n-mind', cat: 'Negócios', name: 'Mapa mental', desc: 'Ideia central com ramos e sub-ramos.', mode: 'radial',
    els: [
      f('c', 'Lançamento do produto', { cor: 'roxo', tamanho: 'l', largura: 220, altura: 90 }),
      f('a', 'Público', { cor: 'azul' }), f('a1', 'Pequenas empresas', { forma: 'pill', largura: 170, altura: 48 }), f('a2', 'Contadores', { forma: 'pill', largura: 150, altura: 48 }),
      f('b', 'Canais', { cor: 'verde' }), f('b1', 'Instagram', { forma: 'pill', largura: 140, altura: 48 }), f('b2', 'Parceiros', { forma: 'pill', largura: 140, altura: 48 }),
      f('d', 'Preço', { cor: 'amarelo' }), f('d1', 'Plano mensal', { forma: 'pill', largura: 150, altura: 48 }),
      f('e', 'Riscos', { cor: 'rosa' }), f('e1', 'Concorrência', { forma: 'pill', largura: 150, altura: 48 }), f('e2', 'Prazo curto', { forma: 'pill', largura: 140, altura: 48 }),
      f('g', 'Equipe', { cor: 'laranja' }), f('g1', 'Treinamento', { forma: 'pill', largura: 150, altura: 48 }),
    ],
    links: [L('c', 'a'), L('a', 'a1'), L('a', 'a2'), L('c', 'b'), L('b', 'b1'), L('b', 'b2'), L('c', 'd'), L('d', 'd1'), L('c', 'e'), L('e', 'e1'), L('e', 'e2'), L('c', 'g'), L('g', 'g1')],
  },
  {
    id: 'n-time', cat: 'Negócios', name: 'Linha do tempo', desc: 'Marcos de um projeto em sequência.', mode: 'linha', gap: { x: 50, y: 60 },
    els: [['JAN', 'Kickoff', 'cinza'], ['FEV', 'Levantamento', 'azul'], ['MAR', 'Configuração', 'azul'], ['ABR', 'Treinamento', 'amarelo'], ['MAI', 'Go-live', 'verde'], ['JUN', 'Operação assistida', 'roxo']]
      .map(([d, t, c], i) => f(`m${i}`, t, { icone: 'calendario', detalhe: d, cor: c, largura: 170, altura: 100 })),
    links: [0, 1, 2, 3, 4].map((i) => L(`m${i}`, `m${i + 1}`)),
  },
  {
    id: 'n-swot', cat: 'Negócios', name: 'Matriz SWOT', desc: 'Forças, fraquezas, oportunidades e ameaças.',
    els: [
      { tipo: 'nota', rotulo: 'FORÇAS', texto: '- Equipe experiente\n- Produto estável', cor: 'verde', x: 0, y: 0, largura: 300, altura: 200 },
      { tipo: 'nota', rotulo: 'FRAQUEZAS', texto: '- Pouca divulgação\n- Processos manuais', cor: 'rosa', x: 320, y: 0, largura: 300, altura: 200 },
      { tipo: 'nota', rotulo: 'OPORTUNIDADES', texto: '- Novo mercado\n- Parcerias', cor: 'azul', x: 0, y: 220, largura: 300, altura: 200 },
      { tipo: 'nota', rotulo: 'AMEAÇAS', texto: '- Concorrente forte\n- Custo do dólar', cor: 'amarelo', x: 320, y: 220, largura: 300, altura: 200 },
    ],
  },

  /* ---------- Imóveis ---------- */
  {
    id: 'i-apto', cat: 'Imóveis', name: 'Apartamento 2 quartos', desc: 'Planta com suíte, medidas, portas, janelas e ficha.',
    els: [
      room('Sala de estar e jantar', 0, 0, 4.6, 4, 'madeira'), room('Cozinha', 0, 4, 2.6, 2.8), room('Área de serviço', 2.6, 4, 2, 2.8),
      room('Suíte', 4.6, 0, 3.4, 3.2, 'madeira'), room('Banho suíte', 8, 0, 2.2, 2), room('Rouparia', 8, 2, 2.2, 1.2), room('Circulação', 4.6, 3.2, 5.6, 1),
      room('Quarto 2', 4.6, 4.2, 3.4, 2.6, 'madeira'), room('Banho social', 8, 4.2, 2.2, 2.6),
      door(0, 1.4, 0.9, 90), door(1, 4, 0.8, 180), door(2.4, 4.8, 0.8, 90, 'correr'), door(5, 2.4, 0.8, 0), door(5, 4.2, 0.8, 180), door(8.4, 4.2, 0.7, 180), door(8, 0.6, 0.7, 90),
      win(1.2, 0, 2), win(5.4, 0, 1.5), win(8.7, 0, 0.8), win(0.6, 6.8, 1.2), win(5.4, 6.8, 1.5), win(8.7, 6.8, 0.8), winV(10.2, 2.2, 0.8),
      furn('sofa', 0.4, 0.3, 2.2, 0.9), furn('mesa', 2.6, 2.2, 1.4, 1.2), furn('cama', 5.3, 0.4, 1.6, 2), furn('cama', 6.8, 4.5, 0.9, 1.9),
      furn('geladeira', 0.15, 5.95, 0.7, 0.7), furn('fogao', 0.95, 6.05, 0.6, 0.6), furn('pia', 1.65, 6.05, 0.8, 0.6),
      furn('chuveiro', 9.25, 0.15, 0.8, 0.8), furn('vaso', 8.15, 1.2, 0.6, 0.6), furn('vaso', 9.45, 5.95, 0.6, 0.7), furn('pia', 8.15, 5.95, 0.8, 0.6),
      { tipo: 'nota', rotulo: 'FICHA DO IMÓVEL', x_m: 11, y_m: 0, largura: 280, altura: 260, cor: 'amarelo', texto: '**Apartamento 2 quartos**\n- Área útil: 69,4 m²\n- 2 quartos (1 suíte)\n- 2 banheiros\n- Cozinha e área de serviço\n- 1 vaga de garagem\n- Andar: 5º · Sol da manhã\n- Condomínio: R$ 650' },
    ],
  },
  {
    id: 'i-casa', cat: 'Imóveis', name: 'Casa térrea com quintal', desc: '3 quartos, garagem, jardim e piscina.',
    els: [
      room('Garagem', 0, 0, 3.2, 5.5, 'nenhum'), room('Sala', 3.2, 0, 5, 4.5, 'madeira'), room('Cozinha', 8.2, 0, 3.8, 3.5), room('Lavanderia', 8.2, 3.5, 3.8, 2),
      room('Circulação', 3.2, 4.5, 5, 1), room('Quarto 3', 0, 5.5, 3.2, 3.2, 'madeira'), room('Quarto 1', 3.2, 5.5, 3.4, 3.2, 'madeira'), room('Banheiro', 6.6, 5.5, 1.8, 3.2), room('Quarto 2', 8.4, 5.5, 3.6, 3.2, 'madeira'),
      room('Jardim', 0, 8.7, 12, 3.3, 'grama'), { ...room('Piscina', 6.8, 9.2, 4.4, 2.3, 'agua'), mostrar_area: true },
      door(5.2, 0, 1, 180), door(3.2, 1.6, 0.8, 90), door(8.2, 1.2, 0.8, 90), door(1, 5.5, 0.8, 180), door(4.2, 5.5, 0.8, 180), door(7, 5.5, 0.7, 180), door(9.2, 5.5, 0.8, 180), door(8.2, 4.3, 0.8, 90),
      { ...door(0.2, -0.2, 2.8, 0, 'correr') }, win(5.6, 8.7, 1.5), win(1, 8.7, 1.2), win(9.4, 8.7, 1.5), win(9.4, 0, 1.4),
      furn('carro', 0.6, 1.2, 2, 3.6), furn('sofa', 3.6, 0.6, 2.2, 0.9), furn('mesa', 5.8, 2.4, 1.6, 1.1), furn('cama', 4, 6, 1.6, 2), furn('cama', 9.4, 6, 1.6, 2), furn('cama', 0.4, 6, 0.9, 1.9),
      furn('fogao', 8.4, 0.2, 0.6, 0.6), furn('geladeira', 11.1, 0.2, 0.7, 0.7), furn('chuveiro', 7.5, 7.7, 0.8, 0.8), furn('arvore', 1, 9.6, 1.2, 1.2), furn('arvore', 3.6, 10.2, 1, 1),
      { tipo: 'nota', rotulo: 'FICHA DO IMÓVEL', x_m: 12.8, y_m: 0, largura: 280, altura: 250, cor: 'amarelo', texto: '**Casa térrea**\n- Terreno: 12 × 12 m (144 m²)\n- Área construída: 104 m²\n- 3 quartos · 1 banheiro\n- Garagem para 1 carro\n- Jardim com piscina\n- Documentação: matrícula em dia' },
    ],
  },
  {
    id: 'i-ficha', cat: 'Imóveis', name: 'Ficha do imóvel', desc: 'Dados principais para anúncio ou vistoria.',
    els: [{ tipo: 'tabela', titulo: 'Ficha do imóvel', cor: 'amarelo', campos: [
      { nome: 'Tipo', tipo: 'Apartamento' }, { nome: 'Endereço', tipo: 'Rua …, nº' }, { nome: 'Área útil', tipo: '69 m²' }, { nome: 'Quartos', tipo: '2 (1 suíte)' }, { nome: 'Banheiros', tipo: '2' },
      { nome: 'Vagas', tipo: '1' }, { nome: 'Andar', tipo: '5º' }, { nome: 'Valor', tipo: 'R$ …' }, { nome: 'Condomínio', tipo: 'R$ …' }, { nome: 'IPTU', tipo: 'R$ … / ano' }], largura: 300 }],
  },
];

/** Monta o modelo na origem (0, 0): nós em coordenadas do quadro e ligações. */
export function buildTemplate(tp: Template): { nodes: TramaNode[]; edges: TramaEdge[] } {
  const r = buildElements([], tp.els, tp.links, { mode: tp.mode, gap: tp.gap, origin: { x: 0, y: 0 } });
  return { nodes: r.created, edges: r.edges };
}
