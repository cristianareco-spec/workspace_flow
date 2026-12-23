# Entrega da 0.41: o que entrou, onde e como foi provado

Este arquivo junta três tabelas. A primeira é a que o kit do app pede. A segunda mostra a prova das duas frentes da primeira
pergunta. A terceira diz o que só a sua conta ou o seu computador podem confirmar.

**Como ler:** ✅ colocada · ⏳ espera a cobrança existir · ➖ ficou de fora, com o motivo.

## 1. Kit do app: cada peça no seu lugar

### Bloqueio de plano

| Peça | Onde ficou | Situação | Por quê |
|---|---|---|---|
| `TelaBloqueada` | Tela Novelos (`src/App.tsx`) | ✅ | É o único lugar do mapa. Espaços, Trilhas e Materiais ficam livres, porque são da pessoa. |
| `Guarda` | Dentro da tela e da janela de bloqueio (`Bloqueio.tsx`, `Cobranca.tsx`) | ✅ | Um guarda por vez. Não aparece em erro, lista ou carregamento. |
| `JanelaPlano` | Uma vez só, em `src/App.tsx` | ✅ | Todos os botões abrem a mesma janela. |
| `VeuPlano` e `Cadeado` | Boas-vindas, passo do primeiro Novelo (`Boasvindas.tsx`) | ✅ | Mostra os novelos desfocados para quem está sem plano. |
| `CardBloqueado` | Fim da grade de Espaços (`Espacos.tsx`) | ✅ | Só para quem está sem plano. |
| `SeloPlano` | Item Novelos do menu, título dos grupos do menu Criar aqui e linha do n8n | ✅ | No título do grupo, nunca em cada linha. |
| `AvisoLimite` | Acima da grade de Espaços | ✅ | Só no plano grátis. Quem paga não tem medidor. |
| Travas de criar | `src/data/travas.ts`, usadas em Espaços, Trilhas, Novo espaço, Boas-vindas, quadro e n8n | ✅ | Travam só o criar. Abrir, editar e exportar o que já existe continua livre. |
| A IA também respeita | `src/ai/tools.ts` | ✅ | Sem o recurso, ela recebe um texto explicando. A janela não abre no meio da conversa. |
| Selo em Login e Rede da empresa | nenhum lugar | ➖ | O kit pede para não travar até você decidir. |

### Planos e cobrança

| Peça | Onde ficou | Situação | Por quê |
|---|---|---|---|
| `EscolherPlano`, `CardsPlanos`, `Emblema` | Dentro da `JanelaPlano` | ✅ | Um emblema por plano. |
| `MeuPlano` | Ajustes → Meu plano | ⏳ | Está ligado no código e escondido enquanto `COBRANCA_LIGADA` for falso. |
| `PlanoAtivado` | Dentro da `JanelaPlano` | ⏳ | Só aparece depois de um servidor confirmar o pagamento. |
| `EsqueletoPlanos` | nenhum lugar | ⏳ | Só faz sentido quando o preço vier de um servidor. |

### Carregamento

| Situação | Peça | Onde ficou | Situação |
|---|---|---|---|
| Troca de tela | `CarregandoTrama` | `src/App.tsx` e abertura da Frota | ✅ |
| Trabalho longo com progresso de verdade | `CarregandoTrama` com `progresso` (usa `Tecendo`) | Leitura do projeto (`ProjetoLoader.tsx`, `Workspace.tsx`) | ✅ |
| Botão que espera resposta | `BotaoCarregando` | Ferramentas, n8n, Rede, Base de dados, agentes e preparação | ✅ |
| Listas, tabelas e 3D | Os `Esqueleto…` que já existiam | Onde estavam | ✅ mantidos |

### Ícones de plano (`IconePlano`)

| Ícones | Onde | Situação |
|---|---|---|
| espacos, novelo, pipes, cena3d, automacao, dev, empresa, rede, auditoria, exportar, trama | Listas dos planos e `CardBloqueado` | ✅ |
| cadeado, cadeado-aberto, em-breve, limite | Selo, botão Desbloquear, plano sem preço e aviso de limite | ✅ |
| renovar, cartao, recibo | Botões de Meu plano | ⏳ |
| pix, teste, chave, suporte, semente, teia | nenhum lugar | ⏳ O kit pede para não criar tela só para usar um ícone. |

### A mesma pelúcia em todos os personagens

| Pedido do kit | Situação |
|---|---|
| Pelo, olhos e luz iguais aos do guarda, sem ponta solta na cabeça | ✅ `src/three/pelo.ts`, usado pelo guarda e pelos novelos |
| Um objeto para cada ofício, e o cadeado só com o guarda | ✅ `src/three/objetos.ts` |
| Novelo criado antes abre com a mesma cor, bicho, forma e objeto | ✅ Se o objeto teria a cor do pelo, ele muda de cor para aparecer |
| Desenho simples no modo leve, sem movimento e sem placa de vídeo | ✅ |
| Doze personagens na tela sem travar, num computador com placa de vídeo | Falta medir num computador de verdade |

### Kit da tramapify. dev

| Peça | Onde ficou | Situação |
|---|---|---|
| Logo animada | Abertura do plano, área do menu, preparação e boas-vindas | ✅ |
| Ícones de desenvolvimento | Lista do que o plano inclui (`PlanoDev.tsx`) | ✅ |
| API pública, webhooks, comando de terminal, pacote para instalar, medidores de uso | nenhum lugar | ➖ Estão no kit para o site, e o app não tem nada disso. Não prometemos. |

## 2. As duas frentes da primeira pergunta

### Organizar o trabalho
> "Quadros, tarefas e conversas no mesmo lugar, com as suas ferramentas ligadas."

| O que a frase promete | Como foi provado | Resultado |
|---|---|---|
| Quadro com tarefas, dono e situação | App de verdade: criar espaço, etapa, dono, "Em revisão" e uma lista puxada pelo fio | ✅ |
| Ferramentas ligadas | App de verdade com um Notion de teste: a chave errada é recusada, a certa liga, e a base aparece no quadro | ✅ |
| Conversas no mesmo lugar | App de verdade com um WhatsApp de teste dentro do quadro | ✅ |
| Arquivo do Google no quadro | App de verdade com uma planilha pública de verdade, sem conta | ✅ |
| Tudo continua lá | O app fecha, abre de novo, e o quadro e a ligação continuam | ✅ |

Prova: `tests/frente-trabalho-app-0.41.mjs`, `chaves-0.41.cjs` e `conversas-app-0.41.mjs`.

### Criar software com agentes
> "Claude Code, Codex, Cursor e outros, trabalhando juntos no seu projeto."

| O que a frase promete | Como foi provado | Resultado |
|---|---|---|
| Cinco agentes juntos no mesmo projeto | App de verdade, com Git e terminais de verdade e agentes de teste | ✅ |
| Cada um na sua cópia, sem mexer no projeto | O teste confere os arquivos do projeto antes e depois de juntar | ✅ |
| Outro agente continua quando o limite acaba | App de verdade: o trabalho do primeiro continua na mesma cópia | ✅ |
| Ver qual tela usa qual API e qual dado, ao vivo | App de verdade: o agente de teste salva um arquivo e o mapa se refaz em cerca de 2 segundos, no projeto e na cópia dele | ✅ |
| Os programas de verdade entendem o trama | Claude Code, Codex, Cursor, Antigravity e Copilot instalados e ligados ao motor, com uma IA de teste e sem conta | ✅ |

Prova: `tests/frota-varios-app-0.41.mjs`, `frota-motor-0.41.cjs`, `frota-conversa-motor-0.41.cjs`, `conversa-tarefa-app-0.41.mjs` e `por-dentro-app-0.43.mjs`.

## 3. O que só você confirma

| O quê | Como conferir |
|---|---|
| Entrar na sua conta do Google pelo trama | Ajustes → Contas conectadas. Se o Google recusar, aparece o botão que abre no navegador do computador. |
| WhatsApp, Slack e Notion com as suas contas | Conversas e Integrações, na barra lateral |
| Cada agente com a sua assinatura | Frota → Preparar os agentes, e depois uma tarefa pequena com cada um |
| O instalador no Windows | Só existe depois de publicar a versão |
| Os personagens num computador com placa de vídeo | Abrir Novelos e rolar a página |
| O mapa do projeto num projeto seu | Frota → Workspace → "Ver por dentro" → Mapa |
| Atualizar um agente de verdade | Quando sair uma versão nova, o cartão aparece na Frota: clicar em "Atualizar" |
