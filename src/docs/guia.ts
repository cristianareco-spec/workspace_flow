/**
 * Guia de uso do Trama (tela Ajuda). Cada recurso novo ou alterado ganha um tópico aqui:
 * para que serve, passo a passo, dicas e possibilidades, com print em public/guia/.
 * Os prints são gerados por tests/guia-prints.mjs.
 */
import type { IconName } from '../components/icons';

export type Topic = {
  id: string; title: string; icon: IconName; version: string;
  /** Uma frase: para que serve. */
  what: string;
  img?: string; imgAlt?: string;
  steps: string[];
  tips?: string[];
  ideas?: string[];
  keys?: [string, string][];
};

export const GUIA: Topic[] = [
  {
    id: 'workspace-codigo', title: 'Workspace de programação', icon: 'terminal', version: '0.19',
    what: 'Abra a pasta de um projeto e o Trama monta o quadro inteiro: números, linguagens, arquitetura colorida por área (front, back, dados), arquivos, editor, terminal e as telas. Projetos grandes são lidos aos poucos, com uma tela de carregamento.',
    img: '/guia/workspace-codigo.png', imgAlt: 'Quadro com explorador de arquivos, métricas, rosca de linguagens, editor escuro, terminal, cards de arquitetura ligados e telas do app',
    steps: [
      'Novo espaço → Dev e software → Abrir meu projeto de código. Escolha a pasta e confirme a liberação (o Trama só lê e grava dentro dela).',
      'No card Arquivos do projeto, clique num arquivo: ele abre como aba no editor. Alt+clique abre num card separado.',
      'Editor com abas: Ctrl+P abre pelo nome (ou cria um arquivo novo), Ctrl+B mostra as pastas, Ctrl+Tab troca de aba, Ctrl+W fecha, Ctrl+F busca, Ctrl+S salva (Ctrl+Shift+S salva todos).',
      'Na aba ativa, a setinha separa o arquivo num card só dele, para ver dois lado a lado. O globo abre a interface (localhost) num card de navegador.',
      'Qualquer card de trabalho: arraste o canto para esticar, ou use Expandir para ocupar a tela inteira.',
      'Embaixo do card de arquivos aparece o Git: o que mudou, Gravar (commit) e Enviar (pede confirmação numa janela do sistema).',
      'O ícone de tomada cria o .env a partir do exemplo, abre para você preencher as chaves e já coloca o .env no .gitignore.',
      'Segurança: nada sai da pasta liberada, arquivo com chave não entra em commit, não grava em .git nem node_modules, e de .env só mostra os nomes das variáveis.',
    ],
  },
  {
    id: 'edicao-visual', title: 'Edição visual da interface', icon: 'pen', version: '0.19',
    what: 'A tela real do seu projeto de um lado, o código do outro. Clique num botão, texto ou cartão da tela, mude tamanho, espaços e cores com o mouse, veja na hora e salve direto no arquivo de estilo.',
    img: '/guia/edicao-visual.png', imgAlt: 'Editor de código ligado ao card da interface; um botão laranja selecionado com bolinhas de arrastar e o painel de tamanho, espaços e cores ao lado',
    steps: [
      'Deixe o projeto rodando (npm run dev no card de terminal). No editor, o globo abre a interface num card ao lado.',
      'No card da interface, toque em Editar visual e clique em qualquer elemento da tela.',
      'Arraste as bolinhas para mudar largura e altura, ou use o painel: espaço por dentro, espaço por fora, cantos, cores e texto. A tela muda na hora.',
      'Celular, Tablet e Desktop trocam o tamanho da tela. Com Só no celular marcado, a mudança vale apenas para telas pequenas.',
      'Salvar no código grava na regra CSS daquele elemento, dentro da pasta do projeto. Desfazer volta ao que estava antes de salvar.',
      'Quando o estilo não vem de um arquivo CSS (Tailwind, estilo dentro do componente), o botão vira Pedir para a IA aplicar: o Trama monta o pedido exato com o elemento e os valores.',
      'Segurança: só liga em endereços do próprio computador (localhost). Em sites de terceiros o botão nem aparece.',
    ],
  },
  {
    id: 'oficina-codigo', title: 'Oficina de código: dividir, depurar e voltar atrás', icon: 'cpu', version: '0.19',
    what: 'O editor ganhou o que faltava para programar de verdade, pensado para quem programa com IA: ver o que mudou, desfazer por arquivo, guardar pontos de restauração e rodar o programa parando linha a linha.',
    img: '/guia/depurador.png', imgAlt: 'Editor dividido em dois arquivos, com a lista de pastas, uma linha pausada em destaque e o painel do depurador mostrando variáveis e o caminho até ali',
    steps: [
      'Dividir: o botão de dois painéis (Ctrl+\\) mostra dois arquivos lado a lado no mesmo card.',
      'Ir para a definição: Ctrl+clique ou F12 num nome. Ctrl+T procura funções, componentes e tabelas do projeto inteiro. O autocompletar sugere os nomes do seu projeto.',
      'Renomear e apagar: na lista de pastas (Ctrl+B), passe o mouse no arquivo. Apagar pede confirmação e manda para a lixeira do computador.',
      'Depurar (F5): clique no número da linha para marcar onde parar. O programa roda e para ali, mostrando o valor de cada variável. F10 anda uma linha, F11 entra na função. Funciona com JavaScript e TypeScript.',
      'O que mudou: no card de arquivos, clique num arquivo alterado para ver linha a linha. Dali dá para abrir no editor, pedir à IA para explicar ou desfazer só aquele arquivo.',
      'Pontos de restauração: toque em Guardar agora antes de deixar a IA mexer. Se der errado, Voltar devolve o projeto inteiro àquele momento, sem bagunçar o histórico do Git.',
    ],
  },
  {
    id: 'sessoes-nuvem', title: 'Sessões de IA na nuvem (Claude, Codex…)', icon: 'globe', version: '0.19',
    what: 'Acompanhe o que os agentes estão fazendo no seu repositório: cada ramo de agente aparece com os commits, os arquivos mexidos e o pull request.',
    img: '/guia/sessoes-nuvem.png', imgAlt: 'Card escuro com dois ramos de agentes; o primeiro aberto mostra commits, arquivos alterados e o pull request',
    steps: [
      '+ → Dev → Sessões na nuvem. Escreva dono/repositorio (o GitHub precisa estar conectado em Integrações).',
      'Clique num ramo para ver commits e arquivos; clique num arquivo para ver o que mudou, linha a linha. Atualiza sozinho a cada minuto.',
      'Abrir Claude Code na nuvem: abre claude.ai/code no navegador do Trama, com o seu login.',
      'Trazer para este computador: abre um terminal com claude --teleport para continuar a sessão localmente.',
      'Limite honesto: a Anthropic não oferece uma forma de outro app ler a conversa da sessão. O Trama mostra o resultado dela (o código no GitHub).',
    ],
  },
  {
    id: 'cronograma-colunas', title: 'Cronograma em duas colunas', icon: 'panel', version: '0.19',
    what: 'O cronograma é o espaço em lista: o que vem primeiro, quem faz e o que falta. Agora ocupa a tela inteira, com uma coluna principal e uma lateral.',
    img: '/guia/cronograma-colunas.png', imgAlt: 'Cronograma com a coluna Resumo à esquerda e a lista do que há no quadro à direita',
    steps: [
      'No topo do espaço, clique em Cronograma.',
      'Principal: À esquerda ou À direita escolhe o lado da coluna principal.',
      'Arraste a barrinha entre as colunas para esticar a lateral.',
      'Passe o mouse num bloco para mover de coluna ou tirar. Adicionar traz de volta: Fases, O que há no quadro, Pendências, Resumo, Marcos, Quem faz o quê.',
      'Sem fases no quadro (um CRM, um projeto de código), a principal lista os cards por tipo.',
    ],
  },
  {
    id: 'painel-operacao', title: 'Painel de operação com alertas', icon: 'target', version: '0.19',
    what: 'Um painel escuro onde cada frente do seu plano vira uma placa com o número em cima. A que está abaixo do esperado acende em vermelho e já sugere o que fazer.',
    img: '/guia/painel-operacao.png', imgAlt: 'Painel escuro com placas inclinadas; a placa E-mail está vermelha e mostra o cartão Abaixo do esperado com o botão Criar tarefa',
    steps: [
      'Novo espaço → Vendas e criação → Painel de operação do plano. Ou no quadro: + → Widgets → Painel de operação.',
      'Dois cliques no painel e escreva um item por linha: Nome | valor | status.',
      'Clique numa placa para ver o número. Na vermelha, clique em Criar tarefa: a ação aparece ligada ao painel.',
      'Para dados reais: botão direito → Configurar → Dados (base do quadro, CRM, ClickUp ou planilha).',
    ],
    tips: [
      'Alerta = abaixo de 60% do esperado. O esperado é a Meta que você escrever; sem meta, vale o valor do meio dos itens.',
      'Status Alerta, Atrasado ou Risco também acende a placa, qualquer que seja o número.',
      'Serve para canais de venda, vendedores, lojas, projetos, etapas ou equipamentos.',
    ],
  },
  {
    id: 'integracoes', title: 'Conecte suas ferramentas', icon: 'plug', version: '0.18',
    what: 'Uma tela só para ligar o que você já usa: CRM, anúncios, tarefas, conversas e IA. Antes de conectar, o Trama mostra o que vai poder fazer e o que nunca faz.',
    img: '/guia/integracoes.png', imgAlt: 'Tela Conecte suas ferramentas com a parede de ícones à esquerda e a lista de ferramentas com o botão Conectar',
    steps: [
      'Ela abre sozinha na primeira vez que você entra no app. Depois, clique em Integrações na barra lateral.',
      'Clique numa ferramenta. Leia "O Trama vai poder" e "O Trama nunca vai".',
      'Cole a chave (o link Onde pegar a chave abre a página certa) e clique em Permitir e conectar.',
      'Google, Microsoft e Figma abrem a página oficial de login. WhatsApp, Slack e Discord abrem em Conversas.',
    ],
    tips: [
      'As chaves ficam só no cofre deste computador. Senhas nunca passam pelo Trama.',
      'Desconectar apaga a chave do cofre na hora.',
      'Não achou a ferramenta? Dá para ligar por MCP em Ajustes → Servidores MCP extras.',
    ],
  },
  {
    id: 'crm-vendas', title: 'CRM de vendas no quadro', icon: 'target', version: '0.18',
    what: 'Um card de CRM com o funil por etapa, valor em aberto, ganho, conversão e ticket médio. Ele lê o HubSpot, o Pipedrive ou uma base do Notion, e avisa quando um negócio entra ou muda de etapa.',
    img: '/guia/crm-vendas.png', imgAlt: 'Modelo CRM de vendas: funil em colunas com valores, indicadores, gráficos por etapa e por vendedor e follow-ups do dia',
    steps: [
      'Novo espaço → Vendas e criação → CRM de vendas. O modelo já vem com dados de exemplo.',
      'Conecte seu CRM em Integrações (HubSpot ou Pipedrive) ou use uma base do Notion.',
      'No card do funil, escolha o CRM conectado e clique em Atualizar.',
      'Os gráficos ao lado já estão ligados ao card: mudou o funil, mudam os números.',
    ],
    tips: [
      'A leitura do CRM é só leitura: o Trama não altera seus negócios.',
      'Salesforce ainda não tem conexão direta. Use uma planilha CSV ou um servidor MCP.',
      'Peça ao Claude: "resuma o funil e diga onde estou perdendo mais negócios".',
    ],
  },
  {
    id: 'meu-dia', title: 'Tarefas, hábitos e calendário', icon: 'check', version: '0.18',
    what: 'Quatro cards para o dia a dia: resumo do dia (lê o quadro sozinho), linha do tempo de tarefas, hábito da semana e calendário do mês. Tudo clicável.',
    img: '/guia/meu-dia.png', imgAlt: 'Modelo Meu dia com resumo do dia, linha do tempo de tarefas, dois hábitos e o calendário do mês',
    steps: [
      'No quadro, clique no + e abra o grupo Dia a dia. Ou comece pelo modelo Meu dia.',
      'Na linha do tempo, clique no círculo para marcar feito. Escreva "15:30 Nova tarefa" e aperte Enter.',
      'No hábito, clique nos dias da semana. No calendário, clique num dia para marcar.',
      'No resumo do dia, clique em Lembrar-me para receber um aviso no canto da tela.',
    ],
  },
  {
    id: 'direcao-arte', title: 'Direção de arte e criação', icon: 'spark', version: '0.18',
    what: 'Um quadro para o time de criação: briefing, conceito, referências, key visual, peças por status, revisão criativa e entregas no calendário.',
    img: '/guia/direcao-arte.png', imgAlt: 'Modelo Direção de arte e criação com o fluxo do briefing ao key visual, quadro de peças, persona, gráfico por status e calendário de entregas',
    steps: [
      'Novo espaço → Vendas e criação → Direção de arte e criação.',
      'Troque os textos do briefing e do conceito. Arraste as peças entre as colunas do quadro.',
      'Use a lista Revisão criativa antes de mandar qualquer peça para aprovação.',
    ],
  },
  {
    id: 'configurar-card', title: 'Botão direito e Configurar card', icon: 'cog', version: '0.18',
    what: 'Clique com o botão direito em qualquer card para ver as ações. Configurar abre uma janela com tudo do card: tipo, a que ele está ligado, dados, status, pessoas, etiquetas e cor.',
    img: '/guia/configurar-card.png', imgAlt: 'Janela Configurar card com os campos Tipo, Ligações, Status, Prioridade, Pessoas, Etiquetas, Cor e Travar',
    steps: [
      'Botão direito sobre um card → Configurar.',
      'Em Ligações, clique num nome para ir até o card vizinho.',
      'Em gráficos, escolha de onde vêm os dados. Em cards conectados, veja o serviço e o estado.',
      'Botão direito no vazio: criar aqui, nota rápida, colar, modelos e pedir à IA.',
    ],
  },
  {
    id: 'abas-espacos', title: 'Abas de espaços e barra lateral', icon: 'grid', version: '0.18',
    what: 'Cada espaço que você abre vira uma aba no topo, como num navegador. A barra lateral agora recolhe e mostra os espaços abertos.',
    img: '/guia/abas-espacos.png', imgAlt: 'Barra superior com três abas de espaços, cada uma com uma bolinha colorida',
    steps: [
      'Abra dois ou mais espaços. Clique na aba para trocar.',
      'Dois cliques na aba ativa mudam o nome. O × (ou o botão do meio do mouse) fecha.',
      'Na barra lateral, clique na seta do topo para recolher ou expandir.',
    ],
    keys: [['Ctrl+Tab', 'Próxima aba'], ['Ctrl+Shift+Tab', 'Aba anterior'], ['Ctrl+W', 'Fechar a aba']],
  },
  {
    id: 'chat-flutuante', title: 'Conversa com a IA em janela flutuante', icon: 'chat', version: '0.18',
    what: 'A conversa com a IA abre numa janela solta no canto, que não empurra o quadro. Dá para arrastar, expandir e trocar de IA sem sair dela.',
    img: '/guia/chat-flutuante.png', imgAlt: 'Janela flutuante da conversa com a IA no canto inferior direito do quadro',
    steps: [
      'Aperte Ctrl+J ou clique em Conversar com a IA na barra lateral.',
      'Arraste pelo cabeçalho para mudar de lugar. O botão de expandir deixa a janela grande.',
      'Escolha a IA no seletor embaixo do campo de texto.',
    ],
  },
  {
    id: 'automacoes', title: 'Automações com o n8n', icon: 'conn', version: '0.17',
    what: 'Desenhe a automação no quadro (gatilho, WhatsApp, planilha, condição, IA…) e envie para o seu n8n, que executa. Liga, desliga, executa e mostra se deu certo, sem sair do Trama.',
    img: '/guia/automacoes-n8n.png', imgAlt: 'Passos de automação ligados no quadro: webhook, condição com Sim e Não, planilha, WhatsApp e Slack, e o card do n8n',
    steps: [
      'Em Ajustes → Automações (n8n), cole o endereço do seu n8n e a chave da API (n8n → Settings → n8n API).',
      'No quadro, clique no + e abra o grupo Automação. Comece por um gatilho (Webhook, Agendamento, Formulário…) e ligue os próximos passos.',
      'Dois cliques num passo para preencher (mensagem, endereço, código). Do passo Se saem duas ligações: Sim e Não.',
      'Selecione um passo e clique em Enviar para o n8n. Aparece o card do fluxo: ligue o interruptor para ele rodar sozinho.',
    ],
    tips: [
      'Copiou nós no editor do n8n? Aperte Ctrl+V no quadro e eles viram passos ligados. O botão Copiar faz o caminho de volta.',
      'Senhas do Gmail, WhatsApp e Slack ficam nas Credenciais do n8n, nunca no Trama.',
      'Sem n8n? Use o n8n Cloud ou, no card do n8n, Rodar no computador.',
      'Se uma automação falhar, um aviso aparece no canto esquerdo (Ajustes → Avisos).',
      'Peça ao Claude: "automatize: quando chegar lead do site, salve na planilha e mande boas-vindas no WhatsApp".',
    ],
  },
  {
    id: 'avisos', title: 'Avisos de mensagens e deploys', icon: 'chat', version: '0.17',
    what: 'Chegou mensagem no WhatsApp, Slack, Discord ou Gmail abertos em Conversas, ou um deploy terminou no GitHub? Um cartão desliza no canto esquerdo com o ícone, quem mandou e o começo da mensagem.',
    img: '/guia/avisos.png', imgAlt: 'Cartão de aviso do WhatsApp com foto, nome, mensagem e botão Responder',
    steps: [
      'Abra Conversas (Ctrl+Shift+M) e entre no serviço uma vez (QR code no WhatsApp, login nos outros).',
      'Pode fechar o painel: a conversa fica carregada e o aviso chega mesmo assim.',
      'Clique em Responder no cartão: o Trama abre a conversa certa.',
      'Para deploys, vá em Ajustes → Avisos e escreva o repositório (dono/repositorio).',
    ],
    tips: [
      'O aviso é o mesmo que o site daria no Chrome. O Trama não lê suas conversas.',
      'Em reunião ou tela compartilhada, desligue Mostrar o começo da mensagem.',
      'Com o Trama minimizado, o aviso também aparece no Windows ou no macOS.',
    ],
  },
  {
    id: 'graficos-dados', title: 'Gráficos com dados do quadro', icon: 'target', version: '0.17',
    what: 'Gráfico novo não inventa números: ele avisa que não tem dados e pede uma base. Ligue o gráfico a uma base do Notion ou ClickUp, a um checklist ou aos cards do fluxo, e ele se atualiza sozinho.',
    img: '/guia/graficos-quadro.png', imgAlt: 'Rosca ligada à base Chamados dos moradores, agrupada por Status',
    steps: [
      'Crie um gráfico pelo + (Barras, Linha, Rosca, Métrica…). Ele aparece com Sem dados para mostrar.',
      'Clique em Conectar dados. No painel, em Dados reais, escolha Do quadro.',
      'Escolha a origem (a base, o checklist ou os cards) e o cálculo: contar, somar, média ou % concluído.',
      'Escolha como agrupar (por Status, por Responsável…). Uma linha tracejada DADOS mostra de onde vêm os números.',
    ],
    tips: [
      'Rosca serve para partes do todo, barras para comparar, linha para acompanhar no tempo.',
      'Meta Ads, Google Ads, ClickUp e planilha CSV também alimentam gráficos (Ajustes → Dados conectados).',
      'Prefere digitar? Dê dois cliques no gráfico e escolha Manual.',
    ],
  },
  {
    id: 'conversas', title: 'Conversas ao lado do fluxo', icon: 'chat', version: '0.17',
    what: 'WhatsApp, Telegram, Slack, Discord, Teams, Meet, Gather, Gmail e outros num painel ao lado do quadro, em uma sessão isolada só deste computador.',
    img: '/guia/conversas.png', imgAlt: 'Painel Conversas com WhatsApp aberto ao lado do quadro',
    steps: ['Clique em Conversas na barra de baixo (ou Ctrl+Shift+M).', 'Escolha o serviço no trilho de ícones e entre (QR code no WhatsApp).', 'Use o botão de quadro para colocar a conversa como card, ou Abrir no Chrome.'],
    tips: ['O Trama nunca guarda senha: só a sessão do navegador, neste computador.', 'Ajustes → Contas → Sair e apagar sessão desconecta tudo.'],
  },
  {
    id: 'notion-base', title: 'Base do Notion e lista do ClickUp como card', icon: 'stack', version: '0.17',
    what: 'Uma base de dados vira um card que você redimensiona, filtra e abre: tabela, quadro por status ou lista, com detalhe de cada linha.',
    img: '/guia/notion-base.png', imgAlt: 'Card da base do Notion em tabela com o detalhe de uma linha aberto',
    steps: ['No +, grupo Conectar, escolha Base do Notion ou Lista do ClickUp.', 'Cole a chave da integração (fica no cofre do app) e escolha a base.', 'Troque entre Tabela, Quadro e Lista, busque e clique numa linha para ver tudo.', 'Trazer para o quadro transforma as linhas em cards ligados.'],
    tips: ['No ClickUp dá para mudar o status e criar tarefa sem sair do Trama.', 'Copiar como planilha leva a tabela para Excel ou Google Planilhas.'],
  },
  {
    id: 'gestao', title: 'Gestão de projetos: condomínio, obra, arquitetura e software', icon: 'check', version: '0.17',
    what: 'Quatro modelos completos de gestão, com cards de acabamento colorido, base de dados, gráficos e checklist.',
    img: '/guia/gestao-condominio.png', imgAlt: 'Modelo de gestão de condomínio com cards, base de chamados e gráficos',
    steps: ['Clique em Novo espaço e escolha a área Gestão de projetos.', 'Escolha Condomínio, Obra, Arquitetura ou Software.', 'No painel de estilo, Acabamento do card troca entre faixa, cor no topo, cor na lateral e sombra colorida.'],
    tips: ['Os gráficos dos modelos podem ser ligados à base do próprio quadro em Dados reais → Do quadro.'],
  },
  {
    id: 'marketing', title: 'Marketing: estratégia montada para você', icon: 'target', version: '0.16',
    what: 'Responda 8 perguntas sobre o seu negócio e o Trama desenha a estratégia inteira: metas do funil, custo por cliente, retorno, verba por canal, time, público, plano de 90 dias, calendário, automações e painel.',
    img: '/guia/marketing-assistente.png', imgAlt: 'Assistente de estratégia com tipo de negócio, objetivo, orçamento, canais e a prévia do funil',
    steps: [
      'Clique em Novo espaço e escolha a área Marketing.',
      'Clique em Montar minha estratégia (assistente).',
      'Preencha o nome, o que vende, para quem, o tipo de negócio, o objetivo, o ticket, o orçamento, quem vai fazer e os canais. A prévia mostra o funil e o retorno na hora.',
      'Clique em Montar estratégia no quadro. Depois troque qualquer texto ou número.',
    ],
    tips: [
      'As metas usam taxas médias de cada tipo de negócio. Depois do primeiro mês, troque pelos seus números reais.',
      'O valor dos clientes conta quanto tempo o cliente fica (mensalidade, renovação ou recompra).',
      'Peça ao Claude: "monte a estratégia de marketing da minha clínica, ticket de 300 e 4 mil por mês". Ele usa o mesmo assistente.',
    ],
  },
  {
    id: 'marketing-elementos', title: 'Funil, persona e calendário de conteúdo', icon: 'stack', version: '0.16',
    what: 'Três elementos novos no grupo Marketing do +: o funil calcula a conversão entre as etapas, a persona mostra o cliente ideal e o calendário organiza os posts da semana por canal.',
    img: '/guia/marketing-elementos.png', imgAlt: 'Funil com conversões, persona e calendário semanal com posts coloridos por canal',
    steps: [
      'Passe o mouse num elemento, clique no + e, no grupo Marketing, escolha Funil, Persona ou Calendário de conteúdo.',
      'Dê dois cliques para editar. Escreva uma linha por item: Etapa | quantidade (funil), Objetivo | texto (persona) ou Post | Seg | Instagram (calendário).',
      'O funil calcula sozinho a porcentagem que passa de uma etapa para a outra.',
    ],
    tips: ['Cada canal tem uma cor no calendário: Instagram rosa, e-mail azul, WhatsApp verde, anúncio amarelo.', 'Nos Modelos, a categoria Marketing tem estrutura do time, automações, plano de campanha e painel escuro.'],
  },
  {
    id: 'entrar', title: 'Entrar, conta do dono e equipe', icon: 'users', version: '0.15',
    what: 'O Trama abre com a tela de entrada: cada pessoa escolhe o próprio perfil. Você é o dono, com acesso total. Tudo fica neste computador, sem servidor.',
    img: '/guia/entrar.png', imgAlt: 'Tela Entrar no Trama com os perfis da equipe e o PIN do dono',
    steps: [
      'Na primeira vez, digite seu nome e, se quiser, um PIN de 4 a 8 números. Clique em Criar conta do dono e entrar.',
      'Em Pessoas, adicione a equipe e escolha o papel: Admin (edita e gerencia a equipe), Editor (cria e edita espaços) ou Leitor (só vê).',
      'Cada pessoa pode criar o próprio PIN na linha dela. O dono não pode ser removido nem rebaixado.',
      'Para trocar de pessoa, clique em Sair na barra lateral e escolha outro perfil.',
    ],
    tips: ['O PIN é guardado embaralhado, nunca em texto.', 'O Leitor abre os espaços sem barra de ferramentas e sem poder mover ou apagar nada.', 'A logo oficial entra trocando um único arquivo: public/brand/logo.svg.'],
  },
  {
    id: 'planta-humanizada', title: 'Planta humanizada (móveis vistos de cima)', icon: 'grid', version: '0.15',
    what: 'Os cômodos da planta ganham móveis desenhados vistos de cima, do jeito que o arquiteto apresenta: sofá, cama, mesa, cozinha, banheiro, carro e jardim.',
    img: '/guia/planta-humanizada.png', imgAlt: 'Penthouse com sala, quartos, cozinha e varanda mobiliados vistos de cima',
    steps: [
      'Insira o modelo Imóveis → Penthouse humanizado, ou selecione um cômodo seu.',
      'No painel de estilo, em Móveis, escolha Mobiliado.',
      'O tipo de cômodo é reconhecido pelo nome (Sala, Suíte, Cozinha…). Se quiser outro, escolha em Tipo de cômodo.',
    ],
    tips: ['Os móveis se ajustam ao tamanho do cômodo: salas grandes ganham um segundo ambiente de estar.', 'Peça ao Claude: "monte a planta de um apartamento de 3 quartos mobiliado".'],
  },
  {
    id: 'cartaz-verduras', title: 'Cartaz de verduras desenhadas', icon: 'leaf', version: '0.15',
    what: 'Um cartaz com as verduras e legumes desenhados, numerados, com o ciclo, o tamanho de vaso ou de caixa e quantas vezes rebrota.',
    img: '/guia/cartaz-verduras.png', imgAlt: 'Cartaz Verduras que rebrotam com 11 plantas ilustradas',
    steps: [
      'Use o + (grupo Widgets) → Cartaz de verduras, ou os modelos da categoria Horta e sítio.',
      'Na edição, escreva uma planta por linha (alface, cenoura, tomate…).',
      'Escolha o que mostrar embaixo de cada uma: ciclo, rebrota, vaso ou caixa.',
    ],
    tips: ['Mais de 60 plantas já têm desenho próprio.'],
  },
  {
    id: 'prancha', title: 'Prancha técnica das estruturas', icon: 'frame', version: '0.15',
    what: 'A estrutura em 3D vira uma prancha de projeto: perspectiva grande, mais frente, lateral e planta de cima, com as cotas em vermelho.',
    img: '/guia/prancha.png', imgAlt: 'Celeiro em perspectiva com vistas de frente, lateral e planta cotadas',
    steps: [
      'Abra uma estrutura (duplo clique) ou insira Horta e sítio → Celeiro com mezanino.',
      'No estúdio, ligue Prancha técnica no quadro.',
      'Volte ao quadro: as quatro vistas aparecem lado a lado com as medidas.',
    ],
    tips: ['As cotas mostram a medida total, incluindo puxados e galpões laterais.'],
  },
  {
    id: 'faixa-cabos', title: 'Faixa de cabos entre andares', icon: 'conn', version: '0.15',
    what: 'Nas cenas 3D, uma faixa larga de cabos paralelos liga as plataformas, como num data center, com presilhas metálicas nas pontas.',
    img: '/guia/faixa-cabos.png', imgAlt: 'Data center em quatro andares ligados por faixas de cabos azuis',
    steps: [
      'Insira Dados e TI → Data center em andares (3D), ou abra uma cena sua.',
      'Na ligação entre duas plataformas, escolha o tipo Faixa de cabos.',
    ],
    tips: ['Com destaque ligado, os cabos acendem na cor da cena.'],
  },
  {
    id: 'foto-fundo', title: 'Foto de fundo em cartazes e cenas', icon: 'img', version: '0.15',
    what: 'Coloque uma foto real atrás de um cartaz ou de uma cena 3D: uma obra, um terreno, uma sala. O texto fica legível por cima.',
    img: '/guia/foto-fundo.png', imgAlt: 'Cartaz de energia solar com foto de telhado ao fundo',
    steps: [
      'Edite o cartaz (ou abra o estúdio da cena, em Fundo do card).',
      'Clique em Foto de fundo… e escolha a imagem, ou em Tirar foto para usar a câmera.',
      'Para trocar, clique em Trocar foto…',
    ],
    tips: ['A foto é reduzida e guardada no próprio espaço, neste computador.'],
  },
  {
    id: 'terminal', title: 'Terminal de verdade no quadro', icon: 'keyboard', version: '0.14',
    what: 'Um card com o terminal do seu computador, já na pasta do projeto: abra o Claude Code, o Codex, o Gemini CLI, o Cursor ou o próprio PowerShell e acompanhe tudo ao lado do fluxo.',
    img: '/guia/terminal.png', imgAlt: 'Card de terminal com o Claude Code criando a tela de configurações',
    steps: [
      'Passe o mouse num elemento, clique no + e, no grupo Dev, escolha Terminal (ou use o modelo "Estação de desenvolvimento ao vivo").',
      'Escolha o programa (Claude Code, Codex, Gemini CLI, Cursor Agent, Terminal, npm run dev ou GitHub CLI) e a pasta do projeto.',
      'Clique em Iniciar. Digite direto no terminal ou escreva na barra de baixo e aperte Enter para mandar o prompt.',
      'Use A− e A+ para o tamanho da letra e o botão de tela cheia para trabalhar grande (Shift+Esc volta ao quadro).',
    ],
    tips: [
      'Nada começa sozinho: só você inicia o terminal. A IA do chat pode desenhar o card, mas não roda comandos nele.',
      'O Claude, o Codex e o Gemini usam a conta já logada no seu computador.',
      'O histórico fica só neste computador, na pasta de dados do Trama. A borracha apaga.',
      'O botão de fluxo cria o card Projeto ao vivo da mesma pasta, ligado ao terminal.',
    ],
  },
  {
    id: 'ao-vivo', title: 'Projeto ao vivo: o fluxo se desenha sozinho', icon: 'route', version: '0.14',
    what: 'Enquanto você (ou a IA no terminal) escreve o código, o Trama acompanha a pasta e desenha no quadro cada tela, API e tabela nova, ligada ao card, com a lista do que mudou e os commits.',
    img: '/guia/ao-vivo.png', imgAlt: 'Card Projeto ao vivo com nova tela, arquivos alterados e commit',
    steps: [
      'Crie o card Projeto ao vivo (grupo Dev) ou clique no botão de fluxo de um terminal.',
      'Escolha a pasta do projeto e clique em Acompanhar.',
      'Cada tela nova aparece ao lado com a pílula NOVA TELA; APIs e tabelas também. A lista mostra arquivos alterados e commits.',
      'Clique em Pausar para parar de acompanhar.',
    ],
    tips: ['O Trama só lê a pasta: nada é alterado nem enviado.', 'Funciona com Next.js, React Router, Expo, SvelteKit, Nuxt, Vue, Angular, Express, Prisma e SQL.'],
  },
  {
    id: 'github', title: 'GitHub: pull requests no fluxo', icon: 'conn', version: '0.14',
    what: 'Veja os pull requests do repositório com CI e revisão, e desenhe os abertos no quadro, ligados às telas e tabelas que cada um altera.',
    img: '/guia/github.png', imgAlt: 'Card do GitHub com quatro pull requests, CI e situação da revisão',
    steps: [
      'Crie o card GitHub (grupo Dev). Com a pasta do projeto, o repositório é lido do git; ou digite dono/repositório.',
      'Conecte: faça login no GitHub CLI (abra um Terminal com "GitHub CLI (login)") ou cole um token de acesso pessoal.',
      'A lista se atualiza a cada minuto e meio: Aberto, Rascunho, Mesclado; CI passou, falhou ou rodando; aprovado ou pede mudanças.',
      'Clique em Desenhar PRs abertos no fluxo: cada PR vira um card com os arquivos e ligações ALTERA até as telas do mapa.',
    ],
    tips: ['O token fica no cofre criptografado do Trama e nunca volta para a tela.', 'É só leitura: o Trama não aprova, não comenta nem faz merge.'],
  },
  {
    id: 'pecas-014', title: 'Torre em corte, selos, baterias e tela de mídia', icon: 'cube', version: '0.14',
    what: 'Peças e modelos novos tirados das referências: torre com núcleo de concreto e pele de vidro, selos com ícone flutuando, baterias em cilindro, transição de energia em 3 etapas e o widget Tela de mídia.',
    img: '/guia/hud-casa.png', imgAlt: 'Painel escuro com casa em arame vermelho, ranking, notícias e tela de mídia com cronômetro',
    steps: [
      'No estúdio da Cena 3D, o catálogo agora tem Baterias em cilindro e Selo com ícone (escolha a altura).',
      'Modelos novos: Transição de energia em 3 etapas, Painel escuro da casa em arame (HUD) e a Torre em corte refeita.',
      'O widget Tela de mídia (grupo Widgets) mostra um cronômetro grande, a faixa ou aula, o progresso e os controles.',
    ],
  },
  {
    id: 'novo-espaco', title: 'Novo espaço com modelos recomendados', icon: 'plus', version: '0.13',
    what: 'Ao criar um espaço, diga que tipo de projeto é (software, imóvel, energia solar, logística, dados, horta ou geral) e comece por um modelo pronto, ou em branco.',
    img: '/guia/novo-espaco.png', imgAlt: 'Janela Novo espaço com as áreas à esquerda e os modelos recomendados para energia solar',
    steps: [
      'Em Espaços, clique em Novo espaço.',
      'Dê um nome (opcional) e escolha a área do projeto à esquerda.',
      'Clique num dos modelos recomendados: o espaço já abre com ele no quadro. Ou clique em Começar em branco.',
      'Em Dev e software, o cartão Mapear meu projeto de código abre o espaço e desenha as telas da pasta que você escolher.',
    ],
    tips: ['Todo modelo é editável: troque textos, cores e peças à vontade.', 'A IA também monta a partir deles: "use o modelo de usina solar e troque por 2 baterias".'],
  },
  {
    id: 'cena-3d', title: 'Cena 3D', icon: 'cube', version: '0.13',
    what: 'Uma ilustração 3D de verdade no quadro (usina, armazém, data center, cidade, casa solar): gire, aproxime e veja de qualquer ângulo, com rótulos, áreas coloridas e ligações entre as peças.',
    img: '/guia/cena-3d.png', imgAlt: 'Cena 3D de usina solar com turbinas, placas, baterias, torres de transmissão e fábrica',
    steps: [
      'Aperte M (Modelos) e escolha um modelo com "(3D)", ou crie pelo + → 3D e orçamento → Cena 3D.',
      'Dê duplo clique na cena para abrir o estúdio: arraste para girar, use a roda para aproximar.',
      'No catálogo à esquerda, adicione peças (49 tipos: prédios, placas solares, baterias, turbinas, caminhões, servidores, árvores…).',
      'Escolha o estilo (traço branco, realista, neon), a cor de destaque e o fundo (claro, escuro ou transparente).',
    ],
    tips: ['Com fundo transparente, a cena "flutua" sobre o quadro, ótima ao lado de widgets.', 'A IA monta cenas: "desenhe um armazém com docas, caminhões e painel de controle em 3D".'],
    ideas: ['Proposta de energia solar', 'Mapa de operação logística', 'Arquitetura de dados para a diretoria'],
  },
  {
    id: 'dev-elementos', title: 'Telas, agentes de IA e dados', icon: 'monitor', version: '0.13',
    what: 'Elementos para desenhar software: telas de celular, tablet ou computador com wireframe, agentes de IA que rodam de verdade com o seu Claude, Codex ou Gemini, e cartões de dados para linhagem.',
    img: '/guia/dev-telas.png', imgAlt: 'Fluxo de oito telas de app numeradas ligadas por pílulas TAP e SWIPE',
    steps: [
      'Passe o mouse num elemento, clique no + e escolha o grupo Dev (Tela de app, Tela de sistema, Agente de IA, Dado / linhagem).',
      'Duplo clique edita: escreva os blocos da tela, um por linha (barra:, busca:, abas: A | B, lista: 3, botao: Entrar, tabela:, grafico…).',
      'Ligue as telas e, no menu da ligação, escolha Rótulo → Pílula para escrever TAP, SWIPE ou ABRE.',
      'No Agente de IA, escreva o prompt e clique em Rodar com Claude: a resposta aparece no próprio card.',
    ],
    tips: ['O agente usa a conta de IA já logada no seu computador (Ajustes → Usar minha conta de IA). Nenhuma chave fica no quadro.', 'Na categoria Dev e produto há 9 modelos: cadastro por papel, app, player escuro, desafio, IA de vídeos, tokens, linhagem, pipeline de agentes e roadmap.'],
  },
  {
    id: 'modo-dev', title: 'Modo desenvolvedor: mapear o código', icon: 'folder', version: '0.13',
    what: 'Escolha a pasta de um projeto no seu computador e o Trama desenha cada tela, as rotas, as ligações entre telas, as APIs e as tabelas do banco.',
    img: '/guia/modo-dev.png', imgAlt: 'Mapa de um projeto Next.js com quatro telas, uma API e duas tabelas',
    steps: [
      'Em Modelos → Dev e produto, clique em Mapear projeto de código de uma pasta (ou crie um espaço na área Dev e software).',
      'Escolha a pasta do projeto. O Trama só lê os arquivos: nada é alterado nem enviado.',
      'Cada tela mostra a rota e o arquivo: clique no arquivo para abri-lo no seu editor.',
      'Peça à IA para explicar ou propor mudanças em cima do mapa.',
    ],
    tips: ['Reconhece Next.js, React Router, Expo, React Native, SvelteKit, Nuxt, Vue, Angular e APIs Express.', 'Tabelas vêm do Prisma ou de arquivos SQL; as ligações N:1 saem das chaves estrangeiras.'],
  },
  {
    id: 'hud', title: 'Painéis estilo jogo', icon: 'target', version: '0.13',
    what: 'Widgets novos para painéis vivos: anel de meta, ranking com avatares, pessoa com status e cartaz com chips de vidro, todos com modo escuro.',
    img: '/guia/hud.png', imgAlt: 'Painel escuro com anéis de meta, pessoas, ranking de equipes, alertas e cidade 3D neon',
    steps: [
      'Passe o mouse num elemento, clique no + e, em Widgets, escolha Anel de meta, Ranking, Cartão de pessoa ou Cartaz com chips.',
      'Duplo clique abre o editor: título, valor, meta, séries e linhas ("Nome | valor | status").',
      'Marque Escuro para o visual de painel de jogo.',
      'Ou use os modelos Painel HUD de implantação e Cartaz de energia solar.',
    ],
  },
  {
    id: 'canteiros', title: 'Canteiros e vasos', icon: 'leaf', version: '0.12',
    what: 'Um card com o desenho do canteiro, vaso, calha, torre ou treliça e a planta escolhida: mostra quantas mudas cabem, o ciclo, a colheita prevista, a rebrota e o vaso mínimo.',
    img: '/guia/canteiros.png', imgAlt: 'Cards de vasos com alface, manjericão, morango e tomate, cada um com ciclo, volume e dica',
    steps: [
      'Passe o mouse num elemento, clique no + e escolha Horta e sítio → Canteiro / vaso (ou use o modelo "Vaso certo para cada planta").',
      'O card nasce vazio: escolha a planta (42 do catálogo: folhas, ervas, raízes, bulbos, frutos, trepadeiras e flores).',
      'Escolha o formato: canteiro elevado, vaso, calha suspensa, torre de ervas ou treliça. Com o card selecionado, ajuste as medidas em cm.',
      'Informe a data de plantio: a barra mostra o progresso (muda → crescendo → pronto) e as datas da colheita.',
    ],
    tips: [
      'O número de plantas segue o espaçamento de cada cultura.',
      'Se o vaso for pequeno para a planta, o card avisa.',
      'Verduras que rebrotam mostram em quantos dias voltam: corte acima de 5 cm e não arranque a raiz.',
      'Na treliça, escolha fio, arco de tela, inclinada ou trama entre estacas; o card diz qual combina com a planta.',
    ],
    ideas: ['Planejar a horta da varanda', 'Calendário de colheita da família', 'Lista de mudas para comprar'],
  },
  {
    id: 'estruturas-sitio', title: 'Horta, sítio e construções em 3D', icon: 'cube', version: '0.12',
    what: 'Doze estruturas novas no estúdio 3D, com orçamento peça a peça: horta em canteiros, oficina com área coberta, celeiro com mezanino, ateliê com estufa, contêiner de cultivo, captação de chuva, galinheiro, composteira, lenheiro, adega de raízes, depósito de ferramentas e cabana.',
    img: '/guia/estruturas-sitio.png', imgAlt: 'Estúdio 3D com uma horta de canteiros, treliças, calhas de morango, composteira e barril',
    steps: [
      'No + de um elemento, abra Horta e sítio e escolha a estrutura (ou use um modelo da categoria Horta e sítio).',
      'Clique em "Abrir em 3D". Os tipos ficam em grupos à esquerda: troque quando quiser.',
      'Cada tipo tem seus controles: canteiros e plantas da horta, área coberta da oficina, mezanino e galpão do celeiro, tanques da cisterna, aves do galinheiro…',
      'Veja o orçamento ao lado e a lista em Orçamento. Os destaques (litros guardados, ovos por semana, primeira colheita) aparecem acima dos controles.',
    ],
    tips: [
      'Raio-X esconde paredes e telhado para ver o interior; no contêiner de fazenda ele já começa ligado.',
      'Arraste a hora do dia para ver o sol e, à noite, as luzes acesas.',
      '"Inserir imagem" coloca uma foto do modelo no quadro.',
    ],
    ideas: ['Orçar uma horta comunitária', 'Planejar a oficina do quintal', 'Montar um sítio autossuficiente aos poucos'],
  },
  {
    id: 'modelos-horta', title: 'Modelos de horta e sítio', icon: 'grid', version: '0.12',
    what: 'Dezenove modelos prontos: horta urbana 2,4 × 2,4 m, horta familiar, mapa do sítio autossuficiente, oficina com detalhes construtivos, celeiro, ateliê, contêineres, captação de chuva, estufa de vidro, galinheiro, verduras que rebrotam, vasos, treliças, tempo até colher, legumes para espaço pequeno e casa com pátio interno.',
    img: '/guia/sitio.png', imgAlt: 'Mapa do sítio autossuficiente com setas de água, adubo, ovos, energia e reparos entre as estruturas',
    steps: [
      'Aperte M (ou o botão Modelos) e escolha a categoria Horta e sítio.',
      'Clique no modelo: ele entra no quadro já ligado e editável.',
      'No mapa do sítio, cada seta diz o que circula entre as estruturas (água limpa, irrigação, restos de cozinha, adubo de esterco, ovos frescos, combustível, ferramentas e reparos).',
    ],
    tips: ['Peça à IA: "monte uma horta de 3 × 2 m com alface, tomate e pepino" e ela usa as mesmas peças.'],
  },
  {
    id: 'comecar', title: 'Criar no canvas', icon: 'plus', version: '0.11',
    what: 'Tudo o que você cria nasce vazio e já pronto para digitar: nada de título ou texto de exemplo para apagar.',
    img: '/guia/criar.png', imgAlt: 'Card recém-criado, vazio, com o cursor no título',
    steps: [
      'Escolha uma ferramenta na barra de baixo (Nota, Forma, Texto) e clique no canvas.',
      'Ou passe o mouse num elemento e clique no + do lado para criar outro já ligado.',
      'Digite na hora. Enter (ou clicar fora) confirma; Esc cancela.',
    ],
    tips: ['Duplo clique no vazio cria uma nota.', 'Shift + clique no + repete o último tipo criado.'],
    ideas: ['Mapas de processo', 'Arquitetura de sistemas', 'Trilhas de treinamento', 'Plantas de imóveis'],
    keys: [['N', 'Nota'], ['R', 'Forma'], ['T', 'Texto'], ['E', 'Etapa'], ['G', 'Conectar arquivo']],
  },
  {
    id: 'notas', title: 'Notas que crescem', icon: 'note', version: '0.11',
    what: 'O texto da nota acompanha o tamanho dela: aumente a nota e a letra cresce junto, como um post-it.',
    img: '/guia/nota.png', imgAlt: 'Nota grande com o texto em letra grande e centralizado',
    steps: [
      'Crie uma nota (tecla N) e escreva.',
      'Arraste um canto da nota: o texto se ajusta sozinho para preencher o espaço.',
      'Quer um tamanho fixo? No painel da nota, em Tamanho do texto, escolha P, M, G ou GG. "A" volta ao automático.',
    ],
    tips: ['O texto vem centralizado; mude em Alinhamento.', 'Aceita listas, **negrito** e # títulos.'],
    ideas: ['Avisos grandes num quadro de apresentação', 'Lembretes rápidos ao lado de cada etapa'],
  },
  {
    id: 'painel', title: 'Painel de edição ao lado', icon: 'palette', version: '0.11',
    what: 'Ao selecionar um elemento, as opções (cores, texto, camadas, ações) aparecem num pop-up colado nele, sem barra de rolagem.',
    img: '/guia/painel.png', imgAlt: 'Pop-up de propriedades ao lado de uma forma selecionada',
    steps: [
      'Clique num elemento: o painel abre à direita dele (ou à esquerda, se não couber).',
      'Se as opções forem muitas, o painel se divide em colunas para caber inteiro na tela.',
      'Role com a roda do mouse normalmente; o canvas não se mexe enquanto o mouse está no painel.',
    ],
    tips: ['Selecione vários elementos para mudar o estilo de todos de uma vez.', 'Ctrl+Alt+C copia o estilo; Ctrl+Alt+V cola em outro.'],
  },
  {
    id: 'arquivos', title: 'Arquivos conectados', icon: 'plug', version: '0.11',
    what: 'Traga um Google Docs, uma planilha, um Excel, um painel do Power BI ou uma página do Notion para dentro do canvas e edite ali mesmo.',
    img: '/guia/conectar.png', imgAlt: 'Card de arquivo conectado mostrando a lista de serviços',
    steps: [
      'Clique em Conectar arquivo (ícone de tomada na barra de baixo) ou aperte G.',
      'Escolha o serviço. O + de cada serviço cria um arquivo novo; o nome abre a sua lista de arquivos.',
      'Ou cole o link de um arquivo: o Trama reconhece o serviço sozinho.',
      'Duplo clique no card para editar. Clique fora (ou Esc) para voltar a mexer no canvas.',
      'O botão de tela cheia abre o arquivo grande; "Voltar ao canvas" retorna.',
    ],
    tips: [
      'Abriu outro arquivo dentro do card? O card passa a guardar esse arquivo.',
      'Um card Documento ou Planilha escrito à mão pode virar arquivo real: duplo clique nele → "Conectar arquivo real".',
      'No navegador comum aparece só a prévia; a edição completa é no app de desktop.',
    ],
    ideas: ['Cronograma no canvas + planilha de custos ao lado', 'Painel do Power BI ou Looker no meio do mapa da operação', 'Quadro do Trello ligado a cada fase', 'Documento de requisitos ao lado do fluxograma'],
  },
  {
    id: 'contas', title: 'Contas conectadas', icon: 'lock', version: '0.11',
    what: 'Entre uma vez na sua conta do Google, Microsoft 365, Notion, Trello, Figma, Miro ou Airtable e todos os arquivos abrem já logados.',
    img: '/guia/contas.png', imgAlt: 'Ajustes, Contas conectadas, com Google e Microsoft',
    steps: [
      'Vá em Ajustes → Contas conectadas.',
      'Clique em Conectar: abre a página oficial de login do serviço no navegador do Trama.',
      'Entre normalmente (vale verificação em duas etapas). Ao voltar, a bolinha fica verde.',
      'Para sair, clique em Desconectar: a sessão e os dados daquele serviço são apagados.',
    ],
    tips: [
      'O Trama nunca vê nem guarda a sua senha. Só a sessão do serviço fica neste computador.',
      'Sites só usam microfone, câmera ou localização se você permitir na hora.',
      'Contas de empresa podem ter regras do administrador que bloqueiam apps de fora.',
    ],
  },
  {
    id: 'navegador-padrao', title: 'Navegador confiável e padrão', icon: 'globe', version: '0.12.1',
    what: 'O navegador do Trama se apresenta como um navegador comum: o login do Google, do Microsoft 365 e de outros serviços abre normalmente, e você pode deixar o Trama como navegador padrão do Windows.',
    img: '/guia/navegador.png', imgAlt: 'Ajustes, Contas conectadas, com o cartão Navegador do Trama como padrão',
    steps: [
      'Vá em Ajustes → Contas conectadas e clique em Tornar padrão.',
      'Na tela do Windows que abrir (Aplicativos padrão → Trama), clique em Definir padrão.',
      'Pronto: links do e-mail, do WhatsApp e de outros programas abrem numa aba do Trama.',
    ],
    tips: [
      'Janelas de login ("Entrar com Google", "Entrar com Microsoft") abrem numa janela própria, como em qualquer navegador, e fecham sozinhas no fim.',
      'O Windows não deixa nenhum programa se tornar padrão sozinho: o último clique é sempre seu.',
      'O Trama continua sem ver nem guardar senhas. Só a sessão fica neste computador.',
      'Se o Google ainda recusar, use Conectar em Contas conectadas e tente de novo depois de atualizar o Trama.',
    ],
  },
  {
    id: 'minha-ia', title: 'Usar minha conta de IA', icon: 'spark', version: '0.11',
    what: 'Use o Claude, o ChatGPT ou o Gemini que você já assina, sem chave de API: o Trama abre o programa oficial de cada IA, já logado.',
    img: '/guia/minha-ia.png', imgAlt: 'Ajustes, Usar minha conta de IA, com Claude, ChatGPT e Gemini',
    steps: [
      'Ajustes → Usar minha conta de IA.',
      'Clique em Instalar (abre um terminal com o instalador oficial).',
      'Clique em Entrar na conta e faça login na página que abrir.',
      'Clique em Usar no chat. No chat (Ctrl+J), troque entre as IAs no seletor do topo.',
    ],
    tips: [
      'Cada resposta mostra quanto consumiu do seu plano; o saldo fica no site da IA.',
      'A IA só pode ler e desenhar no Trama e usar os servidores MCP que você ligar: sem acesso aos seus arquivos ou comandos.',
      'Os apps de conversa (Gemini, ChatGPT, Claude) não deixam outros programas usarem o login deles; por isso o Trama usa os programas oficiais de linha de comando, com a mesma conta.',
    ],
    ideas: ['"Monte a trilha de implantação deste sistema"', '"Explique este fluxograma para um cliente"', '"Crie as etapas da obra com prazos"'],
  },
  {
    id: 'mcp-extra', title: 'Servidores MCP extras', icon: 'cpu', version: '0.11',
    what: 'Dê mais poderes à IA: Google Stitch para desenhar telas, GitHub, Notion ou qualquer servidor MCP.',
    img: '/guia/mcp.png', imgAlt: 'Ajustes, Servidores MCP extras, com Stitch configurado',
    steps: [
      'Ajustes → Servidores MCP extras.',
      'Clique num modelo pronto (Google Stitch, GitHub, Notion) ou em Comando local.',
      'Cole a chave quando o serviço pedir e clique em Salvar servidores.',
      'No chat pela sua conta de IA, peça: "use o Stitch para desenhar a tela de login".',
    ],
    tips: ['As chaves ficam criptografadas e só vão para a IA durante a resposta.', 'Ligue só servidores em que você confia.'],
  },
  {
    id: 'claude-desktop', title: 'Trama dentro do Claude Desktop', icon: 'conn', version: '0.3',
    what: 'O caminho inverso: o Claude Desktop (ou outro app com MCP) lê e desenha no Trama.',
    steps: ['Ajustes → Conectar ao Claude Desktop → Instalar no Claude Desktop.', 'Feche e abra o Claude Desktop.', 'Peça ao Claude: "desenhe no Trama o processo de vendas".'],
    tips: ['Tudo que vem de fora entra como rascunho para você revisar.'],
  },
];
