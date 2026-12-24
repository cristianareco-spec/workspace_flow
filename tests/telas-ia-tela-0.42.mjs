// Editor de telas (0.42.1): as duas ferramentas da IA pela porta de verdade (a mesma do chat e do MCP), na versão web.
// A IA lê o editor, escolhe pelo texto e muda como prévia. A pessoa vê a mudança na janela, com o código ao lado.
// Uso (precisa do servidor de desenvolvimento, para chamar as ferramentas):
//   npx vite --port 5174 --strictPort & BASE=http://localhost:5174 node tests/telas-ia-tela-0.42.mjs [pasta de fotos]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), pasta = process.argv[2]; if (pasta) mkdirSync(pasta, { recursive: true });
let n = 0; const erros = [], ok = (c, t, x) => { n++; if (!c) erros.push(t); console.log(c ? '  ok  ' : 'FALHOU', t, c || x === undefined ? '' : JSON.stringify(x)); };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t, { veio: a, era: b });
const nav = await chromium.launch();

try {
  const t = await abrirTela(nav, { onde: 'workspace', w: 1280, h: 800, deviceScaleFactor: pasta ? 2 : 1 }), { p } = t;
  /** A ferramenta, como o chat chama: devolve a saída e a frase da linha do tempo, ou o erro que a IA recebe. */
  const ia = (nome, args = {}) => p.evaluate(async ([x, a]) => { const { runTool } = await import('/src/ai/tools.ts'); try { const r = await runTool(x, a, 'app'); return { ...r.output, _frase: r.summary }; } catch (e) { return { _erro: String(e.message) }; } }, [nome, args]);
  const f = p.frameLocator('.tl-web'), larg = (s, i = 0) => f.locator(s).nth(i).evaluate((e) => Math.round(e.getBoundingClientRect().width)), css = (s, q) => f.locator(s).first().evaluate((e, k) => getComputedStyle(e)[k], q);
  const conta = async () => (await p.locator('.tl-conta').count() ? Number.parseInt(await p.locator('.tl-conta').textContent(), 10) : 0);
  const linhas = () => p.locator('.tc-l').evaluateAll((l) => l.map((e) => ({ j: ['sai', 'entra'].find((c) => e.classList.contains(c)) ?? '', t: e.querySelector('code').textContent })));

  /* ---------- sem editor aberto ---------- */
  let r = await ia('ver_editor_de_telas');
  ok(Array.isArray(r.editores) && !r.editores.length && /Telas/.test(r.como_abrir ?? '') && /Nenhum/.test(r._frase), 'sem editor aberto, a IA fica sabendo como a pessoa abre', r);
  r = await ia('mudar_no_editor_de_telas', { valores: { width: 200 } });
  ok(/Nenhum Editor de telas/.test(r._erro ?? ''), 'e mudar sem editor é um erro claro', r);

  /* ---------- abrir, ler e escolher ---------- */
  await p.locator('.tt-projeto').getByRole('button', { name: 'Telas' }).click(); await p.locator('.tl-web').waitFor(); await p.locator('.tl-espera').waitFor({ state: 'detached' }); await espera(600);
  r = await ia('ver_editor_de_telas', { listar: true });
  ok(typeof r.escolhido === 'string' && r.por_salvar === 'nada' && r.na_tela?.some((x) => / button “Entrar” /.test(x)) && r.na_tela.some((x) => / h3 “Caneca azul” /.test(x)) && r.editor?.id && /dados/.test(r.aviso ?? ''), 'a IA lê o que há na tela do projeto, com o aviso de que são dados', r);
  eq(r.na_tela.filter((x) => / h3 /.test(x)).length, 4, 'os quatro títulos dos cartões estão na lista');
  const antes = await larg('.botao');
  r = await ia('ver_editor_de_telas', { escolher: { texto: 'Entrar' } });
  eq([r.escolhido?.tag, r.escolhido?.texto, r.escolhido?.largura, r.escolhido?.altura], ['button', 'Entrar', antes, 40], 'escolhe o botão pelo texto e lê as medidas sem clicar', r);
  ok(/exemplo-interface\.html, linha 5/.test(r.escolhido?.no_codigo ?? '') && /\.botao/.test(r.escolhido?.vale_para ?? '') && /Olhou <button>/.test(r._frase), 'com o lugar no código e onde a mudança vale', r);
  await espera(300); ok(await p.locator('.tp').count() === 1, 'na janela, o painel de ajustes abre como se a pessoa tivesse clicado');

  /* ---------- mudar: a prévia aparece para a pessoa, com o código ao lado ---------- */
  // o mouse da pessoa descansa em cima do painel enquanto a IA mexe
  const tampa = async () => { const b = await f.locator('.botao').first().boundingBox(), q = await p.locator('.tp').boundingBox(); return Math.round(Math.max(0, Math.min(b.x + b.width, q.x + q.width) - Math.max(b.x, q.x)) * Math.max(0, Math.min(b.y + b.height, q.y + q.height) - Math.max(b.y, q.y))); };
  const q0 = await p.locator('.tp').boundingBox(); await p.mouse.move(q0.x + 150, q0.y + 200); await espera(200);
  r = await ia('mudar_no_editor_de_telas', { valores: { width: 180, 'border-radius': 20, background: '#0b7a4b' } });
  eq([r.mudou, await larg('.botao'), await css('.botao', 'borderTopLeftRadius'), await css('.botao', 'backgroundColor')], [['width: 180px', 'border-top-left-radius: 20px', 'border-top-right-radius: 20px', 'border-bottom-right-radius: 20px', 'border-bottom-left-radius: 20px', 'background-color: #0b7a4b'], 180, '20px', 'rgb(11, 122, 75)'], 'os valores entram, e a tela do projeto mostra na hora', r);
  ok(/prévia/.test(r.lembrete ?? '') && /prévia/.test(r._frase) && r.escolhido?.largura === 180, 'a resposta diz como ficou e lembra que é prévia', r);
  await espera(500); const l = await linhas(), verde = l.filter((x) => x.j === 'entra').map((x) => x.t).join(''), vermelho = l.filter((x) => x.j === 'sai').map((x) => x.t).join('');
  ok(await conta() === 3 && /border-radius: 20px; background: #0b7a4b;/.test(verde) && /width: 180px; }/.test(verde) && /border-radius: 10px; background: #3b5bdb;/.test(vermelho), 'a pessoa vê as três mudanças contadas, o código novo em verde e o antigo em vermelho', { conta: await conta(), verde, vermelho });
  // o botão cresceu por baixo do painel. Com o mouse em cima, o painel não foge; quando o mouse sai, ele deixa o botão à vista
  { const q1 = await p.locator('.tp').boundingBox(); ok(Math.abs(q1.x - q0.x) < 1 && Math.abs(q1.y - q0.y) < 1 && await tampa() > 0, 'com o mouse em cima do painel, ele fica parado, mesmo com o botão crescendo por baixo', { q0, q1, tampa: await tampa() }); }
  await p.mouse.move(120, 760); await espera(600);
  eq(await tampa(), 0, 'quando o mouse sai do painel, ele sai de cima do elemento que a IA mudou');
  if (pasta) { await espera(200); await p.screenshot({ path: `${pasta}/editor-ia.png` }); }

  /* ---------- quem só lê ---------- */
  await p.evaluate(async () => { const { useTrama } = await import('/src/data/store.ts'), s = useTrama.getState(), eu = s.people[s.me]; window.__eu = eu; useTrama.setState({ owner: 'dona', people: { ...s.people, dona: { ...eu, id: 'dona', name: 'Dona', role: 'dono' }, [s.me]: { ...eu, role: 'leitor' } } }); });
  r = await ia('ver_editor_de_telas'); const r2 = await ia('mudar_no_editor_de_telas', { valores: { width: 300 } });
  ok(r.escolhido?.tag === 'button' && /Leitor/.test(r2._erro ?? '') && await larg('.botao') === 180, 'com o papel de leitor, a IA lê o editor e não muda', { r, r2 });
  await p.evaluate(async () => { const { useTrama } = await import('/src/data/store.ts'), s = useTrama.getState(), people = { ...s.people, [s.me]: window.__eu }; delete people.dona; useTrama.setState({ owner: s.me, people }); });

  /* ---------- desfazer e pedidos tortos ---------- */
  r = await ia('mudar_no_editor_de_telas', { desfazer: true });
  ok(/width: 180px/.test(r.desfez ?? '') && await larg('.botao') === antes && r.por_salvar === 'nada', 'desfazer volta a tela ao que era', r); await espera(300); eq(await conta(), 0, 'e a janela não mostra mais nada por salvar');
  r = await ia('mudar_no_editor_de_telas', {});
  ok(/Diga o que fazer/.test(r._erro ?? ''), 'pedido vazio é um erro que ensina o jeito certo', r);
  r = await ia('mudar_no_editor_de_telas', { escolher: { texto: 'Caneca azul' }, valores: { position: 'fixed', 'font-size': 18 } });
  eq([r.mudou, r.recusado?.map((x) => x.o_que), await css('.cartao h3', 'fontSize')], [['font-size: 18px'], ['position: fixed'], '18px'], 'o que o editor não mexe volta recusado, e o resto entra', r);
  r = await ia('ver_editor_de_telas', { editor: 'não-existe' });
  ok(/Não achei esse editor/.test(r._erro ?? ''), 'um editor que não existe é um erro claro', r);
  eq(t.erros, [], 'sem erro na página');
} finally { await nav.close(); }

if (erros.length) { console.log(`\nFALHOU em ${erros.length} de ${n}: ${erros.join('; ')}`); process.exit(1); }
console.log(`telas-ia-tela: ${n} conferências, tudo certo`);
