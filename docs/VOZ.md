# Voz e motion do trama

Guia vivo do kit complementar da marca dentro do app. Vale para o sistema e para o marketing.

## Como a gente fala

- Direta, leve e pontual. Frases curtas, com ponto final. Sem exclamação.
- "trama" sempre minúsculo no texto.
- Diz o que aconteceu e qual é o próximo passo. Nada de jargão técnico na frente da pessoa.

| Como escrevemos | Como evitamos |
| --- | --- |
| Algo saiu do lugar. Tente de novo em instantes. | Oops! Erro fatal. |
| Tudo em dia. Aproveite o respiro. | Parabéns! Você concluiu todas as tarefas! |
| Tramando o resumo… | Processando seus dados… |
| Abrir o espaço | Clique aqui |
| Nada por aqui ainda. | Seja bem-vindo à plataforma incrível |

O teste `tests/voz-0.38.mjs` varre `src/` e `electron/` e falha se aparecer algo da coluna da direita.

## Onde fica no código

- `src/data/voz.ts`: frases da marca (`VOZ`), o que evitar (`EVITAR`) e o tradutor de erros (`vozDoErro`, `fraseDoErro`). Erros técnicos (rede, tempo esgotado, permissão, 401/403, 429, 5xx, disco cheio) viram uma frase humana; o detalhe técnico fica guardado, não na frente.
- `src/components/Notice.tsx`: `notify(texto, tom)` com texto animado. Erro em rosa (`--crit`), fica 6 s e é lido por leitor de tela. `notifyErro(e, acao)` já passa pelo tradutor.
- `src/components/MarcaMotion.tsx`:
  - `TextoAnimado`: as palavras sobem como na abertura do app.
  - `Ponto`: o ponto da marca (cai, pula, pulsa).
  - `Carregando`: o ponto pulando, com ou sem a linha.
  - `Estado`: vazio, feito, pensando e erro, com o desenho de linhas e o ponto coral (rosa no erro).
- `src/styles/marca-estados.css`: estilos do kit. Reaproveita as animações de `src/styles/marca.css`.

## Onde já está

- Avisos (toasts) de todo o app.
- Vazios: central de notificações ("Tudo em dia."), boletim, comentários, cronograma e lista de espaços.
- Tela de erro do app: "Algo saiu do lugar." com "Tentar de novo" e o detalhe técnico recolhido.
- Carregar projeto de uma pasta: a linha de sempre, com o ponto quicando na ponta e as fases com texto animado.
- Agente trabalhando: o ponto pulsando e "Tramando…" no card do novelo e no chat da IA.

## Usar com critério

- Motion só onde ajuda a entender o que está acontecendo. Tudo respeita "reduzir movimento" do sistema.
- Fontes do app são locais (Inter e Nunito), sem buscar nada na internet.
- Nomes da marca (Fio, Nó, Pulso, Ritual) só onde deixam a tela mais clara. Não trocamos nomes que as pessoas já conhecem.
- Peças de marketing (landing, redes, campanhas) não entram no app.
