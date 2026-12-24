# Entrega da 0.43.0: Telas do projeto (Editor de telas, parte 2)

Este arquivo conta o que entrou, onde ficou, como foi provado e o que ainda é limite. A versão é a 0.43.0. Ela está
**pronta no ramo `claude/amazing-fermat-lrth8q`, à espera da palavra do dono para publicar**. A 0.42.1 vem antes dela, no
mesmo ramo (o ponto para publicar só a 0.42.1 é o commit `86e12eb`).

**Como ler:** ✅ pronto e testado · 🟡 funciona, com um limite · ➖ ficou de fora, com o motivo.

## 1. O que entrou

| Peça | Onde ficou | Situação | Observação |
|---|---|---|---|
| As telas do projeto em cartões | Frota → Workspace → **Ver por dentro** → aba **Telas** | ✅ | Um cartão por tela, até 60. A entrada vem primeiro, depois as telas que ela abre. Um fio liga cada tela às que ela abre. O lugar que a pessoa dá aos cartões fica guardado. |
| Achar as telas no código | `electron/sistema/` e `src/data/telasProjeto.ts` | 🟡 | Next, React Router, Remix, Vue Router, TanStack Router, Nuxt, SvelteKit, pastas de telas e, novo nesta parte, sites de HTML simples (`electron/sistema/paginas.cjs`). O leitor só lê texto: não roda nada e não abre o `.env`. Em páginas Vue e Svelte ainda não há fios, e Astro e Angular ficaram de fora. |
| O retrato de cada tela | `electron/retratos.cjs` | ✅ | Uma janela que ninguém vê abre cada tela e fotografa. Só abre endereços deste computador. Não mostra aviso, não abre janela, não baixa arquivo, não toca som e não ganha permissão. As fotos ficam na memória e numa pasta do próprio app. |
| Página que tenta sair do computador | A mesma janela | ✅ | A ida é barrada. O cartão diz "sai para" e o nome do lugar. Provado com um site de mentira que anota quem bate nele: ninguém bateu. |
| Endereço com código (`/pedido/:id`) | No cartão | ✅ | Usa o exemplo que o próprio código escreve num link. Sem exemplo, o cartão pede um. O que a pessoa digita fica só neste computador. |
| Tela atrás de login | Editor de telas e retratos na mesma sessão | ✅ | A tela sai com a foto da tela de entrar e o cartão diz "abriu em". A pessoa entra pelo Editor de telas, clica em "Atualizar", e os retratos passam a mostrar as telas de dentro. |
| Tela de sair | `encerraSessao` em `telasProjeto.ts` e `encerra` em `retratos.cjs` | 🟡 | Fica sem retrato, e o cartão diz por quê. O trama reconhece pelo endereço (`/sair`, `/logout` e parecidos). Uma tela que encerra a sessão com outro endereço ele não tem como saber. |
| Retrato sempre em dia | `src/components/telas/TelasDoProjeto.tsx` e `electron/sistema/vigia.cjs` | ✅ | O código mudou, o retrato se renova sozinho, com calma. No modo leve, só quando a pessoa pede. "Atualizar" tira todos de novo. |
| Do cartão para o resto | Botões do cartão | ✅ | "Editar" abre a tela no Editor de telas. "Código" abre o arquivo. "Mapa" mostra o que a tela chama. O último botão pede uma mudança a um agente. |
| Aviso de uma vez | Aba Pastas | ✅ | "Achei 5 telas neste projeto.", com o botão "Ver as telas". Aparece uma vez por projeto. |
| Voltar para todas as telas | Janela do Editor de telas | ✅ | O botão ao lado do endereço leva à aba Telas. |
| A IA lista as telas e abre uma | `ver_telas_do_projeto` e `abrir_tela_no_editor` | ✅ | Só leitura, e só com a licença de ler o projeto. Não roda o projeto, não adivinha a porta, não recebe o exemplo digitado nem as fotos, e não abre a tela de sair. |
| Projeto parado com o terminal aberto | `src/components/telas/useRodar.ts` | 🟡 | A janela diz que parou, mostra "Rodar o projeto" e "Ver o terminal", e acorda sozinha quando o projeto volta. Sobra um caso raro, descrito nos limites. |
| Permissões das páginas do projeto | `electron/accounts.cjs` | ✅ | A página do projeto só usa câmera, microfone, avisos ou localização se a pessoa deixar. Antes, no Editor de telas, ganhava tudo sem perguntar. |
| Trava das sessões | `guardWebviews` em `electron/browser.cjs` | ✅ | Página embutida só entra em três sessões: a do navegador, a das conversas e a das páginas do projeto. A trava antiga não segurava. |
| Versão web (demonstração) | A mesma aba, com a loja de exemplo | ✅ | Cinco páginas de exemplo no lugar dos retratos. Nada sai do navegador. |
| Guia de uso com imagem | Ajuda → "Telas do projeto" | ✅ | Print em `public/guia/telas-projeto.png`, refeito por `tests/guia-telas-projeto-0.43.mjs`. |

## 2. Como foi provado

Em andamento: esta parte fecha junto com a 0.43.0.

## 3. O que os testes acharam no caminho

Cinco defeitos apareceram enquanto as provas eram escritas. Cada um ganhou um teste que falhava antes do conserto.

- **Janela presa em "Tramando…".** Existia desde a 0.42.0. Com o projeto parado e o terminal dele ainda aberto, uma janela
  nova do Editor de telas ficava esperando para sempre. Agora ela diz "O projeto está parado.", com o botão de rodar.
- **Login que não valia para os retratos.** O Editor de telas e a janela dos retratos usavam sessões diferentes. Quem entrava
  no projeto pelo editor continuava vendo a foto da tela de entrar em todos os cartões. Agora as duas usam a mesma sessão.
- **Página do projeto com todas as permissões.** Existia desde a 0.42.0. No Editor de telas, a página do projeto ganhava
  câmera, microfone, avisos e localização sem ninguém perguntar. Agora o trama pergunta, como faz com um site.
- **Trava das sessões que não segurava.** A regra dizia "só duas sessões" para as páginas embutidas, mas mudava o campo
  errado, e qualquer sessão passava. Agora são três, de verdade, e o teste tenta entrar com uma quarta.
- **Cartão com endereço ou arquivo errado.** Apareceu ao experimentar o leitor em projetos de cada tipo. No React Router 7
  com arquivo de rotas, a tela de entrada saía como `/home`, e as outras com o nome do arquivo no lugar do endereço. No
  Remix, no TanStack Router e no Next, uma moldura ou um pedaço paralelo ficava com o lugar da tela de entrada. Rota que só
  redireciona, página de erro e janela que intercepta outra rota viravam cartão, com endereço que não abre. No Vue Router,
  a tela importada no alto do arquivo apontava para o arquivo das rotas. Tudo isso foi consertado em
  `electron/sistema/entradas.cjs`.
- **Endereço inventado em projeto sem rotas.** Num app que troca de tela por dentro (abas, sem roteador), o leitor dava a
  cada arquivo da pasta de telas um endereço tirado do nome dele (`/clientes`), e a tela de entrada nem aparecia. O
  retrato desse endereço mostraria outra tela, ou um erro. Agora a entrada é o cartão `/`, e as telas achadas pela pasta
  vêm marcadas com "sem endereço": sem retrato, com o motivo escrito, e "Editar" abre o projeto na entrada. Vale também
  para as telas de app de celular. O mapa e o texto da peça deixaram de mostrar o endereço que não existe.

## 4. A revisão independente

Em andamento: esta parte fecha junto com a 0.43.0.

## 5. Limites, ditos com clareza

- **O retrato precisa do projeto rodando neste computador.** O trama não põe o projeto no ar sozinho: quem roda é a pessoa.
- **O retrato abre a tela como a pessoa abriria.** Se abrir uma tela já faz alguma coisa no projeto (marcar um aviso como
  lido, contar uma visita), o retrato também faz. Vale para o projeto em desenvolvimento, neste computador.
- **Tela de sair só é reconhecida pelo endereço.** `/sair`, `/logout`, `/signout` e parecidos. Uma tela que encerra a sessão
  com outro endereço é fotografada como as outras, e a pessoa teria de entrar de novo.
- **Depois de entrar pelo Editor de telas, os retratos não mudam sozinhos.** A pessoa clica em "Atualizar". Mudar o código
  também renova.
- **Caso raro do projeto parado.** Se o comando é interrompido enquanto ainda está subindo e o terminal fica aberto, uma
  janela nova do Editor de telas ainda pode mostrar "Tramando…". "Ver o terminal" mostra o que aconteceu.
- **A IA trabalha no projeto, e não na cópia de uma tarefa.** E não põe o projeto no ar: ela pede à pessoa.
- **IA com o projeto parado.** Quando a IA abre uma tela e o projeto está parado, a janela abre na tela de entrada depois
  que a pessoa roda o projeto.
- **A pergunta de permissão ainda é a caixa do sistema,** e não o visual do trama. Ela está na lista de caixas a converter.
- **Depois de permitir os avisos,** a página ainda lê que não tem a permissão quando só consulta, sem pedir. É o mesmo
  comportamento do navegador do trama desde antes.
- **Os fios não mostram o sentido.** Dizem que duas telas se ligam, sem dizer quem abre quem.
- **Até 60 telas por projeto.** Acima disso, a aba mostra as 60 primeiras e diz a conta, como em "60 de 71 telas".
- **O caminho inteiro no app, com o projeto no ar, foi provado com um projeto React com rotas.** Para os outros tipos
  (Next, Remix, Vue Router, TanStack Router, Nuxt, SvelteKit e HTML simples), o que tem teste é a leitura: quais telas,
  qual endereço e qual arquivo. Nenhum deles foi posto no ar dentro do app.
- **Tela sem endereço próprio fica sem retrato.** Em projeto sem rotas no código, só a entrada é fotografada. Para ver ou
  mexer numa tela de dentro, a pessoa abre o projeto no Editor de telas e chega até ela no modo "Usar". A IA é avisada de
  que abriu a entrada, e não clica pelo caminho.
- **O seletor "Ir para outra tela", dentro do Editor de telas, usa o leitor antigo** (o da parte 1). Em projeto sem rotas,
  ele ainda lista os endereços tirados do nome dos arquivos.
- **Páginas Vue e Svelte ainda não têm fios.** Os cartões aparecem, mas os links escritos no modelo da página não são lidos.
- **Astro e Angular** ainda não têm as telas lidas. A aba diz "Nenhuma tela".
- **Rotas montadas por código** (endereço calculado, lista que vem de outro arquivo) ficam de fora, sem chute.
- **A tela de projeto parado mostra `localhost:5173` como exemplo de endereço,** mesmo quando o projeto usa outra porta.

## 6. Onde está o código

- Regras: `src/data/telasProjeto.ts` (telas, ordem, endereço, lugar dos cartões, tela de sair) e `src/data/telasParaIA.ts`
  (o que a IA recebe).
- Leitor: `electron/sistema/paginas.cjs` (sites de HTML simples), `electron/sistema/leitor.cjs` e `electron/sistema/vigia.cjs`
  (aviso de mudança só de estilo).
- Câmera: `electron/retratos.cjs`. Ponte: `window.trama.retratos` em `electron/preload.cjs` e `src/platform.ts`.
- Tela: `src/components/telas/TelasDoProjeto.tsx`, `retratos.ts`, `guardado.ts`, `AchouTelas.tsx`, `telasIA.ts` e
  `src/styles/telas-projeto.css`. A aba entra por `src/data/frotaPorDentro.ts`, `TopoDentro.tsx` e `Workspace.tsx`.
- Projeto parado: `src/components/telas/useRodar.ts`, `Telas.tsx`.
- Sessões e permissões: `electron/accounts.cjs` (`harden`) e `electron/browser.cjs` (`guardWebviews`).
- IA: `electron/tools.cjs` (as duas ferramentas e o texto de orientação) e `src/ai/tools.ts`.
- Exemplo da versão web: `public/exemplo-*.html` e `public/exemplo-telas.css`.
