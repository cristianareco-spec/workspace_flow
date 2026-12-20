// Espaço em HTML (0.34), parte sem navegador: itens, seções, textos, limpeza da imagem e a página.
// Uso: node tests/quadro-html-dados-0.34.mjs
import { itensDoQuadro, limparSvg, paginaQuadro, textosDe } from '../src/data/quadroHtml.ts';
import { cifrar } from '../src/data/cofreArquivo.ts';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const no = (id, type, x, y, data, more = {}) => ({ id, type, position: { x, y }, width: 200, height: 100, data, ...more });
const nodes = [
  no('h1', 'text', 0, 0, { text: '1 · Camadas', size: 'l' }),
  no('a', 'card', 0, 60, { title: 'Borda', text: 'WAF e gateway', icon: 'seguranca', color: 'laranja' }),
  no('b', 'card', 300, 60, { title: 'Serviços', rows: [{ nome: 'Pix', detalhe: 'idempotente' }] }),
  no('h2', 'text', 0, 400, { text: '2 · Permissões', size: 'l' }),
  no('c', 'checklist', 0, 460, { title: 'Regras', items: [{ t: 'LGPD', done: true }, { t: 'Teste de invasão', done: false }] }),
  no('f', 'phase_inexistente', 0, 900, { title: 'Solto' }, { hidden: true }),
];
const edges = [{ source: 'a', target: 'b', data: { label: 'mTLS' } }, { source: 'a', target: 'zz' }];
const r = itensDoQuadro(nodes, edges, (t) => t);
ok(r.itens.filter((i) => i.tipo === 'secao').length === 2, 'deviam sair 2 seções');
ok(r.roteiro.length === 2 && r.roteiro[0] === 'secao-h1', 'roteiro devia seguir as seções: ' + r.roteiro);
ok(r.itens.find((i) => i.id === 'b').pai === 'secao-h1' && r.itens.find((i) => i.id === 'c').pai === 'secao-h2', 'elementos deviam cair na seção certa');
ok(!r.itens.some((i) => i.id === 'f'), 'elemento escondido não devia entrar');
ok(r.ligacoes.length === 1 && r.ligacoes[0].rotulo === 'mTLS', 'ligação para elemento inexistente devia sair');
ok(r.itens.find((i) => i.id === 'a').texto === 'WAF e gateway', 'texto do card: ' + r.itens.find((i) => i.id === 'a').texto);
ok(/Pix/.test(r.itens.find((i) => i.id === 'b').texto), 'linhas do grupo deviam virar texto');
ok(/✓ LGPD/.test(r.itens.find((i) => i.id === 'c').texto) && /○ Teste/.test(r.itens.find((i) => i.id === 'c').texto), 'itens da checklist com marca');
ok(!textosDe({ color: '#fff', icon: 'x', url: 'https://a', w: 3, body: 'oi' }).some((t) => /#fff|https/.test(t)), 'cor, ícone e endereço não são texto');
const sujo = '<svg><script>alert(1)</script><foreignObject><div onclick="x()" onmouseover=\'y\'><a href="javascript:alert(1)">a</a><iframe src="https://x"></iframe><img src=x onerror=alert(1)></div></foreignObject></svg>';
const limpo = limparSvg(sujo);
ok(!/script|onclick|onmouseover|onerror|javascript:|iframe/i.test(limpo), 'limparSvg deixou passar: ' + limpo);
const P = { nome: 'Teste <b>', exportadoEm: '', largura: 100, altura: 100, zoom: 1, dx: 0, dy: 0, fundo: '#fff', escuro: false, svg: '<svg width="100" height="100"></svg>', ...r };
const h = paginaQuadro(P);
const nonce = /'nonce-([^']+)'/.exec(h)?.[1];
ok(nonce && h.includes(`<script nonce="${nonce}">`), 'script da página devia ter o nonce da CSP');
ok(!h.includes('Teste <b>') && h.includes('Teste &lt;b&gt;'), 'nome do espaço devia ir escapado');
ok(paginaQuadro(P) !== h && /'nonce-([^']+)'/.exec(paginaQuadro(P))[1] !== nonce, 'nonce devia mudar a cada página');
const env = await cifrar(JSON.stringify(P), 'frase-secreta-42', 100000);
const hc = paginaQuadro(P, env);
ok(!hc.includes('<svg width="100"') && !hc.includes('Camadas') && hc.includes('trama-quadro-cofre'), 'com senha o conteúdo não pode ir legível');
// revisão 0.34: o que não aparece no quadro não sai; limpeza não estraga texto; nome escondido com senha
const tx = textosDe({ title: 'T', text: 'visível', file: '/home/ana/segredo.ts', prompt: 'faça X', branch: 'feat/y', nt: { linhas: [{ cliente: 'Fulano CPF' }] }, vercel: 'prj_1', rows: [{ nome: 'Pix', file: '/x.ts' }] }, 'T');
ok(tx.includes('visível') && tx.includes('Pix'), 'texto visível e linha da tabela deviam sair: ' + tx);
ok(!tx.some((t) => /segredo|faça X|feat\/y|Fulano|prj_1|\/x\.ts/.test(t)), 'caminho, prompt, ramo, Notion e ids não podiam sair: ' + tx);
const l2 = limparSvg('<svg><!--x--><img src=x onerror=1>--><p>ontem = 5 e on=1</p><style>a&gt;b{content:"&amp;"}</style><a onclick="x()" href="#">l</a></svg>');
ok(!l2.includes('<!--') && !/onerror|onclick/.test(l2), 'comentários e eventos deviam sair: ' + l2);
ok(l2.includes('ontem = 5 e on=1'), 'texto da pessoa não podia ser cortado: ' + l2);
ok(l2.includes('a>b{content:"&"}'), 'CSS do <style> devia sair sem entidades: ' + l2);
ok(!hc.includes('Teste') && hc.includes('<title>Espaço protegido</title>'), 'com senha o nome do espaço não pode ir legível');
console.log(erros.length ? `quadro-html-dados: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'quadro-html-dados: sem erros');
process.exit(erros.length ? 1 : 0);
