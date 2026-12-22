# Planos, trava e cobrança

Como o plano funciona no trama e onde cada peça do kit entra. A fonte única dos planos é `src/data/planos.ts`; a de "que card pede que recurso" é `src/data/travas.ts`.

## Como está hoje

- `COBRANCA_LIGADA` é `false` e o plano padrão é `trama`: ninguém vê cadeado, selo ou guarda.
- A trava só vale para **criar**. Abrir, editar, mover, exportar e importar um espaço recebido nunca pedem plano.
- A licença offline (`src/data/licenca.ts`) só entra em jogo com a cobrança ligada. Licença válida = plano `trama`; sem licença = `semente` se o plano grátis estiver à mostra (`OFERTA.mostrarGratis`), senão sem plano.
- Nada libera o plano porque o pagamento abriu: quem confirma é o servidor de cobrança, que ainda não existe.

## Para ligar

1. Criar as chaves no computador de quem vende: `node scripts/licenca.mjs chaves`. Colar a pública em `src/data/licencaPublica.ts`.
2. Decidir `OFERTA.mostrarGratis` e conferir preços e textos em `src/data/planos.ts`.
3. Mudar `COBRANCA_LIGADA` para `true`. "Meu plano" aparece em Ajustes.
4. Com meio de pagamento: preencher `src/data/pagamento.ts` (o segredo do pagamento nunca entra no app). O servidor também precisa dizer, a cada abertura do app, qual plano está valendo: hoje só a licença fica guardada, e o plano confirmado no pagamento vale até fechar o app.

## Onde cada peça está

| Peça | Arquivo | Situação |
|---|---|---|
| `TelaBloqueada` + `Guarda` | `src/App.tsx`, rota `/novelos` | colocada |
| `JanelaPlano` (uma só) | `src/App.tsx` | colocada |
| `VeuPlano` + `Cadeado` | `src/screens/Boasvindas.tsx`, passo do primeiro novelo | colocada |
| `CardBloqueado` | `src/screens/Espacos.tsx`, fim da grade, só sem plano | colocada |
| `AvisoLimite` | `src/screens/Espacos.tsx`, só no plano grátis | colocada |
| `SeloPlano` | menu Novelos (`Shell.tsx`), títulos dos grupos de "Criar aqui" (`Chrome.tsx`), linha do n8n (`Integrar.tsx`) | colocada |
| `comEspaco` | `NewSpace`, `Espacos`, `Trilhas`, `Boasvindas` | colocada |
| `liberado` / `cardsLiberados` | criação no quadro (`CanvasScreen.tsx`) | colocada |
| `comPlano('automacoes')` | n8n, em `Conexoes.tsx` | colocada |
| Recusa por texto para a IA | `src/ai/tools.ts` (`exigirPlano`, `exigirEspaco`) | colocada |
| Recurso `equipe` (só o dono entra) | `Entrar.tsx`, `Pessoas.tsx` | acrescentado: decisão do dono |
| `CarregandoTrama` | `Suspense` em `App.tsx` e conferência do pagamento | colocada |
| `Tecendo` | `ProjetoLoader.tsx` | colocada |
| `BotaoCarregando` | Integrações, n8n, Rede, Base de dados, agentes | colocada |
| `MeuPlano` + campo da licença (`chave`) | `src/screens/PlanoAjustes.tsx` | pronta, espera a cobrança |
| `PlanoAtivado` | `JanelaPlano` | espera o servidor confirmar o pagamento |
| `EsqueletoPlanos` | sem lugar hoje | espera: os planos são locais |
| Ícones `cartao`, `recibo`, `pix`, `teste`, `suporte` | sem lugar hoje | espera a cobrança |
| Pelúcia do guarda em todos os novelos | `src/three/pelo.ts` (base comum), `src/three/pelucia.ts`, `NoveloAvatar.tsx` | colocada |
| Opção "Topete" | `NoveloUI.tsx`, `CriarNovelo.tsx` | removida da tela; o valor antigo continua salvo |
| Login e Rede da empresa | `LoginEmpresa.tsx`, `RedeEmpresa.tsx` | sem trava, até o dono decidir |

## Lugares que parecem faltar (não colocados, para o dono decidir)

- A tela Novelos inteira fica trancada sem o plano, como o kit pede, até para quem já criou novelos. O resto do app só tranca a criação. Alternativa: trancar só para quem ainda não tem novelo.
- Duplicar, colar, inserir da biblioteca e "processo do card" criam cards de recursos pagos sem passar pela trava.
- Colar passos do n8n no quadro e inserir um modelo pela IA de fora (MCP) não passam por `cardsLiberados` do quadro.
- O card do plano semente não diz que só uma pessoa usa.
- O medidor mostra "6 de 1" para quem já tem mais espaços que o limite.
- No menu "Criar aqui", o Pipe fica no grupo Fluxo e não leva selo: o kit só põe selo em grupo inteiro.
