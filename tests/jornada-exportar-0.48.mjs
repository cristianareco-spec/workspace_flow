/**
 * Jornada (0.48): exportar de dentro do app. Os botões do painel do card, a janela Exportar (jornada, seleção mista), copiar, os dois temas e o tamanho mínimo da janela.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/jornada-exportar-0.48.mjs [pasta dos arquivos e fotos]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const pasta = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'trama-je-')), erros = [], nav = await chromium.launch(); let n = 0; const ok = (v, o) => { n++; if (!v) erros.push(o); };
const D = { titulo: 'Atendimento de um pedido', sub: 'Do pedido à entrega 📦', fases: [{ id: 'f1', t: 'Pedido', certo: 'O pedido tem cliente e itens' }, { id: 'f2', t: 'Separação' }, { id: 'f3', t: 'Entrega' }], papeis: [{ id: 'r1', t: 'Cliente' }, { id: 'r2', t: 'Loja', sub: 'Balcão e site' }, { id: 'r3', t: 'Estoque' }],
  passos: [{ id: 'a', fase: 'f1', papel: 'r1', t: 'Faz o pedido pelo site' }, { id: 'b', fase: 'f1', papel: 'r2', t: 'Confere os dados' }, { id: 'c', fase: 'f2', papel: 'r3', t: 'Separa os itens', nome: 'Separação' }, { id: 'e', fase: 'f2', papel: 'r2', t: 'Avisa que falta um item', tipo: 'erro' }, { id: 'g', fase: 'f3', papel: 'r1', t: 'Recebe o pedido', tipo: 'fim' }],
  ligas: [{ id: 'l1', de: 'a', para: 'b' }, { id: 'l2', de: 'b', para: 'c' }, { id: 'l3', de: 'c', para: 'e', tipo: 'erro', rotulo: 'falta item' }, { id: 'l4', de: 'c', para: 'g' }] };
const S = { id: 's1', type: 'shape', position: { x: 1100, y: 100 }, width: 200, height: 100, data: { shape: 'round', text: 'Forma ao lado', color: 'azul' } }, NOTA = { id: 'n1', type: 'note', position: { x: 1100, y: 300 }, width: 200, height: 120, data: { text: 'Nota ao lado', color: 'amarelo' } };
const abre = async (outros = [], x = {}, cfg = {}) => {
  const t = await abrirTela(nav, { montar: () => {}, onde: '/espacos/e1', permissions: ['clipboard-read', 'clipboard-write'], ...x, cfg: { ...cfg, spaces: [{ id: 'e1', name: 'Loja nova', kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 }], boards: { e1: { nodes: [{ id: 'j1', type: 'jornada', position: { x: 60, y: 60 }, data: D }, ...outros], edges: outros.length ? [{ id: 'e1', source: 'j1', target: 's1', sourceHandle: 'r', targetHandle: 'l', type: 'flow', data: {} }] : [], viewport: { x: 20, y: 60, zoom: 0.7 } } } } });
  await t.p.locator('.jn-desenho svg').first().waitFor();
  // no lugar do "Salvar como": guarda o que o app mandou gravar
  await t.p.evaluate(() => { const app = window.trama.app; window.__salvos = []; window.trama.app = new Proxy(app, { get: (o, k) => (k === 'exportFile' ? async (nome, dado) => { if (window.__cancela) return null; const b = typeof dado === 'string' ? new TextEncoder().encode(dado) : new Uint8Array(dado); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); window.__salvos.push([nome, btoa(s)]); return `/casa/${nome}`; } : o[k]) }); });
  return t;
};
const salvo = async (p, pre = '') => { const [nome, b] = await p.evaluate(() => window.__salvos.at(-1) ?? ['', '']), dado = Buffer.from(b, 'base64'); if (nome) fs.writeFileSync(path.join(pasta, pre + nome), dado); return { nome, dado }; };
const png = (b) => (b.subarray(1, 4).toString() === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : [0, 0]);

for (const tema of ['light', 'dark']) {
  const t = await abre([], {}, { tema }), { p } = t, pre = `${tema}-`; await p.mouse.click(45 + 300, 400); await p.keyboard.press('Escape'); await espera(200);
  const no = p.locator('.react-flow__node[data-id="j1"]'), bx = await no.boundingBox(); await p.mouse.click(bx.x + 4, bx.y + 4); await espera(400);
  const linha = p.locator('.sp-row', { hasText: 'Exportar só esta jornada' }); ok(await linha.count() === 1, `${tema}: a linha de exportar no painel`); await linha.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(pasta, `${pre}painel.png`) });
  const natural = await p.locator('.jn-desenho svg').first().evaluate((s) => [s.viewBox.baseVal.width, s.viewBox.baseVal.height]);
  const vai = async (nome) => { await linha.getByRole('button', { name: nome, exact: true }).click(); await p.waitForFunction(() => { const e = [...document.querySelectorAll('.sp-row [role=status]')].at(-1); return e?.textContent; }, null, { timeout: 15000 }); return linha.locator('[role=status]').innerText(); };
  for (const [nome, ext, teste] of [['PowerPoint', 'pptx', (b) => b.readUInt32LE(0) === 0x04034b50], ['PDF', 'pdf', (b) => b.subarray(0, 5).toString() === '%PDF-' && /\/Type3/.test(b.toString('latin1'))], ['Imagem PNG', 'png', (b) => JSON.stringify(png(b)) === JSON.stringify(natural.map((v) => v * 2))], ['Imagem SVG', 'svg', (b) => /^<svg /.test(b) && /@font-face/.test(b) && !/foreignObject|var\(--/.test(b)], ['draw.io', 'drawio', (b) => /<mxfile/.test(b) && /Separa os itens/.test(b)], ['Mermaid', 'mmd', (b) => /flowchart LR/.test(b)]]) {
    const dito = await vai(nome), { nome: arq, dado } = await salvo(p, pre); ok(arq === `atendimento-de-um-pedido.${ext}` && dito.includes(arq), `${tema} ${nome}: nome ou aviso (${arq} · ${dito})`); ok(teste(ext === 'pptx' || ext === 'pdf' || ext === 'png' ? dado : dado.toString('utf8')), `${tema} ${nome}: conteúdo`);
  }
  ok(/copiado/.test(await vai('Copiar em Mermaid')) && /flowchart LR/.test(await p.evaluate(() => navigator.clipboard.readText())), `${tema}: copiar em Mermaid`);
  ok(/copiada/.test(await vai('Copiar como imagem')) && await p.evaluate(async () => (await navigator.clipboard.read())[0].types.includes('image/png')), `${tema}: copiar como imagem`);
  const antes = await p.evaluate(() => { window.__cancela = true; return window.__salvos.length; }); await linha.getByRole('button', { name: 'PDF', exact: true }).click(); await espera(900); ok(await linha.locator('[role=status]').innerText() === '' && await p.evaluate(() => window.__salvos.length) === antes, `${tema}: cancelar não diz que salvou`);
  ok(!t.erros.length, `${tema}: ${t.erros}`); await t.fecha();
}
/* a janela Exportar */
{
  const t = await abre([S], { w: 1024, h: 640 }), { p } = t, janela = p.getByRole('dialog', { name: 'Exportar imagem' }), botao = (r) => janela.getByRole('button', { name: r });
  const exporta = async (r, pre) => { await p.keyboard.press('Control+Shift+E'); await janela.waitFor(); const q = await p.evaluate(() => window.__salvos.length); await botao(r).click(); await p.waitForFunction((v) => window.__salvos.length > v, q, { timeout: 30000 }); await janela.waitFor({ state: 'detached' }); return salvo(p, pre); };
  await p.mouse.click(990, 600); await p.keyboard.press('Control+Shift+E'); await janela.waitFor(); await p.locator('.export-prev img').waitFor(); const b = await janela.boundingBox(); await p.screenshot({ path: path.join(pasta, 'janela.png') }); ok(b.y >= 0 && b.y + b.height <= 640, `a janela cabe em 1024×640: ${Math.round(b.y)} a ${Math.round(b.y + b.height)}`); await p.keyboard.press('Escape'); await botao(/Fechar/).click().catch(() => {}); await janela.waitFor({ state: 'detached' });
  const a = await exporta('Salvar PDF', 'quadro-'); ok(/Identity-H/.test(a.dado.toString('latin1')) && !/DCTDecode/.test(a.dado.toString('latin1')), 'jornada, forma e ligação saem em PDF com letra');
  const x = await exporta(/PowerPoint/, 'quadro-'); ok(x.nome === 'loja-nova.pptx' && x.dado.length > 5000, 'o quadro em PowerPoint'); const g = await exporta('Salvar PNG', 'quadro-'); ok(png(g.dado)[0] > 1000, 'o quadro em PNG');
  ok(!t.erros.length, `janela: ${t.erros}`); await t.fecha();
}
{
  const t = await abre([S, NOTA]), { p } = t, janela = p.getByRole('dialog', { name: 'Exportar imagem' }); await p.keyboard.press('Control+Shift+E'); await janela.waitFor(); await janela.getByRole('button', { name: 'Salvar PDF' }).click(); await p.waitForFunction(() => window.__salvos.length, null, { timeout: 30000 }); const a = await salvo(p, 'misto-'); ok(!/Identity-H/.test(a.dado.toString('latin1')), 'com uma nota no meio, o PDF continua sendo a imagem do quadro'); ok(!t.erros.length, `misto: ${t.erros}`); await t.fecha();
}
/* "Exportar espaço como página": a jornada vai no desenho da página, que abre sozinha */
{
  const t = await abre([S]), { p } = t; await p.getByRole('button', { name: 'Compartilhar' }).click(); const share = p.getByRole('dialog', { name: 'Compartilhar' }); await share.getByRole('button', { name: /Exportar espaço como página/ }).click(); await share.getByRole('button', { name: /^Gerar página/ }).click(); await p.waitForFunction(() => window.__salvos.length, null, { timeout: 60000 }); const a = await salvo(p, 'pagina-');
  ok(/Separa os itens/.test(a.dado.toString('utf8')), 'o texto da jornada está na página'); const c = await nav.newContext({ viewport: { width: 1440, height: 900 }, offline: true }), q = await c.newPage(), ruins = []; q.on('pageerror', (e) => ruins.push(String(e))); await q.goto('file://' + path.join(pasta, 'pagina-' + a.nome)); await espera(1200); ok(await q.locator('.jn-desenho svg polygon').count() >= 3, 'as fases da jornada estão desenhadas na página'); await q.screenshot({ path: path.join(pasta, 'pagina.png') }); ok(!ruins.length && !t.erros.length, `página: ${ruins} ${t.erros}`); await c.close(); await t.fecha();
}
await nav.close(); console.log(erros.length ? `FALHOU ${erros.length} de ${n}\n- ${erros.join('\n- ')}` : `ok: ${n} conferências`); process.exit(erros.length ? 1 : 0);
