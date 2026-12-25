/**
 * Workspace de programação: transforma o índice do projeto (linguagens, tecnologias, módulos,
 * quem importa quem, telas, APIs, tabelas) num quadro completo, usando os elementos que o trama já tem:
 * métricas, rosca, ranking, cards de arquitetura ligados, explorador de arquivos, editor, terminal e sessões.
 */
import type { ProjArea, ProjectIndex } from '../platform';
import type { Template } from '../screens/canvas/templates';
import { projectTemplate } from './devProject';

type El = Record<string, unknown>;
const AREA: Record<ProjArea, { tag: string; cor: string; icone: string; col: number }> = {
  front: { tag: 'FRONT', cor: 'azul', icone: 'tela', col: 0 }, back: { tag: 'BACK', cor: 'verde', icone: 'api', col: 1 }, dados: { tag: 'DADOS', cor: 'laranja', icone: 'banco', col: 2 },
  infra: { tag: 'INFRA', cor: 'roxo', icone: 'nuvem', col: 3 }, testes: { tag: 'TESTES', cor: 'rosa', icone: 'check', col: 3 }, docs: { tag: 'DOCS', cor: 'cinza', icone: 'doc', col: 3 }, config: { tag: 'CONFIG', cor: 'cinza', icone: 'engrenagem', col: 3 },
};
const mil = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(1).replace('.', ',')} mil` : n.toLocaleString('pt-BR'));

/** Porta em que o projeto costuma subir (0 quando não parece ter interface web). O botão Rodar corrige se for outra. */
export function portaDoProjeto(p: Pick<ProjectIndex, 'framework' | 'mobile' | 'tecnologias' | 'screens' | 'scripts'>): number {
  if (p.mobile) return 0;
  const fw = p.framework, tec = p.tecnologias.map((t) => t.nome.toLowerCase());
  const tem = (re: RegExp) => tec.some((t) => re.test(t));
  if (/^next|nuxt/.test(fw) || tem(/^(next|nuxt|remix|create react app)/)) return 3000;
  if (fw === 'angular' || tem(/^angular/)) return 4200;
  if (tem(/^astro/)) return 4321;
  if (['sveltekit', 'vue', 'react', 'react-router'].includes(fw) || tem(/^(vite|svelte|vue)/)) return 5173;
  if (tem(/^(django|fastapi)/)) return 8000;
  if (tem(/^flask/)) return 5000;
  const roda = p.scripts.some((s) => /^(dev|start|serve)$/.test(typeof s === 'string' ? s : s.nome));
  return p.screens.length && roda ? 3000 : 0;
}

export function workspaceTemplate(p: ProjectIndex): Template {
  const els: El[] = []; const links: El[] = [];
  const pasta = p.root;
  // 1. Visão geral: explorador, números, linguagens, módulos e tecnologias.
  els.push({ tipo: 'texto', x: 0, y: -70, largura: 900, texto: `${p.name}${p.versao ? `  v${p.versao}` : ''} · ${p.frameworkLabel || p.linguagens[0]?.nome || 'Projeto'}${p.descricao ? `\n${p.descricao}` : ''}` });
  els.push({ tipo: 'arquivos', ref: 'fx', x: 0, y: 0, largura: 300, altura: 580, titulo: p.name, pasta });
  const nums: [string, number, string, string][] = [['Arquivos', p.arquivos, 'azul', ''], ['Linhas de código', p.linhas, 'roxo', ''], ['Dependências', p.dependencias, 'laranja', ''], ['Telas', p.screens.length, 'verde', ''], ['APIs', p.apis.length, 'rosa', ''], ['Pendências (TODO)', p.todos, 'amarelo', '']];
  nums.forEach(([titulo, valor, cor], i) => els.push({ tipo: 'widget', widget: 'metrica', x: 340 + i * 214, y: 0, largura: 200, altura: 124, titulo, valor, cor }));
  if (p.linguagens.length) els.push({ tipo: 'widget', widget: 'rosca', x: 340, y: 144, largura: 414, altura: 250, titulo: 'Linguagens (linhas)', cor: 'azul', linhas: p.linguagens.slice(0, 6).map((l) => ({ nome: l.nome, valor: String(l.linhas || l.arquivos) })) });
  if (p.modulos.length) els.push({ tipo: 'widget', widget: 'ranking', x: 768, y: 144, largura: 414, altura: 250, titulo: 'Maiores partes do projeto', unidade: 'linhas', cor: 'roxo', linhas: [...p.modulos].sort((a, b) => b.linhas - a.linhas).slice(0, 5).map((m) => ({ nome: m.nome, valor: String(m.linhas) })) });
  if (p.areas.length) els.push({ tipo: 'widget', widget: 'barras', x: 1196, y: 144, largura: 414, altura: 250, titulo: 'Onde está o código (arquivos)', cor: 'verde', valores: p.areas.slice(0, 6).map((a) => a.arquivos), rotulos: p.areas.slice(0, 6).map((a) => AREA[a.id]?.tag ?? a.id) });
  if (p.tecnologias.length) els.push({ tipo: 'grupo', ref: 'tec', titulo: `Tecnologias (${p.tecnologias.length})`, icone: 'camadas', cor: 'azul', x: 340, y: 414, largura: 300, linhas: p.tecnologias.slice(0, 14).map((t) => ({ nome: t.nome, detalhe: AREA[t.area]?.tag ?? '' })) });
  // Gerenciador faltando (ex.: pnpm): o aviso vai no título e o card fica amarelo, sem virar uma linha de comando (0.29.1).
  if (p.scripts.length) els.push({ tipo: 'grupo', ref: 'cmd', titulo: p.faltaGerenciador ? `Comandos · falta o ${p.faltaGerenciador}` : 'Comandos', icone: 'terminal', cor: p.faltaGerenciador ? 'amarelo' : 'verde', x: 654, y: 414, largura: 300, linhas: [...p.scripts.slice(0, 10).map((s) => (typeof s === 'string' ? { nome: s } : { nome: `${p.gerenciador === 'yarn' ? 'yarn' : `${p.gerenciador || 'npm'} run`} ${s.nome}`, detalhe: s.comando }))] });
  if (p.maiores.length) els.push({ tipo: 'grupo', ref: 'big', titulo: 'Maiores arquivos', icone: 'doc', cor: 'laranja', x: 968, y: 414, largura: 320, linhas: p.maiores.slice(0, 8).map((m) => ({ nome: m.arquivo.split('/').slice(-2).join('/'), detalhe: `${mil(m.linhas)} linhas` })) });
  if (p.env.length) els.push({ tipo: 'grupo', ref: 'env', titulo: 'Variáveis de ambiente (só os nomes)', icone: 'cadeado', cor: 'cinza', x: 1302, y: 414, largura: 308, linhas: p.env.slice(0, 10).map((k) => ({ nome: k })) });
  // 2. Bancada: editor no arquivo de entrada, terminal e sessões na nuvem.
  const X2 = 1670;
  const abrir = p.entradas[0] || p.leiame;
  els.push({ tipo: 'editor_codigo', ref: 'ed', x: X2, y: 0, largura: 820, altura: 520, titulo: abrir ? abrir.split('/').pop() : 'Editor de código', pasta, ...(abrir ? { arquivo: abrir } : {}) });
  els.push({ tipo: 'terminal', ref: 'tm', x: X2, y: 550, largura: 820, altura: 340, titulo: 'Terminal', ferramenta: 'shell', pasta });
  els.push({ tipo: 'sessoes_nuvem', ref: 'ss', x: X2 + 850, y: 0, largura: 420, altura: 520, titulo: 'Sessões na nuvem', pasta });
  els.push({ tipo: 'ao_vivo', ref: 'lv', x: X2 + 850, y: 550, largura: 420, altura: 340, titulo: 'Projeto ao vivo', pasta, acompanhando: true });
  // 0.22: espaço de dev pronto. A interface (o app rodando) e o Raio-X já nascem ligados à mesma pasta.
  const porta = portaDoProjeto(p);
  let X3 = X2 + 1330;
  // 0.41: a Frota ao lado do Projeto ao vivo: os agentes trabalhando agora, e o que se junta aparece nele.
  els.push({ tipo: 'frota', ref: 'fr', x: X3, y: 0, largura: 360, altura: 890, titulo: 'Frota', pasta });
  links.push({ de: 'fr', para: 'lv', rotulo: 'JUNTA', etiqueta: 'pilula', cor: 'laranja' });
  X3 += 390;
  if (porta) {
    els.push({ tipo: 'interface', ref: 'ui', x: X3, y: 0, largura: 640, altura: 890, titulo: 'Interface ao vivo', url: pasta ? `http://localhost:${porta}` : `${typeof window !== 'undefined' ? window.location.origin : ''}/exemplo-interface.html`, pasta });
    links.push({ de: 'ed', para: 'ui', rotulo: 'MOSTRA', etiqueta: 'pilula', cor: 'verde' });
    X3 += 670;
  }
  els.push({ tipo: 'raio_x', ref: 'rx', x: X3, y: 0, largura: 520, altura: 890, titulo: 'Raio-X', pasta });
  // 0.29: o que os agentes (Claude Code, Codex, Gemini, Cursor, Antigravity) fizeram nesta pasta.
  els.push({ tipo: 'sessoes_agentes', ref: 'ag', x: X3 + 550, y: 0, largura: 980, altura: 600, titulo: 'Sessões dos agentes', pasta });
  links.push({ de: 'ag', para: 'tm', rotulo: 'RETOMA', etiqueta: 'pilula', cor: 'azul', tracejado: true });
  links.push({ de: 'fx', para: 'ed', cor: 'cinza', tracejado: true });
  links.push({ de: 'ed', para: 'tm', rotulo: 'RODA', etiqueta: 'pilula', cor: 'verde' });
  // 3. Arquitetura: cada parte do projeto é um card na coluna da sua área, ligado a quem ele importa.
  const Y3 = 980;
  els.push({ tipo: 'texto', x: 0, y: Y3 - 70, largura: 900, texto: 'Arquitetura · as partes do projeto e quem usa quem (o número é quantas importações)' });
  const count = [0, 0, 0, 0];
  const ref = new Map<string, string>();
  p.modulos.slice(0, 14).forEach((m, i) => {
    const a = AREA[m.area] ?? AREA.config;
    const r = 'm' + i; ref.set(m.nome, r);
    els.push({
      tipo: 'card', ref: r, x: a.col * 420, y: Y3 + count[a.col]++ * 190, largura: 300, altura: 160, titulo: m.nome, icone: a.icone, cor: a.cor, acabamento: 'dividido',
      texto: `${m.arquivos} arquivos · ${mil(m.linhas)} linhas${m.linguagem ? `\n${m.linguagem}` : ''}`, etiquetas: [{ texto: a.tag, cor: a.cor }],
    });
  });
  for (const l of p.ligacoes) { const de = ref.get(l.de), para = ref.get(l.para); if (de && para) links.push({ de, para, rotulo: String(l.n), etiqueta: 'pilula', cor: 'cinza' }); }
  // 4. Telas, APIs e tabelas (o mapa de fluxo que já existia), abaixo da arquitetura.
  const Y4 = Y3 + Math.max(1, ...count) * 190 + 160;
  const flow = projectTemplate(p);
  const hasFlow = p.screens.length || p.apis.length || p.tables.length;
  if (hasFlow) {
    els.push({ tipo: 'texto', x: 0, y: Y4 - 70, largura: 900, texto: `Telas e fluxo · ${p.screens.length} telas, ${p.apis.length} APIs, ${p.tables.length} tabelas` });
    for (const e of flow.els) { if (e.ref === 'info') continue; els.push({ ...e, y: Number(e.y ?? 0) + Y4 }); }
    links.push(...(flow.links ?? []));
  }
  if (p.cortado) els.push({ tipo: 'nota', x: 0, y: -260, largura: 360, altura: 130, cor: 'amarelo', rotulo: 'PROJETO GRANDE', texto: 'Li os primeiros 25 mil arquivos. O explorador mostra todas as pastas mesmo assim.' });
  return { id: 'ws-' + Date.now().toString(36), cat: 'Dev e produto', name: p.name, desc: p.frameworkLabel || 'Projeto de código', els, links, daPessoa: true };
}

/** Projeto de exemplo, para ver o workspace no navegador (sem pasta de verdade). */
export const DEMO_INDEX: ProjectIndex = {
  root: '', name: 'loja-exemplo', descricao: 'Loja online com painel e pagamentos', versao: '1.4.0', framework: 'next-app', frameworkLabel: 'Next.js (App Router)', mobile: false, files: 312,
  arquivos: 312, linhas: 48210, dependencias: 64, todos: 17, testes: 38, cortado: false, ms: 900,
  linguagens: [{ nome: 'TypeScript (React)', cor: '#3178C6', arquivos: 120, linhas: 22100 }, { nome: 'TypeScript', cor: '#3178C6', arquivos: 84, linhas: 14800 }, { nome: 'Python', cor: '#3776AB', arquivos: 22, linhas: 5200 }, { nome: 'CSS', cor: '#8B5CF6', arquivos: 18, linhas: 3100 }, { nome: 'SQL', cor: '#E38C00', arquivos: 12, linhas: 1900 }],
  areas: [{ id: 'front', nome: 'Interface', arquivos: 150, linhas: 26000 }, { id: 'back', nome: 'Servidor', arquivos: 78, linhas: 15000 }, { id: 'dados', nome: 'Banco e dados', arquivos: 20, linhas: 2600 }, { id: 'testes', nome: 'Testes', arquivos: 38, linhas: 3900 }, { id: 'infra', nome: 'Infra', arquivos: 9, linhas: 400 }, { id: 'docs', nome: 'Docs', arquivos: 7, linhas: 310 }],
  tecnologias: [{ nome: 'Next.js', area: 'front', cor: '#111', onde: '' }, { nome: 'React', area: 'front', cor: '#149ECA', onde: '' }, { nome: 'Tailwind CSS', area: 'front', cor: '#06B6D4', onde: '' }, { nome: 'Prisma', area: 'dados', cor: '#2D3748', onde: '' }, { nome: 'PostgreSQL', area: 'dados', cor: '#336791', onde: '' }, { nome: 'Stripe', area: 'back', cor: '#635BFF', onde: '' }, { nome: 'FastAPI', area: 'back', cor: '#009688', onde: '' }, { nome: 'Playwright', area: 'testes', cor: '#2EAD33', onde: '' }, { nome: 'Docker', area: 'infra', cor: '#2496ED', onde: '' }],
  modulos: [{ nome: 'src/components', arquivos: 82, linhas: 12400, area: 'front', linguagem: 'TypeScript (React)' }, { nome: 'app', arquivos: 46, linhas: 9800, area: 'front', linguagem: 'TypeScript (React)' }, { nome: 'src/lib', arquivos: 30, linhas: 5200, area: 'back', linguagem: 'TypeScript' }, { nome: 'server', arquivos: 34, linhas: 7100, area: 'back', linguagem: 'TypeScript' }, { nome: 'worker', arquivos: 22, linhas: 5200, area: 'back', linguagem: 'Python' }, { nome: 'prisma', arquivos: 14, linhas: 2100, area: 'dados', linguagem: 'SQL' }, { nome: 'tests', arquivos: 38, linhas: 3900, area: 'testes', linguagem: 'TypeScript' }, { nome: '.github', arquivos: 4, linhas: 180, area: 'infra', linguagem: 'YAML' }],
  ligacoes: [{ de: 'app', para: 'src/components', n: 96 }, { de: 'app', para: 'src/lib', n: 41 }, { de: 'src/components', para: 'src/lib', n: 33 }, { de: 'server', para: 'src/lib', n: 27 }, { de: 'server', para: 'prisma', n: 18 }, { de: 'tests', para: 'app', n: 12 }],
  maiores: [{ arquivo: 'src/components/Checkout.tsx', linhas: 842 }, { arquivo: 'server/pedidos.ts', linhas: 611 }, { arquivo: 'worker/relatorios.py', linhas: 540 }],
  scripts: [{ nome: 'dev', comando: 'next dev' }, { nome: 'build', comando: 'next build' }, { nome: 'test', comando: 'playwright test' }], env: ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'NEXTAUTH_SECRET'], leiame: 'README.md', entradas: ['app/page.tsx'],
  screens: [{ route: '/', file: 'app/page.tsx', title: 'Início', blocks: ['barra: Loja', 'busca: Buscar', 'cartoes: 4'], links: ['/carrinho', '/produto/1'] }, { route: '/produto/[id]', file: 'app/produto/[id]/page.tsx', title: 'Produto (detalhe)', blocks: ['barra: Produto', 'imagem', 'botao: Comprar'], links: ['/carrinho'] }, { route: '/carrinho', file: 'app/carrinho/page.tsx', title: 'Carrinho', blocks: ['barra: Carrinho', 'lista: 3', 'botao: Pagar'], links: ['/checkout'] }, { route: '/checkout', file: 'app/checkout/page.tsx', title: 'Checkout', blocks: ['barra: Pagamento', 'campo: Cartão', 'botao: Confirmar'], links: [] }],
  apis: [{ route: '/api/pedidos', methods: ['GET', 'POST'], file: 'app/api/pedidos/route.ts' }, { route: '/api/pagamento', methods: ['POST'], file: 'app/api/pagamento/route.ts' }],
  tables: [{ name: 'Pedido', file: 'prisma/schema.prisma', fields: [{ name: 'id', type: 'String', key: 'pk' }, { name: 'clienteId', type: 'String', key: 'fk' }, { name: 'total', type: 'Decimal', key: '' }] }, { name: 'Cliente', file: 'prisma/schema.prisma', fields: [{ name: 'id', type: 'String', key: 'pk' }, { name: 'email', type: 'String', key: 'uk' }] }],
};
