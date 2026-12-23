// O projeto de casa não se perde (0.41): foto leve no card, aviso quando não grava, sair logo depois de mexer, refazer, papel de leitor e importação.
// Uso: npx vite --port 5199 & node tests/casa-guarda-0.41.mjs [pasta] [foto|sair|refazer|leitor]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots', partes = (process.argv[3] || 'foto,sair,refazer,leitor').split(','), base = process.env.BASE || 'http://localhost:5199';
mkdirSync(out, { recursive: true });
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra)?.slice(0, 400) : '')); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

const valor = async (p) => Number((await p.locator('.cs-obra b').innerText()).replace(/[^\d]/g, ''));
const px = (p, x, y) => p.evaluate(([x, y]) => { const s = document.querySelector('.cs-svg'), g = [...s.children].find((e) => e.tagName === 'g' && e.hasAttribute('transform')), [a, b, k] = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number), r = s.getBoundingClientRect(); return { x: r.left + a + x * k, y: r.top + b + y * k }; }, [x, y]);
const arrasta = async (p, a, b) => { const q = await px(p, ...a), r = await px(p, ...b); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move((q.x + r.x) / 2, (q.y + r.y) / 2, { steps: 4 }); await p.mouse.move(r.x, r.y, { steps: 4 }); await p.mouse.up(); };
/** espaço novo com a casa de 2 quartos aberta na planta */
async function casa() {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } }); p.setDefaultTimeout(+process.env.ESPERA || 9000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await p.goto(base + '/'); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await p.waitForTimeout(700);
  await p.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await p.getByText('Criar aqui…').first().click(); await p.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await p.waitForTimeout(500);
  await abre(p); await p.locator('.cs-card', { hasText: '2 quartos' }).first().click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(300); return p;
}
const abre = async (p) => { await p.locator('.cs-el').first().getByRole('button', { name: 'Abrir projeto', exact: true }).click(); await p.locator('.v3d.cs').waitFor(); await p.waitForTimeout(350); };
const fecha = async (p) => { await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.locator('.v3d.cs').waitFor({ state: 'detached' }); await p.waitForTimeout(500); };
const doCard = async (p) => Number((await p.locator('.cs-el .bs-total b').first().innerText()).replace(/[^\d]/g, ''));
const cards = (p) => p.locator('.cs-el').count();
/** o que está de fato guardado no navegador */
const guardado = (p) => p.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.endsWith(':v1')), s = JSON.parse(localStorage[k]).state, ns = Object.values(s.boards).flatMap((b) => b.nodes).filter((n) => n.type === 'casa'); return { casas: ns.length, foto: ns[0]?.data.preview?.slice(0, 22), letras: ns[0]?.data.preview?.length ?? 0, telhado: ns[0]?.data.title }; });

const PARTE = {
  async foto() {
    const p = await casa(); await p.getByRole('tab', { name: '3D', exact: true }).click(); await p.locator('.v3d.cs canvas').first().waitFor(); await p.waitForTimeout(1500); await fecha(p); await p.waitForTimeout(1200);
    const g = await guardado(p); t('a foto do card é leve', /^data:image\/jpeg/.test(g.foto ?? '') && g.letras > 5000 && g.letras < 250000, g); await p.locator('.cs-el').first().screenshot({ path: `${out}/guarda-foto.png` });
    // seis cópias cabem no navegador
    await p.locator('.cs-el').first().click({ position: { x: 60, y: 20 } }); for (let i = 0; i < 5; i++) { await p.keyboard.press('Control+d'); await p.waitForTimeout(150); } await p.waitForTimeout(1500);
    const n = await cards(p), h = await guardado(p); t('seis casas com foto continuam gravadas', n === 6 && h.casas === 6, [n, h]);
    // o navegador encheu: a pessoa fica sabendo, uma vez, e também quando volta a gravar
    await p.evaluate(() => { const s = Storage.prototype, real = s.setItem; window.cheio = true; s.setItem = function (...a) { if (window.cheio) throw new DOMException('cheio', 'QuotaExceededError'); return real.apply(this, a); }; });
    await p.locator('.cs-el').first().click({ position: { x: 60, y: 20 } }); await p.keyboard.press('ArrowRight'); const al = p.locator('.notice[role="alert"]'); await al.waitFor({ timeout: 4000 }).catch(() => {}); const diz = await al.innerText().catch(() => ''); t('sem espaço para gravar, avisa e diz o que fazer', /não/i.test(diz) && /Exporte/.test(diz), diz); await p.screenshot({ path: `${out}/guarda-cheio.png` });
    await p.evaluate(() => { window.cheio = false; }); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1600); t('quando volta a gravar, também diz', /Voltou a gravar/.test(await p.locator('.notice').innerText().catch(() => '')), await p.locator('.notice').innerText().catch(() => ''));
    // importar: imagem grande demais sai, em vez de chegar pela metade
    const r = await p.evaluate(async () => { const { higienizar } = await import('/src/data/manualHtml.ts'), faz = (n) => higienizar({ nodes: [{ id: 'a', type: 'casa', position: { x: 0, y: 0 }, data: { title: 'Casa', preview: 'data:image/png;base64,' + 'A'.repeat(n), solta: 'data:image/png;base64,' + 'A'.repeat(n), obs: 'b'.repeat(n) } }], edges: [] }).nodes[0].data; return [faz(100000).preview?.length, faz(900000).preview?.length, faz(100000).solta?.length, faz(900000).solta?.length ?? null, faz(900000).obs?.length]; }); t('imagem importada chega inteira ou não chega', r.join() === [100022, 900022, 100022, null, 400000].join(), r);
    await p.close();
  },
  async sair() {
    const p = await casa(); await fecha(p);
    for (const espera of [0, 60, 160, 300]) {
      await abre(p); const v0 = await valor(p), dx = 0.5, x = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.cs-svg .cp-par .cp-pega')].flatMap((e) => e.getAttribute('points').trim().split(/\s+/).map((q) => Number(q.split(',')[0]))))) - 0.12;
      await arrasta(p, [x, 3.6], [x + dx, 3.6]); await p.waitForTimeout(espera); const v1 = await valor(p); await p.reload(); await p.locator('.cs-el').first().waitFor(); await p.waitForTimeout(600);
      t(`recarregar ${espera} ms depois de esticar guarda a mudança`, v1 > v0 && Math.abs(await doCard(p) - v1) < 2, [v0, v1, await doCard(p)]);
    }
    await p.close();
  },
  async refazer() {
    const p = await casa(), v0 = await valor(p); await fecha(p); await abre(p); await arrasta(p, [7.7, 3.6], [8.7, 3.6]); await p.waitForTimeout(200); await arrasta(p, [8.7, 3.6], [9.2, 3.6]); await p.waitForTimeout(200); const v1 = await valor(p); await fecha(p); t('duas edições somam', v1 > v0 && await doCard(p) === v1, [v0, v1, await doCard(p)]);
    const pano = () => p.locator('.react-flow__pane').click({ position: { x: 40, y: 560 } });
    await pano(); await p.keyboard.press('Control+z'); await p.waitForTimeout(300); t('um desfazer no quadro volta a sessão inteira', await doCard(p) === v0, [v0, await doCard(p)]);
    await abre(p); await fecha(p); await pano(); await p.keyboard.press('Control+y'); await p.waitForTimeout(300); t('abrir só para olhar não apaga o refazer', await doCard(p) === v1, [v1, await doCard(p)]);
    // e quem mexe de novo cria um ponto novo de desfazer
    await abre(p); await arrasta(p, [9.2, 3.6], [8.2, 3.6]); await p.waitForTimeout(200); const v2 = await valor(p); await fecha(p); await pano(); await p.keyboard.press('Control+z'); await p.waitForTimeout(300); t('mudança nova também se desfaz no quadro', v2 < v1 && await doCard(p) === v1, [v1, v2, await doCard(p)]);
    await p.close();
  },
  async leitor() {
    const p = await casa(); await fecha(p); await p.waitForTimeout(700);
    await p.evaluate(async () => { const { useTrama } = await import('/src/data/store.ts'), s = useTrama.getState(), eu = s.people[s.me]; useTrama.setState({ owner: 'dona', people: { ...s.people, dona: { ...eu, id: 'dona', name: 'Dona', role: 'dono' }, [s.me]: { ...eu, role: 'leitor' } } }); }); await p.locator('.ro-banner').waitFor();
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); await p.locator('.cs-el').first().click({ position: { x: 60, y: 20 } }); await p.keyboard.press('Control+c'); await p.waitForTimeout(150); await p.keyboard.press('Control+v'); await p.waitForTimeout(500); t('quem só lê não cola no quadro', await cards(p) === 1, await cards(p));
    const v0 = await doCard(p), r = await p.evaluate(async () => { const { runTool } = await import('/src/ai/tools.ts'), { useTrama } = await import('/src/data/store.ts'), { live } = await import('/src/ai/live.ts'), id = live.ui.spaceId, no = useTrama.getState().boards[id].nodes.find((n) => n.type === 'casa'), tenta = async (nome, a) => { try { await runTool(nome, { espaco_id: id, ...a }, 'app'); return 'fez'; } catch (e) { return String(e.message); } };
      return { muda: await tenta('editar_elementos', { mudancas: [{ id: no.id, casa: { padrao: 'alto' } }] }), cria: await tenta('criar_elementos', { elementos: [{ tipo: 'nota', titulo: 'x' }] }), apaga: await tenta('excluir_elementos', { ids: [no.id] }), espaco: await tenta('criar_espaco', { nome: 'Outro' }), le: await tenta('ler_quadro', {}) }; });
    await p.waitForTimeout(400); t('com o papel de leitor, a IA lê e não muda', [r.muda, r.cria, r.apaga, r.espaco].every((x) => /só (pode )?(lê|ler|ver)|Leitor/i.test(x)) && r.le === 'fez' && await doCard(p) === v0 && await cards(p) === 1, [r, v0, await doCard(p), await cards(p)]);
    await p.close();
  },
};
for (const k of partes) { try { await PARTE[k](); } catch (e) { erros.push(`${k}: ${String(e).slice(0, 400)}`); } }
await browser.close();
console.log(`casa guardada ${partes.join(',')}: ` + (erros.length ? '\n- ' + erros.join('\n- ') : 'sem erros'), `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
