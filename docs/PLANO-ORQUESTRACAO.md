# Plano: orquestração de agentes no trama

Status (22/12/2026): **o motor das fases 0 a 5 está pronto e testado. Faltam as telas**, que esperam o design do dono.

Até lá, o caminho de uso é este: peça no chat "chame um mutirão para…". O plano aparece em Novelos para você aprovar.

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
- Apagar, código e sair para a internet continuam pedindo permissão. As perguntas de todos caem **numa caixa só**.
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
| **1. Plano com dono** | tarefas com dependência, aprovar antes, pausar, continuar depois de fechar | falta |
| **2. Ao mesmo tempo** | até 3 juntos, registro sem conflito, Parar tudo | falta |
| **3. Conferência** | checagem sem IA, Fiscal no fim, refazer só a tarefa que falhou | falta |
| **4. Rituais** | card entrou na fase, dia e hora, ronda do Plantonista | falta |
| **5. Receitas** | guardar, usar com outros dados, 6 prontas | falta |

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

## Telas que precisam do seu design

| Tela | O que mostrar | Estados |
|---|---|---|
| **1. Pedir** | campo do objetivo, novelos que vão participar, orçamento | vazio, digitando, sem IA conectada, plano sem acesso |
| **2. Plano** | tarefas, dono (carinha do novelo), setas de dependência, gasto previsto | montando, pronto, editando, erro |
| **3. Mutirão no quadro** | card grande com a trilha das tarefas e os novelos trabalhando | esperando, fazendo, perguntando, conferindo, pausado, parado, pronto, falhou |
| **4. Caixa de perguntas** | todas as permissões juntas, quem pede e o quê | uma, várias, nenhuma |
| **5. Entrega** | o que mudou por tarefa, parecer do Fiscal, aprovar ou desfazer | tudo certo, com ressalva, em parte |
| **6. Histórico e receitas** | mutirões passados, gasto, "usar de novo" | vazio, lista |

Para o design conversar com o que já existe:
- os novelos têm 5 humores prontos: parado, trabalhando, esperando, feliz e triste;
- cada novelo tem um objeto e um gesto do ofício;
- cards sem faixa colorida do lado, com sombra; cores só da paleta;
- claro, escuro, janela estreita e "reduzir movimento".

## O que decidir

| Pergunta | Recomendação |
|---|---|
| O nome é mutirão? | Sim: é brasileiro, curto e explica sozinho |
| Aprovar o plano é obrigatório? | Feito assim: sempre, menos em ritual com receita que você já aprovou |
| Começar pela fase 0 antes do design? | Decidido: sim. Feita |
| Entra em qual plano? | No plano trama, junto com os novelos |
