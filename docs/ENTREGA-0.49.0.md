# Entrega da 0.49.0: Conexões da IA

Publicada em 31/12/2026: https://github.com/cristianareco-spec/workspace_flow/releases/tag/v0.49.0

Instalador: https://github.com/cristianareco-spec/workspace_flow/releases/download/v0.49.0/Trama-Setup-0.49.0.exe

Ela traz também a 0.48.0 inteira (`docs/ENTREGA-0.48.0.md`): a Jornada e os consertos do navegador e das novidades.

Pedido do dono em 26/12/2026: conexões MCP para todas as ferramentas que o trama já conecta, e para as de quem programa (Vercel, Supabase e outras).

## 1. O que mudou para a pessoa

| Onde | Como ficou |
|---|---|
| Integrações | Aba nova, Conexões da IA, com busca, grupos e o logo de cada ferramenta |
| Ligar | Um clique abre a página oficial no navegador da pessoa. Onde não há conta, uma chave, com o caminho para pegar |
| Permissão | Só ler, perguntar antes de mudar ou mudar sem perguntar. Escolhe uma vez por ferramenta |
| Sem volta | O que apaga, paga ou não dá para desfazer pergunta sempre |
| Quem usa | Chat e Frota, com um botão para cada um |
| Últimos usos | Qual agente usou, o que chamou e se foi permitido. O conteúdo não fica guardado |
| Trazer outra | Qualquer servidor MCP com endereço https |
| Na web | Exemplo para olhar. Ligar de verdade é no aplicativo |

## 2. Como funciona

- `electron/conexoes.cjs` liga, guarda e decide. `conexoes-entrada.cjs` faz a entrada (OAuth com PKCE, registro ou ficha pública), `conexoes-cliente.cjs` fala com o fabricante, `conexoes-porta.cjs` é a porta local, `conexoes-programa.cjs` cuida das que rodam por npm e `conexoes-regras.cjs` diz o que cada ferramenta faz.
- O agente recebe só o endereço da porta e um passe. `conexoes-agentes.cjs` escreve isso no formato de cada um.
- O catálogo é `electron/conexoes-catalogo.json`. As frases e os grupos da tela ficam em `src/data/conexoes.ts`.
- O que volta de uma ferramenta conta como conteúdo de fora: a trava de `src/ai/trava.ts` passa a valer na conversa.
- `docs/ficha-do-trama.json` é a ficha pública que apresenta o trama aos fabricantes. Ela precisa estar na linha principal.

## 3. O que foi conferido

- Servidor MCP de mentira neste computador: entrada, renovação, chave, troca de nível, recusa, queda e desligamento.
- Chat com Claude Code, Codex e Gemini de mentira, e a Frota com Claude Code, Codex e Copilot de mentira: a chave não chega ao agente, e o passe morre no fim.
- Claude Code, Codex, Gemini e Copilot de verdade, sem conta e com um modelo de mentira, usaram uma conexão do trama.

## 4. Limites

- **Nenhuma conta de verdade foi usada.** A primeira entrada em cada fabricante ainda precisa ser feita por uma pessoa.
- Cursor e Antigravity recebem a configuração no formato deles, mas não foram provados com o programa de verdade: os dois exigem uma conta para abrir.
- Algumas ferramentas aparecem como "Ainda não", com o motivo. Google Cloud é uma delas.
- As conexões funcionam com o trama aberto.
