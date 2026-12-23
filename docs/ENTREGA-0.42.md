# Entrega da 0.42: Editor de telas, parte 1

Este arquivo conta o que entrou, onde ficou, como foi provado e o que ainda é limite. A versão está no ramo de trabalho como
0.42.0. **Ela não foi publicada.** Só sai com a palavra do dono.

**Como ler:** ✅ pronto e testado · 🟡 funciona, com um limite · ➖ ficou de fora, com o motivo.

## 1. O que entrou

| Peça | Onde ficou | Situação | Observação |
|---|---|---|---|
| Abrir a tela do projeto dentro do workspace | Frota → Workspace → botão **Telas** no cartão do projeto, no projeto por dentro e no cartão da tarefa | ✅ | É uma janela solta: move, muda de tamanho e expande. No cartão da tarefa abre a cópia do agente. |
| Rodar o projeto para mostrar a tela | Dentro da janela, botão "Rodar o projeto" | ✅ | Usa o comando do próprio projeto. Site simples roda com `npx --yes serve .`. Também aceita um endereço que já esteja rodando neste computador. Em página de fora o editor não mexe. |
| Achar a linha do código pelo clique | `src/data/telas/achar.ts` | ✅ | React 19, React 18 e HTML simples. Quando há mais de um lugar possível, ele não grava: manda para a IA. |
| Esticar pelos oito pontos e mexer no espaço arrastando | `src/data/telas/pagina.ts` | ✅ | Setas do teclado mudam de 1 em 1, com Shift de 8 em 8. |
| Painel de ajustes | `src/components/telas/Painel.tsx` | ✅ | Abas Básico, Medidas, Cores, Texto, Borda, Sombra e Alinhar. Todos os ajustes têm teste. |
| Cores e sombras do próprio projeto primeiro | `src/data/telas/tema.ts` | ✅ | Lê as variáveis do CSS e o tema do Tailwind. |
| Trocar um texto com dois cliques | `pagina.ts` e `sessao.ts` | ✅ | Só grava quando o texto está escrito num lugar só do código. |
| Código ao lado, com o que sai e o que entra | `src/components/telas/Codigo.tsx` | ✅ | Um fio liga a parte da tela à linha. |
| Código em outra janela do workspace | Botão ao lado do nome do arquivo | ✅ | O fio continua ligando as duas janelas. |
| "Onde isso vale" | Embaixo do código | ✅ | Diz quantos lugares mudam juntos, e só diz o número quando a contagem é certa. "Só neste" vai para a IA. |
| Salvar com conferência | `src/data/telas/sessao.ts` | ✅ | Grava, espera a tela recarregar e compara. Se não bater, ou se o projeto parar de montar, volta o arquivo e avisa. Nada é gravado sem um gesto da pessoa. |
| Desfazer devolve o arquivo igual | `sessao.ts` | ✅ | Conferido byte por byte nos testes. |
| Gravar em Tailwind, no estilo da peça, no arquivo de estilos e em texto | `tailwind.ts`, `css.ts`, `codigo.ts`, `planejar.ts` | ✅ | Tailwind 4 e 3. |
| Um formato só de mudança, para a mão e para a IA | `Sessao.operacoes()` e `Sessao.aplicar(ops)` | 🟡 | Está pronto por dentro e é o que a mão usa. A IA ainda não usa: é a base das próximas partes. |
| Pedir à IA o que o trama não tem certeza | Botão "Pedir à IA" | ✅ | Abre a Nova tarefa com o arquivo, a linha e o valor. |
| Versão web (demonstração) | A mesma janela, em cima de uma loja de exemplo | ✅ | Nada sai do navegador. |
| Guia de uso com imagem | Ajuda → "Editor de telas" | ✅ | Print em `public/guia/editor-telas.png`, refeito por `tests/guia-telas-0.42.mjs`. |

## 2. Como foi provado

| Teste | O que confere | Resultado |
|---|---|---|
| `tests/telas-dados-0.42.mjs 60` | As regras que acham a linha e escrevem no código, com 60 rodadas de casos sorteados | 234 conferências, tudo certo |
| `tests/telas-revisao-0.42.mjs` | O que a revisão independente achou: quem manda gravar, o que vira código, aviso torto, conferir depois de gravar, desfazer o salvo, arquivo que muda por baixo, e a porta que já tem dono | 68 conferências, tudo certo (70 no Windows, que tem o endereço `::1`) |
| `tests/telas-pagina-0.42.mjs` | O que roda dentro da página: escolher, esticar pelas oito alças, escrever, teclado, e ler as cores e sombras do projeto | 62 conferências, tudo certo |
| `tests/telas-tela-0.42.mjs` | A janela inteira na versão web, em 1024×640, 1280×720, 1440×900 e 1920×1080, com todos os ajustes do painel e as cores do projeto vindo primeiro | 87 conferências, tudo certo |
| `tests/telas-projetos-0.42.mjs react html` | Do clique até o arquivo gravado, em projetos montados na hora. Inclui um projeto que para de montar | 51 conferências, tudo certo |
| O mesmo teste com quatro projetos de verdade | React 19 com Tailwind 4, React 18 com Tailwind 3, Next 16 e HTML simples | 155 conferências, tudo certo |
| `tests/telas-app-0.42.mjs` | O aplicativo de verdade: rodar o projeto, mexer, salvar, desfazer, soltar o código, pedir à IA, abrir a cópia de um agente, página que imita o editor, página de fora e outro projeto na mesma porta | 62 conferências, tudo certo |

No Windows de verdade (máquina do GitHub) rodaram as regras, a revisão e o aplicativo inteiro: 234, 70 e 62 conferências, tudo certo.
O instalador de teste, a atualização a partir da 0.41.2 e a Frota também passaram lá.

Além disso, os testes da Frota, do projeto por dentro, do Projeto de casa e das outras telas rodaram de novo com a versão junta,
sem nenhum erro.

Dois defeitos apareceram na primeira conferência e foram consertados, cada um com um teste que falhava antes:

- **Letras perdidas.** Quem dava dois cliques num texto e já saía digitando perdia as primeiras letras. Agora elas esperam e entram.
- **Borda nova não entrava.** Num botão sem borda, aumentar a grossura não fazia nada. Agora a borda nasce lisa e aparece.

Um terceiro apareceu só no Windows de verdade, na primeira vez que o teste do aplicativo rodou lá:

- **Porta ocupada que parecia livre.** No Windows, o servidor de um projeto costuma atender só no endereço novo do computador (`::1`). O trama conferia a porta pelo endereço antigo (`127.0.0.1`), achava que estava livre e dizia "O projeto está parado" com outro projeto no ar. Agora ele tenta entrar na porta pelos dois endereços antes de dizer que está livre (`portaLivre` em `electron/rodar.cjs`). O aviso de porta ocupada do botão Rodar dos cards usa a mesma regra e melhora junto.

## 3. A revisão independente

Dois revisores que não escreveram o editor leram o código tentando quebrá-lo. Um olhou a página, a janela e a segurança. O outro
olhou o caminho que escreve no código. Acharam 22 pontos, 6 deles graves. Todos os graves e médios foram consertados, cada um com
um teste que falhava antes.

**Quem manda gravar**

- **A página não manda mais no trama.** Um script dentro da página do projeto (uma biblioteca, um anúncio) conseguia imitar os avisos do editor e mandar gravar. Agora gravar, desfazer e refazer só acontecem por um gesto da pessoa: um botão do trama, ou uma tecla que o próprio trama vê antes de a página receber.
- **Tudo o que a página avisa passa por uma porta** (`src/data/telas/aviso.ts`). O que não tem a forma certa é jogado fora, sem derrubar o editor.
- **Só valor que o editor saberia escrever vira código.** Um texto qualquer no lugar de uma cor, de uma sombra ou de um nome de propriedade não entra, nem como pedido para a IA.
- **O editor só se liga a endereços deste computador.** Se a página vai para fora (um login, um link), ele avisa, não mexe e não guarda aquele endereço. O botão "Voltar ao projeto" traz a tela de antes.

**Salvar com certeza**

- **"Conferido" só quando conferiu.** Se a página não responde, o trama diz isso com clareza: antes de gravar, não grava; depois de gravar, mantém o arquivo e pede para a pessoa olhar. Ele não culpa mais uma gravação certa.
- **O projeto parou de montar.** Se o código gravado derruba a tela, o trama percebe pelo aviso de erro do próprio projeto (Vite e Next) e volta o arquivo sozinho. A mudança continua esperando.
- **O arquivo mudou enquanto você mexia.** O trama leva as mudanças para o texto novo, mostra na tela e pede para salvar de novo. Ele não grava na mesma hora.
- **Linhas trocadas de lugar.** Se alguém reordenou o arquivo, a mudança acompanha o elemento certo ou fica sem lugar. Ela não vai mais para o vizinho.
- **Desfazer o que foi salvo** não perde mais o que estava para refazer.

**Escrever no código**

- **Classe que cuida de mais de uma coisa (Tailwind).** Quando quem manda no tamanho da letra é uma classe que traz outra coisa junto (um `text-3xl`, que traz a altura da linha, ou a classe de um plugin), ela fica, e a nova entra ao lado. Antes ela saía e levava o resto.
- **Componente com tipo no nome.** Num `<Lista<Item>>`, a classe não entra mais no meio do nome.
- **Svelte e Astro.** Um `>` dentro de `{ }` fazia o trama ler a abertura pela metade. Agora ele percebe e não escreve uma segunda `class`.
- **Conta do projeto.** `marginTop: -recuo` é uma conta do projeto. O trama não troca por um número: manda para a IA.
- **Altura da linha.** Em `style={{ }}`, `lineHeight: 30` quer dizer 30 vezes a letra. Agora sai `'30px'`.
- **Maiúsculas no arquivo de estilos.** `.Card` e `.card` são classes diferentes. O trama muda a que a página apontou.
- **`class=a` sem aspas.** Quando entra a segunda classe, o valor ganha aspas.
- **Classe colada.** Classe nova ao lado de `{nome}` ou `${base}` saía grudada. Agora leva o espaço.
- **"Onde isso vale".** A frase só diz "Muda os 3 lugares" quando a contagem é certa. Na dúvida, diz "Muda todo lugar que usa Botao", sem número.
- **Pastas em que o trama não grava.** `node_modules`, `.git` e pasta gerada ficam de fora com qualquer caixa de letra e qualquer barra. Um atalho que leve até lá, ou para fora do projeto, também não passa.

**Na página**

- **Setas e clique rápido.** Apertar a seta e clicar logo em outra parte não leva mais o valor para a parte errada.
- **Teclado de outros idiomas.** Em japonês, chinês e coreano, o Enter que escolhe a palavra não fecha mais o texto pela metade.
- **Puxão interrompido.** Se o navegador tira o mouse do meio de um puxão, ele termina, em vez de ficar preso.
- **Animações.** O que uma animação está mexendo fica fora da conferência, porque o valor muda sozinho.

## 4. O que mudou em relação ao desenho aprovado

- **"Duplicar" virou "Trocar o texto".** Duplicar muda a estrutura da tela, e isso é da parte 3.
- **Não há controle de zoom.** A página é reduzida sozinha para caber na janela.
- **"Só neste" passa pela IA.** Mudar um cartão só, numa lista feita por repetição, exige mexer na lógica. Um agente faz isso com segurança.
- **Arquivo mudado por fora.** O trama nunca passa por cima do que mudou por fora. Ele leva as suas mudanças para o texto novo e pede para salvar de novo.

## 5. Limites, ditos com clareza

- **Vue, Svelte e Astro não foram testados num projeto de verdade.** Entram na parte 2.
- **Estilos em scss, less ou escritos dentro do JavaScript** vão para a IA. O trama não grava neles.
- **O painel de ajustes flutua** perto da parte escolhida e pode cobrir as vizinhas. Dá para arrastar pelo título, e ele fica onde você deixar.
- **Salvar pode demorar** até 9 segundos para dizer que a tela não bateu, porque ele espera a página recarregar.
- **A lista de telas** não mostra endereços com `#` nem com partes que mudam, como `/pedido/123`.
- **Na cópia de um agente,** o primeiro "Rodar" instala as dependências lá dentro. É de propósito: ligar na pasta do projeto principal deixaria o agente escrever nela.
- **Inserir, mover, duplicar e apagar peças** não fazem parte desta entrega.
- **Um script dentro da página do próprio projeto ainda consegue propor mudanças.** Elas ficam esperando, aparecem na contagem e no código ao lado, e só vão para o disco se a pessoa salvar. Fechar isso de vez pede rodar o roteiro do editor separado da página. Está anotado como endurecimento.
- **Na conferência depois de salvar,** se só uma parte dos elementos some da tela, os que ficaram bastam para dizer "conferido".
- **Em arquivo .html,** `&copy` e `&reg` sem o ponto e vírgula ficam como estão no texto.
- **Degradê em Tailwind.** Se o fundo vem de uma classe que não começa com `bg-` (a de um plugin, por exemplo), ao pôr um degradê essa classe ainda sai.
- **Componente importado com outro nome.** Quando só há uma parte na tela e o trama não consegue contar os usos, a frase diz "Muda só este". A mudança pode valer em outras telas que usam o mesmo componente.
- **Comentário dentro do JSX** (`{/* ... */}`) ao lado de um texto pode fazer o trama mandar a troca de texto para a IA.

## 6. Onde está o código

- Regras: `src/data/telas/` (`achar`, `aviso`, `codigo`, `css`, `tailwind`, `tema`, `valores`, `planejar`, `linhas`, `mapa`, `gente`, `sessao`, `pagina`).
- Tela: `src/components/telas/` e `src/styles/telas.css`.
- Fora dessas pastas: `electron/projeto.cjs` (`proj:onde`, só leitura), `electron/browser.cjs` (`live:teclas`: os atalhos vistos pelo trama), `electron/rodar.cjs`, `electron/terminal.cjs`,
  `src/data/porSalvar.ts`, `src/data/frotaAbertos.ts`, `src/components/frota/Abertos.tsx` e `Nos.tsx`.
- Dívida anotada: existem dois escritores de CSS, o do editor (`src/data/telas/css.ts`) e o do card antigo de edição visual (`cssPatch`).
