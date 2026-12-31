# Entrega da 0.48.0: Jornada, e o navegador e as novidades consertados

Publicada dentro da 0.49.0, em 31/12/2026 (https://github.com/cristianareco-spec/workspace_flow/releases/tag/v0.49.0). Não houve uma versão 0.48.0 separada.

Pedido do dono em 29/12/2026: "pode fazer o elemento Jornada agora, antes do navegador". O navegador novo ficou para depois.

## 1. O que mudou para a pessoa

| Onde | Como ficou |
|---|---|
| Quadro | Elemento novo, a Jornada: papéis nas raias, fases nas colunas, passos e setas. O trama arruma o desenho |
| Mudar | Arrastar um passo para outra raia ou fase refaz as setas. Tab cria o próximo passo |
| Texto | A jornada inteira abre como texto simples. O quadro mostra como fica antes de aplicar |
| Montar com IA | Cole um e-mail ou uma ata, confira no quadro e aplique |
| Soltar em peças | A jornada vira formas, textos e ligações do quadro, com as mesmas cores, letras e caminhos das setas |
| Botão direito num passo | As ações do passo vêm primeiro. As do card dizem "a jornada" |
| Copiar e colar | Com um passo escolhido, Ctrl+C, Ctrl+X e Ctrl+V são do passo |
| Exportar | PowerPoint com formas e textos editáveis, e PDF com texto que dá para copiar |
| Criar | No menu Criar, grupo Fluxo, e quatro modelos em Processos: pedido, admissão, manutenção e chamado |
| Conversa com a IA | Pediu jornada, swimlane ou processo por papel e fase, ela usa a Jornada. Para mudar um passo, mexe só nele |
| Gráficos | Um gráfico pode contar os passos por papel, fase ou tipo |
| Busca | O texto de qualquer passo é achado na busca do espaço |

A Jornada é livre no plano grátis, como as Raias.

## 2. Consertos da revisão da 0.46.0

**Navegador**
- O que a pessoa digita enquanto um site carrega fica na barra. Antes, o resto do texto caía dentro do site.
- A oferta de reabrir as abas da última vez espera a resposta da pessoa. Abrir e fechar a janela não apaga mais.
- O nome da aba nunca leva o endereço inteiro para o resto do app.
- Trocou de pessoa, ou mudou o que ela pode ver? A página inicial troca na hora.
- Quem só lê o espaço não põe página no quadro. O navegador diz por quê.
- Texto pela metade no campo do meio volta quando a pessoa volta à aba. Páginas que só mudam depois do "?" contam como páginas diferentes.
- Com a internet de volta, todas as abas que esperavam abrem, e não só a da frente.
- "Capturar", "Tela ao vivo", zoom e Copiloto descansam quando não há site.

**Novidades do repositório**
- Alguém refez o histórico no servidor? A tela diz quais versões e arquivos saem, e o trama guarda essas versões num ramo `trama/guardado-…` antes de trocar.
- Quando o agente fica só com a versão que chegou, a pergunta de juntar avisa que o trabalho da pessoa sai dali.
- A chave escrita no endereço do repositório não aparece mais na lista de programas do computador.
- Atualizar o projeto e aprovar uma tarefa entram na mesma fila, também no Windows.
- Uma olhada presa não trava os botões: o clique passa na frente.
- Projeto no meio de um cherry-pick, de um revert ou com arquivo em conflito não é gravado nem atualizado.
- A janelinha fechou antes do fim? O resultado chega como aviso, também quando não deu certo.
- No Windows, atualizar um projeto que tem um atalho de pasta não apaga mais o arquivo que está do outro lado dele.
- O Git mais novo recusa um repositório fechado com outra frase. O trama agora entende e pede para entrar na conta.

## 3. Bom saber

- As Raias continuam existindo, para faixas simples com cards soltos em cima.
- Os modelos de Jornada chegam com os passos escritos também no app instalado: eles são o modelo. Não há número nem pessoa inventada.
- Tirar uma fase ou um papel não apaga os passos: eles vão para o vizinho.
- Fechar o painel de texto ou de IA não apaga o que foi escrito. Reabrir devolve. Fechar o trama apaga.
- Mudar de tela no meio da frase grava o que foi escrito, no espaço de onde a pessoa veio. Passo novo sem nada escrito não fica.
- Peça solta que muda muito de lugar perde o caminho guardado da seta, que volta a ser desenhado pelo quadro.
- Cada jornada vai até 24 fases, 16 papéis, 200 passos e 400 ligações.

## 4. Segurança

- Jornada recebida em quadro, card ou backup é remontada campo por campo. Campo que ela não conhece não entra, e texto continua texto.
- Endereço escrito num passo pela IA passa pela mesma pergunta dos outros cards.

## 5. O que foi conferido

- `tests/jornada-ia-0.48.mjs`: 291 verificações das regras, da jornada recebida de fora e das ferramentas da IA rodando no app aberto no navegador de teste.
- `tests/jornada-dados-0.48.mjs`: o motor, o desenho e o que chega torto de fora, com limite de tempo na leitura do texto.
- `tests/jornada-pecas-0.48.mjs`: nenhuma ligação solta passa por cima de forma alheia nem anda em cima de outra.
- `tests/jornada-tela-0.48.mjs`: a jornada mexida com mouse e teclado no app aberto no navegador de teste.
- `tests/jornada-saidas-0.48.mjs` e `tests/jornada-exportar-0.48.mjs`: PowerPoint, PDF, draw.io e Mermaid.
- `tests/jornada-app-0.48.mjs`: no Electron, cria, arrasta um passo, salva PowerPoint, PDF e PNG, fecha e abre de novo.
- As suítes antigas de menu, modelos, novelos, trava da IA, quadro recebido, página exportada, títulos e textos.
- Bateria completa no Linux e as rodadas do Windows, com o app aberto de verdade nas duas.
- Achado de passagem, antigo e fora da Jornada: no Windows, `tests/terminal-porta-0.43.mjs` falhou em 1 de 14 rodadas ("rodar de novo" no instante em que o servidor cai). O mesmo código passou na rodada anterior. Fica para um conserto próprio.

## 6. O que não foi conferido, e os limites

- O instalador não foi aberto à mão num Windows. O app aberto de verdade é conferido por `tests/jornada-app-0.48.mjs`, no Linux e na esteira do Windows.
- Nenhuma IA de verdade montou uma jornada nos testes: foi conferido o que as ferramentas fazem com o pedido, e não o que cada modelo escolhe pedir.
- "Gravar o meu e atualizar" grava tudo o que a pessoa mudou, e não só os arquivos que bateram.
- Se outro programa buscar o histórico refeito antes do trama, ele não tem como saber da troca e propõe juntar os dois lados.
- O cabeçalho do espaço se ajusta quando a primeira aba do navegador abre.
- Novidades do repositório com contas reais, e macOS, não foram testados.
- Jornada com muitas ligações (mais de umas 250) demora mais de 50 milésimos para se redesenhar. A prévia se refaz no máximo uma vez por quadro da tela.
