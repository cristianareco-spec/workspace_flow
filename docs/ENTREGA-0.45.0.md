# Entrega da 0.45.0: quebrou, o próprio agente arruma

Este arquivo conta o que entrou, onde ficou, como foi provado e o que ainda é limite. A versão é a 0.45.0,
**publicada em 26/12/2026** com a palavra do dono. É a fase 2 da Frota, ligada ao Debug.

**Em uma frase:** quando um agente termina, o trama testa o trabalho dele numa cópia à parte. Se algo quebrou por causa
desse trabalho, a falha volta para o agente, ele conserta e o trama confere de novo. No Debug, o trama abre as telas de novo
sozinho depois que o conserto entra no projeto, e diz se o problema sumiu.

**Como ler:** ✅ pronto e testado · 🟡 funciona, com um limite.

## 1. O que entrou

| Peça | Onde ficou | Situação | Observação |
|---|---|---|---|
| A chave do projeto | "Nova tarefa" e o detalhe de qualquer tarefa | ✅ | Começa desligada. Ao ligar, o trama mostra os comandos que achou e o que cada um faz. Só a pessoa responde. |
| Achar o que rodar | `electron/conserto-regras.cjs` | ✅ | Usa o que o projeto já tem: npm, pnpm, yarn e bun; pytest e ruff; Rust, Go, Maven, Gradle, .NET, PHPUnit, Flutter e Makefile. Tipos e regras de escrita primeiro, testes e montagem depois. |
| A sala da conferência | `electron/conserto-sala.cjs` | ✅ | Uma cópia à parte, com o trabalho do agente e as bibliotecas do projeto. Nada roda na pasta da pessoa nem na cópia do agente. Arquivos grandes do Git LFS vêm do próprio computador, sem baixar nada. |
| De quem é a falha | regras e motor | ✅ | O trama testa também a versão sem o trabalho. O que já falhava antes não vai para o agente. Quando não dá para saber, a tela diz isso, em vez de adivinhar. |
| A volta para o agente | `electron/conserto.cjs` | ✅ | Até 3 vezes. A falha vai curta, limpa e marcada como dado. |
| O que a pessoa vê | cartão, detalhe, conversa e Workspace da Frota | ✅ | "O trama está conferindo", "Consertando de novo (2 de 3)", "Conferido", "Passou, mas mexeu no teste", "Ver a falha". O botão Parar funciona a qualquer hora, também na espera. A pergunta de juntar conta o resultado. Se outro trabalho entrou no projeto no meio, ela diz "Conferido antes de entrar". |
| O Debug confere sozinho | página Debug | 🟡 | Depois de juntar um conserto que veio do Debug, ele abre as mesmas telas e chamadas da API. Só em sistema deste computador. |
| Mandar de novo | página Debug | ✅ | O problema continua? Um clique abre o pedido novo, já com a prova de agora e o que o conserto de antes mudou. |
| Novidades na Ajuda | Ajuda | ✅ | A lista estava parada na 0.42. Agora ela sai do próprio guia. |

Entraram junto cinco consertos que o dono pediu enquanto usava o trama:

| O que ele viu | O que era | Como ficou |
|---|---|---|
| No Debug, um nome comprido em cima do outro | O nome da tela não quebrava linha em "Com quem ela se liga" | Cada nome fica no espaço dele, em qualquer largura |
| No monitor grande, um botão embaixo do minimizar e do fechar | As barras de janela cheia não guardavam o lugar dos botões do Windows | Três barras corrigidas: Tela ao vivo, cartão em tela cheia e navegador da gaveta aberto por inteiro. Elas também arrastam a janela |
| "Entrar com o Google" não abria a janelinha | Toda página de dentro do trama nascia com janelinhas e links em nova aba desligados. O site abria o Google no próprio lugar, e a entrada não terminava | A janelinha abre, uma por clique. Links que abrem em outra aba também funcionam em WhatsApp, Slack e nos cards |
| O Google recusou a entrada na Vercel | É regra do Google para navegador de dentro de outro programa | O trama explica em cima da página, volta ao site e oferece o navegador do computador. Ele não se disfarça de outro navegador |
| O endereço sumia enquanto era digitado | A página que ainda carregava trocava o texto do campo | O que a pessoa digita fica |

E dez que apareceram nas revisões e no Windows de verdade:

| O que acontecia | Como ficou |
|---|---|
| O Debug dizia "A conexão ao vivo não abriu" em toda tela, com a conexão funcionando | Era alarme falso do trama. Agora só acusa a que o servidor recusou ou que caiu, e separa a da ferramenta de quem desenvolve |
| Num monitor pequeno, a foto das telas saía cortada, e o Debug olhava a versão estreita | A janela escondida fica no tamanho pedido, em qualquer monitor |
| Página com texto por salvar não fazia nada quando a pessoa tentava sair | O trama avisa que há algo por salvar, com o botão "Sair mesmo assim" |
| Site lia o que a pessoa tinha copiado, sem avisar | Agora ele pede, e ela decide |
| O clique que já vinha no caminho apertava o botão de um aviso que acabou de aparecer | Os botões do aviso só valem depois de meio segundo |
| No guia, o título da página ficava colado no texto | O espaço voltou |
| No Windows, o trama podia ficar preso em segundo plano depois de fechado, sem deixar abrir outro | Ele solta cada terminal antes de mandar fechar. Nenhuma saída presa em todas as medidas |
| No Windows 10, e no 11 antes do 24H2, parar um agente podia deixar rodando um programa que ele tinha aberto. E o trama inteiro ficava parado até o agente sair | O trama pergunta ao Windows quem está naquele terminal, e outro programa fecha cada um. A parada, que chegou a 10 segundos na medida, caiu para menos de 0,2. O que a pessoa abriu em outra janela continua aberto |
| Um site que pedia a mesma permissão várias vezes seguidas fazia uma pergunta para cada pedido | Uma pergunta só, e a resposta vale para todos |
| Um recado mandado no instante em que a pessoa parava o agente podia se perder | O recado vai de novo quando a pessoa continua |

## 2. A segurança, em regras

- **Nada roda sem a licença da pessoa.** Ela vale por projeto e para aqueles comandos. Se um arquivo que diz o que o comando
  faz mudar, como o `package.json`, o trama para e pergunta de novo. O agente não consegue liberar nada.
- **O que parece publicar, instalar, enviar ou mexer em banco não roda sozinho.** Aparece na lista, desligado, e o trama diz por quê.
- **Nunca na pasta da pessoa.** A conferência corre numa pasta do trama. O arquivo `.env` não vai para lá, e as chaves do
  trama não chegam aos comandos.
- **O que um comando mostra é dado.** Vai para a tela como texto e para o agente dentro de uma cerca, sem chaves e sem o
  endereço das pastas.
- **O trama sabe parar.** Três voltas, a mesma falha de novo, nenhuma mudança, uma pergunta do agente ou um recado da
  pessoa: ele para e chama quem decide.
- **Quem junta é a pessoa.** Isso não mudou.
- **O Debug não começa trabalho sozinho.** Ele confere e mostra. Mandar de novo é um clique da pessoa.
- **O trama não fala no lugar da pessoa.** Se ela está escrevendo para o agente no terminal, a falha espera ela terminar.
- **O que o trama não lê, ele diz.** Um comando que chama um arquivo que o trama não sabe ler vem desligado, com o motivo.
- **A conferência não baixa nada.** Ela corre sem internet para as bibliotecas. O que falta aparece na tela, com o nome.
- **Menu aberto no terminal também espera.** Sozinho, o trama não digita ali. Se é a pessoa quem manda o recado, ele fecha o menu antes.
- **Uma janelinha por clique.** Página que tenta abrir janela sozinha não abre: o pedido fica guardado, e só a pessoa abre.

## 3. Como foi provado

Tudo no código que foi ao ar, em 26/12/2026.

| Prova | Resultado | O que ela mostra |
|---|---|---|
| Regras | 134 testes, todos passaram | As contas e as decisões: o que rodar, de quem é a falha, quando parar |
| Telas, no navegador | 130 testes, todos passaram | Cada tela aberta e usada, no claro e no escuro |
| App de verdade | 47 testes, todos passaram | O programa montado, com agentes, Git e páginas abertas |
| Motor da Frota no Linux | 170 partes, todas passaram | Cópias, conferência, juntar, parar e fechar |
| Motor da Frota no Windows | 165 partes em cada um dos dois, todas passaram | O mesmo, no Windows Server 2022 e no Windows atual |
| Telas, Debug e navegador no Windows | os quatro conjuntos passaram | O app de verdade no Windows |
| Fechar terminais no Windows | 23 casos, três vezes cada, nos dois | Nenhum preso, ninguém rodando escondido, e o trama nunca parado mais que 0,2 segundo |
| Fechar o app no Windows | 180 vezes, e mais 24 com o programa montado no Windows anterior ao 24H2 | Nenhuma saída presa |

### O que as revisões mudaram

Sete revisões independentes leram o código tentando provar que ele estava errado, e o Windows de verdade mostrou mais nove
defeitos. Cada achado virou um teste que falhava antes do conserto.

| Revisão | Achados | Graves | Situação |
|---|---|---|---|
| Telas e Debug | 31 | 3 | todos corrigidos |
| Motor e segurança | 43 | 12 | todos corrigidos |
| Navegador | 24 | 7 | todos corrigidos |
| Conserto pelo Debug | 12 | 3 | todos corrigidos |
| Motor, segunda vez | 37 e mais 8 só lendo | 13 | corrigidos, menos os limites da parte 4 |
| Última leitura, com tudo pronto | 9 | nenhum | todos corrigidos |
| Como o trama fecha os terminais | 9 | 1 | sete corrigidos, dois são limites da parte 4 |
| Windows de verdade | 9 | 2 | todos corrigidos |
| Última rodada de testes | 1 | nenhum | corrigido |

A segunda revisão do motor foi a que mais mudou. Com o `electron` instalado no projeto, a conferência nem rodava. Uma migração de
banco podia rodar escondida dentro de um comando de teste. E o resultado podia culpar o agente por uma falha antiga.

Dois defeitos graves só apareciam no Windows:

- **O atalho.** Se um teste do projeto trocasse uma pasta da sala por um atalho, a limpeza da próxima conferência podia seguir o
  atalho e mexer nos arquivos do outro lado. Agora a sala tira todo atalho antes de o Git tocar nela. Nada disso foi publicado.
- **A saída presa.** Cada terminal tem um ajudante que passa ao trama o que o programa escreve. Fechando, o ajudante esperava o
  trama ler, e o trama esperava o ajudante sair, para sempre. Era raro nas versões anteriores, e uma mudança desta versão, feita
  antes de publicar, deixou comum. A causa saiu do depurador do Windows. Com o fio solto antes da ordem: 0 presas em 50, contra
  33 em 50 sem ele, e 0 em 180 fechamentos do app inteiro com oito agentes.

A revisão dos terminais achou um caso raro e grave, só no Windows anterior ao 24H2: se o sistema recusasse abrir o ajudante que diz
quem está em cada terminal, o trama ficava sem janela e nunca saía. Agora ele sai de qualquer jeito. Ela também mostrou que o número
de um programa que já fechou pode ter passado para outro, em outra janela: o trama não usa mais um número desses.

## 4. Limites, ditos com clareza

- **Projeto sem teste:** o trama confere só os tipos, as regras de escrita e a montagem, se existirem. Sem nada disso, a chave
  não liga, e a tela diz o porquê.
- **Teste que precisa de chave ou de banco** falha na sala, porque o `.env` não vai para lá. O trama avisa que pode ser isso.
- **Espaço em disco:** a sala guarda uma cópia das bibliotecas do projeto. Ela é usada de novo a cada conferência e sai quando
  não sobra tarefa aberta naquele projeto. Com menos de 1,5 GB livre, o trama nem começa a copiar.
- **Prazo:** cada comando tem 10 minutos.
- **Windows:** um programa que o teste abriu e deixou para trás é fechado se ele cita a pasta da conferência. Outro pode continuar aberto.
- **O que está dentro de um arquivo de script** (`bash testar.sh`, `node testar.js`) o trama mostra pelo nome. Ele não julga o que o arquivo faz.
- **Comando feito para nunca falhar** (`npm test || true`) aparece como "passou".
- **Dois trabalhos seguidos no mesmo projeto:** ao juntar o segundo, o trama avisa que os dois juntos ainda não foram conferidos. Ele não confere a soma sozinho.
- **No Windows, um programa que termina e deixa outro escrevendo no mesmo terminal:** o botão Parar não alcança o que ficou.
- **Abrir o trama de novo nos primeiros segundos depois de fechar** pode não fazer nada, no Windows anterior ao 24H2: ele ainda está
  fechando os agentes. É só abrir outra vez.
- **.NET e os programas que baixam a si mesmos** (`mvnw`, `gradlew`) podem usar a internet na primeira vez.
- **Bibliotecas do Python instaladas fora da pasta do projeto** são usadas do lugar onde estão, sem cópia.
- **Pelo GitHub ainda não:** a falha da verificação do GitHub e os comentários do pull request não voltam sozinhos. É a próxima parte.
- **O instalador ainda não tem assinatura digital.** O Windows avisa na primeira vez: "Mais informações" e "Executar assim
  mesmo".

## 5. Onde está o código

- Motor: `electron/conserto.cjs` (fila, licença e o próximo passo), `electron/conserto-sala.cjs` (a cópia à parte) e
  `electron/conserto-regras.cjs` (regras puras). Ligado em `electron/frota.cjs`.
- Disco: `electron/disco.cjs`. Quem mexe nas pastas da pessoa usa ele, e não `node:fs`.
- Terminais: `electron/caminhos.cjs` (`fecharTerminal` e `encerrarTerminais`) e `electron/terminal-quem.cjs` (quem está dentro de
  cada terminal, nos Windows anteriores ao 24H2). Testes: `tests/terminal-*-0.45.cjs`, `tests/saida-0.45.cjs`,
  `tests/saida-antiga-0.45.cjs` e `tests/saida-app-0.45.mjs`.
- Navegador: `electron/janelinhas.cjs` (janelinhas, links em outra aba e saída com texto por salvar), `src/data/faixas.ts` e
  `src/components/FaixaNavegador.tsx` (os avisos em cima da página).
- Tela: `src/data/conserto.ts` (as frases), `src/components/frota/Conferencia.tsx` e `src/styles/frota-conferencia.css`.
- Debug: `src/data/debug/conserto.ts` e `src/components/debug/vigia.ts`.
- Testes: `tests/conserto-*-0.45.*`. O motor de verdade está em `conserto-motor` (Git, npm e programas reais), a sala em
  `conserto-sala`, cada instante em `conserto-instantes`, e o app inteiro em `conserto-app`.
- Fotos do guia: `node tests/guia-conserto-0.45.mjs`.
