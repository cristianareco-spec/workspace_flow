// Card da Frota num espaço (0.41): quais tarefas entram nele, em que ordem, e o que passa nas ligações.
// Uso: node --experimental-strip-types tests/frota-pulso-dados-0.41.mjs
import assert from 'node:assert/strict';
import { pulsoDe, tarefasDoCard } from '../src/data/frotaPulso.ts';
import { exemplosFrota } from '../src/data/frota.ts';
import { avisoParaItem } from '../src/data/central.ts';
const agora = Date.now(), base = exemplosFrota(agora)[0];
const t = (id, x = {}) => ({ ...base, id, titulo: id, raiz: '/casa/loja', root: '/casa/loja', viva: true, atividade: 'trabalhando', confianca: false, pergunta: undefined, permissao: undefined, juntada: undefined, conflito: undefined, criada: agora - 1000, ultimoSinal: agora - 500, ...x });
const permissao = { id: 'p', texto: 'npm install', ferramenta: 'Bash', desde: agora };
const lista = [t('anda'), t('entrou', { juntada: { em: agora } }), t('pede', { permissao, atividade: 'permissao', ultimoSinal: agora - 100 }), t('outro', { raiz: '/casa/blog', root: '/casa/blog' }), t('vizinho', { raiz: '/casa/loja2', root: '/casa/loja2' }), t('dentro', { raiz: '/casa', root: '/casa/loja/app' })];
const doCard = tarefasDoCard(lista, '/casa/loja', agora);
assert.deepEqual(doCard.abertas.map((x) => x.id), ['pede', 'anda', 'dentro'], 'quem espera a pessoa vem primeiro; pasta parecida e outro projeto ficam fora');
assert.equal(doCard.prontas, 1); assert.equal(tarefasDoCard(lista, undefined, agora).abertas.length, 5, 'sem projeto escolhido, mostra todos');
assert.equal(tarefasDoCard([t('win', { raiz: 'C:\\loja', root: 'C:\\loja\\app' })], 'C:\\loja', agora).abertas.length, 1, 'pasta do Windows');
assert.deepEqual(pulsoDe([], agora), { em: 0, jeito: 'parado' });
assert.deepEqual(pulsoDe(doCard.abertas, agora), { em: agora - 100, jeito: 'espera' });
assert.equal(pulsoDe([t('a', { atividade: 'pergunta' })], agora).jeito, 'espera', 'pergunta também para o fio');
assert.equal(pulsoDe([t('a')], agora).jeito, 'corre'); assert.equal(pulsoDe([t('a'), t('b', { atividade: 'falhou', viva: false })], agora).jeito, 'erro', 'o erro vence');
const av = (tone) => avisoParaItem({ id: '1', svc: 'frota', title: 'Tela', body: 'Pronto', at: agora, rota: '/frota?tarefa=1', tone });
assert.deepEqual([av('ok').prioridade, av('erro').prioridade, av().origem, av().acao.rotulo], ['media', 'alta', 'Frota', 'Ver'], 'na central de avisos');
console.log(JSON.stringify({ erros: [] }));
