// Puxar o fio (0.43): de onde vem, aonde leva, o caminho de um elemento até outro e a história contada passo a passo.
// Uso: node tests/puxar-fio-dados-0.43.mjs
import { alcance, chegada, duraFio, emFila, fraseDaRota, fraseDoAlcance, historiasProntas, juntaNomes, limparHistorias, macio, montarGrafo, passosVivos, porcao, roteiroSugerido, rota, tempoDoPasso, textoSugerido, vizinhos } from '../src/data/puxarFio.ts';

let falhas = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { falhas++; console.log('  ✗', m); } };
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}`);

const no = (id, x = {}) => ({ id, type: 'shape', data: { text: id }, ...x }), liga = (source, target, data, id = `${source}-${target}`) => ({ id, source, target, data });
/* A arquitetura do modelo "Aplicação web": gente → site e app → CDN → API → quatro serviços. */
const nos = ['gente', 'site', 'app', 'cdn', 'api', 'auth', 'cache', 'banco', 'arquivos', 'nota'].map((id) => no(id));
const setas = [liga('gente', 'site'), liga('gente', 'app'), liga('site', 'cdn', { label: 'HTTPS' }), liga('cdn', 'api'), liga('app', 'api'), liga('api', 'auth'), liga('api', 'cache'), liga('api', 'banco', { label: 'SQL' }), liga('api', 'arquivos')];
const g = montarGrafo(nos, setas), nome = (id) => ({ gente: 'Usuário', site: 'Site', app: 'App', cdn: 'CDN', api: 'API', auth: 'Login', cache: 'Cache', banco: 'Banco', arquivos: 'Arquivos', nota: 'Nota' })[id] ?? id;
const ids = (a) => [...a.nos.keys()].sort();

/* ---------- De onde vem e aonde leva ---------- */
{ const a = alcance(g, 'api', 'vai'); igual(ids(a), ['api', 'arquivos', 'auth', 'banco', 'cache'], 'aonde leva'); igual([a.quantos, a.saltos, a.fios.length], [4, 1, 4], 'conta sem ele mesmo'); ok(a.fios.every((f) => f.de === 'api' && !f.volta), 'desenha saindo dele, no sentido da seta'); }
{ const a = alcance(g, 'api', 'vem'); igual(ids(a), ['api', 'app', 'cdn', 'gente', 'site'], 'de onde vem'); igual([a.quantos, a.saltos], [4, 2], 'o mais longe'); ok(a.fios.every((f) => f.volta), 'puxa para trás: contra a seta'); igual([a.nos.get('cdn'), a.nos.get('app'), a.nos.get('gente')], [1, 1, 2], 'cada um no seu passo'); igual(a.fios.map((f) => f.salto), [1, 1, 2, 2, 3], 'os fios saem na ordem dos passos, com a segunda entrada de quem já apareceu'); }
{ const a = alcance(g, 'api', 'dois'); igual([a.quantos, a.fios.length], [8, 9], 'os dois lados, sem repetir'); }
{ const a = alcance(g, 'nota', 'dois'); igual([a.quantos, a.fios.length, a.volta], [0, 0, false], 'elemento solto: nada'); }
igual(alcance(g, 'nao-existe', 'vai').quantos, 0, 'id que não existe não quebra');

/* ---------- Setas ---------- */
{ const h = montarGrafo(nos, [liga('site', 'api', { arrows: 'both' })]); igual([alcance(h, 'api', 'vai').quantos, alcance(h, 'api', 'vem').quantos], [1, 1], 'seta nas duas pontas vale nos dois sentidos'); ok(alcance(h, 'api', 'vai').fios[0].volta, 'voltando, o desenho corre ao contrário'); igual(alcance(h, 'api', 'dois').fios.length, 1, 'e é um fio só'); ok(!alcance(h, 'api', 'dois').volta, 'ir e voltar pela mesma ligação não é dar a volta'); }
{ const h = montarGrafo(nos, [liga('site', 'api', { arrows: 'none' })]); igual([alcance(h, 'site', 'vai').quantos, alcance(h, 'site', 'vem').quantos], [1, 0], 'sem seta: vale de quem saiu, como no recolher ramo'); }
{ const h = montarGrafo([no('a'), no('b', { hidden: true }), no('c', { data: { draft: true } }), no('d')], [liga('a', 'b'), liga('a', 'c'), liga('a', 'a'), liga('a', 'sumiu'), { ...liga('a', 'd'), hidden: true }]); igual(alcance(h, 'a', 'dois').quantos, 0, 'escondido, rascunho, laço nele mesmo e ponta que sumiu ficam de fora'); }
/* Uma volta (a → b → c → a) termina e avisa. */
{ const h = montarGrafo([no('a'), no('b'), no('c')], [liga('a', 'b'), liga('b', 'c'), liga('c', 'a')]), a = alcance(h, 'a', 'vai'); igual([a.quantos, a.fios.length, a.volta], [2, 3, true], 'o caminho em círculo acaba e conta que dá a volta'); }
/* Muitos elementos: não trava. */
{ const N = 3000, ns = Array.from({ length: N }, (_, i) => no('n' + i)), es = ns.slice(1).map((x, i) => liga('n' + i, x.id)), t = performance.now(), h = montarGrafo(ns, es), a = alcance(h, 'n0', 'vai'), r = roteiroSugerido(h); ok(a.quantos === N - 1 && r.length <= 12 && r[0] === 'n0', 'fila de 3000'); ok(performance.now() - t < 1500, 'em menos de um segundo e meio: ' + Math.round(performance.now() - t)); }

/* ---------- O caminho até outro ---------- */
{ const r = rota(g, 'gente', 'banco'); igual(r.nos, ['gente', 'app', 'api', 'banco'], 'o caminho mais curto'); igual(r.fios.map((f) => f.lig), ['gente-app', 'app-api', 'api-banco'], 'e as ligações dele'); ok(!r.inverso, 'no sentido certo'); }
{ const r = rota(g, 'banco', 'gente'); ok(r.inverso, 'só existe ao contrário: diz isso'); igual(r.nos, ['gente', 'app', 'api', 'banco'], 'e mostra o caminho que existe'); }
igual([rota(g, 'site', 'app'), rota(g, 'nota', 'api'), rota(g, 'api', 'api')], [null, null, null], 'sem caminho: nada');

/* ---------- Vizinhos: o que está escrito em cada ligação ---------- */
igual(vizinhos(g, 'api').vem.map((v) => v.id), ['cdn', 'app'], 'chegam nele'); igual(vizinhos(g, 'api').vai.map((v) => [v.id, v.rotulo]), [['auth', ''], ['cache', ''], ['banco', 'SQL'], ['arquivos', '']], 'saem dele, com o rótulo');

/* ---------- Frases ---------- */
igual(juntaNomes(['A']), 'A', 'um'); igual(juntaNomes(['A', 'B']), 'A e B', 'dois'); igual(juntaNomes(['A', 'B', 'C', 'D', 'E'], 3), 'A, B, C e mais 2', 'muitos'); igual(juntaNomes(['A', 'B', 'C', 'D'], 3), 'A, B, C e D', 'nunca "e mais 1"');
igual(fraseDoAlcance('API', 'vai', alcance(g, 'api', 'vai')), 'API leva direto a 4 elementos.', 'direto');
igual(fraseDoAlcance('API', 'vem', alcance(g, 'api', 'vem')), '4 elementos chegam em API. O mais longe está a 2 passos.', 'de longe');
igual(fraseDoAlcance('Banco', 'vai', alcance(g, 'banco', 'vai')), 'Nada sai de Banco. O fio termina aqui.', 'ponta');
igual(fraseDoAlcance('Usuário', 'vem', alcance(g, 'gente', 'vem')), 'Nada chega em Usuário. O fio começa aqui.', 'começo');
igual(fraseDoAlcance('Nota', 'dois', alcance(g, 'nota', 'dois')), 'Nada se liga a Nota. Faça uma ligação para ter um fio para puxar.', 'solto');
igual(fraseDaRota(rota(g, 'gente', 'banco'), 'gente', 'banco', nome), 'São 3 passos, passando por App e API.', 'caminho');
igual(fraseDaRota(rota(g, 'api', 'banco'), 'api', 'banco', nome), 'API leva direto a Banco.', 'caminho de um passo');
igual(fraseDaRota(rota(g, 'banco', 'app'), 'banco', 'app', nome), 'De Banco não se chega a App. O fio vai ao contrário: de App a Banco são 2 passos.', 'ao contrário');
igual(fraseDaRota(null, 'nota', 'api', nome), 'Nada liga Nota a API. São fios separados.', 'sem caminho');

/* ---------- A história sugerida ---------- */
igual(roteiroSugerido(g), ['gente', 'site', 'cdn', 'app', 'api', 'auth', 'cache', 'banco', 'arquivos'], 'só fala de quem recebe depois de apresentar quem manda; o que está solto não entra');
igual(roteiroSugerido(g, new Set(['app', 'api', 'banco'])), ['app', 'api', 'banco'], 'só o pedaço pedido');
{ const ns = ['raiz', ...Array.from({ length: 20 }, (_, i) => 'f' + i)], h = montarGrafo(ns.map((x) => no(x)), ns.slice(1).map((x) => liga('raiz', x))), r = roteiroSugerido(h, undefined, 12, 'f19'); ok(r.length === 12 && r[0] === 'raiz' && r.includes('f19'), `cortando, quem foi escolhido fica: ${r}`); }
ok(roteiroSugerido(montarGrafo([no('a')], [])).length === 0, 'sem ligação não há história');
{ const h = montarGrafo([no('a'), no('b')], [liga('a', 'b'), liga('b', 'a')]); igual(roteiroSugerido(h), ['a', 'b'], 'em círculo começa pelo primeiro'); }
{ const h = montarGrafo(['a', 'b', 'c', 'd'].map((x) => no(x)), [liga('a', 'b'), liga('b', 'c'), liga('c', 'b'), liga('c', 'd')]); igual(roteiroSugerido(h), ['a', 'b', 'c', 'd'], 'círculo no meio do caminho não prende a história'); }
/* O fio entre um passo e o próximo é achado na hora: quem mexe no quadro não quebra a história. */
{ const p = ['gente', 'api', 'banco', 'cache'].map((alvo) => ({ alvo })); igual(chegada(g, p, 0), { fios: [] }, 'o primeiro não chega de lugar nenhum'); igual(chegada(g, p, 1).fios.map((f) => f.lig), ['gente-app', 'app-api'], 'passa pelos do meio'); const c = chegada(g, p, 3); igual([c.de, c.fios.map((f) => f.lig)], ['api', ['api-cache']], 'volta ao último de onde dá para sair'); }
{ const p = [{ alvo: 'banco' }, { alvo: 'api' }], c = chegada(g, p, 1); igual([c.de, c.fios.map((f) => [f.lig, !!f.volta])], ['banco', [['api-banco', true]]], 'contra a seta, corre ao contrário'); }
igual(chegada(g, [{ alvo: 'nota' }, { alvo: 'api' }], 1).fios, [], 'sem ligação, só muda de lugar');
igual(passosVivos(g, [{ alvo: 'api' }, { alvo: 'apagado' }, { alvo: 'nota' }]).map((p) => p.alvo), ['api', 'nota'], 'elemento apagado sai da história sem travar');
igual(textoSugerido(g, 'api', nome, 'Node.js'), 'Node.js. Vem de CDN e App. Segue para Login, Cache, Banco e Arquivos.', 'o texto conta o que se vê');
igual(textoSugerido(g, 'cdn', nome), 'Vem de Site (HTTPS). Segue para API.', 'com o rótulo da ligação'); igual(textoSugerido(g, 'gente', nome, 'Quem compra!'), 'Quem compra! Segue para Site e App.', 'não dobra a pontuação');
ok(tempoDoPasso({ texto: '' }) >= 2200 && tempoDoPasso({ texto: 'x'.repeat(5000) }) <= 14000 && tempoDoPasso({ texto: 'x'.repeat(100) }) > tempoDoPasso({ texto: 'x' }), 'tempo de leitura com piso e teto');

{ const l = historiasProntas(g, [{ id: 'h', nome: 'Curta', passos: [{ id: '1', alvo: 'gente', titulo: '', texto: 'Um' }, { id: '2', alvo: 'sumiu', titulo: 'x', texto: '' }, { id: '3', alvo: 'cdn', titulo: 'A porta', texto: '' }, { id: '4', alvo: 'site', titulo: '', texto: '' }] }, { id: 'v', nome: 'Vazia', passos: [{ id: '5', alvo: 'sumiu', titulo: '', texto: '' }] }], nome);
  igual(l, [{ nome: 'Curta', passos: [{ alvo: 'gente', titulo: 'Usuário', texto: 'Um', fios: [] }, { alvo: 'cdn', titulo: 'A porta', texto: '', fios: [{ lig: 'gente-site', de: 'gente', para: 'site' }, { lig: 'site-cdn', de: 'site', para: 'cdn' }] }, { alvo: 'site', titulo: 'Site', texto: '', fios: [{ lig: 'site-cdn', de: 'cdn', para: 'site', volta: true }] }] }], 'pronta para fora: sem o que sumiu, com o caminho de cada passo'); }

/* ---------- O arquivo do espaço leva a história ---------- */
{ const { higienizar } = await import('../src/data/manualHtml.ts'), q = { nodes: [{ id: 'a', type: 'note', position: { x: 0, y: 0 }, data: { text: 'A' } }], edges: [], historias: [{ id: 'h', nome: 'Minha', passos: [{ id: 'p', alvo: 'a', titulo: 'Oi', texto: 'Texto', extra: 1 }], outro: 2 }] };
  igual(higienizar(q).historias, [{ id: 'h', nome: 'Minha', passos: [{ id: 'p', alvo: 'a', titulo: 'Oi', texto: 'Texto' }] }], 'sai e entra com a história, só com os campos dela'); ok(!('historias' in higienizar({ nodes: q.nodes, edges: [], historias: 'x' })), 'sem história, sem o campo'); }

/* ---------- O tempo do desenho ---------- */
{ const l = emFila([100, 300]); igual(l, [[0, 0.25], [0.25, 1]], 'cada trecho ocupa o tamanho dele'); igual([porcao(l[0], 0.125), porcao(l[1], 0.25), porcao(l[1], 0.625), porcao(l[0], 1)], [0.5, 0, 0.5, 1], 'um começa quando o outro acaba'); igual(emFila([0, 0]), [[0, 0], [0, 0]], 'sem tamanho não divide por zero'); igual(porcao([0, 0], 0), 1, 'e já está pronto'); }
ok(macio(0) === 0 && macio(1) === 1 && macio(2) === 1 && duraFio(0) >= 600 && duraFio(1e6) <= 3400, 'curva e duração com começo e fim');

/* ---------- O que vem de fora (IA, arquivo) entra limpo ---------- */
igual(limparHistorias(undefined), [], 'nada'); igual(limparHistorias([null, 3, { passos: 'x' }, { nome: 'Sem passos', passos: [] }]).length, 0, 'lixo não entra');
{ const [h] = limparHistorias([{ id: 'h1', nome: '  Compra  ', passos: [{ alvo: 'api', titulo: 'T', texto: 'x'.repeat(2000), outro: 1 }, { titulo: 'sem alvo' }] }]); igual([h.nome, h.passos.length, h.passos[0].texto.length, Object.keys(h.passos[0]).sort()], ['Compra', 1, 600, ['alvo', 'id', 'texto', 'titulo']], 'só os campos certos, no tamanho certo'); ok(!!h.passos[0].id, 'cada passo tem a sua identidade'); }

console.log(falhas ? `${falhas} de ${n} falharam` : `ok: ${n} conferências`); process.exit(falhas ? 1 : 0);
