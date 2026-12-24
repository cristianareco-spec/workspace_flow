/**
 * tramapify. dev na tela (0.41): a logo se escreve e para, o plano mostra tudo o que inclui, nada de desenvolvimento
 * entra sem ele, e quem assina cai na preparação dos agentes. Enquanto a cobrança não existe, tudo continua aberto.
 * Precisa do servidor de desenvolvimento, porque troca a assinatura e liga uma cobrança de mentira por dentro:
 *   npx vite --port 5199 &   →   BASE=http://localhost:5199 node tests/plano-dev-tela-0.41.mjs [livre|trama|assinar|calma] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:5199', [qual, pasta] = process.argv.slice(2), erros = [];
const ok = (v, o) => { if (!v) erros.push(o); }, espera = (ms) => new Promise((r) => setTimeout(r, ms));
const nav = await chromium.launch();
/** Uma cobrança que confirma na hora: só para ver o caminho de quem assina. */
const COBRANCA = `export const COBRANCA_LIGADA = true; export async function assinarPlano(p) { await new Promise((r) => setTimeout(r, 500)); return { plano: p, situacao: 'ativa', ate: '2027-01-23' }; }`;
const abrir = async ({ plano, paga, tema, calma, w = 1440, h = 900, leve } = {}) => {
  const c = await nav.newContext({ viewport: { width: w, height: h }, ...(calma ? { reducedMotion: 'reduce' } : {}) }), p = await c.newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', (e) => erros.push('erro na página: ' + String(e).slice(0, 200)));
  if (leve) await p.addInitScript(() => { try { localStorage.setItem('trama-leve', 'sempre'); } catch { /* */ } });
  if (paga) await p.route(/\/src\/data\/pagamento\.ts/, (r) => r.fulfill({ contentType: 'text/javascript', body: COBRANCA }));
  await p.goto(base + '/'); await p.locator('.sb-item').first().waitFor(); await espera(700); await p.keyboard.press('Escape'); await espera(300);
  if (tema === 'escuro') { await p.locator('.tpo-tema').click(); await espera(1100); }
  const mudar = (x) => p.evaluate(async (v) => { const m = await import('/src/data/planos.ts'); m.definirAssinatura({ plano: v, situacao: 'ativa' }); m.fecharPlano(); }, x);
  if (plano !== undefined) await mudar(plano);
  const dev = p.locator('dialog.kp-janela[open] .td');
  return { p, mudar, dev, fecha: () => c.close(), foto: async (n) => { if (pasta) await p.screenshot({ path: `${pasta}/${n}.png` }); },
    ir: async (x) => { await p.locator('.sb-item', { hasText: x }).first().click(); await espera(700); },
    some: async () => { await p.keyboard.press('Escape'); await espera(450); ok(await dev.count() === 0, 'Esc fecha o plano'); } };
};
/** Quantos pixels da logo já aparecem agora. */
const acesos = (p) => p.evaluate(() => [...document.querySelectorAll('.td-capa .ld-dev rect')].filter((r) => +getComputedStyle(r).opacity > 0.5).length);

const casos = {
  async livre() {
    const t = await abrir({ tema: 'escuro' }), { p, dev } = t;
    ok(await p.locator('.sb-dev .ld').count() === 1 && await p.locator('.sb .kp-selo').count() === 0, 'a área do tramapify. dev está no menu e nada está trancado');
    const y = async (s) => (await p.locator(s).first().boundingBox()).y; ok(await y('.sb-dev') < await y('.sb-item[aria-label="Frota"]') && await y('.sb-item[aria-label="Pessoas"]') < await y('.sb-dev'), 'a Frota fica dentro da área, depois do menu comum');
    await p.locator('.sb-dev').click(); await dev.waitFor(); const cedo = await acesos(p); await espera(2900); const fim = await acesos(p); ok(cedo < 12 && fim === 40, `o "dev" se escreve pixel por pixel (${cedo} → ${fim})`); await t.foto('livre-plano');
    ok(await p.locator('.td-capa .ld.abre').count() === 0, 'a entrada acaba, e passar o mouse não recomeça a logo');
    const txt = await dev.innerText(); ok(/197,90/.test(txt) && /A cobrança ainda não começou/.test(txt) && /Em construção/.test(txt) && /Vem junto: tudo do plano trama/.test(txt), 'preço, situação, o que está em construção e o que vem junto');
    ok(await dev.locator('.td-grupos li').count() >= 15 && await dev.locator('.td-obra li').count() >= 3, 'a lista inteira'); ok(await dev.locator('.td-grupos .tit').count() === 3, 'cada título tem a marca dele');
    const cabe = await p.evaluate(() => { const c = document.querySelector('.td-corpo'), b = document.querySelector('.td-pe').getBoundingClientRect(); return c.scrollWidth <= c.clientWidth && b.bottom <= innerHeight && [...document.querySelectorAll('.td-lista li')].every((x) => x.scrollWidth <= x.clientWidth + 1); }); ok(cabe, 'nada passa da largura e o preço fica sempre à vista');
    await dev.getByRole('button', { name: 'Preparar os agentes' }).click(); await p.locator('.pr').waitFor(); ok(await dev.count() === 0 && await p.locator('.pr .pr-marca .ld').count() === 1, 'o plano leva para a preparação dos agentes, com a logo'); await espera(2600); await t.foto('livre-preparo');
    await p.keyboard.press('Escape'); await espera(400); await t.fecha();
  },
  async trama() {
    const t = await abrir({ plano: 'trama', leve: true }), { p, dev } = t; const pede = async (onde, fn) => { await fn(); await dev.waitFor({ timeout: 4000 }).catch(() => 0); ok(await dev.count() === 1, `${onde} abre o tramapify. dev`); await t.some(); };
    ok(await p.locator('.sb .kp-selo').count() === 0, 'no plano trama, os Novelos estão abertos');
    await t.ir('Frota'); await espera(500); if (await dev.count()) await t.some(); ok(await p.locator('.fr-pg').isVisible(), 'a Frota abre para ver o que já existe');
    await pede('Novo projeto', () => p.getByRole('button', { name: 'Novo projeto', exact: true }).click()); await t.ir('Ajuda'); await pede('Preparar os agentes, na Ajuda', () => p.getByRole('button', { name: /Preparar os agentes/ }).first().click());
    ok(await p.locator('.pr').count() === 0, 'e a preparação não abre por trás');
    await p.evaluate(async () => { const { useTrama } = await import('/src/data/store.ts'), m = await import('/src/screens/boasvindasLoja.ts'), { novoEstado } = await import('/src/data/boasvindas.ts'), s = useTrama.getState(); useTrama.setState({ spaces: [], people: { [s.me]: s.people[s.me] } }); m.useBoasvindas.setState({ aberto: true, estado: novoEstado() }); }); await espera(700);
    if (await p.locator('[data-caminho=software]').count()) { ok(await p.locator('[data-caminho=software] .ld').count() === 1 && await p.locator('[data-caminho=trabalho] .trama-logo').count() === 1, 'cada caminho mostra de qual plano é'); await t.foto('trama-pergunta'); await pede('Criar software com agentes', () => p.locator('[data-caminho=software]').click()); await p.keyboard.press('Escape'); await espera(400); } else erros.push('a pergunta das boas-vindas não apareceu');
    const ia = await p.evaluate(async () => { const { runTool } = await import('/src/ai/tools.ts'); try { await runTool('propor_tarefa_frota', { tarefas: [{ titulo: 'x', pedido: 'y' }] }); return 'criou'; } catch (e) { return e.message; } }); ok(/tramapify\. dev/.test(ia), 'a IA conta que propor tarefa é do tramapify. dev: ' + ia);
    await p.evaluate(async () => (await import('/src/data/planos.ts')).abrirPlanos()); await p.locator('.kp-planos').waitFor(); await espera(700); await t.foto('trama-escolha');
    const lado = await p.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(), a = b('.kp-plano.principal'), d = b('.kp-plano.td-card'), c = document.querySelector('.kp-janela-corpo'); return { iguais: Math.abs(a.top - d.top) < 2 && Math.abs(a.width - d.width) < 2 && d.left > a.right, rola: c.scrollWidth - c.clientWidth }; }); ok(lado.iguais && lado.rola <= 0, 'os dois planos lado a lado, do mesmo tamanho: ' + JSON.stringify(lado));
    await p.getByRole('button', { name: 'Ver tudo o que inclui' }).click(); await dev.waitFor(); await t.some(); await t.mudar('dev'); await t.ir('Ajuda'); await p.getByRole('button', { name: /Preparar os agentes/ }).first().click(); await p.locator('.pr').waitFor(); ok(await dev.count() === 0, 'com o tramapify. dev, a preparação abre direto'); await t.fecha();
  },
  async assinar() {
    const t = await abrir({ plano: 'trama', paga: true, leve: true }), { p, dev } = t; await p.locator('.sb-dev').click(); await dev.waitFor(); ok(/Renova todo mês/.test(await dev.innerText()), 'com a cobrança ligada, o plano diz como renova');
    await dev.getByRole('button', { name: 'Assinar o tramapify. dev' }).click(); await p.getByText('Conferindo o pagamento').first().waitFor(); await p.getByText('O plano tramapify. dev está ativo.').waitFor(); await espera(1200); await t.foto('assinar-ativo');
    await p.getByRole('button', { name: 'Preparar os agentes', exact: true }).last().click(); await p.locator('.pr').waitFor(); ok(await p.locator('dialog.kp-janela[open]').count() === 0, 'quem assina cai na preparação dos agentes'); await p.keyboard.press('Escape'); await espera(500);
    await t.ir('Ajustes'); await p.getByRole('button', { name: 'Meu plano' }).click(); const meu = p.locator('.kp-meu'); await meu.waitFor(); await espera(300); ok(await meu.locator('.ld').count() === 1 && /197,90/.test(await meu.innerText()) && /Renova em 23 de janeiro/.test(await meu.innerText()), 'Meu plano mostra a logo, o preço e a renovação'); await t.foto('assinar-meu');
    await p.locator('.sb-dev').click(); await dev.waitFor(); ok(/Este é o seu plano/.test(await dev.innerText()), 'e o plano sabe que já é o seu'); await t.fecha();
  },
  async calma() {
    for (const x of [{ calma: true }, { leve: true }]) { const t = await abrir({ ...x, w: 1024, h: 640 }); await t.p.locator('.sb-dev').click(); await t.dev.waitFor(); await espera(150); ok(await acesos(t.p) === 40, 'menos movimento ou modo leve: a logo aparece pronta'); await espera(300); await t.foto(x.leve ? 'calma-leve' : 'calma-menos');
      await t.p.locator('.sb-flip').click({ force: true, timeout: 1500 }).catch(() => 0); await t.some(); await t.p.locator('.sb-flip').click(); await espera(400); ok(await t.p.locator('.sb-dev').count() === 0 && await t.p.locator('.sb-item[aria-label="Frota"]').isVisible(), 'com a barra recolhida a Frota continua lá'); await t.fecha(); }
  },
};
for (const [n, f] of Object.entries(casos)) if (!qual || qual === n) try { await f(); } catch (e) { erros.push(`${n}: ${String(e).split('\n').slice(0, 4).join(' ').slice(0, 300)}`); }
await nav.close(); console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : `plano-dev-tela ${qual ?? ''}: tudo certo`); process.exit(erros.length ? 1 : 0);
