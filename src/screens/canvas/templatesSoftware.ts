/**
 * Modelos de acompanhamento de software (0.34): central de quem desenvolve com IA (o que entrou, o que
 * os agentes estão fazendo, PRs, deploys e qualidade) e a arquitetura de um sistema financeiro com
 * chaves, papéis e o caminho de uma transferência. No mesmo formato da IA.
 */
type El = Record<string, unknown>;
type T = { id: string; name: string; cat: string; desc: string; els: El[]; links?: El[] };
const CAT = 'Dev e produto';
const L = (de: string, para: string, rotulo?: string, more: El = {}): El => ({ de, para, ...(rotulo ? { rotulo, etiqueta: 'pilula' } : {}), ...more });
const tit = (x: number, y: number, texto: string): El => ({ tipo: 'texto', x, y, largura: 900, texto, tamanho: 'l' });
const pill = (ref: string, texto: string, x: number, y: number, cor = 'roxo'): El => ({ tipo: 'forma', forma: 'pill', ref, texto, x, y, largura: 190, altura: 56, cor, tamanho: 'm' });
const passo = (ref: string, titulo: string, texto: string, icone: string, cor: string, x: number, y: number): El => ({ tipo: 'card', ref, titulo, texto, icone, cor, x, y, largura: 230, altura: 130 });
const W = (ref: string, widget: string, x: number, y: number, more: El): El => ({ tipo: 'widget', ref, widget, x, y, largura: 240, altura: 200, ...more });

export const TEMPLATES_SOFTWARE: T[] = [
  {
    id: 'sw-central-ia', cat: CAT, name: 'Central de desenvolvimento com IA',
    desc: 'Para acompanhar (não programar): o que entrou do Notion, o que cada agente está fazendo, PRs, deploys, qualidade e o caminho do pedido até a produção.',
    els: [
      tit(0, -90, 'Central de desenvolvimento com IA · semana 51'),
      // painel
      W('m1', 'metrica', 0, 0, { titulo: 'PRs abertos', valor: 14, unidade: '', tendencia: '+3', valores: [8, 9, 11, 10, 12, 14], cor: 'roxo' }),
      W('m2', 'metrica', 260, 0, { titulo: 'Do pedido à produção', valor: 1.8, unidade: 'dias', tendencia: '-35%', valores: [4.1, 3.6, 3, 2.6, 2.1, 1.8], cor: 'verde' }),
      W('m3', 'anel', 520, 0, { titulo: 'Código escrito por IA', valor: 62, maximo: 100, unidade: '%', detalhe: 'revisado por gente: 100%', cor: 'roxo' }),
      W('m4', 'metrica', 780, 0, { titulo: 'Bugs críticos abertos', valor: 3, unidade: '', tendencia: '-2', valores: [7, 6, 6, 5, 5, 3], cor: 'laranja' }),
      W('rk', 'ranking', 1040, 0, { titulo: 'PRs aceitos por agente', largura: 300, altura: 200, unidade: '', cor: 'roxo', linhas: [{ nome: 'Claude Code', valor: '41' }, { nome: 'Codex', valor: '18' }, { nome: 'Cursor', valor: '12' }, { nome: 'Gemini CLI', valor: '5' }] }),
      W('st', 'status', 1360, 0, { titulo: 'Ambientes', largura: 300, altura: 200, linhas: [{ nome: 'Produção', valor: 'v2.14 · há 3 h', status: 'OK' }, { nome: 'Staging', valor: 'testes falharam', status: 'ALERTA' }, { nome: 'Prévia PR #212', valor: 'no ar', status: 'OK' }] }),
      // 1. o que entrou
      tit(0, 300, '1 · O que entrou (base do Notion, separada pelo tipo)'),
      { tipo: 'notion', ref: 'nt', titulo: 'Base do Notion · Engenharia', x: 0, y: 380, largura: 420, altura: 380 },
      { tipo: 'grupo', ref: 'bugs', titulo: 'Bugs', icone: 'alerta', cor: 'rosa', x: 480, y: 380, linhas: [{ nome: 'Pix duplicado no extrato', detalhe: 'crítico · app', cor: 'rosa' }, { nome: 'Login cai no iOS 18', detalhe: 'crítico · celular', cor: 'rosa' }, { nome: 'Relatório lento', detalhe: 'médio · web', cor: 'amarelo' }, { nome: 'Ícone cortado no Windows', detalhe: 'baixo · desktop' }] },
      { tipo: 'grupo', ref: 'tar', titulo: 'Tarefas', icone: 'kanban', cor: 'azul', x: 820, y: 380, linhas: [{ nome: 'Exportar extrato em PDF', detalhe: 'web · 3 pts' }, { nome: 'Biometria no app', detalhe: 'celular · 5 pts' }, { nome: 'Atalhos de teclado', detalhe: 'desktop · 2 pts' }] },
      { tipo: 'grupo', ref: 'pend', titulo: 'Pendências', icone: 'calendario', cor: 'amarelo', x: 1160, y: 380, linhas: [{ nome: 'Chave da API do banco vence', detalhe: 'em 12 dias', cor: 'amarelo' }, { nome: 'Aprovar texto da LGPD', detalhe: 'jurídico' }, { nome: 'Certificado da loja Apple', detalhe: 'em 30 dias' }] },
      { tipo: 'grupo', ref: 'prs', titulo: 'Pull requests', icone: 'codigo', cor: 'roxo', x: 480, y: 600, linhas: [{ nome: '#212 Corrige Pix duplicado', detalhe: 'Claude Code · revisar', cor: 'amarelo' }, { nome: '#209 Biometria', detalhe: 'Codex · testes ok', cor: 'verde' }, { nome: '#205 Extrato PDF', detalhe: 'Cursor · parado há 4 dias', cor: 'rosa' }] },
      { tipo: 'grupo', ref: 'dep', titulo: 'Deploys', icone: 'nuvem', cor: 'verde', x: 820, y: 600, linhas: [{ nome: 'v2.14 produção', detalhe: 'hoje 09:12', cor: 'verde' }, { nome: 'v2.15-rc staging', detalhe: 'falhou: 2 testes', cor: 'rosa' }, { nome: 'App 3.2 nas lojas', detalhe: 'em revisão Apple' }] },
      { tipo: 'nota', acabamento: 'vidro', x: 1160, y: 600, largura: 300, altura: 190, rotulo: 'COMO O TRAMA SEPARA', cor: 'roxo', texto: 'Lê a propriedade "Tipo" (Bug, Tarefa, Pendência, PR, Deploy) e "Plataforma" (web, celular, desktop) da base do Notion. Sem essas propriedades, a IA sugere o tipo e você confirma. Nada é alterado no Notion sem você mandar.' },
      // 2. o caminho
      tit(0, 860, '2 · O caminho de um pedido até a produção (com IA)'),
      pill('p0', 'Pedido no Notion', 0, 990, 'azul'),
      passo('p1', 'Agente implementa', 'Claude Code ou Codex num ramo próprio, nunca no principal.', 'robo', 'roxo', 260, 950),
      { tipo: 'decisao', ref: 'd1', texto: 'Testes passaram?', x: 560, y: 970 },
      passo('p2', 'Pull request', 'Aberto de dentro da sessão. Mostra o que mudou e as telas afetadas.', 'codigo', 'roxo', 800, 950),
      passo('p3', 'Revisão humana', 'Quem é dono da área aprova. IA não aprova a si mesma.', 'usuario', 'amarelo', 1100, 950),
      passo('p4', 'Staging + QA', 'Prévia no ar, Raio-X e relatório de QA com prints.', 'monitoramento', 'azul', 1400, 950),
      { tipo: 'decisao', ref: 'd2', texto: 'QA ok?', x: 1700, y: 970 },
      pill('p5', 'Produção', 1940, 990, 'verde'),
      { tipo: 'card', acabamento: 'brilho', ref: 'vt', titulo: 'Volta para o agente', texto: 'Com o erro e o print. O card do Notion muda para "Ajustar".', icone: 'alerta', cor: 'rosa', x: 1100, y: 1180, largura: 300, altura: 120 },
      // 3. ao vivo
      tit(0, 1380, '3 · Ao vivo: sessões, código e ambientes'),
      { tipo: 'sessoes_agentes', ref: 'ag', titulo: 'Sessões dos agentes', x: 0, y: 1460, largura: 980, altura: 600 },
      { tipo: 'github', ref: 'gh', titulo: 'GitHub', x: 1040, y: 1460, largura: 400, altura: 420 },
      { tipo: 'ambientes', ref: 'amb', titulo: 'Ambientes', x: 1480, y: 1460, largura: 400, altura: 420 },
      // 4. por tipo de software
      tit(0, 2140, '4 · O que muda por tipo de software'),
      { tipo: 'card', acabamento: 'pilha', ref: 'tw', titulo: 'Web', texto: 'Prévia por PR, telas ao vivo no quadro, Lighthouse e acessibilidade no QA.', icone: 'navegador', cor: 'azul', x: 0, y: 2220, largura: 300, altura: 140 },
      { tipo: 'card', acabamento: 'pilha', ref: 'tm', titulo: 'Celular', texto: 'Build de teste (TestFlight / Play interno), revisão da loja, versão mínima e telas por aparelho.', icone: 'celular', cor: 'roxo', x: 340, y: 2220, largura: 300, altura: 140 },
      { tipo: 'card', acabamento: 'pilha', ref: 'td', titulo: 'Desktop', texto: 'Instalador assinado, atualização automática, teste no Windows e no Mac, blindagem do app.', icone: 'desktop', cor: 'laranja', x: 680, y: 2220, largura: 300, altura: 140 },
      { tipo: 'card', acabamento: 'pilha', ref: 'ta', titulo: 'API e dados', texto: 'Contrato da API, migração revisada, backup antes do deploy, alerta de erro.', icone: 'api', cor: 'verde', x: 1020, y: 2220, largura: 300, altura: 140 },
    ],
    links: [
      L('nt', 'bugs'), L('nt', 'tar'), L('nt', 'pend'), L('nt', 'prs'), L('nt', 'dep'),
      L('p0', 'p1'), L('p1', 'd1'), L('d1', 'p2', 'SIM', { cor: 'verde' }), L('d1', 'p1', 'NÃO', { cor: 'rosa', tracejada: true }), L('p2', 'p3'), L('p3', 'p4', 'APROVADO', { cor: 'verde' }), L('p4', 'd2'), L('d2', 'p5', 'SIM', { cor: 'verde' }), L('d2', 'vt', 'NÃO', { cor: 'rosa' }), L('vt', 'p1', undefined, { tracejada: true }),
      L('bugs', 'p0', 'VIRA PEDIDO', { cor: 'azul', tracejada: true }), L('ag', 'gh', 'PR', { cor: 'roxo' }), L('gh', 'amb', 'DEPLOY', { cor: 'verde' }),
    ],
  },
  {
    id: 'sw-financeiro', cat: CAT, name: 'Sistema financeiro seguro (arquitetura e chaves)',
    desc: 'Camadas do sistema, onde fica cada chave, quem pode o quê, o livro-razão e o caminho de uma transferência Pix com antifraude e estorno.',
    els: [
      tit(0, -90, 'Sistema financeiro · arquitetura com segurança desde o começo'),
      // 1. camadas
      tit(0, 0, '1 · Camadas: do aparelho ao cofre de chaves'),
      { tipo: 'grupo', ref: 'cli', titulo: 'Quem usa', icone: 'usuarios', cor: 'azul', x: 0, y: 80, linhas: [{ nome: 'App do cliente', detalhe: 'celular · biometria' }, { nome: 'Internet banking', detalhe: 'web · 2 fatores' }, { nome: 'Painel interno', detalhe: 'desktop · só rede da empresa' }] },
      { tipo: 'grupo', ref: 'bor', titulo: 'Borda', icone: 'seguranca', cor: 'laranja', x: 360, y: 80, linhas: [{ nome: 'WAF e anti-robô', detalhe: 'bloqueia ataque comum' }, { nome: 'Gateway da API', detalhe: 'limite por cliente' }, { nome: 'TLS 1.3 + mTLS', detalhe: 'entre serviços' }] },
      { tipo: 'grupo', ref: 'svc', titulo: 'Serviços', icone: 'servidor', cor: 'roxo', x: 720, y: 80, linhas: [{ nome: 'Autenticação', detalhe: 'MFA · sessão curta' }, { nome: 'Contas e saldo', detalhe: 'livro-razão' }, { nome: 'Pagamentos Pix', detalhe: 'idempotente' }, { nome: 'Antifraude', detalhe: 'regras + pontuação' }, { nome: 'Conciliação', detalhe: 'diária, automática' }] },
      { tipo: 'grupo', ref: 'dad', titulo: 'Dados', icone: 'banco', cor: 'verde', x: 1080, y: 80, linhas: [{ nome: 'Postgres', detalhe: 'criptografado em disco' }, { nome: 'Campos sensíveis', detalhe: 'CPF e conta cifrados' }, { nome: 'Log de auditoria', detalhe: 'só acrescenta (WORM)' }, { nome: 'Backup', detalhe: 'cifrado, outra região' }] },
      { tipo: 'grupo', ref: 'kms', titulo: 'Cofre de chaves', icone: 'chave', cor: 'rosa', x: 1440, y: 80, linhas: [{ nome: 'Chave mestra', detalhe: 'no HSM, nunca sai' }, { nome: 'Chaves de dados', detalhe: 'uma por tabela (envelope)' }, { nome: 'Segredos dos serviços', detalhe: 'Vault, token curto' }, { nome: 'Rotação', detalhe: 'a cada 90 dias' }] },
      { tipo: 'nota', acabamento: 'deslocado', x: 1800, y: 80, largura: 320, altura: 260, rotulo: 'ONDE FICA CADA CHAVE', cor: 'rosa', texto: 'Nunca no código, no repositório, no chat ou em planilha.\n• Desenvolvimento: chaves de teste, falsas.\n• Produção: só no cofre; cada serviço pede a sua ao subir e ela expira em horas.\n• Chave do Pix/banco: no HSM, assinatura feita lá dentro.\n• Vazou? Gira a chave no cofre; nenhum deploy precisa mudar.' },
      // 2. quem pode o quê
      tit(0, 440, '2 · Quem pode o quê (separação de funções)'),
      { tipo: 'tabela', ref: 'perm', titulo: 'Permissões', x: 0, y: 520, campos: ['Atendimento: vê cliente, não move dinheiro', 'Financeiro: aprova até R$ 50 mil', 'Dupla aprovação: acima de R$ 50 mil', 'Dev: sem acesso à produção', 'Acesso de emergência: com registro e prazo', 'Auditoria: só leitura de tudo'] },
      { tipo: 'card', acabamento: 'contorno', ref: 'mfa', titulo: 'Login forte', texto: 'MFA para todo mundo. Painel interno só pelo login da empresa (Keycloak/Microsoft) e na rede da empresa.', icone: 'cadeado', cor: 'azul', x: 420, y: 520, largura: 300, altura: 150 },
      { tipo: 'card', acabamento: 'contorno', ref: 'aud', titulo: 'Tudo deixa rastro', texto: 'Quem fez, o quê, quando, de onde e o valor antes/depois. O log não pode ser apagado nem por admin.', icone: 'documento', cor: 'verde', x: 760, y: 520, largura: 300, altura: 150 },
      { tipo: 'checklist', ref: 'regras', titulo: 'Regras que o sistema precisa seguir', x: 1100, y: 520, completo: true, itens: ['LGPD: só o dado necessário e prazo para apagar', 'Resolução CMN 4.893: política de segurança cibernética', 'PCI DSS se guardar dados de cartão (melhor não guardar)', 'Teste de invasão antes de abrir ao público', 'Plano de resposta a incidente com responsáveis'] },
      // 3. dinheiro nunca some
      tit(0, 820, '3 · Dinheiro nunca some: livro-razão de dupla entrada'),
      { tipo: 'tabela', ref: 'tc', titulo: 'contas', x: 0, y: 900, campos: ['id: uuid pk', 'cliente_id: uuid fk', 'moeda: texto', 'criada_em: data'] },
      { tipo: 'tabela', ref: 'tl', titulo: 'lancamentos', x: 340, y: 900, campos: ['id: uuid pk', 'transacao_id: uuid fk', 'conta_id: uuid fk', 'valor_centavos: inteiro', 'lado: débito|crédito', 'criado_em: data'] },
      { tipo: 'tabela', ref: 'tt', titulo: 'transacoes', x: 680, y: 900, campos: ['id: uuid pk', 'chave_idempotencia: texto uk', 'tipo: pix|ted|tarifa', 'estado: reservada|liquidada|estornada', 'criada_por: uuid'] },
      { tipo: 'nota', acabamento: 'embutido', x: 1020, y: 900, largura: 330, altura: 210, rotulo: 'REGRAS DO LIVRO-RAZÃO', cor: 'verde', texto: '• Saldo = soma dos lançamentos (não é um número editável).\n• Toda transação tem débito e crédito que somam zero.\n• Nada é apagado nem alterado: erro se corrige com estorno.\n• Valores em centavos inteiros, nunca com vírgula flutuante.\n• Chave de idempotência: o mesmo pedido duas vezes não paga duas vezes.' },
      // 4. transferência Pix
      tit(0, 1220, '4 · Uma transferência Pix, passo a passo'),
      pill('x0', 'Cliente pede Pix', 0, 1330, 'azul'),
      passo('x1', 'Confirma quem é', 'Biometria ou senha + aparelho conhecido.', 'cadeado', 'azul', 250, 1290),
      { tipo: 'decisao', ref: 'xd', texto: 'Antifraude e limite ok?', x: 540, y: 1310 },
      passo('x2', 'Reserva no livro-razão', 'Débito e crédito na mesma transação do banco de dados.', 'banco', 'roxo', 800, 1290),
      passo('x3', 'Envia ao Banco Central', 'Mensagem assinada com a chave do HSM.', 'chave', 'rosa', 1090, 1290),
      { tipo: 'decisao', ref: 'xe', texto: 'Confirmado?', x: 1380, y: 1310 },
      pill('x4', 'Liquidado + aviso', 1620, 1330, 'verde'),
      passo('xr', 'Bloqueia e avisa', 'Pede confirmação extra ou cancela. Vai para análise humana.', 'alerta', 'laranja', 540, 1500),
      passo('xs', 'Estorno automático', 'Lançamento inverso. O dinheiro volta e fica registrado.', 'dinheiro', 'laranja', 1380, 1500),
      W('fr', 'metrica', 1720, 1480, { titulo: 'Fraudes bloqueadas (mês)', valor: 217, unidade: '', tendencia: '+12%', valores: [150, 170, 181, 190, 204, 217], cor: 'verde' }),
    ],
    links: [
      L('cli', 'bor', 'HTTPS'), L('bor', 'svc', 'mTLS', { cor: 'laranja' }), L('svc', 'dad'), L('svc', 'kms', 'PEDE CHAVE', { cor: 'rosa', tracejada: true }), L('dad', 'kms', 'CIFRA', { cor: 'rosa', tracejada: true }),
      L('tc', 'tl', '1:N'), L('tt', 'tl', '1:N'),
      L('x0', 'x1'), L('x1', 'xd'), L('xd', 'x2', 'SIM', { cor: 'verde' }), L('xd', 'xr', 'NÃO', { cor: 'rosa' }), L('x2', 'x3'), L('x3', 'xe'), L('xe', 'x4', 'SIM', { cor: 'verde' }), L('xe', 'xs', 'NÃO', { cor: 'rosa' }),
    ],
  },
];
