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
- **O que foi visto fica cifrado.** AES-256-GCM, com a chave no cofre do sistema (o do Windows). Computador sem cofre: nada
  vai para o disco. Nada do Debug usa o armazenamento do navegador.
- **Produção só com a palavra da pessoa,** a cada vez, uma tela ou uma chamada por vez. A IA não consegue pedir isso.
- **A IA vê depois do "sim",** numa janela do computador que diz o nome e o endereço do sistema. Ela não recebe foto. Senha,
  chave, e-mail, telefone e documento saem do texto antes. Os textos vão marcados como dados, e não como ordens.
- **O corpo do que a API responde** é conferido e jogado fora dentro do motor. Só o código da primeira linha de uma lista
  fica na memória, para conferir a ficha dela.

## 3. Como foi provado

Tudo foi rodado em 24 e 25/12/2026. Cada linha diz em que commit.

| Rodada | Resultado |
|---|---|
| Rodadas finais | Entram aqui ao fechar a versão. |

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

## 5. A revisão independente

Em andamento. O que ela achar entra aqui ao fechar a versão.

## 6. Limites, ditos com clareza

- **O que só aparece depois de um clique não entra.** O Debug segue os links. Uma janela que abre num botão, uma etapa que
  só vem depois de preencher um formulário e uma tela que nenhum link abre ficam de fora. O painel diz isso.
- **Um tamanho só.** Cada tela é vista em 1280 por 800. O celular fica para depois da validação.
- **Google e parecidos.** Eles não deixam entrar com a conta por dentro de outro app. Use e-mail e senha, ou uma conta de
  teste.
- **Abrir uma tela pode já fazer alguma coisa.** Se o sistema grava ao abrir, com um pedido comum de leitura (marcar um aviso
  como lido, contar uma visita), o trama não tem como saber.
- **Nome de pessoa.** O trama tira senha, chave, e-mail, telefone e documento do que vai para a IA. O nome de alguém escrito
  num título ou numa mensagem de erro ele não reconhece.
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
  `quem.ts` (o logo de quem confere).
- Tela: `src/screens/Debug.tsx`, `src/components/debug/` e `src/styles/debug.css`.
- IA: `electron/tools.cjs` (as três ferramentas) e `src/components/debug/debugIA.ts`.
- Exemplo: `public/debug-exemplo`, feito por `xvfb-run -a npx electron --no-sandbox tests/apoio/debug-exemplo.cjs`.
- Testes: `tests/debug-*-0.44.mjs`, com os sites inventados em `tests/apoio/loja-debug.cjs`, `site-debug.cjs` e
  `api-debug.cjs`. No Windows rodam em `.github/workflows/testes-windows.yml`, no trabalho `debug`.
