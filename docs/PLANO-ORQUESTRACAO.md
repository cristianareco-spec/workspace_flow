# Plano: orquestração de agentes no trama

Status (22/12/2026): **o motor das fases 0 a 5 e as telas estão prontos e testados com IA simulada.** Falta provar com IA de verdade.

Como usar: no quadro, clique com o botão direito num espaço vazio, **Criar aqui…**, **Mutirão**. Também dá para pedir no chat: "chame um mutirão para…".

## A ideia em uma frase

Você dá um **objetivo**. O trama divide em **tarefas**, entrega cada uma ao novelo certo, roda ao mesmo tempo o que dá, confere e te mostra **uma entrega só** para aprovar ou desfazer.

Nome sugerido: **mutirão** ("Chamar um mutirão"). É só sugestão: o nome entra num lugar só do código.

```
Você: "Prepare o lançamento da loja"
        │
   1. PLANO      um novelo líder divide em tarefas e diz o que depende do quê
        │        ← você vê, muda e aprova antes de gastar
   2. TRABALHO   Garimpeiro pesquisa ─┐
        │        Corretor monta CRM ──┼─ ao mesmo tempo
        │        Despachante cria pipe┘
   3. CONFERIR   o app confere o que dá sem IA; o Fiscal confere o resto
        │
   4. ENTREGA    tudo tracejado no quadro → Aprovar ou Desfazer, tudo ou por tarefa
```

## O que já existe (e vai ser aproveitado)

| Já temos | Onde |
|---|---|
| Novelos com ofício, poderes, motor e modelo próprios | `src/data/novelos.ts` |
| Trava única: toda ação passa por permitir, perguntar ou negar | `decidir`, `chamar` |
| Prévia tracejada, aprovar e desfazer | `registrar`, `desfazer` |
| Um novelo passa trabalho para outro, até 3 níveis | `passar_para_novelo`, `podeDelegar` |
| O gasto do ajudante sai do orçamento de quem passou | `delegar` |
| Fiscal com parecer | `revisar` |
| Plantonista, que faz ronda sem gastar IA | `src/ai/plantao.ts` |
| Limites da assinatura lidos do Claude Code e do Codex | `electron/agents.cjs` |

## O que faltava e como ficou

| Faltava | Agora |
|---|---|
| Um novelo por vez | 1, 2 ou 3 juntos, conforme o computador |
| O líder ficava parado, gastando | Quem espera é o app. O líder só planeja e sai |
| O plano era uma lista sem dono | Tarefas com dono, ordem e "pronto quando" |
| Fechou o app, perdeu | Pausa, e continua de onde parou |
| Ferramentas pesadas | Resolvido na fase 0 |
| Leitura do quadro inteiro | Resolvido na fase 0 |

## A regra que economiza mais

**Quem coordena é o app, não a IA.** Escolher a próxima tarefa, esperar, repetir, somar gasto e juntar resultados é código comum: custa zero. A IA só entra para **planejar**, **fazer** e **conferir**.

## Otimização, em ordem de ganho

| # | O que fazer | Hoje | Meta |
|---|---|---|---|
| 1 | **Ferramentas curtas por ofício**: `mover_card`, `criar_card`, `anotar`, com o conjunto completo só para quem desenha | 87 mil letras | menos de 15 mil |
| 2 | **Ler só o pedaço**: `ler_quadro` com fase, tipo ou busca | quadro inteiro | só o que a tarefa usa |
| 3 | **Coordenar sem IA** (a regra acima) | líder esperando | zero gasto na espera |
| 4 | **Relatório curto entre novelos**: status, 5 linhas e os ids do que mudou | até 20 mil letras | até 1,5 mil |
| 5 | **Aproveitar o cache da IA**: parte fixa igual para todos no começo; data, nome e tarefa no fim; o primeiro novelo sai na frente e os outros logo depois que ele começa a responder | cada novelo monta um começo diferente | começo igual |
| 6 | **Conferir primeiro sem IA**: campo vazio, prazo, ligação quebrada, card repetido. O Fiscal só entra se passar | Fiscal sempre | Fiscal uma vez, no fim |
| 7 | **Modelo pelo tamanho da tarefa** (tabela abaixo) | um modelo por novelo | sugestão por tarefa |
| 8 | **Parar cedo**: mesma ação repetida 3 vezes, ou orçamento em 80%, avisa e pausa | só no fim do orçamento | aviso antes |

Os ganhos 1 e 2 valem **já para os novelos de hoje**, mesmo sem mutirão. Por isso vieram primeiro.

### Fase 0: antes e depois

Medido em **letras** de texto enviado, sem gastar IA. Não é a conta em dinheiro: o cache da IA já barateava parte disso. O gasto real em tokens passa a ficar anotado em cada trabalho.

| O que vai para a IA | Antes | Agora |
|---|---|---|
| Ferramentas do Despachante, em toda volta | 88,9 mil | 13,8 mil |
| Ferramentas do Mestre de obras, em toda volta | 90,3 mil | 15 mil |
| Instruções do trama pela assinatura | 31,4 mil (iam duas vezes) | 1,2 mil |
| Ler um quadro com 200 cards | 179 mil (cortado em 120 mil) | 21 mil (lista completa ou por partes) |
| Achar um card nesse quadro | o quadro inteiro | 1 mil |
| Relatório de um ajudante | até 20 mil | até 1,5 mil (até 6 mil se ele só pesquisou) |

O que não mudou: permissões, perguntas, regras de fase, prévia, desfazer e telas.

O orçamento de tokens de cada trabalho agora conta também o cache (o gravado inteiro, o lido por um décimo). Antes, no Claude, essa parte não entrava na conta.

### Qual modelo para qual tarefa

| Tarefa | Sugestão | Preço por 1 milhão de tokens (entrada / saída) |
|---|---|---|
| Classificar, preencher campo, mover, resumir | Haiku 5.5 | US$ 0,10 / 0,50 |
| Pesquisar, montar cards, escrever | Sonnet 5.6 | US$ 2 / 10 |
| Planejar o mutirão, código, conferência difícil | Opus 5.6 | US$ 4 / 20 |

- Preços da chave de API em dezembro de 2026. Na assinatura não há cobrança por token: gasta o limite do plano.
- É sempre **sugestão**: vale o modelo que você escolheu no novelo.
- Antes de misturar modelos, medir a opção simples: o mesmo modelo com menos esforço. Trocar de modelo no meio perde o cache.

## Como ficou por dentro

Um mutirão é um **trabalho comum** com um plano dentro. Cada tarefa é um trabalho filho. Por isso ele já aparece nas telas de hoje, e aprovar e desfazer funcionam igual.

| Peça | O que faz | Usa IA? |
|---|---|---|
| `src/data/mutirao.ts` | regras: confere o plano, ordem, próxima tarefa, orçamento, nova tentativa | não |
| `src/ai/mutiraoMotor.ts` | o coordenador: começa, pausa, continua, para, junta a entrega | não |
| `src/ai/mutirao.ts` | liga o coordenador ao app | não |
| `src/data/receitas.ts` | guardar um mutirão aprovado e usar de novo; 6 receitas prontas | não |
| `src/data/rituais.ts`, `src/ai/rituais.ts` | o que faz um mutirão começar sozinho | não |
| `src/data/reabrir.ts` | o que acontece com cada trabalho ao abrir o app | não |

### Decisões

| Decisão | Por quê |
|---|---|
| **Sem fila de escrita** (estava no plano) | O registro agora é feito na hora exata de gravar. Cada novelo registra só o que ele mudou, então dois podem escrever no mesmo quadro sem fila |
| **Elemento em uso é negado** | Se um novelo está mexendo num elemento, o outro recebe "está em uso" e segue com outra coisa |
| **Sem o campo "área"** (estava no plano) | A regra acima já evita o conflito, sem a pessoa ter de configurar nada |
| **Sem estado novo de trabalho** | Plano pronto e pausa usam a pergunta que já existe: Deixar continua, Não deixar para |
| **Cada tarefa usa a permissão do próprio novelo** | Ninguém ganha poder por estar num mutirão |
| **Card movido por ritual nunca dispara ritual** | É o que impede um laço sem fim |
| **Só a pessoa cria ritual** | A IA não pode se programar para rodar sozinha |

### Quando algo dá errado

| O que houve | O que o app faz |
|---|---|
| Internet ou IA fora do ar | limpa a metade feita e tenta de novo, até 3 vezes |
| Limite da assinatura | pausa e volta sozinho quando o limite renova |
| Conta desconectada ou chave recusada | pausa e pede para você resolver |
| A conferência achou erro | a mesma tarefa volta para conserto, até 2 vezes. Se ainda faltar algo, a entrega diz o que falta |
| O conserto não deu certo | a tarefa entra na entrega com a ressalva do que falta. Quem já dependia dela segue |
| O novelo repete a mesma ação | avisa na 3ª vez e encerra na 6ª |
| A tarefa falhou de vez | quem dependia dela é pulado; o resto segue |
| O orçamento acabou no meio | pausa. Com mais orçamento, a tarefa **termina o que falta**, sem refazer |
| Você fechou o app | pausa; ao abrir, pergunta se continua |
| O arquivo salvo tem algo estragado | só o que estragou sai; o resto da conta abre inteiro |

## Quantos ao mesmo tempo

| Computador | Novelos juntos |
|---|---|
| Modo leve (até 4 GB) | 1 |
| Comum | 2 |
| Forte | 3 |

- Se a memória do computador ficar alta, cai para 1 sozinho.
- Números de partida. Cada novelo pela assinatura abre um programa à parte: falta medir a memória no Windows.
- Perto do limite da assinatura, o mutirão **pausa** e diz quando volta. Não troca para a chave paga sem perguntar.

## Segurança (nada afrouxa)

- Cada tarefa usa a trava do próprio novelo, e nunca mais poder do que o líder tem.
- Apagar e mexer em código sempre pedem permissão. Abrir uma página pede a partir da segunda: quando o novelo já leu algo de fora, um texto lido poderia mandá-lo para outro lugar. As perguntas de todos caem **numa caixa só**.
- Texto lido de fora (site, documento) é tratado como dado, nunca como ordem, inclusive quando passa de um novelo para outro.
- Se quem planejou leu algo de fora, a aprovação avisa, mostra o pedido inteiro de cada tarefa, e toda tarefa pergunta antes de mudar o quadro.
- Perguntas ao mesmo tempo entram em fila: você responde uma de cada vez e nenhuma se perde.
- Orçamento do mutirão inteiro, mostrado antes de começar. No Claude Code e na chave de API ele corta no meio da tarefa. O Codex e o Gemini só dizem o gasto no fim: neles, o corte vale entre uma tarefa e outra.
- Um botão **Parar tudo**, sempre à vista.
- Tudo local: sem servidor. Com o app fechado, nada roda; ao abrir, ele pergunta se continua.

## Fases

| Fase | O que o motor já faz | Tela |
|---|---|---|
| **0. Mais leve** | ferramentas curtas, leitura por pedaço, relatório curto, medidor de gasto | não precisa |
| **1. Plano com dono** | tarefas com dependência, aprovar antes, pausar, continuar depois de fechar | pronta: aba Novo e o plano nos fios |
| **2. Ao mesmo tempo** | até 3 juntos, registro sem conflito, Parar tudo | pronta: cada novelo anda no seu fio |
| **3. Conferência** | checagem sem IA, Fiscal no fim, refazer só a tarefa que falhou | pronta: o Fiscal sobe na malha |
| **4. Rituais** | card entrou na fase, dia e hora, ronda do Plantonista | pronta: aba Rituais |
| **5. Receitas** | guardar, usar com outros dados, 6 prontas | pronta: aba Receitas |

### O que ainda não foi medido

- **IA de verdade.** Os testes usam uma IA simulada, para não gastar a sua. Falta rodar um mutirão real e comparar o gasto.
- **Memória no Windows** com 2 e 3 novelos pela assinatura.

### Como saber se funcionou

| Medida | Como |
|---|---|
| Gasto por trabalho aprovado | tokens do trabalho inteiro ÷ aprovados |
| Tempo até a entrega | do pedido até "pronto para revisar" |
| Acerto | quantos foram aprovados sem desfazer |
| Perguntas | quantas vezes parou você |

Se uma mudança gasta menos mas acerta menos, ela sai.

## As telas

A tela responde a uma pergunta: **quem está fazendo o quê agora, e o que precisa de mim?**

| Na tela | O que quer dizer |
|---|---|
| Cada linha (fio) | um ajudante |
| Cada ponto tracejado no fio | uma tarefa que ainda vai acontecer |
| Bicho parado num ponto | a tarefa que ele faz agora |
| Nó no fio | tarefa pronta |
| Fio que desce ou sobe para outro | uma tarefa esperou a outra |
| Malha à direita | a entrega crescendo: uma faixa por tarefa pronta |
| Faixa preta no pé | a decisão é sua |
| Novelo no alto, com um número | quanto já gastou do limite que você escolheu |

Nada anda na tela sem ter acontecido: os bichos, os nós e a malha seguem o registro do trabalho.

| Peça | O que faz |
|---|---|
| `src/data/tearMutirao.ts` | transforma o trabalho em linhas, pontos e malha (só regras, com teste) |
| `src/screens/canvas/MutiraoNode.tsx` | o card no quadro |
| `src/components/tear/Chamar.tsx`, `Receitas.tsx`, `Rituais.tsx` | as abas do card |
| `src/components/tear/Montando.tsx`, `Palco.tsx` | montando o plano; os fios e os bichos |
| `src/components/tear/Decisao.tsx`, `Ficha.tsx` | a decisão no pé; o pedido inteiro de uma tarefa |
| `src/components/tear/FiosNoQuadro.tsx` | o fio que sai do card até o elemento que acabou de mudar |
| `src/components/tear/lugar.ts` | põe o card num lugar vazio do quadro e leva até ele |

### Avisos que pedem a sua resposta

- Ficam **embaixo e no meio**, longe do botão de fechar. São uma faixa fina (58 px): quem pergunta, o que quer e os botões. O resto do pedido só aparece se você abrir. Nunca cobrem a barra de ferramentas, nem as opções dela, nem o "Desfazer", nem o campo em que você escreve para a IA.
- **Nada some calado.** A faixa fechada diz a primeira mudança e quantas faltam; o que mexe com dinheiro, conta, endereço ou gente vem primeiro. Aberta, mostra tudo o que vai ser gravado, campo por campo. O que não couber é contado. Apagar uma fase conta os cards que vão junto. Um endereço aparece pelo site de verdade, mesmo disfarçado.
- **Uma pergunta por vez**, na ordem em que chegaram, com "1 de 2" quando há mais. Duas perguntas do mesmo trabalho são duas.
- Se o card já mostra a pergunta, o aviso não repete. Se o card sai da tela, fica pequeno demais para ler ou some atrás de outra tela (Cronograma, 3D, um card aberto), o aviso volta.
- "Deixar para depois" recolhe o aviso numa pílula com a contagem. Uma pergunta nova do mesmo novelo abre de novo.
- No plano, o botão principal é **Ver o plano**, e o aviso diz até quanto ele pode gastar.
- A entrega conta **como terminou de verdade**: deu certo, ficou pela metade ou falhou, com o motivo.
- A entrega que mudou o quadro aberto ganha a barra "Entrega para revisar", no mesmo lugar.
- Somem enquanto você apresenta e voltam depois.

### Os novelos andando

Quem trabalha sai do próprio card, vira uma bola de lã, rola até o que está lendo ou mudando, senta na borda e conta o que fez. Quando precisa de você, corre até o aviso. Quando acaba, volta para casa.

- **Nada é encenado.** O destino vem do passo gravado pelo motor (`Passo.alvo`: o que a ferramenta leu, criou, mudou ou ligou), da pergunta aberta ou do fim do trabalho. Sem isso, ele fica em casa.
- **Um corpo só.** Enquanto anda, o lugar dele no card, na pílula e no aviso fica vago.
- **O aviso certo.** Ele só corre até o aviso do trabalho que está fazendo, e só se o aviso ficar na tela. Se o card dele já mostra a pergunta, ele espera: o aviso vai sumir sozinho, mesmo num computador que travou por um instante. A entrega de ontem esperando "Aprovar" não chama ninguém.
- **Senta no que dá para ver.** Card escondido pela rolagem da fase: senta na fase. Elemento dentro de um ramo fechado: não passa por lá. Fora da vista ou embaixo de um painel: espera na beira, acima da pílula, virado para lá.
- **Não atrapalha.** Não recebe clique, fica quase transparente perto do ponteiro e em cima do elemento que você escolheu, e some atrás de janelas e menus. O fio e a luz do elemento somem junto: nada dele aparece sozinho. A fala tem no máximo duas linhas. Nenhum card muda de tamanho nem de desenho.
- **Card na tela inteira, Cronograma, Trilha e Rede** contam como outra tela: quem mostra ele é a pílula.
- **Apresentar e exportar** mostram o card inteiro, com ele dentro, e ninguém passeando.
- **Não vira confusão.** No máximo quatro na tela, contando quem está voltando para casa. Quem já saiu tem a vez; no modo leve, dois, em desenho simples. Leu muita coisa de uma vez: passa por três. Dois no mesmo elemento sentam lado a lado, e cada um fala para fora, sem cobrir o outro.
- **Menos movimento** (ajuste do sistema): ele não rola, só some de um lugar e aparece no outro.
- Na lista de Espaços, senta no card do espaço em que trabalha. Na tela Novelos ninguém passeia: todos já estão lá.

| Peça | O que faz |
|---|---|
| `src/data/passeio.ts` | para onde ir, por qual caminho, onde sentar e para que lado falar (só regras, com teste) |
| `src/data/ramos.ts` | o que um tema recolhido esconde (o quadro e o passeio usam a mesma conta) |
| `src/components/passeio/cena.ts` | lê a tela: onde está cada elemento, a casa, o aviso e a pílula |
| `src/components/passeio/ator.ts` | o laço que move todos: pensa, mede e só depois desenha |
| `src/components/passeio/Passeio.tsx`, `Porteiro.tsx` | os desenhos; só carregam quando alguém começa a trabalhar |
| `src/components/passeio/loja.ts` | quem saiu de casa, para o lugar no card ficar vago |

Um elemento que mostra o novelo parado usa `data-casa`, `data-mini-de` ou `data-aviso-de` com o id dele, mais a classe `ps-vago` quando `useVago(id)`. O aviso leva também `data-aviso-do`, com o id do trabalho de que ele fala. Painel novo que cobre um lado do quadro entra em `PAINEIS` (`cena.ts`).

### Clique que não decide sem você ver

- O texto de uma permissão nasce em `src/data/pedido.ts` (`emPalavras`), igual na faixa, no card e em Novelos. Ferramenta nova que grava algo entra ali, com teste em `pedido-dados`.
- Uma pergunta nova só aceita clique 0,6 s depois de aparecer (`Trava.tsx`). Um clique duplo responde uma, nunca duas.
- O segundo clique de um clique duplo também não cai no quadro que estava atrás do aviso.
- Cada pergunta tem identidade (`pergunta.em`). Resposta dada numa tela desatualizada não vale para a pergunta seguinte.

### O que você escreve no plano não se perde

- Fechar a ficha, trocar de tarefa, sair do quadro ou aprovar leva a mudança junto. "Voltar como era" desfaz.
- Se a mudança não vale (tarefa sem nome, por exemplo), o plano **não** começa e a ficha fica aberta com o motivo.
- Plano jogado fora não começa sozinho: "Ver o plano de novo" pede a sua aprovação outra vez.
- Espaço apagado com trabalho andando: o trabalho para, e o quadro apagado não volta.

### Regras das telas

- Modo leve (até 4 GB): os bichos viram desenho simples, sem 3D. "Reduzir movimento" para tudo que anda sozinho.
- Tarefa que **você** parou aparece como "Parada", sem vermelho. Vermelho é só para erro.
- O modo dev **não** usa os bichos nem os fios: ele é sóbrio, a pedido do dono.

## O que decidir

| Pergunta | Recomendação |
|---|---|
| O nome é mutirão? | Sim: é brasileiro, curto e explica sozinho |
| Aprovar o plano é obrigatório? | Feito assim: sempre, menos em ritual com receita que você já aprovou |
| Entra em qual plano? | No plano trama, junto com os novelos |
