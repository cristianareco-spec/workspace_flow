// Modo leve (0.43): nada anda atrás do mouse. Uma regra que dá duração a todo elemento liga a transição de tudo (a propriedade
// padrão é "all"): o quadro atrasava ao arrastar e as caixas mediam o próprio tamanho no meio do caminho.
// Uso: npm run build && npx vite preview --port 4173 & node tests/leve-segue-0.43.mjs
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
let n = 0; const erros = [], ok = (c, m) => { n++; if (!c) erros.push(m); };
const nav = await chromium.launch();
/** Quanto a peça está longe de onde o desenho diz que ela deve estar, no pior quadro, enquanto `f` mexe nela. */
const atraso = async (p, sel, f) => {
  await p.evaluate((s) => { const e = document.querySelector(s), pai = e.parentElement; window.__pior = 0; window.__andou = 0; window.__olha = true; const x = () => new DOMMatrix(e.style.transform || 'none').e, de = x(), passo = () => { const m = new DOMMatrix(getComputedStyle(e).transform); window.__pior = Math.max(window.__pior, Math.abs(m.e - x())); window.__andou = Math.max(window.__andou, Math.abs(x() - de)); if (window.__olha) requestAnimationFrame(passo); }; requestAnimationFrame(passo); void pai; }, sel);
  await f(); await espera(150); return p.evaluate(() => { window.__olha = false; return { pior: Math.round(window.__pior), andou: Math.round(window.__andou) }; });
};
const casos = { espaco: 'espaco', frota: '/frota?dentro=p:/p/loja' };
await Promise.all(Object.entries(casos).map(async ([nome, onde]) => {
  const { p, erros: e, fecha } = await abrirTela(nav, { onde, w: 1440, h: 900, montar: (F) => { F.lista = [F.tarefa('a', { titulo: 'Pagamento por Pix' })]; }, ls: { 'trama-leve': 'sempre' } });
  ok(await p.evaluate(() => document.documentElement.classList.contains('leve')), `${nome}: o modo leve ligou`);
  const inventa = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((x) => { const s = getComputedStyle(x); return /(?:^|, )all(?:,|$)/.test(s.transitionProperty) && s.transitionDuration.split(', ').some((d) => parseFloat(d) > 0); }).map((x) => x.className?.toString?.().slice(0, 40) || x.tagName)); ok(!inventa.length, `${nome}: ${inventa.length} elementos animam qualquer mudança, como ${inventa.slice(0, 3)}`);
  if (nome === 'espaco') {
    const nota = p.locator('.react-flow__node[data-id="nota1"]'), b = await nota.boundingBox(), arrasta = async (x, y, botao) => { await p.mouse.move(x, y); await p.mouse.down({ button: botao }); for (let i = 1; i <= 12; i++) { await p.mouse.move(x + i * 12, y + i * 4); await espera(16); } await p.mouse.up({ button: botao }); };
    const c = await atraso(p, '.react-flow__node[data-id="nota1"]', () => arrasta(b.x + 20, b.y + 8, 'left')); ok(c.andou > 80 && c.pior <= 1, `o cartão ficou até ${c.pior} px atrás do mouse (andou ${c.andou})`);
    const q = await atraso(p, '.react-flow__viewport', () => arrasta(b.x + 900, b.y + 420, 'middle')); ok(q.andou > 80 && q.pior <= 1, `o quadro ficou até ${q.pior} px atrás do mouse (andou ${q.andou})`);
  }
  erros.push(...e.map((x) => `${nome}: ${x}`)); await fecha();
}));
await nav.close();
if (erros.length) { console.log(erros.map((e) => `✗ ${e}`).join('\n')); process.exit(1); }
console.log(`leve-segue: ${n} verificações ok`);
