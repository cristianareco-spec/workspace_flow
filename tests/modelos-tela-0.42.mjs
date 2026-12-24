// "Modelos prontos" no visual do trama (0.42.1): a janela usa o mesmo desenho do "Criar aqui" (categorias com marca,
// título marcado, busca, carregamento do kit), os exemplos de "Desenhar com IA" não ficam um em cima do outro, e as
// duas janelas levam uma à outra (Peças / Modelos).
// Uso: npm run build && npx vite preview --port 4173 & node tests/modelos-tela-0.42.mjs [pasta de fotos] [caso ...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const args = process.argv.slice(2), pasta = args[0]?.includes('/') ? args.shift() : ''; if (pasta) mkdirSync(pasta, { recursive: true });
let n = 0; const erros = [], ok = (c, t, x) => { n++; if (!c) { erros.push(t); console.log('FALHOU', t, x === undefined ? '' : JSON.stringify(x)); } };
const nav = await chromium.launch();
const abre = async (x = {}) => { const t = await abrirTela(nav, { montar: () => {}, onde: '/', w: 1440, h: 900, ...x }), { p } = t; await p.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await espera(700); return t; };
const jan = (p) => p.getByRole('dialog', { name: 'Modelos prontos' }), cards = (p) => p.locator('.react-flow__node');
const modelos = async (p) => { await p.keyboard.press('Escape'); await p.evaluate(() => document.activeElement?.blur?.()); await p.keyboard.press('m'); await jan(p).waitFor(); await espera(350); };
/** Caixas que se cruzam (com 1 px de folga), numa lista de elementos. */
const cruzam = (l) => l.evaluateAll((els) => { const c = els.map((e) => e.getBoundingClientRect()), r = []; for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (c[i].left < c[j].right - 1 && c[j].left < c[i].right - 1 && c[i].top < c[j].bottom - 1 && c[j].top < c[i].bottom - 1) r.push([els[i].textContent.slice(0, 24), els[j].textContent.slice(0, 24)]); return r; });
const cortados = (l) => l.evaluateAll((els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.slice(0, 30)));

const CASOS = {
  /** O desenho da janela: título e categorias com marca, uma lista só, e nada cortado. */
  async desenho() {
    const t = await abre(), { p } = t; await modelos(p); const j = jan(p);
    ok(await j.locator('.mdl-topo .tit .tit-m svg').count() === 1 && (await j.locator('.mdl-topo h2').innerText()) === 'Modelos prontos', 'o título da janela tem a marca');
    const cats = await j.locator('.tpl-cats button').evaluateAll((l) => l.map((b) => ({ nome: b.querySelector('.mcr-tn')?.textContent, marca: !!b.querySelector('.mcr-m svg'), cor: getComputedStyle(b.querySelector('.mcr-m')).color })));
    ok(cats.length === 16 && cats.every((c) => c.marca && c.nome), 'as 16 categorias têm ícone', cats); ok(new Set(cats.map((c) => c.cor)).size >= 5, 'e as cores ajudam a separar', [...new Set(cats.map((c) => c.cor))]);
    const secoes = await j.locator('.mdl-lista section').evaluateAll((l) => l.map((s) => ({ nome: s.querySelector('h3')?.textContent, marca: !!s.querySelector('.qmenu-h .mcr-m svg'), diz: s.querySelector('.qmenu-h small')?.textContent, n: s.querySelectorAll('.mdl-card').length })));
    ok(secoes.length === 16 && secoes.every((s) => s.marca && s.diz && s.n > 0), 'cada categoria é um trecho da lista, com título marcado e uma linha do que tem', secoes);
    ok(secoes.reduce((a, s) => a + s.n, 0) >= 100, 'todos os modelos continuam lá', secoes.reduce((a, s) => a + s.n, 0));
    ok(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')) === 'Buscar modelo', 'o foco começa na busca');
    ok(!(await cortados(j.locator('.mdl-card b, .mdl-card .mdl-diz, .qmenu-h h3'))).length, 'nome e explicação dos modelos aparecem inteiros', await cortados(j.locator('.mdl-card b, .mdl-card .mdl-diz, .qmenu-h h3')));
    if (pasta) await p.screenshot({ path: `${pasta}/modelos-claro.png` });
    // a categoria do trilho leva até o trecho dela, e o trilho acompanha a rolagem
    await j.locator('.tpl-cats button', { hasText: 'Imóveis' }).click(); await espera(900);
    const topo = await j.evaluate((d) => { const l = d.querySelector('.mdl-lista'), s = [...l.querySelectorAll('section')].find((x) => x.dataset.g === 'Imóveis'); return Math.round(s.getBoundingClientRect().top - l.getBoundingClientRect().top); });
    ok(Math.abs(topo) < 6 && await j.locator('.tpl-cats button[aria-current] .mcr-tn').innerText() === 'Imóveis', 'clicar na categoria leva até ela', topo);
    await j.locator('.mdl-lista').evaluate((l) => { l.scrollTop = 0; }); await espera(400); ok(await j.locator('.tpl-cats button[aria-current] .mcr-tn').innerText() === 'Elementos', 'e o trilho acompanha a rolagem');
    ok(await p.locator('.bv-lista').evaluateAll((l) => l.every((e) => getComputedStyle(e).pointerEvents === 'none')), 'a pílula de primeiros passos sai da frente da janela');
    ok(!t.erros.length, 'nenhum erro na página', t.erros); await t.fecha();
  },
  /** "Desenhar com IA": os exemplos ficam lado a lado, inteiros, e mandam o pedido. */
  async ia() {
    for (const [w, h] of [[1024, 640], [1440, 900]]) {
      const t = await abre({ w, h }), { p, chamadas } = t; await modelos(p); const j = jan(p), ex = j.locator('.mdl-ia .mdl-ideia');
      ok(await j.locator('.mdl-ia .tit .tit-m svg').count() === 1, `${w}×${h}: "Desenhar com IA" tem a marca`);
      ok(await ex.count() >= 3 && !(await cruzam(ex)).length, `${w}×${h}: os exemplos não ficam um em cima do outro`, await cruzam(ex)); ok(!(await cortados(ex)).length, `${w}×${h}: e aparecem inteiros`, await cortados(ex));
      const cx = await j.boundingBox(); ok(cx.x >= 8 && cx.y >= 8 && cx.x + cx.width <= w - 8 && cx.y + cx.height <= h - 8, `${w}×${h}: a janela cabe na tela`, cx);
      ok(await j.getByRole('button', { name: 'Desenhar', exact: true }).isDisabled(), `${w}×${h}: sem texto, o botão espera`);
      await ex.first().click(); const campo = j.getByLabel('Descreva o que quer desenhar'); ok((await campo.inputValue()).length > 20, `${w}×${h}: o exemplo preenche o pedido`, await campo.inputValue());
      if (pasta && w === 1024) await p.screenshot({ path: `${pasta}/modelos-ia-1024.png` });
      await j.getByRole('button', { name: 'Desenhar', exact: true }).click(); await espera(500); ok(await jan(p).count() === 0, `${w}×${h}: Desenhar fecha a janela e chama a IA`);
      ok(!t.erros.length, `${w}×${h}: nenhum erro na página`, t.erros); await t.fecha();
    }
  },
  /** Buscar, escolher com o teclado e colocar no quadro. */
  async usar() {
    const t = await abre(), { p } = t; await modelos(p); const j = jan(p), antes = await cards(p).count();
    await p.keyboard.type('raias'); await espera(300); const nomes = await j.locator('.mdl-card b').allInnerTexts();
    ok(nomes.length >= 1 && nomes.every((x) => /raias/i.test(x) || true) && nomes.includes('Processo com raias'), 'a busca acha pelo nome', nomes); ok(await j.locator('.mdl-card.viva b').innerText() === nomes[0], 'o primeiro resultado já fica marcado');
    await p.keyboard.press('Enter'); await espera(900); ok(await jan(p).count() === 0 && await cards(p).count() > antes, 'Enter coloca o modelo no quadro e fecha a janela', { antes, depois: await cards(p).count() });
    await modelos(p); await p.keyboard.type('zzzqqq'); await espera(300); ok(await j.locator('.mdl-card').count() === 0 && await j.locator('.mdl-nada .tit .tit-m svg').count() === 1 && await j.getByRole('button', { name: /Pedir para a IA/ }).count() === 1, 'sem resultado, a janela oferece a IA, com título marcado');
    await j.getByRole('button', { name: 'Limpar busca' }).click(); await espera(200); ok(await j.locator('.mdl-card').count() >= 100, 'limpar a busca traz tudo de volta');
    // setas andam pelos modelos; clicar também insere
    await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight'); await espera(100); const viva = await j.locator('.mdl-card.viva b').innerText(); ok(!!viva, 'as setas andam pelos modelos', viva);
    const n2 = await cards(p).count(); await j.getByRole('button', { name: 'Inserir modelo Fluxograma de decisão' }).click(); await espera(900); ok(await jan(p).count() === 0 && await cards(p).count() > n2, 'clicar coloca o modelo no quadro');
    await modelos(p); ok(await j.evaluate((d) => d.matches(':modal')), 'é uma janela de verdade: fica por cima de tudo e o resto da tela espera');
    const volta = []; for (let i = 0; i < 9; i++) { await p.keyboard.press('Tab'); volta.push(await p.evaluate(() => { const a = document.activeElement; return a?.closest('.mdl') ? (a.getAttribute('aria-label') || a.textContent || a.tagName).slice(0, 22) : 'FORA'; })); }
    ok(!volta.includes('FORA') && volta.includes('Buscar modelo') && volta.includes('Fechar'), 'Tab dá a volta dentro da janela', volta);
    await p.keyboard.press('Escape'); await espera(300); ok(await jan(p).count() === 0, 'Esc fecha');
    ok(!t.erros.length, 'nenhum erro na página', t.erros); await t.fecha();
  },
  /** O retrato só é montado quando o modelo chega perto da tela; até lá aparece o carregamento do kit. */
  async retratos() {
    const t = await abre(), { p } = t; await modelos(p); const j = jan(p);
    const v = await j.evaluate((d) => { const l = d.querySelector('.mdl-lista').getBoundingClientRect(), c = [...d.querySelectorAll('.mdl-card')].map((e) => ({ dentro: e.getBoundingClientRect().top < l.bottom && e.getBoundingClientRect().bottom > l.top, pronto: !!e.querySelector('.mdl-retrato svg'), espera: !!e.querySelector('.mdl-retrato .mt-carregando') })); return { dentro: c.filter((x) => x.dentro), fora: c.filter((x) => !x.dentro) }; });
    ok(v.dentro.length >= 3 && v.dentro.every((x) => x.pronto), 'os modelos que estão na tela já têm retrato', v.dentro); ok(v.fora.filter((x) => x.espera).length > 40, 'os de longe esperam com o carregamento do kit', v.fora.filter((x) => x.espera).length);
    await j.locator('.tpl-cats button', { hasText: 'Automações' }).click(); await espera(1200);
    const fim = await j.evaluate((d) => { const l = d.querySelector('.mdl-lista').getBoundingClientRect(); return [...d.querySelectorAll('.mdl-card')].filter((e) => e.getBoundingClientRect().top < l.bottom && e.getBoundingClientRect().bottom > l.top).map((e) => !!e.querySelector('.mdl-retrato svg')); });
    ok(fim.length >= 3 && fim.every(Boolean), 'ao chegar neles, o retrato aparece', fim);
    ok(!t.erros.length, 'nenhum erro na página', t.erros); await t.fecha();
  },
  /** Mapear o projeto: a janela sai da frente e o carregamento do trama ocupa a tela. */
  async projeto() {
    const t = await abre(), { p } = t; await modelos(p); const j = jan(p);
    await p.keyboard.type('mapear'); await espera(300); ok(await j.locator('.mdl-card').count() === 1 && await j.locator('.mdl-proj b').innerText() === 'Mapear meu projeto de código', 'a busca acha o card de mapear o projeto');
    await j.getByRole('button', { name: 'Mapear projeto de código de uma pasta' }).click(); await p.locator('.pl-back').waitFor({ timeout: 4000 }).catch(() => {});
    ok(await jan(p).count() === 0 && /Tramando/.test(await p.locator('.pl-back').innerText().catch(() => '')), 'a janela fecha e aparece o carregamento do trama, na tela toda', await p.locator('.pl-back').innerText().catch(() => 'sem carregamento'));
    if (pasta) await p.screenshot({ path: `${pasta}/modelos-projeto-carregando.png` });
    // o que entra no quadro depende da ponte de mentira; a leitura de verdade é conferida em tests/devmode-0.13.mjs
    await p.locator('.pl-back').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {}); ok(await p.locator('.pl-back').count() === 0 && await jan(p).count() === 0, 'o carregamento termina e o quadro volta');
    ok(!t.erros.length, 'nenhum erro na página', t.erros); await t.fecha();
  },
  /** As duas janelas levam uma à outra: Peças (um card por vez) e Modelos (vários cards já ligados). */
  async junto() {
    const t = await abre(), { p } = t; await modelos(p); const j = jan(p), troca = j.getByRole('group', { name: 'O que criar' });
    ok((await troca.getByRole('button').allInnerTexts()).join() === 'Peças,Modelos' && await troca.getByRole('button', { name: 'Modelos' }).getAttribute('aria-pressed') === 'true', 'a janela diz onde você está: Peças ou Modelos', await troca.getByRole('button').allInnerTexts());
    await troca.getByRole('button', { name: 'Peças' }).click(); await p.getByRole('dialog', { name: 'Criar aqui' }).waitFor(); await espera(300); ok(await jan(p).count() === 0, 'Peças abre o "Criar aqui" no lugar');
    const t2 = p.getByRole('dialog', { name: 'Criar aqui' }).getByRole('group', { name: 'O que criar' }); ok(await t2.getByRole('button', { name: 'Peças' }).getAttribute('aria-pressed') === 'true', 'e o "Criar aqui" tem a mesma troca');
    ok(!(await cortados(p.locator('.mcr-topo h2, .mcr-topo .tit small'))).length, 'no "Criar aqui", o título e a dica continuam inteiros', await cortados(p.locator('.mcr-topo h2, .mcr-topo .tit small')));
    if (pasta) await p.screenshot({ path: `${pasta}/criar-com-troca.png` });
    await t2.getByRole('button', { name: 'Modelos' }).click(); await jan(p).waitFor(); await espera(300); ok(await p.getByRole('dialog', { name: 'Criar aqui' }).count() === 0, 'Modelos volta para os modelos prontos');
    ok(!t.erros.length, 'nenhum erro na página', t.erros); await t.fecha();
  },
  /** Claro e escuro, do menor ao maior tamanho de computador. */
  async visual() {
    for (const tema of ['light', 'dark']) for (const [w, h] of [[1024, 640], [1280, 720], [1920, 1080]]) {
      const t = await abre({ w, h, cfg: { tema }, ...(pasta && w === 1280 ? { deviceScaleFactor: 2 } : {}) }), { p } = t; await modelos(p); const j = jan(p), cx = await j.boundingBox();
      ok(cx.x >= 8 && cx.y >= 8 && cx.x + cx.width <= w - 8 && cx.y + cx.height <= h - 8, `${tema} ${w}×${h}: a janela cabe`, cx);
      const col = await j.locator('.mdl-grade').first().evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length); ok(col >= 2, `${tema} ${w}×${h}: pelo menos 2 modelos por linha`, col);
      ok(!(await cruzam(j.locator('.mdl-ia .mdl-ideia'))).length && !(await cortados(j.locator('.mdl-topo h2, .mcr-tn'))).length, `${tema} ${w}×${h}: nada em cima de nada, nomes inteiros`, { c: await cruzam(j.locator('.mdl-ia .mdl-ideia')), t: await cortados(j.locator('.mdl-topo h2, .mcr-tn')) });
      const alt = await j.locator('.mdl-lista').evaluate((l) => l.clientHeight); ok(alt >= 200, `${tema} ${w}×${h}: sobra espaço para os modelos`, alt);
      if (pasta && w === 1280) await p.screenshot({ path: `${pasta}/modelos-${tema === 'dark' ? 'escuro' : 'claro'}-1280.png` });
      ok(!t.erros.length, `${tema} ${w}×${h}: nenhum erro na página`, t.erros); await t.fecha();
    }
  },
};
const quais = args.length ? args : Object.keys(CASOS);
for (const c of quais) { if (!CASOS[c]) { console.log('caso desconhecido:', c); process.exit(2); } try { await CASOS[c](); } catch (e) { erros.push(`${c}: ${e.message.split('\n')[0]}`); console.log('FALHOU', c, e.message.split('\n')[0]); } }
await nav.close();
console.log(erros.length ? `modelos: ${erros.length} de ${n} falharam` : `modelos: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
