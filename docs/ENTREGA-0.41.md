# Entrega da 0.41: o que entrou, onde e como foi provado

Este arquivo junta cinco partes. A primeira é a tabela que o kit do app pede. A segunda mostra a prova das duas frentes da
primeira pergunta. A terceira diz o que só a sua conta ou o seu computador podem confirmar. A quarta conta o que as revisões
independentes acharam na Frota e o que continua sendo limite. A quinta conta como o Projeto de casa entrou junto com o resto.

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

### As ferramentas em cada porta

A mesma tela, com os logos presos aos fios. Muda só o que faz sentido ali (`ferramentasPara`, em `src/data/ferramentas.ts`).

| Por onde a pessoa entra | O que aparece |
|---|---|
| Abriu o trama pela primeira vez, "Organizar o trabalho" | As 14 do dia a dia. Nada de desenvolvimento |
| Assinou o tramapify. dev, ou escolheu "Criar software com agentes" | Desenvolvimento primeiro (GitHub), depois as outras. O que já foi ligado aparece ligado |
| Integrações, na barra lateral | Todas as 15. O GitHub fica em Desenvolvimento |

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
| O instalador no Windows, antes de publicar | Cada envio a este ramo já monta um, e confere que o app abre. No GitHub: Actions → App Windows → a execução mais recente → Artifacts → Trama-instalador-windows. |
| Agente instalado pelo npm, no Windows | Frota → Preparar os agentes: ele aparece na lista, e "Entrar" abre o terminal dele |
| Os personagens num computador com placa de vídeo | Abrir Novelos e rolar a página |
| O mapa do projeto num projeto seu | Frota → Workspace → "Ver por dentro" → Mapa |
| Atualizar um agente de verdade | Quando sair uma versão nova, o cartão aparece na Frota: clicar em "Atualizar" |
| O Projeto de casa no seu computador | Num quadro: Criar → "Projeto de casa" → "Casa de 2 quartos". Esticar uma parede, abrir o 3D e o Orçamento. |
| Os preços da casa contra um orçamento seu | No Orçamento da casa: "Trazer preços", ou trocar um a um. Os que vêm no trama são de referência. |

## 4. O que as revisões acharam na Frota

Depois de pronta e testada, a Frota passou por duas rodadas de revisores que não tinham escrito o código. A tarefa deles era
quebrar o motor. Cada achado virou primeiro um teste que falhava, e depois o conserto.

| O que podia acontecer | Como ficou |
|---|---|
| Tarefas do Cursor, do Antigravity e do Copilot sumiam do quadro ao reabrir o app | ✅ Continuam no quadro |
| Um comando de "só olhar" lia um arquivo fora da cópia, gravava ou rodava um programa sem perguntar | ✅ Conferido em três terminais de verdade (bash, dash e zsh) |
| "Sempre" valia para mais do que a pessoa liberou | ✅ Só testes, revisão de código e montagem, com o nome exato |
| Um recado do trama respondia "Sim" a um pedido aberto no terminal | ✅ Com um pedido aberto, o trama não digita nada |
| O "sim" dado para a cópia liberava o mesmo comando no projeto | ✅ Cada resposta vale para um pedido só |
| Dois ajudantes pediam o mesmo comando, e o pedido do segundo sumia do quadro quando o do primeiro acabava | ✅ Fica no quadro até você responder |
| Um resultado gravado em pasta que o Git ignora sumia ao juntar | ✅ A janela avisa, e a cópia fica |
| "Acertar" escrevia por cima de trabalho que só existia na cópia | ✅ Ele para e explica |
| O Claude Code avisava "terminei" com os ajudantes dele ainda escrevendo, e dava para juntar metade | ✅ O cartão espera o último ajudante, também depois de um Esc. Conferido no Claude Code de verdade, com uma IA de teste |
| Um recado que o agente não leu se perdia | ✅ Vai junto com o próximo |
| A conversa dizia que rodou um comando que ninguém permitiu | ✅ Mostra "Pediu permissão" ou "Você negou" |

Prova: `tests/frota-revisao-0.41.cjs`, `frota-olhar-0.41.cjs`, `frota-juntar-0.41.cjs` e `frota-fila-0.41.cjs`.

### O que apareceu ao testar num Windows de verdade
A cada envio, o GitHub abre um Windows limpo e roda a Frota nele: o motor inteiro e o app na tela, com tarefas, permissões,
terminal, conflito, junção e conversa. Os agentes são de teste, então nenhuma conta é usada.

| O que acontecia | Como ficou |
|---|---|
| Fechando o trama logo depois de começar uma tarefa, o agente continuava rodando sozinho | ✅ Fecha junto com o trama |
| A mesma pasta com dois nomes (atalho, disco de rede, nome curto do Windows) virava dois projetos, e o trama pedia permissão de novo | ✅ Um projeto só, com o nome que você escolheu |
| "Sempre neste projeto" não era lembrado nessas pastas | ✅ Vale para a pasta, com qualquer um dos nomes |
| Com uma janela aberta, o aviso de atualizar ficava escondido atrás dela, e o app reiniciava sem a pessoa ver | ✅ O aviso fica por cima de tudo. Durante um pagamento, a contagem espera |

Também foi conferido lá: com um arquivo do projeto aberto em outro programa, "Juntar ao projeto" recusa e o projeto volta a ser
o que era.

A atualização sozinha também foi testada: a 0.40.0 instalada achou a 0.41.0, baixou, avisou, instalou e abriu de novo, com doze
espaços e 100 cards intactos. Essa prova (`tests/atualizacao-windows-0.41.mjs`) roda outra vez antes de cada publicação: se falhar,
nada é publicado.

Prova: `tests/frota-app-0.41.mjs`, `conversa-tarefa-app-0.41.mjs`, `fechar-app-0.41.mjs`, `terminal-fechar-0.41.cjs` e
`tests/apoio/motor-todos.cjs`, chamados por `.github/workflows/frota-windows.yml`.

### Edição visual em projeto com Tailwind

Quase todo projeto feito com IA usa Tailwind. Nele, "Editar visual" gravava a mudança numa classe geral no arquivo de estilos.

| O que acontecia | Como ficou |
|---|---|
| Mudar o espaço de um botão criava `.text-white { padding-left: 24px; }` e mexia em todos os textos brancos do projeto (desde a 0.19) | ✅ O trama só grava em regra que existe no arquivo. Se o estilo é do Tailwind, ele prepara o pedido para a IA mudar só aquele elemento |

Prova: `tests/editor-tailwind-app-0.41.mjs`, no app de verdade: o arquivo continua igual, byte por byte.

### Limites que continuam

| Limite | O que fazer |
|---|---|
| A cópia evita misturar os trabalhos, mas não é um cofre: um comando que você permite pode mexer fora dela | Ler o comando antes de permitir. O pedido avisa quando ele roda fora da cópia. |
| Os agentes param quando o app fecha | A tarefa e a conversa continuam. Clicar em "Continuar". |
| `node_modules` e `.env` não vão para a cópia | O agente instala de novo, e pede permissão |
| A cópia pode ficar no computador depois de juntar (Yarn, Prisma, Cypress e Rails deixam arquivos nela) | Abrir a tarefa: "A cópia ficou no computador" mostra o que existe só nela. Depois, "Tirar do quadro" pergunta antes de apagar. |
| Num arquivo antigo do Windows, sem UTF-8, o agente pode trocar os acentos | Conferir as mudanças antes de juntar |
| O trama só conta os ajudantes que seguem no fundo quando o agente é o Claude Code. No Codex, no Cursor e no Copilot isso não foi conferido | Antes de juntar, olhar na aba Terminal da tarefa se ainda há algo rodando |
| No Windows de verdade, a Frota foi testada com agentes de teste. Os programas oficiais com a sua conta ainda não foram abertos lá, e no Mac nada foi testado | Ver a parte 3 |

## 5. Projeto de casa: como ele entrou junto com o resto

O Projeto de casa foi feito em outro ramo, em cima da 0.40.0. Ele saiu na 0.41.2, junto com a Frota, o menu novo e os planos.
O que ele faz está em [`RELATORIO-PASCAL.md`](RELATORIO-PASCAL.md) e no README. Aqui fica só o que a junção mudou.

| O quê | Onde ficou | Como foi provado |
|---|---|---|
| Card no menu "Criar aqui", com a foto da casa. A busca acha por "casa", "planta baixa", "obra", "sobrado" e "reforma" | `src/data/criar.ts`, `src/components/MiniCard.tsx`, `public/criar/casa.webp` | `tests/criar-dados-0.41.mjs`, `tests/criar-tela-0.41.mjs` |
| No plano, a casa usa o mesmo recurso das estruturas em 3D | `src/data/travas.ts` | `tests/planos-dados-0.41.mjs` |
| Títulos do painel com a marca (regra do dono) | `CasaPainel.tsx`, `src/styles/casa.css` | `tests/titulos-0.41.mjs` |
| As opções da planta não cobrem mais a medida da casa | `src/styles/casa.css`, `CasaPrancheta.tsx` | `tests/casa-teclas-0.41.mjs`, parte `cobre` |
| A faixa dos novelos fica embaixo, entre os pavimentos e o painel do custo | `src/styles/casa.css` | `tests/casa-teclas-0.41.mjs`, parte `cobre` |
| No cartão do quadro, o nome do cômodo só aparece onde cabe | `CasaPlanta.tsx` | `tests/casa-0.41.mjs`, parte `modelo` |
| A miniatura do modelo "Casa inteligente" perdeu a mancha vermelha (já vinha da 0.40.0) | `src/screens/canvas/extras.tsx` | `tests/casa-0.41.mjs`, parte `modelo` |
| A IA de quem só lê continua só lendo, agora também com as ferramentas da Frota | `src/ai/tools.ts` | `tests/casa-ia-0.41.mjs` |
| O app de verdade num Windows: desenhar, abrir o 3D, guardar a foto, exportar, fechar e abrir de novo | `.github/workflows/testes-windows.yml`, trabalho `casa` | roda a cada envio deste ramo |

**O que mudou de lugar:** a faixa dos novelos ficava no alto quando a casa estava aberta. Agora fica embaixo, como no resto
do trama. As provas de tela da casa rodam em tamanho de computador (1440, 1280 e 1024 de largura). As de celular e tablet
continuam no arquivo e rodam com `CELULAR=1` ou pedindo a parte pelo nome.

**Ainda não testado:** celular e tablet de verdade, Safari e Mac. A IA foi testada com respostas prontas, sem um modelo de
verdade do outro lado. Os preços não foram comparados com o orçamento de um fornecedor.
