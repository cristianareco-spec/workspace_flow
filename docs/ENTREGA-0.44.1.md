# Entrega da 0.44.1: as quatro pendências que o dono mandou fazer

Este arquivo conta o que entrou, onde ficou, como foi provado e o que ainda é limite. A versão é a 0.44.1,
**publicada em 25/12/2026** com a palavra do dono. Ela conserta o que estava na lista de limites da 0.42.1 e da 0.43.0.

**Em uma frase:** a versão web não fica mais em branco, as contas do navegador do trama ficam cifradas no disco, as
licenças aparecem no visual do trama e o guia mostra as telas de hoje. Tirar as fotos mostrou defeitos antigos nos cards, e
eles foram consertados junto.

**Como ler:** ✅ pronto e testado · 🟡 funciona, com um limite.

## 1. O que entrou

| Peça | Onde ficou | Situação | Observação |
|---|---|---|---|
| Versão web: recarregar dentro de um espaço | `vite.config.ts` | ✅ | A página ficava em branco num endereço com duas partes, como `/espacos/abc`. O build agora tem duas portas: `index.html`, com endereços que valem em qualquer página, e `app.html`, que o app do computador abre do disco. O endereço do app não mudou: ninguém perde dados. |
| Contas do navegador do trama, cifradas no disco | `electron/cifra-contas.cjs` | 🟡 | O que mantém a pessoa dentro de cada site passa a ficar cifrado, com a chave que o Windows guarda para a conta dela. As contas que já estavam salvas são gravadas de novo uma vez só, na primeira abertura. Ninguém precisa entrar de novo. |
| Licenças no visual do trama | `electron/pergunta-segura.cjs` e `electron/pergunta/` | ✅ | Liberar uma pasta, a IA, um site ou um comando perguntava na caixa do Windows. Agora é uma camada do trama por cima da janela. |
| Confirmações que faltavam | Novelos, Espaços, Ajustes e cards de código | ✅ | Também saíram da caixa do Windows. |
| Novelos: a ficha do cartão Casa | `electron/tools-novelo.cjs` | ✅ | Os novelos não sabiam ler esse cartão. O teste antigo que falhava desde a 0.41.2 passa inteiro. |
| Fotos do guia | `public/guia/` | ✅ | 52 fotos antigas foram tiradas de novo, com o código desta versão, e os textos que não batiam com a tela foram acertados. |
| O projeto da pessoa abre com os números dele | `canvas/semExemplos.ts` | ✅ | No app instalado, os modelos chegam sem números de exemplo. O quadro montado a partir da pasta e o do assistente de marketing caíam na mesma regra, e abriam zerados. Agora o que é da pessoa fica. |
| Escolher um card não mexe no que está dentro | `src/index.css` | ✅ | Fase, card do pipe, CRM, novelo e pino empurravam o conteúdo quando escolhidos, e a aba Equipe do novelo ficava vazia. |
| Cards cujos estilos brigavam | folhas de `src/styles/` | ✅ | Linha do tempo, equipe, aprovações, comentários, commits, Raio-X, relatório de QA, Sessões, contas dos agentes e Ambientes. Duas peças diferentes tinham o mesmo nome de estilo, e uma estragava a outra. |
| Detalhes dos cards | `nodes2.tsx`, `Graficos.tsx`, `scene.ts` e outros | ✅ | A etiqueta dos dados e o botão de recolher não são mais cortados, o gráfico fica certo em qualquer zoom, o grupo ganhou a moldura de volta, e o azul antigo saiu do manual, do boletim e da cena 3D. |

## 2. A segurança, em regras

- **A pergunta de licença só a pessoa responde.** Ela é outra página, em outro processo e em outra sessão. A tela do
  quadro, os sites e a IA não leem nem clicam nela.
- **O clique que já vinha no caminho não vale.** Os botões acordam depois de meio segundo. Esc é "não".
- **A da IA começa no "não".** Quem aperta Enter sem ler não libera nada.
- **Nunca fica sem dono.** Se a camada não abrir, a caixa do Windows assume com o mesmo texto.
- **As contas cifradas não têm volta.** Uma versão anterior do trama, instalada por cima desta, não lê as contas que esta
  gravou: a pessoa entraria de novo em cada site. Os espaços, os quadros e os ajustes não mudam.

## 3. Como foi provado

Tudo foi rodado em 25/12/2026, no código final (`aec79cf`). Depois dele só mudaram documentos e a espera de um teste.

| Rodada | Resultado |
|---|---|
| Regras, sem tela (127 arquivos) | Os 127 passaram. |
| Telas no navegador (128 arquivos) | Todos passaram: 119 com três de cada vez, e nove refeitos sozinhos, porque medem tempo e esta máquina estava cheia. Em um deles, `topo-tela-0.42`, o erro era do teste, que media a página antes de ela chegar. Consertado, são 3784 conferências. |
| App de verdade no Linux (42 arquivos) | Todos passaram: 41 na rodada, e `processos-app-0.37` sozinho, que tinha estourado o tempo. 14 deles abriram o app empacotado (`APP_ASAR`), que é o que vai no instalador. Os outros abrem a pasta do projeto. |
| Licenças no visual do trama | `pergunta-segura-0.44`: 22 conferências, no app empacotado. |
| Contas cifradas no disco | `contas-cifradas-0.44`: 12 conferências. O valor aparece no arquivo antes da trava, some depois dela, e todo cookie continua igual. |
| Versão web que recarrega | `web-recarregar-0.44`: 26 conferências. |
| Cards | `cards-certos-0.44`: 56 conferências, com cada card medido antes e depois de escolhido. `estilos-sem-choque-0.44` leu os 2886 nomes de estilo do app. |
| Debug, terminal e Casa | O motor do Debug (44), a janela dele (80), a API (33), o terminal (12) e a Casa em 3D, em partes: tudo passou. |
| Blindagem do app empacotado | `blindagem-app`: 9 conferências. Ele abre inteiro, e recusa abrir com porta de depuração. |
| Windows de verdade (GitHub) | Passaram os quatro trabalhos: o instalador, a Frota, a atualização da versão anterior para esta e os testes do app. |
| Tipos, regras de escrita e montagem | `tsc -b`, `oxlint` nos arquivos tocados, `voz-0.38` (530 arquivos) e a montagem da versão, sem erros. |

As fotos novas do guia foram olhadas uma por uma antes de entrar.

## 4. Limites, ditos com clareza

- **Só o cookie é cifrado.** É ele que mantém a pessoa dentro do site. O que cada site guarda por conta própria
  (`localStorage`, imagens, rascunhos) continua no disco como em todo navegador do tipo do Chrome.
- **Quem usa a mesma conta do Windows** consegue abrir o trama e estar dentro dos sites. A cifra protege o arquivo
  copiado para outro computador ou lido por outra conta.
- **O instalador ainda não tem assinatura digital.** O Windows avisa na primeira vez: "Mais informações" e "Executar assim
  mesmo".

## 5. Onde está o código

- Versão web: a peça `trama-portas` em `vite.config.ts`. Teste: `tests/web-recarregar-0.44.mjs`.
- Contas: `electron/cifra-contas.cjs` e a trava `enableCookieEncryption` em `package.json`. Teste: `tests/contas-cifradas-0.44.mjs`.
- Licenças: `electron/pergunta-segura.cjs` e `electron/pergunta/`. Teste: `tests/pergunta-segura-0.44.mjs`. Os testes
  respondem por `tests/apoio/pergunta.mjs`.
- Cards: `src/data/projectBoard.ts`, `src/data/liveData.tsx`, `src/screens/canvas/` e `src/styles/`. Testes: `tests/cards-certos-0.44.mjs`
  (cada card medido na tela, e de novo depois de escolhido), `tests/modelos-sem-exemplo-0.39.mjs` e `tests/estilos-sem-choque-0.44.mjs`,
  que lê o app inteiro e acusa dois componentes com o mesmo nome de estilo.
- Fotos do guia: `tests/guia-antigas-0.44.mjs` (27 fotos na versão web), `tests/guia-antigas-dev-0.44.mjs` (21 do modo dev e da
  cena 3D) e `tests/guia-antigas-app-0.44.mjs` (5 no app de verdade). Cada uma aceita os nomes das fotos que se quer refazer.
