// 0.43: com o card à vista (ou a lista da tela Novelos), o aviso não repete o que já está na tela, nem por um instante. Quando o
// trabalho termina ou pergunta, o card troca uma linha por outra; ele só contava isso depois de a tela ser pintada, e o aviso piscava.
// Olha a tela a cada quadro desenhado, com o processador lento de propósito. Com o card fora da tela, ou com o botão fora da
// parte do card que se vê, o aviso aparece. Respondido, ele sai na hora, também com "reduzir movimento".
// Uso: npx vite --port 5174 & node tests/aviso-nao-pisca-0.43.mjs   (ou VITE_URL=http://localhost:5174)
import { abrir } from './util-mutirao.mjs';
import { andar } from './util-quadro.mjs';
const { p, ok, roteiro, montar, ir, fim } = await abrir(undefined, { movimento: 'no-preference' });
const nota = (id, x, y, text) => ({ id, type: 'note', position: { x, y }, data: { text }, width: 230, height: 120 }), card = (novelo, x, y) => ({ id: 'c-' + novelo, type: 'novelo', position: { x, y }, data: { novelo }, width: 360, height: 460 });
await montar();
await p.evaluate(() => { const { S, D } = window; S.setState({ novelos: [['nz', 'Zé'], ['np', 'Pingo']].map(([id, nome]) => { const n = D.contratar('despachante', id, 1); return { ...n, nome, maxPassos: 20, perm: { ...n.perm, apagar: 'perguntar' } }; }) }); });
await ir('/espacos/eq'); await p.waitForSelector('.react-flow__pane'); await p.waitForTimeout(700);
await p.evaluate(() => {
  // O que se viu de cada aviso desde a última pergunta: o nome e o mais visível que ele chegou a ficar.
  window.visto = {}; const olha = () => { for (const x of document.querySelectorAll('.ag-ilha-lugar > *')) { const k = x.getAttribute('aria-label') ?? x.className; window.visto[k] = Math.max(window.visto[k] ?? 0, Math.round(Number(getComputedStyle(x).opacity) * 100) / 100); } requestAnimationFrame(olha); }; olha();
});
const cdp = await p.context().newCDPSession(p), lento = (rate) => cdp.send('Emulation.setCPUThrottlingRate', { rate });
const cena = async (nodes) => { await p.evaluate((nodes) => { window.S.setState({ trabalhos: [] }); window.S.getState().replaceBoard('eq', { nodes, edges: [] }); }, nodes); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Ajustar à tela' }).click(); await p.waitForTimeout(1100); };
const comeca = (novelo) => p.evaluate((novelo) => window.N.comecar({ novelo, espaco: 'eq', pedido: 'Veja o assunto' }), novelo);
const chega = (st, n = 1) => p.waitForFunction(([st, n]) => window.S.getState().trabalhos.filter((t) => t.status === st).length >= n, [st, n], { timeout: 25000 });
const zera = () => p.evaluate(() => { window.visto = {}; }), viu = () => p.evaluate(() => Object.entries(window.visto).filter(([, v]) => v > 0.03).map(([k, v]) => `${k} (${v})`));
const TERMINA = function (c) { return c.volta === 1 ? { espera: 300, usa: [['editar_elementos', { espaco_id: 'eq', mudancas: [{ id: { 'Zé': 'v0', Pingo: 'v1' }[c.quem], texto: 'Visto' }] }]] } : { espera: 700, texto: 'Pronto.' }; };
const PERGUNTA = function (c) { return c.volta === 1 ? { espera: 500, usa: [['excluir_elementos', { espaco_id: 'eq', ids: ['v0'] }]] } : { espera: 300, texto: 'Pronto.' }; };
const COM_CARDS = [nota('v0', 900, 40, 'Um'), nota('v1', 900, 210, 'Dois'), card('nz', 40, 60), card('np', 440, 60)];

/* 1. Dois terminam, com os cards à vista. */
for (const vezes of [1, 6]) {
  await lento(1); await cena(COM_CARDS); await roteiro(TERMINA); await lento(vezes); await zera();
  await comeca('nz'); await comeca('np'); await chega('revisao', 2); await p.waitForTimeout(1500);
  ok(await p.locator('.nv-el').filter({ has: p.getByRole('button', { name: 'Aprovar' }) }).count() === 2, `${vezes}x: os dois cards mostram o Aprovar`);
  const v = await viu(); ok(!v.length, `${vezes}x: terminou com o card à vista, nenhum aviso pisca: ${v.join(', ')}`);
}
/* 2. Pergunta, com o card à vista. */
for (const vezes of [1, 6]) {
  await lento(1); await cena(COM_CARDS); await roteiro(PERGUNTA); await lento(vezes); await zera();
  await comeca('nz'); await chega('esperando'); await p.waitForTimeout(1500);
  ok(await p.locator('.nv-el .nv-pergunta').count() === 1, `${vezes}x: a pergunta está no card`);
  const v = await viu(); ok(!v.length, `${vezes}x: perguntou com o card à vista, nenhum aviso pisca: ${v.join(', ')}`);
  await p.evaluate(() => { for (const t of window.S.getState().trabalhos) window.N.pararTrabalho(t.id); }); await p.waitForTimeout(400);
}
/* 3. Na tela Novelos, a lista "Esperando você" nasce junto com o pedido e já mostra ele. (A pílula do andamento pode aparecer: ali ninguém mostra o andamento.) */
await lento(1); await cena(COM_CARDS); await ir('/novelos'); await p.waitForTimeout(900);
for (const vezes of [1, 6]) for (const [nome, f, st] of [['perguntou', PERGUNTA, 'esperando'], ['terminou', TERMINA, 'revisao']]) {
  await lento(1); await p.evaluate(() => { const s = window.S.getState(), b = s.boards.eq; window.S.setState({ trabalhos: [] }); s.replaceBoard('eq', { nodes: b.nodes.map((n) => (n.id === 'v0' ? { ...n, data: { text: 'Um' } } : n)), edges: [] }); });
  await p.waitForTimeout(500); await roteiro(f); await lento(vezes); await zera(); await comeca('nz'); await chega(st); await p.waitForTimeout(1500);
  ok(await p.locator('.ag-gates-pilha .ag-gate').count() === 1, `Novelos, ${vezes}x, ${nome}: a lista mostra o pedido`);
  const v = (await viu()).filter((x) => !x.startsWith('ag-ilha')); ok(!v.length, `Novelos, ${vezes}x: ${nome} com a lista à vista, nenhum aviso pisca: ${v.join(', ')}`);
  await p.evaluate(() => { for (const t of window.S.getState().trabalhos) window.N.pararTrabalho(t.id); }); await p.waitForTimeout(400);
}

/* 4. O topo do card está na tela, mas a decisão ficou para baixo dela: o card não mostra o botão, quem chama é o aviso. */
await lento(1); await ir('/espacos/eq'); await p.waitForSelector('.react-flow__pane'); await p.waitForTimeout(700);
const soOTopo = async () => { const falta = await p.evaluate(() => innerHeight - 170 - document.querySelector('.nv-el .nv-el-hd').getBoundingClientRect().top); await andar(p, 0, falta); await p.waitForTimeout(500); };
const topo = () => p.evaluate(() => { const c = document.querySelector('.nv-el'), a = c.querySelector('.nv-el-hd').getBoundingClientRect(), b = c.querySelector('.nv-pergunta, .nv-revisar')?.getBoundingClientRect(); return [a.top > 48 && a.bottom < innerHeight - 62, !!b && b.bottom > innerHeight - 62]; });
const apareceu = (que) => p.waitForFunction((que) => Object.entries(window.visto).some(([k, v]) => new RegExp(que, 'i').test(k) && v > 0.95), que, { timeout: 4000 }).then(() => true, () => false);
await cena([nota('v0', 900, 40, 'Um'), nota('v1', 900, 210, 'Dois'), card('nz', 40, 60)]); await roteiro(PERGUNTA); await soOTopo(); await zera(); await comeca('nz'); await chega('esperando');
ok(await apareceu('precisa'), 'só o topo do card na tela: a pergunta aparece no aviso: ' + (await viu()).join(', ')); ok((await topo()).join() === 'true,true', 'a cena é essa mesma (topo à vista, pergunta embaixo): ' + await topo());
await p.evaluate(() => { for (const t of window.S.getState().trabalhos) window.N.pararTrabalho(t.id); }); await p.waitForTimeout(400);
await cena([nota('v0', 900, 40, 'Um'), nota('v1', 900, 210, 'Dois'), card('nz', 40, 60)]); await roteiro(TERMINA); await soOTopo(); await zera(); await comeca('nz'); await chega('revisao');
ok(await apareceu('terminou'), 'só o topo do card na tela: a entrega aparece no aviso: ' + (await viu()).join(', ')); ok((await topo()).join() === 'true,true', 'a cena é essa mesma (topo à vista, Aprovar embaixo): ' + await topo());

/* 5. Sem card na tela, o aviso é quem conta. */
await lento(1); await cena([nota('v0', 40, 40, 'Um'), nota('v1', 40, 210, 'Dois')]); await roteiro(PERGUNTA); await zera(); await comeca('nz'); await chega('esperando');
ok(await apareceu('precisa'), 'sem o card, a pergunta aparece no aviso: ' + (await viu()).join(', '));
await p.evaluate(() => { for (const t of window.S.getState().trabalhos) window.N.pararTrabalho(t.id); }); await p.waitForTimeout(400);
await cena([nota('v0', 40, 40, 'Um'), nota('v1', 40, 210, 'Dois')]); await roteiro(TERMINA); await zera(); await comeca('nz'); await chega('revisao');
ok(await apareceu('terminou'), 'sem o card, a entrega aparece no aviso: ' + (await viu()).join(', '));

/* 6. Você respondeu: o aviso sai, e não fica parado no caminho do próximo. */
await cena([nota('v0', 40, 40, 'Um')]); await p.waitForTimeout(900);
for (const reducedMotion of ['no-preference', 'reduce']) {
  await p.emulateMedia({ reducedMotion }); await p.reload(); await p.waitForSelector('.abertura', { state: 'detached' }); await p.waitForTimeout(400);
  await p.evaluate(async () => { const [s, n] = await Promise.all(['/src/data/store.ts', '/src/ai/novelos.ts'].map((x) => import(/* @vite-ignore */ x))); window.S = s.useTrama; window.N = n; });
  await p.evaluate(() => window.S.getState().salvarTrabalho({ id: 'q1', novelo: 'nz', espaco: 'eq', pedido: 'Apagar', status: 'esperando', inicio: Date.now(), passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, pergunta: { texto: 'Zé quer apagar 1 elemento.', ferramenta: 'excluir_elementos', em: Date.now() } }));
  await p.locator('.ag-chama').waitFor(); await p.waitForTimeout(900);
  // Sem placa de vídeo, a primeira pelúcia prende a página por alguns segundos: espera ela voltar a desenhar no ritmo.
  await p.evaluate(() => new Promise((r) => { let n = 0, u = performance.now(); const fim = u + 15000, olha = (t) => { n = t - u < 50 ? n + 1 : 0; u = t; if (n > 25 || t > fim) r(); else requestAnimationFrame(olha); }; requestAnimationFrame(olha); }));
  const saiu = await p.evaluate(() => new Promise((r) => {
    const s = window.S.getState(), x = document.querySelector('.ag-chama'), t0 = performance.now(), foi = () => Math.round(performance.now() - t0);
    window.S.setState({ trabalhos: s.trabalhos.filter((t) => t.id !== 'q1') });
    const olha = () => { if (!x.isConnected || Number(getComputedStyle(x).opacity) < 0.05 || foi() > 3000) r(foi()); else requestAnimationFrame(olha); }; olha();
  }));
  ok(saiu <= 220, `${reducedMotion}: respondido, o aviso sai logo (${saiu} ms)`);
}
/* 7. O card troca o próprio elemento por outro no mesmo desenho: a conferência passa a olhar o novo, não o que saiu. */
await lento(1);
const trocou = await p.evaluate(async () => {
  const acha = async (arq, nome) => (await (await fetch(arq)).text()).match(new RegExp(`"(/node_modules/\\.vite/deps/${nome}\\.js\\?v=[^"]+)"`))[1];
  const V = await import('/src/components/agentes/aVista.ts'), R = (await import(await acha('/src/components/agentes/aVista.ts', 'react'))).default, D = (await import(await acha('/src/main.tsx', 'react-dom_client'))).default;
  const caixa = document.body.appendChild(document.createElement('div')); caixa.style.cssText = 'position:fixed;left:600px;top:300px;z-index:9999';
  let conta; const Conta = () => { conta = !!V.useAVista()['pede:teste']; return null; };
  const Peca = ({ k }) => { const ref = V.useMostra('pede:teste'); return R.createElement('div', { key: k, ref, style: { width: 200, height: 60, background: '#fff' } }, k); };
  const raiz = D.createRoot(caixa), mostra = (k) => raiz.render(R.createElement(R.Fragment, null, R.createElement(Conta), R.createElement(Peca, { k }))), dorme = (ms) => new Promise((r) => setTimeout(r, ms));
  mostra('a'); await dorme(1200); const antes = conta; mostra('b'); await dorme(1200); const depois = conta;
  raiz.unmount(); caixa.remove(); return { antes, depois };
});
ok(trocou.antes && trocou.depois, 'o elemento trocado continua contando como à vista: ' + JSON.stringify(trocou));

await fim();
