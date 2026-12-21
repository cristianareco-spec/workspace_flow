/**
 * Modelos de pipes (0.34): processos de trabalho montados como fluxograma, com fases soltas
 * e cards que andam. Mostram o termômetro (onde trava, onde dá problema) e pipes ligados.
 * No mesmo formato da IA (tipo fase_pipe).
 */
import { dataLocal } from '../../data/formula';

type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const CAT = 'Processos';
const PASSO = 390, LARG = 300, ALT = 400;
const tit = (x: number, y: number, texto: string): El => ({ tipo: 'texto', x, y, largura: 1200, texto, tamanho: 'l' });
type C = { titulo: string; responsavel?: string; dias?: number; estado?: 'atencao' | 'problema'; prazo?: string; campos?: Record<string, string>; checklist?: string[]; notas?: string };
const fase = (ref: string, pipe: string, titulo: string, cor: string, col: number, y: number, cards: C[], more: El = {}): El => ({
  tipo: 'fase_pipe', ref, pipe, titulo, cor, x: col * PASSO, y, largura: LARG, altura: ALT,
  cards_pipe: cards.map(({ dias, ...c }) => ({ ...c, dias_na_fase: dias ?? 0 })), ...more,
});
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo, etiqueta: 'pilula' } : {}), ...more });
/** Prazo relativo a hoje (AAAA-MM-DD). */
const em = (dias: number) => dataLocal(Date.now() + dias * 86400000);

export const TEMPLATES_PIPES: T[] = [
  {
    id: 'pp-vendas-implantacao', cat: CAT, name: 'Pipes ligados: vendas → implantação',
    desc: 'Dois processos soltos no quadro. Quando uma venda chega em Ganho, nasce um card na implantação. O termômetro de cada fase mostra onde trava.',
    els: [
      tit(0, -110, 'Vendas'),
      fase('v1', 'Vendas', 'Lead', 'azul', 0, 0, [
        { titulo: 'Clínica Sorriso', responsavel: 'Ana', dias: 1, campos: { Origem: 'Instagram', Valor: 'R$ 3.200' } },
        { titulo: 'Mercado Bom Preço', responsavel: 'Bruno', dias: 5, campos: { Origem: 'Indicação', Valor: 'R$ 9.800' }, notas: 'Não responde desde segunda.' },
        { titulo: 'Escola Aprender', dias: 0, campos: { Origem: 'Site' } },
      ], { limite_dias: 3 }),
      fase('v2', 'Vendas', 'Contato feito', 'azul', 1, 0, [
        { titulo: 'Padaria Trigo Bom', responsavel: 'Ana', dias: 2, campos: { Valor: 'R$ 2.400' }, checklist: ['Enviar apresentação', 'Agendar visita'] },
        { titulo: 'Academia Força', responsavel: 'Carla', dias: 1, campos: { Valor: 'R$ 5.600' } },
      ], { limite_dias: 4 }),
      fase('v3', 'Vendas', 'Proposta', 'azul', 2, 0, [
        { titulo: 'Loja Azul', responsavel: 'Bruno', dias: 8, estado: 'problema', campos: { Valor: 'R$ 12.000' }, notas: 'Pediu desconto de 30%. Travou na aprovação do diretor.' },
        { titulo: 'Pet Shop Amigo', responsavel: 'Carla', dias: 3, estado: 'atencao', prazo: em(1), campos: { Valor: 'R$ 4.100' } },
        { titulo: 'Construtora Alicerce', responsavel: 'Ana', dias: 1, prazo: em(6), campos: { Valor: 'R$ 18.500' } },
      ], { limite_dias: 5, regras: [
        { quando: 'entrar', fazer: 'exigir', campos: ['Valor'] },
        { quando: 'entrar', fazer: 'preencher', campo: 'Prazo', dias: 5 },
        { quando: 'entrar', fazer: 'subtarefas', itens: ['Montar a proposta', 'Enviar ao cliente'] },
      ] }),
      fase('v4', 'Vendas', 'Ganho', 'verde', 3, 0, [
        { titulo: 'Farmácia Vida', responsavel: 'Ana', dias: 0, campos: { Valor: 'R$ 7.300' } },
      ], { conclusao: true, regras: [
        { quando: 'entrar', fazer: 'avisar', pessoas: ['Diego'], texto: 'Venda ganha: prepare o kickoff' },
      ] }),
      fase('v5', 'Vendas', 'Perdido', 'cinza', 2, 680, [
        { titulo: 'Bar do Zé', responsavel: 'Bruno', dias: 6, campos: { Motivo: 'Preço' } },
      ], { conclusao: true, altura: 220 }),
      { tipo: 'nota', acabamento: 'dobra', x: 3 * PASSO, y: 680, largura: 300, altura: 210, rotulo: 'COMO OS PIPES SE LIGAM', cor: 'amarelo', texto: 'A seta de Ganho até Kickoff liga os dois processos: quando um card chega em Ganho, nasce um card na Implantação, com os mesmos campos. Arraste o card de uma fase para outra, ou abra e use "Mover para".' },
      tit(0, 1040, 'Implantação'),
      fase('i1', 'Implantação', 'Kickoff', 'verde', 0, 1150, [
        { titulo: 'Restaurante Sabor', responsavel: 'Diego', dias: 1, checklist: ['Reunião de início', 'Coletar acessos'] },
      ], { limite_dias: 2 }),
      fase('i2', 'Implantação', 'Configuração', 'verde', 1, 1150, [
        { titulo: 'Ótica Visão', responsavel: 'Diego', dias: 9, estado: 'problema', notas: 'Integração com o ERP deles falhou duas vezes.', checklist: ['Importar clientes', 'Ligar ERP', 'Testar notas fiscais'] },
        { titulo: 'Salão Bela', responsavel: 'Elisa', dias: 3 },
      ], { limite_dias: 7 }),
      fase('i3', 'Implantação', 'Treinamento', 'verde', 2, 1150, [
        { titulo: 'Auto Peças Rápido', responsavel: 'Elisa', dias: 2, prazo: em(2) },
      ], { limite_dias: 5 }),
      fase('i4', 'Implantação', 'No ar', 'verde', 3, 1150, [
        { titulo: 'Livraria Página', responsavel: 'Diego', dias: 4 },
      ], { conclusao: true }),
    ],
    links: [
      L('v1', 'v2'), L('v2', 'v3'), L('v3', 'v4'), L('v3', 'v5', 'não fechou', { tracejada: true }),
      L('v4', 'i1', 'cria card', { cor: 'verde' }),
      L('i1', 'i2'), L('i2', 'i3'), L('i3', 'i4'),
    ],
  },
  {
    id: 'pp-desenvolvimento', cat: CAT, name: 'Pipe de desenvolvimento (bugs e tarefas)',
    desc: 'Triagem até Feito, com volta da revisão. Cada card tem tipo, plataforma e PR; o termômetro mostra onde o time trava e onde mais volta.',
    els: [
      tit(0, -110, 'Desenvolvimento · bugs e tarefas'),
      fase('d1', 'Desenvolvimento', 'Triagem', 'roxo', 0, 0, [
        { titulo: 'Pix duplicado no extrato', dias: 0, estado: 'problema', campos: { Tipo: 'Bug crítico', Plataforma: 'App' } },
        { titulo: 'Exportar extrato em PDF', dias: 2, campos: { Tipo: 'Tarefa', Plataforma: 'Web' } },
      ], { limite_dias: 1 }),
      fase('d2', 'Desenvolvimento', 'A fazer', 'roxo', 1, 0, [
        { titulo: 'Biometria no app', responsavel: 'Claude Code', dias: 1, campos: { Tipo: 'Tarefa', Plataforma: 'Celular', Pontos: '5' } },
        { titulo: 'Atalhos de teclado', dias: 4, campos: { Tipo: 'Melhoria', Plataforma: 'Desktop' } },
      ]),
      fase('d3', 'Desenvolvimento', 'Em andamento', 'roxo', 2, 0, [
        { titulo: 'Login cai no iOS 18', responsavel: 'Codex', dias: 4, estado: 'atencao', campos: { Tipo: 'Bug', Plataforma: 'Celular', Ramo: 'fix/login-ios' }, notas: 'Só acontece com a conta corporativa.' },
        { titulo: 'Relatório lento', responsavel: 'Cursor', dias: 1, campos: { Tipo: 'Bug', Plataforma: 'Web' } },
      ], { limite_dias: 3 }),
      fase('d4', 'Desenvolvimento', 'Revisão', 'roxo', 3, 0, [
        { titulo: 'Corrige cobrança duplicada', responsavel: 'Claude Code', dias: 3, campos: { Tipo: 'Bug', PR: '#212' }, checklist: ['Testes passaram', 'Revisão humana', 'Teste no staging'] },
      ], { limite_dias: 2 }),
      fase('d5', 'Desenvolvimento', 'Feito', 'verde', 4, 0, [
        { titulo: 'Ícone cortado no Windows', dias: 1, campos: { PR: '#205' } },
        { titulo: 'Modo escuro no painel', dias: 2, campos: { PR: '#201' } },
      ], { conclusao: true }),
      { tipo: 'nota', acabamento: 'vidro', x: 2 * PASSO, y: 480, largura: 380, altura: 170, rotulo: 'O QUE O TERMÔMETRO CONTA', cor: 'roxo', texto: 'Verde: em dia. Âmbar: algo pede atenção. Vermelho: cards parados além do limite, atrasados ou com problema. Ao sair de uma fase, o card deixa registrado quanto tempo ficou e se deu problema lá.' },
    ],
    links: [L('d1', 'd2'), L('d2', 'd3'), L('d3', 'd4'), L('d4', 'd5', 'aprovado'), L('d4', 'd3', 'voltou', { tracejada: true, cor: 'rosa' })],
  },
  {
    id: 'pp-compras', cat: CAT, name: 'Pipe de compras e aprovações',
    desc: 'Do pedido ao recebimento, com aprovação do gestor e desvio para reprovado. Campos de valor, fornecedor e centro de custo em cada card.',
    els: [
      tit(0, -110, 'Compras e aprovações'),
      fase('c1', 'Compras', 'Pedido', 'laranja', 0, 0, [
        { titulo: '10 notebooks para o time novo', responsavel: 'Fernanda', dias: 1, campos: { Valor: 'R$ 48.000', 'Centro de custo': 'Tecnologia' } },
        { titulo: 'Cadeiras da recepção', responsavel: 'Gustavo', dias: 0, campos: { Valor: 'R$ 3.900', 'Centro de custo': 'Administrativo' } },
      ]),
      fase('c2', 'Compras', 'Aprovação do gestor', 'laranja', 1, 0, [
        { titulo: 'Licenças de design', responsavel: 'Helena', dias: 6, estado: 'atencao', campos: { Valor: 'R$ 7.200' }, notas: 'Gestor de férias até sexta.' },
      ], { limite_dias: 2 }),
      fase('c3', 'Compras', 'Cotação', 'laranja', 2, 0, [
        { titulo: 'Ar-condicionado sala 3', responsavel: 'Gustavo', dias: 2, checklist: ['Cotação 1', 'Cotação 2', 'Cotação 3'] },
      ], { limite_dias: 5 }),
      fase('c4', 'Compras', 'Comprado', 'laranja', 3, 0, [
        { titulo: 'Monitores 27"', responsavel: 'Fernanda', dias: 3, prazo: em(-1), campos: { Fornecedor: 'Loja Tech', 'Nota fiscal': 'pendente' } },
      ], { limite_dias: 10 }),
      fase('c5', 'Compras', 'Recebido', 'verde', 4, 0, [
        { titulo: 'Material de escritório', dias: 1 },
      ], { conclusao: true }),
      fase('c6', 'Compras', 'Reprovado', 'cinza', 1, 680, [], { conclusao: true, altura: 220 }),
    ],
    links: [L('c1', 'c2'), L('c2', 'c3', 'aprovado'), L('c2', 'c6', 'reprovado', { tracejada: true }), L('c3', 'c4'), L('c4', 'c5')],
  },
];
