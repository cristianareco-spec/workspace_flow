# Entrega da 0.42.1: ajustes pedidos pelo dono antes da parte 2 do editor

Este arquivo conta o que entrou, onde ficou, como foi provado e o que ainda é limite. A versão é a 0.42.1,
**publicada em 25/12/2026, dentro da 0.44.0**, com a palavra do dono.

**Como ler:** ✅ pronto e testado · 🟡 funciona, com um limite · ➖ ficou de fora, com o motivo.

## 1. O que entrou

| Pedido do dono | Onde ficou | Situação | Observação |
|---|---|---|---|
| "Descartar" da Frota aparecia como caixa do Windows, com o texto cortado | `electron/pergunta.cjs`, `src/components/Pergunta.tsx`, `src/data/pergunta.ts` | ✅ | A pergunta aparece na tela do app, com o texto inteiro e dois botões. Quem apaga algo abre com o foco em Cancelar. Se a tela não responder em 1,5 s, a caixa do sistema continua valendo. |
| "Fechar sem salvar as alterações" no visual do trama | `src/data/porSalvar.ts`, `src/screens/canvas/CodeCards.tsx` | ✅ | Diz em quais arquivos o texto se perde. |
| Janela "Modelos prontos" sem o visual do trama | `src/screens/canvas/Modelos.tsx`, `src/styles/modelos.css` | ✅ | Mesmas peças do "Criar aqui": categorias com ícone, busca em todas elas, retratos que carregam com a marca. Um interruptor "Peças / Modelos" liga as duas janelas. |
| Barra lateral reorganizada | `src/components/Shell.tsx` | ✅ | Só os lugares do trama. O bloco Atalhos saiu. Integrações foi para Outros, com Ajuda e Ajustes. |
| Sino mais destacado, no alto, em todas as telas | `src/components/Topo.tsx`, `src/styles/topo.css` | ✅ | IA, conversas, comentários, sino e tema no canto de cima, à direita. Dentro de um espaço, o sino e o tema ficam na barra do quadro. |
| A lua vira sol, com passagem suave de um tema ao outro | `src/components/Topo.tsx` | ✅ | O tema novo entra varrendo a tela de um lado ao outro. Com "reduzir movimento" ou o modo leve, troca direto. |
| Janela da conversa com a IA com a letra certa e os ícones das IAs | `src/components/ChatDock.tsx` | ✅ | O ícone real de quem responde no alto e em cada opção. |
| Conversar com o agente como num chat, além do terminal | `src/components/frota/ConversaTarefa.tsx`, `src/data/frotaFala.ts`, `src/data/frotaFilaStore.ts` | ✅ | Com o agente parado, o recado vai na hora. Com ele trabalhando, espera numa fila de até 5 e vai sozinho quando a vez acaba. |
| Cartão da tarefa que estica, com letra maior | `src/components/frota/Nos.tsx`, `src/data/frotaTeia.ts`, `src/data/frotaAbertos.ts`, `src/data/frotaLetra.ts` | ✅ | Estica pelo canto, com o mouse ou com as setas, e guarda o tamanho. Três tamanhos de letra. |
| Ícone do agente se mexendo enquanto ele trabalha | `src/components/AgenteVivo.tsx`, `src/styles/agente-vivo.css` | ✅ | Parado no modo leve e para quem pediu menos movimento. São os ícones reais das marcas, animados. |
| Esticar um botão com mais conforto no Editor de telas | `src/data/telas/esticar.ts`, `src/data/telas/pagina.ts` | ✅ | O clique no texto escolhe o botão. As alças aparecem só no lado que responde. A borda inteira puxa. O puxão para onde o espaço acaba, e o número avisa "no limite". Nada pula ao soltar. |
| Um caminho para a IA mexer no Editor de telas | `src/data/telas/paraIA.ts`, `electron/tools.cjs`, `src/ai/tools.ts` | 🟡 | A IA vê a tela pelo nome das partes, escolhe pelo texto e muda como prévia. Ela nunca salva: quem grava é a pessoa. O que foi digitado nos campos da tela não vai para ela. No app, o trama pede a permissão de leitura do projeto na primeira vez. Limite: ela ainda não move nem cria partes. |
| Guia de uso | Ajuda → "No alto de toda tela", "Falar com o agente" e "Editor de telas" | ✅ | Os tópicos da 0.42 aparecem em Novidades. 37 fotos do guia refeitas com a barra lateral e o alto de agora. |

## 2. A revisão independente da conversa da Frota

Um revisor que não escreveu o código leu a conversa nova da Frota. Cada achado ganhou um teste que falhava antes do conserto.

| Achado | Conserto |
|---|---|
| Fila maior que uma mensagem (40 mil letras) ficava presa | Vai em partes: o que cabe segue, o resto espera a vez seguinte, na mesma ordem. |
| No cartão do Workspace, rolar para cima pela segunda vez puxava de volta para o fim | O botão "Ir para o fim" não muda mais a altura da conversa. |
| Entrega que falhou podia ser repetida sozinha | Depois de uma falha, o recado fica marcado e espera a pessoa clicar em "Mandar agora". |
| Um ajuste pedido fora da conversa passava na frente da fila | A fila guardada vai na frente, na ordem. |
| Aviso "Pronto para você revisar" com um recado ainda a caminho | O aviso espera a entrega. |
| O foco se perdia depois de "Pôr na fila" e de "Tirar" | Volta para o campo de escrever. |
| O mesmo motivo de erro aparecia uma vez por recado | Aparece uma vez só. |
| Tarefa já juntada ainda dizia "na fila" | Diz "não enviado". |
| Recado acima do limite era cortado sem aviso | O campo para no limite. |
| O tamanho guardado de cartões de tarefas que já saíram nunca era apagado | É apagado quando a tarefa sai. |

Uma suspeita não se confirmou: escrever um recado de várias linhas não tira a conversa do fim. O teste ficou como guarda.

## 3. Como foi provado

Tudo foi rodado no código desta versão, em 24/12/2026.

| Rodada | Resultado |
|---|---|
| Regras, sem tela (128 arquivos) | 111 passaram. Dos outros 17: 15 são testes de tela que estavam na lista errada e passaram na rodada do navegador; `blindagem-app.mjs` precisa do app empacotado, que este computador não monta; `novelos-leve-0.41.mjs` é a falha antiga dos limites. |
| Telas no navegador (121 arquivos) | 117 passaram de primeira, com três de cada vez. Os 4 restantes, um por um: `aviso-nao-pisca-0.43` (25 conferências) e `passeio-frente-0.42` (15) passaram sozinhos; `janela-estreita-0.41` passou depois do conserto abaixo; `casa-3d-mao-0.41` passou em quatro partes. |
| App de verdade no Linux (38 arquivos) | 37 passaram de primeira. `jeitos-app-0.41` passou depois do ajuste abaixo. |
| Tipos, regras de escrita e de título | `tsc -b`, `oxlint` nos arquivos tocados, `voz-0.38` (464 arquivos) e `titulos-0.41` sem erros. |
| Windows de verdade (GitHub) | Roda a cada envio do ramo: montar o instalador, os testes no Windows e a atualização da 0.42.0 para esta. O resultado fica na aba Actions do repositório. |

**`casa-3d-mao-0.41` em partes.** Inteiro, o teste estoura o tempo aqui, porque este computador desenha o 3D sem placa de vídeo. Em partes: parede, ponta e gira (13 conferências); junto, frente e canto (12); cima e cômodo (7); dedo. A parte do leitor (2 conferências) passa no servidor de desenvolvimento. No site construído ela esbarra no limite "recarregar dentro de um espaço", descrito abaixo.

**O que a rodada final achou e foi consertado.**

- **Janela do navegador com menos de 870 px:** depois da barra nova, o botão do tema ficava 18 px para fora na tela Espaços. Só na versão web: no app, a janela não fica menor que 1024. Conserto em `src/styles/topo.css`: a busca recolhe para um ícone e abre ao clicar ou ao digitar. `tests/janela-estreita-0.41.mjs` agora olha 8 telas em cada largura.
- **`tests/janela-estreita-0.41.mjs` dava um alarme falso:** contava a dica escondida dos botões como conteúdo cortado. Passou a medir sem ela.
- **`tests/jeitos-app-0.41.mjs` esperava o Resumo aberto.** Desde a conversa nova, quem acompanha o agente fica na Conversa quando ele termina. O teste abre o Resumo antes de procurar "Como conferir sem programar". O app não mudou.
- **`tests/guia-prints.mjs` e `tests/guia-navegador.mjs` não rodavam mais** com a entrada nova do app. Foram consertados para refazer as fotos.

## 4. Limites, ditos com clareza

- **"Mandar agora" depois de "O agente não confirmou o recado".** O agente pode ter recebido. Mandar de novo pode repetir o pedido. O aviso manda olhar o terminal antes.
- **Mover e reordenar partes da tela arrastando** ainda não existe no Editor de telas.
- **Sem alça para puxar:** quando nenhum lado responde, a pessoa só descobre o motivo ao digitar um tamanho.
- **Outras caixas do Windows** continuam: as confirmações de Novelos, Espaços, Ajustes e dos cards de código, e os pedidos de permissão dos agentes. *Resolvido na 0.44.1.*
- **Fotos antigas no guia:** cerca de 35 fotos de tópicos antigos ainda são de antes da marca nova, com os botões azuis. Elas não têm rotina que as refaça. *Resolvido na 0.44.1.*
- **`tests/novelos-leve-0.41.mjs`** falha em 3 de 206 conferências desde a 0.41.2: o card "casa" não tem ficha para os novelos. Não é desta versão. *Resolvido na 0.44.1.*
- **Quadro comum com muitos fluxos** fica lento no zoom. O dono relatou. Ainda não foi medido. *Resolvido na 0.43.0.*
- **Versão web, recarregar dentro de um espaço:** a página fica em branco. O site construído procura os arquivos ao lado do endereço (`base: './'` em `vite.config.ts`, desde a 0.39), e num endereço com duas partes, como `/espacos/abc`, eles não estão lá. Não acontece no app do computador. Não foi mexido nesta versão: o dono decide. *Resolvido na 0.44.1.*

## 5. Onde está o código

- Perguntas: `electron/pergunta.cjs`, `src/components/Pergunta.tsx`, `src/data/pergunta.ts`, `src/styles/pergunta.css`.
- Modelos prontos: `src/screens/canvas/Modelos.tsx`, `src/styles/modelos.css`.
- Alto da tela: `src/components/Topo.tsx`, `src/components/agentes/CentralNotificacoes.tsx`, `src/styles/topo.css`.
- Conversa da Frota: `src/components/frota/ConversaTarefa.tsx`, `src/data/frotaFala.ts`, `src/data/frotaFilaStore.ts`, `src/styles/frota-conversa.css`.
- Editor de telas: `src/data/telas/esticar.ts`, `src/data/telas/paraIA.ts`, `src/data/telas/pagina.ts`, `src/data/telas/sessao.ts`.
- Fotos do guia: `tests/guia-*.mjs`. A rotina nova é `tests/guia-barra-0.42.mjs`.
- Janela estreita na web: o trecho `@container cabeca (max-width: 560px)` de `src/styles/topo.css`.
