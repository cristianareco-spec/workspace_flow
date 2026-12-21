// Falha da placa de vídeo (0.36.1): se o 3D der erro ao desenhar, a página Novelos não pode ficar em branco;
// os bichinhos trocam para o desenho simples (SVG). Com o 3D funcionando, continuam em 3D.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/pelucia-falha-0.36.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const abrir = async (quebrar) => {
  const p = await b.newPage({ viewport: { width: 1600, height: 950 } });
  const pe = []; p.on('pageerror', (e) => pe.push(e.message));
  await p.addInitScript((quebrar) => {
    localStorage.setItem('trama.integrar.visto', '1');
    if (!quebrar) return;
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (C.prototype[f]) C.prototype[f] = function () { throw new Error('GPU falhou (simulado)'); };
  }, quebrar);
  await p.goto('http://localhost:4173/novelos');
  await p.waitForTimeout(3000);
  const r = { menu: await p.getByRole('link', { name: 'Novelos' }).count(), oficios: await p.locator('.nv-oficio').count(), canvas: await p.locator('canvas.nv-pelucia').count(), svg: await p.locator('.nv-oficio .nv-av:not(canvas)').count(), pe };
  await p.close();
  return r;
};
const falha = await abrir(true);
ok(falha.menu >= 1 && falha.oficios >= 7, 'com falha do 3D a página aparece: ' + JSON.stringify(falha));
ok(falha.canvas === 0 && falha.svg >= 7, 'com falha do 3D os bichinhos viram desenho simples: ' + JSON.stringify(falha));
ok(!falha.pe.length, 'sem erro solto na página: ' + falha.pe.join(' | '));
const bom = await abrir(false);
ok(bom.canvas >= 7, 'com o 3D funcionando continua em 3D: ' + JSON.stringify(bom));
await b.close();
if (erros.length) { console.log(erros.map((e) => '- ' + e).join('\n')); process.exit(1); }
console.log('pelucia-falha: sem erros');
