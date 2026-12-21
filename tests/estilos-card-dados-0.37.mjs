// Estilos do card (0.37): lista sem repetição e leitura tolerante do que a IA escreve.
import { ESTILOS_CARD, normEstiloCard } from '../src/data/estilosCard.ts';
import { normPipe } from '../src/data/pipes.ts';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
ok(ESTILOS_CARD.length === 16, 'deveriam ser 16 estilos: ' + ESTILOS_CARD.length);
ok(new Set(ESTILOS_CARD.map((e) => e.id)).size === ESTILOS_CARD.length, 'id repetido');
ok(new Set(ESTILOS_CARD.map((e) => e.nome)).size === ESTILOS_CARD.length, 'nome repetido');
ok(normEstiloCard('vidro') === 'vidro', 'id direto');
ok(normEstiloCard('Chanfrado') === 'chanfro', 'pelo nome');
ok(normEstiloCard('Cor no topo') === 'topo', 'nome com espaço');
ok(normEstiloCard('glass') === 'vidro' && normEstiloCard('ticket') === 'ingresso', 'apelidos em inglês');
ok(normEstiloCard('') === undefined && normEstiloCard(undefined) === undefined, 'vazio vira simples');
ok(normEstiloCard('qualquer coisa') === undefined, 'desconhecido vira simples');
ok(normEstiloCard('<script>') === undefined, 'nada estranho vira classe');
// fase do pipe: guarda o estilo, aceita o nome, e a faixa lateral vira o simples
ok(normPipe({ estilo: 'vidro' }).estilo === 'vidro', 'fase não guardou o estilo');
ok(normPipe({ estilo: 'Ingresso' }).estilo === 'ingresso', 'fase pelo nome');
ok(normPipe({ estilo: 'lado' }).estilo === undefined, 'lateral não vale no pipe');
ok(!('estilo' in normPipe({})), 'fase sem estilo ganhou estilo');
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'estilos-card-dados: sem erros');
process.exit(erros.length ? 1 : 0);
