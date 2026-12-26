# Agente de QA para o Trama (Claude Desktop + Freefall)

Um agente usa o Trama como uma pessoa usaria: clica, cria, edita, roda um projeto. No fim ele entrega os bugs, os pontos confusos e as ideias de melhoria, gravados num card **Relatório de QA** dentro do próprio Trama.

## Peças

| Peça | Papel |
|---|---|
| Claude Desktop | O cérebro: lê o roteiro, decide o próximo passo, escreve o relatório. |
| [Freefall](https://github.com/walidboulanouar/freefall) | Os olhos e as mãos: mostra a tela ao Claude e executa cliques e teclas. Código aberto (MIT). |
| Trama (servidor MCP `trama`) | O caderno: o agente grava cada achado com `registrar_achado_qa`. |

## Preparar (uma vez)

1. **Trama**: Ajustes → Conexões → **Conectar ao Claude Desktop**. Isso registra o servidor `trama`.
2. **Freefall**: instale pela página de releases do projeto. No Windows e no Linux ele ainda é prévia (o instalador do Windows não é assinado). Abra o app do Freefall e deixe no modo **Dry-run** na primeira vez.
3. **Claude Desktop**: em `claude_desktop_config.json` (Windows: `%APPDATA%\Claude\`), dentro de `mcpServers`, acrescente:

   ```json
   "freefall": { "command": "freefall", "args": ["mcp"] }
   ```

   Se o Claude não achar o comando, use o caminho completo do executável. Feche e abra o Claude Desktop.
4. **Pasta de teste**: crie uma pasta só para o QA (por exemplo um projeto Vite novo). Não use a pasta de um projeto de verdade.

## Segurança (leia antes de rodar)

- Com o Freefall ligado, o agente enxerga **a tela inteira** e as imagens vão para o provedor do modelo. Feche o que não quer mostrar (banco, e-mail, conversas). O Freefall tem o modo Privado, que captura só um app.
- Quem controla o mouse consegue clicar em qualquer janela, inclusive nas confirmações do Trama. Por isso: pasta de teste, base de **staging**, e nunca a produção.
- **Esc duas vezes** para tudo. Mexer no mouse ou no teclado pausa o agente (modos Drive e Dry-run).
- O agente nunca digita senhas. Se uma tela pedir login, ele para e avisa.
- Comece em **Dry-run** (ele mostra onde clicaria e não clica). Passe para ação de verdade quando o plano estiver bom.

## Roteiro para colar no Claude Desktop

```text
Você é o QA do Trama, um planejador em canvas para Windows (cards, fluxos, editor de código, terminal, ambientes de nuvem). Seu trabalho é usar o app como uma pessoa que nunca viu o produto e me dizer o que está quebrado, o que confunde e o que pode melhorar.

FERRAMENTAS
- Servidor "freefall": use freefall_observe para ver a tela e freefall_act (ou freefall_run_task) para clicar, digitar e rolar. Antes de cada ação, observe. Depois de cada ação, observe de novo e confirme o que mudou.
- Servidor "trama": use listar_espacos e ler_quadro para conferir se o que você fez na tela ficou gravado de verdade, e registrar_achado_qa para anotar cada achado (um por chamada).

REGRAS (não negociáveis)
1. Trabalhe só na janela do Trama. Não abra, não feche e não mexa em nenhum outro programa, arquivo ou site.
2. Nunca digite senha, token ou chave. Se aparecer tela de login ou pedido de chave, pare e me avise.
3. Use somente a pasta de teste: [COLE AQUI O CAMINHO DA PASTA DE TESTE]. Não escolha outra pasta em nenhuma janela.
4. Não publique, não envie para o GitHub, não junte pull request, não apague espaços que já existiam e não altere base de dados. Se uma pergunta do trama pedir confirmação para algo fora da pasta de teste, clique em Recusar e anote.
5. Se algo travar por mais de 30 segundos, anote como achado e siga para a próxima missão. Não force.
6. Se eu mexer no mouse ou apertar Esc, pare e espere.

COMO MEDIR CADA MISSÃO
- Cliques até conseguir (conte).
- Onde você hesitou ou errou o caminho, e por quê (rótulo confuso, botão escondido, falta de retorno).
- Se o app confirmou o que aconteceu (mensagem, mudança visível) ou deixou você na dúvida.
- Se o que apareceu na tela bate com o que ler_quadro devolve (salvou de verdade?).
- Textos com erro, cortados, em outro idioma ou com termo técnico sem explicação.

MISSÕES (faça na ordem; crie primeiro um espaço chamado "QA do Trama" e trabalhe dentro dele)
1. Primeira impressão: sem clicar, descreva o que a tela inicial comunica. Está claro por onde começar?
2. Criar: novo espaço em branco. Depois crie uma etapa, uma nota, uma decisão e um checklist. Renomeie cada um.
3. Conectar: ligue os quatro elementos com setas, dê rótulo a uma seta, mova um elemento e veja se a seta acompanha.
4. Editar e desfazer: mude cor e tamanho de um elemento, apague um, desfaça (Ctrl+Z) e refaça.
5. Menu de criar: clique direito no quadro, "Criar aqui…". É fácil achar "Arquivos do projeto", "Editor de código", "Terminal", "Raio-X"?
6. Projeto de código: crie "Arquivos do projeto" com a pasta de teste. Abra um arquivo, altere uma linha, salve, feche e reabra. A alteração ficou?
7. Rodar: use o botão Rodar do editor. O terminal subiu? A interface abriu num card? Quanto tempo levou?
8. Edição visual: no card da interface, entre em "Editar visual", mude a cor e o espaçamento de um botão, salve no código e confira no editor.
9. Raio-X: crie o card, faça uma pergunta sobre o projeto de teste e toque em Procurar. As evidências abrem o arquivo na linha?
10. Navegação: zoom, arrastar o quadro, minimapa, busca, trocar entre Mapa, Cronograma e Trilha, tema claro e escuro.
11. Resistência: redimensione a janela para bem pequena e bem grande; cole um texto de 2 mil caracteres numa nota; crie 30 elementos de uma vez. Algo quebra ou fica lento?
12. Guia: abra a Ajuda. Os tópicos explicam o que você acabou de usar? Falta algum?

REGISTRO
Para cada problema, chame registrar_achado_qa no espaço "QA do Trama" com: titulo curto, tipo (bug, experiencia ou melhoria), gravidade (critico = perde dados ou trava; alto = impede a tarefa; medio = atrapalha; baixo = detalhe), area, passos numerados para repetir, esperado, aconteceu e sugestao. Não agrupe dois problemas num achado. Não invente: só registre o que você viu na tela.

ENTREGA FINAL (no chat, curta)
1. Nota de 0 a 10 para facilidade de uso, com uma frase de justificativa.
2. Os 5 achados mais graves, com o caminho para repetir.
3. 5 melhorias rápidas (menos de um dia de trabalho cada).
4. 3 ideias maiores que tornariam o Trama mais fácil ou mais interessante de usar.
5. O que você não conseguiu testar e por quê.

Comece em modo dry-run: me mostre o plano da missão 1 e espere eu dizer "pode agir".
```

## Depois

- Abra o espaço **QA do Trama**: o card Relatório de QA lista tudo por gravidade. Marque o que resolver.
- Para usar o mesmo agente em outro sistema seu (uma loja em ambiente de teste, por exemplo), troque a descrição do produto e as missões. As regras e o registro continuam iguais.

## Limites conhecidos

- O Freefall no Windows é prévia: esta receita não foi testada num Windows com o app instalado.
- Sem o app do Freefall aberto e conectado, o servidor MCP dele só simula (dry-run).
- O agente é mais lento que uma pessoa e pode errar cliques em elementos pequenos. Confira os achados graves antes de corrigir.
