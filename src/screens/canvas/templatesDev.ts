/**
 * Modelos de produto e desenvolvimento (0.13): fluxo de cadastro por papéis, fluxo de app com gestos,
 * player de música no escuro, desafio com passos numerados, arquitetura de informação, tokens de design
 * com alias, linhagem de dados em raias, pipeline de agentes de IA e mapa mental de estudo.
 * No mesmo formato da IA (tela_app, agente, dado, grupo, forma, decisao).
 */
type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const CAT = 'Dev e produto';
const tela = (ref: string, titulo: string, x: number, y: number, blocos: string[], more: El = {}): El => ({ tipo: 'tela_app', ref, titulo, x, y, blocos, ...more });
const web = (ref: string, titulo: string, x: number, y: number, blocos: string[], more: El = {}): El => tela(ref, titulo, x, y, blocos, { dispositivo: 'computador', ...more });
const pill = (ref: string, texto: string, x: number, y: number, cor = 'roxo', more: El = {}): El => ({ tipo: 'forma', forma: 'pill', ref, texto, x, y, largura: 180, altura: 56, cor, tamanho: 'm', ...more });
const dec = (ref: string, texto: string, x: number, y: number, more: El = {}): El => ({ tipo: 'decisao', ref, texto, x, y, ...more });
const tap = (de: string, para: string, rotulo = 'TAP', more: El = {}): El => ({ de, para, rotulo, etiqueta: 'pilula', cor: 'rosa', ...more });
const n = (de: string, para: string, k: number, more: El = {}): El => ({ de, para, rotulo: String(k), etiqueta: 'numero', ...more });
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo } : {}), ...more });

export const TEMPLATES_DEV: T[] = [
  {
    id: 'dv-estacao', cat: CAT, name: 'Estação de desenvolvimento ao vivo', desc: 'Terminal com Claude Code, Codex ao lado, projeto ao vivo desenhando as telas novas e os pull requests do GitHub.',
    els: [
      { tipo: 'terminal', ref: 'T1', titulo: 'Claude Code', ferramenta: 'claude', x: 0, y: 0, largura: 560, altura: 360 },
      { tipo: 'terminal', ref: 'T2', titulo: 'Codex', ferramenta: 'codex', x: 0, y: 420, largura: 560, altura: 300 },
      { tipo: 'ao_vivo', ref: 'V', titulo: 'Projeto ao vivo', x: 660, y: 0, largura: 320, altura: 400 },
      { tipo: 'github', ref: 'G', titulo: 'GitHub', x: 660, y: 460, largura: 380, altura: 420 },
      { tipo: 'nota', x: 1100, y: 0, largura: 260, altura: 190, rotulo: 'COMO USAR', cor: 'roxo', texto: 'Escolha a pasta do projeto no terminal e clique em Iniciar. Ligue o Projeto ao vivo: cada tela, API ou tabela nova aparece aqui no fluxo. No GitHub, desenhe os PRs ligados às telas que eles mudam.' },
    ],
    links: [L('T1', 'V', 'AO VIVO', { etiqueta: 'pilula', cor: 'verde' }), L('T2', 'V', undefined, { tracejada: true }), L('V', 'G', 'PRs', { etiqueta: 'pilula', cor: 'roxo' })],
  },
  {
    id: 'dv-cadastro', cat: CAT, name: 'Cadastro por papel de usuário', desc: 'Entrada, decisão “tem conta?”, cadastro e caminhos diferentes para cliente, profissional e administrador.',
    els: [
      pill('ini', 'Abriu o app', 0, 174, 'verde'),
      tela('bv', 'Boas-vindas', 260, 0, ['imagem: Seu app', 'titulo: Tudo num lugar só', 'texto', 'botao: Começar', 'texto: Já tenho conta'], { numero: 1 }),
      dec('tem', 'Tem conta?', 560, 164),
      tela('login', 'Entrar', 860, -260, ['barra: Entrar', 'campo: E-mail', 'campo: Senha', 'botao: Entrar', 'texto: Esqueci a senha'], { numero: 2 }),
      tela('cad', 'Criar conta', 860, 220, ['barra: Criar conta', 'campo: Nome', 'campo: E-mail', 'campo: Senha', 'botao: Continuar'], { numero: 3 }),
      dec('papel', 'Qual papel?', 1160, 380),
      tela('cli', 'Cliente', 1460, 0, ['barra: Início', 'busca: Buscar serviço', 'cartoes: 4', 'menu: Início | Pedidos | Perfil'], { numero: 4 }),
      tela('pro', 'Profissional', 1460, 460, ['barra: Agenda', 'abas: Hoje | Semana', 'lista: 4 Atendimentos', 'menu: Agenda | Ganhos | Perfil'], { numero: 5 }),
      web('adm', 'Administrador', 1760, 900, ['barra: Admin', 'lateral: Usuários | Pedidos | Relatórios', 'titulo: Usuários', 'tabela: 5'], { numero: 6, escuro: true }),
      { tipo: 'nota', x: 0, y: 380, largura: 220, altura: 150, rotulo: 'REGRA', cor: 'roxo', texto: 'O papel define a primeira tela e o menu. Admin só entra pelo computador.' },
    ],
    links: [L('ini', 'bv'), tap('bv', 'tem', 'COMEÇAR'), L('tem', 'login', 'SIM', { cor: 'verde' }), L('tem', 'cad', 'NÃO', { cor: 'rosa' }), L('cad', 'papel'), L('login', 'papel'), L('papel', 'cli', 'CLIENTE', { cor: 'roxo' }), L('papel', 'pro', 'PROFISSIONAL', { cor: 'roxo' }), L('papel', 'adm', 'ADMIN', { cor: 'roxo' })],
  },
  {
    id: 'dv-app', cat: CAT, name: 'Fluxo de telas do app (wireframe)', desc: 'Abertura, apresentação, login, início, detalhe, carrinho, pagamento e sucesso, com gestos nas setas.',
    els: [
      tela('s1', 'Abertura', 0, 0, ['imagem: Logo', 'texto: Carregando…'], { numero: 1 }),
      tela('s2', 'Apresentação', 300, 0, ['imagem', 'titulo: Peça em 2 toques', 'texto', 'botao: Próximo'], { numero: 2 }),
      tela('s3', 'Login', 600, 0, ['barra: Entrar', 'campo: Celular', 'botao: Receber código'], { numero: 3 }),
      tela('s4', 'Início', 900, 0, ['barra: Olá, Ana', 'busca: O que você quer hoje?', 'abas: Ofertas | Perto | Novos', 'cartoes: 4', 'menu: Início | Busca | Pedidos | Perfil'], { numero: 4 }),
      tela('s5', 'Detalhe', 900, 520, ['barra: Produto', 'imagem', 'titulo: Nome do produto', 'texto', 'botao: Adicionar'], { numero: 5 }),
      tela('s6', 'Carrinho', 600, 520, ['barra: Carrinho', 'lista: 3', 'texto: Total R$ 89,90', 'botao: Pagar'], { numero: 6 }),
      tela('s7', 'Pagamento', 300, 520, ['barra: Pagamento', 'abas: Pix | Cartão', 'campo: Cartão', 'botao: Confirmar'], { numero: 7 }),
      tela('s8', 'Pedido feito', 0, 520, ['imagem: ✓', 'titulo: Pedido confirmado', 'texto', 'botao: Acompanhar'], { numero: 8 }),
    ],
    links: [L('s1', 's2', 'AUTO'), tap('s2', 's3', 'SWIPE'), tap('s3', 's4'), tap('s4', 's5'), tap('s5', 's6'), tap('s6', 's7'), tap('s7', 's8')],
  },
  {
    id: 'dv-player', cat: CAT, name: 'UX de player de música (escuro)', desc: 'Telas escuras com toques em pílulas vermelhas: biblioteca, playlist, tocando agora, letra e fila.',
    els: [
      tela('lib', 'Biblioteca', 0, 0, ['barra: Sua biblioteca', 'abas: Playlists | Artistas | Álbuns', 'lista: 5', 'menu: Início | Buscar | Biblioteca'], { escuro: true, numero: 1 }),
      tela('pl', 'Playlist', 320, 0, ['barra: Para treinar', 'imagem: Capa', 'botao: Tocar', 'lista: 4'], { escuro: true, numero: 2 }),
      tela('now', 'Tocando agora', 640, 0, ['barra: Tocando', 'player: Nome da música'], { escuro: true, numero: 3 }),
      tela('ly', 'Letra', 960, -230, ['barra: Letra', 'texto: Primeira linha da letra', 'texto', 'texto', 'texto'], { escuro: true, numero: 4 }),
      tela('q', 'Fila', 960, 250, ['barra: A seguir', 'lista: 6'], { escuro: true, numero: 5 }),
      { tipo: 'nota', x: 0, y: 450, largura: 280, altura: 120, rotulo: 'GESTOS', cor: 'rosa', texto: 'TAP abre · SWIPE para cima mostra a letra · segurar arrasta na fila.' },
    ],
    links: [tap('lib', 'pl', 'TAP', { cor: 'rosa' }), tap('pl', 'now', 'TAP', { cor: 'rosa' }), tap('now', 'ly', 'SWIPE ↑', { cor: 'rosa' }), tap('now', 'q', 'TAP', { cor: 'rosa' })],
  },
  {
    id: 'dv-desafio', cat: CAT, name: 'Fluxo de desafio com passos numerados', desc: 'Atividade em 6 passos com números nas setas e legenda dos estados no rodapé.',
    els: [
      tela('d1', 'Lista de desafios', 0, 0, ['barra: Desafios', 'abas: Ativos | Concluídos', 'cartoes: 4'], { numero: 1 }),
      tela('d2', 'Detalhe do desafio', 300, 0, ['barra: 30 dias de leitura', 'imagem', 'texto', 'botao: Participar'], { numero: 2 }),
      tela('d3', 'Registrar atividade', 600, 0, ['barra: Hoje', 'campo: Páginas lidas', 'campo: Foto (opcional)', 'botao: Salvar'], { numero: 3 }),
      dec('ok', 'Meta do dia?', 900, 160),
      tela('d4', 'Progresso', 1200, -120, ['barra: Progresso', 'grafico', 'lista: 3 Dias'], { numero: 4 }),
      tela('d5', 'Lembrete', 1200, 380, ['barra: Lembrete', 'texto: Faltam 12 páginas', 'botao: Registrar agora'], { numero: 5 }),
      tela('d6', 'Ranking', 1500, -120, ['barra: Ranking', 'avatar: Você · 3º', 'lista: 5'], { numero: 6 }),
      { tipo: 'nota', x: 0, y: 470, largura: 520, altura: 110, rotulo: 'LEGENDA', cor: 'cinza', texto: '1–6: ordem dos passos · Verde: meta batida · Rosa: lembrete · Tracejado: volta para registrar.' },
    ],
    links: [n('d1', 'd2', 1), n('d2', 'd3', 2), n('d3', 'ok', 3), L('ok', 'd4', 'SIM', { cor: 'verde' }), L('ok', 'd5', 'NÃO', { cor: 'rosa' }), n('d4', 'd6', 4), L('d5', 'd3', undefined, { tracejada: true })],
  },
  {
    id: 'dv-ia', cat: CAT, name: 'Arquitetura de informação (app de vídeos)', desc: 'Mapa de todas as abas e telas de um app de vídeos: início, shorts, inscrições, biblioteca e conta.',
    els: [
      { tipo: 'hub', ref: 'H', titulo: 'App de vídeos', icone: 'celular', cor: 'acento', x: 640, y: 0 },
      { tipo: 'grupo', ref: 'g1', titulo: 'Início', icone: 'casa', cor: 'rosa', x: 0, y: 260, linhas: ['Feed recomendado', 'Filtros por tema', 'Vídeo | player, comentários', 'Canal | vídeos, playlists, sobre'] },
      { tipo: 'grupo', ref: 'g2', titulo: 'Shorts', icone: 'celular', cor: 'rosa', x: 290, y: 260, linhas: ['Feed vertical', 'Curtir e comentar', 'Remix'] },
      { tipo: 'grupo', ref: 'g3', titulo: 'Criar', icone: 'camera', cor: 'roxo', x: 580, y: 260, linhas: ['Enviar vídeo', 'Gravar short', 'Ao vivo'] },
      { tipo: 'grupo', ref: 'g4', titulo: 'Inscrições', icone: 'usuarios', cor: 'azul', x: 870, y: 260, linhas: ['Canais seguidos', 'Novos vídeos', 'Notificações'] },
      { tipo: 'grupo', ref: 'g5', titulo: 'Biblioteca', icone: 'armazenamento', cor: 'verde', x: 1160, y: 260, linhas: ['Histórico', 'Assistir depois', 'Playlists', 'Downloads'] },
      { tipo: 'grupo', ref: 'g6', titulo: 'Conta', icone: 'usuario', cor: 'cinza', x: 640, y: 520, linhas: ['Perfil', 'Assinatura', 'Privacidade', 'Ajuda'] },
    ],
    links: [L('H', 'g1'), L('H', 'g2'), L('H', 'g3'), L('H', 'g4'), L('H', 'g5'), L('H', 'g6', undefined, { tracejada: true }), L('g4#2', 'g1#3', 'ABRE VÍDEO', { cor: 'azul' })],
  },
  {
    id: 'dv-tokens', cat: CAT, name: 'Tokens de design com alias por marca', desc: 'Cores primitivas ligadas linha a linha aos tokens de três marcas, com pílulas ALIAS.',
    els: [
      { tipo: 'grupo', ref: 'P', titulo: 'Primitivos', icone: 'codigo', cor: 'cinza', x: 0, y: 60, largura: 260, linhas: ['red/500 | #E60000', 'red/700 | #A80000', 'teal/500 | #00B2A9', 'purple/600 | #5C2D91', 'grey/900 | #1A1A1A', 'white | #FFFFFF'] },
      { tipo: 'grupo', ref: 'A', titulo: 'Marca A', icone: 'alvo', cor: 'rosa', x: 520, y: 0, largura: 260, linhas: ['color/primary | red/500', 'color/primary-hover | red/700', 'color/text | grey/900', 'color/surface | white'] },
      { tipo: 'grupo', ref: 'B', titulo: 'Marca B', icone: 'alvo', cor: 'roxo', x: 520, y: 260, largura: 260, linhas: ['color/primary | purple/600', 'color/accent | teal/500', 'color/text | white'] },
      { tipo: 'grupo', ref: 'C', titulo: 'Marca C', icone: 'alvo', cor: 'verde', x: 520, y: 480, largura: 260, linhas: ['color/primary | teal/500', 'color/text | grey/900'] },
      { tipo: 'grupo', ref: 'U', titulo: 'Componentes', icone: 'container', cor: 'azul', x: 1040, y: 200, largura: 240, linhas: ['Botão | color/primary', 'Link | color/accent', 'Texto | color/text', 'Card | color/surface'] },
    ],
    links: [
      L('P#1', 'A#1', 'ALIAS', { etiqueta: 'pilula', cor: 'rosa' }), L('P#2', 'A#2', 'ALIAS', { etiqueta: 'pilula', cor: 'rosa' }), L('P#5', 'A#3'), L('P#6', 'A#4'),
      L('P#4', 'B#1', 'ALIAS', { etiqueta: 'pilula', cor: 'roxo' }), L('P#3', 'B#2'), L('P#6', 'B#3'),
      L('P#3', 'C#1', 'ALIAS', { etiqueta: 'pilula', cor: 'verde' }), L('P#5', 'C#2'),
      L('A#1', 'U#1', undefined, { tracejada: true }), L('B#2', 'U#2', undefined, { tracejada: true }), L('A#3', 'U#3', undefined, { tracejada: true }), L('A#4', 'U#4', undefined, { tracejada: true }),
    ],
  },
  {
    id: 'dv-linhagem', cat: CAT, name: 'Linhagem de dados em raias', desc: 'Do arquivo bruto ao painel: armazenamento, BigQuery, catálogo, notebook e Power BI, com status, dono e prévia.',
    els: [
      { tipo: 'raias', ref: 'R', titulo: 'Linhagem: vendas', raias: ['Cloud Storage', 'BigQuery', 'Catálogo e notebook', 'Power BI'], x: -40, y: -60 },
      { tipo: 'dado', ref: 'raw', titulo: 'vendas_raw.csv', origem: 'storage', situacao: 'Ativo', dono: 'Integrações', atualizado: 'Hoje 06:00', tamanho_dados: '820 MB', raia: 'Cloud Storage', valores: [3, 4, 4, 5, 6, 6, 7] },
      { tipo: 'dado', ref: 'stg', titulo: 'stg_vendas', origem: 'bigquery', situacao: 'Ativo', dono: 'Eng. de dados', atualizado: 'Hoje 06:20', linhas_dados: '3,4 mi', raia: 'BigQuery', campos: ['pedido_id', 'cliente_id', 'valor', 'data'] },
      { tipo: 'dado', ref: 'fct', titulo: 'fct_vendas_dia', origem: 'bigquery', situacao: 'Lento', dono: 'Eng. de dados', atualizado: 'Hoje 06:45', linhas_dados: '18 mil', raia: 'BigQuery', valores: [8, 9, 7, 11, 12, 10, 14, 13] },
      { tipo: 'dado', ref: 'cat', titulo: 'Glossário: Receita', origem: 'atlas', situacao: 'Ativo', dono: 'Governança', atualizado: 'Ontem', raia: 'Catálogo e notebook' },
      { tipo: 'dado', ref: 'nb', titulo: 'previsao_vendas.ipynb', origem: 'jupyter', situacao: 'Erro', dono: 'Ciência de dados', atualizado: 'Hoje 07:10', raia: 'Catálogo e notebook' },
      { tipo: 'dado', ref: 'bi', titulo: 'Painel comercial', origem: 'powerbi', situacao: 'Ativo', dono: 'Comercial', atualizado: 'Hoje 07:30', raia: 'Power BI', valores: [10, 12, 11, 14, 16, 15, 18, 21] },
    ],
    links: [L('raw', 'stg', 'CARGA', { animada: true, cor: 'azul' }), L('stg', 'fct', 'dbt'), L('fct', 'bi', 'DIÁRIO', { animada: true, cor: 'amarelo' }), L('fct', 'nb'), L('cat', 'fct', 'DEFINE', { tracejada: true })],
  },
  {
    id: 'dv-pipeline', cat: CAT, name: 'Pipeline de agentes de IA', desc: 'Do design ao código testado: Figma, Claude, shadcn/ui, Codex revisando e Playground, com conector MCP.',
    els: [
      { tipo: 'agente', ref: 'fig', titulo: 'Ler o design', ferramenta: 'figma', prompt: 'Exportar o frame “Checkout” com tokens e medidas.', entradas: ['Link do frame'], saidas: ['Layout', 'Tokens'], x: 0, y: 80, numero: 1 },
      { tipo: 'agente', ref: 'mcp', titulo: 'Contexto do projeto', ferramenta: 'mcp', prompt: 'Ler o repositório, o README e os componentes que já existem.', entradas: ['Pasta do projeto'], saidas: ['Contexto'], x: 0, y: 380, numero: 2 },
      { tipo: 'agente', ref: 'cl', titulo: 'Gerar a tela', ferramenta: 'claude', prompt: 'Criar a tela Checkout em React + Tailwind usando os componentes do projeto e os tokens recebidos.', entradas: ['Layout', 'Tokens', 'Contexto'], saidas: ['Código'], x: 420, y: 200, numero: 3 },
      { tipo: 'agente', ref: 'ui', titulo: 'Componentes', ferramenta: 'shadcn', prompt: 'Adicionar Button, Input, Card e Sheet.', entradas: ['Código'], saidas: ['Código com UI'], x: 840, y: 60, numero: 4 },
      { tipo: 'agente', ref: 'cx', titulo: 'Revisar', ferramenta: 'codex', prompt: 'Revisar acessibilidade, estados de erro e tipos. Listar o que mudar.', entradas: ['Código com UI'], saidas: ['Ajustes'], x: 840, y: 360, numero: 5 },
      { tipo: 'agente', ref: 'pg', titulo: 'Testar no navegador', ferramenta: 'playground', prompt: 'Abrir a tela, preencher o formulário e tirar print de cada estado.', entradas: ['Ajustes'], saidas: ['Prints', 'Relatório'], x: 1260, y: 200, numero: 6 },
    ],
    links: [
      L('fig', 'cl', undefined, { de_linha: 1, para_linha: 1, cor: 'rosa' }), L('fig', 'cl', undefined, { de_linha: 2, para_linha: 2, cor: 'rosa' }), L('mcp', 'cl', undefined, { de_linha: 1, para_linha: 3, cor: 'roxo' }),
      L('cl', 'ui', undefined, { de_linha: 1, para_linha: 1, animada: true }), L('ui', 'cx', undefined, { de_linha: 1, para_linha: 1 }), L('cx', 'pg', undefined, { de_linha: 1, para_linha: 1, cor: 'verde' }),
    ],
  },
  {
    id: 'dv-roadmap', cat: CAT, name: 'Mapa de estudo (roadmap de JavaScript)', desc: 'Mapa mental roxo: fundamentos, DOM, assíncrono, ferramentas e frameworks, com o que estudar em cada ramo.',
    els: [
      pill('js', 'JavaScript', 620, 320, 'roxo', { largura: 240, altura: 76, tamanho: 'l' }),
      pill('b1', 'Fundamentos', 260, 60), pill('b2', 'DOM e eventos', 260, 330), pill('b3', 'Assíncrono', 260, 600),
      pill('b4', 'Ferramentas', 1060, 60), pill('b5', 'Frameworks', 1060, 330), pill('b6', 'Testes', 1060, 600),
      { tipo: 'nota', ref: 'n1', x: -80, y: 0, largura: 260, altura: 120, cor: 'roxo', texto: 'Variáveis, tipos, funções, arrays, objetos, escopo e closures.' },
      { tipo: 'nota', ref: 'n2', x: -80, y: 280, largura: 260, altura: 110, cor: 'roxo', texto: 'Selecionar, criar e mudar elementos; eventos e formulários.' },
      { tipo: 'nota', ref: 'n3', x: -80, y: 550, largura: 260, altura: 110, cor: 'roxo', texto: 'Promises, async/await, fetch e tratamento de erros.' },
      { tipo: 'nota', ref: 'n4', x: 1320, y: 0, largura: 260, altura: 110, cor: 'roxo', texto: 'npm, Vite, Git, ESLint e TypeScript.' },
      { tipo: 'nota', ref: 'n5', x: 1320, y: 280, largura: 260, altura: 110, cor: 'roxo', texto: 'React primeiro; depois Next.js para sites e apps completos.' },
      { tipo: 'nota', ref: 'n6', x: 1320, y: 550, largura: 260, altura: 110, cor: 'roxo', texto: 'Vitest para funções, Playwright para telas.' },
    ],
    links: [
      ...['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].map((b) => L('js', b, undefined, { cor: 'roxo', espessura: 2 })),
      L('b1', 'n1', undefined, { cor: 'roxo', tracejada: true }), L('b2', 'n2', undefined, { cor: 'roxo', tracejada: true }), L('b3', 'n3', undefined, { cor: 'roxo', tracejada: true }),
      L('b4', 'n4', undefined, { cor: 'roxo', tracejada: true }), L('b5', 'n5', undefined, { cor: 'roxo', tracejada: true }), L('b6', 'n6', undefined, { cor: 'roxo', tracejada: true }),
    ],
  },
];

/** Painéis HUD e cartazes (referências de painel escuro com anéis, pessoas e mapa; cartaz solar com chips de vidro). */
const W = (ref: string, widget: string, x: number, y: number, more: El = {}): El => ({ tipo: 'widget', ref, widget, x, y, escuro: true, ...more });
export const TEMPLATES_HUD: T[] = [
  {
    id: 'hud-implantacao', cat: 'Painéis e IA', name: 'Painel HUD de implantação (escuro)', desc: 'Anéis de meta, equipe em campo, ranking, alertas e a cidade em 3D neon, como um painel de jogo.',
    els: [
      { tipo: 'cena', ref: 'S', titulo: 'Mapa da operação', estilo: 'neon', destaque: 'vermelho', x: 470, y: 0, largura: 620, altura: 470, angulo: 40, inclinacao: 34,
        pecas: [
          { ref: 'a', peca: 'predio', x_m: -6, z_m: -4, rotulo: 'Torre A', quantidade: 6, destaque: true }, { ref: 'b', peca: 'predio', x_m: 0, z_m: -5, rotulo: 'Torre B', quantidade: 4 },
          { ref: 'c', peca: 'fabrica', x_m: 6, z_m: 1, rotulo: 'Centro de distribuição' }, { ref: 'd', peca: 'casa', x_m: -6, z_m: 4, rotulo: 'Base de campo' },
          { ref: 'e', peca: 'van', x_m: 1, z_m: 5, giro: 90 }, { ref: 'f', peca: 'torre', x_m: 9, z_m: -6 },
        ],
        ligacoes_cena: [{ de: 'd', para: 'a', tipo: 'rota' }, { de: 'c', para: 'b', tipo: 'dados' }, { de: 'f', para: 'c', tipo: 'energia' }] },
      W('k1', 'anel', 0, 0, { titulo: 'Instalações', valor: 72, maximo: 100, unidade: '%', detalhe: '36 de 50', cor: 'rosa' }),
      W('k2', 'anel', 235, 0, { titulo: 'SLA de atendimento', valor: 94, maximo: 100, unidade: '%', detalhe: 'meta 90%', cor: 'verde' }),
      W('p1', 'pessoa', 0, 250, { titulo: 'Marina Costa', detalhe: 'Gerente de implantação', ligado: true, cor: 'rosa', linhas: [{ nome: 'Projetos', valor: '12' }, { nome: 'No prazo', valor: '92%' }, { nome: 'Equipe', valor: '8' }] }),
      W('p2', 'pessoa', 0, 465, { titulo: 'Rafael Nunes', detalhe: 'Líder de campo', ligado: false, cor: 'azul', linhas: [{ nome: 'Visitas', valor: '31' }, { nome: 'Pendentes', valor: '4' }, { nome: 'Nota', valor: '4,8' }] }),
      W('r', 'ranking', 1110, 0, { titulo: 'Ranking de equipes', unidade: 'pts', cor: 'rosa', linhas: [{ nome: 'Equipe Norte', valor: '980' }, { nome: 'Equipe Sul', valor: '860' }, { nome: 'Equipe Leste', valor: '720' }, { nome: 'Equipe Oeste', valor: '540' }] }),
      W('s', 'status', 1110, 240, { titulo: 'Alertas', linhas: [{ nome: 'Torre A · inversor', status: 'Alerta', valor: '12 min' }, { nome: 'Van 03 · rota', status: 'Aviso', valor: '+18 min' }, { nome: 'CD · estoque', status: 'OK', valor: '98%' }] }),
      W('m', 'linha', 470, 490, { titulo: 'Entregas por dia', valores: [18, 22, 19, 26, 31, 28, 35], rotulos: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'], tendencia: '+12%', unidade: 'entregas', cor: 'rosa', largura: 620, altura: 180 }),
    ],
  },
  {
    id: 'hud-casa', cat: 'Painéis e IA', name: 'Painel escuro da casa em arame (HUD)', desc: 'Casa e prédio em arame vermelho, vencedor da semana, ranking, alertas e a tela de mídia com cronômetro.',
    els: [
      { tipo: 'cena', ref: 'S', titulo: 'Casa do Wang — vistoria', estilo: 'neon', destaque: 'vermelho', x: 300, y: 0, largura: 600, altura: 460, angulo: 42, inclinacao: 32,
        pecas: [{ ref: 'h', peca: 'casa_moderna', x_m: -2, z_m: 0, rotulo: 'Cozinha', destaque: true }, { ref: 'p', peca: 'predio', x_m: 9, z_m: -6, quantidade: 5, rotulo: 'Bloco B' },
          { ref: 'c', peca: 'carro', x_m: 5, z_m: 5, giro: 90 }, { ref: 'a', peca: 'arvore', x_m: -9, z_m: 5 }],
        ligacoes_cena: [{ de: 'h', para: 'p', tipo: 'dados' }, { de: 'c', para: 'h', tipo: 'rota' }] },
      W('v', 'anel', 0, 0, { titulo: 'Vencedor da semana', valor: 87, maximo: 100, unidade: 'pts', detalhe: 'Equipe Wang', cor: 'rosa' }),
      W('k', 'metrica', 0, 250, { titulo: 'Tarefas concluídas', valor: 1051, unidade: '', tendencia: '+14%', valores: [620, 700, 760, 820, 900, 980, 1051], cor: 'rosa' }),
      W('r', 'ranking', 920, 0, { titulo: 'Ajuda mútua', unidade: 'pts', cor: 'rosa', linhas: [{ nome: 'Li Long', valor: '1051' }, { nome: 'Qi Wang', valor: '930' }, { nome: 'Shou Xu', valor: '812' }] }),
      W('s', 'status', 920, 240, { titulo: 'Notícias', linhas: [{ nome: 'Coleta seletiva · Bloco B', status: 'OK', valor: '08:10' }, { nome: 'Vazamento · cozinha', status: 'Alerta', valor: '09:42' }, { nome: 'Mutirão sábado', status: 'Aviso', valor: '14:00' }] }),
      W('m', 'midia', 300, 480, { titulo: 'Karaokê da comunidade — faixa 12', detalhe: 'Sala de festas · ao vivo', unidade: '03:29:11', valor: 46, rotulos: ['Anterior', 'Próxima'], cor: 'rosa', largura: 600, altura: 230 }),
    ],
  },
  {
    id: 'hud-cartaz-solar', cat: 'Painéis e IA', name: 'Cartaz de energia solar', desc: 'Pôster verde com chips de vidro, a casa solar em 3D e os números que vendem a proposta.',
    els: [
      { tipo: 'widget', ref: 'c', widget: 'cartaz', x: 0, y: 0, largura: 380, altura: 470, cor: 'verde', titulo: 'Sua conta de luz até 95% menor', detalhe: 'Placas no telhado, bateria para a noite e app para acompanhar', valores: [120, 180, 260, 330, 420, 480], linhas: [{ nome: 'Retorno', valor: '4 anos' }, { nome: 'Geração', valor: '1.250 kWh/mês' }, { nome: 'CO₂ evitado', valor: '6 t/ano' }] },
      { tipo: 'cena', ref: 'S', titulo: 'Casa com placas e bateria', estilo: 'realista', destaque: 'verde', fundo: 'nenhum', x: 410, y: 0, largura: 520, altura: 470, angulo: 35, inclinacao: 30, rotulos_cena: 'nomes',
        pecas: [{ ref: 'h', peca: 'casa_moderna', x_m: 0, z_m: 0, placas_teto: 12, rotulo: 'Placas no telhado', detalhe: '12 × 550 W' }, { ref: 'b', peca: 'bateria', x_m: 5, z_m: 3, rotulo: 'Bateria', detalhe: 'Guarda a energia do dia', destaque: true }, { ref: 'i', peca: 'inversor', x_m: 4, z_m: -1, rotulo: 'Inversor' }, { ref: 'car', peca: 'carro', x_m: -5, z_m: 4 }, { ref: 'ch', peca: 'carregador', x_m: -3, z_m: 5, rotulo: 'Carregador do carro' }, { ref: 't', peca: 'arvore', x_m: -6, z_m: -3 }],
        ligacoes_cena: [{ de: 'h', para: 'i', tipo: 'energia' }, { de: 'i', para: 'b', tipo: 'energia' }, { de: 'i', para: 'ch', tipo: 'energia' }] },
    ],
  },
];
