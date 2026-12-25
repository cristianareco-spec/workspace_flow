/**
 * Marketing (0.16): o assistente que monta a estratégia inteira no quadro, sem servidor.
 * A partir de um resumo do negócio (segmento, objetivo, ticket, orçamento, canais e tamanho da equipe)
 * calcula as metas do funil com taxas de referência de cada segmento e desenha, no formato dos modelos:
 * resumo e metas, estrutura de gestão (quem faz o quê, rituais), personas e jornada, plano de 90 dias,
 * calendário de conteúdo, automações e painel de métricas. Tudo editável depois.
 */
type El = Record<string, unknown>;

export type Segmento = 'servicos' | 'b2b' | 'saas' | 'ecommerce' | 'infoproduto';
export type Objetivo = 'leads' | 'vendas' | 'lancamento' | 'marca';
export type Canal = 'instagram' | 'tiktok' | 'youtube' | 'linkedin' | 'google' | 'meta' | 'email' | 'whatsapp' | 'blog';
export type Equipe = 'solo' | 'pequena' | 'completa';
export type Brief = {
  negocio: string; produto: string; publico: string; segmento: Segmento; objetivo: Objetivo;
  /** Ticket médio por venda (R$). */ ticket: number;
  /** Orçamento mensal de marketing (R$). */ orcamento: number;
  canais: Canal[]; equipe: Equipe;
};

/** cpc: custo por clique (R$); taxas: conversão de uma etapa para a próxima; vida: compras ou meses que um cliente rende, em média. */
export const SEGMENTOS: Record<Segmento, { t: string; s: string; cpc: number; taxas: number[]; etapas: string[]; vida: number; vidaT: string }> = {
  servicos: { t: 'Serviços e negócio local', s: 'Clínica, academia, escola, salão, restaurante', cpc: 1.5, taxas: [0.08, 0.5, 0.7, 0.5], etapas: ['Visitantes', 'Contatos (leads)', 'Agendamentos', 'Compareceram', 'Clientes'], vida: 6, vidaT: 'cliente fica 6 meses em média' },
  b2b: { t: 'Empresa para empresa (B2B)', s: 'Consultoria, indústria, serviços para empresas', cpc: 5, taxas: [0.03, 0.35, 0.4, 0.2], etapas: ['Visitantes', 'Leads', 'Leads qualificados (MQL)', 'Oportunidades (SQL)', 'Contratos'], vida: 1.5, vidaT: 'metade renova o contrato' },
  saas: { t: 'Software e assinatura', s: 'App, SaaS, plataforma por mês', cpc: 3.5, taxas: [0.04, 0.4, 0.35, 0.25], etapas: ['Visitantes', 'Cadastros', 'Usaram de verdade', 'Pediram plano', 'Assinantes'], vida: 10, vidaT: 'assinante fica 10 meses em média' },
  ecommerce: { t: 'Loja virtual', s: 'Produtos vendidos pela internet', cpc: 0.9, taxas: [0.08, 0.5, 0.6], etapas: ['Visitantes', 'Carrinhos', 'Checkouts', 'Pedidos'], vida: 1.6, vidaT: '6 em cada 10 compram de novo' },
  infoproduto: { t: 'Curso e infoproduto', s: 'Curso, mentoria, e-book, comunidade', cpc: 1.2, taxas: [0.08, 0.45, 0.3, 0.12], etapas: ['Visitantes', 'Inscritos', 'Assistiram a aula', 'Foram à página de venda', 'Alunos'], vida: 1.3, vidaT: '3 em cada 10 compram o próximo curso' },
};
export const OBJETIVOS: Record<Objetivo, { t: string; s: string }> = {
  leads: { t: 'Gerar contatos', s: 'Encher o comercial de pessoas interessadas' },
  vendas: { t: 'Vender mais', s: 'Aumentar o faturamento com quem já procura' },
  lancamento: { t: 'Lançar algo novo', s: 'Produto, unidade ou turma nova' },
  marca: { t: 'Ficar conhecido', s: 'Ser lembrado na região ou no nicho' },
};
export const CANAIS: Record<Canal, { t: string; pago?: boolean; peso: number; icone: string }> = {
  instagram: { t: 'Instagram', peso: 1, icone: 'camera' }, tiktok: { t: 'TikTok', peso: 1.2, icone: 'camera' }, youtube: { t: 'YouTube', peso: 1.2, icone: 'tv' },
  linkedin: { t: 'LinkedIn', peso: 1.5, icone: 'usuarios' }, google: { t: 'Google Ads', pago: true, peso: 3, icone: 'alvo' }, meta: { t: 'Meta Ads', pago: true, peso: 3, icone: 'alvo' },
  email: { t: 'E-mail', peso: 0.3, icone: 'email' }, whatsapp: { t: 'WhatsApp', peso: 0.4, icone: 'chat' }, blog: { t: 'Blog e SEO', peso: 0.6, icone: 'documento' },
};
export const EQUIPES: Record<Equipe, { t: string; s: string }> = {
  solo: { t: 'Só eu', s: 'Dono faz, com freelancers' }, pequena: { t: 'Time pequeno', s: '2 a 4 pessoas' }, completa: { t: 'Time completo', s: '5 ou mais pessoas' },
};
export const BRIEF_PADRAO: Brief = {
  negocio: 'Studio Fit', produto: 'Plano mensal de treino', publico: 'Adultos de 25 a 45 anos do bairro', segmento: 'servicos', objetivo: 'vendas',
  ticket: 180, orcamento: 5000, canais: ['instagram', 'meta', 'google', 'whatsapp', 'email'], equipe: 'pequena',
};

const brl = (n: number) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
const int = (n: number) => Math.max(0, Math.round(n)).toLocaleString('pt-BR');

/** Metas do mês: mídia, funil, vendas, receita, CAC e ROAS. */
export function metas(b: Brief) {
  const seg = SEGMENTOS[b.segmento];
  const temPago = b.canais.some((c) => CANAIS[c].pago);
  const midia = b.orcamento * (temPago ? 0.75 : 0.35);
  // Sem anúncio o tráfego vem do orgânico (mais lento): estimativa conservadora pelo esforço de produção.
  const visitas = temPago ? midia / seg.cpc : (b.orcamento / 4) * (b.equipe === 'completa' ? 3 : b.equipe === 'pequena' ? 2 : 1.2);
  const funil = [visitas];
  for (const t of seg.taxas) funil.push(funil[funil.length - 1] * t);
  const vendas = funil[funil.length - 1];
  // Valor que os clientes do mês geram ao longo do tempo (mensalidade, renovação ou recompra).
  const receita = vendas * b.ticket * seg.vida;
  return { midia, producao: b.orcamento - midia, visitas, funil, vendas, receita, cac: vendas ? b.orcamento / vendas : 0, roas: b.orcamento ? receita / b.orcamento : 0, cpl: funil[1] ? b.orcamento / funil[1] : 0 };
}

/** Divisão do orçamento entre os canais escolhidos (anúncios pesam mais). */
export function divisao(b: Brief) {
  const ws = b.canais.map((c) => CANAIS[c].peso * (c === 'linkedin' && b.segmento === 'b2b' ? 2 : c === 'google' && (b.segmento === 'servicos' || b.segmento === 'b2b') ? 1.3 : 1));
  const tot = ws.reduce((a, x) => a + x, 0) || 1;
  return b.canais.map((c, i) => ({ canal: c, valor: Math.round((b.orcamento * ws[i]) / tot / 50) * 50 }));
}

const titulo = (texto: string, x: number, y: number): El => ({ tipo: 'texto', texto, x, y, tamanho: 'l', largura: 640, altura: 44 });
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo } : {}), ...more });

type Parte = { els: El[]; links: El[]; h: number };

/** Resumo, metas, funil e orçamento por canal. */
export function parteMetas(b: Brief, x0 = 0, y0 = 0): Parte {
  const m = metas(b), seg = SEGMENTOS[b.segmento];
  const div = divisao(b);
  return {
    h: 360,
    els: [
      { tipo: 'widget', ref: 'mk-res', widget: 'cartaz', x: x0, y: y0, largura: 380, altura: 340, cor: 'roxo', titulo: `Estratégia de marketing · ${b.negocio}`,
        detalhe: `${OBJETIVOS[b.objetivo].t}: ${b.produto} para ${b.publico.toLowerCase()}`, valores: [0.2, 0.45, 0.7, 1].map((k) => Math.round(m.receita * k)),
        linhas: [{ nome: 'Orçamento/mês', valor: brl(b.orcamento) }, { nome: 'Meta de vendas', valor: int(m.vendas) }, { nome: 'Prazo', valor: '90 dias' }] },
      { tipo: 'widget', ref: 'mk-fun', widget: 'funil', x: x0 + 410, y: y0, largura: 420, altura: 340, cor: 'roxo', titulo: 'Funil do mês (meta)', detalhe: seg.t,
        linhas: seg.etapas.map((e, i) => ({ nome: e, valor: String(Math.round(m.funil[i])) })) },
      { tipo: 'widget', ref: 'mk-rec', widget: 'metrica', x: x0 + 860, y: y0, cor: 'verde', titulo: 'Valor dos clientes', valor: Math.round(m.receita), unidade: 'R$', tendencia: `${m.roas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× o investido`, valores: [0.3, 0.5, 0.8, 1].map((k) => Math.round(m.receita * k)) },
      { tipo: 'widget', ref: 'mk-cac', widget: 'metrica', x: x0 + 860, y: y0 + 180, cor: 'laranja', titulo: 'Custo por cliente', valor: Math.round(m.cac), unidade: 'R$', tendencia: 'CAC', valores: [1.3, 1.2, 1.1, 1].map((k) => Math.round(m.cac * k)) },
      { tipo: 'widget', ref: 'mk-roas', widget: 'anel', x: x0 + 1110, y: y0, cor: 'azul', titulo: 'Retorno (ROAS)', valor: Math.round(m.roas * 10) / 10, maximo: Math.max(5, Math.ceil(m.roas)), unidade: '×', detalhe: 'meta mínima 3×' },
      { tipo: 'widget', ref: 'mk-cpl', widget: 'metrica', x: x0 + 1110, y: y0 + 250, cor: 'roxo', titulo: `Custo por ${b.segmento === 'ecommerce' ? 'carrinho' : 'contato'}`, valor: Math.round(m.cpl), unidade: 'R$', tendencia: 'CPL', altura: 90 },
      { tipo: 'widget', ref: 'mk-div', widget: 'barras', x: x0 + 1360, y: y0, largura: 380, altura: 340, cor: 'roxo', titulo: 'Orçamento por canal (R$/mês)',
        valores: div.map((d) => d.valor), rotulos: div.map((d) => CANAIS[d.canal].t.replace(' Ads', '').replace(' e SEO', '')) },
    ],
    links: [],
  };
}

const FUNCOES: Record<Equipe, { ref: string; t: string; txt: string; ic: string; kpi: string; tool: string }[]> = {
  solo: [
    { ref: 'f1', t: 'Conteúdo (você)', txt: '3 posts e 5 stories por semana, gravados num só dia. Reaproveite o mesmo vídeo em todas as redes.', ic: 'camera', kpi: 'Alcance', tool: 'Canva + CapCut' },
    { ref: 'f2', t: 'Anúncios (freelancer)', txt: 'Gestor de tráfego por projeto: campanhas, públicos e 2 criativos novos por semana.', ic: 'alvo', kpi: 'Custo por contato', tool: 'Meta e Google Ads' },
    { ref: 'f3', t: 'Atendimento e vendas (você)', txt: 'Responder em até 15 minutos, roteiro de mensagens e follow-up em 1, 3 e 7 dias.', ic: 'chat', kpi: 'Conversão', tool: 'WhatsApp Business' },
    { ref: 'f4', t: 'Automação', txt: 'Boas-vindas, lembretes e pós-venda rodando sozinhos (página 4 deste quadro).', ic: 'robo', kpi: 'Respostas', tool: 'RD, Brevo ou ManyChat' },
  ],
  pequena: [
    { ref: 'f1', t: 'Conteúdo e redes', txt: 'Calendário editorial, roteiros, gravações e comunidade. Planeja o mês na última semana do anterior.', ic: 'camera', kpi: 'Alcance e salvamentos', tool: 'Canva, CapCut, mLabs' },
    { ref: 'f2', t: 'Performance (anúncios)', txt: 'Campanhas, públicos, testes A/B e orçamento diário. Corta o que não converte em 7 dias.', ic: 'alvo', kpi: 'CPL e ROAS', tool: 'Meta e Google Ads' },
    { ref: 'f3', t: 'CRM e automação', txt: 'Fluxos de nutrição, lista de contatos, pontuação de leads e passagem para vendas.', ic: 'robo', kpi: 'Leads qualificados', tool: 'RD Station, HubSpot ou Brevo' },
    { ref: 'f4', t: 'Design (freelancer)', txt: 'Identidade visual, criativos dos anúncios e páginas de captura.', ic: 'ideia', kpi: 'CTR dos criativos', tool: 'Figma e Canva' },
  ],
  completa: [
    { ref: 'f1', t: 'Conteúdo e SEO', txt: 'Blog, vídeos longos, palavras-chave e materiais ricos (e-book, guia, aula).', ic: 'documento', kpi: 'Tráfego orgânico', tool: 'WordPress, Semrush' },
    { ref: 'f2', t: 'Social media', txt: 'Redes sociais, comunidade, influenciadores e respostas em até 1 hora.', ic: 'camera', kpi: 'Engajamento', tool: 'mLabs, CapCut' },
    { ref: 'f3', t: 'Performance', txt: 'Mídia paga em todos os canais, testes semanais e orçamento por campanha.', ic: 'alvo', kpi: 'CAC e ROAS', tool: 'Meta, Google, LinkedIn Ads' },
    { ref: 'f4', t: 'CRM e automação', txt: 'Jornadas automáticas, pontuação de leads, régua de relacionamento e pós-venda.', ic: 'robo', kpi: 'MQL → SQL', tool: 'HubSpot ou RD Station' },
    { ref: 'f5', t: 'Marca e design', txt: 'Identidade, campanhas, páginas e padrão visual de tudo.', ic: 'ideia', kpi: 'Lembrança de marca', tool: 'Figma' },
    { ref: 'f6', t: 'Dados e BI', txt: 'Painel único de métricas, atribuição por canal e relatório mensal.', ic: 'grafico', kpi: 'Precisão dos dados', tool: 'GA4, Looker Studio' },
  ],
};

/** Quem faz o quê: líder, funções (responsabilidade, KPI, ferramenta), ligação com vendas e rituais. */
export function parteEstrutura(b: Brief, x0 = 0, y0 = 0): Parte {
  const fs = FUNCOES[b.equipe];
  const W = fs.length * 330 - 30;
  const lider = b.equipe === 'solo' ? `${b.negocio}: dono` : b.equipe === 'pequena' ? 'Líder de marketing' : 'Head de marketing';
  return {
    h: 620,
    els: [
      titulo('1 · Estrutura de gestão: quem faz o quê', x0, y0),
      { tipo: 'hub', ref: 'g-lid', titulo: lider, detalhe: 'Metas, orçamento e prioridades', icone: 'usuario', cor: 'roxo', x: x0 + W / 2 - 75, y: y0 + 70 },
      ...fs.map((f, i): El => ({ tipo: 'card', ref: 'g-' + f.ref, x: x0 + i * 330, y: y0 + 320, largura: 300, altura: 200, titulo: f.t, texto: f.txt, icone: f.ic, cor: 'roxo',
        etiquetas: [{ texto: 'KPI: ' + f.kpi, cor: 'roxo' }, { texto: f.tool, cor: 'cinza' }] })),
      { tipo: 'card', ref: 'g-ven', x: x0 + W + 60, y: y0 + 320, largura: 300, altura: 200, titulo: 'Vendas / atendimento', icone: 'dinheiro', cor: 'verde',
        texto: 'Recebe o contato quente com histórico. Devolve o motivo de cada perda para o marketing ajustar a mensagem.', etiquetas: [{ texto: 'SLA: 15 min', cor: 'verde' }] },
      { tipo: 'nota', ref: 'g-rit', x: x0, y: y0 + 60, largura: 320, altura: 230, rotulo: 'RITUAIS DE GESTÃO', cor: 'amarelo',
        texto: '- **Segunda (30 min):** números da semana e o que cortar\n- **Quarta:** criativos e testes novos no ar\n- **Sexta:** calendário da próxima semana pronto\n- **Mensal:** relatório, orçamento e aprendizados\n- **Trimestral:** novas metas (OKRs)' },
    ],
    links: [...fs.map((f) => L('g-lid', 'g-' + f.ref, undefined, { saida: 'baixo', entrada: 'cima' })), L('g-lid', 'g-ven', 'ALINHAMENTO SEMANAL', { etiqueta: 'pilula', cor: 'verde', saida: 'direita', entrada: 'cima' })],
  };
}

const PERSONAS: Record<Segmento, [string, string, [string, string][]][]> = {
  servicos: [
    ['Carla, 34', 'Analista, mora perto, rotina corrida', [['Objetivo', 'Resolver rápido e perto de casa'], ['Dor', 'Já tentou e desistiu por falta de tempo'], ['Canal', 'Instagram, Google Maps e WhatsApp'], ['Objeção', '"Será que vale o preço?"'], ['Gatilho', 'Avaliações e antes/depois reais']]],
    ['Roberto, 52', 'Empresário, quer qualidade e atendimento', [['Objetivo', 'Atendimento personalizado, sem fila'], ['Dor', 'Experiências ruins com concorrentes'], ['Canal', 'Google e indicação de amigos'], ['Objeção', 'Horários que não encaixam'], ['Gatilho', 'Garantia e agendamento fácil']]],
  ],
  b2b: [
    ['Diretora de operações', 'Indústria média, 200 funcionários', [['Objetivo', 'Reduzir custo e retrabalho'], ['Dor', 'Processos manuais e planilhas'], ['Canal', 'LinkedIn, eventos e Google'], ['Objeção', 'Medo de implantação longa'], ['Gatilho', 'Caso de cliente parecido com números']]],
    ['Comprador técnico', 'Analista que compara fornecedores', [['Objetivo', 'Escolher sem risco'], ['Dor', 'Pouca informação técnica clara'], ['Canal', 'Site, blog e e-mail'], ['Objeção', 'Preço acima do concorrente'], ['Gatilho', 'Comparativo e teste gratuito']]],
  ],
  saas: [
    ['Dono de pequena empresa', 'Faz tudo sozinho, quer ganhar tempo', [['Objetivo', 'Automatizar o que é repetitivo'], ['Dor', 'Ferramentas complicadas'], ['Canal', 'YouTube, Instagram e Google'], ['Objeção', '"Não tenho tempo de aprender"'], ['Gatilho', 'Teste grátis e tutorial curto']]],
    ['Gestora de equipe', 'Time de 10 pessoas', [['Objetivo', 'Ver tudo num lugar só'], ['Dor', 'Informação espalhada'], ['Canal', 'LinkedIn e indicação'], ['Objeção', 'Migrar dados'], ['Gatilho', 'Migração feita por vocês']]],
  ],
  ecommerce: [
    ['Júlia, 28', 'Compra pelo celular à noite', [['Objetivo', 'Achar algo bonito com bom preço'], ['Dor', 'Frete caro e troca difícil'], ['Canal', 'Instagram, TikTok e WhatsApp'], ['Objeção', 'Não saber o tamanho certo'], ['Gatilho', 'Frete grátis e provador por vídeo']]],
    ['Marcos, 41', 'Compra presentes e reposições', [['Objetivo', 'Comprar rápido e confiável'], ['Dor', 'Medo de atraso na entrega'], ['Canal', 'Google Shopping e e-mail'], ['Objeção', 'Site desconhecido'], ['Gatilho', 'Avaliações e prazo garantido']]],
  ],
  infoproduto: [
    ['Ana, 30', 'Quer mudar de carreira', [['Objetivo', 'Aprender algo que dê renda'], ['Dor', 'Cursos longos que não terminou'], ['Canal', 'Instagram, YouTube e e-mail'], ['Objeção', '"Funciona para mim?"'], ['Gatilho', 'Aula grátis e depoimentos']]],
    ['Paulo, 45', 'Profissional experiente', [['Objetivo', 'Atualizar-se rápido'], ['Dor', 'Pouco tempo livre'], ['Canal', 'YouTube e LinkedIn'], ['Objeção', 'Preço'], ['Gatilho', 'Garantia de 7 dias e certificado']]],
  ],
};

/** Personas do segmento e a jornada de compra com o conteúdo de cada fase. */
export function partePublico(b: Brief, x0 = 0, y0 = 0): Parte {
  const ch = (cs: Canal[]) => cs.filter((c) => b.canais.includes(c)).map((c) => CANAIS[c].t).join(', ') || 'Canais escolhidos';
  const fases: [string, string, string, Canal[]][] = [
    ['Descoberta', 'Conteúdo que resolve uma dúvida rápida: dicas, vídeos curtos, anúncios de alcance.', 'alvo', ['instagram', 'tiktok', 'youtube', 'meta', 'linkedin']],
    ['Consideração', 'Prova e comparação: casos, depoimentos, guia completo, aula ou e-book em troca do contato.', 'ideia', ['blog', 'youtube', 'google', 'email']],
    ['Decisão', 'Oferta clara, garantia, condição por tempo limitado e atendimento rápido.', 'dinheiro', ['whatsapp', 'google', 'email', 'meta']],
    ['Fidelização', 'Pós-venda, pesquisa de satisfação, programa de indicação e conteúdo exclusivo.', 'ok', ['email', 'whatsapp', 'instagram']],
  ];
  return {
    h: 450,
    els: [
      titulo('2 · Público e jornada de compra', x0, y0),
      ...PERSONAS[b.segmento].map(([t, s, rows], i): El => ({ tipo: 'widget', ref: 'p-' + i, widget: 'persona', x: x0 + i * 350, y: y0 + 70, largura: 320, altura: 340, cor: i ? 'azul' : 'rosa', titulo: t, detalhe: s,
        linhas: rows.map(([nome, valor]) => ({ nome, valor })) })),
      ...fases.map(([t, txt, ic, cs], i): El => ({ tipo: 'card', ref: 'j-' + i, x: x0 + 740 + i * 330, y: y0 + 110, largura: 300, altura: 190, titulo: `${i + 1}. ${t}`, texto: txt, icone: ic, cor: ['azul', 'roxo', 'verde', 'laranja'][i], etiquetas: [{ texto: ch(cs), cor: 'cinza' }] })),
    ],
    links: [0, 1, 2].map((i) => L('j-' + i, 'j-' + (i + 1), undefined, { formato: 'suave' })),
  };
}

/** Plano de 90 dias (fundação, tração, escala) e a semana tipo de conteúdo. */
export function partePlano(b: Brief, x0 = 0, y0 = 0): Parte {
  const pago = b.canais.some((c) => CANAIS[c].pago);
  const has = (c: Canal) => b.canais.includes(c);
  const m1 = ['Definir oferta, preço e promessa principal', 'Ajustar perfil, site e página de captura', 'Instalar pixel, GA4 e funil no CRM', has('google') ? 'Perfil da empresa no Google com fotos e avaliações' : 'Banco de 20 ideias de conteúdo', 'Roteiro de atendimento e respostas prontas', 'Automação de boas-vindas no ar'];
  const m2 = [pago ? '3 campanhas no ar com 3 criativos cada' : 'Publicar todos os dias por 30 dias', b.objetivo === 'lancamento' ? 'Lista de espera e aquecimento do lançamento' : 'Material rico (guia, aula ou cupom) em troca do contato', 'Testes A/B de título e imagem toda semana', 'Fluxo de nutrição e lembrete por WhatsApp', 'Coletar 10 depoimentos de clientes'];
  const m3 = [pago ? 'Dobrar a verba das 2 melhores campanhas' : 'Parcerias e conteúdo com outras marcas', 'Programa de indicação (cliente traz cliente)', b.objetivo === 'marca' ? 'Ação de marca: evento, patrocínio ou collab' : 'Remarketing para quem não comprou', 'Pós-venda e pesquisa de satisfação automáticos', 'Revisar metas e montar os OKRs do trimestre'];
  const dias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
  const org = b.canais.filter((c) => !CANAIS[c].pago);
  const ideias: Record<string, string[]> = {
    instagram: ['Dica em carrossel', 'Bastidores nos stories', 'Reels com antes e depois', 'Depoimento de cliente'], tiktok: ['Vídeo de tendência', 'Pergunta respondida'], youtube: ['Vídeo tutorial', 'Live de dúvidas'],
    linkedin: ['Artigo de opinião', 'Caso de cliente'], blog: ['Artigo para o Google', 'Guia completo'], email: ['Newsletter da semana', 'Oferta para a lista'], whatsapp: ['Oferta da semana', 'Lembrete de agenda'],
  };
  const items: El[] = [];
  const pool = org.length ? org : (['instagram', 'whatsapp'] as Canal[]);
  let k = 0;
  for (let d = 0; d < 5; d++) for (let j = 0; j < (d % 2 ? 1 : 2); j++) {
    const c = pool[k % pool.length]; const lst = ideias[c] ?? ['Post'];
    items.push({ nome: lst[Math.floor(k / pool.length) % lst.length], valor: dias[d], status: CANAIS[c].t }); k++;
  }
  if (has('meta') || has('google')) items.push({ nome: 'Criativos novos no ar', valor: 'Qua', status: 'Anúncio' }, { nome: 'Revisar verba e cortar', valor: 'Seg', status: 'Anúncio' });
  return {
    h: 420,
    els: [
      titulo('3 · Plano de 90 dias e calendário de conteúdo', x0, y0),
      ...([['Mês 1 · Fundação', m1], ['Mês 2 · Tração', m2], ['Mês 3 · Escala', m3]] as [string, string[]][]).map(([t, it], i): El => ({ tipo: 'checklist', ref: 'pl-' + i, x: x0 + i * 340, y: y0 + 70, titulo: t, itens: it, completo: true })),
      { tipo: 'widget', ref: 'pl-cal', widget: 'calendario', x: x0 + 1040, y: y0 + 70, largura: 700, altura: 330, cor: 'azul', titulo: 'Semana tipo de conteúdo', detalhe: 'Grave tudo num dia, publique a semana inteira', rotulos: dias, linhas: items },
    ],
    links: [L('pl-0', 'pl-1'), L('pl-1', 'pl-2')],
  };
}

/** Automações: nutrição do contato até vendas e o fluxo de pós-venda (ou carrinho abandonado na loja virtual). */
export function parteAutomacao(b: Brief, x0 = 0, y0 = 0): Parte {
  const zap = b.canais.includes('whatsapp') ? 'WhatsApp' : 'e-mail';
  const f = (ref: string, texto: string, x: number, y: number, more: El = {}): El => ({ tipo: 'forma', forma: 'round', ref, texto, x: x0 + x, y: y0 + y, largura: 200, altura: 84, ...more });
  const pill = (ref: string, texto: string, x: number, y: number, cor: string, detalhe?: string): El => f(ref, texto, x, y, { forma: 'pill', cor, largura: 210, altura: 70, ...(detalhe ? { detalhe } : {}) });
  const loja = b.segmento === 'ecommerce';
  const A = 110, B = 400;
  return {
    h: 640,
    els: [
      titulo('4 · Automações: o que roda sozinho', x0, y0),
      { tipo: 'texto', texto: 'NUTRIÇÃO: do contato até vendas', x: x0, y: y0 + A - 40, tamanho: 's', largura: 400, altura: 28 },
      pill('a1', 'Novo contato', 0, A, 'roxo', 'Formulário, anúncio ou direct'),
      f('a2', `Boas-vindas por ${zap} na hora`, 250, A - 6, { icone: zap === 'WhatsApp' ? 'chat' : 'email' }),
      f('a3', 'Esperar 1 dia', 500, A - 6, { icone: 'calendario', cor: 'cinza' }),
      f('a4', 'Conteúdo de prova (caso ou depoimento)', 750, A - 6, { icone: 'email' }),
      { tipo: 'decisao', ref: 'a5', texto: 'Abriu ou respondeu?', x: x0 + 1000, y: y0 + A - 6 },
      f('a6', 'Avisar vendas: contato quente', 1300, A - 6, { icone: 'dinheiro', cor: 'verde' }),
      f('a7', `Lembrete com oferta por ${zap} (3 dias)`, 1000, A + 150, { icone: 'chat', cor: 'amarelo' }),
      pill('a8', 'Lista de conteúdo semanal', 1300, A + 156, 'cinza'),
      { tipo: 'texto', texto: loja ? 'CARRINHO ABANDONADO' : 'PÓS-VENDA E INDICAÇÃO', x: x0, y: y0 + B - 40, tamanho: 's', largura: 400, altura: 28 },
      ...(loja ? [
        pill('b1', 'Carrinho abandonado', 0, B, 'laranja'),
        f('b2', 'E-mail em 1 hora: "esqueceu algo?"', 250, B - 6, { icone: 'email' }),
        f('b3', `Em 24 h: cupom de 5% por ${zap}`, 500, B - 6, { icone: 'chat' }),
        { tipo: 'decisao', ref: 'b4', texto: 'Comprou?', x: x0 + 750, y: y0 + B - 6 },
        f('b5', 'Obrigado + prazo de entrega', 1050, B - 6, { icone: 'ok', cor: 'verde' }),
        f('b6', 'Em 72 h: frete grátis (última chance)', 750, B + 150, { icone: 'alvo', cor: 'amarelo' }),
      ] : [
        pill('b1', 'Nova venda', 0, B, 'verde'),
        f('b2', `Obrigado e próximos passos por ${zap}`, 250, B - 6, { icone: 'chat' }),
        f('b3', 'Em 7 dias: pesquisa de nota (0 a 10)', 500, B - 6, { icone: 'grafico' }),
        { tipo: 'decisao', ref: 'b4', texto: 'Nota 9 ou 10?', x: x0 + 750, y: y0 + B - 6 },
        f('b5', 'Pedir depoimento e indicação com bônus', 1050, B - 6, { icone: 'usuarios', cor: 'verde' }),
        f('b6', 'Gestor liga em 24 h e resolve', 750, B + 150, { icone: 'alerta', cor: 'rosa' }),
      ]),
    ],
    links: [
      L('a1', 'a2'), L('a2', 'a3'), L('a3', 'a4'), L('a4', 'a5'), L('a5', 'a6', 'SIM', { etiqueta: 'pilula', cor: 'verde' }), L('a5', 'a7', 'NÃO', { etiqueta: 'pilula', cor: 'rosa' }), L('a7', 'a8', 'sem resposta'),
      L('b1', 'b2'), L('b2', 'b3'), L('b3', 'b4'), L('b4', 'b5', 'SIM', { etiqueta: 'pilula', cor: 'verde' }), L('b4', 'b6', 'NÃO', { etiqueta: 'pilula', cor: 'rosa' }),
    ],
  };
}

/** Painel de métricas: o que medir, a meta e de quanto em quanto tempo. */
export function partePainel(b: Brief, x0 = 0, y0 = 0): Parte {
  const m = metas(b), seg = SEGMENTOS[b.segmento];
  const div = divisao(b);
  const pago = div.filter((d) => CANAIS[d.canal].pago || d.canal === 'linkedin');
  return {
    h: 360,
    els: [
      titulo('5 · Painel de métricas e metas', x0, y0),
      { tipo: 'widget', ref: 'k-lst', widget: 'status', x: x0, y: y0 + 70, largura: 520, titulo: 'O que acompanhar', linhas: [
        { nome: `${seg.etapas[1]} por mês`, valor: int(m.funil[1]), status: 'Semanal' },
        { nome: `Custo por ${b.segmento === 'ecommerce' ? 'carrinho' : 'contato'}`, valor: brl(m.cpl), status: 'Semanal' },
        { nome: seg.etapas[seg.etapas.length - 1] + ' por mês', valor: int(m.vendas), status: 'Semanal' },
        { nome: 'Custo por cliente (CAC)', valor: brl(m.cac), status: 'Mensal' },
        { nome: 'Retorno sobre o investido', valor: `${m.roas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×`, status: 'Mensal' },
        { nome: 'Tempo de resposta', valor: '15 min', status: 'Diário' },
      ] },
      { tipo: 'widget', ref: 'k-rk', widget: 'ranking', x: x0 + 550, y: y0 + 70, largura: 320, altura: 250, cor: 'roxo', titulo: 'Contatos esperados por canal', unidade: '/mês',
        linhas: (pago.length ? pago : div).slice().sort((a, c) => c.valor - a.valor).map((d) => ({ nome: CANAIS[d.canal].t, valor: String(Math.round((m.funil[1] * d.valor) / ((pago.length ? pago : div).reduce((a, x) => a + x.valor, 0) || 1))) })) },
      { tipo: 'widget', ref: 'k-ln', widget: 'linha', x: x0 + 900, y: y0 + 70, largura: 420, altura: 250, cor: 'verde', titulo: 'Vendas previstas por mês', unidade: 'vendas', tendencia: '+ crescimento',
        valores: [0.55, 0.8, 1, 1.15, 1.3, 1.4].map((k) => Math.round(m.vendas * k)), rotulos: ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'] },
      { tipo: 'nota', ref: 'k-nt', x: x0 + 1350, y: y0 + 70, largura: 390, altura: 250, rotulo: 'COMO LER ESTES NÚMEROS', cor: 'azul',
        texto: `- Calculados com taxas médias de **${seg.t.toLowerCase()}**. Troque pelas suas depois do 1º mês.\n- ${brl(m.midia)} em mídia e ${brl(m.producao)} em ferramentas e produção.\n- O valor dos clientes conta que o ${seg.vidaT.replace('cliente', 'cliente').toLowerCase()}.\n- Se o CAC passar de ${brl(b.ticket * seg.vida * 0.33)} (um terço do que o cliente rende), reveja oferta e criativos.\n- O orgânico é bônus: não entra na conta.` },
    ],
    links: [],
  };
}

/** A estratégia inteira, uma parte embaixo da outra. */
export function estrategia(b: Brief): { name: string; desc: string; els: El[]; links: El[] } {
  const partes = [parteMetas, parteEstrutura, partePublico, partePlano, parteAutomacao, partePainel];
  let y = 0;
  const els: El[] = [], links: El[] = [];
  for (const p of partes) { const r = p(b, 0, y); els.push(...r.els); links.push(...r.links); y += r.h + 90; }
  return { name: `Estratégia de marketing · ${b.negocio}`, desc: `${OBJETIVOS[b.objetivo].t} · ${SEGMENTOS[b.segmento].t}`, els, links };
}

/** Estratégias montadas pelo assistente, guardadas até o quadro abrir (?modelo=id). */
const geradas = new Map<string, { name: string; desc: string; els: El[]; links: El[]; daPessoa: true }>();
export function guardarEstrategia(b: Brief) { const id = 'mk-gerada-' + Date.now().toString(36); geradas.set(id, { ...estrategia(b), daPessoa: true }); return id; }
export function pegarEstrategia(id: string) { const t = geradas.get(id); geradas.delete(id); return t; }
