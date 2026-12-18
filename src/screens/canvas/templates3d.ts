/**
 * Modelos de Cena 3D (0.13): arquitetura de dados, data center em andares, operação logística, armazém
 * com legenda numerada, usinas solares com baterias e rede, comunidade solar, casa solar e torre em corte.
 * No mesmo formato da IA (tipo cena, pecas, areas, ligacoes).
 */
type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const pc = (ref: string, peca: string, x: number, z: number, more: El = {}): El => ({ ref, peca, x_m: x, z_m: z, ...more });
const lk = (de: string, para: string, tipo = 'dados', more: El = {}): El => ({ de, para, tipo, ...more });
const cena = (ref: string, titulo: string, spec: El, more: El = {}): El => ({ tipo: 'cena', ref, titulo, ...spec, ...more });

export const TEMPLATES_3D: T[] = [
  {
    id: 'c3-dados', cat: 'Dados e TI', name: 'Arquitetura de dados (3D)', desc: 'Coletores, data lake, camada de IA, armazenamento e recomendações, em maquete branca com destaque verde.',
    els: [cena('S', 'Arquitetura de dados', {
      estilo: 'maquete', destaque: 'verde', angulo: 45, inclinacao: 32, largura: 900, altura: 600,
      pecas: [
        pc('lap', 'laptop', -5, 7, { rotulo: 'Recomendações sempre ativas', detalhe: 'No painel do time', destaque: true, giro: 20 }),
        pc('web', 'monitor', -1, 9.5, { rotulo: 'Recomendações no site', giro: 10 }),
        pc('warm', 'servidor', -4, 2, { rotulo: 'Armazenamento morno', quantidade: 3 }),
        pc('ia', 'chip_ia', 0, 2, { rotulo: 'Camada de IA', detalhe: 'Gera insights e recomendações', destaque: true }),
        pc('lake', 'servidor', 4, 0, { rotulo: 'Data lake', detalhe: 'Dados cruzados e comparados', quantidade: 4 }),
        pc('col', 'documentos', 6, -4, { rotulo: 'Coletores de dados' }),
        pc('prop', 'servidor', 1.5, -7, { rotulo: 'Dados próprios offline', destaque: true, quantidade: 3 }),
        pc('mkt', 'servidor', 5, -9, { rotulo: 'Marketing', quantidade: 2 }),
        pc('crm', 'servidor', 8.5, -9, { rotulo: 'CRM', quantidade: 2 }),
        pc('dmp', 'servidor', 12, -9, { rotulo: 'DMP', quantidade: 2 }),
      ],
      ligacoes: [lk('lap', 'warm'), lk('web', 'warm'), lk('warm', 'ia'), lk('ia', 'lake'), lk('lake', 'col'), lk('col', 'mkt'), lk('mkt', 'crm'), lk('crm', 'dmp'), lk('prop', 'lake', 'dados', { destaque: true })],
    })],
  },
  {
    id: 'c3-datacenter', cat: 'Dados e TI', name: 'Data center em andares (3D)', desc: 'Suporte técnico, processamento, armazenamento e distribuição em plataformas ligadas por tubulações.',
    els: [cena('S', 'Data center', {
      estilo: 'realista', destaque: 'azul', angulo: 40, inclinacao: 30, largura: 760, altura: 820, rotulos: 'nomes',
      areas: [
        { ref: 'sup', nome: 'Suporte técnico', x_m: -9, z_m: -9, largura_m: 9, profundidade_m: 7, altura_m: 9, tom: 'claro' },
        { ref: 'proc', nome: 'Processamento', x_m: 0, z_m: 0, largura_m: 9, profundidade_m: 7, altura_m: 6, tom: 'claro' },
        { ref: 'arm', nome: 'Armazenamento', x_m: 9, z_m: 9, largura_m: 9, profundidade_m: 7, altura_m: 3, tom: 'claro' },
        { ref: 'dist', nome: 'Distribuição', x_m: 18, z_m: 18, largura_m: 9, profundidade_m: 7, tom: 'claro' },
      ],
      pecas: [
        pc('eq', 'mesa_equipe', 0, 0, { area: 'sup', rotulo: 'Suporte técnico', detalhe: 'Monitoramento 24 h', quantidade: 4 }),
        pc('ar', 'rack', 3.2, -2, { area: 'sup', quantidade: 1 }),
        pc('sala', 'sala_servidores', 0, 0, { area: 'proc', rotulo: 'Centro de processamento', quantidade: 5 }),
        pc('st1', 'servidor', -2.5, -1.2, { area: 'arm', quantidade: 4, destaque: true }),
        pc('st2', 'servidor', -1, -1.2, { area: 'arm', quantidade: 4 }),
        pc('st3', 'servidor', -2.5, 0.4, { area: 'arm', quantidade: 3 }),
        pc('st4', 'servidor', -1, 0.4, { area: 'arm', quantidade: 3 }),
        pc('op', 'mesa', 2, 1, { area: 'arm', rotulo: 'Armazenamento de dados', quantidade: 2, giro: 180 }),
        pc('d1', 'rack', -2, -1, { area: 'dist', quantidade: 2, destaque: true, rotulo: 'Centro de distribuição' }),
        pc('d2', 'rack', 1.5, -1, { area: 'dist', quantidade: 2 }),
        pc('d3', 'rack', -2, 1.6, { area: 'dist', quantidade: 2 }),
        pc('tec', 'pessoa', 1.5, 1.8, { area: 'dist' }),
      ],
      ligacoes: [lk('sup', 'proc', 'faixa'), lk('proc', 'arm', 'faixa'), lk('arm', 'dist', 'faixa')],
    })],
  },
  {
    id: 'c3-solar', cat: 'Energia solar', name: 'Usina solar com baterias e rede (3D)', desc: 'Placas, seguidores, turbinas, contêineres de baterias, torres de transmissão e fábrica — traço branco com destaque vermelho.',
    els: [cena('S', 'Usina com armazenamento', {
      estilo: 'traco', destaque: 'vermelho', angulo: 40, inclinacao: 28, largura: 900, altura: 620,
      areas: [{ ref: 'fab', x_m: 14, z_m: -14, largura_m: 22, profundidade_m: 16, tom: 'claro' }],
      pecas: [
        pc('pv1', 'tracker', -10, 2), pc('pv2', 'tracker', -5.5, 2), pc('pv3', 'tracker', -1, 2), pc('pv4', 'tracker', -10, 7), pc('pv5', 'tracker', -5.5, 7), pc('pv6', 'tracker', -1, 7),
        pc('t1', 'turbina', -14, -10, { escala: 0.7 }), pc('t2', 'turbina', -6, -12, { escala: 0.7 }), pc('t3', 'turbina', 2, -14, { escala: 0.7 }),
        pc('b1', 'bateria', 10, 6, { rotulo: 'Baterias', detalhe: 'Guardam a energia do dia para a noite', destaque: true }), pc('b2', 'bateria', 10, 9.5),
        pc('tw1', 'torre', 2, -2, { escala: 0.8 }), pc('tw2', 'torre', 16, -4, { escala: 0.8 }),
        pc('tr', 'transformador', 6, 2, { rotulo: 'Subestação' }),
        pc('f', 'fabrica', 0, 0, { area: 'fab', rotulo: 'Indústria', destaque: true }),
      ],
      ligacoes: [lk('tw1', 'tw2', 'energia'), lk('pv3', 'tr', 'cabo'), lk('b1', 'tr', 'cabo'), lk('tr', 'tw1', 'cabo')],
    })],
  },
  {
    id: 'c3-logistica', cat: 'Logística', name: 'Operação logística (3D)', desc: 'Atendimento, roteirização, monitoramento, separação e entrega com vans, paletes e equipe.',
    els: [cena('S', 'Operação logística', {
      estilo: 'maquete', destaque: 'laranja', angulo: 45, inclinacao: 33, largura: 880, altura: 640,
      areas: [
        { ref: 'a1', x_m: -6, z_m: -6, largura_m: 5, profundidade_m: 4, nome: 'Painel de controle', detalhe: 'Pedidos, rotas e prazos' },
        { ref: 'a2', x_m: 0, z_m: -7, largura_m: 5, profundidade_m: 4, nome: 'Roteirização' },
        { ref: 'a3', x_m: -6, z_m: 0, largura_m: 5, profundidade_m: 4, nome: 'Atendimento' },
        { ref: 'a4', x_m: 0.5, z_m: 0, largura_m: 6, profundidade_m: 5, nome: 'Monitoramento das entregas' },
        { ref: 'a5', x_m: 7, z_m: -2, largura_m: 5, profundidade_m: 4, nome: 'Separação e embalagem' },
      ],
      pecas: [
        pc('tv', 'telao', 0, 0, { area: 'a1' }),
        pc('m1', 'mesa', 0, 0, { area: 'a2', quantidade: 2 }),
        pc('m2', 'atendente', 0, 0, { area: 'a3' }),
        pc('m3', 'mesa_equipe', 0, 0, { area: 'a4', quantidade: 4 }),
        pc('pk', 'mesa', -1, 0.5, { area: 'a5', quantidade: 1 }),
        pc('bx', 'caixas', 1.5, 0.6, { area: 'a5', quantidade: 5 }),
        pc('van1', 'van', 13, -8, { giro: 90, rotulo: 'Entrega' }),
        pc('van2', 'van', 13, 4, { giro: 90, destaque: true, rotulo: 'Coleta' }),
        pc('pl1', 'palete', 6, 6, { quantidade: 3 }), pc('pl2', 'palete', 7.6, 6.4, { quantidade: 2 }),
        pc('fk', 'empilhadeira', 4, 8, { giro: 200 }),
        pc('p1', 'pessoa', 9, 8, {}), pc('pl', 'arvore', -10, 4), pc('pl3', 'arvore', 4, -10.5),
        pc('frio', 'balanca', 9.5, 2, {}),
        pc('m4', 'mesa_equipe', 7, -9, { quantidade: 3, rotulo: 'Suporte ao cliente' }), pc('m5', 'mesa', -11, -2, { quantidade: 2 }),
        pc('sv', 'servidor', -11, -9, { quantidade: 4 }), pc('lp', 'laptop', -9.5, -9, {}),
        pc('van3', 'van', 13, 10, { giro: 90 }), pc('cx2', 'caixas', 10, 8, { quantidade: 6 }), pc('cx3', 'caixas', 11, 9.5, { quantidade: 3 }),
        pc('p2', 'pessoa', 11.5, 7, {}), pc('p3', 'pessoa', 2, 9, {}), pc('pl4', 'planta', -3, 4, {}), pc('pl5', 'planta', 4, -4, {}), pc('gel', 'estante', -2, 10, { quantidade: 3, escala: 0.6 }),
      ],
      ligacoes: [lk('a1', 'a2', 'rota'), lk('a2', 'a4', 'rota'), lk('a4', 'a5', 'rota'), lk('a5', 'van2', 'rota')],
    })],
  },
  {
    id: 'c3-armazem', cat: 'Logística', name: 'Armazém com legenda numerada (3D)', desc: 'Docas, área de conferência, porta-paletes, empilhadeiras e rotas — legenda de 1 a 6 e faixa do fluxo da mercadoria.',
    els: [cena('S', 'Centro de distribuição', {
      estilo: 'realista', destaque: 'azul', angulo: 35, inclinacao: 34, rotulos: 'numeros', largura: 1040, altura: 640, fundo: 'claro',
      areas: [{ ref: 'piso', x_m: 0, z_m: 0, largura_m: 30, profundidade_m: 20, tom: 'asfalto' }],
      pecas: [
        pc('d1', 'doca', -11, 9.2, { area: 'piso', rotulo: 'Capacidade das docas', detalhe: 'Entrada e saída de cargas' }), pc('d2', 'doca', -6, 9.2, { area: 'piso' }),
        pc('c1', 'caminhao', -11, 16.5, { area: 'piso', escala: 0.8 }), pc('c2', 'caminhao', -6, 16.5, { area: 'piso', escala: 0.8, destaque: true }),
        pc('st', 'palete', -2, 5, { area: 'piso', rotulo: 'Área de conferência', detalhe: 'Mercadoria circulando sem parar', quantidade: 3 }), pc('st2', 'palete', -0.4, 5, { area: 'piso', quantidade: 2 }), pc('st3', 'palete', 1.2, 5.2, { area: 'piso', quantidade: 3 }),
        pc('r1', 'estante', 2, -6, { area: 'piso', rotulo: 'Endereçamento do estoque', detalhe: 'Armazenagem e separação eficientes', quantidade: 4, destaque: true }),
        pc('r2', 'estante', 2, -3, { area: 'piso', quantidade: 4, destaque: true }), pc('r3', 'estante', 9, -6, { area: 'piso', quantidade: 4, destaque: true }), pc('r4', 'estante', 9, -3, { area: 'piso', quantidade: 4, destaque: true }),
        pc('fk1', 'empilhadeira', 5.5, 0.5, { area: 'piso', rotulo: 'Tráfego interno', detalhe: 'Pessoas e máquinas em segurança', giro: 90 }), pc('fk2', 'empilhadeira', -3, 1, { area: 'piso', giro: 270 }),
        pc('h', 'estante', 13, 4, { area: 'piso', quantidade: 5, giro: 90, rotulo: 'Altura de armazenagem', detalhe: 'Aproveita o espaço vertical' }),
        pc('of', 'mesa', -11, -6, { area: 'piso', rotulo: 'Espaço para crescer', detalhe: 'Acompanha o negócio' }),
        pc('pk', 'esteira', 6, 6, { area: 'piso', quantidade: 6 }), pc('w1', 'pessoa', 4, 7.4, { area: 'piso' }), pc('w2', 'pessoa', 8, 7.4, { area: 'piso' }),
      ],
      ligacoes: [lk('st', 'r2', 'rota'), lk('r1', 'pk', 'rota'), lk('pk', 'd2', 'rota')],
      etapas: ['Recebimento', 'Conferência', 'Estoque', 'Separação', 'Embalagem', 'Expedição'],
    })],
  },
  {
    id: 'c3-comunidade', cat: 'Energia solar', name: 'Comunidade solar (3D)', desc: 'Prédio com placas e baterias, hospital resiliente, estacionamento solar com recarga e casas na rede — branco com verde.',
    els: [cena('S', 'Comunidade solar', {
      estilo: 'maquete', destaque: 'verde', angulo: 50, inclinacao: 36, largura: 920, altura: 720,
      areas: [{ ref: 'rua', x_m: 0, z_m: 0, largura_m: 46, profundidade_m: 40, tom: 'claro' }],
      pecas: [
        pc('ap', 'predio', -12, -12, { area: 'rua', quantidade: 6, placas_teto: 2, rotulo: 'Sistema mais justo', detalhe: 'Energia limpa e recarga até para quem mora de aluguel' }),
        pc('lj', 'loja', 4, -14, { area: 'rua' }),
        pc('hosp', 'hospital', -10, 4, { area: 'rua', destaque: true, rotulo: 'Mais resiliência', detalhe: 'Placas + baterias mantêm as luzes acesas no apagão' }),
        pc('cp1', 'carport', 6, -2, { area: 'rua', quantidade: 4, destaque: true, rotulo: 'Estacionamento coberto', detalhe: 'Protege os carros do sol e da chuva' }),
        pc('cp2', 'carport', 10, 9, { area: 'rua', quantidade: 3, destaque: true, giro: 20, rotulo: 'Recarga de carros elétricos' }),
        pc('c1', 'casa', -14, 15, { area: 'rua', placas_teto: 1, rotulo: 'Menos obra na rede', detalhe: 'Energia local alivia a rede no pico' }), pc('c2', 'casa', -5, 16, { area: 'rua', giro: 10 }), pc('c3', 'casa', 3, 17, { area: 'rua', giro: -8, placas_teto: 1 }),
        pc('a1', 'arvore', 16, 2, { area: 'rua' }), pc('a2', 'arvore', 18, 6, { area: 'rua' }), pc('a3', 'arvore', 0, 6, { area: 'rua' }),
        pc('ps1', 'poste', -9, 12, { area: 'rua', giro: 90 }), pc('ps2', 'poste', -1, 12, { area: 'rua', giro: 90 }), pc('ps3', 'poste', 7, 12, { area: 'rua', giro: 90 }),
      ],
      ligacoes: [lk('ps1', 'ps2', 'energia', { destaque: true }), lk('ps2', 'ps3', 'energia', { destaque: true }), lk('hosp', 'cp1', 'energia'), lk('ap', 'cp1', 'energia')],
    })],
  },
  {
    id: 'c3-bess', cat: 'Energia solar', name: 'Carport solar, baterias e galpão (3D)', desc: 'Estacionamento solar com carregadores, contêiner de baterias aberto e galpão com placas no telhado, à noite.',
    els: [cena('S', 'Energia no local', {
      estilo: 'realista', destaque: 'azul', angulo: 30, inclinacao: 28, largura: 900, altura: 520, fundo: 'escuro',
      pecas: [
        pc('cp1', 'carport', -12, 6, { quantidade: 4, rotulo: 'Estacionamento solar' }), pc('cp2', 'carport', -12, 13, { quantidade: 4 }),
        pc('b', 'bateria', 6, 8, { rotulo: 'Baterias', detalhe: 'Contêiner de armazenamento', giro: -30 }),
        pc('g', 'armazem', 8, -10, { placas_teto: 5, rotulo: 'Galpão com placas no telhado', escala: 0.8 }),
        pc('p1', 'poste', -20, -6), pc('p2', 'poste', -8, -10),
      ],
      ligacoes: [lk('cp1', 'b', 'energia'), lk('b', 'g', 'energia'), lk('p1', 'p2', 'energia')],
    })],
  },
  {
    id: 'c3-pv', cat: 'Energia solar', name: 'Visão geral: placas, baterias e rede (3D)', desc: 'Painéis solares, inversor, armazenamento em baterias e integração com a rede, com selos de cada parte.',
    els: [cena('S', 'Energia solar com armazenamento', {
      estilo: 'maquete', destaque: 'verde', angulo: 38, inclinacao: 30, largura: 900, altura: 520,
      areas: [{ ref: 'u', x_m: 0, z_m: 0, largura_m: 12, profundidade_m: 8, tom: 'claro' }, { ref: 'b', x_m: 11, z_m: 6, largura_m: 7, profundidade_m: 5 }, { ref: 'r', x_m: 12, z_m: -8, largura_m: 8, profundidade_m: 6 }, { ref: 'p', x_m: -10, z_m: 7, largura_m: 6, profundidade_m: 5 }],
      pecas: [
        pc('pv', 'painel_solar', 0, -0.5, { area: 'u', quantidade: 3, rotulo: 'Placas solares' }), pc('inv', 'inversor', 0, 3, { area: 'u', destaque: true, rotulo: 'Inversor' }),
        pc('bt', 'bateria', 0, 0, { area: 'b', destaque: true, rotulo: 'Baterias', escala: 0.8 }),
        pc('t1', 'torre', -1.5, 0, { area: 'r', escala: 0.45, rotulo: 'Rede elétrica' }), pc('t2', 'torre', 2.5, -1, { area: 'r', escala: 0.45 }),
        pc('pv2', 'painel_solar', 0, 0, { area: 'p', quantidade: 2, escala: 0.6 }),
        pc('cel', 'celulas', -3, 2.2, { area: 'p', quantidade: 3, destaque: true, rotulo: 'Células de bateria' }),
        pc('s1', 'selo', -4, -3, { area: 'u', quantidade: 6 }), pc('s2', 'selo', 4.5, -3, { area: 'u', quantidade: 7 }),
        pc('s3', 'selo', -2.5, -2, { area: 'b', quantidade: 5 }), pc('s4', 'selo', -3, 2, { area: 'r', quantidade: 6 }), pc('s5', 'selo', 2, -2, { area: 'p', quantidade: 4 }),
      ],
      ligacoes: [lk('pv', 'inv', 'energia'), lk('inv', 'bt', 'energia'), lk('inv', 't1', 'energia'), lk('t1', 't2', 'energia'), lk('pv2', 'inv', 'energia'), lk('cel', 'inv', 'energia')],
      legenda: [{ titulo: '2023–2028', detalhe: 'Projeção de crescimento do mercado' }, { titulo: 'Componentes', detalhe: 'Placas, baterias e integração com a rede' }],
    })],
  },
  {
    id: 'c3-casa-solar', cat: 'Energia solar', name: 'Casa solar em fundo escuro (3D)', desc: 'Casa moderna com placas no telhado, vidro e varanda, apresentada em fundo escuro com linhas finas.',
    els: [cena('S', 'Casa com energia solar', {
      estilo: 'realista', destaque: 'branco', angulo: 40, inclinacao: 32, largura: 640, altura: 560, fundo: 'escuro', rotulos: 'nenhum',
      pecas: [pc('h', 'casa_moderna', 0, 0, { placas_teto: 3 }), pc('a', 'arvore', -5, 4, { escala: 0.6 }), pc('b', 'arvore', 6, -2, { escala: 0.5 }), pc('w', 'selo', -6.5, -1, { quantidade: 6 })],
      legenda: [{ titulo: 'Placas no telhado', detalhe: '12 módulos de 550 W' }, { titulo: 'Casa conectada', detalhe: 'Wi-Fi e app de consumo' }, { titulo: 'Bateria na garagem', detalhe: 'Luz garantida à noite' }, { titulo: 'Conta menor', detalhe: 'Até 90% de economia' }],
    })],
  },
  {
    id: 'c3-torre', cat: 'Dados e TI', name: 'Torre em corte (3D)', desc: 'Torre de vidro com núcleo de concreto, andares abertos e praça com escadaria, em traço técnico.',
    els: [cena('S', 'Torre em corte', {
      estilo: 'traco', destaque: 'vermelho', angulo: 38, inclinacao: 24, largura: 560, altura: 860, rotulos: 'nenhum',
      pecas: [pc('t', 'torre_vidro', 0, 0, { quantidade: 12 }), pc('p1', 'pessoa', 2, 13), pc('p2', 'pessoa', 3, 14), pc('p3', 'pessoa', -4, 13.5)],
      legenda: [{ titulo: 'Núcleo de concreto', detalhe: 'Escadas, elevadores e shafts' }, { titulo: 'Pele de vidro', detalhe: 'Fachada leste com montantes de alumínio' }, { titulo: 'Andares em corte', detalhe: 'Escritórios abertos no 2º, 3º e 7º' }],
    })],
  },
  {
    id: 'c3-etapas', cat: 'Energia solar', name: 'Transição de energia em 3 etapas (3D)', desc: 'Da rede e da cidade, para sol e vento, até baterias abastecendo a fábrica: três maquetes em traço com destaque vermelho.',
    els: [
      cena('S1', '1. Hoje: rede e cidade', {
        estilo: 'traco', destaque: 'vermelho', angulo: 40, inclinacao: 28, largura: 520, altura: 340, rotulos: 'nenhum', x: 0, y: 0,
        pecas: [pc('t1', 'torre', -8, -3, { escala: 0.5 }), pc('t2', 'torre', -3, -4, { escala: 0.5 }), pc('pv', 'painel_solar', 6, -5, { quantidade: 2, escala: 0.7 }), pc('tr', 'transformador', -9, 4, { destaque: true }),
          pc('b1', 'predio', -2, 5, { quantidade: 3, escala: 0.5 }), pc('b2', 'predio', 2, 5, { quantidade: 3, escala: 0.5 }), pc('f', 'fabrica', 8, 5, { escala: 0.5, destaque: true }), pc('w1', 'turbina', 10, -2, { escala: 0.35 }), pc('w2', 'turbina', 12.5, -1, { escala: 0.35 })],
        ligacoes_cena: [lk('t1', 't2', 'energia'), lk('t2', 'b1', 'energia'), lk('tr', 't1', 'energia')],
      }),
      cena('S2', '2. Geração: sol e vento', {
        estilo: 'traco', destaque: 'vermelho', angulo: 40, inclinacao: 28, largura: 520, altura: 340, rotulos: 'nenhum', x: 0, y: 380,
        pecas: [pc('w1', 'turbina', -6, -6, { escala: 0.4 }), pc('w2', 'turbina', -2, -7, { escala: 0.4 }), pc('w3', 'turbina', 2, -6, { escala: 0.4 }),
          pc('pv1', 'painel_solar', -5, 2, { quantidade: 4, escala: 0.8 }), pc('pv2', 'painel_solar', 3, 3, { quantidade: 3, escala: 0.8 }), pc('bt', 'bateria', 10, -1, { destaque: true, escala: 0.8 }), pc('bt2', 'bateria', 10, 3, { escala: 0.8 })],
        ligacoes_cena: [lk('pv1', 'bt', 'energia'), lk('pv2', 'bt', 'energia'), lk('w2', 'bt', 'energia')],
      }),
      cena('S3', '3. Armazenar e abastecer', {
        estilo: 'traco', destaque: 'vermelho', angulo: 40, inclinacao: 28, largura: 520, altura: 340, rotulos: 'nenhum', x: 0, y: 760,
        pecas: [pc('t', 'torre', -9, -3, { escala: 0.5 }), pc('bt', 'bateria', -6, 3, { destaque: true, escala: 0.8 }), pc('f', 'fabrica', 7, -5, { escala: 0.6, destaque: true }),
          pc('w1', 'turbina', 0, 1, { escala: 0.35 }), pc('w2', 'turbina', 3, 2, { escala: 0.35 }), pc('pv', 'painel_solar', 3, 7, { quantidade: 3, escala: 0.8 })],
        ligacoes_cena: [lk('bt', 'f', 'energia'), lk('t', 'bt', 'energia'), lk('pv', 'bt', 'energia')],
      }),
      { tipo: 'texto', x: 580, y: 120, largura: 300, texto: 'Hoje a cidade e a fábrica dependem só da rede.' },
      { tipo: 'texto', x: 580, y: 500, largura: 300, texto: 'Placas e turbinas geram durante o dia e com vento; as baterias guardam o excedente.' },
      { tipo: 'texto', x: 580, y: 880, largura: 300, texto: 'À noite e no pico, as baterias abastecem a fábrica e aliviam a rede.' },
    ],
    links: [{ de: 'S1', para: 'S2', rotulo: '1 → 2', etiqueta: 'pilula', cor: 'rosa' }, { de: 'S2', para: 'S3', rotulo: '2 → 3', etiqueta: 'pilula', cor: 'rosa' }],
  },
  {
    id: 'c3-hud', cat: 'Dados e TI', name: 'Bairro em arame neon (3D)', desc: 'Prédios, casas e galpões em arame vermelho sobre fundo escuro, como painel de controle.',
    els: [cena('S', 'Visão geral do bairro', {
      estilo: 'neon', destaque: 'vermelho', angulo: 30, inclinacao: 30, largura: 900, altura: 560,
      areas: [{ ref: 'q', x_m: 0, z_m: 0, largura_m: 50, profundidade_m: 30, tom: 'escuro', nome: 'Zona leste' }],
      pecas: [
        pc('b5', 'predio', -14, -6, { area: 'q', quantidade: 4, rotulo: 'B5' }), pc('a8', 'predio', 0, -8, { area: 'q', quantidade: 5, rotulo: 'A8', destaque: true }), pc('b9', 'armazem', 14, -6, { area: 'q', escala: 0.7, rotulo: 'B9' }),
        pc('c2', 'casa', -18, 8, { area: 'q', rotulo: 'C2' }), pc('g4', 'fabrica', 4, 8, { area: 'q', rotulo: 'G4' }), pc('f9', 'predio', 18, 8, { area: 'q', quantidade: 3, rotulo: 'F9' }),
      ],
    })],
  },
];
