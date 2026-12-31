/**
 * A página inicial do navegador e a lista de abas que o resto do app vê (0.46): só as regras, em Node, sem tela.
 *   node --experimental-strip-types --no-warnings tests/navegador-inicio-0.46.mjs
 */
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('../electron/navegador-inicio.cjs');
let n = 0; const erros = [], ok = (v, o) => { n++; if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const aba = (id, url, title = '', x = {}) => ({ id, url, title, favicon: '', loading: false, audible: false, ...x }), h = (url, at, title = '') => ({ url, title, at, n: 1 });

/* o que é a página inicial */
for (const u of ['', undefined, null, 'about:blank']) ok(R.ehInicio(u), `${u} é a página inicial`);
for (const u of ['https://a.com', 'http://localhost:3000', 'data:text/html,oi', 'file:///x']) ok(!R.ehInicio(u), `${u} não é a página inicial`);
igual(['https://www.loja.com/x?chave=1', 'http://localhost:3000/', 'nada', ''].map(R.siteDe), ['loja.com', 'localhost:3000', '', ''], 'o site de um endereço');

/* o que sai para o resto do app */
const abas = [aba(1, 'https://www.loja.com/painel?token=SEGREDO#x', '  Painel \n da loja '), aba(2, 'about:blank', 'Nova aba'), aba(3, 'http://localhost:5173/', '', { audible: true }), aba(4, 'https://a.com/', 'A', { loading: true })];
const s = R.resumo(abas, 3, { 'loja.com': 'data:image/png;base64,AA' });
igual(s.map((x) => [x.id, x.titulo, x.site, x.icone, x.atual, x.som, x.abrindo]), [[1, 'Painel da loja', 'loja.com', 'data:image/png;base64,AA', false, false, false], [3, 'localhost:5173', 'localhost:5173', '', true, true, false], [4, 'A', 'a.com', '', false, false, true]], 'nome, site e ícone de cada aba');
ok(!/SEGREDO|token|painel\?/.test(JSON.stringify(s)), 'o endereço inteiro não sai do navegador'); igual(R.resumo([], null), [], 'sem abas');
ok(R.resumo([aba(1, 'https://a.com', 'x'.repeat(500))], 1)[0].titulo.length === 120, 'nome comprido é cortado');

/* a página inicial */
const fav = [{ url: 'https://www.loja.com/', title: 'Loja' }, { url: 'https://mapa.com/a', title: '' }], hist = [h('https://loja.com', 9, 'Loja'), h('https://b.com/1?q=1', 8, 'B um'), h('https://b.com/1?q=2', 10, 'B um de novo'), h('https://c.com/', 7), h('ftp://x', 11), ...Array.from({ length: 12 }, (_, i) => h(`https://s${i}.com/`, i - 20, `S${i}`))];
const i1 = R.montarInicio({ favoritos: fav, historico: hist, ultimas: [{ url: 'https://a.com/', title: 'A' }, { url: 'https://z.com/', title: 'Z' }] }, abas, 4);
igual(i1.favoritos.map((x) => [x.titulo, x.site]), [['Loja', 'loja.com'], ['mapa.com', 'mapa.com']], 'os favoritos');
igual(i1.abertas.map((x) => x.id), [1, 3], 'as abas abertas, menos a de agora e as páginas iniciais');
igual(i1.recentes.slice(0, 3).map((x) => [x.titulo, x.em]), [['B um de novo', 10], ['B um', 8], ['c.com', 7]], 'os visitados: o mais novo primeiro, cada consulta é uma página, sem os favoritos e sem o que não é site'); igual(i1.recentes.length, 8, 'até oito');
igual(i1.ultimas.map((x) => x.titulo), ['Z'], 'da última vez, só o que ainda não está aberto');
igual(R.montarInicio({}, [], null), { favoritos: [], abertas: [], recentes: [], ultimas: [] }, 'na primeira vez, tudo vazio, e nada quebra');
igual(hist[0].at, 9, 'o histórico não é mexido');

/* os sites que moram nos quadros */
igual(R.limpaEspacos([{ id: 'e1', nome: 'Loja', sites: [{ url: 'https://www.loja.com/painel', titulo: 'Painel' }, { url: 'javascript:alert(1)', titulo: 'x' }, { url: 'http://localhost:3000/' }, null] }, { id: 'e2', nome: 'Vazio', sites: [] }, null, { nome: '', sites: [{ url: 'https://a.com' }] }]).map((e) => [e.nome, e.sites.map((s) => [s.titulo, s.site])]), [['Loja', [['Painel', 'loja.com'], ['localhost:3000', 'localhost:3000']]], ['Espaço', [['a.com', 'a.com']]]], 'só site, e espaço sem site não aparece');
igual([R.limpaEspacos('x'), R.limpaEspacos(null), R.limpaEspacos(Array.from({ length: 20 }, (_, i) => ({ id: i, nome: 'E' + i, sites: Array.from({ length: 30 }, (_, k) => ({ url: `https://s${k}.com` })) }))).map((e) => e.sites.length)], [[], [], [8, 8, 8, 8, 8, 8]], 'até seis espaços, com até oito sites cada');

/* as abas da próxima vez */
igual(R.paraGuardar([...abas, aba(5, 'https://a.com/', 'A de novo')]).map((x) => x.url), ['https://www.loja.com/painel?token=SEGREDO#x', 'http://localhost:5173/', 'https://a.com/'], 'guarda os sites, sem repetir'); igual(R.paraGuardar(Array.from({ length: 50 }, (_, i) => aba(i, `https://s${i}.com`))).length, 30, 'até trinta');

/* por que não abriu */
for (const [c, t, volta] of [[-105, 'Não achei este site'], [-137, 'Não achei este site'], [-106, 'Sem internet', true], [-21, 'Sem internet', true], [-102, 'O site não respondeu'], [-118, 'O site não respondeu'], [-7, 'O site não respondeu'], [-201, 'A conexão com este site não é segura'], [-202, 'A conexão com este site não é segura'], [-300, 'Não deu para abrir este site'], [undefined, 'Não deu para abrir este site']]) { const x = R.porQueNaoAbriu(c, 'https://www.loja.com/a'); igual([x.titulo, !!x.volta], [t, !!volta], `código ${c}`); ok(/\.$/.test(x.texto) && !/undefined|null/.test(x.texto), `código ${c}: frase inteira`); }
ok(/a internet ou o endereço/.test(R.porQueNaoAbriu(-105, 'https://www.loja.com/a').texto), 'site não achado: pode ser a rede, e a página não culpa só o endereço');

/* os ícones guardados */
igual([R.iconeEmTexto('image/png', Buffer.from('oi')), R.iconeEmTexto('image/x-icon; charset=binary', Buffer.from('oi')), R.iconeEmTexto('text/html', Buffer.from('oi')), R.iconeEmTexto('image/png', Buffer.alloc(0)), R.iconeEmTexto('image/png', Buffer.alloc(R.MAX_ICONE + 1)), R.iconeEmTexto('image/svg+xml', Buffer.from('<svg/>')).slice(0, 26)], ['data:image/png;base64,b2k=', 'data:image/x-icon;base64,b2k=', '', '', '', 'data:image/svg+xml;base64,'], 'só imagem, e pequena');
igual([R.iconeEmTexto('application/octet-stream', Buffer.from([0, 0, 1, 0, 1])).slice(0, 18), R.iconeEmTexto('', Buffer.from([0x89, 0x50, 0x4e, 0x47])).slice(0, 14), R.iconeEmTexto('text/plain', Buffer.from('nada disso'))], ['data:image/x-icon;', 'data:image/png', ''], 'o servidor não disse que é imagem: vale o começo do arquivo');
const g = {}; ok(R.guardaIcone(g, 'a.com', 'data:image/png;base64,AA') && !R.guardaIcone(g, 'a.com', 'data:image/png;base64,AA') && !R.guardaIcone(g, '', 'data:image/png;base64,AA') && !R.guardaIcone(g, 'b.com', 'https://b.com/i.png') && !R.guardaIcone(g, 'b.com', ''), 'só guarda o que mudou, com site, e já em texto');
for (let i = 0; i < R.MAX_ICONES + 5; i++) R.guardaIcone(g, `s${i}.com`, `data:image/png;base64,${i}`); igual([Object.keys(g).length, g['a.com'], !!g[`s${R.MAX_ICONES + 4}.com`]], [R.MAX_ICONES, undefined, true], 'passou do limite: sai o mais antigo');

/* os sites que já moram nos quadros */
{
  const { sitesDosEspacos } = await import('../src/data/sitesDosEspacos.ts'), no = (type, data) => ({ id: 'n', type, position: { x: 0, y: 0 }, data }), link = (url, title = '') => no('link', { url, title }), e = (id, x = {}) => ({ id, name: 'Espaço ' + id, ...x }), q = (...nodes) => ({ nodes });
  const v = sitesDosEspacos([e('1'), e('2'), e('3', { arquivado: true }), e('4')], { 1: q(link('https://a.test/', ' A '), no('nota', { url: 'https://nota.test/' }), no('web', { tabs: [{ url: 'https://b.test/x', title: 'B' }, { url: 'https://www.b.test/x/?q=2', title: 'B de novo' }] })), 2: q(link('javascript:alert(1)'), link('file:///etc/passwd'), link('')), 3: q(link('https://guardado.test/')), 4: q(no('embed', { service: 'whatsapp', url: 'https://web.whatsapp.com/' }), no('embed', { url: 'https://painel.test/', title: 'Painel' })) }, '4');
  igual(v, [{ id: '4', nome: 'Espaço 4', sites: [{ url: 'https://painel.test/', titulo: 'Painel' }] }, { id: '1', nome: 'Espaço 1', sites: [{ url: 'https://a.test/', titulo: 'A' }, { url: 'https://b.test/x', titulo: 'B' }, { url: 'https://www.b.test/x/?q=2', titulo: 'B de novo' }] }], 'o aberto primeiro, sem repetir, sem conversa, sem espaço guardado e sem endereço que não é de site');
  const muitos = sitesDosEspacos(Array.from({ length: 20 }, (_, i) => e('m' + i)), Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['m' + i, q(...Array.from({ length: 30 }, (_, j) => link(`https://s${i}-${j}.test/`)))]))); igual([muitos.length, muitos[0].sites.length], [6, 8], 'muitos espaços: só os primeiros'); igual(sitesDosEspacos([e('x')], {}), [], 'espaço sem quadro'); igual(R.limpaEspacos(v).map((x) => ({ ...x, sites: x.sites.map(({ url, titulo }) => ({ url, titulo })) })), v, 'o navegador aceita a lista como ela sai do trama');
}

console.log(JSON.stringify({ erros }, null, 1)); if (!erros.length) console.log(`navegador-inicio: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
