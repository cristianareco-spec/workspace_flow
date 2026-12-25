# Entrega da 0.43.0: Telas do projeto (Editor de telas, parte 2)

Este arquivo conta o que entrou, onde ficou, como foi provado e o que ainda é limite. A versão é a 0.43.0. Ela está
**pronta no ramo `claude/amazing-fermat-lrth8q`, à espera da palavra do dono para publicar**. A 0.42.1 vem antes dela, no
mesmo ramo (o ponto para publicar só a 0.42.1 é o commit `86e12eb`). A 0.43.0 traz tudo o que está na 0.42.1, mais o
conserto da leitura de projetos do Vite (seção 4), que a 0.42.1 ainda não tem.

A 0.43.0 traz também o **Puxar o fio e a história do quadro**, feitos em outro ramo e já na linha principal. As duas partes
foram juntadas no commit `d573e36`. O ponto para publicar a 0.43.0 é o commit que fecha este arquivo: o que vier depois dele
no ramo já é da versão seguinte. O que o Puxar o fio faz e os limites dele estão no `README.md`, na seção com esse nome.

**Como ler:** ✅ pronto e testado · 🟡 funciona, com um limite · ➖ ficou de fora, com o motivo.

## 1. O que entrou

| Peça | Onde ficou | Situação | Observação |
|---|---|---|---|
| As telas do projeto em cartões | Frota → Workspace → **Ver por dentro** → aba **Telas** | ✅ | Um cartão por tela, até 60. A entrada vem primeiro, depois as telas que ela abre. Um fio liga cada tela às que ela abre. O lugar que a pessoa dá aos cartões fica guardado. |
| Achar as telas no código | `electron/sistema/` e `src/data/telasProjeto.ts` | 🟡 | Next, React Router, Remix, Vue Router, TanStack Router, Nuxt, SvelteKit, pastas de telas e, novo nesta parte, sites de HTML simples (`electron/sistema/paginas.cjs`). O leitor só lê texto: não roda nada e não abre o `.env`. No React Router e no Vue Router, a rota-mãe com tela própria também vira cartão. A que só deixa passar (um guarda de login, o lugar das filhas) e a que tem uma filha no mesmo endereço continuam sem cartão. A lista que dá lugar à filha é tela, e tem cartão. Em páginas Vue e Svelte ainda não há fios, e Astro e Angular ficaram de fora. |
| Projeto servido num caminho (`/loja/`) | `electron/sistema/comeco.cjs` e `comecoDe` em `telasProjeto.ts` | 🟡 | Quem decide o começo é quem monta o endereço das telas. Com roteador (React Router, Vue Router, TanStack), vale o que ele diz. Nas telas que vêm das pastas (Next, SvelteKit, Nuxt, React Router 7), vale a configuração do framework. A do Vite ou do Vue CLI só conta quando o roteador diz que segue (`import.meta.env.BASE_URL`), ou quando não há roteador. Retratos, editor e IA usam o endereço com o começo. Só vale texto fixo e sem dúvida: com variável, conta, valor que muda ao publicar, ou telas que não dividem o mesmo começo, o trama não chuta. |
| Site de HTML simples numa pasta | `electron/sistema/paginas.cjs` | ✅ | O nome da pasta pública (`public`, `www` e parecidas) não entra no endereço. Uma pasta comum (`docs`, `src`, `static`) só é a raiz quando o site inteiro está nela. Na dúvida, nada fica de fora: o endereço leva o nome da pasta. Num projeto Vite, `public/` é servido na raiz. Relatório de testes, manual gerado e vitrine de peças não viram telas. |
| O retrato de cada tela | `electron/retratos.cjs` | ✅ | Uma janela que ninguém vê abre cada tela e fotografa. Só abre endereços deste computador. Não mostra aviso, não abre janela, não baixa arquivo, não toca som e não ganha permissão. As fotos ficam na memória e numa pasta do próprio app. |
| Página que tenta sair do computador | A mesma janela | ✅ | A ida é barrada. O cartão diz "sai para" e o nome do lugar. Provado com um site de mentira que anota quem bate nele: ninguém bateu. |
| Endereço com código (`/pedido/:id`) | No cartão | ✅ | Usa o exemplo que o próprio código escreve num link. Sem exemplo, o cartão pede um, com um campo para cada pedaço que muda, e diz o que falta. Um ponto sozinho não serve de exemplo. O que a pessoa digita fica só neste computador. |
| Tela atrás de login | Editor de telas e retratos na mesma sessão | ✅ | A tela sai com a foto da tela de entrar e o cartão diz "abriu em". A pessoa entra pelo Editor de telas, clica em "Atualizar", e os retratos passam a mostrar as telas de dentro. |
| Tela de sair | `encerraSessao` em `telasProjeto.ts` e `encerra` em `retratos.cjs` | 🟡 | Fica sem retrato, e o cartão diz por quê. O trama reconhece pelo endereço: `/sair`, `/logout` e parecidos, em qualquer pedaço dele. E não segue uma página que vai para lá sozinha, nem quando ela troca de endereço sem recarregar. Uma tela que encerra a sessão com outro endereço ele não tem como saber. |
| Retrato sempre em dia | `rodadaDevida` em `telasProjeto.ts`, `TelasDoProjeto.tsx` e `electron/sistema/vigia.cjs` | ✅ | O trama guarda uma assinatura do código. Só fotografa de novo quando o código ou o estilo mudou, mesmo que a mudança tenha sido com o trama fechado. Voltar para a aba não fotografa tudo outra vez. Com a janela escondida, espera. No modo leve, só quando a pessoa pede. "Atualizar" tira todos de novo. |
| De quem é o endereço | `src/components/telas/useRodar.ts` | 🟡 | Se o endereço de costume do projeto está ocupado por outro, o trama avisa e não fotografa a tela errada. Programa que já estava rodando fica com a nota "já estava rodando". Quem prova de quem é o endereço é o Editor de telas: se era de outro projeto, as fotos erradas são apagadas. |
| Cópia de um agente | Lente da aba Telas | ✅ | A tela que só existe na cópia não abre no editor nem ganha retrato, e o botão diz por quê. O editor e os retratos são sempre do projeto no ar. |
| Do cartão para o resto | Botões do cartão | ✅ | "Editar" abre a tela no Editor de telas. "Código" abre o arquivo. "Mapa" mostra o que a tela chama. O último botão pede uma mudança a um agente. |
| Aviso de uma vez | Aba Pastas | ✅ | "Achei 5 telas neste projeto.", com o botão "Ver as telas". Aparece uma vez por projeto. |
| Voltar para todas as telas | Janela do Editor de telas | ✅ | O botão ao lado do endereço leva à aba Telas. |
| A IA lista as telas e abre uma | `ver_telas_do_projeto` e `abrir_tela_no_editor` | ✅ | Só leitura, e só com a licença de ler o projeto. Não roda o projeto, não adivinha a porta, não recebe o exemplo digitado nem as fotos, e não abre a tela de sair. |
| Projeto parado com o terminal aberto | `src/components/telas/useRodar.ts` | 🟡 | A janela diz que parou, mostra "Rodar o projeto" e "Ver o terminal", e acorda sozinha quando o projeto volta. Sobra um caso raro, descrito nos limites. |
| Permissões das páginas do projeto | `electron/accounts.cjs` | ✅ | A página do projeto só usa câmera, microfone, avisos ou localização se a pessoa deixar. Antes, no Editor de telas, ganhava tudo sem perguntar. A resposta vale só na sessão em que foi dada: navegador, conversas e páginas do projeto não dividem. |
| Trava das sessões | `guardWebviews` em `electron/browser.cjs` | ✅ | Página embutida só entra em três sessões: a do navegador, a das conversas e a das páginas do projeto. A trava antiga não segurava. |
| Versão web (demonstração) | A mesma aba, com a loja de exemplo | ✅ | Cinco páginas de exemplo no lugar dos retratos. Nada sai do navegador. |
| Guia de uso com imagem | Ajuda → "Telas do projeto" | ✅ | Print em `public/guia/telas-projeto.png`, refeito por `tests/guia-telas-projeto-0.43.mjs`. |

## 2. Como foi provado

Tudo foi rodado em 24 e 25/12/2026. A rodada completa de telas no navegador é do commit `3be77cc`, e foi repetida no código
junto (`d573e36`). Depois dela vieram dois consertos: o do zoom (`7864e6a`) e o da porta ocupada (`3b1961f`). Cada linha diz
em que commit foi rodada.

| Rodada | Resultado |
|---|---|
| Regras, sem tela (116 arquivos), antes de juntar o "Puxar o fio" | 115 passaram. `novelos-leve-0.41.mjs` é a falha antiga (3 de 206, desde a 0.41.2). |
| Telas no navegador (125 arquivos), no commit `3be77cc` | 123 passaram: 120 com três de cada vez e os três da Casa 3D um por vez. Os outros dois tinham o teste errado, e não o app: `frota-tela-0.41` media o cartão enquanto ele ainda crescia, e o exemplo de `telas-no-ar-0.43` escrevia o começo do endereço de um jeito que a regra nova recusa. Ajustados, passaram. |
| Telas desta parte, do Editor e da Frota (20 arquivos), depois da quarta revisão | Os 20 passaram, com aqueles dois. |
| App de verdade no Linux (41 arquivos), no commit `7864e6a` | Os 41 passaram, um de cada vez. |
| Código junto com o "Puxar o fio" (`d573e36`), regras (117 arquivos) e telas no navegador (123 arquivos) | Passou tudo, fora a falha antiga do `novelos-leve-0.41` e o `desempenho-0.40`, que mede velocidade: com três testes ao mesmo tempo ele deu 20 quadros por segundo, e sozinho passa. |
| Zoom do quadro cheio, depois do conserto | `zoom-leve-0.43.mjs` (novo, reprovou antes do conserto) e os 12 testes do quadro passaram. `desempenho-0.40` sozinho: zoom a 49 quadros por segundo. |
| Fechamento, no código final (`3b1961f`): o que usa o terminal, e a Casa 3D | No app: `telas-app-0.42` (70 conferências), `telas-vista-app-0.43` (79), `telas-caminho-app-0.43` (19) e `terminal-porta-0.43` (12, novo). Na tela: `casa-acesso-0.41` (96), `casa-3d-tela-0.41` (29) e `casa-3d-mao-0.41` (34, em partes). Tudo passou. |
| Leitor com projetos de fora | 112 moldes oficiais do Vite (`create-vite` 4 a 9): lidos, com a entrada achada em todos. 200 mil projetos estragados ao acaso: nenhuma quebra. 50 arquivos feitos para travar: o pior leva 1,2 segundo. |
| Tipos, regras de escrita e de título | `tsc -b`, `oxlint` nos arquivos tocados, `voz-0.38` (473 arquivos) e `titulos-0.41` sem erros. |
| Windows de verdade (GitHub), nos commits `cc833b4` e `d573e36` | Passaram o instalador, a Frota e os testes da aba Telas, da câmera, do leitor e da Casa. Os dois ensaios do caminho inteiro e o da câmera rodaram lá também. |
| Windows de verdade (GitHub), no commit `7864e6a` | O instalador passou. Um teste do Editor de telas reprovou, e com razão: é o defeito da porta ocupada, contado na seção 3. Consertado em `3b1961f`. A rodada seguinte fica na aba Actions do repositório. |

**O caminho inteiro no app** foi feito com dois projetos React com rotas, postos no ar de verdade: um na raiz
(`tests/telas-vista-app-0.43.mjs`) e outro servido em `/loja/` (`tests/telas-caminho-app-0.43.mjs`). Cada tela tem uma cor
só, e a cor do retrato prova que a câmera abriu o endereço certo.

**A câmera** tem ensaio próprio no Electron (`tests/telas-camera-0.43.mjs`, 63 conferências), contra um servidor que anota
cada pedido: nenhum chegou ao site de fora, e nenhum à tela de sair.

**`casa-3d-mao-0.41` em partes.** Inteiro, o teste estoura o tempo aqui, porque este computador desenha o 3D sem placa de
vídeo. Em partes: parede, ponta e gira (13); junto, frente e canto (12); cima e cômodo (7); leitor (2). A do leitor passa no
servidor de desenvolvimento. No site construído ela esbarra no limite "recarregar dentro de um espaço", que já existia.

## 3. O que os testes acharam no caminho

Sete defeitos apareceram enquanto as provas eram escritas. Cada um ganhou um teste que falhava antes do conserto.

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
- **"Tentar de novo" que não rodava nada.** Achado na rodada do Windows. Com a porta do projeto ocupada por outro programa, o
  comando falha, e isso está certo. Mas o trama via a porta atendendo e dava o servidor como sendo deste projeto. A pessoa
  liberava a porta, clicava em "Tentar de novo", e nada rodava. Agora o terminal lembra que a porta já era de outro, e
  tentar de novo roda o projeto (`electron/terminal.cjs`, `useRodar.ts` e `tests/terminal-porta-0.43.mjs`).
- **Endereço inventado em projeto sem rotas.** Num app que troca de tela por dentro (abas, sem roteador), o leitor dava a
  cada arquivo da pasta de telas um endereço tirado do nome dele (`/clientes`), e a tela de entrada nem aparecia. O
  retrato desse endereço mostraria outra tela, ou um erro. Agora a entrada é o cartão `/`, e as telas achadas pela pasta
  vêm marcadas com "sem endereço": sem retrato, com o motivo escrito, e "Editar" abre o projeto na entrada. Vale também
  para as telas de app de celular. O mapa e o texto da peça deixaram de mostrar o endereço que não existe.

## 4. A revisão independente

Dois revisores leram a parte 2 sem ver a conversa de quem escreveu. Um olhou a câmera e as sessões. O outro olhou a vista
e as regras. Nenhum achou falha grave de segurança. O que acharam foi consertado, e cada conserto tem um teste que falhava
antes dele.

**Câmera e sessões**

- **Tela que imprime.** Uma tela que chamava a impressão abria a caixa do sistema na frente da pessoa e segurava todos os
  retratos. Agora, na janela dos retratos, imprimir e fechar a janela não fazem nada (`electron/retratos-preload.cjs`).
- **Tela que trava.** Ela segurava a fila inteira. Agora perde a janela, e a foto seguinte começa numa janela nova. Depois de
  duas telas lentas seguidas o prazo encurta, e depois de seis a rodada para.
- **Clique de mentira.** A janela dos retratos não finge um toque da pessoa: o que só vale com um clique não acontece nela.
- **Tela de sair.** A câmera não segue uma página até a tela de sair, e a lista de nomes cresceu (`/deslogar`,
  `/encerrar-sessao`, `/signoff` e parecidos).
- **Exemplo digitado.** Ele ainda podia chegar à IA por um retrato antigo ou pelo nome de um site. Agora a IA só fica
  sabendo do retrato tirado no endereço que o próprio código monta.
- **Tamanho.** O que vem da página (um caminho, o nome de um site) e o endereço pedido têm tamanho máximo, na memória e no
  disco.
- **Uma foto não respinga na outra.** Entre duas fotos, a janela sai da tela anterior, com os relógios e os pedidos parados.
- **Sem janela, sem fila.** Com o trama sem janela para mostrar as fotos, a fila para.
- **Páginas .html.** Um site dentro de `public/` saía com `/public/contato.html`, e o retrato era um erro 404. Relatórios e
  manuais gerados viravam dezenas de "telas". E um manual grande podia tirar o código da leitura. Os três foram consertados
  (`paginas.cjs` e `leitor.cjs`).
- **Permissão que valia em todo lugar.** A resposta dada num site valia nas três sessões. Agora vale só na sessão em que
  foi dada (`tests/sessoes-permissao-0.43.cjs`).

**Vista e regras**

- **Projeto no ar.** Sete casos em que a faixa ficava presa, ou mostrava o endereço de outro projeto: o endereço guardado
  passou a ser um só por projeto, o endereço só achado nunca é guardado como de confiança, "Rodar de novo" não derruba mais
  um servidor que está funcionando, e o comando que não consegue começar aparece como falha.
- **Retratos a cada visita.** Voltar para a aba fotografava o projeto inteiro de novo. Agora vale a assinatura do código.
- **Exemplo do endereço.** O formulário aceitava um endereço incompleto, e `..` como exemplo trocava de pasta. Agora há um
  campo por pedaço, "Usar" espera o endereço fechar, e o cartão diz o que falta.
- **Cópia de um agente.** A tela que só existia na cópia abria um erro 404 no editor. Agora o botão fica desligado, com o
  motivo.
- **Projeto servido num caminho.** Com `base: '/app/'` no Vite, `basePath` no Next ou `basename` no React Router, todo
  retrato era a página de erro. O revisor sugeriu aproveitar o caminho do endereço impresso no terminal. A decisão foi
  outra: ler o começo no código do projeto, e nunca confiar em endereço digitado ou impresso.
- **Rota-mãe.** No React Router, `clientes` com a filha `:id` não virava cartão. Agora vira, quando nenhuma filha fica com
  o endereço dela. O guarda de login e o provedor, que só deixam passar, continuam sem cartão.
- **Leitor de tela e textos.** Os selos ("login", "menu", "sem endereço", "abriu em") ganharam a explicação escrita para
  quem usa leitor de tela, o botão do exemplo ganhou nome, a faixa avisa as mudanças, e o aviso das Pastas aparece uma vez.
- **O que a vista guarda.** As listas por projeto não tinham teto. Agora guardam os 200 projetos mexidos por último.

**Terceira revisão: os consertos das duas primeiras**

Um terceiro revisor leu só o que foi mexido para atender aos dois primeiros. Achou onze pontos, nenhum grave de
segurança. Todos foram reproduzidos e consertados, cada um com um teste que falhava antes.

- **Começo do endereço chutado.** O trama aceitava como começo um valor que dependia de uma conta, de um "se", de uma
  variável do `.env.example` ou só da versão publicada. Também pegava o primeiro texto que achava na configuração, mesmo
  quando ele era de outra coisa (opções de um plugin, um tipo, um valor padrão). E a configuração do Vite valia mesmo com o
  roteador dizendo que as telas ficam na raiz. A regra foi reescrita: quem decide é quem monta o endereço das telas, só
  vale texto fixo, e na dúvida não há começo (`electron/sistema/comeco.cjs`).
- **Leitura que podia travar.** Um arquivo com centenas de rotas uma dentro da outra, ou uma página Vue enorme e torta,
  prendia a leitura por vários segundos. As duas contas passaram a ser feitas numa passada só (`entradas.cjs`).
- **Rota-mãe.** A mãe cuja filha só manda para outro endereço virava cartão, e também a mãe que é só o lugar das filhas
  (`<Outlet />`, `RouterView`), que apontava para o arquivo das rotas. O guarda que mostra "Carregando…" antes de deixar
  passar também virava. Nenhuma vira mais.
- **Site de HTML.** A pasta do site era escolhida antes de separar o que é gerado. Um manual gerado em `docs/` escondia a
  loja que morava em outra pasta, e um modelo em `src/` fazia o mesmo. Agora a escolha é feita só entre as páginas que
  valem, e na dúvida nada fica de fora (`paginas.cjs`).
- **Começo esquecido em dois lugares.** A IA recebia "abriu em" com o começo e o endereço das telas sem ele. E pedir uma
  tela pelo endereço inteiro não achava nada. Os dois agora descontam o começo (`telasParaIA.ts`). A regra da tela de sair
  também passou a descontar, e a quarta revisão mostrou que isso abria uma brecha: foi desfeito.
- **Leitor de páginas.** Quando o peso das páginas passava do teto, sobrava a página de entrada, e não as do fundo. E um
  site de duas páginas ao lado de um manual gerado com centenas dizia que a leitura era "uma parte do projeto". Os dois
  foram consertados (`leitor.cjs`).

**Quarta revisão: o leitor e a câmera, com o resultado inteiro**

Um quarto revisor montou projetos de exemplo de cada tipo, arquivos feitos para travar a leitura e projetos estragados ao
acaso. Achou dois pontos de segurança e uma falha que vinha de antes da 0.42.0. O que ele apontou foi reproduzido e
consertado, cada ponto com um teste que falhava antes.

- **Projeto do Vite que não era lido.** Importar algo com o endereço começando em `/` derrubava a leitura inteira: sem
  telas e sem mapa. É o que fazia o projeto React, Preact, Solid ou Svelte criado pelo Vite (`create-vite` até a versão
  8), com o `/vite.svg` dele. A falha está na 0.42.0 publicada. O conserto é de `modulos.cjs`. Conferido com 112 moldes
  oficiais do Vite, de sete versões: a 0.42.0 quebra em 40, e esta lê todos e acha a entrada. Depois do conserto, 200 mil
  projetos estragados ao acaso foram lidos sem nenhuma quebra.
- **Tela de sair, por dentro da página.** Uma página que troca de endereço sem recarregar (`<Navigate to="/logout">`), ou
  que abre a tela de sair num quadro embutido, passava pela câmera. Agora a página para e espera a resposta do trama antes
  de cada troca. Se for para a tela de sair, a janela fecha antes de a tela montar. O quadro embutido fica em branco
  (`retratos.cjs` e `retratos-preload.cjs`).
- **Projeto servido no próprio endereço de sair.** Um projeto que dissesse ser servido em `/auth/logout` fazia a câmera
  abrir a tela de sair. Agora vale o endereço inteiro, sem descontar o começo.
- **Cartão que sumia.** A lista que dá lugar à filha (`id ? <Outlet /> : <Tabela />`) era tratada como guarda. A mãe com
  tela própria e sem página de índice, no React Router 7, e a rota escrita com `lazy` também ficavam sem cartão. No
  TanStack Router escrito por código, a filha perdia o endereço da mãe.
- **Começo do endereço perdido.** Um roteador que só aparece nos testes, ou num arquivo antigo que ninguém usa, apagava o
  começo do projeto. A mesma palavra em outro ponto da configuração (a opção de um plugin, o endereço de uma API) fazia o
  mesmo. Agora só conta o que pode mesmo trocar o valor.
- **Site ao lado de um manual enorme.** Mais de 600 páginas geradas numa pasta tomavam o lugar do site da pasta vizinha.
  Agora as pastas se revezam na leitura (`leitor.cjs`).
- **Leitura que podia travar.** Um arquivo de página, de rotas ou de configuração, enorme e torto, prendia a leitura por
  até um minuto. O pior caso que sobrou leva pouco mais de um segundo.

**Fica como limite.** O que os revisores apontaram e não muda nesta versão está na seção 5, com o motivo de cada um.

**Não deu para conferir aqui.** O bloqueio de som e de fala na janela dos retratos (não há como ouvir nesta máquina de
testes) e o comportamento no macOS (os testes rodam em Linux e em Windows).

## 5. Limites, ditos com clareza

- **O retrato precisa do projeto rodando neste computador.** O trama não põe o projeto no ar sozinho: quem roda é a pessoa.
- **O retrato abre a tela como a pessoa abriria.** Se abrir uma tela já faz alguma coisa no projeto (marcar um aviso como
  lido, contar uma visita), o retrato também faz. Vale para o projeto em desenvolvimento, neste computador.
- **Tela de sair só é reconhecida pelo endereço.** `/sair`, `/logout`, `/signout` e parecidos. Uma tela que encerra a sessão
  com outro endereço, ou por um pedido feito por trás ao abrir, é fotografada como as outras, e a pessoa teria de entrar
  de novo. A palavra vale em qualquer pedaço do endereço: num projeto servido em `/logout/`, nenhuma tela ganha retrato.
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
- **O caminho inteiro no app, com o projeto no ar, foi provado com dois projetos React com rotas.** Para os outros tipos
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
- **O começo do endereço só vale como texto fixo e sem dúvida.** Se ele vem de uma variável, de uma conta, de um "se",
  de uma constante, de um valor que só existe na versão publicada, ou de uma configuração montada por partes
  (`mergeConfig`), o trama não adivinha: os cartões usam o endereço sem começo. O mesmo quando as telas do projeto não
  dividem todas o mesmo começo (dois apps na pasta, dois roteadores). Do roteador, o trama entende o texto fixo e
  `import.meta.env.BASE_URL`. Com a lente na cópia de um agente, vale o começo escrito na cópia.
- **Site numa pasta comum com páginas fora dela.** Se há páginas em `docs/` e em outra pasta, o trama não escolhe uma
  das duas: o endereço de cada página leva o nome da pasta.
- **O guarda de login é reconhecido pelo que mostra.** Se, fora as filhas, ele só mostra uma espera ("Carregando…"), a ida
  para o login ou um "sem acesso" curto, não vira cartão. Com uma tela de erro completa no mesmo arquivo, ainda vira.
- **Página de entrada com mais de 400 KB** (uma imagem escrita dentro do HTML, por exemplo) não é lida.
- **Site e manual gerado dentro da mesma pasta de cima** (`apps/site` e `apps/manual`): a aba pode dizer que leu uma parte
  do projeto, mesmo tendo lido o site inteiro.
- **Roteador de `#`** (HashRouter, `createWebHashHistory`) ainda não tem os endereços lidos.
- **Pedaços paralelos do Next** (`@equipe`) ainda podem virar cartão, com o endereço da pasta de cima.
- **Pedaço composto no endereço** (`usuarios-[grupo]`) não tem exemplo pedido.
- **Site sem Vite com páginas na raiz e em `public/`.** As de `public/` saem com `/public/` no endereço.
- **De quem é o endereço.** Um servidor de outro projeto, rodado fora do trama no endereço de costume deste, só é
  desmascarado quando a pessoa abre o Editor de telas.
- **Depois de uma mudança só de estilo,** vista com a aba aberta, a visita seguinte pode tirar uma rodada a mais.
- **A IA que abre uma tela lê os textos dela.** É assim que ela trabalha no editor. O exemplo digitado e as fotos não vão.
- **Nas páginas do projeto,** link que abre outro programa (e-mail, telefone), acesso direto a pastas do computador,
  gravação da tela e USB ficam negados.
- **Som e fala na janela dos retratos, e o macOS,** não foram conferidos nesta máquina de testes.

## 6. Onde está o código

- Regras: `src/data/telasProjeto.ts` (telas, ordem, endereço, lugar dos cartões, tela de sair) e `src/data/telasParaIA.ts`
  (o que a IA recebe).
- Leitor: `electron/sistema/entradas.cjs` (rotas, rota-mãe e o que cada roteador diz do começo),
  `electron/sistema/comeco.cjs` (a regra do começo: quem decide, e o que vale como texto fixo na configuração),
  `electron/sistema/paginas.cjs` (sites de HTML simples), `electron/sistema/leitor.cjs`
  (a pasta, a assinatura do código) e `electron/sistema/vigia.cjs` (aviso de mudança só de estilo).
- Câmera: `electron/retratos.cjs` e `electron/retratos-preload.cjs`. Ponte: `window.trama.retratos` em `electron/preload.cjs` e `src/platform.ts`.
- Tela: `src/components/telas/TelasDoProjeto.tsx`, `retratos.ts`, `guardado.ts`, `AchouTelas.tsx`, `telasIA.ts` e
  `src/styles/telas-projeto.css`. A aba entra por `src/data/frotaPorDentro.ts`, `TopoDentro.tsx` e `Workspace.tsx`.
- Projeto parado: `src/components/telas/useRodar.ts`, `Telas.tsx`.
- Sessões e permissões: `electron/accounts.cjs` (`harden`) e `electron/browser.cjs` (`guardWebviews`).
- IA: `electron/tools.cjs` (as duas ferramentas e o texto de orientação) e `src/ai/tools.ts`.
- Exemplo da versão web: `public/exemplo-*.html` e `public/exemplo-telas.css`.
