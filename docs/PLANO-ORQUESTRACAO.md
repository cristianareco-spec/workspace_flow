# Plano: orquestração de agentes no trama

Status: **fase 0 pronta** (22/12/2026). As fases 1 a 5 são proposta e esperam o design do dono.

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

## O que falta hoje

1. **Um por vez.** Se o líder passa duas tarefas, a segunda espera a primeira acabar.
2. **O líder fica parado esperando.** A conversa dele continua aberta enquanto o ajudante trabalha.
3. **Não há mapa.** O plano é uma lista de textos, sem dono e sem "depende de".
4. **Fechou o app, perdeu.** Um trabalho interrompido não continua de onde parou.
5. ~~**Ferramentas pesadas.**~~ Resolvido na fase 0. Era assim em 22/12/2026: o Despachante carrega **87 mil letras** só de instruções de ferramentas, e duas delas (criar e editar elementos) somam 79 mil. É o maior desperdício.
6. ~~**Leitura inteira.**~~ Resolvido na fase 0. `ler_quadro` sempre devolvia o quadro todo, mesmo para olhar uma fase.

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

## Como fica por dentro

**Tarefa** (o que muda em relação ao plano de hoje):

| Campo | Para quê |
|---|---|
| título e pedido | o que fazer, em uma frase e em detalhe |
| novelo | quem faz |
| depende de | quais tarefas precisam acabar antes |
| área | fase ou seção onde pode mexer |
| pronto quando | como saber que acabou (o Fiscal usa isto) |
| estado | esperando, fazendo, perguntando, conferindo, pronta, falhou, pulada |
| resultado | resumo curto e ids |

**Peças novas**

| Peça | O que faz | Usa IA? |
|---|---|---|
| `src/data/mutirao.ts` | regras puras: ordem, dependências, próxima tarefa, orçamento, ciclo proibido | não |
| `src/ai/mutirao.ts` | começa, pausa, continua, repete uma vez, junta a entrega | não |
| Planejador | devolve as tarefas num formato fixo, conferido antes de valer | sim, uma vez |
| Fila de escrita | um novelo por vez **escreve** no mesmo espaço; **ler** é livre | não |

**Por que a fila de escrita é obrigatória:** hoje o app descobre o que o novelo mudou comparando o quadro antes e depois de cada ação. Com dois escrevendo juntos, a mudança de um seria registrada no nome do outro, e o "desfazer" devolveria a coisa errada. A fila resolve isso; o tempo gasto pensando continua ao mesmo tempo.

## Quantos ao mesmo tempo

| Computador | Novelos juntos |
|---|---|
| Modo leve (até 4 GB) | 1 |
| Comum | 2 |
| Forte | 3 |

- Números de partida. Cada novelo pela assinatura abre um programa à parte, então a memória precisa ser medida no Windows antes de fechar.
- Perto do limite da assinatura, o mutirão **pausa** e diz quando volta. Não troca para a chave paga sem perguntar.

## Segurança (nada afrouxa)

- Cada tarefa usa a trava do próprio novelo, e nunca mais poder do que o líder tem.
- Apagar, código e sair para a internet continuam pedindo permissão. As perguntas de todos caem **numa caixa só**.
- Texto lido de fora (site, documento) é tratado como dado, nunca como ordem, inclusive quando passa de um novelo para outro.
- Orçamento do mutirão inteiro, mostrado antes de começar.
- Um botão **Parar tudo**, sempre à vista.
- Tudo local: sem servidor. Com o app fechado, nada roda; ao abrir, ele pergunta se continua.

## Fases

| Fase | Entrega | Você já sente |
|---|---|---|
| **0. Mais leve** (pronta) | ferramentas curtas, leitura por pedaço, relatório curto, medidor de gasto | novelos de hoje mais rápidos e baratos |
| **1. Plano com dono** | tarefas com dependência, aprovar antes, pausar, continuar depois de fechar | dá para ver e corrigir antes de gastar |
| **2. Ao mesmo tempo** | execução em paralelo, fila de escrita, caixa única de perguntas, Parar tudo | trabalho grande em menos tempo |
| **3. Conferência** | checagem sem IA, Fiscal no fim, refazer só a tarefa que falhou | menos retrabalho |
| **4. Rituais** | mutirão que começa sozinho: card entrou na fase, dia e hora, ronda do Plantonista | o trama trabalha sem você pedir |
| **5. Receitas** | salvar um mutirão que deu certo e usar de novo; prontas por área | um clique para repetir |

Cada fase só é entregue com teste no app real e com a medida de antes e depois.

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
| Aprovar o plano é obrigatório? | Sim no começo; depois, opcional para receitas que você já aprovou |
| Começar pela fase 0 antes do design? | Decidido: sim. Feita |
| Entra em qual plano? | No plano trama, junto com os novelos |
