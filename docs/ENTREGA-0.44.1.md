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

A rodada final entra aqui antes da publicação.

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
