import { buildElements } from '../../ai/tools';
import type { LayoutMode } from '../../ai/autolayout';
import type { TramaEdge, TramaNode } from '../../data/types';
import { CROP_INFO } from '../../data/crops';
import { TEMPLATES_3D } from './templates3d';
import { TEMPLATES_DEV, TEMPLATES_HUD } from './templatesDev';
import { TEMPLATES_SOFTWARE } from './templatesSoftware';
import { TEMPLATES_MKT } from './templatesMkt';
import { TEMPLATES_GESTAO } from './templatesGestao';
import { TEMPLATES_AUTO } from './templatesAuto';
import { TEMPLATES_VENDAS } from './templatesVendas';
import { TEMPLATES_PIPES } from './templatesPipes';
import { TEMPLATES_JORNADA } from './templatesJornada';
import { config } from '../../config';
import { desktop } from '../../platform';
import { elementosDo } from './semExemplos';

/**
 * Modelos prontos: escritos no mesmo formato das ferramentas da IA (tipo, ref, raia, x_m...),
 * montados por buildElements. Assim o que a IA sabe fazer e o que os modelos fazem é uma coisa só.
 */
type El = Record<string, unknown>;
export type Template = { id: string; name: string; cat: string; desc: string; mode?: LayoutMode; gap?: { x: number; y: number }; els: El[]; links?: El[]; /** Montado com dados da própria pessoa: os números ficam (ver semExemplos). */ daPessoa?: true };
export const TEMPLATE_CATS = ['Elementos', 'Processos', 'Arquitetura', 'Painéis e IA', 'Técnicos', 'Negócios', 'Imóveis', '3D e orçamento', 'Horta e sítio', 'Dados e TI', 'Energia solar', 'Logística', 'Dev e produto', 'Marketing', 'Gestão de projetos', 'Automações'] as const;

const f = (ref: string, text: string, more: El = {}): El => ({ ref, tipo: 'forma', forma: 'round', texto: text, ...more });
const ic = (ref: string, text: string, icone: string, detalhe?: string, more: El = {}): El => f(ref, text, { icone, ...(detalhe ? { detalhe } : {}), ...more });
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo } : {}), ...more });
const room = (nome: string, x: number, y: number, w: number, h: number, piso = 'piso'): El => ({ tipo: 'comodo', nome, x_m: x, y_m: y, largura_m: w, altura_m: h, piso });
/** Abertura numa parede: horizontal (y = linha da parede) ou vertical (x = linha da parede). */
const door = (x: number, y: number, vao: number, rot: 0 | 90 | 180 | 270, kind = 'porta'): El => ({ tipo: 'abertura', tipo_abertura: kind, x_m: x, y_m: y, largura_m: vao, rotacao: rot });
const win = (x: number, wallY: number, vao: number): El => ({ tipo: 'abertura', tipo_abertura: 'janela', x_m: x, y_m: wallY - 0.12, largura_m: vao, rotacao: 0 });
const winV = (wallX: number, y: number, vao: number): El => ({ tipo: 'abertura', tipo_abertura: 'janela', x_m: wallX - 0.12, y_m: y, largura_m: vao, rotacao: 90 });
const roomF = (nome: string, x: number, y: number, w: number, h: number, piso = 'piso'): El => ({ ...room(nome, x, y, w, h, piso), mobiliado: true });
const furn = (icone: string, x: number, y: number, w: number, h: number, texto = ''): El => ({ tipo: 'forma', forma: 'rect', icone, texto, x_m: x, y_m: y, largura_m: w, altura_m: h, cor: 'branco', tamanho: 's' });

/** Projeto físico: estrutura 3D + premissas + etapas da obra em linha. */
const obra = (est: El, premissas: string, etapas: [string, string, string?][]): El[] => {
  const W = Number(est.largura ?? 340), H = Number(est.altura ?? 330);
  return [
  { tipo: 'estrutura', ref: 'E', x: 0, y: 0, ...est },
  { tipo: 'nota', acabamento: 'dobra', x: W + 40, y: 0, largura: 300, altura: 330, rotulo: 'PREMISSAS', cor: 'amarelo', texto: premissas },
  ...etapas.map(([t, txt, sit], i): El => ({ tipo: 'card', acabamento: 'dividido', ref: 'c' + i, x: i * 330, y: H + 70, titulo: t, texto: txt, icone: 'engrenagem', etiquetas: [{ texto: `Semana ${i + 1}`, cor: 'azul' }], ...(sit ? { situacao: sit, cor_situacao: sit === 'Concluído' ? 'verde' : 'laranja' } : {}) })),
  ];
};
/** Projeto de casa com premissas e as etapas da obra ao lado. */
const projetoCasa = (titulo: string, casa: El, etapas: [string, string][]): El[] => [
  { tipo: 'casa', ref: 'E', x: 0, y: 0, titulo, casa },
  { tipo: 'nota', acabamento: 'dobra', x: 420, y: 0, largura: 300, altura: 360, rotulo: 'PREMISSAS', cor: 'amarelo', texto: '- Preço de referência, em reais. Troque pelo do seu fornecedor em Orçamento.\n- Terreno plano e solo firme.\n- Não entram projeto, taxas, terreno e móveis.\n- Mude uma parede e o total muda junto.\n- Obra de verdade pede engenheiro ou arquiteto.' },
  ...etapas.map(([t, txt], i): El => ({ tipo: 'card', acabamento: 'dividido', ref: 'c' + i, x: i * 330, y: 430, titulo: t, texto: txt, icone: 'engrenagem', etiquetas: [{ texto: `Etapa ${i + 1}`, cor: 'azul' }] })),
];
/** Canteiro solto no quadro (planta do catálogo, formato e medidas em cm). */
const bed = (ref: string, x: number, y: number, planta: string, formato = 'canteiro', more: El = {}): El => ({ tipo: 'canteiro', ref, x, y, planta, formato, ...more });
/** Vaso redondo com o volume pedido (litros): diâmetro = altura. */
const potL = (L: number) => { const d = Math.ceil(Math.cbrt((4 * L * 1000) / Math.PI)); return { largura_cm: d, altura_cm: d }; };
const hoje = () => new Date().toISOString().slice(0, 10);
const diasAtras = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const CROP_DAYS = Object.fromEntries(Object.entries(CROP_INFO).map(([k, c]) => [k, c.ciclo[0]]));
/** Legumes para espaço pequeno: nome e caixa mínima (cm). */
const SMALL: [string, string][] = [['rabanete', 'Rabanete'], ['alface', 'Alface'], ['espinafre', 'Espinafre'], ['rucula', 'Rúcula'], ['cebolinha', 'Cebolinha'], ['tomatecereja', 'Tomate-cereja'], ['pimenta', 'Pimenta'], ['vagem', 'Vagem'], ['ervilha', 'Ervilha'], ['beterraba', 'Beterraba'], ['cenoura', 'Cenoura'], ['acelga', 'Acelga'], ['couve', 'Couve'], ['morango', 'Morango'], ['abobrinha', 'Abobrinha'], ['pepino', 'Pepino']];
const SMALL_INFO = (k: string) => { const c = (CROP_INFO as Record<string, { ciclo: [number, number]; caixa: [number, number] }>)[k]; return c ? `${c.ciclo[0]}–${c.ciclo[1]} dias · caixa ${c.caixa[0]} × ${c.caixa[1]} cm` : ''; };
const obraLinks = (n: number): El[] => [L('E', 'c0', 'OBRA', { formato: 'curva', pontos_nas_pontas: true }), ...Array.from({ length: n - 1 }, (_, i) => L('c' + i, 'c' + (i + 1), undefined, { formato: 'suave' }))];

export const TEMPLATES: Template[] = [
  /* ---------- Elementos soltos ---------- */
  { id: 'e-table', cat: 'Elementos', name: 'Tabela (entidade)', desc: 'Campos com chave primária e estrangeira.', els: [{ tipo: 'tabela', titulo: 'clientes', campos: ['id: uuid pk', 'nome: texto', 'email: texto uk', 'criado_em: data'] }] },
  { id: 'e-lanes', cat: 'Elementos', name: 'Raias', desc: 'Faixas por área ou papel para processos.', els: [{ tipo: 'raias', titulo: 'Processo', raias: ['Cliente', 'Atendimento', 'Financeiro'] }] },
  { id: 'e-jornada', cat: 'Elementos', name: 'Jornada', desc: 'Papéis nas raias, fases nas colunas e setas que se arrumam.', els: [{ tipo: 'jornada', titulo: 'Nova jornada', jornada: { papeis: ['Quem pede', 'Quem faz', 'Quem confere'], fases: ['Começo', 'Meio', 'Fim'], passos: [{ id: 'p1', fase: 'Começo', papel: 'Quem pede', texto: 'Primeiro passo' }, { id: 'p2', fase: 'Meio', papel: 'Quem faz', texto: 'O que acontece no meio' }, { id: 'p3', fase: 'Fim', papel: 'Quem confere', texto: 'Como termina', tipo: 'fim' }] } }] },
  { id: 'e-comp', cat: 'Elementos', name: 'Componente com ícone', desc: 'Serviço, banco, fila… com tecnologia.', els: [ic('a', 'Serviço', 'servidor', 'Node.js')] },
  { id: 'e-room', cat: 'Elementos', name: 'Cômodo', desc: 'Paredes, piso, medidas e área em m².', els: [room('Sala', 0, 0, 4, 3)] },
  { id: 'e-door', cat: 'Elementos', name: 'Porta', desc: 'Porta de giro de 80 cm.', els: [door(0, 0, 0.8, 0)] },
  { id: 'e-door2', cat: 'Elementos', name: 'Porta de correr', desc: 'Vão de 1,60 m.', els: [door(0, 0, 1.6, 0, 'correr')] },
  { id: 'e-window', cat: 'Elementos', name: 'Janela', desc: 'Janela de 1,20 m.', els: [win(0, 0.12, 1.2)] },
  { id: 'e-card', cat: 'Elementos', name: 'Card de projeto', desc: 'Etiquetas, pessoas, prioridade e situação.', els: [{ tipo: 'card', titulo: 'Redesenho do onboarding', texto: 'Novo fluxo de boas-vindas com tour guiado.', icone: 'alvo', etiquetas: [{ texto: 'UX', cor: 'roxo' }, { texto: 'Q3', cor: 'azul' }], pessoas: ['Ana Lima', 'Bruno Reis'], prioridade: 'alta', situacao: 'Em andamento', cor_situacao: 'laranja', comentarios: 4 }] },
  { id: 'e-hub', cat: 'Elementos', name: 'Hub (fonte central)', desc: 'Centro de onde nascem cards e ligações.', els: [{ tipo: 'hub', titulo: 'Agente de IA', detalhe: 'Orquestrador', icone: 'robo', cor: 'acento', formato_hub: 'circulo' }] },
  { id: 'e-app', cat: 'Elementos', name: 'Janela de app', desc: 'E-mail, planilha, documento, chat, kanban…', els: [{ tipo: 'app', app: 'planilha', conteudo: 'Região;*Receita;Meta\nSul;120;100\nNorte;*95;110\nLeste;140;120' }] },
  { id: 'e-group', cat: 'Elementos', name: 'Grupo de serviços', desc: 'Linhas ligáveis uma a uma.', els: [{ tipo: 'grupo', titulo: 'Pagamentos', icone: 'pagamento', cor: 'roxo', linhas: ['checkout-api | 120 ms', 'billing | 45 ms', 'fraude | 80 ms'] }] },
  { id: 'e-pin', cat: 'Elementos', name: 'Dispositivo (pin)', desc: 'Luz, clima, câmera… liga e desliga.', els: [{ tipo: 'pin', titulo: 'Luz da sala', categoria: 'luz', ligado: true }] },
  { id: 'e-gauge', cat: 'Elementos', name: 'Widget medidor', desc: 'Gauge com mínimo e máximo.', els: [{ tipo: 'widget', widget: 'medidor' }] },
  { id: 'e-build', cat: 'Elementos', name: 'Estrutura 3D com orçamento', desc: 'Estufa, cobertura, tenda, galpão ou usina solar.', els: [{ tipo: 'estrutura', estrutura: 'estufa' }] },
  { id: 'e-metric', cat: 'Elementos', name: 'Widget métrica', desc: 'Número grande com tendência.', els: [{ tipo: 'widget', widget: 'metrica' }] },

  /* ---------- Processos ---------- */
  ...TEMPLATES_JORNADA,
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

  /* ---------- Painéis e IA ---------- */
  {
    id: 'd-agent', cat: 'Painéis e IA', name: 'Agente de IA orquestrando apps', desc: 'Hub central ligado a e-mail, planilha, documento, chat e quadro.',
    els: [
      { ref: 'H', tipo: 'hub', titulo: 'Agente de IA', detalhe: 'Orquestra tarefas', icone: 'robo', cor: 'acento', formato_hub: 'circulo', x: 620, y: 300, largura: 160, altura: 180 },
      { ref: 'E', tipo: 'app', app: 'email', titulo: 'Caixa de entrada', x: 0, y: 0, largura: 340, altura: 240, conteudo: 'De: Marina Costa\nPara: Equipe comercial\nAssunto: Previsão do 3º trimestre\n\nOi, pessoal! Fechei a previsão com base no pipeline atual. Destaque para a região Sul, que já passou da meta.' },
      { ref: 'P', tipo: 'app', app: 'planilha', titulo: 'Previsao_Q3.xlsx', x: 0, y: 320, largura: 380, altura: 230, conteudo: 'Região;*Receita;Meta;Var.\nSul;*1,2 mi;1,0 mi;+20%\nSudeste;2,4 mi;2,5 mi;-4%\nNorte;0,6 mi;0,7 mi;-14%\nNordeste;0,9 mi;0,8 mi;+12%' },
      { ref: 'D', tipo: 'app', app: 'documento', titulo: 'Plano_Estrategico.docx', x: 20, y: 630, largura: 340, altura: 240, conteudo: '# Plano estratégico\nResumo gerado a partir da planilha e do e-mail:\n- **Sul** acima da meta: ampliar equipe\n- **Norte** abaixo: revisar preço\n- Próxima revisão em 15 dias' },
      { ref: 'K', tipo: 'app', app: 'kanban', titulo: 'Quadro do time', x: 1000, y: 0, largura: 420, altura: 250, conteudo: '## A fazer\n- Revisar preço Norte [Vendas]\n- Contratar 2 SDRs [RH]\n## Fazendo\n- Campanha Sul [Marketing]\n## Feito\n- Previsão Q3' },
      { ref: 'C', tipo: 'app', app: 'chat', titulo: '#time-comercial', x: 1040, y: 330, largura: 340, altura: 240, conteudo: 'Marina: Subi a previsão nova\nAgente: Resumi no plano e criei as tarefas no quadro\nBruno: Perfeito, vou revisar o Norte' },
      { ref: 'T', tipo: 'app', app: 'painel', titulo: 'Indicadores', x: 1040, y: 640, largura: 360, altura: 200, conteudo: 'Receita: R$ 5,1 mi (+8%)\nClientes: 3.420 (+4%)\nChurn: 2,1% (-0,3%)' },
      { tipo: 'nota', acabamento: 'vidro', rotulo: 'COMO FUNCIONA', x: 520, y: 660, largura: 380, altura: 110, cor: 'roxo', texto: 'O agente lê o **e-mail** e a **planilha**, escreve o **plano**, cria tarefas no **quadro**, avisa o **chat** e atualiza os **indicadores**.' },
    ],
    links: [
      L('E', 'H', 'lê', { formato: 'curva', pontos_nas_pontas: true, cor: 'azul' }),
      L('P', 'H', 'analisa', { formato: 'curva', pontos_nas_pontas: true, cor: 'verde' }),
      L('H', 'D', 'escreve', { formato: 'curva', pontos_nas_pontas: true, cor: 'roxo', animada: true }),
      L('H', 'K', 'cria tarefas', { formato: 'curva', pontos_nas_pontas: true, cor: 'laranja', animada: true }),
      L('H', 'C', 'avisa', { formato: 'curva', pontos_nas_pontas: true, cor: 'rosa' }),
      L('H', 'T', 'atualiza', { formato: 'curva', pontos_nas_pontas: true, cor: 'acento' }),
    ],
  },
  {
    id: 'd-proj', cat: 'Painéis e IA', name: 'Mapa de projeto (cards)', desc: 'Projeto central com frentes, etiquetas, pessoas e prioridades.',
    els: [
      { ref: 'P', tipo: 'card', titulo: 'Lançamento do app 2.0', texto: 'Nova versão com onboarding guiado, pagamentos e painel.', icone: 'alvo', escuro: true, etiquetas: [{ texto: 'Produto', cor: 'roxo' }, { texto: 'Q3', cor: 'azul' }], pessoas: ['Ana Lima', 'Bruno Reis', 'Carla Dias'], situacao: 'Em andamento', cor_situacao: 'laranja', prioridade: 'alta', comentarios: 12, anexos_qtd: 3, x: 420, y: 0, largura: 320 },
      { ref: 'A', cor: 'rosa', tipo: 'card', acabamento: 'dividido', titulo: 'Pesquisa com clientes', texto: '15 entrevistas e mapa de dores.', icone: 'usuarios', etiquetas: [{ texto: 'UX', cor: 'rosa' }], pessoas: ['Ana Lima'], situacao: 'Concluída', cor_situacao: 'verde', prioridade: 'media', comentarios: 5, x: 0, y: 330 },
      { ref: 'B', cor: 'azul', tipo: 'card', acabamento: 'dividido', titulo: 'Pagamentos com Pix', texto: 'Integração com o gateway e conciliação.', icone: 'pagamento', etiquetas: [{ texto: 'Backend', cor: 'azul' }, { texto: 'Risco', cor: 'laranja' }], pessoas: ['Bruno Reis', 'Diego Melo'], situacao: 'Em revisão', cor_situacao: 'amarelo', prioridade: 'alta', comentarios: 8, anexos_qtd: 2, x: 430, y: 330 },
      { ref: 'C', cor: 'verde', tipo: 'card', acabamento: 'dividido', titulo: 'Painel de indicadores', texto: 'Receita, ativação e churn em tempo real.', icone: 'grafico', etiquetas: [{ texto: 'Dados', cor: 'verde' }], pessoas: ['Carla Dias'], situacao: 'A fazer', cor_situacao: 'cinza', prioridade: 'baixa', comentarios: 1, x: 860, y: 330 },
      { ref: 'B1', tipo: 'card', titulo: 'Webhook de confirmação', icone: 'api', etiquetas: [{ texto: 'API', cor: 'azul' }], pessoas: ['Diego Melo'], situacao: 'Fazendo', cor_situacao: 'laranja', x: 260, y: 640 },
      { ref: 'B2', cor: 'rosa', tipo: 'card', acabamento: 'brilho', titulo: 'Testes de fraude', icone: 'seguranca', etiquetas: [{ texto: 'Segurança', cor: 'rosa' }], pessoas: ['Bruno Reis'], situacao: 'A fazer', cor_situacao: 'cinza', x: 600, y: 640 },
    ],
    links: [
      L('P', 'A', undefined, { formato: 'curva', pontos_nas_pontas: true }), L('P', 'B', undefined, { formato: 'curva', pontos_nas_pontas: true }), L('P', 'C', undefined, { formato: 'curva', pontos_nas_pontas: true }),
      L('B', 'B1', undefined, { formato: 'cotovelo', cor: 'azul' }), L('B', 'B2', undefined, { formato: 'cotovelo', cor: 'rosa', tracejada: true }),
    ],
  },
  {
    id: 'd-obs', cat: 'Painéis e IA', name: 'Observabilidade de serviços', desc: 'Grupos de serviços, roteador central, tráfego colorido e alertas.',
    els: [
      { ref: 'F', tipo: 'grupo', titulo: 'Frontend', icone: 'navegador', cor: 'azul', x: 0, y: 40, linhas: [{ nome: 'web-app', detalhe: 'React · 3 pods' }, { nome: 'mobile-bff', detalhe: 'Node · 2 pods' }, { nome: 'admin', detalhe: 'Next · 1 pod' }] },
      { ref: 'G', tipo: 'hub', titulo: 'API Gateway', detalhe: '12,4 mil req/s', icone: 'balanceador', cor: 'acento', formato_hub: 'hexagono', x: 400, y: 60, largura: 150, altura: 170 },
      { ref: 'S', tipo: 'grupo', titulo: 'Serviços', icone: 'servidor', cor: 'roxo', x: 760, y: 0, linhas: [{ nome: 'auth-service', detalhe: '42 ms' }, { nome: 'checkout-api', detalhe: '980 ms', cor: 'rosa' }, { nome: 'search', detalhe: '310 ms', cor: 'amarelo' }, { nome: 'catalog', detalhe: '64 ms' }] },
      { ref: 'D', tipo: 'grupo', titulo: 'Dados', icone: 'banco', cor: 'verde', x: 1240, y: 20, linhas: [{ nome: 'postgres', detalhe: 'primário', icone: 'banco' }, { nome: 'redis', detalhe: 'cache', icone: 'cache' }, { nome: 'kafka', detalhe: 'eventos', icone: 'fila' }] },
      { tipo: 'widget', widget: 'metrica', titulo: 'Alertas', valor: 52, tendencia: '+8%', valores: [12, 18, 15, 22, 30, 26, 41, 52], icone: 'alerta', cor: 'rosa', x: 0, y: 340 },
      { tipo: 'widget', widget: 'linha', titulo: 'Latência p95', valores: [120, 140, 135, 210, 380, 520, 410], rotulos: ['10h', '11h', '12h', '13h', '14h', '15h', '16h'], unidade: 'ms', tendencia: '+34%', cor: 'laranja', x: 260, y: 340 },
      { tipo: 'widget', widget: 'barras', titulo: 'Vazão', valores: [42, 68, 55, 80, 61, 92], rotulos: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], unidade: 'mil req', cor: 'roxo', x: 600, y: 340 },
      { tipo: 'widget', widget: 'status', titulo: 'Saúde dos serviços', linhas: [{ nome: 'checkout-api', status: 'Alerta', valor: '980 ms' }, { nome: 'search', status: 'Aviso', valor: '310 ms' }, { nome: 'auth-service', status: 'OK', valor: '42 ms' }, { nome: 'postgres', status: 'OK', valor: '8 ms' }], x: 940, y: 340 },
    ],
    links: [
      L('F#1', 'G', 'HTTPS', { cor: 'azul', formato: 'curva', animada: true }), L('F#2', 'G', undefined, { cor: 'azul', formato: 'curva' }), L('F#3', 'G', undefined, { cor: 'cinza', formato: 'curva', tracejada: true }),
      L('G', 'S#1', 'gRPC', { cor: 'verde', formato: 'curva' }), L('G', 'S#2', '980 ms', { cor: 'rosa', formato: 'curva', animada: true, espessura: 2 }), L('G', 'S#3', undefined, { cor: 'amarelo', formato: 'curva' }), L('G', 'S#4', undefined, { cor: 'verde', formato: 'curva' }),
      L('S#1', 'D#2', undefined, { cor: 'roxo', formato: 'curva' }), L('S#2', 'D#1', 'SQL', { cor: 'roxo', formato: 'curva' }), L('S#2', 'D#3', 'publica', { cor: 'laranja', formato: 'curva', pontilhada: true, animada: true }), L('S#4', 'D#1', undefined, { cor: 'roxo', formato: 'curva' }),
    ],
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
      { tipo: 'nota', acabamento: 'dividido', rotulo: 'FORÇAS', texto: '- Equipe experiente\n- Produto estável', cor: 'verde', x: 0, y: 0, largura: 300, altura: 200 },
      { tipo: 'nota', acabamento: 'dividido', rotulo: 'FRAQUEZAS', texto: '- Pouca divulgação\n- Processos manuais', cor: 'rosa', x: 320, y: 0, largura: 300, altura: 200 },
      { tipo: 'nota', acabamento: 'dividido', rotulo: 'OPORTUNIDADES', texto: '- Novo mercado\n- Parcerias', cor: 'azul', x: 0, y: 220, largura: 300, altura: 200 },
      { tipo: 'nota', acabamento: 'dividido', rotulo: 'AMEAÇAS', texto: '- Concorrente forte\n- Custo do dólar', cor: 'amarelo', x: 320, y: 220, largura: 300, altura: 200 },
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
      { tipo: 'nota', acabamento: 'dividido', rotulo: 'FICHA DO IMÓVEL', x_m: 11, y_m: 0, largura: 280, altura: 260, cor: 'amarelo', texto: '**Apartamento 2 quartos**\n- Área útil: 69,4 m²\n- 2 quartos (1 suíte)\n- 2 banheiros\n- Cozinha e área de serviço\n- 1 vaga de garagem\n- Andar: 5º · Sol da manhã\n- Condomínio: R$ 650' },
    ],
  },
  {
    id: 'i-penthouse', cat: 'Imóveis', name: 'Penthouse humanizado (vista de cima)', desc: 'Planta com móveis vistos de cima, piso de madeira, varanda e medidas em cada cômodo.',
    els: [
      roomF('Varanda', 0, 0, 16, 2.4, 'madeira'),
      roomF('Cozinha', 0, 2.4, 4.4, 5.6, 'porcelanato'), roomF('Sala de estar', 4.4, 2.4, 11.6, 5.6, 'madeira'),
      roomF('Quarto 2', 0, 8, 4.4, 4.2, 'madeira'), roomF('Jantar', 4.4, 8, 5.6, 4.2, 'madeira'), roomF('Suíte master', 10, 8, 6, 5, 'madeira'),
      roomF('Banho 2', 0, 12.2, 2.4, 2.6, 'marmore'), roomF('Lavabo', 2.4, 12.2, 2, 2.6, 'marmore'), roomF('Hall de entrada', 4.4, 12.2, 2.2, 6.8, 'porcelanato'),
      roomF('Escritório', 6.6, 12.2, 3.4, 6.8, 'madeira'), roomF('Closet', 10, 13, 3, 6, 'madeira'), roomF('Banho da suíte', 13, 13, 3, 6, 'marmore'),
      roomF('Área de serviço', 0, 14.8, 4.4, 4.2, 'porcelanato'),
      { ...door(4.4, 18.9, 1.1, 0, 'porta-dupla') }, door(4.6, 12.2, 0.9, 180), door(10, 9.6, 0.9, 90), door(10.6, 13, 0.8, 180), door(13, 14.2, 0.8, 90),
      door(4.4, 9.4, 0.9, 90), door(1, 12.2, 0.8, 180), door(2.8, 12.2, 0.8, 180), door(6.6, 13.4, 0.9, 90), door(2, 14.8, 0.8, 0), door(4.4, 4.2, 0.9, 90),
      { ...door(5.5, 2.4, 3.2, 0, 'correr') }, { ...door(11.5, 2.4, 3.2, 0, 'correr') },
      winV(16, 9.2, 2.4), winV(16, 3.4, 3), winV(0, 9.2, 2), winV(0, 3.6, 1.6), win(7.4, 19, 1.6), win(1.4, 19, 1.4),
      { tipo: 'nota', acabamento: 'dividido', rotulo: 'PENTHOUSE · 1:100', x_m: 17, y_m: 0, largura: 300, altura: 250, cor: 'amarelo', texto: '**Penthouse moderno**\n- Área: 304 m²\n- Suíte master com closet e banho\n- Estar com varanda corrida\n- Escritório e quarto 2\n- Clique num cômodo › Estilo › Móveis para ligar ou desligar' },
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
      { tipo: 'nota', acabamento: 'dividido', rotulo: 'FICHA DO IMÓVEL', x_m: 12.8, y_m: 0, largura: 280, altura: 250, cor: 'amarelo', texto: '**Casa térrea**\n- Terreno: 12 × 12 m (144 m²)\n- Área construída: 104 m²\n- 3 quartos · 1 banheiro\n- Garagem para 1 carro\n- Jardim com piscina\n- Documentação: matrícula em dia' },
    ],
  },
  {
    id: 'i-smart', cat: 'Imóveis', name: 'Casa inteligente', desc: 'Planta com dispositivos, paredes coloridas e painel de controle. Abra a vista 3D (Shift+3).',
    els: [
      { ...room('Sala', 0, 0, 5, 4, 'madeira'), paredes: 'solida', cor_parede: 'roxo' }, { ...room('Cozinha', 5, 0, 3.4, 4, 'porcelanato'), paredes: 'solida', cor_parede: 'roxo' },
      { ...room('Quarto', 0, 4, 4, 3.4, 'carpete'), paredes: 'solida', cor_parede: 'roxo' }, { ...room('Banho', 4, 4, 2, 3.4, 'marmore'), paredes: 'solida', cor_parede: 'roxo' },
      { ...room('Escritório', 6, 4, 2.4, 3.4, 'madeira'), paredes: 'vidro' },
      door(2, 0, 1, 180), door(1.2, 4, 0.8, 0), door(4.6, 4, 0.7, 0), door(6.6, 4, 0.8, 0), door(5, 1.2, 1.2, 90, 'correr'),
      win(1, 0, 1.6), win(6, 0, 1.4), win(1, 7.4, 1.4), winV(8.4, 5, 1.2),
      furn('sofa', 0.4, 2.8, 2.4, 0.9), furn('tv', 0.6, 0.2, 1.6, 0.3), furn('mesa', 3.4, 1.2, 1.2, 1.2), furn('fogao', 5.3, 3.2, 0.6, 0.6), furn('geladeira', 7.6, 0.2, 0.7, 0.7), furn('pia', 6.2, 3.3, 0.9, 0.6),
      furn('cama', 1, 5.1, 1.6, 2), furn('chuveiro', 5.1, 6.5, 0.8, 0.8), furn('vaso', 4.2, 6.6, 0.6, 0.6), furn('mesa', 6.6, 6.2, 1.4, 0.8),
      { tipo: 'pin', titulo: 'Luz da sala', categoria: 'luz', ligado: true, x_m: 1.4, y_m: 1.5 },
      { tipo: 'pin', titulo: 'Ar-condicionado', categoria: 'clima', ligado: true, situacao: '22 °C', x_m: 0.3, y_m: 1.4 },
      { tipo: 'pin', titulo: 'Câmera da entrada', categoria: 'seguranca', ligado: true, x_m: 2.9, y_m: 0.2 },
      { tipo: 'pin', titulo: 'Robô aspirador', categoria: 'limpeza', ligado: true, x_m: 3.6, y_m: 3 },
      { tipo: 'pin', titulo: 'Luz da cozinha', categoria: 'luz', ligado: false, x_m: 5.9, y_m: 1.3 },
      { tipo: 'pin', titulo: 'Tomada inteligente', categoria: 'energia', ligado: true, x_m: 7.9, y_m: 3.6 },
      { tipo: 'pin', titulo: 'Luz do quarto', categoria: 'luz', ligado: true, x_m: 2.6, y_m: 5.2 },
      { tipo: 'pin', titulo: 'Fechadura', categoria: 'seguranca', ligado: true, x_m: 2.1, y_m: 3.2 },
      { tipo: 'pin', titulo: 'Aquecedor', categoria: 'agua', ligado: false, x_m: 5.2, y_m: 4.4 },
      { tipo: 'pin', titulo: 'Wi-Fi', categoria: 'rede', ligado: true, x_m: 7.1, y_m: 4.6 },
      { tipo: 'widget', widget: 'interruptor', titulo: 'Limpeza', detalhe: 'Robô aspirador', ligado: true, cor: 'roxo', x_m: 9.2, y_m: 0 },
      { tipo: 'widget', widget: 'nivel', titulo: 'Iluminação', valor: 64, unidade: '%', cor: 'amarelo', x_m: 9.2, y_m: 2.1 },
      { tipo: 'widget', widget: 'medidor', titulo: 'Clima', valor: 22, minimo: 16, maximo: 30, unidade: '°C', detalhe: 'Resfriando', icone: 'clima', cor: 'azul', x_m: 9.2, y_m: 4.5 },
      { tipo: 'widget', widget: 'linha', titulo: 'Energia hoje', valores: [3.2, 4.1, 3.8, 5.2, 4.6, 6.1, 5.4], rotulos: ['6h', '9h', '12h', '15h', '18h', '21h', '0h'], unidade: 'kWh', tendencia: '-6%', cor: 'verde', x_m: 0, y_m: 8 },
    ],
  },
  {
    id: 'i-ficha', cat: 'Imóveis', name: 'Ficha do imóvel', desc: 'Dados principais para anúncio ou vistoria.',
    els: [{ tipo: 'tabela', titulo: 'Ficha do imóvel', cor: 'amarelo', campos: [
      { nome: 'Tipo', tipo: 'Apartamento' }, { nome: 'Endereço', tipo: 'Rua …, nº' }, { nome: 'Área útil', tipo: '69 m²' }, { nome: 'Quartos', tipo: '2 (1 suíte)' }, { nome: 'Banheiros', tipo: '2' },
      { nome: 'Vagas', tipo: '1' }, { nome: 'Andar', tipo: '5º' }, { nome: 'Valor', tipo: 'R$ …' }, { nome: 'Condomínio', tipo: 'R$ …' }, { nome: 'IPTU', tipo: 'R$ … / ano' }], largura: 300 }],
  },

  /* ---------- 3D e orçamento ---------- */
  {
    id: 'casa-tres', cat: '3D e orçamento', name: 'Projeto de casa com 3 quartos', desc: 'Planta editável, 3D e custo peça por peça. Suíte, varanda e garagem.',
    els: projetoCasa('Casa de 3 quartos', { modelo_casa: 'tres' }, [['Fundação e estrutura', 'Baldrame, sapatas, pilares e vigas.'], ['Paredes e telhado', 'Blocos, madeiramento e telhas.'], ['Instalações', 'Elétrica, água e esgoto antes do reboco.'], ['Acabamento', 'Reboco, pisos, portas, janelas e pintura.']]),
    links: obraLinks(4),
  },
  {
    id: 'casa-sobrado', cat: '3D e orçamento', name: 'Projeto de sobrado', desc: 'Dois andares com escada, planta editável, 3D e custo peça por peça.',
    els: projetoCasa('Sobrado de 3 quartos', { modelo_casa: 'sobrado' }, [['Fundação e térreo', 'Baldrame, sapatas, pilares e paredes de baixo.'], ['Laje e escada', 'Laje entre os andares e a escada.'], ['Andar de cima', 'Paredes, vigas e telhado.'], ['Acabamento', 'Reboco, pisos, portas, janelas e pintura.']]),
    links: obraLinks(4),
  },
  {
    id: 'b-estufa', cat: '3D e orçamento', name: 'Estufa de tomates', desc: 'Estufa em arco 8 × 24 m com filme, gotejo e luzes. Orçamento peça a peça.',
    els: obra({ estrutura: 'estufa', titulo: 'Estufa de tomates', largura_m: 8, comprimento_m: 24, telhado: 'arco', cultura: 'tomate', fileiras: 5, irrigacao: true, luminarias: 8 },
      '- Preços de referência em reais (ajuste no estúdio > Orçamento).\n- Filme agrícola 150 µm com aditivo UV.\n- Gotejo com uma linha por fileira.\n- Mão de obra por m² de área coberta.\n- Cotação do dólar e do euro editável.',
      [['Terreno e fundação', 'Nivelar, marcar e concretar as bases dos pilares.', 'Concluído'], ['Estrutura', 'Montar os arcos de tubo galvanizado e as terças.', 'Em andamento'], ['Cobertura e laterais', 'Esticar o filme e fixar com perfil e mola.'], ['Irrigação e plantio', 'Linhas de gotejo, timer e transplante das mudas.']]),
    links: obraLinks(4),
  },
  {
    id: 'b-vidro', cat: '3D e orçamento', name: 'Cobertura de vidro com ferro', desc: 'Área gourmet com metalon 50 × 100 preto e vidro laminado.',
    els: obra({ estrutura: 'cobertura', titulo: 'Cobertura de vidro', largura_m: 5, comprimento_m: 7, perfil: 'metalon-50x100', cor_estrutura: 'preto', cobertura: 'vidro-laminado', piso_estrutura: 'deck', luminarias: 4 },
      '- Vidro laminado 8 mm (4+4) por segurança em cobertura.\n- Ferro metalon 50 × 100 com pintura esmalte preto.\n- Caimento de 10% para a calha.\n- Troque para policarbonato e compare o preço.',
      [['Medição e projeto', 'Confirmar medidas e o caimento.'], ['Serralheria', 'Cortar, soldar e pintar a estrutura.'], ['Vidros', 'Instalar o vidro laminado com vedação.'], ['Acabamento', 'Calha, luzes e limpeza.']]),
    links: obraLinks(4),
  },
  {
    id: 'b-solar', cat: '3D e orçamento', name: 'Usina solar no solo', desc: '40 placas de 550 W em mesas de alumínio sobre brita.',
    els: obra({ estrutura: 'solar', titulo: 'Usina solar 22 kWp', largura_m: 22, comprimento_m: 12, placas: 40, potencia_w: 550 },
      '- 40 placas × 550 W = 22 kWp.\n- Inversor dimensionado pela potência.\n- Mesas de alumínio inclinadas a 20°.\n- Confira a irradiação do local (CRESESB) antes de fechar.',
      [['Projeto e homologação', 'Projeto elétrico e pedido na distribuidora.'], ['Fundação das mesas', 'Estacas e nivelamento.'], ['Montagem', 'Mesas, placas, cabos e string box.'], ['Inversor e vistoria', 'Ligação, testes e troca do medidor.']]),
    links: obraLinks(4),
  },
  {
    id: 'b-tenda', cat: '3D e orçamento', name: 'Tenda para evento', desc: 'Tenda 10 × 20 m de lona com estrutura de alumínio e luzes.',
    els: obra({ estrutura: 'tenda', titulo: 'Tenda do evento', largura_m: 10, comprimento_m: 20, luminarias: 12 },
      '- Lona PVC 500 g/m² branca.\n- Estrutura de alumínio desmontável.\n- Piso de grama (sem tablado).\n- Mude a moeda para cotar fornecedores de fora.',
      [['Montagem da estrutura', 'Pórticos e travamento.'], ['Lona e laterais', 'Esticar e amarrar.'], ['Elétrica e luz', 'Luminárias e quadro provisório.'], ['Desmontagem', 'Depois do evento.']]),
    links: obraLinks(4),
  },
  {
    id: 'b-galpao', cat: '3D e orçamento', name: 'Galpão com placas solares', desc: 'Galpão 15 × 25 m com telha térmica e 24 placas no telhado.',
    els: obra({ estrutura: 'galpao', titulo: 'Galpão logístico' },
      '- Estrutura metálica em metalon 50 × 100.\n- Telha térmica no telhado e telha metálica nas laterais.\n- 24 placas de 550 W no telhado (13,2 kWp).\n- Piso de concreto.',
      [['Fundação', 'Sapatas e piso de concreto.'], ['Estrutura metálica', 'Pórticos, terças e contraventamento.'], ['Fechamentos', 'Telhas do telhado e laterais.'], ['Energia solar', 'Placas, inversor e ligação.']]),
    links: obraLinks(4),
  },
  /* ---------- Horta e sítio ---------- */
  {
    id: 'hs-horta-urbana', cat: 'Horta e sítio', name: 'Horta urbana 2,4 × 2,4 m', desc: 'Canteiro de folhas, tomate com manjericão, pepino na treliça, calhas de morango, torre de ervas, vasos, composteira e barril.',
    els: [
      { tipo: 'estrutura', ref: 'H', x: 0, y: 0, estrutura: 'horta', titulo: 'Horta urbana 2,4 × 2,4 m', largura_m: 2.4, comprimento_m: 2.4, canteiros: ['alface', 'tomate', 'pepino'], largura_canteiro_m: 0.6, trelica: 'auto', calhas_morango: true, torre_ervas: true, vasos: 2, composteira: true, barril_chuva: true, irrigacao: true },
      { tipo: 'tabela', ref: 'T', x: 380, y: 0, titulo: 'Colheita por temporada', cor: 'verde', largura: 280, campos: [
        { nome: 'Folhas (canteiro de salada)', tipo: '15+ cabeças' }, { nome: 'Tomate (com manjericão)', tipo: '25+ frutos' }, { nome: 'Pimentão e berinjela (vasos)', tipo: '20+ frutos' },
        { nome: 'Pepino e vagem (treliça)', tipo: '15+ frutos' }, { nome: 'Morango (calhas)', tipo: '3+ litros' }, { nome: 'Ervas (torre)', tipo: 'maços o ano todo' }] },
      { tipo: 'nota', acabamento: 'dobra', x: 380, y: 230, largura: 280, altura: 150, cor: 'amarelo', rotulo: 'DICAS', texto: '- Tagetes nas bordas afastam pragas.\n- Treliça no lado sul para não sombrear.\n- Composteira e barril ficam fora da área de plantio.\n- Gotejo economiza água do barril.' },
      bed('b1', 0, 400, 'alface', 'canteiro', { largura_cm: 60, comprimento_cm: 180, plantio: diasAtras(20) }),
      bed('b2', 320, 400, 'morango', 'calha', { largura_cm: 100, plantio: diasAtras(40) }),
      bed('b3', 640, 400, 'manjericao', 'torre', { plantio: diasAtras(25) }),
    ],
    links: [L('H', 'T', 'RENDE', { formato: 'curva' })],
  },
  {
    id: 'hs-horta-familiar', cat: 'Horta e sítio', name: 'Horta familiar com 6 canteiros', desc: 'Canteiros elevados de 1,2 m com folhas, raízes, frutos e trepadeiras em arco.',
    els: [
      { tipo: 'estrutura', ref: 'H', x: 0, y: 0, estrutura: 'horta', titulo: 'Horta familiar', largura_m: 7, comprimento_m: 5.5, canteiros: ['alface', 'cenoura', 'tomate', 'abobora', 'beterraba', 'ervilha'], largura_canteiro_m: 1.2, trelica: 'auto', composteira: true, barril_chuva: true, torre_ervas: true, irrigacao: true },
      bed('c1', 380, 0, 'cenoura', 'canteiro', { largura_cm: 120, comprimento_cm: 240, plantio: diasAtras(30) }),
      bed('c2', 700, 0, 'abobora', 'trelica', { largura_cm: 120, comprimento_cm: 240, plantio: diasAtras(45) }),
      { tipo: 'nota', acabamento: 'contorno', x: 380, y: 400, largura: 620, altura: 120, cor: 'verde', rotulo: 'ROTAÇÃO', texto: 'Troque as famílias de canteiro a cada ciclo: folhas → frutos → raízes → leguminosas (ervilha, vagem). As leguminosas devolvem nitrogênio ao solo.' },
    ],
  },
  {
    id: 'hs-sitio', cat: 'Horta e sítio', name: 'Sítio autossuficiente', desc: 'As estruturas essenciais e o que circula entre elas: água, comida, adubo, energia e reparos.',
    els: [
      ic('casa', 'Casa principal', 'casa', 'Cozinha, despensa e família', { x: 520, y: 330, cor: 'amarelo' }),
      ic('chuva', 'Captação de chuva', 'agua', '2 tanques IBC · 2.000 L', { x: 120, y: 120, cor: 'azul' }),
      ic('horta', 'Horta em canteiros', 'arvore', 'Folhas, raízes e frutos', { x: 120, y: 420, cor: 'verde' }),
      ic('estufa', 'Estufa', 'termometro', 'Mudas e colheita no frio', { x: 120, y: 700, cor: 'verde' }),
      ic('med', 'Horta medicinal', 'vaso', 'Hortelã, manjericão, orégano', { x: 420, y: 700, cor: 'verde' }),
      ic('gal', 'Galinheiro', 'ok', '6 aves · ≈ 34 ovos/semana', { x: 920, y: 120, cor: 'laranja' }),
      ic('comp', 'Composteira', 'arvore', '3 baias: fresco, curtindo, pronto', { x: 520, y: 40, cor: 'laranja' }),
      ic('lenha', 'Lenheiro', 'energia', 'Lenha seca e coberta', { x: 920, y: 420, cor: 'cinza' }),
      ic('adega', 'Adega de raízes', 'armario', 'Fria, escura e úmida', { x: 920, y: 700, cor: 'roxo' }),
      ic('ofi', 'Oficina', 'engrenagem', 'Ferramentas e reparos', { x: 1220, y: 420, cor: 'cinza' }),
      ic('solar', 'Placas solares', 'energia', 'Energia da casa e da bomba', { x: 1220, y: 120, cor: 'amarelo' }),
      { tipo: 'nota', acabamento: 'vidro', x: 1220, y: 640, largura: 300, altura: 190, cor: 'amarelo', rotulo: 'COMO LER', texto: 'Cada seta é o que circula entre as estruturas. Abra qualquer uma em 3D pelo menu rápido (Horta e sítio) e veja o orçamento.' },
    ],
    links: [
      L('chuva', 'horta', 'irrigação', { cor: 'azul', animada: true, formato: 'curva' }), L('chuva', 'casa', 'água limpa', { cor: 'azul', animada: true, formato: 'curva' }),
      L('casa', 'comp', 'restos de cozinha', { cor: 'laranja', formato: 'curva' }), L('comp', 'horta', 'fertilidade do solo', { cor: 'verde', formato: 'curva' }),
      L('gal', 'comp', 'adubo de esterco', { cor: 'laranja', formato: 'curva' }), L('gal', 'casa', 'ovos frescos', { cor: 'laranja', formato: 'curva' }),
      L('lenha', 'casa', 'combustível sustentável', { cor: 'cinza', formato: 'curva' }), L('horta', 'adega', 'armazenamento da colheita', { cor: 'verde', formato: 'curva' }),
      L('adega', 'casa', 'alimentos conservados · frio', { cor: 'roxo', formato: 'curva' }), L('estufa', 'casa', 'segurança alimentar', { cor: 'verde', formato: 'curva' }),
      L('med', 'casa', 'chás e temperos', { cor: 'verde', formato: 'curva' }), L('ofi', 'lenha', 'ferramentas e reparos', { cor: 'cinza', tracejada: true, formato: 'curva' }),
      L('ofi', 'adega', 'manutenção de estruturas', { cor: 'cinza', tracejada: true, formato: 'curva' }), L('solar', 'casa', 'energia', { cor: 'amarelo', animada: true, formato: 'curva' }),
    ],
  },
  {
    id: 'hs-oficina', cat: 'Horta e sítio', name: 'Oficina com área coberta', desc: '7,3 × 4,3 m: 4 m cobertos + oficina fechada, postes sobre pedra, portas duplas em X.',
    els: [
      ...obra({ estrutura: 'oficina', titulo: 'Oficina com área coberta', prancha: true, largura: 720, altura: 640, largura_m: 7.3, comprimento_m: 4.3, pe_direito: 2.9, area_coberta_m: 4, luminarias: 3 },
        '- 24 × 14 pés ≈ 7,3 × 4,3 m; altura total ≈ 3,35 m.\n- Postes 15 × 15 cm sobre base de pedra.\n- Telha metálica com beiral nos caibros.\n- Portas duplas 1,93 × 2,18 m com travessa em X.',
        [['Bases de pedra', 'Sapata 30 × 30 cm, pedra e chapa 20 × 20 cm.'], ['Estrutura', 'Postes, vigas, mãos-francesas e caibros.'], ['Fechamento', 'Tábuas, janelas e portas duplas.'], ['Interior', 'Bancada, painel de ferramentas e prateleiras.']]),
      { tipo: 'card', acabamento: 'chanfro', x: 0, y: 940, titulo: 'Base do pilar', texto: 'Poste 15 × 15 cm · chapa 20 × 20 cm · sapata 30 × 30 cm sobre pedra: a madeira não encosta no chão.', icone: 'engrenagem', etiquetas: [{ texto: 'Detalhe', cor: 'azul' }] },
      { tipo: 'card', acabamento: 'chanfro', x: 330, y: 940, titulo: 'Ligação viga-pilar', texto: 'Viga apoiada no topo do poste com chapa de aço parafusada dos dois lados e mão-francesa a 45°.', icone: 'engrenagem', etiquetas: [{ texto: 'Detalhe', cor: 'azul' }] },
      { tipo: 'card', acabamento: 'chanfro', x: 660, y: 940, titulo: 'Beiral dos caibros', texto: 'Caibros passam 30 cm da parede: protegem as tábuas da chuva.', icone: 'engrenagem', etiquetas: [{ texto: 'Detalhe', cor: 'azul' }] },
      { tipo: 'card', acabamento: 'chanfro', x: 990, y: 940, titulo: 'Porta dupla em X', texto: 'Duas folhas de 0,96 m, moldura e travessas em X; abre para a área coberta.', icone: 'engrenagem', etiquetas: [{ texto: 'Detalhe', cor: 'azul' }] },
    ],
    links: obraLinks(4),
  },
  {
    id: 'hs-celeiro', cat: 'Horta e sítio', name: 'Celeiro com mezanino', desc: '7,3 × 7,3 m em madeira, mezanino com varanda, tesoura aparente, lucarna e galpão lateral.',
    els: obra({ estrutura: 'celeiro', titulo: 'Celeiro com mezanino', prancha: true, largura: 720, altura: 640, largura_m: 7.3, comprimento_m: 7.3, pe_direito: 3.05, altura_telhado_m: 1.9, mezanino: true, galpao_lateral_m: 3.65, luminarias: 3 },
      '- 24 × 24 pés ≈ 7,3 × 7,3 m; galpão lateral de 12 pés ≈ 3,65 m.\n- Piso do mezanino a 3,05 m (10 pés); cumeeira ≈ 5,5 m.\n- Telhado metálico; tesoura aparente no oitão.\n- Escada de madeira até o mezanino.',
      [['Fundação', 'Sapatas e chapas de base.'], ['Pórticos', 'Postes, vigas e mãos-francesas.'], ['Mezanino e telhado', 'Piso, guarda-corpo, tesoura e telhas.'], ['Galpão lateral', 'Uma água, porta de correr e lenha.']]),
    links: obraLinks(4),
  },
  {
    id: 'hs-atelie', cat: 'Horta e sítio', name: 'Ateliê com estufa', desc: 'Oficina de 3,65 m + estufa de vidro de 2,45 m, 4,9 m de fundo, base de pedra.',
    els: obra({ estrutura: 'atelie', titulo: 'Ateliê com estufa', prancha: true, largura: 720, altura: 640, largura_m: 3.65, comprimento_m: 4.9, estufa_anexa_m: 2.45, cultura: 'tomate' },
      '- 12 pés de oficina + 8 pés de estufa, 16 pés de fundo.\n- Estrutura de madeira aparente sobre rodapé de pedra.\n- Estufa de vidro encostada, com bancadas em degrau.\n- Mesa de vasos na frente.',
      [['Base de pedra', 'Rodapé e sapatas.'], ['Oficina', 'Estrutura, tábuas, portas e veneziana.'], ['Estufa', 'Perfis pretos e vidro.'], ['Bancadas', 'Bancada de trabalho e degraus de vasos.']]),
    links: obraLinks(4),
  },
  {
    id: 'hs-casinha', cat: 'Horta e sítio', name: 'Casinha de jardim com estufa', desc: 'Tábuas verde-sálvia, telhado escuro e estufa de vidro encostada (casinha de mudas).',
    els: obra({ estrutura: 'atelie', titulo: 'Casinha de jardim', largura_m: 3, comprimento_m: 3.6, estufa_anexa_m: 2, laterais: 'tabua-verde', cobertura: 'telha-escura', cultura: 'manjericao' },
      '- Paredes de tábua pintadas de verde-sálvia.\n- Telhado de telha escura (efeito ardósia).\n- Estufa de vidro de uma água para mudas.',
      [['Base', 'Pedra e sapatas.'], ['Casinha', 'Estrutura, tábuas e telhado.'], ['Estufa', 'Perfis e vidro.']]),
    links: obraLinks(3),
  },
  {
    id: 'hs-deposito', cat: 'Horta e sítio', name: 'Depósito de ferramentas', desc: 'Casinha 1,6 × 1,3 m com painel de ferramentas, prateleira e cortador de grama.',
    els: obra({ estrutura: 'deposito', titulo: 'Depósito de ferramentas' },
      '- Piso elevado sobre caibros (sem umidade).\n- Painel perfurado para as ferramentas de cabo.\n- Floreira na janela.',
      [['Base', 'Nivelar e apoiar o piso.'], ['Montagem', 'Paredes, telhado e porta.'], ['Organização', 'Painel, prateleira e ganchos.']]),
    links: obraLinks(3),
  },
  {
    id: 'hs-conteiner-fazenda', cat: 'Horta e sítio', name: 'Fazenda vertical em contêiner', desc: 'Contêiner de 20 pés com estantes, LED rosa de cultivo, hidroponia e controle de clima.',
    els: obra({ estrutura: 'conteiner', titulo: 'Fazenda vertical', largura_m: 6.06, uso_conteiner: 'fazenda', niveis: 4, cultura: 'alface' },
      '- Contêiner 20 pés (6,06 × 2,44 m), isolado.\n- LED de espectro rosa (vermelho + azul).\n- Hidroponia com reservatório e bomba.\n- Clima controlado: colheita o ano todo.',
      [['Contêiner', 'Isolamento, piso e elétrica.'], ['Estantes e LED', 'Níveis, calhas e luminárias.'], ['Hidroponia', 'Reservatório, bomba e timer.'], ['Primeiro plantio', 'Mudas de alface e ervas.']]),
    links: obraLinks(4),
  },
  {
    id: 'hs-conteiner-estufa', cat: 'Horta e sítio', name: 'Estufa em contêiner', desc: 'Contêiner com a lateral trocada por vidro e canteiros de tomate, pepino e folhas.',
    els: obra({ estrutura: 'conteiner', titulo: 'Estufa em contêiner', largura_m: 6.06, uso_conteiner: 'estufa', cultura: 'alface' },
      '- Corte da lateral e reforço com perfis.\n- Vidro na lateral e no teto inclinado.\n- Dois canteiros ao longo do vidro.',
      [['Corte e reforço', 'Abrir a lateral e reforçar.'], ['Vidros', 'Perfis pretos e vidro temperado.'], ['Canteiros', 'Tábuas, terra e mudas.']]),
    links: obraLinks(3),
  },
  {
    id: 'hs-chuva', cat: 'Horta e sítio', name: 'Captação de chuva 2.000 L', desc: 'Dois IBC de 1.000 L num abrigo de madeira de 2,40 m, com filtro, ladrão e engate de mangueira.',
    els: [
      ...obra({ estrutura: 'cisterna', titulo: 'Captação de chuva', largura_m: 2.4, tanques: 2 },
        '- 2 tanques IBC de 1.000 L ligados por tubo de equilíbrio.\n- Filtro de folhas na entrada da calha.\n- Ladrão (extravasor) para o excesso.\n- Registro de latão e engate para mangueira.\n- 1 mm de chuva em 1 m² de telhado = 1 litro.',
        [['Base e abrigo', 'Piso nivelado e abrigo de madeira.'], ['Tanques', 'IBC, gaiola e tubo de equilíbrio.'], ['Calha e filtro', 'Descida, filtro e ladrão.'], ['Saída', 'Registro de latão e engate.']]),
      { tipo: 'widget', widget: 'nivel', x: 0, y: 640, titulo: 'Nível dos tanques', valor: 70, unidade: '%', cor: 'azul' },
    ],
    links: obraLinks(4),
  },
  {
    id: 'hs-estufa-vidro', cat: 'Horta e sítio', name: 'Estufa de vidro 3 × 6 m', desc: 'Estufa de vidro com canteiros nas laterais e espaço para uma mesa no meio.',
    els: obra({ estrutura: 'estufa', titulo: 'Estufa de vidro', largura_m: 3, comprimento_m: 6, telhado: 'duas-aguas', perfil: 'aluminio-40', cor_estrutura: 'preto', cobertura: 'vidro-8', laterais: 'vidro-8', cultura: 'tomatecereja', fileiras: 2, piso_estrutura: 'brita', luminarias: 3 },
      '- 3 × 6 m em alumínio preto e vidro temperado.\n- Duas fileiras de canteiros nas laterais.\n- Corredor central largo para mesa e cadeiras.\n- Luzes quentes para usar à noite.',
      [['Base', 'Fundação corrida e piso de brita.'], ['Estrutura', 'Perfis de alumínio.'], ['Vidros', 'Telhado e laterais.'], ['Canteiros e mesa', 'Plantio e mobiliário.']]),
    links: obraLinks(4),
  },
  {
    id: 'hs-galinheiro', cat: 'Horta e sítio', name: 'Galinheiro com solário', desc: 'Casinha elevada com ninhos, poleiros e rampa; solário de tela com comedouro.',
    els: obra({ estrutura: 'galinheiro', titulo: 'Galinheiro', aves: 6 },
      '- 0,3 m² de casinha por ave e 1 ninho para cada 4.\n- Solário de tela para as aves ciscarem.\n- O esterco vai para a composteira.',
      [['Casinha', 'Piso elevado, telhado, ninhos e poleiros.'], ['Solário', 'Postes e tela.'], ['Rotina', 'Água, ração e limpeza semanal.']]),
    links: obraLinks(3),
  },
  {
    id: 'hs-rebrota', cat: 'Horta e sítio', name: 'Verduras que rebrotam', desc: 'Onze verduras que se colhem sem parar: corte acima de 5 cm, não arranque a raiz, regue e adube.',
    els: [
      { tipo: 'nota', acabamento: 'gradiente', x: 0, y: 0, largura: 960, altura: 90, cor: 'verde', rotulo: 'COMO COLHER SEM PARAR', texto: '1. Corte acima de 5 cm do solo.   2. Não arranque as raízes.   3. Regue e adube depois de cada corte.' },
      { tipo: 'widget', widget: 'cultivos', x: 1300, y: 0, largura: 620, altura: 860, titulo: '11 verduras que se colhem sem parar', detalhe: 'Plante uma vez e colha por muito tempo', rotulos: ['alface', 'espinafre', 'couve', 'acelga', 'rucula', 'mostarda', 'coentro', 'cebolinha', 'alhoporo', 'agriao', 'hortela'], unidade: 'rebrota', escuro: false, cor: 'verde' },
      ...['alface', 'rucula', 'espinafre', 'acelga', 'couve', 'mostarda', 'agriao', 'cebolinha', 'salsa', 'coentro', 'manjericao'].map((k, i) => bed('r' + i, (i % 4) * 320, 130 + Math.floor(i / 4) * 410, k, 'canteiro', { largura_cm: 60, comprimento_cm: 100, plantio: diasAtras(10 + i * 4) })),
    ],
  },
  {
    id: 'hs-vasos', cat: 'Horta e sítio', name: 'Vaso certo para cada planta', desc: 'De 5 a 20 litros: o volume mínimo de vaso para folhas, ervas, frutos e raízes.',
    els: [
      ...['alface', 'manjericao', 'morango', 'rabanete', 'cenoura', 'pimenta', 'pimentao', 'tomate'].map((k, i) => bed('v' + i, (i % 4) * 320, Math.floor(i / 4) * 410, k, 'vaso', potL((CROP_INFO as Record<string, { vaso: number }>)[k].vaso))),
      { tipo: 'widget', widget: 'cultivos', x: 1290, y: 240, largura: 560, altura: 560, titulo: 'Vaso certo para cada planta', detalhe: 'Volume mínimo em litros', rotulos: ['alface', 'manjericao', 'rabanete', 'cenoura', 'repolho', 'pimentao', 'tomate', 'pepino', 'batata'], unidade: 'vaso', escuro: true, cor: 'laranja' },
      { tipo: 'nota', acabamento: 'contorno', x: 1290, y: 0, largura: 260, altura: 200, cor: 'amarelo', rotulo: 'REGRA', texto: 'Folhas e ervas: 5 L.\nRaízes: 10 L.\nPimenta, pimentão e berinjela: 15 L.\nTomate: 20 L ou mais.\nO card avisa quando o vaso é pequeno.' },
    ],
  },
  {
    id: 'hs-trelicas', cat: 'Horta e sítio', name: 'Tipos de treliça', desc: 'Fio, arco de tela, inclinada e trama entre estacas, cada uma com a planta certa.',
    els: [
      bed('t1', 0, 0, 'ervilha', 'trelica', { titulo: 'Treliça de fio', trelica: 'fio', largura_cm: 60, comprimento_cm: 180 }),
      bed('t2', 320, 0, 'abobora', 'trelica', { titulo: 'Arco de tela', trelica: 'arco', largura_cm: 90, comprimento_cm: 180 }),
      bed('t3', 640, 0, 'pepino', 'trelica', { titulo: 'Treliça inclinada', trelica: 'inclinada', largura_cm: 60, comprimento_cm: 180 }),
      bed('t4', 960, 0, 'tomate', 'trelica', { titulo: 'trama entre estacas', trelica: 'florida', largura_cm: 60, comprimento_cm: 240 }),
      { tipo: 'tabela', x: 0, y: 420, titulo: 'Qual treliça para qual planta', cor: 'verde', largura: 620, campos: [
        { nome: 'Fio', tipo: 'ervilha, vagem, capuchinha' }, { nome: 'Arco de tela', tipo: 'abóbora, melão, cabaça, pepino, bucha' },
        { nome: 'Inclinada', tipo: 'pepino, melão pequeno, tomate, tomate-cereja' }, { nome: 'trama entre estacas', tipo: 'tomate' }] },
    ],
  },
  {
    id: 'hs-colheita', cat: 'Horta e sítio', name: 'Quanto tempo até colher', desc: 'Do mais rápido ao mais lento: dias até a primeira colheita e canteiros com o progresso.',
    els: [
      { tipo: 'widget', widget: 'barras', x: 0, y: 0, largura: 640, altura: 220, titulo: 'Dias até colher (mínimo)', unidade: 'dias', cor: 'verde',
        rotulos: ['Microverdes', 'Rabanete', 'Rúcula', 'Alface', 'Espinafre', 'Vagem', 'Pepino', 'Cenoura', 'Tomate', 'Abóbora'],
        valores: ['microverdes', 'rabanete', 'rucula', 'alface', 'espinafre', 'vagem', 'pepino', 'cenoura', 'tomate', 'abobora'].map((k) => (CROP_DAYS as Record<string, number>)[k] ?? 60) },
      bed('k1', 0, 260, 'rabanete', 'canteiro', { largura_cm: 60, comprimento_cm: 100, plantio: diasAtras(18) }),
      bed('k2', 320, 260, 'alface', 'canteiro', { largura_cm: 60, comprimento_cm: 100, plantio: diasAtras(12) }),
      bed('k3', 640, 260, 'tomate', 'trelica', { largura_cm: 60, comprimento_cm: 180, plantio: hoje() }),
      { tipo: 'nota', acabamento: 'dobra', x: 680, y: 0, largura: 260, altura: 220, cor: 'amarelo', rotulo: 'ETAPAS', texto: 'Muda → crescendo → pronto.\nInforme a data de plantio em cada canteiro e a barra mostra quanto falta.' },
    ],
  },
  {
    id: 'hs-pequenos', cat: 'Horta e sítio', name: '16 legumes para espaço pequeno', desc: 'Ciclo e tamanho mínimo de caixa para cada um.',
    els: [
      { tipo: 'widget', widget: 'cultivos', x: 0, y: 0, largura: 760, altura: 820, titulo: '16 legumes para espaço pequeno', detalhe: 'Ciclo do plantio à colheita', rotulos: SMALL.map(([k]) => k), unidade: 'ciclo', escuro: true, cor: 'verde' },
      { tipo: 'tabela', x: 800, y: 0, titulo: 'Legumes para espaço pequeno', cor: 'verde', largura: 380, campos: SMALL.map(([k, nome]) => ({ nome, tipo: SMALL_INFO(k) })) },
    ],
  },
  {
    id: 'hs-casa-japonesa', cat: 'Horta e sítio', name: 'Casa com pátio interno', desc: 'Planta em volta de um pátio-jardim: entrada, sala, cozinha, jantar, terraço, sala de chá e quartos.',
    els: [
      room('Entrada (genkan)', 0, 0, 2, 2), room('Sala de estar', 2, 0, 5, 4, 'madeira'), room('Cozinha', 7, 0, 3, 4, 'porcelanato'), room('Jantar', 10, 0, 3, 4, 'madeira'),
      room('Sala de chá', 0, 4, 4, 3, 'madeira'), room('Pátio interno', 4, 4, 5, 3, 'grama'), room('Terraço', 9, 4, 4, 3, 'madeira'),
      room('Quarto de hóspedes', 0, 7, 4, 3, 'madeira'), room('Banheiro', 4, 7, 3, 3, 'porcelanato'), room('Suíte', 7, 7, 6, 3, 'madeira'),
      door(0.6, 0, 0.9, 0), door(2, 0.6, 0.9, 90), door(4, 4.6, 0.9, 90), door(9, 4.8, 1.6, 90, 'correr'), door(5, 4, 1.6, 0, 'correr'), door(1.4, 7, 0.8, 0), door(5, 7, 0.8, 0), door(9, 7, 0.9, 0),
      win(4, 0.12, 2), win(11.5, 0.12, 1.2), win(2, 10.12, 1.2), win(10, 10.12, 2),
      furn('arvore', 7.6, 4.3, 1.1, 1.1), furn('agua', 4.3, 5.9, 1.3, 0.8), furn('vaso', 8.2, 6.1, 0.6, 0.6),
      furn('sofa', 2.6, 0.4, 2, 0.9), furn('mesa', 10.7, 0.4, 1.6, 1), furn('fogao', 7.2, 0.3, 0.8, 0.6), furn('pia', 8.1, 0.3, 1.2, 0.6), furn('geladeira', 9.2, 0.3, 0.7, 0.7),
      furn('cama', 11, 7.5, 1.8, 2), furn('cama', 0.3, 8, 1.6, 1.8), furn('chuveiro', 4.2, 7.2, 1, 1), furn('pia', 5.9, 7.2, 0.9, 0.5), furn('mesa', 0.4, 5.6, 1.2, 1.2),
    ],
  },
  ...TEMPLATES_3D,
  ...TEMPLATES_SOFTWARE,
  ...TEMPLATES_DEV,
  ...TEMPLATES_HUD,
  ...TEMPLATES_MKT,
  ...TEMPLATES_GESTAO,
  ...TEMPLATES_AUTO,
  ...TEMPLATES_VENDAS,
  ...TEMPLATES_PIPES,
];

/** Monta o modelo na origem (0, 0): nós em coordenadas do quadro e ligações. */
/** Só a demonstração web traz os modelos com dados de exemplo. */
const COM_DADOS_DE_EXEMPLO = config.demo && !desktop;
export function buildTemplate(tp: Template): { nodes: TramaNode[]; edges: TramaEdge[] } {
  const r = buildElements([], elementosDo(tp, COM_DADOS_DE_EXEMPLO), tp.links, { mode: tp.mode, gap: tp.gap, origin: { x: 0, y: 0 }, doProjeto: () => true }); // o modelo é do trama, e quem o escolheu foi a pessoa: a interface do projeto dela já abre
  return { nodes: r.created, edges: r.edges };
}
