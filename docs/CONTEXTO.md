# Trama — contexto completo do projeto

Documento de passagem: tudo o que um novo assistente (ou outra conta do Claude) precisa saber
para continuar o projeto sem perder nada. Leia também `docs/ROADMAP.md` (lista do que foi pedido,
entregue e pendente) e `README.md` (manual do usuário).

Estado em 18/12/2026: **versão 0.10.0 publicada**.

- Repositório: https://github.com/cristianareco-spec/workspace_flow
- Última versão: https://github.com/cristianareco-spec/workspace_flow/releases/tag/v0.10.0
- Instalador: https://github.com/cristianareco-spec/workspace_flow/releases/download/v0.10.0/Trama-Setup-0.10.0.exe

---

## 1. O que é o Trama

**Trama** começou como um microSaaS de treinamentos e implantações de sistemas, com interfaces já
desenhadas. Hoje é um **planejador visual de projetos de qualquer área**. O espaço de trabalho é um
canvas infinito com zoom e serve para:

- trilhas de treinamento e implantação de sistemas (fases, etapas, materiais, pessoas);
- diagramas de processos e de arquitetura de software, fluxogramas e mapas;
- imóveis: planta baixa, casa 3D em camadas, casa inteligente, custo da obra, financiamento;
- estruturas 3D com orçamento: estufa, cobertura, pergolado, tenda, galpão, usina solar;
- explicar sistemas reais: o navegador embutido e o Copiloto explicam cada botão de uma tela.

Regras de base pedidas pelo dono:

- **White-label.** Não pode ficar preso a nenhuma empresa. Nome, cores, equipe e fases vêm de
  `.env`/`src/config.ts`. O conteúdo de exemplo fica isolado em `src/demo/`.
- **App de desktop Windows** (Electron) que **se atualiza sozinho** pelo GitHub Releases.
- **Dados salvos no computador**, com backups automáticos. Nada pode se perder.
- **IA plugável:** Claude, ChatGPT ou Gemini (chave do usuário), mais o servidor MCP para o Claude
  Desktop e o modo "Colar resposta" sem chave.
- **Todos os botões devem funcionar.** Engenharia boa, ferramentas sempre corretas.
- Nível visual alto: as referências são dashboards de estufa ("Greenhouse A1", "SolarSync"), as 12
  imagens de arquitetura e o Excalidraw.

## 2. Preferências do dono (seguir sempre)

- **Responder em português.**
- **"Sempre traga o link":** toda resposta final traz o link da página da versão e do instalador.
- **Título com conteúdo embaixo sempre tem uma marca** (22/12/2026): "sempre que existe um título e um conteúdo
  abaixo, o título precisa ter alguma tag, destaque, cores, algo para uma melhor interpretação". Use `Titulo` e
  `Rotulo` (`src/components/Titulo.tsx`); a página usa `PageHeader` com o ícone do menu. A cor tem sentido fixo:
  tinta = o que a pessoa pediu, logo = o agente, coral = IA do trama, azul = arquivos e código, âmbar = espera a
  pessoa, rosa = erro, verde = pronto. Vale no app inteiro. `tests/titulos-0.41.mjs` barra título cru em qualquer tela
  e `tests/titulos-tela-0.41.mjs` mede os títulos na tela, claro e escuro.
- **Celular só depois da validação** (22/12/2026): "Não fique testando em tela de celular, app mobile só depois da
  validação a gente vai trabalhar". Teste e foto só em tamanho de computador; 1024×640 é a menor janela do app.
- Commits em português; o autor e as linhas de coautoria estão na seção 6.
- Não abrir pull request a menos que ele peça. Trabalhar no branch `claude/trama-pro` e levar ao `main`.
- O bot dele (https://github.com/cristianareco-spec/bot) é dele, com licença dele, e foi fundido
  como **Copiloto** no navegador.
- Login do usuário nos próprios sistemas: só sistemas dele, autorizados por ele. **O Trama nunca
  guarda senha**, só a sessão do navegador local.
- Chaves de API ficam só no armazenamento seguro do app (`chaves.bin`, safeStorage). Nunca no chat,
  em variáveis de ambiente ou no repositório.

## 3. Stack

| Parte | Tecnologia |
|---|---|
| Interface | Vite 8, React 19, TypeScript 7 (`tsc -b`), zustand, motion, react-router |
| Canvas | @xyflow/react (React Flow), roughjs + fonte Virgil (traço de esboço), html-to-image |
| 3D | Three.js 0.187, carregado sob demanda (chunk separado) |
| PDF | pdfjs-dist |
| Desktop | Electron 45, electron-builder (NSIS), electron-updater |
| IA | @anthropic-ai/sdk (Claude, com *fallbacks* do servidor), OpenAI e Gemini por HTTP, servidor MCP stdio |
| CI | GitHub Actions `.github/workflows/windows.yml` (windows-latest) |

Comandos: `npm install`, `npm run dev` (5173), `npm run build`, `npm run app` (Electron local) e
`npm run dist:win` (instalador em `release/`).

## 4. Mapa do código

```
electron/
  main.cjs           janela sem barra de título, dados em %APPDATA%\Trama, backups, updater, IPC
  preload.cjs        ponte segura para a interface
  ai.cjs, chat.cjs   chamadas às IAs (Claude/OpenAI/Gemini), janela de chat
  tools.cjs          SCHEMAS das ferramentas da IA + CHAT_SYSTEM (prompt do sistema)
  tools-novelo.cjs   versão curta das ferramentas, só para os novelos
  mcp-stdio.cjs      servidor MCP para o Claude Desktop
  accounts.cjs       contas conectadas (sessão do navegador, nunca senha), permissões e downloads
  agents.cjs         "Usar minha conta de IA": Claude Code / Codex / Gemini CLI logados no PC; MCP extras
  frota.cjs, frota-sinal.cjs  Frota: um agente por cópia do projeto (git worktree), sinais em 127.0.0.1, juntar
  browser.cjs/.html  navegador estilo Chrome (abas, favoritos, F12, extensões, Copiloto)
  browser-preload.cjs, page-reader.cjs  leitura de elementos reais da página
  map-schema.json    formato do "desenhar_mapa"
src/
  config.ts          marca white-label (cores e nome vindos do .env)
  data/types.ts, store.ts   modelo e estado (zustand); salva no disco via Electron
  data/services.ts   serviços que viram "arquivo conectado" (Google, Microsoft, Notion, Trello, BI...)
  docs/guia.ts       conteúdo do Guia de uso (tela Ajuda); prints em public/guia/
  data/build.ts      catálogo de estruturas 3D e orçamento (materiais, preços, moedas)
  data/buildKinds.ts geometria das estruturas de horta, sítio e madeira (0.12): paredes, portas, telhados, treliças
  data/crops.ts      catálogo de plantas: ciclo, espaçamento, rebrota, vaso, treliça, rendimento
  ai/tools.ts        EXECUÇÃO das ferramentas da IA (dataFrom/describe por tipo de elemento)
  ai/map.ts, autolayout.ts, live.ts, mcp.ts
  screens/           Espacos, Trilhas, Materiais, Pessoas, Ajustes, Conexoes (contas, IA, MCP), Ajuda
  screens/canvas/    CanvasScreen (núcleo), nodes/nodes2 (elementos), edges, StylePanel,
                     FocusPanel (workspace da etapa), LiveScreen (tela ao vivo), Chrome, EmbedNode
                     (arquivo conectado), fit.ts (texto que cresce com a nota),
                     BuildStudio/BuildNode (estrutura 3D + orçamento), CanteiroNode (canteiro/vaso), View3D (vista 3D),
                     HouseSide (ficha do imóvel, custo, financiamento), templates, exporters
  three/
    engine.ts        Viewer: sol pela hora, sombras, noite, estilos, explodir, camadas, corte, rótulos
    house.ts         buildHouse(spec): casa em camadas a partir da planta
    furniture.ts     móveis e decoração feitos por código
    models.ts        estruturas (estufa, tenda etc.)
    textures.ts      texturas procedurais (pisos, telhas, terra, folha de planta com cotas)
    pelo.ts          pelo de pelúcia comum a todos os personagens, e o palco WebGL único
    pelucia.ts       os novelos; objetos.ts: crachá, gravata, lupa e os outros; guarda.ts: o guarda dos planos
docs/ ROADMAP.md, pesquisa.html (lista de pesquisa que o dono deve trazer), CONTEXTO.md
```

### Ferramentas da IA

O padrão para acrescentar uma ferramenta ou propriedade:

1. Declarar o schema em `electron/tools.cjs`. Campo novo de `criar_elementos` também entra em `CAMPOS_DE` (`electron/tools-novelo.cjs`), senão os novelos não ficam sabendo dele (o teste `novelos-leve-0.41` avisa).
2. Implementar a execução em `src/ai/tools.ts`: `dataFrom(type, p, base)` monta os dados e `describe` devolve o que a IA lê.

As mesmas ferramentas servem ao chat do app e ao MCP:

- espaços e quadros: `listar_espacos`, `ler_quadro`, `criar_espaco`, `editar_espaco`;
- elementos: `desenhar_mapa`, `criar_elementos`, `organizar`, `editar_elementos`, `excluir_elementos`, `ligar_elementos`;
- materiais e telas: `ler_material`, `capturar_pagina`, `ler_tela`, `explicar_tela`, `mostrar_na_tela`;
- Frota (0.41): `ver_frota`, `ler_mudancas_frota`, `dar_parecer_frota`, `propor_tarefa_frota`. A IA olha, dá parecer e propõe. Começar, permitir, juntar e descartar são só da pessoa, e nenhuma ferramenta faz isso;
- uso do app (0.41): `dicas_de_uso({ assunto })`, só leitura, com o conteúdo de `src/data/jeitos.ts`.

Propriedades da casa 3D no elemento `comodo` (0.10): `casa_estilo`, `casa_telhado`, `casa_telha`,
`casa_claraboia`, `casa_terreno`, `casa_jardim` e `padrao_acabamento`. Elas ficam em `data.house3d`
do primeiro cômodo.

## 5. Histórico de versões

| Versão | Conteúdo |
|---|---|
| 0.1 | canvas inicial, app Windows, instalador |
| 0.2–0.3 | SaaS local: dados no disco + backups, IA (Claude/ChatGPT/Gemini), MCP, atualização automática silenciosa, temas, chat, sem barra de título |
| 0.4 | elementos do Excalidraw (formas, esboço, setas), correção do instalador |
| 0.5 | tela ao vivo, navegador estilo Chrome, fusão com o bot (Copiloto) |
| 0.6 | Copiloto dentro do navegador, gravar treinamento, favoritos, complementos |
| 0.7 | qualquer diagrama: modelos (arquitetura, processos, imóveis), IA que organiza, exportações |
| 0.8 | cards ricos, hubs, apps, grupos, pins, widgets, ligações com estilo, botões +, 3D isométrico, casa inteligente |
| 0.9 | motor 3D realista (Three.js), estrutura 3D com estúdio e orçamento em BRL/USD/EUR com cotação |
| 0.10 | casa 3D em camadas, telhados, terreno e jardim, vista explodida, instalações, 5 estilos, rótulos, minimapa, custo da obra e financiamento |
| 0.11 | elementos vazios, nota com texto automático, editor em pop-up, arquivos conectados (Google, Microsoft, BI, Notion, Trello...), contas conectadas, IA com a conta do usuário (CLIs), MCP extras, Guia de uso |
| 0.12 | catálogo de 42 plantas, 12 estruturas de horta/sítio/madeira no 3D (`src/data/buildKinds.ts`), elemento Canteiro (`CanteiroNode.tsx`), 19 modelos Horta e sítio |
| 0.13 | Cena 3D (`src/data/scene.ts`, `src/three/scene.ts`, `CenaStudio.tsx`), elementos de dev (`src/data/dev.ts`, `DevNode.tsx`), modo desenvolvedor (`electron/devmap.cjs` → `src/data/devProject.ts`), widgets anel/ranking/pessoa/cartaz (`nodes2.tsx`), Novo espaço com modelos por área (`src/screens/NewSpace.tsx`), modelos em `templates3d.ts` e `templatesDev.ts` |
| 0.14 | terminal real (`electron/terminal.cjs` com `@lydell/node-pty`, xterm em `DevLive.tsx`), projeto ao vivo (`dev:watch` em `electron/devmap.cjs`), GitHub só leitura (`electron/github.cjs`: gh CLI ou token em `chaves.bin`), cards `terminal`/`aovivo`/`github`/`pr` em `src/data/dev.ts`, peças `selo` e `celulas`, widget `midia` |
| 0.15 | sem servidor: planta humanizada (`furnish.tsx`, `RoomData.furnish/use`), faixa de cabos (`LinkKind 'faixa'`), cartaz de verduras (widget `cultivos` + `cropArt.tsx`), prancha técnica (`BuildData.sheet`, `Wireframe` em `BuildNode.tsx`), foto de fundo (`PhotoPick.tsx`), marca (`public/brand/logo.svg`, `config.logo`, `Brand.tsx`), entrada local (`Entrar.tsx`, `src/data/account.ts`: PIN PBKDF2, papéis Dono/Admin/Editor/Leitor; store `owner/signedOut/welcomed`) |
| 0.17 | conversas: `Conversas.tsx` + partição `persist:trama-conversas`; avisos: `Avisos.tsx` + `electron/com-preload.cjs` (troca a Notification do site e repassa por `sendToHost`), `github:runs`; Notion `electron/notion.cjs`; fontes `electron/dados.cjs` (Meta, Google Ads, ClickUp, CSV); `src/data/liveData.tsx` + `boardData.ts` (fonte Do quadro); `DataSourceRow.tsx`; `NotionCard.tsx`; modelos `templatesGestao.ts`; n8n: `electron/n8n.cjs` (API pública, chave no cofre, webhook só no mesmo endereço), `src/data/n8n.ts` (catálogo, `n8nToBoard`/`boardToN8n`, expressões com `=`), `AutomacaoCard.tsx` (passo `dev` kind `passo` e card `n8n`), `templatesAuto.ts`, colar JSON do n8n em `CanvasScreen` |
| 0.18 | integrações: `src/screens/Integrar.tsx` (store `useIntegrar`; não abre mais sozinha: desde a 0.41 a mesma parede e a mesma lista são o passo Ferramentas da primeira abertura e da preparação do tramapify. dev, cada uma com o que faz sentido ali, por `ferramentasPara`: `trabalho` sem nada de desenvolvimento, `dev` com desenvolvimento primeiro); barra lateral `Shell.tsx` (`trama.barra`, `--side-w`); abas `SpaceTabs.tsx` (`trama.abas`, `useTabKeys`); menu e janela do card `canvas/CardMenu.tsx`; chat flutuante `ChatDock.tsx`; widgets `canvas/DayWidgets.tsx` (agenda, habito, mes, dia); CRM: `hubspotTabela`/`pipedriveTabela` em `electron/dados.cjs` (só GET), card dev `crm` em `NotionCard.tsx`; modelos `templatesVendas.ts`; estilos em `src/styles/flow18.css`, importado em `main.tsx` DEPOIS de `index.css`; avisos usam `.avs-stack` (`.av-stack` é a pilha de avatares) |
| 0.19 | painel de operação: widget `operacao` em `canvas/OperacaoWidget.tsx` (`lerPlacas`: esperado = `max` ou mediana, alerta < 60% ou status de problema; Criar tarefa usa `insert` com ligação AÇÃO); entra em `CHART_KINDS` e em `liveData.tsx`; modelo `op-painel` em `templatesVendas.ts`; teste `operacao-0.19.mjs` |
| 0.19 | workspace de programação: `electron/projeto.cjs` (leitura assíncrona, `proj:*`, pastas liberadas em `pastas.json`, `inside()` barra tudo fora da pasta), `src/data/projectBoard.ts` (`workspaceTemplate`), `components/ProjetoLoader.tsx` (`importarProjeto`), `canvas/CodeCards.tsx` (cards `codigo`, `arquivos`, `sessoes`, `ExpandBtn`), `github:branches`, preset de terminal `teleport`, `canvas/Cronograma.tsx` (duas colunas, config em `trama.crono.<espaço>`), minimapa e `hideAttribution`; `proj:git`/`proj:commit`/`proj:push`/`proj:env` (commit recusa arquivos que casam com `SECRET`; push pede confirmação nativa), `canvas/fileIcons.ts` (Simple Icons), `patch` em `github:branches` |
| 0.19 | oficina de código: `electron/oficina.cjs` (`proj:symbols` por regex com cache de `mtime`, `proj:rename`/`proj:delete` com lixeira, `proj:diff`/`proj:undo`, pontos de restauração em `refs/trama/pontos/<id>` com índice temporário, `dbg:start`/`dbg:cmd` via `--inspect-brk` e protocolo do inspetor); `CodeCards.tsx` com dois lados (`file`, `file2`), `HOOKS`, `SYMS`, ponto de parada no número da linha; evento `trama:arquivo-gravado` recarrega o arquivo no editor |
| 0.19 | edição visual: `canvas/VisualEdit.tsx` (script `INSPECTOR` injetado por `executeJavaScript` no webview ou `eval` no iframe de mesma origem; mensagens por `console.debug('__TRAMA__…')` ou `postMessage`; só `isLocalUrl`), `data/cssPatch.ts` (`findRule`, `patchCss`), `EmbedNode.tsx` (botão Editar visual, `DEVICES`, `EmbedData.root`), exemplo em `public/exemplo-interface.*`; testes `visual-0.19.mjs` e `css-patch-0.19.mjs` |
| 0.19 | central de nuvem: `electron/nuvem.cjs` (`create()` puro para teste; `nuvem:*`; tokens `vercel`/`supabase`/`cloudflare` em `chaves.bin`, cada um só para o host em `HOSTS`; `soLeitura()` + `read_only` no SQL; `remoto` atende `proj:list/read/write/search` quando a pasta é `github:dono/repo@ramo`, via interceptador de `ipcMain` em `projeto.cjs`; `github.cjs` devolve `{ api, send }`, `send` só aceita PUT em `contents/` e POST em `git/refs`), `electron/rodar.cjs` (`detect`, `linha`; preset de terminal `rodar`, `DevData.auto`), `canvas/CloudCards.tsx` (`AmbientesBody`, `BancoBody`, `abrirRamo`); Google Cloud: chave `gcloud` (JSON da conta de serviço), JWT RS256 para `oauth2.googleapis.com/token` (endereço fixo) e `run.googleapis.com`; `rotasDe` (nomes de arquivo) + `rotasDoCodigo` (roteadores lidos por `git/blobs`); `prDe`/`abrirPr`/`juntar`; `EmbedData.visual` libera a edição visual na prévia do host do próprio ambiente, tipos `ambientes` e `banco` em `DEV_KINDS` |
| 0.20 | agentes no código: `electron/agente.cjs` (`create({confirm})` puro; `agente:permitir|lista|revogar`; permissão por pasta e por ação, em memória), `src/data/agente.ts` (regras puras: `recusa`, `aplicarTrocas`, `termos`, `conferir`, `achado`), `src/ai/codigo.ts` (ler/buscar/editar/conferir pela ponte `proj`), casos novos em `src/ai/tools.ts` (`projeto()` acha a pasta num card; `plantar()` põe card em lugar livre), cards `raiox` e `qa` em `canvas/AgentCards.tsx`; presets MCP Freefall e REA em `Conexoes.tsx`; roteiro em `docs/QA-AGENTE.md` |
| 0.21 | correções do QA: `cssPatch.ts` (`escolherRegra`, `semEstado`, `coresDoDegrade`), `rodar.cjs` (`diagnostico`, `MARCA` de falha lida por `terminal.cjs` → `term:fail`), Conector em `CanvasScreen.tsx` (`fioDown`, estado `fio`; `onConnectEnd` liga ao soltar sobre um card), `ChecklistNode` editável (`full: true`), `QuickMenu` com busca e recentes (`trama.criar.recentes`), `margemLivre()` no Enquadrar, `clearDemo` e `Space.tipo` no store, `src/data/atalho.ts`, busca em `Ajuda.tsx` |
| 0.22 | espaço de dev pronto: `projectBoard.ts` (`portaDoProjeto`, elementos `interface` e `raio_x` no `workspaceTemplate`), tipo `interface` → nó `embed` em `tools.ts` (`KIND_IN`, `dataFrom`), herança de `root` em `makeNode`, `verInterface` atualiza a porta |
| 0.23 | menu Mais ferramentas (publicada na 0.24.0): `Toolbar` em `Chrome.tsx` (`estreita` < 1340 px, `itensMais`, `.tb-menu`), regras de largura no fim de `flow18.css` |
| 0.23 | manual em HTML e importação (publicada na 0.24.0): `manualHtml.ts` (`higienizar`, `validarPacote`, `paginaHtml`, `lerArquivo`), `cofreArquivo.ts` (`cifrar`/`decifrar`), `TrocaEspaco.tsx` (`montarPacote`, `importarEspaco`, `SenhaImportar`), `importSpace(space, board, sub)` |
| 0.24 | peças de construção e cena viva (publicada na 0.24.0): `scene.ts` (`kitDims`, `desmontar`, `KIT_MATS`, campos `w/h/d/y/inc/mat`), `three/props.ts` (construtores `parede`, `piso`, `telhado`…), `three/scene.ts` (`belts`, `movers`); equipe: `Perfil.tsx`, `data/perfil.ts`, `Person.cargo/sobre/tags/canal`, `CardData.tasks`; `archiveSpace` e `Space.arquivado`; `Transferencias.tsx` (`acompanhar`); Guia redesenhado no fim de `flow18.css` |
| 0.25 | Rede (publicada na 0.25.0): `src/graph/rede.ts` (`montarRede`, `criarSim`, `passo`, `vizinhos`), `canvas/Rede.tsx`, `View = 'rede'`; aparência: `settings.puro`, `settings.pontos`, `components/Fundo.tsx`, `data-tom`/`data-pontos` no `<html>`; cena ao vivo: `SceneData.vivo`, `CenaNode` (`VIVAS_MAX`); perfil reposicionado com `ResizeObserver`; barras de rolagem globais no fim de `flow18.css` |
| 0.26 | Publicada na 0.26.0: estoque na cena (`data/estoque.ts`: `valorDaFonte`, `comEstoque`; `nivelEstoque`, `FonteEstoque` em `data/scene.ts`; `pilha` em `three/props.ts`; `CenaComFonte` em `CenaNode.tsx`); `Space.reservado`, `podeVer`, `useEspacosVisiveis` em `data/account.ts`; `Gestor` em `Pessoas.tsx`; carimbo `ed: { por, em }` em `CanvasScreen.update` e `Editado` em `SelectionBar.tsx`; elo `mencao` e `RedeGuardada`/`posicoes`/`Sim.fixo` em `graph/rede.ts`; `.zoom-bar` acima do minimapa |
| 0.27 | Publicada na 0.27.0 (achados do QA): `agents.cjs` trata `is_error`; `terminal.cjs` confere `rodar.detect` antes de abrir e usa `rodar.SUBIU` para limpar a falha (`term:fail` com segundo argumento); `TAMANHO` e `d.auto` em `DevLive.tsx`; `rodarAgora` em `EmbedNode.tsx`; terminal selecionado recebe a digitação (`CanvasScreen` atalhos); `createFromMenu` anda a tela |
| 0.28 | Publicada na 0.28.0: `rodar.portaAberta` e vigia de porta em `terminal.cjs` (`term:server`, `onServer`); `.emb-shield` não cobre `.emb-wait`; `acompanhando: true` em `projectBoard.ts` lido por `devFromSpec` |
| 0.29 | Publicada na 0.29.0: `electron/sessoes.cjs` (`listar`, `ler`, `comando`; IPC `sessoes:list`/`sessoes:read`), `canvas/AgentesCard.tsx`, `agentesInfo.tsx`, DevKind `agentes`; `terminal.cjs`: `linhaAgente` (retomar/modelo/esforço), `term:rerun`; `devmap.cjs`: `tipoMudanca`; `browser.cjs`: página de servidor parado; `projeto.cjs`: `gerenciador`/`faltaGerenciador` |
| 0.30 | Publicada na 0.30.0: `src/three/ambiente.ts` (`criarAmbiente(scene, d, pecas, luz, centro, R, bounds, px)` devolve `{ tick, dispose }`; `T_FOTO`), chamado em `renderSceneImage` e no `rebuild` do visualizador depois de `stage().fit`; `SceneData.ceu/contato/particulas`, listas `CEUS` e `PARTICULAS`, `normScene` descarta valor estranho; `sceneKey` do estúdio e a chave da foto do card incluem os três campos. |
| 0.31 | Publicada na 0.31.0 (PR 2 do QA): `terminal.cjs` `linhaComAviso(aviso, cmd, ps)` e `aviso` em `term:start`/`term:attach` (`TermState.aviso`); `sessoes.cjs` `semTags`, `primeiraDo`, `primeiraAntigravity`, `meta.subagente`; `Ajuda.tsx` `ORDEM`; card Comandos com título e cor de aviso em `projectBoard.ts`. |
| 0.33 | Publicada (0.33.0): identidade visual do trama (tokens coral/tinta em `tokens.css`, `marca.css`, `TramaLogo.tsx`, `Abertura.tsx`, entrada como palco), `--accent-fg` para texto sobre o acento, cores por espaço (`src/data/cores.ts`, `Space.cores`, `useCoresDoEspaco`), miniatura real (`MiniBoard.tsx`), app instalado começa sem exemplos. Blindagem: `build.electronFuses`, CSP no build, recusa de inspeção no empacotado, `--verificar-inicio` e `tests/blindagem-app.mjs` no CI do Windows (runAsNode fica ligado por causa do MCP). Login da empresa: `electron/sso.cjs` (OIDC+PKCE no navegador, porta local 127.0.0.1, nenhum token salvo; config em `login-empresa.json`, segredo do Google em `chaves.bin`). Rede: `electron/rede.cjs` (`fetchRede` em todos os conectores; tokens do Access só no host exato e em https). Sessões dos agentes: `src/data/agentesFluxo.ts` (repo do remoto, ramo de trabalho, rotas de amostra, telas da sessão) e evento `trama:recarregar` (EmbedNode escuta; `EmbedData.sessao/tela`). Regra: escrever sempre **trama** em minúsculo; coral só onde importa; o pulo do ponto só no logo. |
| 0.35 | Publicada (0.35.0): novelos. `src/data/novelos.ts` (`MARCA_BOT`, `OFICIOS`, `PODERES`, `aplicarPoderes`, `guiaDe`, `decidir`, `registrar`, `desfazer`, `normNovelo`; avatar com `PELO_COR`, bicho, forma, textura, barriga), `src/ai/novelos.ts` (execução com trava e prévia), `electron/agents.cjs` + `electron/mcp-stdio.cjs` (assinatura e canal MCP com token), `src/three/pelucia.ts` (pelúcia 3D em cascas, um renderizador compartilhado, `montarPelucia`), `src/components/CriarNovelo.tsx`, `NoveloAvatar.tsx`, `NoveloUI.tsx`, `src/screens/Novelos.tsx`, `canvas/NoveloNode.tsx`, `PreviaNovelos.tsx`. Cores do pelo são fixas e vivas (exceção à paleta, a pedido). Fase 2 na 0.36 (equipe, Fiscal revisor); Plantonista pendente. Testes: `tests/novelos-dados-0.35.mjs`, `tests/novelos-tela-0.35.mjs`. |
| 0.36 | Publicada (0.36.0): novelos em equipe. `src/data/novelos.ts` (`podeDelegar`, `contratoDelegado`, `MAX_CADEIA`, `normPlano`, `marcarPlano`, `itensDoRegistro`, `pedidoDoFiscal`, `lerParecer`, `equipeParaIA`, `ficha` com passou/recebeu/conferiu/pareceres; risco `equipe`), `src/ai/novelos.ts` (`delegar`, `revisar`, cascatas de aprovar/desfazer/parar), `electron/tools.cjs` (`TOOLS_NOVELO`), `CriarNovelo.tsx` (equipe e revisor), `NoveloNode.tsx` (plano, equipe, parecer), `PreviaNovelos.tsx` (uma barra por entrega). Testes: `tests/novelos-equipe-0.36.mjs`, `tests/novelos-equipe-tela-0.36.mjs`. |
| 0.36.1 | Publicada (0.36.1): falha da placa de vídeo na pelúcia 3D deixava o app em branco. `src/three/pelucia.ts` (`desligar`, `aoDesligar`, desenho de teste, contexto perdido), `NoveloAvatar.tsx` (troca para SVG), `src/components/Protecao.tsx` (rede de proteção nas rotas do `App.tsx`). Teste: `tests/pelucia-falha-0.36.mjs`. |
| 0.41 (pelúcia) | Sai na 0.41.1: kit do app, parte B. `src/three/pelo.ts` (texturas, shader, `peludo`, olhos de vidro, luzes e o palco único com `abrirPalco`, `desenharQuadros`, `quandoDesligar`; usado por `guarda.ts` e `pelucia.ts`), `src/three/pelucia.ts` (classe `Pelucia`, laço com `qual`, `folga` e `cansado`; parado, cada imagem fica em `guardadas`, até `TETO` pontos, e não é desenhada de novo; `montarPelucia`, `temPelucia` e `aoDesligar` iguais), `src/three/objetos.ts` (`montarObjeto` pelo `acessorio`), `src/data/peloNovelo.ts` (`TONS`, `alturaDoPelo`, `movimentoDe`, `camadasDe`, `corDoObjeto`), `NoveloAvatarSvg` refeito com as mesmas cores. `Avatar.topete` fica no tipo e é ignorado. Testes: `tests/pelucia-dados-0.41.mjs` e `tests/pelucia-guardada-0.43.mjs`. |
| 0.37 | Publicada: processos montados e Plantonista. `src/data/processos.ts` (`PADROES`, `rascunhoDoTexto`, `normRascunho`, `pedidoParaIA`, `lerRespostaIA`, `montarRascunho`, `guardarMontado`, `rascunhoDoPipe`, `editarPipe`), `src/ai/processos.ts` (IA sem ferramentas), `src/components/MontarProcessos.tsx` (`CartaoProcesso`, `MontarProcessos`), `canvas/EditarProcesso.tsx`, `PipeNode.tsx` (nome só na 1ª fase, item Editar processo), `fasesDoPipe` topológica, `src/data/plantao.ts` + `src/ai/plantao.ts` (ronda só de leitura, `usePlantao` no App, `Aviso.rota`). `src/data/estilosCard.ts` (`ESTILOS_CARD`, `normEstiloCard`; CSS em `styles/estilos-card.css` para `.xcard` e `.ppc`, `components/EstilosCard.tsx` com a grade, `PipeData.estilo`). Testes: `tests/processos-*-0.37.mjs`, `tests/plantao-*-0.37.mjs`, `tests/estilos-card-*-0.37.mjs`, `tests/estilos-pipe-tela-0.37.mjs`, `tests/estilos-nota-tela-0.37.mjs` (nota: `NoteData.accent`). |
| 0.41 | Sai na 0.41.1: kit de planos (`docs/PLANOS.md`: `src/data/planos.ts`, `travas.ts`, `pagamento.ts`, `src/components/plano/`, `src/three/guarda.ts`) com a cobrança desligada (`COBRANCA_LIGADA=false`, plano padrão `trama`); licença offline (`src/data/licenca.ts`, `scripts/licenca.mjs`); `exigirPlano`/`exigirEspaco` em `src/ai/tools.ts`. Pelúcia: `src/three/pelo.ts` é a base comum (fios, mechas, shader com `CACHO` e `BARRIGA` por define, `peludo`, `olhoDeVidro`, `estudio`); `pelucia.ts` monta o novelo (`moldar` por forma, `tons` por cor, `acessorio`, gestos com uma vez só no app em `vezDe`, `nivelDe(tam)`, formas compartilhadas em `formas`); qualidade cai sozinha e, sem placa de vídeo, `desligar` troca para `NoveloAvatarSvg`. Testes: `planos-dados`, `plano-tela`, `plano-app` e `pelucia` 0.41. Fase 0 da orquestração: `electron/tools-novelo.cjs` (`ferramentasDoNovelo`, `sistemaNovelo`, `verCampos`, `CAMPOS_DE`), `src/data/atalhos.ts` (`traduzir` roda em `chamar` antes de `tocaNovelo` e `decidir`), `src/data/recorte.ts` (`recortar`; `runTool` tem `op.cabe`), `relatorioCurto`, `Trabalho.gasto` (`src/data/gasto.ts`, `electron/gasto.cjs`). Chat e MCP do Claude Desktop continuam com `TOOLS` e `CHAT_SYSTEM` completos. Testes: `novelos-leve`, `novelos-leve-tela`, `novelos-leve-app` 0.41. **Motor da orquestração** (fases 1 a 5): mutirão = `Trabalho` raiz com `mutirao` e tarefas como filhos. Regras puras em `src/data/mutirao.ts` (`planoDe`, `prontas`, `terminou`, `conferirTarefa`), coordenador com portas em `src/ai/mutiraoMotor.ts` (testável no node), portas reais em `src/ai/mutirao.ts` (`chamarMutirao`, `usarReceita`, `guardarReceita`), `src/data/receitas.ts`, `src/data/rituais.ts` + `src/ai/rituais.ts` (`passarRituais`, `useRituaisLigados`), `src/data/reabrir.ts`. O registro de cada novelo é feito em `aoGravar`, no ponto de gravação de `runTool` (nunca comparando antes e depois); `regTudo` na raiz guarda a mudança somada e é por ele que se desfaz. **Toda gravação nova em `src/ai/tools.ts` precisa passar por `save(chave, quadro, op.aoGravar)`**, senão não dá para desfazer. Em `agents.cjs`, novelo que termina com erro ou código diferente de zero é falha, mesmo com texto. Testes: `mutirao-*-0.42` (apoio em `tests/util-mutirao.mjs`). **Telas do mutirão**: card `mutirao` do quadro em `src/screens/canvas/MutiraoNode.tsx`, peças em `src/components/tear/` (`Palco` é o desenho dos fios, `Ficha` a tarefa aberta, `Decisao` o que espera a pessoa, `FiosNoQuadro` os fios até os elementos que cada um mexeu) e as contas puras em `src/data/tearMutirao.ts` (nada de cálculo dentro do componente). **Avisos de aprovação**: um só lugar, embaixo e no centro (`IlhaNovelo.tsx`); `src/components/agentes/aVista.ts` registra o que já está à mostra na tela (`useMostra`, `useQuadroAberto`), e a pílula some quando o próprio card já mostra a decisão. O registro é feito em `useLayoutEffect`, de propósito: com `useEffect` a tela é pintada antes, o aviso ainda não sabe do card e pisca (`tests/aviso-nao-pisca-0.43.mjs`, com o processador 6 vezes mais lento). O texto da faixa sai de `src/data/faixa.ts`. **O que um novelo pede para fazer, em palavras**: `src/data/pedido.ts` (`emPalavras`), usado pela pergunta, pela faixa e por Novelos; ferramenta nova que grava algo precisa entrar ali (teste `pedido-dados`). **Novelos andando**: `src/data/passeio.ts` (regras puras: `quemAnda`, `destino`, `assento`, `recorte`, `arrumaFalas`), `src/data/ramos.ts` (o que um tema recolhido esconde, também para o quadro), `src/components/passeio/` (`cena.ts` lê a tela, `ator.ts` é o laço único que pensa a cada 120 ms, mede e desenha direto no elemento; `loja.ts` diz quem saiu de casa). O destino vem de `Passo.alvo`, que `runTool` devolve em cada ferramenta: **ferramenta nova que lê ou muda elementos precisa devolver `alvo`** (leitura) ou gravar por `save(…, op.aoGravar)` (gravação, o alvo sai sozinho). Quem desenha um novelo parado marca o lugar com `data-casa`/`data-mini-de`/`data-aviso-de` e usa `useVago`; o aviso diz de que trabalho fala em `data-aviso-do`. Painel novo que cobre um lado do quadro entra em `PAINEIS` (`cena.ts`). A camada do passeio fica fora do `.canvas-root`, que é um contexto de empilhamento próprio: por isso `tapado()` confere se há janela por cima. Testes: `passeio-*-0.42` (apoio em `tests/util-passeio.mjs`: `diretor` solta cada volta da IA simulada na hora certa, sem depender do relógio). O quadro aberto grava com 400 ms de atraso: quem lê ou muda um quadro por fora da tela chama antes `gravarAbertos()` (`src/ai/live.ts`), senão desfaz o que a pessoa acabou de fazer. Tarefa parada pela pessoa não é erro: `PARADA_POR_VOCE` e `foiParada` em `src/data/mutirao.ts`. Testes das telas: `mutirao-tela-0.42`, `tear-dados-0.42` (apoio em `tests/util-quadro.mjs`). |
| 0.38 | Publicada: `src/data/abasNovelo.ts` (abas do card do novelo: linha, navegador, equipe, tempo, trava, só com dados reais; o card cresce com `rf.updateNode`), `src/data/modelosIA.ts` + `components/EscolhaModelo.tsx` (`Novelo.modelo`, `modeloPara`, `--model`/`-m` em `electron/agents.cjs`), `src/data/avisosConversa.ts` (carência, impressões, `lidosNoServico`), trava de passkey sem clique em `electron/identity-preload.cjs`. Removidos `PainelNovelos.tsx` e `demo/novelosExemplo.ts`. Kit da marca: `src/data/voz.ts`, `components/MarcaMotion.tsx`, `styles/marca-estados.css`, `Notice.tsx` com tom; guia em `docs/VOZ.md`. Testes: `tests/*-0.38.mjs`. |
| 0.41 | Sai na 0.41.1: Frota. Motor em `electron/frota.cjs` (`criarFrota`: criar, sinal, responder, mandar, continuar, juntar, descartar; fatos em `DATA/frota.json`, cópias em `DATA/frota/<projeto>/<id>`, servidor de sinais em 127.0.0.1 com token por tarefa) e `electron/frota-sinal.cjs` (gancho do Codex); `terminal.cjs` `fecharEm(pasta)` e `mexeu`; ponte `desktop.frota`. Regras puras: `src/data/frota.ts` (`situacao`, `travada`), `frotaTeia.ts`, `frotaFios.ts`, `frotaDentro.ts`, `frotaAbertos.ts`, `frotaEspaco.ts` (o que cabe ao lado da conversa com a IA; quem mede é `useCoberto.ts` e quem move a câmera, `useCamera.ts`), `frotaPulso.ts`, `frotaIA.ts`; estado em `frotaStore.ts`. Raiz `frota:<id>` nos cards de código aponta para a cópia do agente. Tela `src/screens/Frota.tsx` (`?dentro=t:<id>` ou `p:<pasta>`), peças em `src/components/frota/`, carregamento `CarregandoTrama`; card `frota` em `DEV_KINDS` (`FrotaCard.tsx`), ligação acesa em `edges.tsx` com `usePulsos`. A IA nunca começa, permite, junta ou descarta. Testes: `tests/frota-*-0.41.*` (agente de mentira em `tests/apoio/`). |
| 0.41 (agentes) | Sai na 0.41.1: cinco agentes na Frota. `electron/frota-agentes.cjs` (`AGENTES`: claude, codex, cursor, antigravity, copilot; cada um com `preparar`, `argumentos`, `ler`, `resposta`, `estado`), `frota-sinal.cjs` serve a todos; `frota-juntar.cjs` e `frota-arquivo.cjs` cuidam da junção e da leitura da cópia. `passar(id, agente, texto)` troca o agente da tarefa na mesma cópia, com um recado escrito do que já foi feito; `src/data/agentesFrota.ts`, `quemFaz.ts` (`trama-frota-agente`) e `components/frota/QuemFaz.tsx` escolhem quem faz. Conversa da tarefa: `electron/frota-conversa.cjs` (`DATA/frota-conversas/<id>.jsonl`, uma linha por fala, até 300 na tela), `src/data/frotaConversa.ts`, `ConversaTarefa.tsx`. Permissão por projeto: `DATA/frota-liberados.json` (`raiz`, `cmd`, e a impressão, arquivo por arquivo, do que diz o que o comando roda: todo `package.json`, `Makefile`, Gradle e parecidos, em `MANDAM`), `SemPerguntar.tsx`; só entra comando simples de `podeSempre`, uma lista curta e exata (`build:publish`, `--prefix` e `VAR=` ficam fora). O que o agente escreveu em pasta que o Git ignora fica em `escritos`, e a cópia não sai sem avisar. Os achados da revisão do motor viraram `tests/frota-revisao-0.41.cjs`. Não existe modo que nunca pergunta, por decisão do dono. Texto por salvar trava o Juntar (`porSalvar.ts`); rascunhos em `rascunhos.ts`; teclas em pilha em `teclado.ts`. Três regras que a segunda revisão pediu: um caminho só conta como "aqui dentro" quando o sistema e o nome levam ao mesmo lugar (`cai`, `soLe`); quem muda o índice do Git de uma cópia passa pela fila `noIndice`; e a resposta de um pedido vale só para aquele pedido (`pid`, pasta e ajudante contam; o fim de um comando também só responde o pedido do mesmo `agent_id`). O Claude Code encerra a própria vez com ajudantes no meio do trabalho (`background_tasks` no aviso de fim): isso vira o aviso `Ajudantes`, a tarefa segue em `trabalhando` e a conversa ganha uma fala com `fim: 'segue'`; `Acordou` é o programa voltando sozinho. `contarAjudantes` guarda quem está no fundo: o Esc derruba só quem está na frente. `tests/frota-olhar-0.41.cjs`, `frota-juntar-0.41.cjs` e `frota-fila-0.41.cjs` conferem cada uma. |
| 0.41 (agentes em dia) | Sai na 0.41.1: aviso de versão nova. `electron/versoes.cjs` (acha o canal de instalação pela tabela de `programas.cjs`: instalador oficial, npm ou Homebrew; sem canal conhecido, fica calado), consulta diária à fonte oficial (só GET, 8 s de limite; na dúvida, silêncio), `src/data/versoes.ts` (regras puras), `versoesStore.ts`, `AgentesEmDia.tsx`, `styles/agentes-em-dia.css`. Atualiza um por vez, e só depois do clique. O agente que está numa tarefa ou num terminal espera. `TRAMA_FONTES=oficiais` liga as fontes fora do app instalado. Testes: `tests/versoes-0.41.cjs`, `versoes-dados-0.41.mjs`, `versoes-tela-0.41.mjs [caso]`, `versoes-app-0.41.mjs`. |
| 0.41 (por dentro) | Sai na 0.41.1: tela, API e dado dentro do "Ver por dentro" do projeto, na Frota (uma tela só, por decisão do dono). **O leitor**: `electron/sistema/leitor.cjs` (`ler(base, { antes, avisa, parou, maxArquivos })`; `antes` só aceita `HEAD` ou código de commit; `historia` usa `--first-parent`, porque um commit de dentro do ramo juntado tem o mesmo código da junção e diria que nada mudou), montado por `electron/sistema.cjs` e pelos leitores de cada linguagem em `electron/sistema/`. Uma chamada cujo destino não existe vira `lacuna` `sem-destino`, com `quem` faz e em que momento; na comparação, `mudou.semDestino` diz quem continua chamando o que saiu. É daí que sai a frase "ainda chama": pela ligação sozinha não dá para saber, porque ela some do mapa também quando a tela parou de chamar. **A ponte**: `electron/pordentro.cjs`, num processo por leitura; canais `proj:sistema`, `proj:sistema-parar`, `proj:sistema-vigiar`, `proj:sistema-desvigiar`; avisos `proj:sistema-andou` e `proj:sistema-mexeu`. A pasta passa por `ensure` (`projeto.cjs`), que só aceita caminho inteiro. A cópia de um agente é `frota:<id>`: o caminho dela nunca chega à tela, a comparação é sempre com o ponto de onde ela saiu, e ela não é vigiada pelo disco: quem avisa é o motor da Frota. **Ao vivo**: `electron/sistema/vigia.cjs` (pastas e o diário do Git) e `src/components/pordentro/leituras.ts` (`AO_VIVO`: espera assentar, no máximo uma leitura por vez, descanso proporcional ao tempo da última). **As contas**: `src/data/porDentro.ts` (`indice`, `mapa`, `cenas`, `paradas`, `novidades`, `conferir`), `frotaPorDentro.ts` (o endereço `dentro=p:<pasta>&ver=mapa,dados,mudou&lente=&foco=&cena=&desde=`, quem mexe em cada peça, o pedido com o lugar embaixo: a primeira linha é da pessoa, porque dá nome à tarefa) e `components/pordentro/planta.ts` (onde cada linha passa; nome nenhum é cortado, a folha cresce para o lado). **As telas**: `components/frota/ProjetoPorDentro.tsx`, `TopoDentro.tsx`, `lido.ts`; `components/pordentro/`; `styles/por-dentro.css` (`pd-`) e `frota-por-dentro.css`. Na web, `src/data/porDentroExemplo.json`, gerado por `tests/apoio/loja.cjs --grava`. Cuidados: a altura da caixa de comando é refeita no mesmo instante em que a conversa abre ou fecha (`useAltura`), porque a câmera conta com ela; faixas de largura em `@container` não se sobrepõem. Testes: `tests/por-dentro-*-0.43.*`; o vigia, o leitor e o app na tela rodam também num Windows de verdade, a cada envio (`.github/workflows/testes-windows.yml`, que guarda as fotos em `fotos-windows` e não publica nada). |
| 0.41 (abertura) | Sai na 0.41.1: primeira abertura e projeto novo. Pergunta "O que você quer fazer primeiro?" em `Boasvindas.tsx` (regras em `src/data/boasvindas.ts`, `CaminhoBV`). `src/screens/Preparo.tsx` (agentes, ferramentas, projeto), `src/data/preparo.ts` e `preparoStore.ts`, `electron/preparo.cjs` (instalar e entrar em cada conta), `programas.cjs` (o que existe no computador), `comecar.cjs` (clonar, criar, abrir, vários repositórios, agente solto; só https e ssh, senha no endereço é recusada). Ferramentas: `src/data/ferramentas.ts` e `ferramentasStore.ts`, `FerramentaIcone.tsx`, `AgenteIcone.tsx` (logos de verdade), `Tear.tsx` + `tear.ts`, `LigarFerramenta.tsx`, `electron/conferir-chave.cjs` (a chave é conferida antes de aparecer como conectada). Conversas: largura em `painelConversas.ts`; o navegador avisa quando o Google recusa (`#recusa` em `browser.html`). No Windows, quem veio pelo npm é um `.cmd`: abre só por `lancar` (app; passar as opções do terceiro item) ou `paraTerminal` (terminal), de `electron/caminhos.cjs`, e `tests/windows-abrir-0.41.cjs` confere. |
| 0.41 (planos) | Sai na 0.41.1: kit do app e tramapify. dev. `src/data/planos.ts` (`temAcesso`, `comPlano`, `livre`: nada trava enquanto `COBRANCA_LIGADA`, em `pagamento.ts`, for falso), `travas.ts`, `src/components/plano/` (`CarregandoTrama`, `BotaoCarregando`, `SeloPlano`, `TelaBloqueada`), `src/three/guarda.ts`. Plano dev: `src/data/planoDev.ts` (`PRONTO_DEV` só aceita item com tópico na Ajuda; `EM_CONSTRUCAO`), `PlanoDev.tsx`, `iconesDev.ts`, `LogoDev.tsx`, `tramapify-dev.css`. Tudo que é de desenvolvimento pertence a ele. O bloqueio é só visual: quem confirma pagamento é um servidor, que ainda não existe. |
| 0.41 (criar) | Sai na 0.41.1: menu Criar aqui (`src/data/criar.ts` é a fonte única das opções, `MenuCriar.tsx`, `MiniCard.tsx`, `public/criar/`, tecla `/`) e Jeitos de trabalhar (`src/data/jeitos.ts`, `jeitosFatos.ts`, `Jeitos.tsx`; endereços `/?novo=1`, `/frota?nova=1` e `/ajuda#jeito-<id>`). |
| 0.40 | Publicada (0.40.0): leveza. `onlyRenderVisibleElements` e `.z-longe` no `CanvasScreen.tsx`; `src/data/rolagemFase.ts` (`aplicarRolagem` só na exibição: `shownNodes` subtrai o deslocamento e esconde fora da janela, `handleNodesChange` e `pipeSoltou` somam de volta; `useRolagemFases` no `context.ts`; roda do mouse em `onWheelCapture`, botões `.pipe-rol` no `PipeNode.tsx`); `src/data/gravacao.ts` (`gravacaoAdiada` no persist, `state:saveNow` síncrono no fechar); `src/data/leveza.ts` (`modoLeveLigado`, `limiteAcordadas`, `quemFicaAcordada`) e `src/data/modoLeve.ts` (`useModoLeve`, classe `html.leve`, `trama-leve` no localStorage); vigia `memoria:alta` no `main.cjs`; Ajustes → Desempenho; `NoveloAvatar` em SVG no leve. Testes: `tests/*-0.40.mjs`. |
| 0.39 | Beta, publicada: conta nova (`dados.json` version 2, `state:zerado`, `conta.id`, backup `antes-da-conta-nova-*`), `COM_EXEMPLOS` (exemplo só na web), `screens/canvas/semExemplos.ts` (modelos sem dados inventados no desktop), `electron/caminhos.cjs` (PATH do registro, pastas conhecidas, apps, `programas.json`, `agents:escolher`), `components/Compartilhar.tsx` (compartilhar e avaliar), rotas com `React.lazy`. Testes: `tests/*-0.39.mjs`. |
| 0.34 | Publicada (0.34.0): `src/data/quadroHtml.ts` (`itensDoQuadro`, `secoesDoQuadro` — título com tamanho l/xl abre seção —, `limparSvg`, `paginaQuadro(p, cofre?)` com CSP por nonce e dados em `<script type="application/json">`; leitor expõe `window.__tq`), `canvas/quadroExport.ts` (`fotografarTelas` troca webviews por foto e desfaz; `montarQuadroHtml`), `extras.render` exportado com `medida` e estilo calculado inline nas formas SVG dos nós durante a captura. `ShareDialog` recebe `vivos` e `unselect`. Modelos `sw-central-ia` e `sw-financeiro` em `templatesSoftware.ts`. Pipes: `data/pipes.ts` (tipos `PipeData`/`PipeCardData`, `moverCard`, `termometro`, `cardsLigados` pula setas com `data.processo` e cria uma vez por `raiz`, `lugarLivre`, `processoDoCard`, `valorDe`/`formulaTxt`, `mencoes`; `CARD_W`/`CARD_H`/`TOPO`/`GAP`), `data/formula.ts` (tokens + analisador, sem eval; divisão por zero = vazio; circular lança erro). Nós `pipe` (dragHandle `.pipe-hd`) e `pipecard` (filho, `parentId` = fase; pai sempre antes no array). `CanvasActions.pipe(op)` com `mover`/`novo`/`fase`/`processo`/`pipe`/`props`; `pipeSoltou` em `onNodeDragStop` troca de fase ou encaixa o card na própria. Pop-up `PipeCardModal` aberto pelo evento `trama:pipecard`; ouvintes de Esc fixos (lêem `onClose` por ref). IA: tipo `fase_pipe` com `cards_pipe` e `card_pipe` (com `fase_pipe` = id/ref da fase); `pipeId` nunca vem do nome: fase criada nasce `PIPE_NOVO` e `buildElements` resolve (com `pipesPorNome`, só em `criar_elementos`, continua um pipe do quadro de mesmo nome; modelo inserido de novo é outro pipe); opções de mesmo nome se unem e os cards são remapeados; editar o nome do pipe renomeia todas as fases do `pipeId`. Arraste: `pipeSoltou(soltos, segurado)` move o grupo para a fase sob o card segurado numa passada (um desfazer só, o do início do arraste); card de outro pipe não troca de pipe arrastando. Copiar/duplicar levam os cards da fase e mantêm o pai; colar sem o pai usa a posição absoluta. Com o pop-up aberto, nenhuma tecla vale para o quadro. `hoje()` e prazos dos modelos usam a data local (`dataLocal`); fórmulas usam memo por avaliação. `Person.foto` (data URL JPEG validada por `fotoValida`). Regras por fase: `PipeData.regras` (`normRegras` até 30; "exigir" só ao entrar); `calcMover` devolve `bloqueio` (abre o card) ou aplica saída da origem e entrada no destino (também no pipe ligado) e junta `avisos` (`darAvisos` grava no registro e avisa se a pessoa sou eu). Janelas do pipe (`PipeJanela`, evento `trama:pipejanela`, `abrirJanela`): `regras`, `tabela`, `importar`; Esc fecha só a de cima (guarda `.ppm-pop, .ppm-mencao, .tcal-pop, .ppm:not(.ppj)`); campos dentro da janela não param o Esc (a moldura já para as outras teclas). Tabela: `data/pipesTabela.ts` (`linhasDoPipe`, `filtrar`, `ordenar` com vazios no fim, `somas`, `csvDoPipe` com BOM/CRLF e `'` antes de =+-@). Importar: `data/pipesImport.ts` (`lerCsv`, `detectarMapa`, `montarPipe` com `LIMITE_CARDS` 500 e fases finais no fim, `juntarNoPipe`, `tabelaDoNotion`); `PipeOp` `importar` monta abaixo de todo o conteúdo ou junta no pipe, um checkpoint. Calendário: `components/CampoData.tsx` (botão `.tcal`, pop-up por portal `.tcal-pop` z 2600; prefixo `tcal` porque `.cd` já existe); toast do quadro em z 1400 (acima das janelas, 1300). Menu da fase acima dos cards: `.react-flow__node-pipe:has(.pipe-opcoes)` z 2000. Camadas: `elevateNodesOnSelect={false}`; `onNodeDragStart` → `paraFrenteAoPegar`, `onNodeDragStop` → `empilharAoSoltar` (menor por cima do maior em que encosta, só quando há algo escondido; fundo `phase`/`lanes` e filhos fora; z ≥ 100000 é o editor expandido e fica fora da conta). Importação: `ordemDatas` por coluna (mês primeiro se algum segundo número > 12), datas impossíveis recusadas, `semFase` junta na fase de onde se importou; CSV exportado com `;` e vírgula decimal. `calcMover`, `cabe` e `darAvisos` ficam em `canvas/pipesMover.ts`, usados pelo quadro e pela IA (`editar_elementos` com `fase_pipe` move pelo `calcMover` e devolve `movidos`/`nao_movidos`; `criar_elementos` roda `aplicarRegras(...,'entrar')` em cada `card_pipe` e devolve `regras_rodaram`). Tabela grande: `LinhaTab` com `memo` (compara `l.dado`, fase, chave das props, dia), ações por ref, `PASSO` 100 linhas com Mostrar mais, só o texto da busca passa por `useDeferredValue` (cliques nos filtros valem na hora). Plano de equipe e dados: `docs/PLANO-EQUIPE.md`. |
| 0.32 | Publicada (0.32.0): mapa do sistema (`src/data/mapear.ts`: `perigoso`, `chaveTela`, `escolherLinks`, `explicar`, `guardarTela`, `ligarTelas`; `WebData.telas: TelaSis[]`, `WebData.sistema`; IPC `live:mapa`, `live:ir`, `live:arquivo`, `manual:pdf`; a foto inteira é feita rolando e costurando trechos), manual do sistema (`src/data/manualSistema.ts`: `htmlManual`, `docManual`), CRM vivo (`src/data/crm.ts`, nó `crm`, evento `trama:crm`), navegador dentro (`NavDentro.tsx`, `abrirLink`); `src/data/conferir.ts` (`avaliar`, `aplicar`, `aceitar`, `ignorar`, `resumoConf`; treino: `acaoDe`, `dentroDe`, `comecar`, `errou`, `avancar`, `fechar`, `passou`, `porPessoa`); `Hotspot.ref/chk/oculto/acao`, `WebTab.conf`, `WebData.treinos`, tipo `Treino`; leitor `page-reader.cjs` opção `conferir`; IPC `live:check` e `live:click` (este usa `sendInputEvent`); `LiveScreen.tsx` modo `treinar`, `conferir()` aplica o resultado sobre as abas atuais (a leitura é assíncrona); teste no Electron real com `_electron` do Playwright e `xvfb-run`. Boletim de atualização (`src/data/boletim.ts`: `compararTela`, `compararSistema`, `referencia`, `marcarFora`, `concluir`, `perguntas`, `nota`; `src/data/boletimHtml.ts`: `htmlBoletim`; `Boletim.tsx`; `WebData.base` = mapa de antes, `WebData.bol` = recado, pontos dispensados e textos reescritos, `TelaSis.fora` = tela que saiu; `live:ir` devolve `codigo` e aceita `{ recarregar }`; o levantamento completo recarrega a tela inicial e revisita pelo endereço as telas que o menu não alcançou). |
| 0.16 | marketing: gerador `src/data/marketing.ts` (metas por segmento, partes da estratégia), `MarketingWizard.tsx` no Novo espaço (`?modelo=mk-gerada-…`), modelos em `templatesMkt.ts`, widgets `funil`/`persona`/`calendario` em `nodes2.tsx`, checklist `full`, ferramenta de IA `montar_estrategia_marketing` |
| 0.12.1 | navegador confiável: identidade em `electron/identity.cjs` + `identity-preload.cjs`, pop-ups de OAuth, registro de navegador padrão em `build/installer.nsh`, botão Tornar padrão |

## 6. Como publicar uma versão

1. Subir a versão em `package.json` e `package-lock.json` e atualizar o README e o ROADMAP.
2. `npm run build` sem erros.
3. Commitar no `claude/trama-pro` com o autor
   `-c user.name="Cristian Areco" -c user.email="cristianareco-spec@users.noreply.github.com"`.
4. Fazer o fast-forward do `main` e enviar.
5. Enviar um commit vazio `Publicar X.Y.Z em Releases [release]`. O workflow vê `[release]`,
   monta o `.exe` no Windows e publica a tag `vX.Y.Z` com `latest.yml` e `.blockmap`, os arquivos
   que a atualização automática lê.
6. Conferir com `gh api repos/cristianareco-spec/workspace_flow/actions/runs` e
   `gh api repos/cristianareco-spec/workspace_flow/releases/tags/vX.Y.Z`.
7. Responder com os dois links.

Antes de commitar, apagar as pastas soltas `shots/`, `undefined/` e `release/`. O instalador não
tem assinatura digital: no SmartScreen, o usuário clica em "Mais informações" e depois em
"Executar assim mesmo".

Testes feitos até a 0.10:

- `tsc` + `vite build` sem erros.
- Scripts Playwright sobre `vite preview` nos temas claro e escuro: modelos, exportações, 3D, estúdio e IA.
- Teste do app Electron real com `xvfb-run` (estúdio, canvas e ferramentas da IA).

Desde a 0.11 os scripts ficam em `tests/` (`canvas-0.11.mjs`, `estruturas-0.12.mjs`, `horta-0.12.mjs`,
`guia-prints.mjs`, `guia-horta.mjs`; na 0.13 `cenas-0.13.mjs`, `dev-0.13.mjs`, `devmode-0.13.mjs`, `novo-espaco-0.13.mjs`; na 0.14 `devlive-0.14.mjs`; na 0.15 `modelos-0.15.mjs`, `entrar-0.15.mjs`, `foto-0.15.mjs`; na 0.16 `marketing-0.16.mjs`; na 0.17 `conversas-0.17.mjs`, `graficos-avisos-0.17.mjs`, `n8n-0.17.mjs`; na 0.18 `flow-0.18.mjs` e `crm-0.18.cjs` (CRM contra respostas falsas, em Node puro) (o conector do n8n foi testado contra um servidor falso com as rotas da API oficial); a ponte de avisos foi testada no Electron real com `xvfb-run`). O terminal real foi testado no Electron com `xvfb-run` e Playwright `_electron`. O 3D no Playwright precisa de
`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.

Frota (0.41): `node tests/apoio/motor-todos.cjs` roda todas as partes do motor, quatro por vez, em pouco mais de um minuto, e
mostra só o que falhou. A cada envio que mexe nela, `.github/workflows/frota-windows.yml` roda o motor e o app num Windows de
verdade. Lá, o Git troca o fim de linha sozinho, a mesma pasta pode ter dois nomes e uma pasta em uso não se apaga: teste novo
lê arquivos com `texto()` (`tests/apoio/motor-frota.cjs`) ou `ler()` (`tests/apoio/app-frota.mjs`).

## 7. O que falta (prioridade sugerida)

Detalhe completo em `docs/ROADMAP.md`.

1. **Referências de arquitetura pendentes:**
   - multi-andar, vigas e pilares, garagem no subsolo (ref. 12);
   - telhado em L ou cruzado como peça única (ref. 9);
   - transição animada esboço → renderizado (ref. 5);
   - anotações de zoneamento à mão (ref. 4);
   - imóveis semelhantes e galeria de fotos (ref. 1).
2. **0.13 Painéis no estilo das referências:** imagem ou 3D central com cards em volta, matriz de
   pontos, rosca, barras de progresso, previsão do tempo, abas Live/Dia/Semana/Mês/Ano, e modelos de
   estufa, usina solar, obra, logística e implantação.
3. **0.14 Mapear sistemas:**
   - colar um link e receber o site em várias abas explicadas;
   - login do usuário no navegador, com rota e próximas páginas;
   - explicar como uma IA, API ou automação funciona.
4. **0.15 Conta, equipe e proteção:**
   - contas, compartilhamento com a equipe num servidor, planos Pro e Equipe, pagamento;
   - núcleo open source;
   - ofuscação, instalador assinado e verificação de integridade.
5. **Itens que dependem da pesquisa do dono** (`docs/pesquisa.html`):
   - modelos GLB e materiais PBR com licença livre (qualidade de foto, bateria);
   - preços reais por região (SINAPI, fornecedores).

## 8. Como começar na outra conta

1. Abrir o repositório numa sessão do Claude Code (claude.ai/code) com acesso ao GitHub
   `cristianareco-spec/workspace_flow`.
2. Pedir: "Leia docs/CONTEXTO.md, docs/ROADMAP.md e README.md e continue o Trama a partir da 0.14".
3. O branch de trabalho é `claude/trama-pro`; o `main` tem tudo o que já foi publicado.
   (Algumas sessões só podem enviar para um branch próprio, como `claude/busy-gates-4tnh20`; nesse caso,
   pedir ao dono antes de levar ao `main`.)
4. Toda função nova ou alterada ganha um tópico no Guia de uso (`src/docs/guia.ts`) com print em `public/guia/`.

## Skills do Claude Code neste repositório

- `.claude/skills/antialgorithm/` (terceiros, MIT, origem em `ORIGEM.txt`): método para fugir da primeira ideia, a mais comum, em escolhas criativas (ideias de produto, nomes, textos, visual). Só instruções e scripts locais em Python, sem rede. Não entra no instalador (`build.files` leva só `dist`, `electron` e `package.json`).
