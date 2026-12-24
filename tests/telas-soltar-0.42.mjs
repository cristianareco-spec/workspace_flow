/**
 * Editor de telas (0.42.1): ao soltar, nada pula. Sessão de verdade, navegador de verdade e um projeto no disco.
 *
 * Numa linha cheia, esticar além do espaço apertava o elemento e os vizinhos; ao soltar, o editor guardava o tamanho
 * apertado, e a tela encolhia de novo. Agora o puxão para onde o espaço acaba, e o que fica guardado é o que a tela mostra.
 *   node --experimental-strip-types --no-warnings tests/telas-soltar-0.42.mjs
 */
import { createServer } from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirTela, chromium, espera, recusados } from './apoio/telas-sessao.mjs';

let n = 0; const erros = [], ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? '  ok  ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); }, eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });

const HTML = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>Topo</title><link rel="stylesheet" href="estilo.css"></head>
<body>
  <header class="topo">
    <h1 class="marca">Loja</h1>
    <button class="b1">Entrar agora mesmo</button>
    <button class="b2">Fechar pedido</button>
  </header>
  <p class="linha"><span class="tag">Etiqueta</span> e o resto da linha.</p>
  <div class="caixa"><img class="foto" alt="Foto" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='80'%3E%3Crect width='120' height='80' fill='%23ccd'/%3E%3C/svg%3E"></div>
</body>
</html>
`;
const CSS = `* { box-sizing: border-box; }
body { margin: 0; font-family: sans-serif; }
.topo { display: flex; gap: 12px; align-items: center; padding: 12px 20px; width: 700px; }
.marca { margin: 0; font-size: 22px; white-space: nowrap; }
.b1 { width: 220px; padding: 10px 16px; }
.b2 { width: 220px; padding: 10px 16px; }
.linha { margin: 20px; }
.caixa { width: 300px; margin: 20px; }
.foto { max-width: 100%; display: block; }
`;
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'telas-soltar-')); fs.writeFileSync(path.join(pasta, 'index.html'), HTML); fs.writeFileSync(path.join(pasta, 'estilo.css'), CSS);
const srv = createServer((q, r) => { const f = path.join(pasta, q.url === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', f.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8'); r.setHeader('cache-control', 'no-store'); r.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
const nav = await chromium.launch();

try {
  const t = await abrirTela(nav, { pasta, url, w: 1100, h: 700 }), { s, page } = t, v = () => s.vista();
  const larg = (q) => page.locator(q).evaluate((e) => Math.round(e.getBoundingClientRect().width)), tres = async () => [await larg('.marca'), await larg('.b1'), await larg('.b2')];
  const guardado = (p) => { const o = s.operacoes().filter((x) => x.tipo === 'estilo' && p in x.valores).pop(); return o ? o.valores[p] : null; };
  const numero = () => page.evaluate(() => document.querySelector('trama-telas')?.shadowRoot?.querySelector('.val.v')?.textContent ?? '');
  const parado = async () => { await espera(500); await t.calma(); };
  /** Puxa a borda direita, em passos. Devolve as larguras e o número ao lado antes de soltar. */
  const puxaDireita = async (q, dx) => { const c = await page.locator(q).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.right, y: r.top + r.height / 2 }; }); await page.mouse.move(c.x, c.y); await page.mouse.down(); for (let i = 1; i <= 8; i++) { await page.mouse.move(c.x + (dx * i) / 8, c.y); await espera(50); } await espera(150); const durante = await tres(), num = await numero(); await page.mouse.up(); await parado(); return { durante, num }; };

  eq(await tres(), [45, 220, 220], 'antes: o título solto e dois botões numa linha de 700');
  /* ---------- pela mão ---------- */
  await t.escolher('.marca'); await t.calma();
  let r = await puxaDireita('.marca', 300);
  eq([r.durante, r.num], [[196, 220, 220], '196 · no limite'], 'puxar além do espaço: o título para onde o espaço acaba, e os vizinhos não são apertados');
  eq([await tres(), guardado('width')], [[196, 220, 220], '196px'], 'ao soltar, nada pula: a tela e o que ficou guardado dizem o mesmo');
  r = await puxaDireita('.marca', -60);
  eq([r.durante, await tres(), guardado('width'), r.num], [[136, 220, 220], [136, 220, 220], '136px', '136'], 'de volta para dentro, acompanha o mouse e fica onde foi solto');

  /* ---------- pelo painel (valor digitado) ---------- */
  s.desfazerTudo(); await parado(); eq(await tres(), [45, 220, 220], 'desfeito, volta ao começo');
  s.mudar({ width: '900px' }); await parado();
  eq([await tres(), guardado('width')], [[196, 220, 220], '196px'], 'digitar um tamanho que não cabe: fica o maior que cabe, igual na tela e no que foi guardado');
  s.desfazerTudo(); await parado();

  /* ---------- o que não vale para o elemento não é guardado ---------- */
  await t.escolher('.tag'); await t.calma(); const antes = await larg('.tag');
  s.mudar({ width: '300px' }); await parado();
  eq([await larg('.tag'), s.operacoes().length, /acompanha a linha/.test(v().recado?.texto ?? '')], [antes, 0, true], 'largura num texto solto na linha: nada fica guardado, e o aviso diz por quê', v().recado);
  eq(v().css.width, 'auto', 'e o painel não mostra uma largura que a tela não usa');
  s.mudar({ 'padding-left': '12px' }); await parado();
  eq([await larg('.tag'), guardado('padding-left')], [antes + 12, '12px'], 'o espaço por dentro vale para ele, e fica');
  s.desfazerTudo(); await parado();

  /* ---------- teto escrito no projeto ---------- */
  await t.escolher('.foto'); await t.calma();
  s.mudar({ width: '800px' }); await parado();
  eq([await larg('.foto'), guardado('width')], [300, '300px'], 'imagem com largura máxima: fica no teto, sem guardar um número que a tela não mostra');
  eq([t.erros, recusados()], [[], 0], 'sem erro na página e sem aviso jogado fora');
} finally { await nav.close(); srv.close(); fs.rmSync(pasta, { recursive: true, force: true }); }

if (erros.length) { console.log(`\nFALHOU em ${erros.length} de ${n}: ${erros.join('; ')}`); process.exit(1); }
console.log(`telas-soltar: ${n} conferências, tudo certo`);
