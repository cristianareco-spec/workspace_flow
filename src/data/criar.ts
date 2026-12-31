/**
 * O menu "Criar aqui" (0.41): o que dá para criar no quadro, com nome curto, uma linha de explicação e as palavras do dia
 * a dia que levam a cada coisa. Aqui ficam só os dados e as contas (busca, o que combina, onde o menu abre, onde o card
 * nasce); a tela está em src/screens/canvas/MenuCriar.tsx. Testado em tests/criar-dados-0.41.mjs.
 */
import type { IconName } from '../components/icons';
import type { Recurso } from './planos';
import type { ColorName, TramaNode } from './types';

export type QuickKind =
  | 'step' | 'decision' | 'checklist' | 'note' | 'shape' | 'diamond' | 'pill' | 'text'
  | 'card' | 'hub' | 'group' | 'pin' | 'table'
  | 'app-email' | 'app-planilha' | 'app-documento' | 'app-chat' | 'app-kanban' | 'app-navegador' | 'app-codigo' | 'app-terminal' | 'app-painel'
  | 'w-metrica' | 'w-barras' | 'w-linha' | 'w-medidor' | 'w-interruptor' | 'w-nivel' | 'w-status' | 'w-anel' | 'w-rosca' | 'w-ranking' | 'w-pessoa' | 'w-cartaz'
  | 'embed' | 'dev-notion' | 'dev-clickup' | 'dev-crm' | 'com-whatsapp' | 'com-slack' | 'b-estufa' | 'b-cobertura' | 'b-pergolado' | 'b-tenda' | 'b-galpao' | 'b-solar' | 'casa'
  | 'cena' | 'crm-vivo' | 'pipe-fase' | 'jornada' | 'novelo' | 'mutirao' | 'dev-celular' | 'dev-computador' | 'dev-agente' | 'dev-dado' | 'dev-terminal' | 'w-midia' | 'w-cultivos' | 'w-funil' | 'w-persona' | 'w-calendario' | 'w-agenda' | 'w-habito' | 'w-operacao' | 'w-mes' | 'w-dia' | 'dev-aovivo' | 'dev-github' | 'canteiro' | 'b-horta' | 'b-oficina' | 'b-celeiro' | 'b-atelie' | 'b-conteiner' | 'b-cisterna' | 'b-galinheiro' | 'b-composteira' | 'b-lenheiro' | 'b-adega' | 'b-deposito' | 'b-cabana'
  | 'dev-codigo' | 'dev-arquivos' | 'dev-sessoes' | 'dev-agentes' | 'dev-ambientes' | 'dev-banco' | 'dev-raiox' | 'dev-qa' | 'dev-frota'
  | 'au-n8n' | 'au-webhook' | 'au-agenda' | 'au-formulario' | 'au-whatsapp' | 'au-telegram' | 'au-slack' | 'au-discord' | 'au-gmail' | 'au-planilha' | 'au-notion' | 'au-clickup' | 'au-http' | 'au-campos' | 'au-se' | 'au-esperar' | 'au-codigo' | 'au-agente' | 'au-claude' | 'au-memoria';

export type GrupoCriar = 'Fluxo' | 'Novelos' | 'Vendas' | 'Cards' | 'Dev' | 'Apps' | 'Conectar' | 'Automação' | 'Dia a dia' | 'Widgets' | 'Marketing' | '3D e orçamento' | 'Horta e sítio';
/** O grupo, com a marca do título (ícone e cor) e uma linha do que tem dentro. `pago`: o grupo inteiro é de um recurso do plano. */
export const GRUPOS: { nome: GrupoCriar; diz: string; icone: IconName; cor: ColorName | 'acento'; pago?: Recurso }[] = [
  { nome: 'Fluxo', diz: 'o passo a passo do trabalho', icone: 'route', cor: 'acento' },
  { nome: 'Novelos', diz: 'bots de IA com nome e ofício', icone: 'spark', cor: 'rosa', pago: 'novelos' },
  { nome: 'Vendas', diz: 'quem chamar, e quando', icone: 'target', cor: 'verde', pago: 'pipes' },
  { nome: 'Cards', diz: 'blocos para organizar ideias e sistemas', icone: 'panel', cor: 'cinza' },
  { nome: 'Dev', diz: 'agentes, código e o que está no ar', icone: 'terminal', cor: 'azul', pago: 'dev' },
  { nome: 'Apps', diz: 'janelas que você preenche', icone: 'monitor', cor: 'roxo' },
  { nome: 'Conectar', diz: 'as suas ferramentas dentro do quadro', icone: 'plug', cor: 'laranja' },
  { nome: 'Automação', diz: 'passos que rodam no seu n8n', icone: 'conn', cor: 'rosa', pago: 'automacoes' },
  { nome: 'Dia a dia', diz: 'agenda, rotina e o dia de hoje', icone: 'sun', cor: 'amarelo' },
  { nome: 'Widgets', diz: 'números e gráficos', icone: 'chart', cor: 'azul' },
  { nome: 'Marketing', diz: 'cliente, funil e conteúdo', icone: 'flag', cor: 'laranja' },
  { nome: '3D e orçamento', diz: 'com medidas, materiais e preço', icone: 'cube', cor: 'roxo', pago: 'cena3d' },
  { nome: 'Horta e sítio', diz: 'canteiros e construções em 3D', icone: 'leaf', cor: 'verde' },
];

export type ItemCriar = {
  /** Nome curto, embaixo do retrato. */ label: string;
  /** Uma linha para quem nunca usou. */ diz: string;
  /** Palavras do dia a dia que levam até ele. */ busca?: string; /** O nome que a pessoa usa no lugar do nosso: ganha de quem só tem a palavra no meio do nome. */ apelido?: string;
  kind: TramaNode['type']; extra?: Record<string, unknown>;
  /** Tamanho aproximado: posiciona o card e desenha o contorno dele no quadro. */ w: number; h: number;
  group: GrupoCriar; /** Tecla que cria direto, sem o menu. */ key?: string;
};
const app = (a: string, label: string, diz: string, busca: string, w = 340, h = 240): ItemCriar => ({ label, diz, busca, kind: 'app', extra: { app: a }, w, h, group: 'Apps' });
const wid = (k: string, label: string, diz: string, busca: string, w: number, h: number, group: GrupoCriar = 'Widgets'): ItemCriar => ({ label, diz, busca, kind: 'widget', extra: { kind: k }, w, h, group });
const dev = (k: string, label: string, diz: string, busca: string, w: number, h: number, extra: Record<string, unknown> = {}, group: GrupoCriar = 'Dev'): ItemCriar => ({ label, diz, busca, kind: 'dev', extra: { kind: k, ...extra }, w, h, group });
const passo = (stepKey: string, label: string, diz: string, busca = ''): ItemCriar => ({ label, diz, busca, kind: 'dev', extra: { kind: 'passo', stepKey }, w: 230, h: 92, group: 'Automação' });
const obra = (k: string, label: string, diz: string, busca = '', group: GrupoCriar = 'Horta e sítio'): ItemCriar => ({ label, diz, busca: `${busca} construção obra 3d`, kind: 'build', extra: { kind: k }, w: 340, h: 330, group });

/** O que cada opção cria. A ordem é a do menu. */
export const QUICK: Record<QuickKind, ItemCriar> = {
  step: { label: 'Etapa', diz: 'Um passo do trabalho, com responsável e tempo.', busca: 'passo tarefa atividade processo', kind: 'step', w: 280, h: 104, group: 'Fluxo', key: 'E' },
  decision: { label: 'Decisão', diz: 'Uma pergunta que divide o caminho em sim e não.', busca: 'pergunta condição escolha', kind: 'decision', w: 240, h: 84, group: 'Fluxo', key: 'D' },
  shape: { label: 'Caixa', diz: 'Uma forma livre para escrever dentro.', busca: 'forma retângulo quadrado bloco', kind: 'shape', extra: { shape: 'round' }, w: 170, h: 88, group: 'Fluxo' },
  diamond: { label: 'Losango', diz: 'A forma clássica de decisão, para escrever dentro.', busca: 'forma', kind: 'shape', extra: { shape: 'diamond' }, w: 160, h: 120, group: 'Fluxo' },
  pill: { label: 'Início / fim', diz: 'Marca onde o fluxo começa ou termina.', busca: 'começo término forma oval', kind: 'shape', extra: { shape: 'pill' }, w: 170, h: 60, group: 'Fluxo' },
  note: { label: 'Nota', diz: 'Um bilhete para uma ideia solta.', busca: 'post-it postit lembrete anotação adesivo recado ideias', kind: 'note', w: 240, h: 160, group: 'Fluxo', key: 'N' },
  checklist: { label: 'Checklist', diz: 'Uma lista de itens para ir marcando.', busca: 'lista afazeres pendências tarefas to do', apelido: 'lista', kind: 'checklist', w: 280, h: 98, group: 'Fluxo', key: 'I' },
  text: { label: 'Texto', diz: 'Escreva direto no quadro, sem moldura.', busca: 'título escrever rótulo legenda', kind: 'text', w: 268, h: 70, group: 'Fluxo', key: 'T' },
  'pipe-fase': { label: 'Pipe', diz: 'Um processo em fases: o card anda de uma para a outra.', busca: 'kanban processo colunas pipefy trello', kind: 'pipe', w: 300, h: 420, group: 'Fluxo' },
  jornada: { label: 'Jornada', diz: 'Quem faz o quê em cada fase. As setas se arrumam sozinhas.', busca: 'raias swimlane papéis fases fluxograma processo etapas caminho mapa cliente bpmn', apelido: 'raias', kind: 'jornada', w: 1403, h: 578, group: 'Fluxo' },
  novelo: { label: 'Novelo', diz: 'Um bot de IA que trabalha dentro do quadro.', busca: 'robô agente assistente ia inteligência bichinho', kind: 'novelo', w: 360, h: 460, group: 'Novelos' },
  mutirao: { label: 'Mutirão', diz: 'Vários novelos juntos no mesmo trabalho.', busca: 'equipe turma agentes robôs orquestrar juntos dividir plano', kind: 'mutirao', w: 1120, h: 640, group: 'Novelos' },
  'crm-vivo': { label: 'CRM vivo', diz: 'Mostra quem chamar hoje para vender.', busca: 'cliente lead negócio contato venda comercial dinheiro', apelido: 'vendas', kind: 'crm', w: 380, h: 320, group: 'Vendas' },
  card: { label: 'Card', diz: 'Título, texto, etiquetas, pessoas e subtarefas.', busca: 'cartão ficha', kind: 'card', w: 320, h: 132, group: 'Cards' },
  hub: { label: 'Hub / fonte', diz: 'O centro de onde saem as ligações.', busca: 'núcleo origem ia principal', kind: 'hub', w: 150, h: 170, group: 'Cards' },
  group: { label: 'Grupo de serviços', diz: 'Uma lista de serviços, com o valor de cada um.', busca: 'servidor infraestrutura itens', kind: 'group', w: 340, h: 180, group: 'Cards' },
  table: { label: 'Tabela', diz: 'Os campos de uma tabela de banco de dados.', busca: 'entidade colunas modelo', kind: 'table', w: 256, h: 182, group: 'Cards' },
  pin: { label: 'Pin / dispositivo', diz: 'Marca um ponto numa planta, num mapa ou numa foto.', busca: 'marcador local lugar luz sensor câmera casa', kind: 'pin', w: 36, h: 34, group: 'Cards' },

  'dev-frota': dev('frota', 'Frota', 'Os seus agentes de código trabalhando, ao vivo.', 'agentes claude codex paralelo orquestrador', 340, 460),
  'dev-terminal': dev('terminal', 'Terminal', 'Claude, Codex, Gemini ou qualquer comando.', 'comando prompt console', 560, 360),
  'dev-codigo': dev('codigo', 'Editor de código', 'Abra e mude os arquivos do projeto.', 'programar vscode ide', 640, 480, { tree: true }),
  'dev-arquivos': dev('arquivos', 'Arquivos do projeto', 'As pastas do projeto, com busca dentro delas.', 'explorador diretório', 300, 520),
  'dev-aovivo': dev('aovivo', 'Projeto ao vivo', 'Desenha a pasta do projeto enquanto ela muda.', 'mapa telas apis tabelas', 320, 400),
  'dev-raiox': dev('raiox', 'Raio-X', 'Pergunte como o projeto funciona e veja onde está.', 'entender explicar raio x código', 520, 560),
  'dev-qa': dev('qa', 'Relatório de QA', 'Os problemas que o agente encontrou.', 'teste bug erro qualidade achados', 560, 560),
  'dev-agentes': dev('agentes', 'Sessões dos agentes', 'As conversas dos agentes neste computador.', 'histórico claude codex', 980, 600, { intervalo: 20 }),
  'dev-sessoes': dev('sessoes', 'Sessões na nuvem', 'Claude e Codex trabalhando fora do computador.', 'cloud ramo', 420, 520),
  'dev-ambientes': dev('ambientes', 'Ambientes', 'Produção, teste e prévias: o que está no ar.', 'deploy publicar vercel cloudflare staging site', 460, 560),
  'dev-banco': dev('banco', 'Base de dados', 'As tabelas do seu Supabase, com as linhas.', 'banco sql postgres', 720, 500),
  'dev-github': dev('github', 'GitHub', 'Os pull requests do repositório, com a situação.', 'pr código revisão', 380, 420),
  'dev-celular': dev('tela', 'Tela de app', 'Desenhe a tela de um aplicativo de celular.', 'mobile protótipo iphone android', 200, 400, { device: 'celular' }),
  'dev-computador': dev('tela', 'Tela de sistema', 'Desenhe a tela de um site ou de um sistema.', 'computador desktop protótipo', 460, 320, { device: 'computador' }),
  'dev-agente': dev('agente', 'Agente de IA', 'Um passo que roda no Claude ou no Codex.', 'prompt robô', 300, 230),
  'dev-dado': dev('dado', 'Dado / linhagem', 'De onde o dado vem e por onde ele passa.', 'bigquery fonte origem relatório', 270, 200),

  'app-email': app('email', 'E-mail', 'Uma mensagem com remetente, assunto e texto.', 'email correio outlook gmail'),
  'app-planilha': app('planilha', 'Planilha', 'Linhas e colunas para preencher.', 'excel sheets tabela', 380, 230),
  'app-documento': app('documento', 'Documento', 'Uma página de texto com títulos e listas.', 'word doc contrato'),
  'app-chat': app('chat', 'Chat', 'Uma conversa da equipe.', 'mensagem'),
  'app-kanban': app('kanban', 'Kanban', 'Três colunas: a fazer, fazendo e feito.', 'trello tarefas quadro', 420, 250),
  'app-navegador': app('navegador', 'Navegador', 'Uma página de site com endereço.', 'web internet'),
  'app-codigo': app('codigo', 'Código', 'Um trecho de código colorido.', 'programar'),
  'app-terminal': app('terminal', 'Terminal de exemplo', 'Comandos escritos por você, só para mostrar.', 'comando'),
  'app-painel': app('painel', 'Painel de KPIs', 'Os números principais, lado a lado.', 'indicadores dashboard resultado métricas', 360, 200),

  embed: { label: 'Arquivo conectado', diz: 'Google Docs, Excel, Figma e outros, abertos no quadro.', busca: 'planilha drive word power bi trello link site', kind: 'embed', w: 620, h: 440, group: 'Conectar' },
  'dev-notion': dev('notion', 'Base do Notion', 'Uma base sua, em tabela, quadro ou lista.', '', 640, 420, {}, 'Conectar'),
  'dev-crm': dev('crm', 'CRM de vendas', 'Os negócios do seu HubSpot ou Pipedrive.', 'cliente funil', 760, 460, {}, 'Conectar'),
  'dev-clickup': dev('clickup', 'Lista do ClickUp', 'As tarefas de uma lista sua.', '', 640, 420, {}, 'Conectar'),
  'com-whatsapp': { label: 'WhatsApp', diz: 'As suas conversas, abertas dentro do quadro.', busca: 'zap zapzap mensagem', kind: 'embed', extra: { service: 'whatsapp', url: 'https://web.whatsapp.com/', title: 'WhatsApp' }, w: 620, h: 440, group: 'Conectar' },
  'com-slack': { label: 'Slack', diz: 'Os canais da equipe, abertos dentro do quadro.', busca: 'mensagem conversa', kind: 'embed', extra: { service: 'slack', url: 'https://app.slack.com/client', title: 'Slack' }, w: 620, h: 440, group: 'Conectar' },

  'au-n8n': dev('n8n', 'Automação do n8n', 'Um fluxo do seu n8n: ligar, desligar e ver rodar.', 'zapier make robô', 400, 380, {}, 'Automação'),
  'au-webhook': passo('webhook', 'Webhook', 'Começa quando outro sistema avisa.', 'gatilho receber endereço'),
  'au-agenda': passo('agenda', 'Agendamento', 'Começa sozinho, na hora que você marcar.', 'gatilho horário relógio cron'),
  'au-formulario': passo('formulario', 'Formulário', 'Começa quando alguém preenche.', 'gatilho cadastro'),
  'au-whatsapp': passo('whatsapp', 'Enviar WhatsApp', 'Manda a mensagem pela conta oficial da empresa.', 'zap mandar'),
  'au-telegram': passo('telegram', 'Enviar no Telegram', 'Um bot do Telegram manda a mensagem.', 'mandar'),
  'au-slack': passo('slack', 'Enviar no Slack', 'Escreve num canal do Slack.', 'mensagem mandar'),
  'au-discord': passo('discord', 'Enviar no Discord', 'Escreve num canal do Discord.', 'mensagem mandar'),
  'au-gmail': passo('gmail', 'Enviar pelo Gmail', 'Manda um e-mail pela sua conta do Gmail.', 'email correio mandar'),
  'au-planilha': passo('planilha', 'Google Planilhas', 'Lê ou grava linhas numa planilha.', 'sheets excel'),
  'au-notion': passo('notion', 'Página no Notion', 'Cria ou muda uma página de uma base.'),
  'au-clickup': passo('clickup', 'Tarefa no ClickUp', 'Cria uma tarefa na lista que você escolher.'),
  'au-http': passo('http', 'Chamar API', 'Conversa com qualquer sistema da internet.', 'http integração url'),
  'au-campos': passo('campos', 'Ajustar campos', 'Cria, renomeia ou limpa dados no caminho.', 'editar'),
  'au-se': passo('se', 'Se', 'Separa o caminho: sim de um lado, não do outro.', 'condição if decisão'),
  'au-esperar': passo('esperar', 'Esperar', 'Faz uma pausa antes do próximo passo.', 'tempo atraso'),
  'au-codigo': passo('codigo', 'Código JavaScript', 'Para o que não tem passo pronto.', 'programar js'),
  'au-agente': passo('agente', 'Agente no fluxo', 'Lê, decide e responde dentro da automação.', 'ia robô inteligência'),
  'au-claude': passo('claude', 'Modelo Claude', 'A IA que o agente da automação usa.'),
  'au-memoria': passo('memoria', 'Memória', 'O agente lembra as últimas mensagens.', 'histórico ia'),

  'w-dia': wid('dia', 'Resumo do dia', 'Lê o quadro e conta o que fazer hoje.', 'meu tarefas', 320, 400, 'Dia a dia'),
  'w-agenda': wid('agenda', 'Tarefas e eventos', 'O seu dia numa linha do tempo.', 'compromisso horário reunião', 320, 400, 'Dia a dia'),
  'w-habito': wid('habito', 'Hábito da semana', 'Marque os dias em que você cumpriu.', 'rotina meta treino', 340, 170, 'Dia a dia'),
  'w-mes': wid('mes', 'Calendário do mês', 'O mês inteiro, com as entregas.', 'agenda data prazo', 320, 380, 'Dia a dia'),

  'w-metrica': wid('metrica', 'Métrica', 'Um número grande, com a curva embaixo.', 'kpi indicador valor dinheiro faturamento', 220, 150),
  'w-barras': wid('barras', 'Barras', 'Compare valores lado a lado.', 'gráfico colunas faturamento comparação', 300, 170),
  'w-linha': wid('linha', 'Linha', 'Veja como um número muda com o tempo.', 'gráfico evolução curva', 300, 180),
  'w-rosca': wid('rosca', 'Rosca', 'As partes de um total.', 'gráfico pizza porcentagem', 320, 220),
  'w-anel': wid('anel', 'Anel de meta', 'Quanto da meta já foi feito.', 'kpi objetivo porcentagem progresso', 220, 230),
  'w-medidor': wid('medidor', 'Medidor', 'Um arco entre o mínimo e o máximo.', 'velocímetro temperatura', 220, 210),
  'w-ranking': wid('ranking', 'Ranking', 'Quem está na frente, em ordem.', 'posição melhor colocação', 280, 220),
  'w-status': wid('status', 'Lista de status', 'O que está bem e o que pede atenção.', 'serviços alerta situação', 280, 150),
  'w-nivel': wid('nivel', 'Nível', 'Quanto já encheu, numa barra só.', 'progresso porcentagem volume', 220, 110),
  'w-interruptor': wid('interruptor', 'Interruptor', 'Ligado ou desligado, num toque.', 'botão chave', 220, 92),
  'w-pessoa': wid('pessoa', 'Cartão de pessoa', 'Nome, cargo e os números de alguém.', 'perfil contato equipe funcionário', 260, 200),
  'w-operacao': wid('operacao', 'Painel de operação', 'Placas que acendem quando algo sai do normal.', 'alerta monitor canais', 640, 520),
  'w-midia': wid('midia', 'Tela de mídia', 'Um vídeo ou uma aula, com tempo e faixa.', 'player tv', 400, 230),
  'w-cartaz': wid('cartaz', 'Cartaz', 'Uma chamada grande, com destaques.', 'pôster anúncio banner propaganda', 360, 420),
  'w-cultivos': wid('cultivos', 'Cartaz de verduras', 'Verduras desenhadas, com o tempo de colheita.', 'horta planta legume', 560, 420),

  'w-funil': wid('funil', 'Funil', 'De quem visita a quem compra, etapa por etapa.', 'vendas conversão leads', 420, 340, 'Marketing'),
  'w-persona': wid('persona', 'Persona', 'O retrato do seu cliente ideal.', 'público alvo perfil', 320, 330, 'Marketing'),
  'w-calendario': wid('calendario', 'Calendário de conteúdo', 'O que publicar em cada dia e em cada canal.', 'post instagram redes sociais', 620, 300, 'Marketing'),

  casa: { label: 'Projeto de casa', diz: 'Desenhe a planta e veja a casa em 3D, com o custo da obra.', busca: 'planta baixa construir construção obra 3d arquitetura engenharia reforma sobrado cômodo quarto imóvel orçamento', apelido: 'casa', kind: 'casa', w: 380, h: 360, group: '3D e orçamento' },
  'b-estufa': obra('estufa', 'Estufa', 'Cobertura, plantas dentro e o preço de tudo.', 'plantas', '3D e orçamento'),
  'b-cobertura': obra('cobertura', 'Cobertura', 'Um teto para garagem, quintal ou área externa.', 'telhado', '3D e orçamento'),
  'b-pergolado': obra('pergolado', 'Pergolado', 'Madeira aberta em cima, para sombra leve.', 'jardim', '3D e orçamento'),
  'b-tenda': obra('tenda', 'Tenda / barraca', 'Lona grande para evento ou feira.', '', '3D e orçamento'),
  'b-galpao': obra('galpao', 'Galpão', 'Espaço fechado para estoque ou produção.', 'depósito armazém', '3D e orçamento'),
  'b-solar': obra('solar', 'Usina solar', 'Placas no chão, com a energia que elas geram.', 'painel energia', '3D e orçamento'),
  cena: { label: 'Cena 3D', diz: 'Peças em três dimensões, ligadas por um fluxo.', busca: 'maquete logística isométrico', kind: 'cena', w: 640, h: 460, group: '3D e orçamento' },

  canteiro: { label: 'Canteiro / vaso', diz: 'Quantas mudas cabem e quando colher.', busca: 'planta horta verdura tempero', kind: 'canteiro', w: 300, h: 380, group: 'Horta e sítio' },
  'b-horta': obra('horta', 'Horta urbana', 'Canteiros, treliça e água num espaço pequeno.', 'verdura planta'),
  'b-oficina': obra('oficina', 'Oficina', 'Com uma área coberta na frente.', 'marcenaria'),
  'b-celeiro': obra('celeiro', 'Celeiro', 'Com mezanino e telheiro ao lado.', 'fazenda'),
  'b-atelie': obra('atelie', 'Ateliê', 'Com uma estufa encostada.', 'arte'),
  'b-conteiner': obra('conteiner', 'Contêiner', 'Uma fazenda em prateleiras, ou uma estufa.', 'container'),
  'b-cisterna': obra('cisterna', 'Captação de chuva', 'A água do telhado guardada em caixas.', 'cisterna'),
  'b-galinheiro': obra('galinheiro', 'Galinheiro', 'Casinha e cercado de tela.', 'galinha ovo'),
  'b-composteira': obra('composteira', 'Composteira', 'Três caixas para o resto virar adubo.', 'compostagem'),
  'b-lenheiro': obra('lenheiro', 'Lenheiro', 'Lenha empilhada, seca e coberta.', 'madeira'),
  'b-adega': obra('adega', 'Adega de raízes', 'Meio enterrada, para guardar alimento fresco.'),
  'b-deposito': obra('deposito', 'Depósito', 'Uma casinha para as ferramentas.'),
  'b-cabana': obra('cabana', 'Cabana', 'Casa pequena de madeira, com telhado verde.', 'chalé casa'),
};
export const TODOS = Object.keys(QUICK) as QuickKind[];
/** Quantos cabem numa fileira do menu: "Continua daqui" e "Recentes" ocupam uma só. */
export const NA_LINHA = 4;
export const grupoDe = (g: GrupoCriar) => GRUPOS.find((x) => x.nome === g)!;

/* ---------- busca ---------- */

const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const INDICE = TODOS.map((k) => {
  const q = QUICK[k], nome = simples(q.label), busca = simples(q.busca ?? '').split(' ').filter(Boolean);
  // "Lista do ClickUp", "Tarefa no ClickUp": quem escreve só "lista" ou "tarefa" quer o que funciona sem conta nenhuma.
  // Nesses cards, quem puxa é o nome do serviço; a palavra comum vale como qualquer palavra do dia a dia.
  const [geral, servico] = q.group === 'Conectar' || q.group === 'Automação' ? nome.split(/ (?:do|no|na|pelo|pela) /) : [];
  return { k, nome, servico: !!servico, apelido: q.apelido, palavras: (servico ?? nome).split(' '), busca: servico ? [...busca, ...geral.split(' ')] : busca, diz: simples(q.diz).split(' '), grupo: simples(q.group).split(' ') };
});
/** Trocas, faltas e sobras de letra entre duas palavras. Para de contar quando passa do limite. */
function distancia(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let ant2: number[] = [], ant = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const at = [i];
    for (let j = 1; j <= b.length; j++) {
      at[j] = Math.min(ant[j] + 1, at[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) at[j] = Math.min(at[j], ant2[j - 2] + 1);
    }
    if (Math.min(...at) > max) return max + 1;
    ant2 = ant; ant = at;
  }
  return ant[b.length];
}
type Linha = (typeof INDICE)[number];
/** Quanto uma palavra digitada combina com um item: 0 é não. `meia`: a última palavra de uma frase, que pode estar no começo. */
function pontos(x: Linha, t: string, meia = false): number {
  if (x.palavras[0] === t) return 100;
  if (x.palavras.includes(t)) return 90;
  if (x.busca.includes(t)) return 85;
  if (x.palavras[0].startsWith(t)) return 80;
  if (x.palavras.some((p) => p.startsWith(t))) return 60;
  if (t.length < 3) return !meia ? 0 : x.busca.some((p) => p.startsWith(t)) ? 35 : x.diz.some((p) => p.startsWith(t)) ? 15 : 0;
  if (x.busca.some((p) => p.startsWith(t))) return 50;
  if (x.grupo.some((g) => g.startsWith(t))) return 40;
  if (x.diz.some((p) => p === t || (t.length > 3 && p.startsWith(t)))) return 30;
  return 0;
}
const parecido = (x: Linha, t: string) => {
  const max = t.length >= 7 ? 2 : t.length >= 4 ? 1 : 0; if (!max) return 0;
  const perto = (l: string[]) => l.some((p) => p.length >= 4 && p[0] === t[0] && distancia(t, p, max) <= max);
  return perto(x.palavras) ? 20 : perto(x.busca) ? 10 : 0;
};
const LIGACAO = new Set('a o as os um uma uns umas de do da dos das no na nos nas em para pra com e ou meu minha criar crie fazer quero preciso adicionar novo nova'.split(' '));
/**
 * O que a pessoa quis dizer, do mais certo para o menos certo. Todas as palavras têm de bater em alguma coisa: nome,
 * palavra do dia a dia, grupo ou explicação. Letra trocada só entra quando nada bate de verdade.
 */
export function buscarCriar(q: string): QuickKind[] {
  const dito = simples(q); if (!dito) return TODOS;
  // "gráfico de linha", "criar uma nota": as palavras de ligação não contam
  const t = dito.split(' ').filter((p) => !LIGACAO.has(p)).join(' ') || dito;
  const com = (f: (x: Linha, p: string, meia: boolean) => number) => INDICE.map((x, i) => {
    // o nome inteiro, o apelido, o começo do nome em palavras inteiras (ou uma frase pela metade)
    const inteiro = x.nome === t ? 400 : x.apelido === t ? 300 : x.nome.startsWith(t) && (t.includes(' ') || (!x.servico && x.nome[t.length] === ' ')) ? 200 : 0, l = t.split(' ').map((p, n, todas) => f(x, p, n > 0 && n === todas.length - 1));
    return { k: x.k, i, n: l.includes(0) && !inteiro ? 0 : inteiro + l.reduce((a, b) => a + b, 0) / l.length };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.k);
  const certo = com(pontos);
  return certo.length ? certo : com((x, p, meia) => pontos(x, p, meia) || parecido(x, p));
}

/* ---------- o que combina com a origem ---------- */

export type OrigemCriar = { tipo?: string; /** `kind` do card de dev ou do widget. */ sub?: string; /** Chave do passo da automação. */ passo?: string };
const GRAFICOS: QuickKind[] = ['w-rosca', 'w-barras', 'w-metrica', 'w-ranking'];
const CODIGO: QuickKind[] = ['dev-terminal', 'dev-codigo', 'dev-raiox', 'dev-qa'];
const DEPOIS: Record<string, QuickKind[]> = {
  step: ['step', 'decision', 'checklist', 'note'], decision: ['step', 'pill', 'note', 'decision'], shape: ['shape', 'diamond', 'pill', 'note'], note: ['note', 'card', 'step', 'checklist'],
  checklist: ['step', 'note', 'card', 'checklist'], card: ['card', 'group', 'note', 'checklist'], hub: ['card', 'group', 'hub', 'note'], group: ['group', 'card', 'table', 'note'], table: ['table', 'note', 'dev-banco', 'dev-dado'],
  app: ['app-documento', 'app-planilha', 'note', 'step'], widget: GRAFICOS, crm: GRAFICOS, jornada: ['note', 'checklist', 'w-barras', 'jornada'], pipe: ['pipe-fase', 'w-barras', 'w-rosca', 'note'], pipecard: ['note', 'checklist', 'card', 'app-documento'],
  novelo: ['checklist', 'note', 'card', 'pipe-fase'], mutirao: ['checklist', 'note', 'card', 'pipe-fase'], build: ['note', 'app-planilha', 'canteiro', 'w-status'], casa: ['note', 'checklist', 'app-planilha', 'casa'], canteiro: ['canteiro', 'w-habito', 'note', 'b-horta'], cena: ['w-status', 'w-metrica', 'note', 'cena'],
};
const DEV: Record<string, QuickKind[]> = {
  passo: ['au-se', 'au-esperar', 'au-whatsapp', 'au-planilha'], n8n: ['au-n8n', 'w-status', 'note', 'step'], tela: ['dev-celular', 'dev-computador', 'note', 'decision'], notion: GRAFICOS, clickup: GRAFICOS, crm: GRAFICOS,
  banco: ['table', 'dev-dado', 'w-barras', 'note'], dado: ['dev-dado', 'dev-banco', 'w-linha', 'note'], agente: ['dev-agente', 'decision', 'note', 'app-documento'], terminal: ['dev-codigo', 'dev-arquivos', 'dev-raiox', 'dev-qa'],
  codigo: ['dev-terminal', 'dev-arquivos', 'dev-raiox', 'dev-qa'], frota: ['checklist', 'note', 'dev-raiox', 'dev-qa'], github: ['dev-ambientes', 'dev-qa', 'dev-raiox', 'note'],
};
/** Uma linha do que faz sentido criar em seguida, conforme o card de onde a ligação saiu. A primeira é a que o Enter cria. */
export function combina(o: OrigemCriar): QuickKind[] {
  if (o.tipo === 'dev') {
    if (o.sub === 'passo' && o.passo === 'agente') return ['au-claude', 'au-memoria', 'au-gmail', 'au-planilha'];
    return DEV[o.sub ?? ''] ?? CODIGO;
  }
  return DEPOIS[o.tipo ?? ''] ?? ['note', 'step', 'card', 'checklist'];
}

/* ---------- onde o menu abre e onde o card nasce ---------- */

export type Caixa = { x: number; y: number; w: number; h: number };
const cobre = (a: Caixa, b: Caixa) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** O menu fica ao lado do lugar onde o card nasce, para a pessoa ver o contorno dele. Sem espaço, tapa o mínimo. */
export function lugarDoMenu(nasce: Caixa, tam: { w: number; h: number }, area: { w: number; h: number }, vao = 16, fora = { topo: 8, pe: 8 }): { x: number; y: number } {
  // `fora` é o que o menu não deve cobrir em cima e embaixo (o topo do espaço e a barra). Em janela baixa, só a borda é respeitada.
  const cabe = area.h - fora.topo - fora.pe >= tam.h, topo = cabe ? fora.topo : 8, pe = cabe ? fora.pe : 8;
  const lim = (v: number, t: number, a: number, ini = 8, fim = 8) => Math.max(ini, Math.min(v, a - t - fim));
  const aqui = (x: number, y: number) => ({ x: lim(x, tam.w, area.w), y: lim(y, tam.h, area.h, topo, pe) });
  const alto = nasce.y - 14;
  const casas = [aqui(nasce.x + nasce.w + vao, alto), aqui(nasce.x - tam.w - vao, alto), aqui(nasce.x, nasce.y + nasce.h + vao), aqui(nasce.x, nasce.y - tam.h - vao)];
  let melhor = casas[0], menos = Infinity;
  for (const c of casas) { const n = cobre({ ...c, ...tam }, nasce); if (n < menos - 1) { menos = n; melhor = c; } }
  return melhor;
}

/** Aberto pelo botão Criar, não há um ponto escolhido: o card nasce onde o menu e ele cabem lado a lado, no meio da área livre. */
export function lugarDoBotao(card: { w: number; h: number }, menu: { w: number; h: number }, area: { w: number; h: number }, vao = 16, fora = { topo: 8, pe: 8 }): { x: number; y: number } {
  const sobra = area.w - menu.w - vao - card.w, y = Math.max(fora.topo, fora.topo + (area.h - fora.topo - fora.pe - card.h) * 0.42);
  return { x: sobra >= 16 ? sobra / 2 + menu.w + vao : Math.max(8, (area.w - card.w) / 2), y };
}

/** Onde nasce um card ligado: do lado de fora da bolinha de onde a linha saiu. Com `vizinhos`, entra na fila sem cobrir ninguém. */
export function lugarLigado(tam: { w: number; h: number }, bolinha: string, ponto: { x: number; y: number }, vizinhos: Caixa[] = []): { x: number; y: number } {
  const h = ['t', 'r', 'b', 'l'].includes(bolinha) ? bolinha : 'r', lateral = h === 'r' || h === 'l';
  const base = { x: ponto.x - (h === 'l' ? tam.w : h === 'r' ? 0 : tam.w / 2), y: ponto.y - (h === 't' ? tam.h : h === 'b' ? 0 : tam.h / 2) };
  const bate = (p: { x: number; y: number }) => vizinhos.some((b) => p.x < b.x + b.w + 12 && p.x + tam.w + 12 > b.x && p.y < b.y + b.h + 12 && p.y + tam.h + 12 > b.y);
  let at = base;
  // Ao lado: desce em fila. Em cima ou embaixo: tenta direita e esquerda, alternando.
  for (let i = 1; i < 60 && bate(at); i++) {
    const k = lateral ? i : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
    at = lateral ? { x: base.x, y: base.y + k * (24 + Math.min(tam.h, 90)) } : { x: base.x + k * (24 + tam.w), y: base.y };
  }
  return at;
}

/** Setas do teclado numa grade de linhas desiguais: direita e esquerda seguem a leitura; em cima e embaixo, o mais próximo. */
export function vizinho(caixas: Caixa[], i: number, para: 'cima' | 'baixo' | 'esquerda' | 'direita'): number {
  if (!caixas.length) return -1;
  if (i < 0 || i >= caixas.length) return 0;
  if (para === 'direita') return Math.min(caixas.length - 1, i + 1);
  if (para === 'esquerda') return Math.max(0, i - 1);
  const eu = caixas[i], meio = (c: Caixa) => c.x + c.w / 2, desce = para === 'baixo';
  const linhas = caixas.map((c, j) => ({ j, c })).filter(({ c }) => (desce ? c.y > eu.y + 4 : c.y < eu.y - 4));
  if (!linhas.length) return i;
  const y = desce ? Math.min(...linhas.map((l) => l.c.y)) : Math.max(...linhas.map((l) => l.c.y));
  return linhas.filter((l) => Math.abs(l.c.y - y) < 5).sort((a, b) => Math.abs(meio(a.c) - meio(eu)) - Math.abs(meio(b.c) - meio(eu)))[0].j;
}
