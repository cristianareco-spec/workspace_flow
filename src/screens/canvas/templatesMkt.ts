/**
 * Modelos de marketing (0.16): estratégia completa, estrutura de gestão, funil e metas, personas e jornada,
 * plano de 90 dias com calendário, automações, plano de campanha e painel escuro de métricas.
 * Os que dependem de números saem do gerador (src/data/marketing.ts) com um negócio de exemplo.
 */
import { BRIEF_PADRAO, estrategia, parteAutomacao, parteEstrutura, parteMetas, partePlano, partePublico } from '../../data/marketing';

type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const CAT = 'Marketing';
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo } : {}), ...more });
const W = (ref: string, widget: string, x: number, y: number, more: El = {}): El => ({ tipo: 'widget', ref, widget, x, y, escuro: true, ...more });
const est = estrategia(BRIEF_PADRAO);
const completa = { ...BRIEF_PADRAO, negocio: 'Grupo Atlas', segmento: 'b2b' as const, objetivo: 'leads' as const, ticket: 12000, orcamento: 30000, canais: ['linkedin', 'google', 'blog', 'email', 'youtube'] as never, equipe: 'completa' as const };

export const TEMPLATES_MKT: T[] = [
  { id: 'mk-estrategia', cat: CAT, name: 'Estratégia de marketing completa', desc: 'Metas e funil, estrutura do time, personas, jornada, plano de 90 dias, calendário, automações e painel.', els: est.els, links: est.links },
  { id: 'mk-estrutura', cat: CAT, name: 'Estrutura de gestão de marketing', desc: 'Head, conteúdo, social, performance, CRM, design e dados, com KPI, ferramenta e rituais.', ...parteEstrutura(completa) },
  { id: 'mk-funil', cat: CAT, name: 'Funil, metas e orçamento', desc: 'Funil com conversões, receita prevista, CAC, ROAS e verba por canal.', ...parteMetas(BRIEF_PADRAO) },
  { id: 'mk-personas', cat: CAT, name: 'Personas e jornada de compra', desc: 'Duas personas com objetivo, dor, canal e objeção, e as 4 fases da jornada.', ...partePublico(BRIEF_PADRAO) },
  { id: 'mk-plano', cat: CAT, name: 'Plano de 90 dias e calendário', desc: 'Fundação, tração e escala, com a semana tipo de conteúdo por canal.', ...partePlano(BRIEF_PADRAO) },
  { id: 'mk-automacao', cat: CAT, name: 'Automações de marketing', desc: 'Nutrição do contato até vendas e pós-venda com pedido de indicação.', ...parteAutomacao(BRIEF_PADRAO) },
  {
    id: 'mk-campanha', cat: CAT, name: 'Plano de campanha', desc: 'Objetivo, público, oferta, mensagem, canais, criativos e métricas de uma campanha.',
    els: [
      { tipo: 'hub', ref: 'c', titulo: 'Campanha de aniversário', detalhe: '15 a 30 de novembro', icone: 'alvo', cor: 'roxo', x: 0, y: 160 },
      ...([
        ['o', 'Objetivo', '120 vendas em 15 dias (+40% do normal).', 'alvo', 'roxo'],
        ['p', 'Público', 'Clientes antigos, lista de e-mail e quem visitou o site em 60 dias.', 'usuarios', 'azul'],
        ['f', 'Oferta', '2º mês grátis no plano anual. Só até dia 30.', 'dinheiro', 'verde'],
        ['m', 'Mensagem', '"Fazemos 5 anos e quem ganha presente é você."', 'chat', 'amarelo'],
        ['k', 'Canais', 'Meta Ads, Google, e-mail (3 envios) e WhatsApp para a base.', 'integracao', 'laranja'],
        ['r', 'Criativos', '3 vídeos curtos, 4 imagens, 1 página da oferta.', 'camera', 'rosa'],
      ] as const).map(([ref, t, txt, ic, cor], i): El => ({ tipo: 'card', acabamento: 'gradiente', ref, x: 260 + (i < 3 ? i : 5 - i) * 330, y: i < 3 ? 0 : 230, largura: 300, altura: 160, titulo: t, texto: txt, icone: ic, cor })),
      { tipo: 'widget', ref: 'v', widget: 'barras', x: 1270, y: 0, largura: 340, altura: 210, cor: 'roxo', titulo: 'Verba (R$)', valores: [4000, 2500, 300, 200], rotulos: ['Meta', 'Google', 'E-mail', 'WhatsApp'] },
      { tipo: 'widget', ref: 'n', widget: 'funil', x: 1270, y: 230, largura: 340, altura: 260, cor: 'verde', titulo: 'Meta da campanha', detalhe: '15 dias', linhas: [{ nome: 'Alcance', valor: '80000' }, { nome: 'Cliques', valor: '2400' }, { nome: 'Página da oferta', valor: '1200' }, { nome: 'Vendas', valor: '120' }] },
      { tipo: 'checklist', ref: 'ck', x: 260, y: 440, titulo: 'Antes de ir ao ar', completo: true, itens: ['Página da oferta testada no celular', 'Pixel e UTMs em todos os links', 'Respostas prontas para o WhatsApp', 'Equipe de vendas avisada', 'Data e hora de encerrar a oferta'] },
    ],
    links: [L('c', 'o'), L('o', 'p'), L('p', 'f'), L('f', 'm'), L('m', 'k'), L('k', 'r')],
  },
  {
    id: 'mk-painel', cat: CAT, name: 'Painel de marketing (escuro)', desc: 'Meta do mês, receita, funil, ranking de canais, contatos por dia e campanhas, como um painel de jogo.',
    els: [
      W('a', 'anel', 0, 0, { titulo: 'Meta de vendas do mês', valor: 78, maximo: 100, unidade: '%', detalhe: '94 de 120', cor: 'roxo' }),
      W('r', 'metrica', 0, 250, { titulo: 'Receita do mês', valor: 168400, unidade: 'R$', tendencia: '+22%', valores: [90, 104, 121, 133, 150, 168], cor: 'verde' }),
      W('f', 'funil', 240, 0, { fonte: { p: 'meta', conta: '', metrica: 'leads', dias: 30 }, titulo: 'Funil', detalhe: 'Novembro', largura: 400, altura: 400, cor: 'roxo', linhas: [{ nome: 'Visitantes', valor: '42000' }, { nome: 'Contatos', valor: '2100' }, { nome: 'Agendamentos', valor: '640' }, { nome: 'Vendas', valor: '94' }] }),
      W('k', 'ranking', 670, 0, { fonte: { p: 'meta', conta: '', metrica: 'leads', dias: 30 }, titulo: 'Contatos por campanha', unidade: '', cor: 'roxo', linhas: [{ nome: 'Meta Ads', valor: '980' }, { nome: 'Google', valor: '640' }, { nome: 'Instagram', valor: '310' }, { nome: 'Indicação', valor: '170' }] }),
      W('l', 'linha', 670, 240, { fonte: { p: 'meta', conta: '', metrica: 'leads', dias: 14 }, titulo: 'Contatos por dia', largura: 340, altura: 160, unidade: 'contatos', tendencia: '+9%', cor: 'verde', valores: [62, 70, 66, 81, 77, 90, 88], rotulos: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] }),
      W('s', 'status', 1040, 0, { fonte: { p: 'meta', conta: '', metrica: 'investimento', dias: 30 }, titulo: 'Campanhas', largura: 340, linhas: [{ nome: 'Aniversário · Meta', valor: 'ROAS 5,1×', status: 'OK' }, { nome: 'Pesquisa · Google', valor: 'CPL R$ 18', status: 'OK' }, { nome: 'Remarketing', valor: 'CPL R$ 41', status: 'Atenção' }, { nome: 'Vídeo · TikTok', valor: 'CTR 0,4%', status: 'Alerta' }] }),
      W('c', 'metrica', 1040, 250, { titulo: 'CAC', valor: 96, unidade: 'R$', tendencia: '-12%', valores: [130, 122, 115, 108, 101, 96], cor: 'laranja' }),
    ],
  },
];
