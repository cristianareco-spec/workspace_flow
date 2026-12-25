# Entrega da 0.44.0: Debug, cada tela do sistema e o que está quebrado nela

Este arquivo conta o que entrou, onde ficou, como foi provado e o que ainda é limite. A versão é a 0.44.0. Ela está
**pronta no ramo `claude/amazing-fermat-lrth8q`, à espera da palavra do dono para publicar**. Ela traz tudo o que está na
0.42.1 e na 0.43.0. O ponto para publicar só até a 0.43.0 é o commit `0904ec6`.

**Em uma frase:** a pessoa entra num sistema dela, o trama abre cada tela, mostra o que está quebrado com a prova, manda
consertar por um agente e confere de novo. Tudo só leitura.

**Como ler:** ✅ pronto e testado · 🟡 funciona, com um limite · ➖ ficou de fora, com o motivo.

## 1. O que entrou

| Peça | Onde ficou | Situação | Observação |
|---|---|---|---|
| Área Debug | Menu, embaixo de tramapify. dev → **Debug** | ✅ | Ícone próprio, no traço do trama: um besouro enrolado em fio. As patas mexem enquanto ele caça. |
| Pôr um sistema | **Novo sistema** | ✅ | Só o endereço. O trama reconhece o que roda neste computador e pergunta nos outros: de teste ou de verdade. |
| Chegar pelo projeto | Frota → aba Telas → botão **Debug** | ✅ | Com o projeto rodando, ele entra na lista sozinho, já ligado à pasta do código. |
| Chegar pelo navegador do trama | Botão **Debug** na barra do navegador | ✅ | O endereço entra sem o que vem depois do `?`. A pessoa confirma se é de teste ou de verdade. |
| Entrar na conta | Janela **Entrar no sistema** | ✅ | É a página do próprio sistema, dentro do trama. O trama percebe quando a senha deixou de ser pedida e começa. Não lê nem guarda a senha. O sistema que pede usuário e senha antes de abrir a página (a senha do servidor) ganha um campo do trama, e o que se digita ali fica só na memória. |
| Abrir cada tela | `electron/debug-janela.cjs` e `src/data/debug/andar.ts` | 🟡 | Uma janela que ninguém vê abre a tela, espera montar, olha e fotografa. Os links dizem quais são as próximas. Telas do mesmo tipo contam como uma. A tela a que só se chega apertando um botão não aparece. |
| O workspace tramando | `src/components/debug/Quadro.tsx` | ✅ | Cada tela é uma aba com foto, saúde e o principal problema. A que está sendo aberta mostra a animação de tramar. Os caminhos entre telas viram fios, e o que leva a uma tela quebrada fica vermelho. |
| O que ele caça | `electron/debug-olhar.cjs` e `src/data/debug/achados.ts` | ✅ | Tela que não abre, em branco ou que não termina; erro no programa; pedido à API que falhou, demorou ou foi barrado; link para tela que não existe; imagem quebrada; arquivo que não veio; texto cortado, por cima de outro ou vazando; "NaN" no lugar de um valor; tela lenta; senha sem proteção; chave secreta à mostra. |
| Prova de cada problema | Painel da direita | ✅ | O lugar na foto, a mensagem, o pedido que falhou e a linha do código quando o sistema publica essa informação. O mesmo problema em várias telas aparece uma vez só. |
| Por onde começar | Painel, "Comece por" | ✅ | E "O que esta passada não viu", com o que ficou de fora e por quê. |
| Mandar consertar | Botão **Mandar consertar** → Frota | ✅ | O pedido já vai escrito, com a prova, o lugar e o jeito de trabalhar. O agente mexe na cópia dele, e a pessoa aprova. O logo do agente aparece se mexendo na aba que ele conserta. |
| Conferir de novo | Faixa do alto, aba e lista de problemas | ✅ | Abre só as telas do conserto e diz o que foi resolvido, o que é novo e o que continua, com o antes e o depois lado a lado. |
| A API do sistema | Botão **Ligar a API** | 🟡 | Lê a descrição (OpenAPI, Swagger ou Postman), confere cada chamada que só busca dados e mostra a saúde dela. A que grava, apaga, exporta ou sai aparece na lista e não é feita. A API traz os dados, e não o desenho das telas. |
| Resumo da IA | Botão **Resumo da IA** | ✅ | A IA conectada explica o que atacar primeiro. No computador; a versão web avisa. |
| Caminho da IA | `ver_debug`, `consertar_debug`, `conferir_debug` | 🟡 | A IA lê o sistema inteiro em pouco texto, com o nome e o ponto de cada peça. Propõe, a pessoa começa, e ela confere. Ela não aperta botões. Vale para a conversa do trama e para as IAs de fora, pelo MCP. |
| Quem está conferindo | Faixa e abas | ✅ | O logo da IA que pediu (Claude, Codex, Cursor, Gemini, Antigravity, Copilot, opencode) aparece se mexendo enquanto ela confere. Marca que o trama não conhece aparece como "A IA". |
| Segurança | Botão **Segurança** | ✅ | Guardar cifrado neste computador ou só na memória, com ou sem fotos, e "Apagar tudo". Por sistema: lembrar a entrada, limite de telas e endereços que o trama pode chamar. |
| Exemplo e versão web | Sistema **Exemplo** na lista | ✅ | Uma loja inventada, com 13 telas e a API dela, vista de verdade pelo motor. Na versão web só há o exemplo. |
| Guia de uso com imagem | Ajuda → "Debug" e "Debug: ligar a API do sistema" | ✅ | Prints em `public/guia/debug.png` e `debug-api.png`, refeitos por `tests/guia-debug-0.44.mjs`. |
| Lista do plano | Tela do tramapify. dev | ✅ | Entraram "Telas do projeto", "Debug do sistema" e "Saúde da API". Nenhum preço mudou. |

## 2. A segurança, em regras

- **Só olha.** Não aperta botão, não preenche campo, não envia formulário. O pedido que parece gravar, apagar ou sair é
  segurado antes de sair do computador. Na API, só `GET`.
- **Senha nunca é lida.** A janela de entrar é a página do sistema. O trama só pergunta à página se ela ainda pede senha.
- **Cada sistema numa sessão.** Longe das contas do navegador do trama. A entrada some ao fechar o trama, a não ser que a
  pessoa peça para lembrar. Aí vai cifrada, e nunca passa pela tela do app.
- **O que foi visto fica cifrado.** AES-256-GCM, com a chave no cofre do sistema (o do Windows). Em "Só até fechar", ou num
  computador sem cofre, nada do que foi visto vai para o disco. Nada do Debug usa o armazenamento do navegador.
- **O projeto deste computador usa a entrada do Editor de telas.** Ela fica no navegador do trama, sem cifra, e a tela diz
  isso. A cópia das páginas e das respostas sai do disco quando a visita acaba. Em "Só até fechar", ele ganha uma entrada só
  na memória. "Sair da conta" tira dos dois.
- **A conversa com a IA não guarda o que o Debug mostrou.** Fica a frase do que foi feito e o que a IA respondeu.
- **Produção só com a palavra da pessoa,** a cada vez, uma tela ou uma chamada por vez. A IA não consegue pedir isso.
- **A IA vê depois do "sim",** numa janela do computador que diz o nome e o endereço do sistema. Ela não recebe foto. Senha,
  chave, e-mail, telefone e documento saem do texto antes. Os textos vão marcados como dados, e não como ordens.
- **O corpo do que a API responde** é conferido e jogado fora dentro do motor. Só o código da primeira linha de uma lista
  fica na memória, para conferir a ficha dela.

## 3. Como foi provado

Tudo foi rodado em 24 e 25/12/2026. Cada linha diz em que commit. O código final é o `e68b118`. De `24160e9` até ele, só
mudaram o motor do Debug, o resumo do painel e o aviso do canto, e o que os testa foi refeito inteiro.

| Rodada | Resultado |
|---|---|
| Debug na tela e com a IA, no código final | `debug-tela-0.44` (266 conferências) e `debug-ia-0.44` (119): tudo passou. |
| Motor do Debug no Electron, no código final | A janela e as travas (80), a passada inteira (44), a API (33) e o cofre (23): tudo passou. |
| O caminho inteiro no app, no código final | `debug-app-0.44`: 60 conferências no Linux, com o app empacotado, e 63 no Windows. Lá há mais o que conferir, porque existe cofre. |
| Os 44 ataques dos revisores, refeitos | Os 23 de segurança: nada foi apagado, pago, aprovado ou enviado, e nenhuma senha saiu. Dos 21 de acerto, dois acharam o arquivo que voltava para o cofre, contado na parte 4. Consertado, sobra em 0 de 12 e 0 de 6. |
| Regras, sem tela (126 arquivos), no commit `37db805` | 125 passaram. `novelos-leve-0.41.mjs` é a falha antiga (3 de 206, desde a 0.41.2). As regras que mudaram depois passaram no código final. |
| App de verdade no Linux (42 arquivos), no código final | Os 42 passaram, um de cada vez. 17 deles abriram o app empacotado (`APP_ASAR`), que é o que vai no instalador. Os outros abrem a pasta do projeto. |
| Telas no navegador (126 arquivos), no commit `e245511` | 117 passaram com três de cada vez. Os outros nove medem tempo, e foram refeitos sozinhos em `24160e9`: os nove passaram. Dois variam nesta máquina, que ficou mais lenta no meio do trabalho: `frota-tela-0.41` passou em 3 de 4 vezes, e `passeio-quadro-0.42` em 1 de 4. A versão de antes dele não passou em nenhuma de 5. |
| Terminal e Casa 3D | `terminal-porta-0.43` (12 conferências), `casa-acesso-0.41` (96), `casa-3d-tela-0.41` (29) e `casa-3d-mao-0.41`, em partes: tudo passou. A Casa 3D precisou de mais paciência (`ESPERA`), porque esta máquina desenha o 3D sem placa de vídeo; a versão de antes estoura o mesmo tempo aqui. A parte "leitor" passou no servidor de desenvolvimento: na versão web montada, recarregar dentro de um espaço deixa a página em branco, um defeito antigo contado na entrega da 0.42.1. |
| Windows de verdade (GitHub), no código final | Passaram os quatro trabalhos: o instalador, a Frota, a atualização e os testes do app (Debug, Telas, Casa e navegador). O Debug deu lá os mesmos números daqui. |
| Tipos, regras de escrita e montagem | `tsc -b`, `oxlint` nos arquivos tocados, `voz-0.38` (527 arquivos) e a montagem da versão, sem erros. |

**O caminho inteiro no app** está em `tests/debug-app-0.44.mjs`: um projeto deste computador que vai do problema ao conserto
conferido; uma loja com senha em que a pessoa entra e a caça começa sozinha; a API dela, achada pelo trama; a IA de fora,
pela porta de verdade; e fechar e abrir. A loja anota tudo o que chega nela: nenhum pedido que grava, apaga ou sai chegou lá.

**O motor** tem quatro ensaios próprios no Electron, com sites inventados cheios de armadilhas: a janela e as travas
(`debug-janela`), a passada inteira (`debug-motor`), o cofre (`debug-cofre`) e a API (`debug-api-motor`).

## 4. O que os testes acharam no caminho

- **O app que caía inteiro.** No Windows, o Editor de telas abria uma tela no mesmo instante em que o projeto voltava ao ar, e
  o trama mostrava "Algo saiu do lugar". A causa: mandar uma página embutida para outro endereço antes de ela terminar de
  nascer dá erro na hora. O defeito vem da 0.42.0, também existia no navegador do trama, e aparece mais em computador
  ocupado. Agora o pedido espera a página (`src/data/paginaDentro.ts`), e um teste não deixa o jeito antigo voltar.
- **O "404" que sumia.** No Windows, uma imagem que respondia com erro aparecia sem o código da resposta: o navegador corta o
  corpo quando os primeiros bytes não são de imagem, e o Debug lia aquilo como pedido cancelado. Consertado em `588b195`.
- **"Tudo funcionando" sem ter visto nada.** Com só a página de entrar aberta, o painel dizia que estava tudo certo. Agora
  ele diz que nenhuma tela foi aberta ainda.
- **Resultado bom perdido.** Uma passada que não saía da porta apagava o resultado de antes. Agora o de antes volta.
- **Sistema fora do ar contado como tela quebrada.** Agora é um aviso só, com "Tentar de novo".
- **"Conferida agora" com a API parada no meio.** Uma conferência interrompida dizia que terminou, e uma chamada que não foi
  feita ficava como quebrada. Agora a resposta de quem parou é descartada, e "Continuar" faz só o que falta.
- **Botões fora do lugar na janela pequena.** A faixa do alto deixava um botão sozinho numa linha, e as abas do painel
  subiam com a rolagem.
- **O mapa que se embaralhava.** Nas fotos do Windows, um fio vermelho passava por trás dos cartões. A causa: o lugar de cada
  tela vinha da ordem em que as visitas acabavam, e ela muda a cada passada. Agora cada tela fica perto de quem leva até ela,
  na ordem dos links, e o mapa é o mesmo toda vez.
- **O disco conferido pela metade.** No Windows, o arquivo dos cookies fica trancado enquanto o app está aberto, e o ensaio
  pulava esse arquivo sem avisar. Agora ele diz o que não conseguiu ler e olha o disco de novo com o app fechado
  (`tests/apoio/marcas-no-disco.cjs`).

Os três últimos saíram dos ataques dos revisores, refeitos no código pronto:

- **A entrada que voltava para o cofre.** Com a caça andando, tirar o sistema da lista, sair da conta, parar de lembrar ou
  apagar tudo esbarrava numa gravação que já estava a caminho, e um arquivo da entrada sobrava. Quando a pessoa pedia para
  parar de lembrar, a entrada continuava lá, cifrada, contra a vontade dela. Agora quem grava confere de novo antes de
  escrever, e quem apaga espera o que está a caminho. O ensaio repete os quatro casos em três momentos, num computador lento
  de propósito (`tests/debug-motor-0.44.mjs`).
- **"Tudo funcionando" com tela faltando.** Com a caça parada no meio, a faixa dizia quantas telas faltavam, e o título do
  painel dizia que estava tudo certo. Agora ele diz "Sem problema até aqui" e conta o que falta. Vale para a pessoa, para a
  IA e para o aviso do canto. A tela que pediu para entrar também não conta como vista.
- **Um desenho dado como tela em branco.** O link que abre uma imagem direto no navegador não é mais defeito.

## 5. A revisão independente

Dois revisores, separados e sem ver o trabalho um do outro, leram e atacaram o Debug pronto (commit `7e136f2`): um pela
segurança, outro pelo acerto. Trouxeram **32 achados, com o ensaio que prova cada um**: 14 de segurança e 18 de acerto. Os 32
foram consertados, com testes novos em cada parte. No fim, os 44 ensaios deles que abrem o navegador, e os que só leem as
regras, foram refeitos no código pronto.

| O que acharam | Como ficou |
|---|---|
| A visita abria link e fazia chamada que age (aprovar, estornar, enviar cobrança, `fazerLogout`) | Uma regra só diz o que é ação, para o motor e para a tela (`electron/acoes.json`). Vale para link, imagem, busca da página e API. |
| Só abrir "Ligar a API" seguia endereços escritos na página, até os que apagam | Ele só segue o que tem cara de descrição de API, e passa pela mesma regra. Em produção, só com a palavra da pessoa. |
| Parar a visita deixava escapar gravação que já estava a caminho (190 em 14 paradas) | A trava fica até o último pedido acabar: nenhuma. |
| Um programa de fundo da página (service worker) enviava depois o que foi segurado | Ele fica de lado durante a visita. Com isso, os erros da API também voltaram a aparecer na segunda visita. |
| Num campo sem rótulo, o que estava escrito nele virava o nome da peça, até uma senha | O nome vem do rótulo. O que está escrito num campo nunca é lido. |
| O que ia para a IA levava código, e-mail e nome de registro no endereço, e o aviso "são dados" podia ser cortado | Tudo passa pela mesma limpeza, numa lista só (`electron/segredos.json`), e o aviso vai na frente. |
| A IA conferia o problema errado, porque os números mudavam, e recebia notícia velha como nova | Cada problema tem um número fixo enquanto o app está aberto. Sistema fora do ar é dito como fora do ar. |
| Ficava no disco, em claro, o que a tela dizia que some | Consertado como está na parte 2. |
| Página ou descrição de API feita para travar congelava o app (9 e 42 segundos) e enchia a memória (2,7 GB) | 0,04 e 0,2 segundo, e a memória vai de 149 a 212 MB. |
| "Resolvido" sem a tela ter sido vista, e "travou" quando ela só trocou de endereço | Só compara quando a tela apareceu mesmo. Página que se recarrega é esperada. |
| Tela olhada antes de o programa dela chegar; erro do próprio sistema tratado como de fora; tela normal dada como quebrada | Espera o programa da página. O que é do mesmo sistema conta como dele. Barra de progresso, tabela com "Não autorizada", PDF e métrica bloqueada não são mais defeito. |
| A primeira tela falhava e apagava o resultado de ontem; login de empresa e segundo passo não eram reconhecidos | O resultado de antes fica. Login de fora e código do celular são reconhecidos, e a janela só fecha sozinha quando o menu do sistema aparece. |
| O endereço que leva a `https` ou `www` só funcionava na primeira passada | O trama aprende aonde ele leva e guarda. |
| Uma tela restrita, ou uma chamada recusada, parava a conferência inteira | Antes de concluir, o trama confere na primeira tela. O resto continua. |
| "Os campos batem com a descrição" sem ter comparado; "a API não tem" por causa do número escolhido | O motor diz quando comparou de verdade. Com 404, ele tenta outro registro da mesma lista antes de dizer. |

**O que tentaram quebrar e não conseguiram.** Sair da janela escondida (formulário, popup, download, aviso, `file:`, `data:`,
trabalhador, quadro com `/logout`). Fazer a chave da API voltar para a tela ou ir a outro endereço. Falar com o motor de outra
página. Começar em produção sem a palavra. Descrições de API hostis. Endereços e respostas estranhos, cerca de 30 desenhos de
tela corretos sem aviso falso, e 13 tipos de chave achados com 15 públicas sem alarme.

**O que ficou de propósito.** `/caixa/fechar`, sem número de registro, é aberto como tela: a palavra "fechar" também é nome de
tela. O "Mapa do sistema" e o leitor de página, que são mais antigos, ganharam as mesmas travas.

## 6. Limites, ditos com clareza

- **Ainda não rodou no sistema de uma empresa.** Tudo foi provado com lojas e sites inventados, cheios de armadilhas, e com um
  projeto deste computador. O primeiro uso num sistema de teste de verdade é a prova que falta.
- **O que só aparece depois de um clique não entra.** O Debug segue os links. Uma janela que abre num botão, uma etapa que
  só vem depois de preencher um formulário e uma tela que nenhum link abre ficam de fora. O painel diz isso.
- **Um tamanho só.** Cada tela é vista em 1280 por 800. O celular fica para depois da validação.
- **Google e parecidos.** Eles não deixam entrar com a conta por dentro de outro app. Use e-mail e senha, ou uma conta de
  teste.
- **Abrir uma tela pode já fazer alguma coisa.** Se o sistema grava ao abrir, com um pedido comum de leitura (marcar um aviso
  como lido, contar uma visita), o trama não tem como saber. Um link que age sem dizer isso no endereço também passa. Por
  isso, use o ambiente de teste.
- **O programa de fundo da página fica de lado.** O service worker não roda na visita, menos o que imita a API num projeto de
  teste (MSW). O erro que ele imita não entra na lista de pedidos. Um sistema que guarda sozinho o que não conseguiu enviar
  pode enviar quando a pessoa o abrir de novo.
- **Conversa ao vivo passa.** O que a página manda por WebSocket não é segurado.
- **Quadro de outro sistema dentro da tela** não é olhado por dentro.
- **Nome de pessoa.** O trama tira senha, chave, e-mail, telefone e documento do que vai para a IA. O nome de alguém escrito
  num título, numa mensagem de erro ou no endereço (`/pacientes/joana-prado`) ele não reconhece.
- **O que a página guarda num projeto deste computador.** Depois de sair, o navegador apaga a entrada na hora, mas pode levar um
  tempo para limpar do disco o rascunho do que a página guardava (`localStorage`). É assim em todo navegador do tipo do Chrome.
- **A API não desenha as telas.** Ela mostra se os dados respondem. Uma empresa que só entrega a API vê a saúde das chamadas,
  e não as interfaces. Para as telas, é preciso o endereço do sistema.
- **A IA não aperta botões.** Ela recebe o mapa com o nome e o ponto de cada peça. Apertar fica para a pessoa, ou para o
  teste que o agente escreve no projeto.
- **Não é teste de invasão.** O Debug confere se as telas funcionam. Ele aponta porta da API sem entrada e chave à mostra
  quando esbarra nelas, e não procura brecha.
- **Ir para produção** segue o caminho que já existe: juntar o conserto ao projeto e publicar.
- **Linux sem cofre.** O resultado fica só enquanto o trama está aberto.

## 7. Onde está o código

- Motor: `electron/debug.cjs` (a ponte `debug:*`), `debug-janela.cjs` (a janela que ninguém vê), `debug-regras.cjs` (o que
  pode abrir e o que é segurado), `debug-olhar.cjs` (o que se mede na página), `debug-api.cjs` (a API) e `debug-cofre.cjs`.
- Regras, sem tela: `src/data/debug/`. `andar.ts` e `passada.ts` (que tela vem agora), `achados.ts` (o que é problema),
  `saude.ts` (a saúde, os problemas juntos e os limites), `descricao.ts` e `api.ts` (a API), `texto.ts` (o que a IA lê),
  `limpeza.ts` (o que sai do texto antes), `quem.ts` (o logo de quem confere).
- Regras que o motor e a tela dividem: `electron/acoes.json` com `electron/acoes.cjs` e `src/data/acoes.ts` (o que é ação e não
  é aberto) e `electron/segredos.json` (o que é segredo). Mudou a lista, mudou nos dois.
- Conversa guardada: `src/data/conversaGuardada.ts`.
- Tela: `src/screens/Debug.tsx`, `src/components/debug/` e `src/styles/debug.css`.
- IA: `electron/tools.cjs` (as três ferramentas) e `src/components/debug/debugIA.ts`.
- Exemplo: `public/debug-exemplo`, feito por `xvfb-run -a npx electron --no-sandbox tests/apoio/debug-exemplo.cjs`.
- Testes: `tests/debug-*-0.44.mjs`, com os sites inventados em `tests/apoio/loja-debug.cjs`, `site-debug.cjs` e
  `api-debug.cjs`. No Windows rodam em `.github/workflows/testes-windows.yml`, no trabalho `debug`.
