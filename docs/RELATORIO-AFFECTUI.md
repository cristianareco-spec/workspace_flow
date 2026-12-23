# Relatório: referências AffectUI e EvilCharts no Trama (0.37)

Ramo `claude/affectui-integracao`, aberto em um PR para `main` (o link está no PR e no fim deste arquivo). Nada foi publicado nem juntado.
O ramo já traz junto a parte 0.37 da sessão "Ajustes de cards e integrações" (`claude/busy-gates-4tnh20` até `e3a8ade`).

## Licenças (conferidas antes de começar)

| Fonte | Licença | Como entrou |
|---|---|---|
| affectUI, biblioteca base (github flohoeller/affectui) | MIT | `comment-thread`, `skeleton`, `shimmer-loader` e `notification-stack` estão no repositório: foram **adaptados**, com o aviso em `THIRD_PARTY_NOTICES.md`. |
| affectUI, componentes `agent-*`, `decision-*`, `approval-gates`, `blocked-on-you`, `comments-panel`, `commit-trail`, `computer-use`, tela de boas-vindas, gradient floor | Pro: o código não está no repositório | **Recriados** com código nosso a partir do comportamento visto no site. Nenhuma linha foi copiada. |
| EvilCharts (github legions-developer/evilcharts) | MIT | **Recriado** em SVG próprio, sem Recharts (pedido de não trazer pacote pesado). O aviso também está em `THIRD_PARTY_NOTICES.md`. |

Regras seguidas em tudo:
- texto em pt-BR simples;
- ícones Lucide do mapa `src/components/icons.ts`;
- cores só por tokens do tema, claro e escuro (`docs/affectui/painel-novelos-escuro.png`);
- `prefers-reduced-motion` respeitado;
- nenhum pacote novo.

## Tabela das referências

Legenda de status: **feito** = integrado e verificado. **Parcial** = integrado, com o limite dito na coluna.

O exemplo do painel dos Novelos é a equipe fictícia Bolota, Pena, Faro, Lupa e Vassoura. Ele aparece marcado "Exemplo" enquanto não há nenhum trabalho de verdade.

| Referência | Onde ficou (caminho de cliques) | Arquivos principais | Foto | Status |
|---|---|---|---|---|
| agent-activity-log (linha do tempo dos novelos) | Menu → **Novelos** → seção **Acompanhar** → aba **Linha do tempo**. Mostra eventos por fase (Plano / Trabalho / Conferência / Entrega), cada ajudante em uma raia e as perguntas com Deixar / Agora não. | `components/agentes/LinhaDoTempo.tsx`, `data/painelNovelos.ts` (`linhaDoTempo`, `emGrupos`) | `affectui/agent-activity-log.png` | feito |
| agent-handoff | Acompanhar → aba **Equipe** → bloco **Repasses**: o que foi junto em cada passagem e o que ficou pelo caminho. | `Equipe.tsx` (`Repasses`), `painelNovelos.ts` (`repasses`) | `affectui/agent-handoff.png` | feito |
| agent-tree | Equipe → **Quem passou para quem**: árvore com tokens próprios e do ramo; o clique abre o trabalho na linha do tempo. | `Equipe.tsx` (`ArvoreTrabalho`), `arvore` | `affectui/agent-tree.png` | feito |
| agent-crew | Equipe → **Frota** → clique em um chefe: o chefe, a equipe e o revisor com "Agora:", contexto e ferramentas. | `Equipe.tsx` (`Tripulacao`) | `affectui/agent-crew.png` | feito |
| agent-fleet | Equipe → **Frota**: um cartão por chefe com quantos rodam e quantos esperam você. | `Equipe.tsx` (`Frota`) | `affectui/agent-fleet.png` | feito |
| agent-org-chart | Equipe → **Organograma**: você no topo, chefes, equipes e o Fiscal. | `Equipe.tsx` (`Organograma`), `organograma` | `affectui/agent-org-chart.png` | feito |
| agent-loop | Acompanhar → aba **Fluxo** → **Voltas**: plano, trabalho, Fiscal e você; cada volta do Fiscal ("AJUSTAR") vira um arco. | `Tempo.tsx` (`Voltas`), `voltas` | `affectui/agent-loop.png` | feito |
| agent-branches | (1) Fluxo → **Ramos**: os ajudantes saem do principal e voltam. (2) No quadro, card **Sessões dos agentes** → coluna da direita → aba **Commits** → **Ramos**: os ramos do git, cada um com a sua cor. | `Tempo.tsx` (`Ramos`); `CommitsSessao.tsx`, `data/commits.ts` | `affectui/agent-branches-novelos.png`, `affectui/agent-branches.png` | feito |
| agent-state-machine | Fluxo → **Estados**: rodando / esperando / revisão / aprovado…, com o estado do trabalho escolhido aceso e as transições contadas. | `Tempo.tsx` (`MaquinaEstados`), `transicoes` | `affectui/agent-state-machine.png` | feito |
| agent-workbench | Fluxo → **Bancada de {novelo}**: contexto, ferramentas e o que ele está mexendo agora. | `Equipe.tsx` (`Bancada`) | `affectui/agent-workbench.png` | feito |
| agent-task-queue | Acompanhar → Linha do tempo → bloco **Fila**: o que está sendo feito e o que vem depois. Dá para reordenar o plano, e a ordem é gravada. | `Tempo.tsx` (`FilaNovelo`), `fila`, `reordenarPlano` | `affectui/agent-task-queue.png` | feito |
| agent-time-split | Acompanhar → aba **Tempo** → divisão trabalhando / ferramentas / esperando você / parado, da equipe toda e do chefe. | `Tempo.tsx` (`DivisaoTempo`), `divisaoTempo` | `affectui/agent-time-split.png` | feito |
| trace-waterfall | Tempo → **Cascata do trabalho**: cada passo e cada ajudante em uma barra, com o mais lento marcado. | `Tempo.tsx` (`Cascata`), `cascata` | `affectui/trace-waterfall.png` | feito |
| blocked-on-you | Tempo → **Esperando você**: há quanto tempo cada novelo está parado esperando uma resposta sua. | `Aprovacoes.tsx` (`EsperandoVoce`), `esperas` | `affectui/blocked-on-you.png` | feito |
| approval-gates | Topo do Acompanhar → **Esperando você**: a pilha de pedidos com Deixar / Não deixar e Aprovar / Desfazer tudo / Ver no quadro, mais "Já decididos". | `Aprovacoes.tsx` (`PilhaAprovacoes`) | `affectui/approval-gates.png` | feito |
| decision-tree | Acompanhar → aba **Decisões** → **Decisão aberta**: o caminho da regra até a pergunta, com os botões. | `Aprovacoes.tsx` (`ArvoreDecisao`), `arvoreDecisao` | `affectui/decision-tree.png` | feito |
| decision-table | Decisões → **Tabela da trava**: as 18 regras na ordem do `decidir`, e dá para testar uma ação. Um teste exaustivo garante que a tabela responde igual ao motor. | `Tempo.tsx` (`TabelaDecisao`), `REGRAS_TRAVA`, `checarNaTabela` | `affectui/decision-table.png` | feito |
| decision-pipeline | Linha do tempo → **Caminho do pedido**: Pedido → Plano → Trava → Mudanças → Fiscal → Você. | `Tempo.tsx` (`CadeiaPedido`), `cadeiaDoPedido` | `affectui/decision-pipeline.png` | feito |
| agent-board | Acompanhar → aba **Quadro**: quem trabalhou em qual espaço, com o caminho para revisar. | `Equipe.tsx` (`QuadroAgentes`), `quadroAgentes` | `affectui/agent-board.png` | feito |
| agent-island | Topo central do app, em qualquer tela, quando um novelo trabalha ou espera: a pílula abre os últimos passos com Deixar / Não deixar / **Parar** / Ver no quadro / Acompanhar. | `components/agentes/IlhaNovelo.tsx`, `App.tsx` | `affectui/agent-island.png` | **parcial**: não tem "Pausar" porque o motor dos novelos não pausa. Parar existe. |
| agent-cursors (acompanhar a IA construindo) | Espaços → abrir um espaço → vista **Mapa**, com um novelo trabalhando. Na 0.37 era um cursor na cor do novelo; na 0.41 o próprio novelo sai do card e anda até o que mexeu, com o nome e a frase do passo. | `components/passeio/` (antes `CursoresNovelos.tsx`), `data/passeio.ts` | `affectui/agent-cursors.png` (o cursor antigo) | feito, trocado pelos novelos andando |
| agent-issue-stack (notificações) | Sino em dois lugares, com contador: Menu → **Notificações**, e no quadro, o **sino na barra do topo** (ao lado de Comentários), que abre o painel logo embaixo. Avisos e novelos que esperam você numa pilha que vira de cartão em cartão, com prioridade e ação ("Ver execução"…). Esc ou clique fora fecham. | `CentralNotificacoes.tsx` (`BotaoNotificacoes`), `data/central.ts`, `Avisos.tsx` (histórico), `Shell.tsx`, `Chrome.tsx`, `App.tsx` | `affectui/agent-issue-stack.png`, `affectui/agent-issue-stack-quadro.png` | feito |
| comment-thread | No quadro: botão direito em um card → **Comentar**, ou o ponto de comentário no card. Responder, @menção, resolver e "/editar" (pede à IA). | `ComentarioThread.tsx`, `data/comentarios.ts`, `comentariosStore.ts` (adaptado do MIT) | `affectui/comment-thread.png` | feito |
| comments-panel ("comentários em qualquer lugar") | **No quadro:** botão **Comentários** no topo (com contador), filtros Todos / Abertos / Meus / Menções e foco no card. **Em qualquer outra tela** (Espaços, Trilhas, Materiais, Novelos, Pessoas, Ajuda, Ajustes): Menu → **Comentários desta tela**, com o número de conversas abertas daquela tela; cada tela tem as suas, e "/editar" manda o pedido à IA dizendo de qual tela veio. | `PainelComentarios.tsx`, `MarcasComentarios.tsx`, `Chrome.tsx`, `CardMenu.tsx`, `Shell.tsx`, `data/comentarios.ts` (alvo `pagina`) | `affectui/comments-panel.jpg`, `affectui/comments-panel-tela.png` | feito |
| commit-trail | Card **Sessões dos agentes** → coluna da direita → aba **Commits** → **Trilha**: tipo da mudança, autor e agente (pela linha Co-Authored-By); cada merge guarda dentro os commits do ramo. Lê o git só para leitura (`sessoes:commits`, `execFile` sem shell). | `CommitsSessao.tsx`, `data/commits.ts`, `electron/sessoes.cjs`, `preload.cjs`, `platform.ts` | `affectui/commit-trail.png` | feito |
| computer-use (navegador dos agentes) | Acompanhar → aba **Navegador**: a tela que o novelo vê, o cursor dele e os passos. **Assumir** faz o novelo esperar antes do próximo passo, e **Devolver** solta. | `AgenteNavegador.tsx`, `data/navegadorAgente.ts`, `ai/assumir.ts`, `ai/novelos.ts` (`aguardarDevolver`) | `affectui/computer-use.png` | **parcial**: os novelos só fotografam páginas, então o ponto do cursor é estimado por passo, não a coordenada real do clique. A tela ao vivo (`LiveScreen`) não foi ligada. |
| Tela de boas-vindas (onboarding) | Aparece sozinha depois do login para quem **ainda não tem espaço**. Tem 4 passos: espaço, ferramentas, pessoas e primeiro Novelo. "Continuar depois" deixa a lista "Primeiros passos" no canto. Para reabrir: Menu → **Ajuda** → **Primeiros passos**. | `screens/Boasvindas.tsx`, `boasvindasLoja.ts`, `data/boasvindas.ts`, `Ajuda.tsx` | `affectui/onboarding.png` | **parcial**: no passo "Conectar ferramentas" só a IA é marcada sozinha. GitHub e Conversas precisam do clique em "Pronto, continuar". |
| EvilCharts | Nos quadros: widgets **Métrica, Barras, Linha, Rosca, Anel** (por Modelos ou pela IA), com os mesmos dados e opções de antes. No card **Operação**, a linha "Tendência". | `components/agentes/Graficos.tsx`, `data/graficos.ts`, `nodes2.tsx` (`GRAFICOS_NOVOS`), `OperacaoWidget.tsx` | `affectui/evilcharts-quadro.png`, `affectui/evilcharts-widgets.png` | feito. Medidor, ranking, status e funil continuam com o desenho de antes. |
| Gradient floor + logo na abertura | Ao abrir o app: o chão de gradiente embaixo e o logo animado no meio. É o mesmo chão da tela de carga estática (`#carga` no `index.html`) e da tela de entrada. | `components/agentes/GradienteChao.tsx`, `Abertura.tsx`, `index.html`, `styles/agentes.css`, `Entrar.tsx` | `affectui/abertura-entrada.png`, `abertura-logo.png`, `abertura-depois.png` | feito |

## Correção: a abertura não aparecia no app instalado

- **Causa:** o relógio da animação começava quando o código carregava. A janela do Electron nasce escondida (`show:false` + `ready-to-show`), e com muitos dados a primeira pintura demora. Quando a janela aparecia, a animação já tinha terminado.
- **Correção:**
  - a animação só começa com `document.visibilityState === 'visible'` mais dois `requestAnimationFrame` (`quandoVisivel`), com uma trava de segurança de 9 s;
  - uma tela de carga estática com o mesmo chão aparece desde o primeiro quadro e é trocada sem salto;
  - o tema da última vez vem de `public/tema.js` (a política de conteúdo não deixa script embutido), então o tema escuro não pisca claro.
- **Verificação:** `tests/abertura-app-0.37.mjs` abre o Electron de verdade duas vezes. Ele confere que a abertura está na fase "entra" com `BrowserWindow.isVisible()` verdadeiro e que a tela de carga some. **Passa.**
- **Peso:** o chão de gradiente anima só com `transform`, sem desfoque e sem `border-radius` animado. Assim roda no compositor e não repinta a cada quadro em máquina sem GPU.

## Esqueletos de carregamento (no lugar do girador)

As peças estão em `components/agentes/Esqueleto.tsx`, adaptadas do `skeleton` e `shimmer-loader` MIT. Cada variante tem o formato do conteúdo que vai chegar. A foto `affectui/skeletons.png` mostra as 12 variantes.

| Onde | Antes | Agora |
|---|---|---|
| Espaços (lista) | lista vazia antes de ler os dados | `EsqueletoEspacos` |
| Quadro (abrir espaço) | "Espaço não encontrado" piscando | `EsqueletoQuadro` |
| Ajustes → cópias de segurança | "Carregando…" | `EsqueletoLista` |
| Integrações → IAs instaladas | "Procurando as IAs instaladas…" | `EsqueletoLista` |
| Conversa com a IA | três bolinhas | `EsqueletoConversa` |
| Navegador interno e tela ao vivo (barra e 1ª carga) | "carregando…" e página em branco | barrinha + `EsqueletoNavegador` |
| Terminal do card de dev | vazio até conectar | `EsqueletoTerminal` |
| Pull requests (DevLive) | "Lendo os pull requests…" | `EsqueletoLista` com avatar |
| Automações | "Lendo as automações…" | `EsqueletoLista` |
| Nuvem: ambientes, tabelas e linhas | pontinhos / "Lendo…" / "Buscando…" | `EsqueletoSessoes` / `EsqueletoLista` / `EsqueletoTabela` |
| Sessões de código e Sessões dos agentes | pontinhos `cd-load` | `EsqueletoSessoes` |
| Cenas 3D (Cena, Vista 3D, Build Studio, Cena Studio) | "Montando a cena…" ou nada | `Esqueleto3D` |
| Widgets com dados ao vivo (1ª busca) | "Buscando…" com números de exemplo | `EsqueletoGrafico` |

Não foram trocados, de propósito:
- barras de progresso com fase e porcentagem (importar projeto, trocar de espaço, transferências), que já dizem quanto falta;
- o "rodando" de código, que é trabalho em andamento, não carregamento;
- rótulos de botão ocupado.

A página Novelos lê tudo da memória na hora e não tem espera, então `EsqueletoNovelos` fica pronto, mas sem uso.

## Achados no caminho (corrigidos neste ramo)

- **Os avatares pequenos travavam a tela Novelos.** Cada miniatura de 22 px montava uma pelúcia 3D com leitura da GPU. Com dezenas delas, a tela ficava 8 s parada sem GPU, e os testes `novelos-tela`, `novelos-equipe-tela` e `plantao-tela` estouravam o tempo. As miniaturas do painel agora usam o desenho SVG do mesmo novelo.
- **As boas-vindas interrompiam quem já usa o Trama.** A primeira versão abria para todo mundo sem a marca no `localStorage`, ou seja, para todos depois de atualizar. Agora só abrem sozinhas para quem não tem nenhum espaço.

## Verificação

- `npx tsc -b`: sem erros.
- `npm run build`: ok.
- `npx oxlint` nos arquivos tocados: o único erro é antigo, em `Espacos.tsx:119` (`useMyRole` condicional, já estava na main). Os avisos que restam são os que já existiam ou do tipo "fast refresh".
- Testes de dados, todos passam:
  - `painel-novelos-dados-0.37`
  - `comentarios-dados`
  - `central-dados`
  - `commits-dados`
  - `graficos-dados`
  - `navegador-agente-dados`
  - `boasvindas-dados`
  - `novelos-dados-0.35`
  - `novelos-equipe-0.36`
  - `plantao-dados-0.37`
  - `processos-dados-0.37`
  - `pipes-dados-0.34`
- Testes de tela contra `vite preview`, todos passam: `novelos-tela-0.35`, `novelos-equipe-tela-0.36`, `plantao-tela-0.37` e `processos-tela-0.37`.
- Electron: `abertura-app-0.37` passa.
- As fotos foram tiradas no app em `vite dev`, com dados de exemplo, a 1440×1000.

## Para aprovar item a item

Itens **feitos**:
- linha do tempo, repasses, árvore, tripulação, frota, organograma;
- voltas, ramos (nos dois lugares), estados, bancada, fila, divisão do tempo, cascata, esperando você, aprovações;
- árvore, tabela e caminho da decisão;
- quadro dos agentes, cursores, trilha de commits, notificações (menu e quadro), comentários (quadro e todas as telas);
- gráficos, chão de gradiente com a correção da abertura, esqueletos.

Itens **parciais**, com o motivo na tabela:
- ilha (sem pausar);
- navegador do agente (cursor estimado);
- boas-vindas (GitHub e Conversas não são marcados sozinhos).

Nenhum item ficou **não feito**.

## PR

https://github.com/cristianareco-spec/workspace_flow/pull/3 (ramo `claude/affectui-integracao`).
