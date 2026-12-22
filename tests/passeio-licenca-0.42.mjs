// Novelos andando (0.42): dão licença. Apresentar e exportar mostram o card inteiro, o menu do espaço fica livre, a lista rola com eles e o que você digita não se perde.
// node tests/passeio-licenca-0.42.mjs [pasta das fotos]
import { abrir } from './util-mutirao.mjs';
import { ate, cardDe, corpo, diretor, le, muda, nota, sentou, vigiar } from './util-passeio.mjs';
const { p, ok, foto, roteiro, montar, ir, tem, some, fim } = await abrir(process.argv[2], { movimento: 'no-preference' });
p.setDefaultTimeout(6000); await montar();
const d = diretor({ p, roteiro }), casa = cardDe('nz', 420, 60);
const etapa = { id: 'e1', type: 'step', position: { x: 860, y: 300 }, data: { n: 1, title: 'Conferir pedido', owner: 'eu', minutes: 5, status: 'ok', attachments: [] } };
await d.quadro([casa]); await ir('/espacos/eq'); await tem('.nv-el', ''); await p.waitForTimeout(900); await vigiar(p);
const virou = (f) => p.waitForFunction(f, null, { timeout: 5000, polling: 60 }).then(() => true, () => false);
const noCard = () => p.evaluate(() => { const e = document.querySelector('.nv-el-casa'), a = e?.querySelector('.nv-av'), s = e && getComputedStyle(e), b = e && getComputedStyle(e, '::before'), f = e && getComputedStyle(e, '::after'); const op = (x) => { let o = 1; for (let y = x; y && y !== e.parentElement; y = y.parentElement) o *= Number(getComputedStyle(y).opacity); return o; }; return e && { ele: !!a && a.getBoundingClientRect().width > 0 && getComputedStyle(a).visibility !== 'hidden' && op(a) > 0.9, contorno: [s, b, f].some((x) => (x.borderStyle.includes('dashed') && parseFloat(x.borderTopWidth) > 0 && x.content !== 'none' && x.visibility !== 'hidden' && x.display !== 'none' && Number(x.opacity) > 0.05) || (x.outlineStyle === 'dashed' && parseFloat(x.outlineWidth) > 0)), corpo: [...document.querySelectorAll('.ps-corpo, .ps-fio, .ps-alvo')].filter((x) => getComputedStyle(x).display !== 'none' && getComputedStyle(x).visibility !== 'hidden' && x.getBoundingClientRect().width > 0).length }; });

/* 1. O que você digita nas propriedades não se perde quando ele muda outra coisa. */
await d.cena([nota('v1', 60, 60, 'Outra coisa'), etapa, casa], [muda('v1', 'Mudou')], { ate: 0 });
await p.locator('[data-id="e1"]').click({ position: { x: 120, y: 44 } });
const campo = p.locator('aside [aria-label="Título da etapa"]'); await campo.click(); await campo.fill('Conferir pedido e nota'); await d.solta(1);
ok(await virou(() => window.S.getState().boards.eq.nodes.find((x) => x.id === 'v1').data.text === 'Mudou'), 'ele mudou outra nota'); await p.waitForTimeout(800);
ok(await campo.count() === 1 && await campo.inputValue() === 'Conferir pedido e nota', 'o painel da etapa continua aberto, com o que digitei');
await p.keyboard.type(' fiscal'); await foto('licenca-painel'); await p.keyboard.press('Escape'); await p.mouse.click(900, 860);
ok(await virou(() => window.S.getState().boards.eq.nodes.find((x) => x.id === 'e1').data.title === 'Conferir pedido e nota fiscal'), 'e o que digitei ficou guardado, com a mudança dele também');
ok(await p.evaluate(() => window.S.getState().boards.eq.nodes.find((x) => x.id === 'v1').data.text === 'Mudou'), 'a mudança dele não se perdeu');

/* 2. Exportar e apresentar enquanto ele está fora do card (apresentar aproxima o quadro, por isso vem depois). */
await d.cena([nota('v1', 60, 60, 'Preço do frete'), casa], [muda('v1', 'Frete grátis'), muda('v1', 'Frete mesmo')]);
ok(await sentou(p, 'v1'), 'está na nota'); await p.waitForTimeout(350);
let c = await noCard(); ok(!c.ele && c.contorno, `no uso normal o lugar dele no card fica marcado (${JSON.stringify(c)})`);
c = await p.evaluate(() => document.documentElement.classList.add('exporting')).then(noCard); await foto('licenca-exportar');
ok(c.ele && !c.contorno && !c.corpo, `na imagem exportada o card sai inteiro, com ele, e ninguém no meio do quadro (${JSON.stringify(c)})`);
await p.evaluate(() => document.documentElement.classList.remove('exporting'));
await p.getByRole('button', { name: 'Apresentar' }).first().click(); await p.waitForSelector('.presenting'); await p.waitForTimeout(150);
c = await noCard(); await foto('licenca-apresentar');
ok(!c || (c.ele && !c.contorno && !c.corpo), `apresentando: o card está inteiro desde o começo (${JSON.stringify(c)})`);
await p.keyboard.press('Escape'); await some('.presenting', 4000);

/* 3. Na lista de espaços. */
await d.limpa(); await ir('/'); await tem('[data-espaco="eq"]', '');
await p.evaluate(() => { const s = window.S.getState(); for (let i = 0; i < 26; i++) s.createSpace('Espaço ' + i, 'Implantação'); const e = window.S.getState().spaces, eq = e.find((x) => x.id === 'eq'), o = e.filter((x) => x.id !== 'eq'); window.S.setState({ spaces: [o[0], eq, ...o.slice(1)] }); });
await p.waitForTimeout(400); await d.voltas([le()]); await d.comeca();
ok(await ate(p, (x) => x?.em === 'espaco' && x.fase === 'sentado', 'nz', 9000), 'na lista: está no card do espaço'); await p.waitForTimeout(400);
await p.locator('[data-espaco="eq"]').hover({ position: { x: 20, y: 20 } }); await p.getByRole('button', { name: 'Ações de Loja' }).click(); await p.waitForSelector('.sp-menu');
ok(await ate(p, (x) => x?.tapado && x.op < 0.1, 'nz', 2500), 'abri o menu do espaço: ele não fica em cima das opções'); await foto('licenca-menu');
await p.keyboard.press('Escape'); await some('.sp-menu', 3000); ok(await ate(p, (x) => x && !x.tapado && x.op > 0.9, 'nz', 3000), 'fechei o menu: ele volta');
await p.mouse.move(800, 480);
await p.evaluate(() => { window.dist = []; let antes = null; const f = () => { const m = document.querySelector('[data-espaco="eq"] .mini')?.getBoundingClientRect(), c = window.corpo('nz'); if (m && c?.pes && c.aparece && c.fase === 'sentado' && c.em === 'espaco') { const anda = antes != null && Math.abs(m.bottom - antes) > 0.5; window.dist.push([Math.round(c.pes[1] - (m.bottom + 5)), anda ? 1 : 0]); antes = m.bottom; } requestAnimationFrame(f); }; f(); });
for (let i = 0; i < 10; i++) { await p.mouse.wheel(0, 20); await p.waitForTimeout(50); }
await p.waitForTimeout(350);
const r = await p.evaluate(() => { const l = window.dist.filter((x) => x[1]); return { rolando: l.length, longe: l.filter((x) => Math.abs(x[0]) > 24).length, maior: Math.max(0, ...l.map((x) => Math.abs(x[0]))), fim: window.dist.at(-1)?.[0] }; });
ok(r.rolando > 4 && !r.longe && Math.abs(r.fim) <= 3, `rolando a lista ele vai junto com o card (${JSON.stringify(r)})`);
await fim();
