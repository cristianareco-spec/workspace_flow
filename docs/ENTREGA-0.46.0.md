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

## 3. O que ainda faltava consertar

Duas revisões independentes acharam 50 pontos, 12 sérios. Os que ficaram fora desta versão estão consertados: dois na 0.47.1 e os outros na 0.48.0 (`docs/ENTREGA-0.48.0.md`, parte 2). O que continua como limite está escrito lá.

Fora do que foi conferido: macOS, e a parte das novidades com contas reais.
