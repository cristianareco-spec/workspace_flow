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
