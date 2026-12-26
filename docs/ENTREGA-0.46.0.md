# Entrega da 0.46.0: navegador à mão e novidades do repositório

Versão 0.46.0, **publicada em 26/12/2026** com a palavra do dono, que preferiu testar ele mesmo a esperar os consertos que faltavam.

## 1. O que entrou

| Peça | Onde ficou |
|---|---|
| Botão "Navegador" | Tela dos espaços, ao lado da busca. As abas abertas também aparecem de dentro do espaço |
| Página inicial do navegador | Favoritos, abas da última vez e sites dos seus espaços |
| Novidades do repositório | O trama avisa que o projeto clonado tem novidade, mostra o que chegou e atualiza com um clique, sem clonar de novo |
| Os dois mexeram no mesmo lugar | Um agente junta na cópia dele, e a pessoa aprova |

## 2. Consertado antes de sair

- Juntar uma tarefa ou atualizar o projeto podia apagar um arquivo que só a pessoa tinha, por exemplo quando uma pasta virou atalho para outro lugar. **O defeito já existia na 0.45.0.** Agora cada arquivo é conferido antes de sair, e na dúvida o trama para e avisa.
- Trocar de histórico não some mais com arquivo ignorado quando uma pasta vira arquivo, ou o contrário.
- Uma parada no meio devolve o projeto ao que era.

Testes: `tests/novidades-guarda-0.46.cjs` e `tests/novidades-motor-0.46.cjs`.

Motor: 194 de 194 partes. Guarda: 8 de 9. A parte `sobra` falha por um defeito já conhecido: a segunda tentativa depois de uma recusa, da lista abaixo.

## 3. O que ainda falta consertar

Duas revisões independentes acharam 50 pontos, 12 sérios. Estes ficaram para a próxima versão:

**Novidades do repositório**
- Use só com projetos em que você confia. Olhar as novidades ainda lê configurações que vieram junto com o projeto.
- Use o login normal do Git, sem chave escrita no endereço do repositório.
- Quando alguém refaz o histórico no servidor, o botão de trocar não mostra tudo o que sai. Guarde uma cópia antes. Se a primeira tentativa for recusada, a segunda pode não reconhecer a troca.
- Quando um agente junta os dois lados, confira o resultado: o aviso não aparece se ele ficar só com o lado da internet.
- Uma olhada pode ficar presa com a internet ruim. Fechar e abrir o trama resolve.
- No Windows, não atualize o projeto e aprove uma tarefa ao mesmo tempo.

**Navegador**
- Uma página sem título pode mostrar o endereço inteiro no nome da aba.
- Trocou de pessoa no trama? A página inicial ainda mostra os sites dos espaços da anterior. Feche e abra o navegador.
- Abrir e fechar o navegador sem usar perde a oferta de reabrir as abas da última vez.
- O que se digita na barra enquanto um site carrega pode cair dentro do site.

Fora do que foi conferido: macOS, e a parte das novidades com contas reais.
