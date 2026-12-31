# Trama

Workspace em canvas com zoom para montar implantações e trilhas de treinamento.
Não é preso a nenhuma empresa: nome, cores, equipe, fases e conteúdo inicial vêm de configuração,
para usar o mesmo código em qualquer app, sistema ou treinamento.

## Marca e conteúdo

Copie `.env.example` para `.env` e ajuste. Tudo é opcional.

| Variável | Padrão | O que muda |
| --- | --- | --- |
| `VITE_APP_NAME` | Trama | nome na aba e na marca |
| `VITE_APP_MARK` | primeira letra do nome | letra ou sigla do quadrado da marca e do favicon |
| `VITE_BRAND_ACCENT` | `#3A5CCC` | cor de acento (botões, seleção, etapas, conexões) |
| `VITE_BRAND_INK` | `#161B26` | cor de tinta; texto, bordas, fundos e sombras derivam dela |
| `VITE_TEAM_NAME` | (vazio) | rótulo acima do título das telas; sem ele, não aparece |
| `VITE_USER_NAME` | Você | pessoa usando o app até o login entrar |
| `VITE_PHASES` | Descoberta, …, Hypercare | fases padrão de um espaço novo |
| `VITE_DEMO` | true | `false` começa vazio, sem o conteúdo de exemplo |

As cores entram em `src/config.ts` como variáveis CSS (`--accent`, `--ink`); os demais tokens
em `src/styles/tokens.css` são calculados a partir delas, nos temas claro e escuro.
O conteúdo de exemplo (empresa e pessoas inventadas) fica isolado em `src/demo/`.

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## App de desktop (Windows)

O mesmo código vira um app instalável com Electron.

- **Instalador pronto:** no GitHub, abra Actions > App Windows > a execução mais recente e baixe
  `Trama-instalador-windows` em Artifacts. Dentro está `Trama-Setup-<versão>.exe`.
  Para publicar em Releases, envie um commit com `[release]` na mensagem (ou uma tag `v*`);
  a versão vem do `package.json`.
- **Montar na sua máquina (Windows):** `npm install` e `npm run dist:win`; o `.exe` fica em `release/`.
- **Abrir sem instalar, para testar:** `npm run app`.

O instalador não tem assinatura digital ainda, então o Windows mostra o aviso do SmartScreen:
clique em "Mais informações" e depois em "Executar assim mesmo".

### Atualização automática

O app procura versão nova no GitHub Releases ao abrir, a cada hora e ao voltar para a janela.
Baixa em segundo plano e, a partir da 0.3.1, se instala sozinho: mostra um aviso com contagem
de 60 segundos e reinicia já na versão nova (salva os dados antes). Não reinicia no meio de
uma gravação ou conversa com a IA; "Depois" deixa para quando o computador ficar parado
10 minutos ou o app for fechado. Ajustes > Atualizações tem "Procurar agora".
Quem está na 0.1.0 instala a versão nova uma vez, à mão.

### Onde ficam os dados

Tudo fica no computador, em `%APPDATA%\Trama` (Windows):

| Arquivo | Conteúdo |
| --- | --- |
| `dados.json` | espaços, quadros, pessoas, ajustes e registro da IA |
| `arquivos/` | PDFs, imagens e demais materiais enviados |
| `backups/` | cópias de `dados.json`: uma por dia (14), uma a cada abertura (10), uma por hora de uso (24) |
| `chaves.bin` | chaves de IA, cifradas pelo Windows (safeStorage) |

Tudo é salvo sozinho a cada mudança. Ajustes > Armazenamento abre a pasta, exporta e importa
um backup, faz uma cópia na hora e restaura qualquer cópia automática (antes de restaurar, o app
guarda o estado atual).

## Inteligência artificial

Em Ajustes > Inteligência artificial, cole a chave de API do Claude (Anthropic), do ChatGPT
(OpenAI) ou do Gemini (Google) e escolha o modelo. Para o Claude também dá para entrar sem
colar chave: rode `ant auth login` no terminal do computador e o app usa esse login.

A assinatura do Claude Desktop/claude.ai não pode ser usada por outros apps. Para usar o
Claude Desktop com o Trama, conecte o MCP (abaixo): o Claude Desktop passa a ter as mesmas
ferramentas do chat do app.

### Chat (Ctrl/⌘ + J)

O botão **Claude** do canvas abre a conversa. A IA lê e mexe no Trama com ferramentas:
lê o quadro, desenha mapas completos (como rascunho para aplicar ou revisar), cria, edita,
liga e exclui elementos (etapas, decisões, marcos, notas, textos, formas de fluxograma,
checklists, links e fases), monta o workspace de cada etapa, lê PDFs enviados, captura
páginas com o navegador interno e mostra o resultado na tela. Tudo pode ser desfeito com
Ctrl/⌘ + Z. As conversas ficam salvas por espaço, com histórico.

Sem chave, use **Colar resposta**: o app copia as instruções e o formato, você cola em
qualquer chat (claude.ai, ChatGPT, Gemini) e cola a resposta de volta.

No Claude, o app usa os *fallbacks* do servidor: se o modelo principal recusar um pedido,
a Anthropic tenta outro modelo automaticamente.

### Claude Desktop (MCP)

O app traz um servidor MCP. Em Ajustes > Conectar ao Claude Desktop, clique em
"Instalar no Claude Desktop" e reinicie o Claude Desktop. Ferramentas: as mesmas do chat
(`listar_espacos`, `ler_quadro`, `desenhar_mapa`, `criar_elementos`, `editar_elementos`,
`excluir_elementos`, `ligar_elementos`, `ler_material`, `capturar_pagina`, `mostrar_na_tela`…).
Cada ação fica no registro da mesma tela.

## Navegador e gravação de tela

O botão do globo abre o navegador interno, no estilo do Chrome: várias abas (Ctrl+T, Ctrl+W,
Ctrl+Tab, arrastar para reordenar, botão do meio fecha), barra de endereço com sugestões do
histórico e dos favoritos, barra de favoritos (Ctrl+D), localizar na página (Ctrl+F), zoom
(Ctrl +/−/0), ferramentas do desenvolvedor (F12), menu de contexto e cadeado / "Não seguro".
Links que abrem outra janela viram uma aba nova. Logins ficam salvos entre usos.

Ele se apresenta como um navegador comum (sem a marca "Electron"), e nas páginas de login do
Google usa uma identidade de navegador aceita por elas: assim "Entrar com Google" funciona. Janelas
de login (OAuth) abrem numa janela própria, como no Chrome. O instalador registra o Trama em
**Aplicativos padrão** do Windows; em Ajustes → Contas conectadas → **Tornar padrão** abre essa
tela, e links de outros programas passam a abrir numa aba do Trama (`electron/identity.cjs`).

- **Capturar** (área visível ou página inteira, no menu ⋮) põe a imagem no canvas aberto.
- **Tela ao vivo** manda a aba (ou todas, pelo menu ⋮) para o canvas como tela ao vivo.

### Copiloto no navegador (Ctrl+E)

O botão **Copiloto** abre um painel ao lado da página (fusão com o bot Copiloto):

- **Explicar com IA**: lê os botões, abas, filtros, campos e números reais da página e explica
  cada um, numerado na própria página, com um balão sobre o elemento escolhido (← → avançam).
- **Mapear elementos**: numera tudo sem usar IA.
- **Pergunte sobre esta tela**: "como emito um relatório?" e ele aponta os elementos.
- **Explicar ao clicar**: clicou num botão, a explicação dele acende.
- **Gravar treinamento**: navegue e clique como um usuário; cada clique vira um passo com a
  foto da tela. **Enviar ao canvas** cria uma tela ao vivo com uma mini aba por tela visitada.
- Telas explicadas ficam salvas: ao voltar a uma tela conhecida, as explicações aparecem
  sozinhas (o menu ⋮ apaga a memória). A IA usada é a mesma configurada no app.

O navegador se apresenta como um Chrome comum (logins do Google funcionam) e guarda os
logins entre usos. **Complementos** (menu ⋮) ativa extensões do Chrome a partir da pasta
descompactada (com `manifest.json`); a Chrome Web Store não instala direto no Trama.

O botão de gravação grava a tela ou uma janela, com microfone e som do computador, pausa e
contagem 3-2-1; o vídeo entra no canvas como material.

## Tela ao vivo (o sistema real dentro do treinamento)

Uma tela ao vivo é um mini navegador no canvas, com mini abas (por exemplo **Painel** e
**Retenção**) e a miniatura de cada tela. Duplo clique abre o sistema real por cima do canvas:

- **Explicar**: explicações à esquerda e à direita, ligadas por linhas ao botão, aba, filtro
  ou indicador que explicam. Setas ←/→ (ou os botões embaixo) vão passo a passo, destacando o
  elemento. Clicar num botão explicado na página acende a explicação dele.
- **+ Explicação**: clique em qualquer elemento da página para criar a explicação dele.
- **Ler tela**: lista os elementos reais da página (botões, abas, filtros, campos,
  indicadores) para virar explicação com um clique.
- **Explicar com IA**: o Claude lê a tela e escreve as explicações.
- **Navegar**: navegue à vontade; a tela explicada continua sendo a fixada, com **Voltar para
  a tela**. **Fixar esta tela** troca a tela da aba pela atual.
- Tamanho da tela como no DevTools (1280×720, 1366×768, 1920×1080, celular ou ajustar).

Duplo clique num print tirado pelo navegador interno transforma o print em tela ao vivo (o
print vira a miniatura). Atalho **W** cria uma tela nova. A leitura das páginas vem da fusão
com o **Copiloto** (o bot de explicar telas do mesmo autor): nomes acessíveis, papéis,
regiões e valores dos controles, com campos sensíveis mascarados.

A IA usa as ferramentas `ler_tela` e `explicar_tela` (e `criar_elementos` com `tipo: "tela"`),
no chat do app e no Claude Desktop (MCP). Exemplo de pedido: *"Crie uma tela ao vivo do QAS
com as abas Painel e Retenção e explique cada botão."*

## Desenho livre e edição (estilo quadro branco)

Inspirado no [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT):

- **Setas e linhas livres** (A / L): arraste para desenhar; selecione para mover as pontas,
  criar dobras pelos pontos do meio (duplo clique remove), Shift trava o ângulo. Formato reto,
  curvo ou em cotovelo, seis tipos de ponta e rótulo no meio (Enter).
- **Painel de propriedades** à direita: cor do traço e do fundo, preenchimento (sólido, hachura,
  hachura cruzada, pontos, zigue-zague), espessura, tracejado, traço à mão (preciso, rascunho,
  bem solto), cantos, fonte manuscrita (Virgil), normal ou código, alinhamento, opacidade.
  A última escolha vira o padrão do próximo desenho.
- **Organizar:** camadas (frente/trás), alinhar e distribuir, agrupar, travar, espelhar,
  copiar e colar estilo, encaixe na grade e guias de alinhamento ao arrastar.
- **Borracha** (X), **laser** para apresentar (K) e **trava de ferramenta** (Q).
- **Biblioteca** (Alt+B): blocos prontos e os seus, para reutilizar em qualquer espaço.
- **Exportar imagem** (Ctrl+Shift+E): PNG ou SVG do quadro ou da seleção, com ou sem fundo,
  em 1×, 2× ou 3×, ou copiar como PNG (Shift+Alt+C).
- **Modo zen** (Alt+Z) e lista de atalhos (?).

A IA também usa tudo isso: `criar_elementos` aceita `tipo: seta` (com `pontos` ou `de`/`para`)
e as propriedades de estilo (`traco`, `preenchimento`, `rugosidade`, `fonte`…).

## Para qualquer diagrama: processos, arquitetura, banco de dados e imóveis

**Modelos prontos** (botão *Modelos* ou tecla M), com prévia e busca:

- **Processos:** raias por área ou papel (BPMN simples) com início, atividades e decisões; fluxogramas.
- **Arquitetura:** aplicação web, e-commerce com microsserviços e filas, pipeline de dados.
  Formas com **ícone** (usuário, API, servidor, banco, cache, fila, evento, função, container,
  nuvem, segurança, pagamento, IA…) e uma linha de **detalhe** com a tecnologia.
- **Técnicos:** banco de dados com **tabelas** (campos com PK, FK e UK; duplo clique edita
  `nome: tipo pk`), máquina de estados e diagrama de sequência.
- **Negócios:** organograma, mapa mental, linha do tempo e matriz SWOT.
- **Imóveis:** planta baixa com **cômodos** (paredes, piso, medidas e área em m², escala
  50 px = 1 m), **portas, portas de correr e janelas** (girar e espelhar), móveis com ícones e a
  **ficha do imóvel**. Exemplos: apartamento de 2 quartos e casa térrea com quintal e piscina.

**Desenhar com IA:** descreva (por exemplo *“arquitetura de um e-commerce com pagamentos e
filas”* ou *“planta de apartamento 2 quartos 60 m²”*) e a IA monta no quadro. As ferramentas
`criar_elementos` (tipos `tabela`, `raias`, `jornada`, `comodo`, `abertura`, `icone`, `detalhe`, `raia`,
`x_m`/`y_m` em metros) e `organizar` fazem a **organização automática**: de cima para baixo,
da esquerda para a direita, radial (mapa mental), em linha (linha do tempo) ou em grade.

**Exportar** (Ctrl+Shift+E): PNG, SVG, **PDF**, **draw.io** (.drawio, editável no diagrams.net)
e **Mermaid** (fluxograma com raias e fases como grupos; tabelas viram `erDiagram`), para salvar
ou copiar.

## Stack

- React + TypeScript + Vite
- React Flow (`@xyflow/react`): canvas, zoom, conexões
- Motion: abertura do conteúdo (câmera 380ms + expansão 520ms)
- Electron + electron-builder: app de desktop e instalador do Windows
- Zustand: estado; salvo em `dados.json` no app de desktop e no `localStorage` no navegador
- pdf.js: leitura e recorte de PDFs
- electron-updater: atualização pelo GitHub Releases
- SDK da Anthropic, APIs da OpenAI e do Gemini: geração de mapas
- rough.js (MIT): traço à mão e hachuras · fonte Virgil (OFL) · html-to-image (MIT): exportar

## Estrutura

```
src/
  styles/tokens.css        cores, raios, sombras e tempos do design system (claro e escuro)
  styles/canvas.css        nós, portas, conexões, zoom semântico, painel de foco
  index.css                classes base: btn, tag, card, float, mono, av, trow, seg, toast
  components/icons.ts      ícones extraídos das telas do design
  data/types.ts            modelo: espaços, fases, tipos de elemento, saúde
  config.ts                marca e conteúdo configuráveis (lê o .env)
  demo/seed.ts             conteúdo de exemplo, carregado só com VITE_DEMO diferente de false
  data/store.ts            pessoas, espaços, quadro de cada espaço e atividade (vira o banco depois)
  screens/Espacos.tsx      tela 02
  screens/canvas/          canvas, conteúdo aberto, cronograma, trilha, painel de IA
  screens/Trilhas|Materiais|Pessoas|Ajustes.tsx
  screens/canvas/sketch.tsx      traço à mão (rough.js), formas e setas em SVG
  screens/canvas/StylePanel.tsx  painel de propriedades e organização
  screens/canvas/arrange.ts      alinhar, distribuir, camadas, grupos, travas, guias
  screens/canvas/extras.tsx      exportar imagem, biblioteca e atalhos
  ai/map.ts                mapa da IA -> rascunhos no canvas (layout)
  ai/tools.ts              ferramentas da IA (chat e MCP) executadas no app
  ai/mcp.ts                ponte do MCP para ai/tools.ts
  components/ChatDock.tsx  conversa com a IA
  components/Recorder.tsx  gravação de tela
  platform.ts              ponte com o Electron (arquivos, IA, atualização)
electron/
  main.cjs                 janela, dados em disco, IA, atualização, ponte MCP
  ai.cjs                   geração de mapas (Claude, ChatGPT, Gemini)
  chat.cjs                 turnos de conversa com ferramentas nos três provedores
  tools.cjs                definição das ferramentas da IA (chat e MCP)
  tools-novelo.cjs         a versão curta das ferramentas, para os novelos
  gasto.cjs                quanto cada assinatura diz que gastou
  browser.cjs              navegador interno e captura de páginas
  map-schema.json          instruções e formato do mapa gerado pela IA
  mcp-stdio.cjs            servidor MCP usado pelo Claude Desktop
```

## Cards, hubs, painéis e casa inteligente (0.8)

Elementos ricos que nascem uns dos outros, como num app moderno de orquestração:

- **Botões +** em volta do elemento selecionado criam um novo elemento já ligado (direita, baixo,
  esquerda). O menu traz fluxo, **cards, apps e widgets**; Shift + clique repete o mesmo tipo.
  Cards e hubs **recolhem o ramo** (botão com o número de filhos).
- **Card de projeto:** título, descrição, ícone, **etiquetas coloridas**, pessoas (avatares),
  prioridade, situação, comentários e anexos; menu ⋯ com editar, novo card ligado, duplicar,
  recolher e excluir. Versão escura para destaque.
- **Hub (fonte central):** círculo, hexágono ou quadrado com halo; ligações saem curvas e com
  pontos nas pontas, como um agente orquestrando apps.
- **Janelas de app:** e-mail, planilha (célula destacada com `*`), documento, chat, kanban,
  navegador, código, terminal e painel de indicadores, com conteúdo editável.
- **Grupo de serviços:** linhas que se ligam **uma a uma** (cada linha tem pontos de ligação).
- **Widgets:** métrica com tendência, barras, linha, medidor (gauge), interruptor, nível (slider)
  e tabela de status (OK, Aviso, Alerta).
- **Dispositivos (pins):** luz, clima, segurança, câmera, som, energia, água, limpeza e rede; clique
  liga e desliga.
- **Ligações com estilo:** suave, cotovelo, curva ou reta; cor, espessura, tracejada ou
  pontilhada, pontas (seta, triângulo, ponto, losango, barra), setas no fim, nas duas ou em
  nenhuma, pontos nas pontas e **fluxo animado**.
- **Plantas:** paredes sólidas, tijolo, concreto, vidro, drywall ou sem parede; cor e
  espessura da parede, pé-direito e pisos (madeira, porcelanato, mármore, carpete, cimento,
  grama, água). **Vista 3D** (Shift+3 ou botão na seleção): gire, incline e aproxime, troque o
  estilo e a cor das paredes, filtre dispositivos por abas, ligue e desligue luzes e insira a
  imagem no quadro.

Modelos novos em *Painéis e IA*: **agente de IA orquestrando apps**, **mapa de projeto
(cards)** e **observabilidade de serviços**; em *Imóveis*: **casa inteligente**. A IA usa os
mesmos tipos (`card`, `hub`, `app`, `grupo`, `pin`, `widget`), liga linhas de grupos com
`ref#N` e define o estilo de cada ligação.

## Estruturas 3D e orçamento (0.9)

Para projetos físicos: estufa, horta, cobertura de vidro, pergolado, tenda de evento, galpão e usina solar no solo.

- **Elemento Estrutura 3D** (menu + › 3D e orçamento, ou Modelos › 3D e orçamento): card com a miniatura, área, medidas, cobertura e o **total do orçamento** em real, dólar ou euro.
- **Estúdio 3D** (duplo clique ou "Abrir em 3D"): motor 3D realista (Three.js) com sol pela hora do dia, sombras, noite com luminárias acesas, raio-X (esconde coberturas), giro, vistas isométrica/frente/cima e "Inserir imagem" no quadro.
  - Tipo com valores típicos; medidas (largura, comprimento, pé-direito, telhado, vão entre pórticos); telhado (duas águas, arco, uma água, plano).
  - Estrutura: perfil (metalon 30/50/50×100, tubo galvanizado, cantoneira, alumínio, madeira) e cor; fechamentos (vidro temperado ou laminado — "Vidro sim/não" —, policarbonato, telhas, lona, filme agrícola, sombrite) e piso.
  - Plantio (tomate, alface, morango, folhagens, flores), fileiras, espaçamento, bancadas e gotejo; placas solares e potência; luminárias; paisagem ao redor.
- **Orçamento peça a peça**: quantidades calculadas do modelo (barras de 6 m com perda, m² de cobertura, mudas, substrato, gotejo, placas, inversor, cabos, mão de obra), preço unitário editável (use o do seu fornecedor), itens extras, margem/BDI, cotação do dia (USD/EUR) e exportação CSV ou planilha no quadro ligada à estrutura. Preços de referência são aproximados: ajuste para a sua região.
- **Planta em 3D realista**: na vista 3D (Shift+3), o botão **Realista** mostra paredes, pisos e móveis com luz e sombra; **Corte** baixa as paredes para ver por dentro (maquete) e as luzes da casa inteligente acendem ao anoitecer.
- **IA**: o tipo `estrutura` em criar_elementos/editar_elementos (estrutura, largura_m, comprimento_m, perfil, cobertura, laterais, cultura, placas, moeda, precos, extras…). `ler_quadro` devolve o orçamento com total e itens.

## Casa 3D em camadas (0.10)

Na vista 3D da planta (Shift+3), o modo **Realista** monta a casa a partir dos cômodos, portas, janelas, móveis e pins:

- **Camadas**: terreno (gramado ou bloco de terra em corte), fundação com armadura, pavimento (pisos, paredes, portas com folha, janelas com caixilho, móveis detalhados e decoração automática), forro e tesouras, telhado e instalações. **Vista explodida** separa tudo.
- **Telhado**: laje com platibanda e claraboia em pirâmide, duas águas, quatro águas, uma água ou sem; telha cerâmica, shingle ou metálica. Paredes que só cercam jardim, quintal ou piscina viram muretas.
- **Estilos**: realista (manhã, tarde, noite com luzes acesas), maquete branca, traço, planta azul (com cotas e eixos desenhados no papel) e zonas coloridas em fundo escuro.
- **Instalações** (barra no rodapé): água fria, água quente, gás, elétrica e clima, com o caminho até cada ponto.
- **Rótulos** flutuantes por cômodo e por dispositivo (clique para ir até o cômodo ou ligar/desligar), **minimapa** da planta e **Corte**.
- **Ficha do imóvel** (área, quartos, suítes, banheiros, vagas), **custo da obra** por padrão de acabamento (R$/m² editável, em real, dólar ou euro) e **financiamento** (entrada, prazo, juros; parcelas Price e SAC).
- Estilo, telhado e terreno ficam salvos na planta. A IA pode escolher (`casa_estilo`, `casa_telhado`, `casa_telha`, `casa_claraboia`, `casa_terreno`, `casa_jardim`, `padrao_acabamento` no tipo `comodo`).
- O checklist das referências de arquitetura (o que existe e o que falta) está em `docs/ROADMAP.md`.

## Conexões e ajustes do canvas (0.11)

- **Elementos vazios**: nota, card, tabela, grupo, hub, app, widget e os demais chegam sem textos de exemplo e já abrem para você escrever.
- **Nota com texto automático**: no tamanho **A** (padrão) o texto cresce e diminui junto com a nota.
- **Editor em pop-up**: o painel de estilo abre ao lado do elemento selecionado, sem cortar e sem barra de rolagem.
- **Arquivo conectado** (`G` ou o botão de tomada): cole o link ou escolha o serviço (Google Docs/Planilhas/Apresentações/Drive/Looker Studio, Word/Excel/PowerPoint/OneDrive/Teams/Power BI, Notion, Trello, Jira, Figma, Miro, Airtable ou qualquer site). Clique duas vezes para editar dentro do card; tela cheia com o botão de expandir.
- **Contas conectadas** (Ajustes › Contas conectadas): o login acontece na página oficial, no navegador do Trama. O Trama **nunca guarda senha**, só a sessão local, que desde a 0.44.1 fica cifrada no disco; desconectar apaga a sessão daquela conta.
- **Usar minha conta de IA** (Ajustes): Claude Code, Codex (ChatGPT) e Gemini CLI instalados e logados no computador aparecem no chat, usando a sua assinatura e as ferramentas do Trama.
- **Servidores MCP extras**: Google Stitch, GitHub, Notion ou um comando local; as chaves ficam no cofre do app.
- **Guia de uso** (menu Ajuda): passo a passo com prints de cada recurso novo.

## Horta, sítio e construções (0.12)

- **Catálogo de plantas** (`src/data/crops.ts`): 42 culturas com ciclo, espaçamento, rebrota, vaso mínimo, treliça, sol, altura, rendimento e dica. O 3D desenha cada uma pela forma real.
- **12 estruturas novas no estúdio 3D**, com orçamento peça a peça: horta em canteiros, oficina com área coberta, celeiro com mezanino, ateliê com estufa, contêiner (fazenda vertical ou estufa), captação de chuva, galinheiro, composteira, lenheiro, adega de raízes, depósito de ferramentas e cabana. Cada uma tem controles próprios (canteiros e treliças, área coberta, mezanino, tanques, aves…).
- **Canteiro / vaso** (menu + › Horta e sítio): card com desenho isométrico, plantas que cabem, ciclo, colheita pela data de plantio, rebrota, vaso mínimo e rendimento.
- **19 modelos "Horta e sítio"**: horta urbana 2,4 × 2,4 m, mapa do sítio autossuficiente com o que circula entre as estruturas, oficina com detalhes construtivos, verduras que rebrotam, vaso certo, treliças, tempo até colher, casa com pátio interno e outros.

## Cena 3D, modo desenvolvedor e painéis (0.13)

- **Novo espaço**: escolha a área do projeto (software, imóvel, solar, logística, dados, horta, geral) e comece por um modelo recomendado ou em branco.
- **Cena 3D**: ilustração 3D que gira e aproxima, com 49 peças, estilos traço branco, realista e neon, rótulos, áreas e ligações. 11 modelos.
- **Elementos de dev** (menu + › Dev): telas de celular, tablet e computador com wireframe, Agente de IA que roda com o seu Claude/Codex/Gemini e Dado para linhagem. Ligações com pílulas TAP/SWIPE e números.
- **Modo desenvolvedor**: escolha a pasta de um projeto e o Trama desenha telas, rotas, APIs e tabelas. Só lê os arquivos.
- **Painéis estilo jogo**: widgets anel de meta, ranking, pessoa e cartaz, com modo escuro.

## Desenvolver ao vivo (0.14)

- **Terminal no card** (menu + › Dev): o terminal do seu computador na pasta do projeto, com Claude Code, Codex, Gemini CLI, Cursor, PowerShell/bash, npm ou GitHub CLI. Prompt pela barra, zoom de letra e tela cheia. Só você inicia; o histórico fica só no computador.
- **Projeto ao vivo**: acompanha a pasta e desenha sozinho cada tela, API e tabela nova, com arquivos alterados e commits.
- **GitHub**: pull requests com CI e revisão (GitHub CLI logado ou token no cofre), desenhados no fluxo e ligados às telas que alteram. Só leitura.
- **Modelos e peças novos**: Estação de desenvolvimento ao vivo, torre em corte, transição de energia em 3 etapas, painel escuro da casa em arame, selos com ícone, baterias em cilindro e widget Tela de mídia.

## Referências, entrada e equipe (0.15, sem servidor)

- **Planta humanizada**: cômodos com móveis vistos de cima (sala, quarto, cozinha, banho, garagem, jardim…). Estilo › Móveis › Mobiliado. Modelo Imóveis › Penthouse humanizado.
- **Faixa de cabos**: ligação larga entre andares nas cenas 3D (modelo Data center em andares).
- **Cartaz de verduras**: plantas desenhadas e numeradas com ciclo, rebrota, vaso ou caixa.
- **Prancha técnica**: a estrutura 3D com frente, lateral e planta cotadas no quadro.
- **Foto de fundo** em cartazes e cenas (arquivo ou câmera).
- **Entrar**: conta do dono na primeira abertura, perfis com PIN opcional (guardado embaralhado), papéis Dono, Admin, Editor e Leitor. Tudo neste computador.
- **Logo**: troque `public/brand/logo.svg` (e `build/icon.ico` para o instalador) pela logo oficial.

## Marketing (0.16)

- **Assistente de estratégia** (Novo espaço › Marketing): negócio, o que vende, para quem, tipo de negócio, objetivo, ticket, orçamento, equipe e canais. O Trama monta metas, time, público, plano de 90 dias, calendário, automações e painel.
- **Elementos**: funil com conversões, persona e calendário de conteúdo (menu + › Marketing).
- **8 modelos** na categoria Marketing. O cálculo fica em `src/data/marketing.ts`.

## Conversas, dados e gestão (0.17)

- **Conversas** (Ctrl+Shift+M): WhatsApp, Telegram, Slack, Discord, Teams, Meet, Zoom, Gather, Google Chat, Instagram, Messenger, LinkedIn, Gmail e Outlook num painel ao lado do quadro, em sessão isolada (`persist:trama-conversas`). O Trama não guarda senha. Botão Abrir no Chrome.
- **Avisos na tela**: mensagens das conversas abertas e deploys do GitHub Actions viram cartões no canto esquerdo (Ajustes › Avisos). A ponte `electron/com-preload.cjs` só repassa o aviso que o próprio site daria.
- **Base do Notion e lista do ClickUp** como card (tabela, quadro, lista, detalhe, trazer para o quadro). Chaves no cofre do app.
- **Gráficos com dados**: gráfico novo mostra "Sem dados" até ser ligado. Fontes: Do quadro (base, checklist, cards, etapas), Meta Ads, Google Ads, ClickUp, CSV. Novo gráfico Rosca.
- **Gestão de projetos**: modelos de condomínio, obra, arquitetura e software; acabamento dos cards (topo, lateral, sombra).
- **Automações (n8n)**: passos do n8n no quadro (menu + › Automação), Enviar para o n8n ou Copiar/colar JSON, card do fluxo (liga/desliga, execuções, executar), 5 modelos em Automações e aviso quando falha. O n8n é da pessoa (Cloud ou `npx n8n`); o Trama não embute o n8n (licença Sustainable Use). Código: `electron/n8n.cjs`, `src/data/n8n.ts`, `AutomacaoCard.tsx`.
- **MCP oficiais** prontos em Ajustes: Meta Ads, ClickUp, Google Ads e n8n.

## Interface nova, CRM e dia a dia (0.18)

- **Integrações**: tela "Conecte suas ferramentas" na barra lateral e, desde a 0.41, como um passo das boas-vindas. Cada conexão mostra o que o Trama pode e o que nunca faz (`src/screens/Integrar.tsx`).
- **CRM de vendas**: card `crm` lê HubSpot, Pipedrive (só leitura, chave no cofre) ou base do Notion; indicadores, soma por etapa e avisos de negócio novo ou que mudou de etapa.
- **Dia a dia**: cards Resumo do dia, Linha do tempo, Hábito e Calendário do mês (menu + › Dia a dia).
- **Modelos** em Vendas e criação: CRM de vendas, Direção de arte e criação, Meu dia.
- **Botão direito** em qualquer card e janela **Configurar card** (tipo, ligações, dados, status, pessoas, etiquetas, cor).
- **Abas de espaços** no topo (Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+W) e **barra lateral** escura que recolhe.
- **Conversa com a IA** em janela flutuante, que arrasta e expande.
- **Movimento** em botões, páginas e janelas (respeita "reduzir movimento" do sistema). O funil fica solto no quadro, sem moldura.

## Workspace de programação (0.19)

- **Abrir meu projeto de código** (Novo espaço → Dev e software): lê a pasta aos poucos, com tela de carregamento, e monta métricas, linguagens, arquitetura por área, arquivos, editor, terminal, sessões e telas.
- **Editor de código com abas**: vários arquivos por card, pastas ao lado (Ctrl+B), abrir ou criar pelo nome (Ctrl+P), autocompletar, busca (Ctrl+F), salvar todos, separar aba em outro card. Estado das abas em `BUFS` (fora do componente).
- Cards novos: **Arquivos do projeto**, **Editor de código** (CodeMirror, Ctrl+S salva) e **Sessões na nuvem** (ramos de agentes no GitHub, `claude --teleport`).
- Editor → globo: abre a interface em `localhost` num card de navegador ligado ao editor.
- Ícones reais das linguagens (Simple Icons, CC0). Git no card de arquivos: alterações, **Gravar** (commit) e **Enviar** (confirmação nativa; recusa arquivo com chave). Botão de chaves cria o `.env` e o protege no `.gitignore`. Diff por arquivo no card de sessões.
- Cards de trabalho têm alça de tamanho sempre visível e botão **Expandir**.
- Segurança (`electron/projeto.cjs`): pasta liberada pela pessoa numa pergunta protegida (`electron/pergunta-segura.cjs`); leitura e escrita só dentro dela; sem escrita em `.git` e `node_modules`; `.env.example` só com nomes. Teste: `node tests/projeto-0.19.cjs`.
- Cronograma em duas colunas na tela inteira; minimapa redesenhado; marca "React Flow" escondida.
- **Oficina de código** (`electron/oficina.cjs`): dividir o editor em dois (Ctrl+\\), ir para a definição (Ctrl+clique, F12, Ctrl+T), autocompletar com os nomes do projeto, renomear e apagar (lixeira), depurador de JavaScript/TypeScript (pontos de parada no número da linha, variáveis, F5/F10/F11), "o que mudou" por arquivo com desfazer, e **pontos de restauração** (`refs/trama/pontos/*`, sem mexer no histórico).
- **Edição visual** (`canvas/VisualEdit.tsx`, `data/cssPatch.ts`): no card da interface em `localhost`, clicar num elemento, arrastar tamanho, mudar espaços, cores e cantos, ver como celular/tablet/desktop e **Salvar no código** (grava na regra CSS do arquivo; "só no celular" grava em `@media (max-width: 480px)`). Sem regra em arquivo CSS (Tailwind, estilo em linha), monta o pedido para a IA. Só liga em endereços do próprio computador. Testes: `node tests/css-patch-0.19.mjs`, `node tests/visual-0.19.mjs`.
- **Central de nuvem** (`electron/nuvem.cjs`, `canvas/CloudCards.tsx`): card **Ambientes** (produção, staging e prévias da Vercel, do Cloudflare Pages/Workers e das implantações do GitHub; abrir a tela publicada no quadro, tela por tela pelas rotas do repositório), card **Base de dados** (Supabase: tabelas, linhas e SQL; só leitura por padrão, alteração com modo ligado + confirmação nativa) e **editar direto no GitHub** (a "pasta" `github:dono/repo@ramo` usa o mesmo editor; cada salvar é um commit no ramo, nunca no principal). Também: Google Cloud Run por conta de serviço (só leitura), telas com endereço variável, edição visual em prévias de ramos (grava no ramo do GitHub), abrir pull request e juntar no principal com confirmação nativa. Tokens só no cofre. Testes: `node tests/nuvem-0.19.cjs`, `node tests/nuvem-tela-0.19.mjs`.
- **Rodar** (`electron/rodar.cjs`): detecta o comando e a porta do projeto (package.json e gerenciador, Django, FastAPI, Flask, Go, Docker Compose…) e abre terminal + interface.

## Novelos em equipe, plano visível e Fiscal revisor (0.36)

- **Equipe** (`Novelo.equipe`, até 8): o novelo passa parte do trabalho com a ferramenta `passar_para_novelo`. `podeDelegar` (só para a equipe, sem volta, cadeia de até 3, Fiscal não passa) e `contratoDelegado` (só as ferramentas dos dois, sem criar espaço e sem passar para quem não é da equipe dele; o espaço do trabalho; a permissão mais restrita; o menor orçamento). O gasto do ajudante sai do orçamento de quem passou; se o ajudante leu conteúdo de fora, o resto do trabalho do chefe pede confirmação. O relatório do ajudante volta embrulhado como dado.
- **Plano** (`mostrar_plano`, `marcar_passo`): aparece no card, com os passos marcados.
- **Fiscal revisor** (`Novelo.revisor`): no fim da entrega, o Fiscal recebe o pedido e a lista do que mudou (`itensDoRegistro`, `pedidoDoFiscal`), só lê e responde. `lerParecer` só aprova com um APROVADO claro no começo; o resto vira "pede ajuste". Quem aprova é sempre a pessoa.
- **Revisão da entrega inteira**: uma barra só por entrega; aprovar, desfazer e parar valem para o trabalho e os ajudantes (desfazer usa um retrato só do quadro).
- **Ficha**: passou, recebeu, conferiu e pareceres.
- As ferramentas novas só aparecem para os novelos (`TOOLS_NOVELO` em `electron/tools.cjs`); a conversa normal não as vê.
- Testes: `node tests/novelos-equipe-0.36.mjs` e `node tests/novelos-equipe-tela-0.36.mjs [pasta]`.
- **Correção (0.36.1):** se a placa de vídeo falhar ao desenhar a pelúcia 3D (alguns Windows, de vez em quando), o 3D desliga e os bichinhos viram desenho simples; antes a tela inteira ficava em branco. Rede de proteção nas telas (`src/components/Protecao.tsx`): uma tela que quebra mostra o erro e "Tentar de novo". Teste: `node tests/pelucia-falha-0.36.mjs`.

## Novelos: bichinhos de IA que trabalham no trama (0.35)

- **Novelos** (menu Novelos, `src/screens/Novelos.tsx`): ajudantes de IA que você cria e chama no quadro. Regras puras em `src/data/novelos.ts`; execução em `src/ai/novelos.ts`.
- **Motor**: usam primeiro a assinatura já logada (Claude Code, Codex ou Gemini CLI, por `electron/agents.cjs` e o servidor MCP `electron/mcp-stdio.cjs` com token por trabalho); a chave de API do cofre é a reserva. A página mostra quanto resta do plano.
- **Trava, prévia e desfazer**: cada ferramenta passa por `decidir()` (roda, pergunta ou nega). O que o novelo muda aparece tracejado no quadro até aprovar, e cada trabalho se desfaz inteiro. Conteúdo lido de fora (página, tela, material) é tratado como dado; depois dele, cada mudança e cada endereço que você não escreveu no pedido pedem confirmação. Mudar dados do espaço e criar espaço sempre perguntam; telas criadas por um novelo não carregam a página sozinhas; o desfazer nunca leva junto o que você pôs dentro de algo que o novelo criou.
- **Poderes** (`PODERES`, `aplicarPoderes`, `guiaDe`): ler, construir, editar, planos, apagar, web, ler código, código e espaços. O guia mostra o nível (Observador, Construtor, Operador, Engenheiro) e o que ele faz sozinho, o que pede confirmação e o que nunca faz.
- **Criar do zero** (`src/components/CriarNovelo.tsx`): uma tela com bichinho, cor, formato, nome, função e motor; aparência completa e poderes a um clique. Modelos prontos: Despachante, Corretor, Garimpeiro, Mestre de obras e Fiscal (Plantonista em breve).
- **Pelúcia 3D** (`src/three/pelo.ts`, `pelucia.ts` e `objetos.ts`): todos os personagens são da mesma família do guarda dos planos. Pelo em cascas com three.js, com fio, mecha, penteado e contorno macio, sem ponta solta na cabeça; olhos de vidro que seguem o mouse; quatro bichos (novelo, urso, gato, pato), quatro formas, três tipos e três alturas de pelo, barriga clara, sete objetos e cinco humores, cada um no seu ritmo. As cores, a altura do pelo e quanto cada tamanho se mexe ficam em `src/data/peloNovelo.ts`, de onde também sai o desenho simples. Um único renderizador WebGL para todos os avatares: em computador lento ele tira camadas de pelo, depois desenha menos vezes e, se não der conta, deixa todos parados, com cada imagem guardada para não desenhar de novo. Sem WebGL ou no modo leve cai no desenho em SVG; com movimento reduzido fica parado. Testes: `node tests/pelucia-dados-0.41.mjs` e `node tests/pelucia-guardada-0.43.mjs`.
- Testes: `node tests/novelos-dados-0.35.mjs`, `node tests/novelos-tela-0.35.mjs [pasta]` e, no app, `xvfb-run -a node tests/novelos-app-0.35.mjs [pasta]`.

## Pipes no quadro, exportar o espaço como página e modelos de software (0.34)

- **Exportar espaço como página** (Compartilhar): o quadro inteiro vira um `.html` único, que abre offline em qualquer navegador, com arrastar, aproximar, clicar para ver detalhes e ligações, busca, estrutura em seções e modo Apresentar. Com senha, tudo vai cifrado (AES-256-GCM, PBKDF2 600 mil voltas) e nada fica legível sem ela. Telas ao vivo vão como foto do momento. Código: `src/data/quadroHtml.ts` (puro: itens, seções, limpeza do SVG, página com CSP e nonce), `src/screens/canvas/quadroExport.ts`. Testes: `node tests/quadro-html-dados-0.34.mjs`, `node tests/quadro-html-0.34.mjs [pasta] [área] [modelo]`.
- **Modelos novos** em Dev e software (`src/screens/canvas/templatesSoftware.ts`): Central de desenvolvimento com IA e Sistema financeiro seguro (arquitetura e chaves).
- **Pipes no quadro**: processos com fases soltas (`pipe`, contêiner) e cards que são elementos próprios (`pipecard`, filhos com `parentId`). Arrastar o card para outra fase muda a fase ali mesmo; o termômetro (em dia, atenção, quente) mostra parados, atrasados e o que deu problema; seta da fase final de um pipe para outro cria card no pipe ligado. O card abre em pop-up médio ou grande com estado, propriedades do pipe (pessoa, data, tags, seleção, número, moeda, caixa, link, fórmula), subtarefas, anotações com @menção, conexões, caminho, mover para e workspace próprio. Cores só da paleta da marca. Código: `src/data/pipes.ts` (regras puras), `src/data/formula.ts` (fórmulas sem eval), `src/screens/canvas/PipeNode.tsx`, `PipeCardNode.tsx`, `PipeCardModal.tsx`, `PipeUI.tsx`; modelos em `templatesPipes.ts` (área Processos e pipes). Testes: `node tests/pipes-dados-0.34.mjs`, `node tests/pipes-0.34.mjs [pasta]`, `xvfb-run -a node tests/pipes-app-0.34.mjs [pasta]`.
- **Regras automáticas por fase**: cada fase guarda `regras` (ao entrar ou ao sair): exigir campos (segura o card e abre o pop-up), preencher um campo (data como hoje + N dias), pôr responsável, mudar o estado, criar subtarefas, avisar alguém, limpar um campo. Valem arrastando, pelo pop-up, pela tabela e pela IA (a IA move cards com `fase_pipe` em `editar_elementos` e não passa um card sem os campos exigidos; cards que ela cria já rodam as regras de entrada); o aviso diz o que rodou, com desfazer. A conta de mover é uma só para todos: `src/screens/canvas/pipesMover.ts`. Teste da IA: `node tests/pipes-ia-0.34.mjs` (servidor dev). Código: `aplicarRegras`, `faltamParaEntrar`, `fraseRegra` em `src/data/pipes.ts`; editor em `src/screens/canvas/PipeRegras.tsx`. Teste: `node tests/pipes-regras-0.34.mjs [pasta]`.
- **Pipe em tabela + CSV**: o pipe inteiro numa tabela com busca, filtros de fase e estado, só meus cards, ordenação, edição na linha, somas e exportar CSV (BOM, sem fórmulas de planilha). Aguenta 500 cards sem travar: desenha 100 linhas por vez ("Mostrar mais"), a soma conta todos e a busca não segura a digitação. Código: `src/data/pipesTabela.ts`, `src/screens/canvas/PipeTabela.tsx`. Testes: `node tests/pipes-tabela-0.34.mjs [pasta]`, `node tests/pipes-tabela-grande-0.34.mjs [pasta]`.
- **Importar cards** (Pipefy, Jira, Notion, planilha): lê o CSV exportado (ou a base do Notion conectado, no app), reconhece as colunas, deixa trocar o papel de cada uma e cria um pipe novo ou junta num existente (fases de mesmo nome recebem os cards; um desfazer só). Código: `src/data/pipesImport.ts`, `src/screens/canvas/PipeImportar.tsx`. Testes: `node tests/pipes-import-dados-0.34.mjs`, `node tests/pipes-import-0.34.mjs [pasta]`.
- **Calendário do trama**: toda data abre o mesmo calendário (`src/components/CampoData.tsx`), com digitação, grade com teclado, mês e ano, Hoje, Amanhã e +1 semana. Nenhum `input type=date` sobrou. Teste: `node tests/calendario-0.34.mjs [pasta]`.
- **Nada some debaixo de outro card**: ao soltar um elemento em cima de outro, o menor fica sempre por cima e continua pegável; selecionar um card grande não cobre mais os pequenos; o que está na mão vem para a frente enquanto anda; o editor de código expandido devolve a camada ao reduzir. Código: `empilharAoSoltar`, `paraFrenteAoPegar` em `src/screens/canvas/arrange.ts`. Testes: `node tests/camadas-0.34.mjs`, `node tests/camadas-app-0.34.mjs`.
- **Plano da equipe** (proposta, nada construído): `docs/PLANO-EQUIPE.md`.
- **Orquestração de agentes** (mutirão): `docs/PLANO-ORQUESTRACAO.md`.
- **Foto de perfil**: no perfil da pessoa, clique no círculo da foto; a imagem vira JPEG 128×128 guardado só neste computador (`src/data/foto.ts`) e aparece em todo avatar.

## Sessões dos agentes: pull request, interface ao vivo e fluxo das telas (0.33)

- No card **Sessões dos agentes** (`src/screens/canvas/AgentesCard.tsx`): estado do pull request do ramo da sessão (abrir com confirmação nativa, enviar ramo, ver o PR aberto); botão **Interface** (card ao vivo do projeto, terminal Rodar ao lado); botão **Fluxo das telas** (até 8 telas como cards ao vivo, setas LEVA A pelos links, MUDOU/CRIOU da sessão e CÓDIGO até o arquivo). Funções puras em `src/data/agentesFluxo.ts`.
- **Recarregar sozinho**: quando a sessão tem edição nova (só mudanças, não leituras), os cards dela recarregam por evento `trama:recarregar` (não grava no quadro nem no desfazer); com edição visual ou a tela em uso, espera terminar.
- Ícones reais dos agentes agora carregam também no app instalado (`asset()`).
- Testes: `node tests/agentes-fluxo-0.33.mjs` e `xvfb-run -a node tests/agentes-ui-app-0.33.mjs` (projeto Next de exemplo, sessão e GitHub simulados).
- Limites: não testado com GitHub real nem com um agente rodando de verdade; recarrega na releitura do card (a cada 10 s a 10 min, ou "Reler agora").

## Login da empresa (0.33)

- **Um login para tudo**: Google Workspace, Microsoft Entra ID (365) ou Keycloak, por OpenID Connect com PKCE no navegador do computador (RFC 8252), sem servidor do trama. Fluxo e conferências em `electron/sso.cjs`; tela em Ajustes → Login da empresa (`src/screens/LoginEmpresa.tsx`); botão na entrada (`src/components/BotaoEmpresa.tsx`); pessoa e papel em `src/data/sso.ts`.
- **Conferências**: assinatura do id_token com as chaves publicadas pela empresa (RS/PS/ES, nunca `none` ou HS), emissor, destinatário, validade, nonce, state, domínio liberado, e-mail confirmado; Google exige conta do Workspace (`hd`); Microsoft usa o nome de login (UPN) e o locatário da empresa. Nenhum token é guardado; só e-mail, nome e papel.
- **Papéis**: grupos ou funções da empresa (só do cliente do trama) viram Admin ou Editor; o resto ganha o papel padrão. Vínculo pela identidade fixa da conta (emissor+sub; no Microsoft, locatário+oid), nunca pelo e-mail. O dono deste computador não entra pelo login da empresa e só ele muda a configuração. Convidados do Microsoft são recusados; domínio obrigatório no Google e no Microsoft.
- **Só pela conta da empresa**: esconde a lista de pessoas; exige PIN do dono antes de ligar, para a saída de emergência.
- **Logos**: oficiais, em `public/marcas/` (origem em `LEIAME.txt`), só nos botões de login.
- Testes: `xvfb-run -a npx electron --no-sandbox tests/sso-0.33/main.cjs` (37 checagens contra um provedor simulado com assinatura RSA) e `tests/login-empresa-app-0.33.mjs` (telas).
- Limites: não testado contra Google, Microsoft ou Keycloak reais; Keycloak precisa de porta fixa no endereço de retorno (padrão 53682).

## Blindagem do app e rede da empresa (0.33)

- **App protegido** (instalado): travas do Electron gravadas no executável (`build.electronFuses` no `package.json`): confere a integridade do `app.asar` e só carrega dele (Windows), ignora `NODE_OPTIONS` e `--inspect`. Ao abrir com porta de depuração ou inspetor, avisa e fecha. DevTools desligado no instalado. Política de conteúdo (CSP) injetada no `index.html` do build (`vite.config.ts`). O depurador do editor usa o Node.js do computador.
- **Sem falso positivo**: o CI do Windows roda `tests/blindagem-app.mjs` no app empacotado: abre limpo (`--verificar-inicio` tem de dar 0), abre com porta de depuração (tem de recusar) e abre com `app.asar` alterado (tem de recusar). Se falhar, nada é publicado.
- **Assinatura**: o workflow já lê `WIN_CSC_LINK` e `WIN_CSC_KEY_PASSWORD` dos segredos do GitHub, só em `main` e nas tags `v*`; sem eles, sai sem assinatura como antes. A publicação em Releases agora sai só da execução de `main` (ou de tag), não mais de cada ramo.
- **Rede da empresa** (`electron/rede.cjs`): todo pedido do processo principal usa a rede do Chromium (proxy do sistema, PAC, certificados do Windows). Tokens de serviço do Cloudflare Access ficam no cofre (`chaves.bin`) e são colocados só na origem exata (host e porta), só em https, sem acompanhar redirecionamento; redirecionamento para o login do Access vira aviso. A sessão não guarda cookies (`credentials: 'omit'`). O SDK do Claude também passa por aqui. Tela em Ajustes → Rede da empresa (`src/screens/RedeEmpresa.tsx`).
- Testes: `xvfb-run -a npx electron --no-sandbox tests/rede-0.33/main.cjs` (19 checagens com servidores locais: token por origem, redirecionamento, cookie, certificado, login do Access, Claude com e sem streaming) e `tests/rede-tela-app-0.33.mjs`.
- Limites: não existe código "incopiável" em app de computador; a blindagem dificulta e detecta alteração. Não testado atrás de VPN/Access reais.

## Identidade visual do trama e cores por espaço (0.33)

- **Marca** (guia da marca): coral `#FF5A36` e tinta `#0A0A0A`; Nunito 800/900 nos títulos e Inter no texto, as duas embutidas (o app segue offline). Tokens em `src/styles/tokens.css`; movimento, entrada e miniatura em `src/styles/marca.css`.
- **Logo** (`src/components/TramaLogo.tsx`, curvas em `tramaPaths.ts`): wordmark e símbolo "t." em SVG, com as animações do guia (`intro`, `loader`, `pulse`, `hover`) e respeito a "reduzir movimento". O nome se escreve sempre **trama**, em minúsculo.
- **Abertura** (`src/components/Abertura.tsx`) e **entrada** (`src/screens/Entrar.tsx`): o logo entra grande no meio da tela; na entrada, as pessoas aparecem em seguida. Sem rótulos de papel nem texto de enchimento.
- **Temas**: claro com acento coral 600 e texto branco; escuro em preto, acento coral 500 e texto tinta (`--accent-fg`). Barra lateral clara no claro e preta no escuro.
- **Cores por espaço** (`src/data/cores.ts`, painel em `src/components/Fundo.tsx`): `Space.cores` troca destaque, setas e a cor de cada tipo de elemento só naquele espaço. Só aceita `#RRGGBB`.
- **Tela inicial**: miniatura real do quadro (`src/components/MiniBoard.tsx`), sem "Minha equipe" e sem "Limpar exemplos" (apagar exemplos fica em Ajustes). O app instalado começa vazio; a demonstração web traz os exemplos (`VITE_DEMO` força).
- White-label continua: com `VITE_APP_NAME`, `VITE_BRAND_LOGO`, `VITE_BRAND_ACCENT` ou `VITE_BRAND_INK` vale a marca da instalação.
- Teste: `tests/marca-0.33.mjs` (com o preview no ar).

## Manual do sistema inteiro, CRM vivo e navegador dentro (0.32)

- **Mapear sistema** (Tela ao vivo): percorre as telas de um sistema em que a pessoa já entrou e levanta tudo (seções, campos, botões, abas, links), com foto da página inteira. Só leitura: muda de tela pelo endereço, nunca clica, nunca preenche, pula sair/excluir/cancelar/download, não levanta valor de campo nem senha. Regras em `src/data/mapear.ts`; leitura e foto em `electron/page-reader.cjs` (modo `mapa`) e `electron/browser.cjs` (`live:mapa`, `live:ir`, `live:arquivo`, `manual:pdf`).
- **Manual do sistema** (`src/screens/canvas/ManualSistema.tsx`, `src/data/manualSistema.ts`): revisão tela a tela e exportação em HTML (um arquivo, sem rede, com menu, busca e filtros), PDF e Word. Limite: sistemas que trocam de tela por botão precisam de "Só esta tela"; os textos nascem de regras pelo nome (sem IA) e a pessoa revisa.
- **CRM vivo** (`src/data/crm.ts`, `CrmNode.tsx`, `CrmStudio.tsx`): elemento `crm` com Hoje, Funil, Tabela e Números. O WhatsApp só abre a conversa com a mensagem escrita. O CRM é fonte "Do quadro" dos gráficos (`rowsOf` em `src/data/boardData.ts`; teste `tests/crm-grafico-0.32.mjs`).
- **Navegador dentro do Trama** (`src/components/NavDentro.tsx`): links abrem em painel ao lado do quadro, com expandir e "No quadro".
- **Boletim de atualização** (`src/data/boletim.ts`, `src/data/boletimHtml.ts`, `src/screens/canvas/Boletim.tsx`): ao mapear de novo depois que o sistema mudou, o mapa de antes vira a referência (`WebData.base`) e o Trama mostra só as telas que mudaram, com antes e agora lado a lado: novo, mudou de nome, regra nova (campo que virou obrigatório), mudou de lugar e saiu. Mudança de menu repetida entra uma vez; lista de registros diferente e números que mudam ficam de fora. Tela que o sistema não abre mais é marcada com `TelaSis.fora` pela regra `quemSaiu` (404/410 ou um único desvio; na dúvida não marca: sessão vencida, ficha de registro apagado, mais da metade sumindo). Se ao recarregar a tela inicial o sistema devolve outra tela, o levantamento para sem alterar nada. O instrutor reescreve ou dispensa cada ponto (`WebData.bol`). Exporta HTML offline (com prova de cliques só nos pontos novos) e PDF. "Concluir" descarta a referência.
- Testes: `tests/mapa-sistema-0.32.mjs`, `tests/mapa-sistema-app-0.32.mjs` (Electron, `xvfb-run -a`), `tests/crm-0.32.mjs`, `tests/crm-tela-0.32.mjs`, `tests/nav-dentro-app-0.32.mjs`, `tests/boletim-0.32.mjs`, `tests/boletim-app-0.32.mjs` (Electron: sistema de mentira que muda da versão 1 para a 2).

## Manual vivo: conferência e treinamento (0.32)

- **Conferir o manual**: a Tela ao vivo confere se cada explicação ainda aponta para um botão que existe. Mudou de nome → sugere o nome novo; sumiu → avisa. Aceitar, marcar de novo ou "fica escondido". O card do quadro mostra "Manual em dia" ou quantas estão desatualizadas (`src/data/conferir.ts`, `live:check` em `electron/browser.cjs`, opção `conferir` do leitor).
- **Treinamento guiado**: modo Treinar, um passo por vez; só avança com o clique no lugar certo. Guiado (mostra onde) ou Prova (não mostra). Ações por passo: clicar, preencher, apontar sem clicar, só ler. Resultado por pessoa guardado no quadro (`WebData.treinos`).
- Segurança do treino: um escudo cobre a página; clique errado não chega ao sistema. Só o clique certo é repassado (`live:click`), e passos "Apontar" nunca clicam.
- Testes: `tests/manual-vivo-0.32.mjs` (regras) e `tests/manual-vivo-app-0.32.mjs` (app Electron de verdade com uma página local; rodar com `xvfb-run -a`).

## Reteste da 0.29 (0.31)

- Veio do PR 2 (conversa de QA), revisado aqui.
- O aviso "falta o pnpm" vai na própria linha digitada no terminal (o PowerShell limpava a tela e apagava o aviso) e aparece no subtítulo do card.
- Card Comandos: o aviso fica no título, em amarelo, e não conta como comando.
- Guia: Novidades no topo, da versão mais nova para a mais antiga.
- Sessões dos agentes: título sem blocos injetados pelo agente; subagentes do Codex e sessões do Antigravity sem título ganham nome.
- Teste: `tests/reteste-0.29.1.cjs`.

## Ambiente da cena (0.30)

- **Céu** na Cena 3D: dia, fim de tarde ou noite. Fundo em degradê com sol ou lua e estrelas, e a luz da cena muda junto (`src/three/ambiente.ts`).
- **Sombra de contato**: mancha suave sob cada peça, filha da própria peça (anda com os veículos). No neon vira um brilho na cor de destaque.
- **Partículas no ar**: poeira, chuva, neve e vagalumes, calculadas na placa de vídeo a partir do tempo. Andam com Animar/Ao vivo; na foto do card ficam congeladas.
- Tudo opcional e desligado por padrão (`SceneData.ceu`, `contato`, `particulas`). A IA liga e desliga com `ceu`, `sombra_contato` e `particulas`.
- Tecnologia própria, sem código de terceiros.
- Testes: `tests/ambiente-0.30.mjs`, `tests/ambiente-tela-0.30.mjs`.

## Sessões dos agentes (0.29)

- Card **Sessões dos agentes**: o que o Claude Code, Codex, Gemini CLI, Cursor Agent e Antigravity fizeram na pasta do projeto, lido do disco (só leitura). Abre a conversa como chat, lista os arquivos mexidos e retoma a sessão num terminal do quadro (`electron/sessoes.cjs`, `canvas/AgentesCard.tsx`).
- Correções do segundo reteste: rodar de novo no mesmo terminal, Interface e navegador com servidor parado, Projeto ao vivo só com mudança real, aviso de gerenciador ausente.
- Testes: `tests/sessoes-0.29.cjs`, `tests/rodar-de-novo-0.29.cjs`, `tests/ao-vivo-0.29.cjs`.

## Reteste do QA (0.28)

- Interface: "Rodar agora" com um clique durante a espera do servidor.
- Terminal Rodar: o status segue a porta de verdade ("subindo", "rodando", "servidor parado").
- Projeto ao vivo do espaço "Abrir meu projeto de código" já nasce acompanhando.

## Correções do teste de dev (0.27)

- Painel Claude: sessão vencida vira aviso em português com "Entrar de novo".
- "Rodar o projeto" confere o gerenciador e usa npm quando falta pnpm, yarn ou bun; o card sai de "falhou" quando um servidor sobe.
- Projeto ao vivo herda a pasta do quadro; a Interface tem "Rodar agora"; terminal arrasta pelo cabeçalho e recebe a digitação quando selecionado.
- Sessões na nuvem: espera explicada e "nada novo" no lugar de "+0".
- Testes: `tests/dev-0.27.mjs`, `tests/rodar-0.21.cjs`.

## Estoque na cena e equipe (0.26)

- **Estoque na cena**: palete, caixas, caixa e estante desenham a quantidade real. O número é digitado ou vem de uma tabela ou checklist do quadro (contar linhas, somar coluna, ler uma linha). Capacidade, ponto de reposição e aviso "repor". Fonte apagada mostra "sem dados da fonte" (`src/data/estoque.ts`, `nivelEstoque` em `src/data/scene.ts`).
- **Visão do gestor** em Pessoas (Dono e Admin): um cartão por pessoa com progresso, espaços e última atividade.
- **Espaço reservado**: some para quem não é dono do espaço, Dono ou Admin. É organização local, não criptografia.
- **Quem editou e quando**: cada edição carimba o card (`ed: { por, em }`); a barra de seleção mostra.
- **Rede**: menções `[[Nome]]` viram fio; ponto arrastado fica fixo e a rede reabre como ficou (guardado em `localStorage`, chave `trama:rede:<espaço>`).
- Barra de zoom do quadro subiu para cima do minimapa (não fica mais coberta pela barra de ferramentas).
- Testes: `tests/estoque-0.26.mjs`, `tests/estoque-tela-0.26.mjs`, `tests/equipe-0.26.mjs`, `tests/rede-0.25.mjs`.

## Rede, aparência e cena ao vivo (0.25)

- **Rede**: quarta visão do espaço (Mapa, Cronograma, Trilha, Rede). Cada card, nota, etapa e pessoa vira um ponto; cada ligação, um fio. Vale para um espaço ou para todos. Simulação de forças própria (`src/graph/rede.ts`, Barnes-Hut), desenhada em canvas, testada com 5.000 pontos.
- **Aparência**: Claro, Branco (puro), Escuro e Preto (puro, sem azulado), e pontos do fundo ligáveis. Botão de paleta no topo do espaço e em Ajustes.
- **Cena 3D ao vivo no card**: botão "Ao vivo" mostra a cena em movimento no quadro (até 3 ao mesmo tempo).
- **Correções**: perfil da pessoa sempre inteiro dentro da janela, campo "sobre" cresce com o texto, selo Dono legível no escuro; barras de rolagem finas e discretas no app inteiro.
- Testes: `tests/rede-0.25.mjs`, `tests/rede-tela-0.25.mjs`, `tests/cena-vivo-0.25.mjs`, `tests/perfil-0.25.mjs`.

## Construir peça por peça, equipe e arquivar (0.24)

- **Cena 3D, peças de construção**: bloco, parede (lisa, com porta, com janela), piso/laje, telhado (uma e duas águas), pilar, viga, escada, placa solar avulsa e caixa. Cada peça tem largura, altura e profundidade próprias, elevação, giro livre e material. **Desmontar em peças** troca uma casa, galpão ou prédio pronto por piso, paredes e cobertura soltos.
- **Cena viva**: com Animar ligado, as caixas andam nas esteiras e os veículos vão e voltam pelas ligações do tipo rota.
- **Perfil da pessoa**: clicar num avatar abre cargo, marcadores, espaços e etapas da pessoa, última atividade e o canal de conversa (abre no painel Conversas). Dados reais do que está guardado; sem servidor.
- **Card de tarefa** com subtarefas marcáveis.
- **Arquivar e excluir espaço** pelo menu de cada espaço na tela inicial, com filtro Arquivados.
- **Transferências**: cartão com progresso real ao enviar arquivo e ao exportar.
- **Guia de uso** com layout novo: lista sem texto encavalado, novidades separadas, título e espaçamento maiores, anterior/próximo.
- Testes: `tests/cena-kit-0.24.mjs`, `tests/cena-tela-0.24.mjs`, `tests/equipe-0.24.mjs`.

## Manual em HTML, senha e importação (0.23, publicado na 0.24.0)

- Compartilhar → **Exportar manual em HTML**: um único `.html` com capa (mapa), menu, busca, uma página por etapa e a subtela de cada etapa. Abre sem internet e sem o Trama.
- **Senha opcional**: o conteúdo e os dados vão cifrados com AES-256-GCM, chave derivada por PBKDF2-SHA256 (600 mil voltas). A senha não é guardada.
- **Importar** (tela inicial ou Compartilhar): aceita o `.html` e o `.trama.json`, pede a senha quando precisa, mostra a animação de carregando e recria o espaço com as subtelas e as imagens.
- Segurança: o arquivo é conferido e limpo na saída e na entrada (`higienizar`, `validarPacote`): pastas do computador, comandos que rodam sozinhos e endereços que não sejam http(s) não viajam. A página exportada proíbe qualquer acesso à rede.
- Código: `src/data/manualHtml.ts`, `src/data/cofreArquivo.ts`, `src/components/TrocaEspaco.tsx`. Testes: `tests/manual-0.23.mjs` (regras) e `tests/manual-tela-0.23.mjs` (tela).

## Menu "Mais ferramentas" em janela estreita (0.23, publicado na 0.24.0)

- **Barra de ferramentas** (`Toolbar` em `canvas/Chrome.tsx`): abaixo de 1340 px, enviar, conectar, tela ao vivo, modelos, biblioteca, exportar e atalhos vão para um menu de três pontinhos. As ferramentas de desenho, Conversas e Claude continuam na barra. O minimapa sai em janela estreita.
- Teste: `tests/barra-0.23.mjs`.

## Espaço de dev pronto (0.22)

- **Bancada completa ao abrir o projeto** (`src/data/projectBoard.ts`): além de Arquivos, Editor e Terminal, o modelo traz a **Interface** (`portaDoProjeto` escolhe a porta pelo framework; sem tela web, sem card) e o **Raio-X**, todos com a mesma pasta.
- **Tipo `interface` para a IA** (`src/ai/tools.ts`, `electron/tools.cjs`): cria o card do app rodando; só aceita endereço http(s).
- **Rodar acerta a porta** do card de Interface que já existe (`canvas/CodeCards.tsx`).
- **Cards novos herdam a pasta** do projeto aberto no quadro (`makeNode` em `CanvasScreen.tsx`).
- Teste: `tests/dev-pronto-0.22.mjs`.

## Correções do QA (0.21)

Rodada de correções a partir de um teste completo do app instalado.

- **Editar visual** (`canvas/VisualEdit.tsx`, `src/data/cssPatch.ts`): o inspetor ignora `:hover/:focus/:active` ao escolher a regra (antes gravava no estado errado), seletor de **Estado**, cores de degradê por parada, prévia do que vai mudar e **Desfazer no código**.
- **Rodar com diagnóstico** (`electron/rodar.cjs`, `canvas/CodeCards.tsx`): checklist de Node, gerenciador (pelo arquivo de trava), dependências e porta, com botões "Usar npm" e "Instalar e rodar". O terminal marca **falhou** quando o comando falha e a interface espera a porta responder.
- **Raio-X**: herda a pasta de outro card, ignora arquivos de trava, `dist` e `node_modules`, busca por frases e leva à linha certa com destaque.
- **Quadro**: Conector (C) liga arrastando do meio do card; soltar a seta em cima de qualquer card liga nele; **Checklist** (I) editável no card; busca, recentes e nomes completos em Criar aqui; lista de status grava ao sair do formulário; nota longa cresce e ganha "ver mais"; colagens repetidas se deslocam; apagar avisa com Desfazer; Enquadrar desconta os painéis; barras e Estrutura aparecem no quadro vazio e cabem em janela estreita.
- **Tela inicial, Ajustes e Ajuda**: exemplos marcados com "Limpar exemplos", atividade real, espaço rotulado pelo tipo, nomes sem repetição; Ajustes abre em Perfil e o tema troca na barra lateral; Ajuda com busca e tópicos de setas, checklist, atalhos, Rodar e tema. Atalhos mostram Ctrl fora do Mac (`src/data/atalho.ts`).
- Testes: `tests/qa-0.21.mjs`, `tests/rodar-0.21.cjs`, casos novos em `tests/css-patch-0.19.mjs`. Imagens do Guia: `tests/guia-0.21.mjs`.

## Agentes no código, Raio-X e QA (0.20)

- **Ferramentas de código para a IA** (`src/ai/codigo.ts`, `electron/tools.cjs`): `listar_arquivos`, `ler_codigo`, `buscar_codigo`, `editar_codigo` (trocas de trecho exato; arquivo novo só com `conteudo`) e `rodar_projeto`. Valem para o chat do app e para o servidor MCP (Claude Desktop). O agente só trabalha em pastas que já estão em cards do quadro.
- **Portão de permissão** (`electron/agente.cjs`): ler, editar e rodar pedem, cada um, um "Permitir" numa pergunta protegida, por pasta, até fechar o app. Depois de um "Recusar" o agente fica dois minutos sem poder perguntar de novo. Disco inteiro e pasta pessoal são recusados.
- **Fora do alcance de agentes** (`src/data/agente.ts`): `.env*`, certificados e chaves, `.git`, `.ssh`, `.aws`; workflows do GitHub não são gravados. Antes da primeira edição, ponto de restauração "Antes do agente".
- **Raio-X** (`canvas/AgentCards.tsx`, ferramenta `registrar_investigacao`): pergunta → resposta → evidências (arquivo, linha, trecho) conferidas contra o arquivo real → o que ainda não se sabe. Busca local sem IA pelas palavras da pergunta. Inspirado no método do REA (morluto/rea), aplicado ao código da pasta.
- **Relatório de QA** (ferramenta `registrar_achado_qa`): achados por gravidade e tipo, com passos, esperado, aconteceu e sugestão. Roteiro do agente em `docs/QA-AGENTE.md`.
- **Conectores prontos** (Ajustes → Conexões → Servidores MCP): Freefall (`freefall mcp`, controla o computador) e REA (`rea mcp`, apps sem código-fonte).
- Testes: `tests/agente-0.20.mjs`, `tests/agente-codigo-0.20.mjs`, `tests/agente-tela-0.20.mjs`.

## Painel de operação (0.19)

- **Painel de operação** (menu + › Widgets, ou modelo em Vendas e criação): cada item vira uma placa com o valor; abaixo de 60% do esperado (meta ou mediana) ou com status de problema, a placa acende em vermelho e oferece Criar tarefa e Avisar. Aceita as mesmas fontes de dados dos gráficos (`src/screens/canvas/OperacaoWidget.tsx`).

## Atalhos do canvas

V selecionar · H mão · E etapa · D decisão · N nota · T texto · R forma · A seta · L linha · P rascunho
X borracha · K laser · F fase · C conector · Q mantém a ferramenta ativa · W tela ao vivo · M modelos · ? todos os atalhos
+ em volta da seleção cria um elemento ligado (Shift repete o tipo) · Shift+3 vista 3D da planta
Espaço + arrastar move · Ctrl/⌘ + rolagem dá zoom · ⌘0 100% · ⌘Z desfazer · ⌘⇧Z / ⌘Y refazer · ⌘U enviar arquivo
⌘G agrupar · ⌘⇧L travar · ⌘] / ⌘[ camadas · ⇧H / ⇧V espelhar · ⌘⌥C / ⌘⌥V copiar e colar estilo
⌘' grade · Alt+S guias · Alt+Z zen · Alt+B biblioteca · ⌘⇧E exportar · Setas movem 1 px (Shift, 10 px)
⌘D duplicar · ⌘C/⌘V copiar e colar elementos · ⌘A selecionar tudo · ⌘J conversa com a IA
Enter abre o workspace da etapa (Shift+Enter edita) · Esc volta ao mapa · Delete apaga
Duplo clique no vazio cria uma nota · duplo clique num elemento edita

## Jornada: quem faz o quê em cada fase (0.48.0)

Um elemento do quadro com **papéis nas raias, fases nas colunas** e setas que se arrumam sozinhas.

- **Criar:** tecla `/` → Jornada, quatro modelos em Processos (pedido, admissão, manutenção e chamado) ou "Montar com IA" a partir de um texto colado.
- **Mudar:** arraste um passo para outra raia ou fase e as setas se refazem. O mesmo conteúdo abre como texto simples, para escrever e aplicar.
- **IA:** o tipo `jornada` em `criar_elementos`; em `editar_elementos`, `mudar`, `somar` e `tirar` mexem numa parte só.
- **Exportar:** PowerPoint com formas e textos editáveis, e PDF com texto que dá para copiar.
- **Dados:** um gráfico pode contar os passos por papel, fase ou tipo.

Guia de uso: Ajuda → "Jornada". Testes: `tests/jornada-*-0.48.mjs`. Notas em `docs/ENTREGA-0.48.0.md`.

## Conexões da IA (0.49.0)

Integrações → **Conexões da IA**: a pessoa liga Vercel, Supabase, GitHub, Notion, Sentry e outras uma vez, e os agentes usam no chat e na Frota.

- **Entrar:** pela página oficial, no navegador da pessoa (OAuth com PKCE), por uma chave ou sem conta. Tudo fica no cofre (`chaves.bin`).
- **O agente não vê a chave.** Ele recebe um passe que só abre uma porta neste computador e morre com a conversa ou a tarefa.
- **Três níveis:** só ler, perguntar antes de mudar e mudar sem perguntar. O que apaga, paga ou não tem volta pergunta sempre.
- **Quem usa:** Claude Code, Codex e Gemini no chat; Claude Code, Codex, Cursor, Antigravity e Copilot na Frota.

Guia de uso: Ajuda → "Conexões da IA". Testes: `tests/conexoes-*`. Notas em `docs/ENTREGA-0.49.0.md`.

## Segurança e microfone (0.47.1, publicada)

- **Sites:** microfone, câmera e localização só com a sua resposta. O cadeado ao lado do endereço mostra e muda o que cada site pode.
- **O que vem de fora:** quadro, card, backup e projeto recebidos não rodam programa sozinhos. Arquivo `.html` do computador abre isolado e sem internet, até você permitir.
- **IA:** pergunta antes de abrir endereço que você não escreveu e antes de mandar dados a um serviço conectado.

Notas, mudanças de costume e limites em `docs/ENTREGA-0.47.1.md`.

## APK Star: veja o que tem num APK antes de instalar (0.47.0, publicada)

A pessoa solta um APK e o trama conta quem é o app, em quais celulares roda e o que ele pede. Faz parte do plano tramapify. dev.

- **Onde abre:** menu, embaixo de tramapify. dev → **APK Star**.
- **Sem nada de fora:** quem lê é um programa nosso, em Rust (`star/`), que vai dentro do instalador. Não precisa de Android.
- **Editar ao vivo (para quem desenvolve):** a tela aberta num Chrome deste computador aparece no Editor de telas, e a mudança vai para o código do projeto.
- **Limites:** usar um APK precisa de um Android. Instalar, abrir e editar num celular só foi testado com um aparelho simulado, e segue em construção. O trama não diz se um app é seguro nem confere de quem é a assinatura.

Guia de uso: Ajuda → "APK Star". Testes: `tests/star-*.mjs` e `cargo test` em `star/`. Notas em `docs/ENTREGA-0.47.0.md`, plano em `docs/PLANO-APK-STAR.md`.

## Navegador à mão e novidades do repositório (0.46.0, publicada)

- **Botão Navegador** na tela dos espaços, ao lado da busca. As abas abertas também aparecem de dentro do espaço.
- **Página inicial do navegador**, com os seus favoritos, as abas da última vez e os sites dos seus espaços.
- **Novidades do repositório**: o trama avisa quando o projeto clonado tem novidade no GitHub, mostra o que chegou e atualiza com um clique, sem clonar de novo. Se os dois lados mexeram no mesmo lugar, um agente junta numa cópia e você aprova.

Guia de uso: Ajuda → "Novidades do repositório: atualize sem clonar de novo" e "Navegador: página inicial e abas à vista". O que ainda falta consertar está em `docs/ENTREGA-0.46.0.md`.

## Conserto automático: quebrou, o próprio agente arruma (0.45.0, publicada)

O agente termina, e o trama testa o trabalho dele numa cópia à parte. Se algo quebrou por causa desse trabalho, a falha volta para o agente, ele conserta e o trama confere de novo. São no máximo três voltas. A pessoa revisa o que já foi conferido.

- **Onde liga:** a chave **Conserto automático** fica em "Nova tarefa" e no detalhe de qualquer tarefa. Vale por projeto e começa desligada. Ao ligar, o trama mostra os comandos que achou e o que cada um faz, e só a pessoa responde. Com ela desligada, "Conferir agora" confere uma vez.
- **O que roda:** o que o projeto já tem. npm, pnpm, yarn e bun; pytest e ruff; Rust, Go, Maven, Gradle, .NET, PHPUnit, Flutter e Makefile. Primeiro tipos e regras de escrita, depois testes e montagem.
- **O que não roda sozinho:** comando que parece publicar, instalar, enviar ou mexer em banco, e o que fica aberto esperando. Ele aparece na lista, desligado, com o motivo. Se o arquivo que diz o que um comando faz mudar, o trama para e pergunta de novo.
- **Onde roda:** numa pasta do trama, com o trabalho do agente e uma cópia das bibliotecas. Nunca na pasta da pessoa nem na cópia do agente. O `.env` não vai para lá.
- **De quem é a falha:** o trama testa também a versão sem o trabalho. O que já falhava antes não vai para o agente. Se ele mexeu no próprio teste para passar, o cartão avisa. Quando não dá para saber de quem é a falha, o trama diz isso, em vez de adivinhar.
- **Quando para:** três voltas, a mesma falha de novo, nenhuma mudança, uma pergunta do agente ou um recado da pessoa. Aí o trama chama quem decide. Quem junta ao projeto continua sendo a pessoa.
- **No Debug:** depois de juntar um conserto que veio de lá, o trama abre de novo só as telas daquele problema e diz se ele sumiu. Continua? "Mandar de novo" leva a prova de agora e o que já foi tentado. Isso vale para sistema deste computador. No de teste e no de produção, ele espera o clique da pessoa.
- **Limites:** projeto sem teste, sem tipos e sem montagem não tem o que conferir. Teste que precisa de chave falha, porque o `.env` não vai, e aí o trama diz que não deu para saber. A cópia das bibliotecas ocupa o mesmo espaço delas. A falha do GitHub ainda não volta sozinha: é a próxima parte.

Guia de uso: Ajuda → "Conserto automático" e "Debug: o trama confere o conserto sozinho". Testes: `tests/conserto-*-0.45.*`. Limites e provas em `docs/ENTREGA-0.45.0.md`.

## Licenças no visual do trama, contas cifradas e guia em dia (0.44.1, publicada)

- **Licenças no visual do trama:** liberar uma pasta, a IA, um site ou um comando perguntava na caixa do Windows. Agora é uma camada do trama por cima da janela, com o texto inteiro. Só a pessoa responde: a camada é outra página, em outro processo, e nem o quadro, nem um site, nem a IA leem ou clicam nela. Os botões acordam depois de meio segundo, Esc é "não", e a pergunta feita por causa de uma IA começa no "não".
- **Contas do navegador do trama, cifradas:** o que mantém a pessoa dentro de cada site passa a ficar cifrado no disco, com a chave que o Windows guarda para a conta dela. As contas já salvas são gravadas de novo uma vez só, e ninguém entra outra vez. Não tem volta: uma versão mais antiga, instalada por cima desta, não lê essas contas.
- **Versão web:** recarregar dentro de um espaço não deixa mais a página em branco.
- **Novelos:** o agente do trama agora sabe ler a ficha do cartão Casa.
- **Guia:** 52 fotos antigas foram tiradas de novo, com as telas de hoje.
- **O seu projeto abre com os números dele:** no app instalado, o quadro montado a partir da pasta (e o do assistente de marketing) abria com os gráficos zerados.
- **Escolher um card não mexe mais no que está dentro dele:** fase, card do pipe, CRM, novelo e pino empurravam o conteúdo, e a aba Equipe do novelo ficava vazia.
- **Cards que brigavam entre si:** duas peças com o mesmo nome de estilo se atrapalhavam na linha do tempo, na equipe, nas aprovações, nos comentários, nos commits, no Raio-X, nas Sessões e nos Ambientes. Um teste novo não deixa isso voltar.

Testes: `tests/pergunta-segura-0.44.mjs`, `tests/contas-cifradas-0.44.mjs`, `tests/web-recarregar-0.44.mjs`, `tests/cards-certos-0.44.mjs` e `tests/estilos-sem-choque-0.44.mjs`. Limites e provas em `docs/ENTREGA-0.44.1.md`.

## Debug: cada tela do sistema, e o que está quebrado nela (0.44.0, publicada)

A pessoa entra num sistema dela, e o trama abre cada tela, uma por uma. Cada tela vira uma aba no workspace, com foto, saúde e a prova do que está quebrado. O problema vai para um agente da Frota, e a mesma tela é conferida depois.

- **Onde abre:** menu, embaixo de tramapify. dev → **Debug**. Também pelo botão "Debug" da aba Telas de um projeto que está rodando, e pelo navegador do trama, com o sistema aberto.
- **Que sistema:** o que roda neste computador, o de teste (staging, homologação, prévia) ou o de verdade. O trama reconhece o endereço deste computador sozinho e pergunta nos outros. O de verdade só é olhado com a palavra da pessoa, a cada passada, uma tela por vez.
- **Quem entra é a pessoa:** a página de entrada do próprio sistema abre dentro do trama. O trama percebe quando a senha deixou de ser pedida e começa. Ele não lê nem guarda a senha. Cada sistema de fora tem a sua sessão, longe das contas do navegador do trama, e ela some ao fechar, a não ser que a pessoa peça para lembrar.
- **A passada:** uma janela que ninguém vê abre a tela, espera ela montar, olha e fotografa. Os links dizem quais são as próximas. Telas do mesmo tipo (`/clientes/3`, `/clientes/7`) contam como uma. Até 60 telas por vez, ou 20, 120, 200.
- **O que ela procura:** tela que não abre, em branco ou que não termina de carregar; erro no programa; pedido à API que falhou, demorou ou foi barrado; link para uma tela que não existe; imagem quebrada; arquivo que não veio; texto cortado, por cima de outro ou saindo da caixa; "NaN" e parecidos no lugar de um valor; tela lenta; senha sem proteção; chave secreta à mostra.
- **O mapa:** as abas ficam ligadas pelos caminhos entre as telas. O fio que leva a uma tela quebrada fica vermelho. O painel diz por onde começar e junta o mesmo problema visto em várias telas num só. "O que esta passada não viu" conta o que ficou de fora.
- **Consertar e conferir:** "Mandar consertar" escreve o pedido para a Frota, com a prova, o lugar no código e o que não fazer. Quando o conserto entra no projeto, o trama abre as mesmas telas e diz o que foi resolvido, o que é novo e o que continua. Em sistema deste computador ele faz isso sozinho (0.45.0); nos outros, é no "Conferir de novo".
- **A API do sistema:** "Ligar a API" lê a descrição dela (OpenAPI, Swagger ou Postman), achada no próprio sistema, num endereço ou num arquivo. O trama confere cada chamada que busca dados e mostra a saúde dela, mesmo quando nenhuma tela a usa. Chamada que grava, apaga, exporta ou sai aparece na lista e não é feita. A API traz os dados, e não o desenho: as telas continuam vindo do sistema.
- **A IA:** "Resumo da IA" explica o que atacar primeiro. A conversa com a IA (e um agente de fora, pelo MCP) tem três ferramentas: `ver_debug` lê a saúde do sistema, de uma tela (com cada peça e o ponto onde ela fica) ou de uma chamada; `consertar_debug` propõe o conserto; `conferir_debug` abre de novo e diz o que mudou. Treze telas cabem em menos de 2 mil letras. A IA só vê um sistema depois do "sim" da pessoa, numa janela do computador. Ela não cadastra sistema, não entra na conta, não liga API e não olha o de verdade.
- **Segurança:** o trama só olha. Não aperta botão, não preenche campo, e segura o pedido que parece gravar, apagar ou sair. O que foi visto fica cifrado neste computador (AES-256, com a chave no cofre do sistema) ou só na memória, como a pessoa escolher. Sem um cofre no computador, nada vai para o disco. Um projeto deste computador usa a entrada do Editor de telas: o cookie dela é cifrado desde a 0.44.1, e o que o projeto guarda fora dele, não; em "Só até fechar" ele ganha uma só na memória. A conversa com a IA guarda a resposta dela, e não o que o Debug mostrou. A foto não vai para a IA, e senha, chave, e-mail, telefone e documento saem do texto antes. O corpo do que a API responde é conferido e jogado fora.
- **Limites:** a tela a que só se chega apertando um botão não aparece. A passada olha num tamanho só, 1280 por 800. O Google não deixa entrar com a conta dele por dentro de outro app: use e-mail e senha, ou outra conta de teste. Se abrir uma tela já grava alguma coisa no servidor com um pedido comum, ou se um link age sem dizer isso no endereço, o trama não tem como saber: use o ambiente de teste. Um nome de pessoa escrito na tela pode ir no texto para a IA. O Debug confere se as telas funcionam: não é um teste de invasão. Na versão web há só o exemplo. A lista completa está em `docs/ENTREGA-0.44.0.md`.

Guia de uso: Ajuda → "Debug" e "Debug: ligar a API do sistema". Testes: `tests/debug-*-0.44.mjs`. O exemplo (`public/debug-exemplo`) é feito por `tests/apoio/debug-exemplo.cjs`. Prints: `node tests/guia-debug-0.44.mjs`.

## Telas do projeto: cada tela vira um cartão com retrato (0.43.0, publicada com a 0.44.0)

É a parte 2 do Editor de telas. Você traz um projeto para a Frota e o trama acha as telas no código. Cada uma vira um cartão do workspace, com o retrato da tela de verdade.

- **Onde abre:** Frota → Workspace → **Ver por dentro** → aba **Telas**. O número na aba conta as telas. Na primeira vez em cada projeto, um aviso nas Pastas diz quantas ele achou.
- **O que ele acha:** páginas e rotas no código. Next (pastas `app` e `pages`), React Router (rotas no código e o arquivo de rotas da versão 7), Remix, Vue Router, TanStack Router, Nuxt, SvelteKit e sites de HTML simples. Até 60 telas viram cartão. Um fio liga cada tela às telas que ela abre. No React Router e no Vue Router, a rota-mãe que tem tela própria também vira cartão: a lista em `/clientes`, com o detalhe em `/clientes/:id` por dentro. A rota-mãe que só deixa passar (um guarda de login, o lugar das filhas) não vira. O guarda é reconhecido pelo que mostra: só uma espera, a ida para o login ou um "sem acesso" curto.
- **O que não vira cartão:** rota que só manda para outra, página de erro (404, 500), moldura que fica em volta das telas e a janela que abre por cima de outra rota. Nenhuma delas tem endereço próprio para abrir.
- **Projeto sem rotas no código:** quando o app troca de tela por dentro, sem endereço para cada uma, a entrada do projeto vira o cartão `/`, com retrato. As telas achadas pela pasta (`pages`, `screens`, `views`, `telas`) e as telas de app de celular aparecem marcadas com "sem endereço": ficam sem retrato, e "Editar" abre o projeto na entrada. O trama não inventa endereço a partir do nome do arquivo.
- **Projeto servido num caminho:** quando o projeto é servido em `/loja/`, o trama lê esse começo no código. Quem decide é quem monta o endereço das telas: o roteador, quando há um (o `basename` do React Router, o `createWebHistory` do Vue Router); a configuração do framework, nas telas que vêm das pastas (o `basePath` do Next, o `paths.base` do SvelteKit, o `app.baseURL` do Nuxt); e o `base` do Vite só quando o roteador diz que segue (`import.meta.env.BASE_URL`) ou quando não há roteador. Os retratos, o Editor de telas e a IA abrem cada tela no endereço certo. Só vale o que está escrito como texto fixo e sem dúvida: se o começo vem de uma variável, de uma conta ou de um valor que muda ao publicar, ou se as telas não dividem o mesmo começo, o trama não adivinha.
- **Site numa pasta:** quando o site de HTML simples mora numa pasta pública (`public/`, `www/` e parecidas), o nome da pasta sai do endereço. Uma pasta comum (`docs/`, `src/`, `static/`) só é tratada assim quando o site inteiro está nela. Na dúvida, o endereço leva o nome da pasta e nada fica de fora. Num projeto Vite, o que está em `public/` é servido na raiz. Relatório de testes, manual gerado e vitrine de peças não viram telas.
- **Ainda sem fios:** em páginas Vue e Svelte, os cartões aparecem, mas os links escritos no modelo da página ainda não viram fios. Projetos Astro e Angular ainda não têm as telas lidas.
- **O retrato:** com o projeto no ar, uma janela que ninguém vê abre cada tela e fotografa. Ela só abre endereços deste computador. Se a tela tenta ir para um site de fora, a ida é barrada e o cartão diz para onde ela ia. A janela não mostra aviso, não baixa arquivo, não toca som e não ganha permissão nenhuma. As fotos ficam guardadas no próprio app e aparecem na hora da próxima vez.
- **Tela atrás de login:** ela sai com a foto da tela de entrar, e o cartão diz "abriu em /entrar". A pessoa entra no projeto pelo Editor de telas, no modo "Usar", e clica em "Atualizar": os retratos passam a mostrar as telas de dentro. O Editor de telas e os retratos usam a mesma sessão, só das páginas do projeto. As contas da pessoa no navegador do trama e nas conversas ficam de fora.
- **Tela de sair:** fica sem retrato, e o cartão diz por quê. Abrir essa tela encerraria a sessão de quem entrou. Se uma página vai para lá sozinha ao abrir, a janela dos retratos fecha antes. A IA também não abre.
- **Endereço com código:** em telas como `/pedido/:id`, o trama usa o exemplo que achar no código. Sem exemplo, o cartão pede um, com um campo para cada pedaço que muda, e diz o que falta. O que a pessoa escreve fica neste computador.
- **Do cartão para o resto:** "Editar" abre a tela no Editor de telas. "Mapa" mostra o que ela chama e em que dado mexe. "Código" abre o arquivo. O último botão pede uma mudança a um agente, já com o lugar no código. No editor, o botão ao lado do endereço volta para todas as telas.
- **Sempre em dia:** quando o código ou o estilo muda, o retrato se renova sozinho (no modo leve, só quando a pessoa pede). O trama guarda uma assinatura do código: voltar para a aba não fotografa tudo de novo, e o que mudou com o trama fechado é percebido na volta. Com a janela escondida, ele espera. "Atualizar" fotografa todas de novo.
- **A IA:** a conversa com a IA (e um agente de fora, pelo MCP) lista as telas do projeto e abre uma delas no Editor de telas. Ela não roda o projeto e não muda nada: com o projeto parado, quem clica em "Rodar o projeto" é a pessoa. O exemplo que a pessoa digitou e as fotos não vão para ela. No app, o trama pede antes a licença de leitura do projeto.
- **Projeto parado:** a faixa de cima e a janela do editor dizem que ele parou, com "Rodar o projeto" e "Ver o terminal". Se a pessoa roda de novo no terminal, a janela acorda sozinha.
- **De quem é o endereço:** se o endereço de costume do projeto está ocupado por outro projeto, o trama avisa e não fotografa a tela errada. Um programa que já estava rodando quando o trama olhou fica com a nota "já estava rodando". Se o Editor de telas provar depois que o endereço era de outro projeto, as fotos erradas são apagadas.
- **Cópia de um agente:** com a lente na cópia de uma tarefa, a tela que só existe na cópia não abre no editor nem ganha retrato, e o botão diz por quê. O editor e os retratos são sempre do projeto no ar.
- **Permissões das páginas do projeto:** no Editor de telas, a página do projeto só usa câmera, microfone, avisos ou localização se a pessoa deixar, na mesma pergunta que o trama faz para um site. Antes, essas páginas ganhavam tudo sem perguntar. A resposta vale só naquela sessão, até fechar o trama: permitir um site no navegador não libera o mesmo endereço nas conversas nem numa página do projeto. Nessas páginas, link que abre outro programa (e-mail, telefone), acesso direto a pastas do computador, gravação da tela e USB ficam negados.
- **Limites:** o retrato precisa do projeto rodando neste computador. O retrato abre a tela como a pessoa abriria: se abrir uma tela já faz alguma coisa no projeto (marcar um aviso como lido, por exemplo), o retrato também faz. O trama reconhece a tela de sair pelo endereço (`/sair`, `/logout` e parecidos, em qualquer pedaço dele); uma tela que encerra a sessão com outro endereço, ou por um pedido feito por trás, ele não tem como saber. A IA trabalha no projeto, e não na cópia de uma tarefa. Projeto com roteador de `#` (HashRouter) ainda não tem os endereços lidos. A lista completa está em `docs/ENTREGA-0.43.0.md`.

Guia de uso: Ajuda → "Telas do projeto". Testes: `tests/telas-projeto-0.43.mjs`, `tests/retratos-0.43.mjs`, `tests/telas-para-ia-0.43.mjs`, `tests/telas-vista-0.43.mjs`, `tests/telas-soltas-0.43.mjs`, `tests/telas-no-ar-0.43.mjs`, `tests/telas-ia-vista-0.43.mjs`, `tests/sessoes-permissao-0.43.cjs`, `tests/telas-camera-0.43.mjs`, `tests/telas-vista-app-0.43.mjs` e `tests/telas-caminho-app-0.43.mjs`. Detalhes e provas em `docs/ENTREGA-0.43.0.md`.

## Ajustes pedidos pelo dono antes da parte 2 do editor (0.42.1, publicada com a 0.44.0)

- **Perguntas no visual do trama:** "Descartar" da Frota e "Fechar sem salvar" aparecem na tela do app, com o texto inteiro e dois botões. Quem apaga algo abre com o foco em Cancelar.
- **Modelos prontos:** a janela ganhou o mesmo visual do "Criar aqui": categorias com ícone, busca em todas elas, retratos que carregam com a marca. Um interruptor "Peças / Modelos" liga as duas janelas.
- **No alto de toda tela:** IA, conversas, comentários, sino e tema ficam no canto de cima, à direita. O sino mostra o número de novidades. A lua vira sol, e o tema novo entra varrendo a tela. A barra lateral ficou só com os lugares do trama, e Integrações foi para Outros.
- **Falar com o agente (Frota):** a conversa da tarefa tem um campo de recado. Com o agente parado, vai na hora. Com ele trabalhando, espera numa fila de até 5 e vai sozinho quando a vez acaba. Fila grande vai em partes, na mesma ordem. Um recado que não foi entregue fica marcado e espera a pessoa mandar de novo.
- **Cartão que estica e letra maior (Frota):** no Workspace, o cartão aberto estica pelo canto e guarda o tamanho. Três tamanhos de letra valem para a conversa, o resumo, as mudanças e o terminal. O ícone de cada agente se mexe enquanto ele trabalha.
- **Editor de telas mais confortável:** o clique no texto de um botão escolhe o botão. As alças aparecem só no lado que responde, e a borda inteira puxa. O puxão para onde o espaço acaba, e o número avisa "no limite". Nada pula ao soltar.
- **A IA no Editor de telas:** a conversa com a IA (e um agente de fora, pelo MCP) enxerga a tela pelo nome das partes, escolhe pelo texto e muda como prévia. Ela nunca salva: quem grava é a pessoa. Na primeira vez, o trama pergunta se a IA pode ler aquele projeto. O que foi digitado nos campos da tela não vai para ela.

Guia de uso: Ajuda → "No alto de toda tela", "Falar com o agente" e "Editor de telas". Testes novos: `tests/pergunta-*`, `tests/modelos-tela-0.42.mjs`, `tests/topo-*`, `tests/frota-fala-*` e `tests/telas-esticar-*`, `tests/telas-soltar-*`, `tests/telas-ia-*`.

## Puxar o fio e história do quadro (0.43.0, publicada com a 0.44.0)

Um quadro ligado passa a se explicar. O novelo rola pelas ligações de verdade, desenrolando a lã, e o resto do quadro apaga.

- **Puxar o fio:** escolha um elemento e aperte Shift+F (ou o botão da barra, ou o botão direito). A ficha diz de onde vem, aonde leva e quantos elementos entram. Clique em outro elemento e aparece o caminho mais curto. Só leitura: não muda o quadro.
- **História:** uma sequência de passos com título e texto, guardada no quadro (`Board.historias`). "Apresentar" conta a história guardada; num quadro sem fases, sugere uma na ordem das ligações. Dá para editar, reordenar e ter várias.
- **IA:** `contar_historia` escreve a história pela conversa e pelo MCP, sem tocar nos elementos. Os novelos não têm essa ferramenta, porque o "Desfazer" deles ainda não cobre histórias.
- **Página do espaço:** o arquivo HTML exportado conta a mesma história, com o fio, sem internet. Com senha, a história vai cifrada junto.
- **Onde fica:** regras em `src/data/puxarFio.ts`; tela em `src/screens/canvas/fio/`; a página em `src/data/quadroHtml.ts`.
- **Limites:** o fio só segue ligações desenhadas. Ainda não há vídeo da história.
- A ideia de explorar e narrar um diagrama veio do [archify](https://github.com/tt-a1i/archify) (Apache 2.0). O desenho, o código e os textos são do trama.

Guia de uso: Ajuda → "Puxar o fio" e "História do quadro". Testes: `node tests/puxar-fio-dados-0.43.mjs` e, com `npx vite --port 5174`, `node tests/puxar-fio-tela-0.43.mjs [pasta]`. Prints: `node tests/guia-puxar-fio-0.43.mjs`.

## Editor de telas: mexa na tela e o código muda junto (0.42.0, publicada)

A tela de verdade do seu projeto abre numa janela do workspace da Frota. Você clica numa parte, muda com o mouse e salva. O trama acha a linha do código e grava só ela.

- **Onde abre:** Frota → Workspace → botão **Telas**, no cartão do projeto, no projeto por dentro e no cartão de cada tarefa (aí abre a cópia do agente). É uma janela solta: dá para mover, mudar de tamanho e expandir.
- **O que dá para mudar:** tamanho pelos oito pontos, espaço por dentro e por fora, cantos, cor de fundo e da letra, degradê, sombra, borda, transparência, letra, alinhamento e o texto (dois cliques).
- **O código ao lado:** em vermelho o que sai, em verde o que entra, com um fio ligando a parte da tela à linha. O código pode virar uma janela só dele.
- **Onde isso vale:** antes de salvar, o trama diz se a mudança pega um lugar só ou vários, como todos os cartões de uma lista.
- **Salvar com conferência:** ele grava, espera a tela recarregar e compara com o que você viu. Se não bater, avisa. Desfazer devolve o arquivo igual ao que era.
- **Onde grava:** classes do Tailwind, estilo escrito na própria peça, arquivo de estilos e texto. O que ele não tem certeza vai para um agente, com o arquivo, a linha e o valor.
- **Projetos:** React 19 e 18 com Vite, Next e HTML simples. O projeto roda no seu computador, com o comando dele. Vue, Svelte e Astro ainda não foram testados.
- **Limites:** o painel de ajustes flutua perto da parte escolhida e pode cobrir as vizinhas (arraste pelo título). Estilos em scss, less ou escritos dentro do JavaScript vão para a IA.

Guia de uso: Ajuda → "Editor de telas". Testes: `tests/telas-*.mjs`. As próximas partes estão em `docs/ROADMAP.md`.

## Frota: agentes em paralelo, com a teia ao vivo (0.41.2, publicada)

Uma tarefa vai para um agente (Claude Code, Codex, Cursor, Antigravity ou GitHub Copilot), que trabalha numa cópia do projeto. O projeto só muda quando a pessoa junta.

- **Cópia por tarefa** (`electron/frota.cjs`): ramo `trama/<nome>-<4 letras>` numa pasta própria do app (`git worktree`), até 8 agentes ao mesmo tempo. Editar na cópia é livre; comando arriscado pede permissão com o texto inteiro na tela. Juntar confere a versão que a pessoa viu, pede confirmação do sistema e nunca força um conflito.
- **Sinais de verdade**: os ganchos de cada programa (Claude Code e Copilot por HTTP; Codex, Cursor e Antigravity por comando, `electron/frota-sinal.cjs`) avisam o app por `127.0.0.1`, com um código por tarefa. É deles que vêm os estados, os passos e as luzes.
- **Quadro**: Construindo, Validando, Em revisão e Pronto (`src/data/frota.ts`, `src/components/frota/`).
- **Workspace** (`Workspace.tsx`, `Palco.tsx`, `Fio.tsx`, `Nos.tsx`, `Abertos.tsx`): a teia do projeto. O fio diz em que pé está, com ou sem cor: luz correndo (uma ação do agente), parado no meio (espera a pessoa), arrebentado (erro), remendo (deu erro e foi arrumado), costurado (no projeto). Cada cartão abre no lugar, numa janela ou por dentro, como outro workspace: passos do agente, arquivos com editor, terminal na cópia. Um projeto que já existe abre com partes, linguagens e total de linhas.
- **Por dentro do projeto** (`ProjetoPorDentro.tsx`, `TopoDentro.tsx`, `src/components/pordentro/`, `src/data/porDentro.ts`): além das pastas, o projeto se abre em Mapa (qual tela chama qual API e em que dado ela mexe), Dados (quem lê e quem grava) e O que mudou. Cada ligação mostra o arquivo e a linha que a provam. Dá para olhar o código do projeto ou a cópia de cada agente, percorrer um caminho passo a passo e pedir uma mudança naquele lugar. O mapa se refaz sozinho quando o código muda. Quando uma API sai ou muda de endereço e uma tela continua chamando, esse é o primeiro aviso, com a linha.
- **O leitor** (`electron/sistema.cjs`, `electron/sistema/`, `electron/pordentro.cjs`): lê JavaScript, TypeScript, Vue, Svelte, Astro, Python, SQL e Prisma num processo só dele. Só leitura: não roda o projeto, não abre o `.env`, não segue atalho para fora da pasta e esconde segredos nos trechos. Na versão web, a mesma tela mostra a loja de `tests/apoio/loja/`, lida pelo mesmo leitor (`node tests/apoio/loja.cjs --grava` refaz).
- **Conversa ao lado do Workspace** (`useCoberto.ts`, `useCamera.ts`, `src/data/frotaEspaco.ts`): com a conversa com a IA aberta, o quadro, a barra, os avisos, as janelas e o painel da tarefa usam o espaço que sobra. Com menos de 320 px livres, ela só flutua por cima. Quando fecha, o quadro volta para onde estava.
- **Card da Frota** (`src/screens/canvas/FrotaCard.tsx`, `src/data/frotaPulso.ts`): vai em qualquer espaço, e as ligações dele acendem. O quadro de "Abrir meu projeto de código" já nasce com ele.
- **IA do Trama na Frota** (`src/data/frotaIA.ts`): `ver_frota`, `ler_mudancas_frota`, `dar_parecer_frota` e `propor_tarefa_frota`. Ela olha, dá parecer e propõe; nunca começa, permite, junta ou descarta.
- **Tramando** (`CarregandoTrama` em `src/components/plano/Cobranca.tsx`): o carregamento oficial da marca. O tecido cresce na medida da leitura, e nunca inventa um progresso que não mediu.
- **Títulos com marca** (`src/components/Titulo.tsx`, `src/styles/titulo.css`): todo título com conteúdo embaixo traz um ícone, e a cor diz de quem é o conteúdo. Vale no app inteiro; `node tests/titulos-0.41.mjs` cobra a regra nas telas novas, e `tests/titulos-tela-0.41.mjs` mede na tela, no claro e no escuro.
- **Várias assinaturas** (`electron/frota-agentes.cjs`, `src/data/agentesFrota.ts`, `QuemFaz.tsx`): cada tarefa vai para um agente, na conta dele. Acabou o limite de um plano, outro agente continua na mesma cópia (`passar`), com um recado do que já foi feito.
- **Conversa da tarefa** (`electron/frota-conversa.cjs`, `ConversaTarefa.tsx`): o pedido, os recados, o que foi digitado no terminal e as respostas, em balões. Fica no computador, sobrevive a fechar o app, trocar de agente e juntar, e sai junto com a tarefa.
- **Permissão do seu jeito**: permitir uma vez, sempre nesta tarefa ou sempre neste projeto. Só comando simples de conferência (teste, lint, build) entra em "sempre", sem opção que troque de pasta ou de programa; mudou um `package.json` ou o `Makefile`, volta a perguntar e diz qual mudou. Não existe modo que nunca pergunta.
- **Agentes em dia** (`electron/versoes.cjs`, `src/data/versoes.ts`, `AgentesEmDia.tsx`): uma vez por dia o app pergunta à fonte oficial de cada agente instalado se existe versão nova. É um GET simples, que não leva nada da pessoa. O cartão mostra a versão de antes e a nova; "Atualizar todos" vai um por vez, e o agente aberto numa tarefa espera. Fora do app instalado nada vai à internet, a não ser com `TRAMA_FONTES=oficiais`.
- **Limites**: a cópia não é um cofre; os agentes param quando o app fecha; `node_modules` e `.env` não vão para a cópia; "Sempre nesta tarefa" ou "Sempre neste projeto" num comando de teste deixa rodar o código que o agente escreveu. opencode, Aider e Gemini CLI abrem só no terminal do quadro. Pede Git 2.38 ou mais novo.
- Ideia e fluxo inspirados no [Agent Orchestrator](https://github.com/OrchestratorInc/agent-orchestrator) (Apache 2.0). A ideia de mostrar o caminho da tela até o dado veio do [archify](https://github.com/tt-a1i/archify) (Apache 2.0). Nenhum código deles foi copiado.
- Testes do por dentro: `node tests/por-dentro-dados-0.43.cjs`, `por-dentro-leitor-0.43.cjs`, `por-dentro-processo-0.43.cjs`, `por-dentro-vigia-0.43.cjs`, `por-dentro-regras-0.43.mjs`, `por-dentro-planta-0.43.mjs`, `por-dentro-estado-0.43.mjs`, `por-dentro-frota-0.43.mjs`; na tela, `por-dentro-tela-0.43.mjs [caso]`; no app, `npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node tests/por-dentro-app-0.43.mjs [topo|dentro]`; no app, sem agente, no Linux e no Windows, `node tests/por-dentro-windows-0.43.mjs [pasta]` (roda sozinho no GitHub, em "Testes no Windows").
- Testes: `node tests/frota-dados-0.41.mjs`, `frota-teia-0.41.mjs`, `frota-dentro-0.41.mjs`, `frota-abertos-0.41.mjs`, `frota-espaco-0.41.mjs`, `frota-pulso-dados-0.41.mjs`, `node tests/frota-motor-0.41.cjs [parte]` e, no app de verdade com agentes de mentira, `xvfb-run -a node tests/frota-app-0.41.mjs`, `frota-workspace-app-0.41.mjs`, `frota-abrir-app-0.41.mjs`, `frota-card-app-0.41.mjs`, `frota-cliques-app-0.41.mjs`, `frota-varios-app-0.41.mjs` (cinco agentes juntos) e `conversa-tarefa-app-0.41.mjs`. Regras: `agentes-frota-0.41.mjs`, `frota-agentes-dados-0.41.cjs`, `frota-guarda-0.41.cjs`, `frota-conversa-motor-0.41.cjs`. No navegador: `frota-tela-0.41.mjs [caso ...]`, `quem-faz-tela-0.41.mjs [caso ...]`, `conversa-tarefa-tela-0.41.mjs [caso ...]`, `frota-conversa-0.41.mjs [caso ...]`, `frota-larguras-0.41.mjs` e `titulos-tela-0.41.mjs`. Prints da Ajuda: `guia-frota-0.41.mjs`.

## Primeira abertura e projeto novo (0.41.2, publicada)

- **Uma pergunta só** (`src/screens/Boasvindas.tsx`, `src/data/boasvindas.ts`): organizar o trabalho ou criar software com agentes. A primeira segue para os passos de sempre; a segunda abre a preparação.
- **Preparar os agentes** (`src/screens/Preparo.tsx`, `electron/preparo.cjs`, `programas.cjs`): acha os programas do computador, instala o que falta, abre a entrada na conta e mostra o estado mudando na hora.
- **Trazer o projeto** (`electron/comecar.cjs`): clonar com progresso e cancelar, criar do zero, abrir uma pasta, abrir vários repositórios juntos ou começar com um agente solto.
- **Ferramentas com logo de verdade** (`src/components/FerramentaIcone.tsx`, `AgenteIcone.tsx`, `Tear.tsx`): cada conexão é um fio do tear. A chave é conferida no serviço antes de aparecer como conectada (`electron/conferir-chave.cjs`).
- Testes: `boasvindas-dados.mjs`, `preparo-dados-0.41.mjs`, `preparo-0.41.cjs`, `comecar-0.41.cjs`, `projetos-0.41.cjs`, `ferramentas-dados-0.41.mjs`, `chaves-0.41.cjs`; na tela `preparo-tela-0.41.mjs [caso ...]`, `ferramentas-tela-0.41.mjs`, `icones-agentes-0.41.mjs`; no app `preparo-app-0.41.mjs`, `conversas-app-0.41.mjs` e `frente-trabalho-app-0.41.mjs`.

## tramapify. dev, o plano de desenvolvimento (0.41.2, publicada)

- Tudo que é de desenvolvimento fica num plano próprio, com área separada no menu e a logo animada na abertura (`src/components/LogoDev.tsx`, `src/components/plano/PlanoDev.tsx`). O preço da tela é um exemplo.
- A lista do plano sai de `src/data/planoDev.ts`: o que está pronto precisa ter um tópico na Ajuda, e o que ainda não existe aparece em "Em construção".
- **Nada trava enquanto a cobrança não existe** (`COBRANCA_LIGADA` em `src/data/pagamento.ts`). O bloqueio do app é só visual: quem confirma um pagamento é um servidor.
- Testes: `planos-dados-0.41.mjs`; com o servidor de desenvolvimento, `planos-tela-0.41.mjs [sem|padrao|semente]` e `plano-dev-tela-0.41.mjs [livre|trama|assinar|calma]`. Prints: `guia-dev-0.41.mjs`.

## Criar aqui e jeitos de trabalhar (0.41.2, publicada)

- **Menu Criar aqui** (`src/data/criar.ts`, `src/screens/canvas/MenuCriar.tsx`, `MiniCard.tsx`): cada opção mostra o retrato do card, a busca entende outras palavras ("zap", "kanban") e o contorno aponta onde o card vai nascer. Botão Criar ou tecla `/`.
- **Jeitos de trabalhar** (`src/data/jeitos.ts`, `src/components/Jeitos.tsx`, em Ajuda): onze estratégias, cinco para organizar o trabalho e seis para criar software. Cada passo tem o botão que abre a tela, e os passos feitos se marcam sozinhos. A IA lê o mesmo conteúdo com `dicas_de_uso`.
- Testes: `criar-dados-0.41.mjs`, `criar-tela-0.41.mjs`, `cabecalho-espaco-0.41.mjs`, `conversas-largura-0.41.mjs`, `jeitos-dados-0.41.mjs`, `jeitos-tela-0.41.mjs`, `jeitos-app-0.41.mjs`. Prints: `guia-criar-0.41.mjs`.

## Planos com o guarda e a mesma pelúcia em todos os novelos (0.41.2, publicada)

- **Os planos já existem no código, com a cobrança desligada**: hoje nada fica trancado para ninguém e nenhuma trava aparece. Para ligar, veja `docs/PLANOS.md`.
- **O bloqueio é o guarda do kit**: um novelo de pelúcia abraçado num cadeado. Ele aparece só em plano e cobrança, um por tela.
- **Nada some nem trava**: a trava só vale para criar coisa nova. O que já existe abre, edita e exporta.
- **A IA respeita o plano**: se o recurso não está no plano, ela explica em vez de criar.
- **Licença offline**: texto assinado (Ed25519) que o app confere sozinho, sem internet. O app só tem a chave pública (`src/data/licencaPublica.ts`).
  - Criar as chaves, uma vez, no computador de quem vende: `node scripts/licenca.mjs chaves`. A chave secreta fica em `~/.trama-licencas/privada.pem`, nunca no repositório.
  - Emitir: `node scripts/licenca.mjs emitir --para "Nome da empresa" [--plano trama|dev] [--dias 365]`.
- **Todos os novelos têm a pelúcia do guarda** (`src/three/pelo.ts`, `src/three/pelucia.ts`): pelo denso e assentado, sem ponta solta, olhos de vidro, braços e pés. O objeto é do ofício e o jeito vem dele (à noite, ou esperando a vez, ele dorme): o Garimpeiro espia pela lupa, o Mestre de obras bate no capacete, o Fiscal ajeita os óculos.
- **Novelos já criados abrem iguais** (cor, bicho, forma e objeto). O topete saiu do editor e do desenho; o valor antigo continua salvo.
- **Computador sem placa de vídeo**: em poucos quadros o guarda vira foto e os novelos viram desenho simples, da mesma cor. O app não trava.
- **Ícone novo do app**: o "t." branco no coral, com o ponto preto. Aparece no instalador, na barra de tarefas, na aba e dentro do app. Para refazer: `node scripts/icone.mjs` (gera `build/icon.png`, `build/icon.ico` e `public/favicon.svg` a partir de `public/brand/simbolo-coral.svg`).
- **Novelos mais leves** (fase 0 de `docs/PLANO-ORQUESTRACAO.md`), sem mudar nenhuma tela:
  - Recebem ferramentas curtas (`electron/tools-novelo.cjs`): de 87 a 90 mil letras para no máximo 15 mil. O detalhe de cada tipo de elemento vem por `ver_campos`, só quando precisa.
  - Atalhos `mover_card`, `criar_card` e `anotar` (`src/data/atalhos.ts`). Viram a ferramenta de sempre antes da trava: valem as mesmas permissões, regras de fase, prévia e desfazer.
  - Leem só o pedaço do quadro (`src/data/recorte.ts`): fase, tipo, busca ou ids. Quadro grande vem como lista, em partes se precisar, e não como texto cortado.
  - Um ajudante devolve um relatório de até 1.500 letras (6.000 se ele só pesquisou). A resposta inteira continua salva no trabalho dele.
  - Medidor de gasto em cada trabalho (`src/data/gasto.ts`, `electron/gasto.cjs`). Ainda não aparece na tela.
  - Testes: `node tests/novelos-leve-0.41.mjs`, `VITE_URL=http://localhost:5174 node tests/novelos-leve-tela-0.41.mjs` e `xvfb-run -a node tests/novelos-leve-app-0.41.mjs [pasta]`. Nenhum gasta IA.
- **Mutirão: vários novelos num trabalho só** (`docs/PLANO-ORQUESTRACAO.md`):
  - Como usar: no quadro, botão **Criar** (ou a tecla `/`, ou botão direito no vazio), **Novelos**, **Mutirão**. Diga o que quer pronto, toque em quem ajuda e aprove o plano. Também dá para pedir no chat: "chame um mutirão para…".
  - O card mostra um fio por ajudante, um ponto por tarefa e a malha da entrega crescendo. O que eles criam aparece tracejado no quadro até você aprovar ou desfazer.
  - **Avisos de aprovação** numa faixa fina, embaixo e no meio da tela (`src/components/agentes/IlhaNovelo.tsx`). Eles não repetem o que o card, ou a lista da tela Novelos, já mostra (`aVista.ts`), nem por um instante: o card conta que está mostrando no mesmo desenho em que mostra (`tests/aviso-nao-pisca-0.43.mjs`).
  - **Novelos andando** (`src/components/passeio/`): quem trabalha sai do card, rola até o elemento que está lendo ou mudando de verdade e volta. Quando precisa de você, corre até o aviso. Não recebe clique e nenhum card muda de tamanho. Testes: `node tests/passeio-dados-0.42.mjs`, `node tests/faixa-dados-0.42.mjs` e, com `VITE_URL=http://localhost:5174`, `node tests/passeio-{quadro,aviso,telas,limites,certo,lugar,frente,licenca}-0.42.mjs [pasta de fotos]`.
  - O app coordena, sem gastar IA: ordem das tarefas, até 3 novelos juntos, orçamento, conferência e nova tentativa só do que falhou.
  - Fechou o app? Pausa e continua de onde parou. Desfazer devolve o quadro ao começo, mesmo com vários novelos no mesmo quadro.
  - **Receitas**: um mutirão aprovado vira receita, com campos para preencher. Seis já vêm prontas. **Rituais**: a receita começa sozinha quando um card entra na fase, no dia e hora marcados ou na ronda do Plantonista. As duas ficam nas abas do card.
  - Testes: `node tests/mutirao-{registro,dados,motor,receitas,rituais,guardar,assinatura}-0.42.mjs`, `VITE_URL=http://localhost:5174 node tests/mutirao-app-0.42.mjs [pasta]`, `... tests/mutirao-rituais-app-0.42.mjs`, `... tests/mutirao-tela-0.42.mjs [pasta de fotos]`, `... tests/mutirao-plano-0.42.mjs` (mudar o plano, clique duplo, gasto no máximo), `... tests/mutirao-avisos-0.42.mjs` (a fila de avisos) e `... xvfb-run -a node tests/mutirao-electron-0.42.mjs`; as regras da tela em `node tests/tear-dados-0.42.mjs`. A IA é simulada: nenhum gasta a sua.
- Testes: `node tests/planos-dados-0.41.mjs`, `node tests/pelucia-0.41.mjs`, `node tests/cobranca-0.41.mjs`, `node tests/janela-estreita-0.41.mjs`, `node tests/plano-tela-0.41.mjs [pasta]` e `xvfb-run -a node tests/plano-app-0.41.mjs [pasta]`.

## Arrumação do beta: barra do quadro, comentários, Novelos e Pessoas (0.41.2, publicada)

- **Barra do quadro em três colunas**: Mapa, Cronograma, Trilha e Rede ficam no centro quando cabem e andam para a esquerda quando a direita precisa. Nada fica por cima de outra coisa. Em janela estreita, as abas e os botões Comentários e Apresentar ficam só com o ícone.
- **Comentários de uma tela** começam abaixo dos botões da janela do Windows (uma regra antiga ganhava da correção da 0.39).
- **Uso do plano vencido**: depois que o plano renova, a leitura antiga não vale. Sai o "resta 0% · já renovou"; fica "plano renovado".
- **Novelos com a equipe vazia**: os três passos numa faixa e os modelos na largura toda, sem coluna sobrando.
- **Pessoas e equipe**: visão do gestor, acesso numa tabela com colunas alinhadas (o papel explicado na linha) e os quatro papéis em cartões.
- **Teste no Windows (sessão do computador)**:
  - o Claude só aparece como "assinatura ligada" depois que `claude auth status` confirma a entrada (antes valia só o arquivo de login, e a tarefa falhava com "sessão venceu");
  - o Codex abre pelo `cmd` do Windows com os argumentos certos, e a resposta chega em UTF-8 (antes vinha "não é reconhecido" e acentos trocados);
  - "Primeiros passos" e a ilha do agente não cobrem mais a barra do quadro;
  - "Conecte suas ferramentas" não abre mais por cima das boas-vindas: agora só abre quando a pessoa pede;
  - novelo do modelo Despachante já vem com a descrição;
  - Estrutura mostra o nome de cada fase e só abre sozinha em tela larga;
  - o modal "Criar um novelo" escurece o menu lateral também;
  - a roda do mouse rola a fase um passo por clique e só passa para o quadro num gesto novo.
- **Card do agente**: o texto dos passos e do erro usa a largura toda (um nome de classe repetido espremia o texto numa coluna estreita, uma palavra por linha), o chip "Não deu certo" fica inteiro e, quando a sessão vence, o botão **Entrar de novo** fica no próprio card. O erro não aparece mais duas vezes.
- Testes: `xvfb-run -a node tests/beta-tela-app-0.40.mjs [pasta]`, `node tests/agentes-windows-dados-0.40.mjs` e a medida do texto do card em `tests/novelos-tela-0.35.mjs`.

## Projeto de casa peça por peça (0.41.2, publicada)

- **Desenho livre** (`CasaStudio.tsx`, `CasaPrancheta.tsx`): estique paredes e cantos, desenhe cômodos (com a medida por dentro digitada, como `4x3`), arraste portas, janelas, móveis, escadas e pilares do catálogo com preço, marque o telhado em dois cantos, meça e apague. Telhado, pilares e vigas acompanham a parede que se mexe (`acompanhar` em `src/data/casa.ts`); o que foi ajustado à mão não é refeito.
- **Cômodo como peça** (`src/data/casaComodo.ts`): dez cômodos prontos (quarto, sala, cozinha, banheiro, garagem…) entram com porta, janela e móveis, num toque ou arrastados até a planta. Qualquer cômodo pode ser levado, girado, copiado, medido por dentro e apagado; as paredes divididas com o vizinho ficam. O catálogo mostra a diferença real que cada um faz no total desta casa.
- **Regras de projeto** (`abrirAutomatico`, `comGiro` e `acessoDosComodos` em `src/data/casa.ts`): as portas automáticas dão para a passagem certa (banheiro da suíte só para o quarto, quarto longe da cozinha e da garagem) e abrem para dentro do cômodo; a escada precisa de espaço para começar e para chegar e não pode fechar o caminho entre as portas (`daParaAndar`, `fechaCaminho`). O que foge disso vira aviso, não erro, e também o quarto, a sala, a cozinha ou o escritório sem janela (`semJanela`), que deixaria o orçamento menor que a obra; cômodos sem ligação com o resto da casa, porta com menos de 60 cm, móvel na frente da porta, peças iguais no mesmo ponto (`dobradas`), porta ou janela mais alta que a parede, telhado que não cobre tudo ou que passa demais da casa e casa maior que o terreno também aparecem. A mobília automática respeita o mesmo caminho e sai de baixo da escada nova, se houver outro lugar para ela (o móvel posto à mão fica, e um aviso aponta); o carro nasce na vaga, de frente para a rua. Pilar sugerido não fica no meio da sala aberta nem da entrada da garagem: ali o vão vai até 6 m, com viga mais alta (`sugerirEstrutura`).
- **Custo ao vivo** (`src/data/casaCusto.ts`): cada peça vira quantidade de material e mão de obra. O total muda durante o desenho e o arraste, com a diferença na tela. Dá para ver o custo por peça, por etapa e por cômodo (e no "Mapa de custo", na planta), comparar o preço por m² com CUB e SINAPI, trocar preços um a um ou pela tabela (CSV) e pôr a planilha no quadro. Quando uma mudança tira um cômodo da conta, a tela diz qual foi e como voltar (`avisoDeJuncao`).
- **Mexer no 3D** (`src/data/casaMao.ts`, `onArrasto` em `src/three/engine.ts`): clique na peça no 3D e puxe pelas alças; parede, ponta, cômodo, móvel, escada, pilar e borda do telhado; a janela anda na parede e também sobe e desce (com a casa vista de cima, só anda). A conta do gesto é a mesma da planta, e o valor muda antes de soltar. Lado a lado (em tela larga), o 3D cresce enquanto a parede é esticada na planta.
- **Vistas**: planta, 3D (com telhado, sem telhado ou com as paredes transparentes, para ver pilares e vigas; pavimentos separados), lado a lado (não aparece no celular) e orçamento. A câmera do 3D mostra a casa inteira entre os botões, em qualquer tela, e o clique atravessa a parede transparente (`src/three/mira.ts`). O 3D e a conta usam as mesmas funções: cumeeira, empena e platibanda (`linhasDe`, `apoioDaEmpena`, `bordasLivres`), parede que sobe até a telha (`subidas`), beiral que some onde um telhado encosta em outro (`semAba`, `pontasComBeiral`) e vão de escada, porta e janela (`semVao`, `vaosDe`). "Falta conferir" aponta o que falta e o que ficou estranho; "Resolver" faz e "Ver" mostra a peça.
- **Como começar**: do zero, de um modelo (kitnet, 2 e 3 quartos, sobrado, casa em L), da planta do quadro (Vista 3D → "Fazer projeto de casa"), da galeria de modelos ou pedindo para a IA (tipo `casa`). Trocar de modelo no meio mantém região, preços, margem, itens à parte, terreno e o padrão que a pessoa escolheu (`trocarPlanta`).
- **Celular, teclado e leitor de tela**: de pé e deitado, com texto maior; o dedo a até 16 px da parede já a estica; o Tab segue no painel da peça escolhida; um anúncio só por mudança de valor.
- **Quadro** (`src/screens/canvas/dedoParado.ts`): dedo parado meio segundo no fundo do quadro abre o menu do botão direito, para criar o projeto no celular e no tablet. A imagem exportada do quadro leva o card como está na tela: a planta ou, depois de abrir o 3D, a foto dele.
- **Guardar**: a última mudança fica salva mesmo se a página fechar em seguida. Com o navegador cheio, o trama avisa que não gravou (`src/data/gravacao.ts`). A foto do card é JPEG, leve.
- **IA**: porta, janela, pilar, viga ou telhado que a pessoa tirou não volta quando a IA redesenha a casa, e o que não coube volta para ela em `nao_deu`. Leitor não muda nada, nem pela IA.
- **Preços**: de referência (SINAPI/IBGE nov/2026 e CUB out/2026), com ajuste por região e padrão. Não substitui o orçamento do fornecedor nem o projeto de um engenheiro ou arquiteto.
- **Visual**: segue o guia da marca. Traço em tinta, estrutura em azul, telhado em cinza; coral só para o que está escolhido e para ações.
- **De onde veio**: o que foi aproveitado do Pascal Editor, o que ficou de fora e por quê está em [`docs/RELATORIO-PASCAL.md`](docs/RELATORIO-PASCAL.md).
- Testes: `node tests/casa-dados-0.41.mjs`, `casa-comodo-dados`, `casa-acessos-dados`, `casa-modelos-dados`, `casa-custo-dados`, `casa-avisos-dados`, `casa-mao-dados`, `casa-3d-dados` e `casa-telhado-dados` (o 3D contra a conta, sem navegador) e `casa-ia`; na tela, com o servidor no ar, `BASE=http://localhost:5199 node tests/casa-0.41.mjs [pasta] [livre|gestos|catalogo|conta|uso|recados|3d|quadro|card|modelo|segura|celular|toque|leitor]`, `casa-3d-tela-0.41.mjs [pasta] [computador|celular|deitado|tablet|cresce|clique]`, `casa-3d-mao-0.41.mjs [pasta] [parede|ponta|gira|junto|frente|canto|cima|comodo|dedo|leitor]`, `casa-acesso-0.41.mjs [pasta] [parte]`, `casa-comodo-0.41.mjs [pasta] [mouse|catalogo|ocupado|avisos|toque]`, `casa-teclas-0.41.mjs [pasta] [parte]`, `casa-guarda-0.41.mjs` e `casa-ia-tela-0.41.mjs` (os três últimos e a parte `leitor` do `casa-3d-mao` pedem o servidor de desenvolvimento, não o build); as imagens do guia, `node tests/guia-casa-0.41.mjs`; no app instalado, `xvfb-run -a node tests/casa-app-0.41.mjs [pasta]`.

## Leve: quadro grande fluido e pouca memória (0.40, publicada)

Medido com um espaço de 400 notas e um pipe "Comercial" de 5 fases com 400 cards cada (`node tests/desempenho-0.40.mjs [pasta]`):

| | Antes (0.39) | Depois (0.40) |
|---|---|---|
| Abrir o espaço | 5,2 s | 3,4 s |
| Elementos desenhados | 2405 | 35 |
| Cards do pipe desenhados | 2000 | 30 |
| Rolar o quadro | 35 quadros/s | 53 a 61 quadros/s |
| Zoom | 6 quadros/s | 50 a 56 quadros/s |
| Memória da página | 82 MB | 22 MB |
| Partes da tela (DOM) | 41 051 | cerca de 1 200 |

- **Só o que aparece** (`onlyRenderVisibleElements`): elementos fora da tela não são desenhados. Terminal e telas ao vivo voltam como estavam (o terminal com o histórico, a tela já logada).
- **Zoom afastado simples** (`.z-longe`, zoom abaixo de 0,4): sem sombra, desfoque e textos pequenos.
- **Fase do pipe com rolagem própria** (`src/data/rolagemFase.ts`): fase com muitos cards fica com altura fixa (6 cards) e rola com a roda do mouse ou pelos botões do rodapé, que mostram quantos há acima e abaixo. Só os cards da janela são desenhados. A posição guardada não muda: a rolagem é só de exibição.
- **Gravação adiada** (`src/data/gravacao.ts`): as mudanças são juntadas e gravadas meio segundo depois, quando o computador está livre. Ao fechar ou esconder a janela, grava na hora (`state:saveNow`, síncrono).
- **Conversas dormem** (`src/data/leveza.ts`, `Conversas.tsx`): conversas paradas há 10 minutos e acima do limite (4, 2 no modo leve, 1 com memória alta) dormem. A aberta e as que têm aviso ligado nunca dormem. Um clique acorda.
- **Vigia de memória** (`electron/main.cjs`): a cada minuto soma a memória do app; acima do limite, avisa a tela (`memoria:alta`) e as conversas dormem mais cedo.
- **Modo leve** (`src/data/modoLeve.ts`, Ajustes → Desempenho): automático em computador com 4 GB ou menos, ou escolhido (Sempre leve, Completo). Sem desfoque, animações curtas e novelo em desenho simples no lugar da pelúcia 3D.
- **Dados de outros sistemas**: muitos registros ficam na tabela do pipe ou numa base, não como cards desenhados.
- Testes: `node tests/rolagem-fase-dados-0.40.mjs`, `node tests/gravacao-adiada-dados-0.40.mjs`, `node tests/leveza-dados-0.40.mjs`, `node tests/desempenho-0.40.mjs [pasta]` (`--base` mede sem metas), `xvfb-run -a node tests/leve-app-0.40.mjs [pasta]`.

## Beta de verdade: conta nova, programas achados e nada de exemplo (0.39, beta, publicada)

- **Conta nova por computador** (`electron/main.cjs`, `electron/preload.cjs`, `src/data/store.ts`): dados no formato antigo (antes da versão 2) eram de teste. Na primeira abertura da 0.39 eles vão inteiros para `backups/antes-da-conta-nova-<data>.json` e o app começa do zero. A conta ganha um código (`conta.id`, em Ajustes → Perfil) e continua de uma atualização para outra. Instalação nova também começa limpa.
- **Nada de exemplo no app instalado** (`COM_EXEMPLOS = config.demo && !desktop`): espaços, pessoas e atividade de demonstração, "Ver um aviso de exemplo", "Ver com dados de exemplo" do CRM e os arquivos de exemplo dos cards de código só existem na versão web de demonstração. Modelos prontos chegam com a estrutura e sem dados inventados (`src/screens/canvas/semExemplos.ts`: fases sem cards, CRM e Notion sem linhas, gráficos sem números). Widgets que a IA cria nascem vazios (`WIDGET_EMPTY`).
- **Claude Code, Codex e Gemini achados de verdade** (`electron/caminhos.cjs`): o app lê o PATH do registro do Windows, procura nas pastas de instalação conhecidas (npm, pnpm, Volta, WinGet, Scoop, Bun, `~/.local/bin`, `~/.claude/local`) e nos apps Claude e Codex; confere se a conta está logada. Em Integrações: "Procurar de novo" e "Escolher o programa" (guardado em `programas.json`).
- **Visual do beta**: comentários longe dos botões da janela e fechando ao clicar fora; busca sem o quadro dentro; filtro de saúde no padrão do trama (sem bolinha); "Atividade recente" só com atividade; Perfil com avatar, nome, papel e código da conta; aparência com prévia, sem o nome escrito; Conversas abrindo sem o painel deslizar.
- **Compartilhar e avaliar** (`src/components/Compartilhar.tsx`): link da última versão, mensagem pronta, WhatsApp e LinkedIn; nota de 1 a 5 com comentário, guardada no computador, e "Enviar ao time" opcional (abre uma issue no GitHub).
- **Mais leve**: telas carregadas sob demanda, pelúcia 3D e leitor de PDF só quando usados (pacote principal de 4,06 MB para 1,65 MB).
- Testes: `node tests/caminhos-dados-0.39.mjs`, `node tests/modelos-sem-exemplo-0.39.mjs`, `node tests/beta-tela-0.39.mjs [pasta]`, `xvfb-run -a node tests/conta-nova-app-0.39.mjs [pasta]`.

## Uso de verdade: novelos no quadro, modelo da IA e avisos limpos (0.38, publicada)

- **Acompanhamento no card do novelo** (`src/data/abasNovelo.ts`, `canvas/NoveloNode.tsx`): as vistas Linha do tempo, Navegador, Equipe, Tempo e Trava moram no card do quadro, em abas. Cada aba só aparece quando o trabalho tem o que mostrar; ao abrir uma vista larga, o card cresce ali mesmo. O painel "Acompanhar" da página Novelos e o exemplo falso (`src/demo/novelosExemplo.ts`) saíram.
- **Página Novelos larga**: usa a largura do monitor; em telas de 1400 px ou mais, "Criar" fica numa coluna ao lado. Mostra só o que é real (pedidos esperando você, equipe, últimos trabalhos); modelos "em breve" ficam escondidos.
- **Modelo da IA por novelo** (`src/data/modelosIA.ts`, `components/EscolhaModelo.tsx`, `Novelo.modelo`): Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.2 ou outro nome digitado. Vai para o Claude Code como `--model`, para o Codex e o Gemini CLI como `-m`, e para a chave de API no lugar do modelo de Ajustes. O nome é filtrado antes de ir para a linha de comando.
- **Avisos do WhatsApp sem repetição** (`src/data/avisosConversa.ts`): 60 s de carência enquanto a página sincroniza com o celular, memória de avisos já mostrados (só uma impressão curta, nunca o texto) e cartões que somem quando o contador cai (lido no celular).
- **Sem pedido de chave de acesso ao abrir** (`electron/identity-preload.cjs`): páginas como Instagram e Messenger não abrem mais a janela "Insira a chave de segurança" sozinhas; a chave só é pedida depois de um clique da pessoa.
- Kit da marca: avisos com texto animado (erro em rosa), estados vazio/feito/erro com o desenho de linhas e o ponto coral, carregar projeto com o ponto quicando na linha e o agente "Tramando…". Regras de voz em `docs/VOZ.md`.
- Testes: `node tests/voz-0.38.mjs`, `node tests/kit-marca-tela-0.38.mjs [pasta]`, `node tests/avisos-conversa-dados-0.38.mjs`, `node tests/modelos-ia-dados-0.38.mjs`, `node tests/novelos-largo-tela-0.38.mjs [pasta]`, `xvfb-run -a node tests/chave-sem-clique-app-0.38.mjs`.

## Processos do jeito da empresa e Plantonista (0.37, publicada)

- **Montador de processos** (`src/data/processos.ts`, `src/components/MontarProcessos.tsx`): no Novo espaço → Processos e pipes, nada nasce desenhado. `rascunhoDoTexto` lê "comercial com 5 fases, implantação e CS" ou uma linha por processo; `PADROES` traz comercial, implantação, CS, diretoria, desenvolvimento, suporte, compras, RH, financeiro e marketing; `ligarSugeridas` liga comercial → implantação → CS; `normRascunho` limita (8 processos, 12 fases, nomes limpos); `montarRascunho` desenha um título por processo, fases sem cards, fim alternativo abaixo e "cria card" entre processos. Com IA (`src/ai/processos.ts`): a IA recebe o pedido sem nenhuma ferramenta (assinatura em modo fechado ou chave com lista vazia) e só devolve JSON, que passa por `normRascunho` antes de a pessoa revisar.
- **Editar processo** (`canvas/EditarProcesso.tsx`, `rascunhoDoPipe`, `editarPipe`): pelo menu da fase. Fase com card não sai; setas desenhadas à mão ficam; um checkpoint só.
- `fasesDoPipe` agora ordena por ordenação topológica (antes, uma seta de atalho adiantava a fase).
- **Plantonista** (`src/data/plantao.ts`, `src/ai/plantao.ts`): ronda pura e só de leitura, sem IA; a cada 30 min com o app aberto e logo depois de contratar; aviso só quando a lista muda; guarda as 5 últimas rondas por plantonista.
- **Estilos do card** (`src/data/estilosCard.ts`, CSS `.xcard.acc-*` em `canvas.css`): 16 estilos só de CSS na cor do card (contorno, dividido, pilha, brilho, deslocado, dobra, ingresso, tracejado, chanfrado, vidro, gradiente, embutido, além de topo, flutuante, lateral e simples). O painel mostra miniaturas feitas com o próprio card; `normEstiloCard` aceita id, nome ou apelido em inglês (a IA usa `acabamento`). O CSS fica em `src/styles/estilos-card.css`, carregado por último, e vale também para o card do pipe (`.ppc`): o estilo é da fase (`PipeData.estilo`), escolhido no menu para o pipe inteiro (sem a faixa lateral). A nota também tem os estilos (`NoteData.accent`, "Estilo da nota" no painel, sem a lateral), sobre o fundo tingido dela. Os modelos prontos usam os estilos por papel (SWOT e fichas dividido, dicas com dobra, explicações em vidro, alertas com brilho, detalhes técnicos chanfrados, plataformas em pilha) e nenhum usa mais a faixa lateral. Card com estilo e sem cor fica azul. Testes: `node tests/estilos-modelos-0.37.mjs [pasta]`, `node tests/estilos-card-dados-0.37.mjs`, `node tests/estilos-card-tela-0.37.mjs [pasta]`, `node tests/estilos-pipe-tela-0.37.mjs [pasta]`, `node tests/estilos-nota-tela-0.37.mjs [pasta]`.
- Testes: `node tests/processos-dados-0.37.mjs`, `node tests/plantao-dados-0.37.mjs`, `node tests/processos-tela-0.37.mjs [pasta]`, `node tests/plantao-tela-0.37.mjs [pasta]`.
