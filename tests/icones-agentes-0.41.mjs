/**
 * Ícones reais dos agentes (0.41): cada tela onde um agente aparece mostra o ícone do programa, o mesmo desenho em
 * todo lugar, visível no claro e no escuro nos tamanhos em que é usado.
 *
 *   npm run build && npx vite preview &   →   node tests/icones-agentes-0.41.mjs
 */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const erros = [], ok = (v, o) => { if (!v) erros.push(o); };
const nav = await chromium.launch();

const montar = (F) => { F.lista = [F.tarefa('a', { titulo: 'Tarefa do Claude' }), F.tarefa('b', { titulo: 'Tarefa do Codex', agente: 'codex' })]; };
const no = (id, x, y, w, h, data) => ({ id, type: 'dev', position: { x, y }, width: w, height: h, data });
const quadro = {
  spaces: [{ id: 'e1', name: 'Loja nova', kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 }],
  boards: { e1: { nodes: [
    ...['claude', 'codex', 'gemini', 'cursor', 'antigravity'].map((p, i) => no('t-' + p, (i % 3) * 480, Math.floor(i / 3) * 260, 460, 240, { kind: 'terminal', title: '', preset: p })),
    ...['claude', 'codex', 'gemini', 'cursor'].map((f, i) => no('a-' + f, i * 320, 540, 300, 200, { kind: 'agente', title: 'Passo ' + f, tool: f })),
    no('agentes', 0, 780, 420, 460, { kind: 'agentes', title: 'Agentes' }), no('nuvem', 460, 780, 420, 460, { kind: 'sessoes', title: 'Sessões' }),
  ], edges: [], viewport: { x: 280, y: 70, zoom: 0.62 } } },
};
const quais = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.getAttribute('data-agente')), sel);

/** Quanto do quadrinho do ícone se destaca do fundo (contraste de 2,6 para 1 ou mais: a cor da marca sobre o fundo neutro), medido na foto da tela. */
async function visivel(p, alvo) {
  const foto = (await alvo.screenshot({ animations: 'disabled' })).toString('base64');
  return p.evaluate(async (b64) => {
    const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d');
    x.drawImage(im, 0, 0); const { data: d } = x.getImageData(0, 0, im.width, im.height);
    const lum = (i) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]); };
    // o fundo é o tom mais comum da borda da foto
    const conta = {}, borda = []; for (let i = 0; i < im.width; i++) borda.push(i * 4, ((im.height - 1) * im.width + i) * 4);
    for (const i of borda) { const k = `${d[i]},${d[i + 1]},${d[i + 2]}`; conta[k] = conta[k] || { n: 0, i }; conta[k].n++; }
    const fundo = lum(Object.values(conta).sort((a, b) => b.n - a.n)[0].i); let bons = 0;
    for (let i = 0; i < d.length; i += 4) { const l = lum(i), r = (Math.max(l, fundo) + 0.05) / (Math.min(l, fundo) + 0.05); if (r >= 2.6) bons++; }
    return bons / (d.length / 4);
  }, foto);
}

const casos = {
  async frota() {
    const { p, fecha } = await abrirTela(nav, { montar });
    ok((await quais(p, '.fr-cartao [data-agente]')).sort().join() === 'claude,codex', 'os cartões do quadro mostram o ícone do Claude Code e o do Codex: ' + await quais(p, '.fr-cartao [data-agente]'));
    await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await espera(400);
    ok((await quais(p, '[role=dialog] [data-agente]')).join() === 'claude,codex', 'nova tarefa mostra os dois ícones'); await p.keyboard.press('Escape');
    for (const tema of ['light', 'dark']) {
      await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema); await espera(350);
      for (const a of ['claude', 'codex']) { const v = await visivel(p, p.locator(`.fr-cartao [data-agente=${a}]`).first()); ok(v > 0.16, `frota, ${a} no ${tema}: só ${Math.round(v * 100)}% do ícone aparece`); }
    }
    await fecha();
  },
  async contas() {
    const { p, fecha } = await abrirTela(nav, { montar, onde: '/ajustes?secao=conta' });
    ok((await quais(p, '.cfg-card [data-agente]')).join() === 'claude,codex', 'Minha conta de IA mostra o ícone de cada programa: ' + await quais(p, '.cfg-card [data-agente]')); await fecha();
  },
  async novelos() {
    const { p, fecha } = await abrirTela(nav, { montar, onde: '/novelos' });
    ok((await quais(p, '.nv-motores [data-agente]')).join() === 'claude,codex,gemini', 'a faixa de IAs dos Novelos usa os mesmos ícones: ' + await quais(p, '.nv-motores [data-agente]')); await fecha();
  },
  async quadro() {
    const { p, erros: e, fecha } = await abrirTela(nav, { montar, onde: '/', cfg: quadro, w: 1500, h: 1000, deviceScaleFactor: 2 });
    await p.getByText('Loja nova').first().click(); await p.locator('.react-flow__node').first().waitFor(); await espera(1500);
    const dentro = (id) => quais(p, `.react-flow__node[data-id="${id}"] [data-agente]`);
    for (const a of ['claude', 'codex', 'gemini', 'cursor', 'antigravity']) ok((await dentro('t-' + a))[0] === a, `terminal com ${a} mostra o ícone dele: ${await dentro('t-' + a)}`);
    for (const a of ['claude', 'codex', 'gemini', 'cursor']) ok((await dentro('a-' + a))[0] === a, `card do agente ${a} mostra o ícone dele: ${await dentro('a-' + a)}`);
    ok((await dentro('agentes')).includes('cursor'), 'card Agentes lista os programas com ícone: ' + await dentro('agentes'));
    await espera(2600); // a entrada dos cards já terminou
    for (const tema of ['light', 'dark']) {
      await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema); await espera(350);
      for (const a of ['claude', 'codex', 'gemini', 'cursor', 'antigravity']) { const v = await visivel(p, p.locator(`.react-flow__node[data-id="t-${a}"] [data-agente]`).first()); ok(v > 0.14, `terminal, ${a} no ${tema}: só ${Math.round(v * 100)}% do ícone aparece`); }
    }
    ok(!e.length, 'sem erros na página: ' + e); await fecha();
  },
  async site() {
    const { p, fecha } = await abrirTela(nav, { onde: 'quadro' });
    const l = await quais(p, '.fr-cartao [data-agente]'); ok(l.length > 1 && l.every((x) => x === 'claude' || x === 'codex'), 'a demonstração do site usa os mesmos ícones: ' + l); await fecha();
  },
};
const so = process.argv.slice(2);
await Promise.all(Object.entries(casos).filter(([n]) => !so.length || so.includes(n)).map(async ([n, f]) => { try { await f(); } catch (e) { erros.push(`${n}: ${String(e).split('\n')[0]}`); } }));
await nav.close();
console.log(JSON.stringify({ erros }, null, 1)); if (erros.length) process.exit(1);
