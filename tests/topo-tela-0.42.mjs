// 0.42.1: o que acompanha a pessoa mora no alto de toda tela (pedido do dono).
// - A barra lateral perde o bloco "Atalhos": IA, conversas, comentários, sino e tema sobem para o cabeçalho.
// - O sino tem mais presença, toca quando chega novidade e abre a central embaixo dele.
// - A lua vira sol no mesmo desenho, e o tema troca varrendo a tela (escuro: esquerda para a direita; claro: volta).
// - A janela da IA usa a letra do design system e o ícone real de quem responde.
// Uso: npm run build && npx vite preview --port 4173 --strictPort &  node tests/topo-tela-0.42.mjs [casos...] [--fotos pasta]
//   casos: barra telas sino tema ia outros quadro (sem nenhum, roda todos)
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');

const args = process.argv.slice(2), iF = args.indexOf('--fotos'), pasta = iF >= 0 ? args[iF + 1] : null;
const casos = args.filter((a, i) => !a.startsWith('--') && (iF < 0 || i !== iF + 1));
const roda = (c) => !casos.length || casos.includes(c);
const erros = []; let feitas = 0;
const ok = (c, m) => { feitas++; if (!c) erros.push(m); };
// Nomes: as classes do grupo do alto são só dele. Já aconteceu de ".tp" ser também o painel do Editor de telas, e uma folha estragar a outra.
{
  const fs = await import('node:fs'), path = await import('node:path'), raiz = new URL('../src/', import.meta.url).pathname;
  const folhas = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? folhas(path.join(d, e.name)) : e.name.endsWith('.css') ? [path.join(d, e.name)] : []);
  const classes = (t) => new Set([...t.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.([a-zA-Z][\w-]*)(?=[^{}]*\{)/g)].map((m) => m[1]));
  const minhas = classes(fs.readFileSync(path.join(raiz, 'styles/topo.css'), 'utf8'));
  const DO_APP = new Set(['btn', 'i', 'p', 'on', 'ic', 'row', 'seg', 'field', 'busca', 'busca-tecla', 'page-hd', 'pg-tit', 'tit-m', 'cv-header', 'leve', 'toca', 'tem', 'sol', 'ct-sino', 'ct-sino-i', 'ct-sino-n', 'ct-sino-onda']); // o que a folha usa de propósito do resto do app
  ok([...minhas].every((m) => DO_APP.has(m) || m.startsWith('tpo')), 'topo.css devia usar só classes "tpo…" ou as conhecidas do app: ' + [...minhas].filter((m) => !DO_APP.has(m) && !m.startsWith('tpo')));
  for (const f of folhas(raiz)) { if (f.endsWith('topo.css')) continue; const c = classes(fs.readFileSync(f, 'utf8')); for (const m of minhas) ok(!(m.startsWith('tpo') && c.has(m)), `a classe ".${m}" do grupo do alto também existe em ${path.basename(f)}: uma estraga a outra`); }
}
const nav = await chromium.launch();
const montar = (F) => { F.lista = [F.tarefa('t1', { titulo: 'Relatório de vendas' })]; };
const foto = async (p, nome, opts = {}) => { if (pasta) { await espera(350); await p.screenshot({ path: `${pasta}/${nome}.png`, ...opts }); } };
const ROTAS = [['/', 'Espaços'], ['/trilhas', 'Trilhas'], ['/materiais', 'Materiais'], ['/novelos', 'Novelos'], ['/pessoas', 'Pessoas e equipe'], ['/frota', 'Frota'], ['/ajuda', 'Guia de uso'], ['/ajustes', 'Ajustes']];
// `nome`: o título da tela que vem. Sem esperar por ele, numa máquina lenta a conta era feita com a tela anterior: a dos Novelos desenha em 3D, e segura a troca.
const ir = async (p, rota, nome) => { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, rota); if (nome) await p.locator('.page-hd h1').getByText(nome, { exact: true }).waitFor({ timeout: 15_000 }).catch(() => {}); await p.locator('.page-hd .tpo').waitFor(); await espera(450); };
/** Sumiu da tela (a saída é animada: espera até 2,5 s). */
const sumiu = (alvo) => alvo.waitFor({ state: 'detached', timeout: 2500 }).then(() => true, () => false);
const NOMES = [/^Conversar com a IA$/, /^Conversas \(WhatsApp, Slack…\)/, /^Comentários desta tela/, /^Notificações/, /^Tema (claro|escuro)$/];

/** O cabeçalho medido: nada passa da beira, nada fica em cima de nada, e o grupo do alto está inteiro. */
const medir = (p) => p.evaluate(() => {
  const h = document.querySelector('.page-hd'), r = h.getBoundingClientRect(), cs = getComputedStyle(h), dentro = r.right - parseFloat(cs.paddingRight);
  const cx = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
  const tit = cx(h.querySelector('.pg-tit')), h1 = h.querySelector('h1'), row = h.querySelector(':scope > .row'), tpo = h.querySelector('.tpo');
  const itens = [...row.children].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ c: String(e.className).slice(0, 40), ...cx(e) }));
  const botoes = [...h.querySelectorAll('button, a.btn')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ n: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24), ...cx(e) }));
  const campos = [...row.querySelectorAll('button, a.btn, input, label, .seg')].filter((e) => !e.closest('.tpo') && e.getBoundingClientRect().width > 0).map((e) => ({ n: e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.textContent.trim().slice(0, 24) || e.className, ...cx(e) }));
  return { topo: r.top, fundo: r.bottom, dentro, tit, h1: [h1.scrollWidth, h1.clientWidth], itens, botoes, campos, sobra: h.scrollWidth - h.clientWidth, tpo: tpo ? { ...cx(tpo), nomes: [...tpo.children].map((e) => e.getAttribute('aria-label')), tam: [...tpo.children].map((e) => [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]) } : null };
});
const conferir = (m, onde) => {
  ok(!!m.tpo, `${onde}: sem o grupo do alto`); if (!m.tpo) return;
  ok(m.tpo.nomes.length === 5 && NOMES.every((re, i) => re.test(m.tpo.nomes[i] ?? '')), `${onde}: os botões do alto não são IA, conversas, comentários, sino e tema, nesta ordem: ${JSON.stringify(m.tpo.nomes)}`);
  ok(m.tpo.r <= m.dentro + 0.6, `${onde}: o grupo do alto passa da beira (${m.tpo.r.toFixed(1)} > ${m.dentro.toFixed(1)})`);
  ok(m.sobra <= 0, `${onde}: o cabeçalho transborda ${m.sobra}px`);
  ok(m.h1[0] <= m.h1[1] + 1, `${onde}: o título da tela ficou cortado`);
  const u = m.itens.at(-1); ok(Math.abs(u.r - m.tpo.r) < 1, `${onde}: o grupo do alto não é o último à direita`);
  ok(m.itens[0].l >= m.tit.r - 0.6, `${onde}: os botões entram em cima do título (${m.itens[0].l.toFixed(1)} < ${m.tit.r.toFixed(1)})`);
  for (let i = 1; i < m.itens.length; i++) ok(m.itens[i].l >= m.itens[i - 1].r - 0.6, `${onde}: "${m.itens[i].c}" está em cima de "${m.itens[i - 1].c}"`);
  for (const b of m.botoes) { ok(b.w >= 26 && b.h >= 26, `${onde}: o botão "${b.n}" ficou espremido (${b.w.toFixed(0)}x${b.h.toFixed(0)})`); ok(b.t >= m.topo - 0.6 && b.b <= m.fundo + 0.6 && b.r <= m.dentro + 0.6, `${onde}: o botão "${b.n}" sai do cabeçalho`); }
  // o que é da tela (botões e campos, também os de dentro de um formulário) não entra no grupo do alto, nem no título
  for (const c of m.campos) ok(c.r <= m.tpo.l - 3 && c.l >= m.tit.r - 0.6, `${onde}: "${c.n}" encosta no grupo do alto ou no título (${c.l.toFixed(1)} a ${c.r.toFixed(1)}; título até ${m.tit.r.toFixed(1)}, grupo desde ${m.tpo.l.toFixed(1)})`);
  ok(m.tpo.tam[3][0] >= 34 && m.tpo.tam[3][0] === m.tpo.tam[3][1] && m.tpo.tam[0][0] >= 32 && m.tpo.tam[3][0] === m.tpo.tam[0][0] + 2 && [0, 1, 2, 4].every((i) => m.tpo.tam[i][0] === m.tpo.tam[0][0]), `${onde}: o sino devia ser 2px maior que os vizinhos, todos inteiros (${JSON.stringify(m.tpo.tam)})`);
};

// ------------------------------------------------------------------ barra lateral
if (roda('barra')) {
  const { p, erros: e, fecha } = await abrirTela(nav, { montar, onde: '/' });
  const barra = p.locator('nav.sb');
  const secoes = await barra.locator('.sb-sec').allInnerTexts();
  ok(!secoes.includes('ATALHOS'), 'a barra lateral ainda tem o bloco ATALHOS');
  for (const n of ['Conversar com a IA', 'Conversas (WhatsApp, Slack…)', 'Notificações', 'Comentários desta tela']) ok(await barra.getByText(n, { exact: true }).count() === 0, `"${n}" ainda está na barra lateral`);
  ok(await barra.locator('.sb-tema').count() === 0 && await barra.getByRole('button', { name: /^Tema (claro|escuro)$/ }).count() === 0, 'o botão de tema ainda está no pé da barra lateral');
  const itens = await barra.locator('.sb-item').allInnerTexts(), limpo = itens.map((t) => t.split('\n')[0].trim());
  ok(limpo.indexOf('Integrações') > limpo.indexOf('Frota') && limpo.indexOf('Integrações') === limpo.indexOf('Ajuda') - 1, `Integrações devia abrir o bloco de baixo, antes da Ajuda: ${JSON.stringify(limpo)}`);
  ok(secoes.at(-1) === 'OUTROS', `o bloco de baixo devia ser OUTROS: ${JSON.stringify(secoes)}`);
  await barra.locator('.sb-item', { hasText: 'Integrações' }).click(); await espera(600);
  ok(await p.getByRole('dialog').filter({ hasText: /Integra|ferramenta/i }).count() > 0 || await p.locator('.itg, .int-modal, [aria-label*="ntegra"]').count() > 0, 'Integrações, na barra lateral, não abriu a janela de integrações');
  await p.keyboard.press('Escape'); await espera(300);
  // barra recolhida: os de baixo continuam, com dica
  await barra.locator('.sb-flip').click(); await espera(700);
  ok(await barra.locator('.sb-item').count() === limpo.length, 'recolher a barra mudou a lista de itens');
  await foto(p, 'barra-recolhida');
  ok(!e.length, 'barra: ' + e.join(' | ')); await fecha();
}

// ------------------------------------------------------------------ todas as telas, em todos os tamanhos
if (roda('telas')) {
  for (const [recolhida, rotulo] of [[false, 'barra larga'], [true, 'barra recolhida']]) {
    const { p, erros: e, fecha } = await abrirTela(nav, { montar, onde: '/', ls: recolhida ? { 'trama.barra': '0' } : {} });
    for (const [w, h] of [[1024, 640], [1280, 720], [1440, 900], [1920, 1080]]) {
      await p.setViewportSize({ width: w, height: h });
      for (const janela of w <= 1280 ? [0, 138] : [0]) { // 138px: o espaço dos três botões da janela no Windows
        await p.evaluate((px) => { const s = document.documentElement.style; s.setProperty('--wco-r', px + 'px'); s.setProperty('--janela-dir', px + 'px'); }, janela);
        for (const [rota, nome] of ROTAS) {
          await ir(p, rota, nome);
          const m = await medir(p), onde = `${nome} ${w}x${h}, ${rotulo}${janela ? ', com os botões da janela' : ''}`;
          ok((await p.locator('.page-hd h1').innerText()).trim() === nome, `${onde}: o título da tela devia ser "${nome}"`);
          conferir(m, onde);
          if (rota === '/' && w === 1024 && janela) { // buscando na janela mais estreita: o campo cresce e nada transborda
            await p.getByLabel('Buscar espaços').focus(); await espera(250);
            const b = await medir(p), campo = await p.locator('.page-hd .busca').boundingBox();
            ok(campo.width >= 150 && b.sobra <= 0 && b.tpo.r <= b.dentro + 0.6 && b.itens[0].l >= b.tit.r - 0.6, `${onde}: buscando, o campo devia crescer sem transbordar (campo ${campo.width.toFixed(0)}px, grupo em ${b.tpo.r.toFixed(1)} de ${b.dentro.toFixed(1)})`);
            if (pasta && !recolhida) await foto(p, 'topo-espacos-1024-buscando', { clip: { x: 0, y: 0, width: w, height: 120 } });
            await p.locator('.page-hd h1').click(); await espera(200);
          }
          if (pasta && !recolhida && ((w === 1024 && janela) || (w === 1440))) await foto(p, `topo-${nome.split(' ')[0].toLowerCase()}-${w}${janela ? '-janela' : ''}`, { clip: { x: 0, y: 0, width: w, height: 120 } });
        }
      }
    }
    ok(!e.length, `telas (${rotulo}): ` + e.join(' | ')); await fecha();
  }
}

// ------------------------------------------------------------------ o sino
if (roda('sino')) {
  const { p, erros: e, fecha, muda } = await abrirTela(nav, { montar, onde: '/' });
  const sino = p.locator('.page-hd [data-central-sino]'), painel = p.locator('.ct-painel');
  ok(await sino.count() === 1, 'o sino não está no cabeçalho');
  const visual = await sino.evaluate((b) => { const c = getComputedStyle(b); return { borda: c.borderTopWidth, cor: c.borderTopColor, sombra: c.boxShadow, fundo: c.backgroundColor }; });
  ok(visual.borda === '1px' && !/rgba\(0, 0, 0, 0\)|transparent/.test(visual.cor) && visual.sombra !== 'none' && !/rgba\(0, 0, 0, 0\)/.test(visual.fundo), `o sino devia ter borda, fundo e sombra próprios: ${JSON.stringify(visual)}`);
  ok(await sino.locator('.ct-sino-n').count() === 0 && !(await sino.getAttribute('class')).includes('tem'), 'sem novidade, o sino não mostra número');
  ok(await sino.locator('.ct-sino-i.toca').count() === 0, 'sem novidade, o sino não toca');
  // chega novidade: uma tarefa da Frota pede permissão enquanto a pessoa está em outra tela
  await muda((F) => { F.lista[0].permissao = F.pedido('q1', 'rm -rf build'); F.lista[0].antes = 'trabalhando'; F.lista[0].atividade = 'permissao'; });
  await espera(500);
  ok((await sino.locator('.ct-sino-n').innerText().catch(() => '')) === '1', 'chegou novidade e o sino não mostrou "1"');
  ok((await sino.getAttribute('class')).includes('tem'), 'com novidade, o sino não muda de cor');
  ok(await sino.locator('.ct-sino-i.toca').count() === 1 && await sino.locator('.ct-sino-onda').count() === 1, 'chegou novidade e o sino não tocou');
  ok(/Notificações, 1 nova/.test(await sino.getAttribute('aria-label')), 'o nome do sino para leitor de tela não diz quantas novidades: ' + await sino.getAttribute('aria-label'));
  await foto(p, 'sino-com-novidade', { clip: { x: 900, y: 0, width: 540, height: 110 } });
  // trocar de tela não faz tocar de novo
  await ir(p, '/trilhas');
  ok(await p.locator('.page-hd .ct-sino-i.toca').count() === 0 && (await p.locator('.page-hd .ct-sino-n').innerText().catch(() => '')) === '1', 'trocar de tela fez o sino tocar de novo (ou perdeu o número)');
  // abre embaixo do sino
  const s2 = p.locator('.page-hd [data-central-sino]');
  await s2.click(); await painel.waitFor(); await espera(450);
  const [bs, bp] = [await s2.boundingBox(), await painel.boundingBox()];
  ok(bp.y >= bs.y + bs.height + 4 && bp.y <= bs.y + bs.height + 20, `a central devia abrir logo embaixo do sino (sino até ${bs.y + bs.height}, central em ${bp.y})`);
  ok(Math.abs((bp.x + bp.width) - (bs.x + bs.width)) <= 8, `a central devia alinhar pela direita do sino (${bp.x + bp.width} x ${bs.x + bs.width})`);
  ok(bp.x >= 0 && bp.x + bp.width <= 1440 && bp.y + bp.height <= 900, 'a central sai da tela');
  ok(await s2.getAttribute('aria-pressed') === 'true', 'com a central aberta, o sino não fica marcado');
  ok(/Relatório de vendas/.test(await painel.innerText()), 'a central não mostra o pedido da Frota: ' + (await painel.innerText()).slice(0, 120));
  await foto(p, 'sino-central-aberta');
  ok(await p.locator('.page-hd .ct-sino-n').count() === 0, 'abrir a central devia zerar o número do sino'); // a pergunta pendente continua contando? não: foi vista
  await p.keyboard.press('Escape');
  ok(await sumiu(painel), 'Esc não fechou a central');
  await s2.click(); await painel.waitFor(); await espera(300); await s2.click();
  ok(await sumiu(painel) && await s2.getAttribute('aria-pressed') === 'false', 'clicar no sino de novo não fechou a central');
  // janela estreita com os botões do Windows: a central continua inteira na tela, embaixo do sino
  await p.setViewportSize({ width: 1024, height: 640 });
  await p.evaluate(() => { const s = document.documentElement.style; s.setProperty('--wco-r', '138px'); s.setProperty('--janela-dir', '138px'); });
  await espera(300); await s2.click(); await painel.waitFor(); await espera(450);
  const [cs, cp] = [await s2.boundingBox(), await painel.boundingBox()];
  ok(cp.x >= 0 && cp.x + cp.width <= 1024 && cp.y + cp.height <= 640 && cp.y >= cs.y + cs.height, `1024x640: a central sai da tela ou sobe no sino (${JSON.stringify(cp)})`);
  ok(Math.abs((cp.x + cp.width) - (cs.x + cs.width)) <= 8, '1024x640: a central não alinha com o sino');
  await foto(p, 'sino-central-1024');
  ok(!e.length, 'sino: ' + e.join(' | ')); await fecha();
}

// ------------------------------------------------------------------ o tema
if (roda('tema')) {
  const { p, erros: e, fecha } = await abrirTela(nav, { montar, onde: '/' });
  const bt = p.locator('.page-hd .tpo-tema'), raiz = () => p.evaluate(() => ({ tema: document.documentElement.dataset.theme, vai: document.documentElement.dataset.temaVai ?? null, anim: document.getAnimations().map((a) => a.animationName ?? '').filter(Boolean) }));
  const astro = () => p.evaluate(() => { const a = document.querySelector('.page-hd .tpo-astro'), c = (s) => getComputedStyle(a.querySelector(s)); return { sol: a.classList.contains('sol'), raios: c('.tpo-raios').opacity, corpo: c('.tpo-corpo').transform, mordida: c('.tpo-mordida').transform }; });
  ok((await raiz()).tema === 'light' && await bt.getAttribute('aria-label') === 'Tema escuro', 'no tema claro, o botão devia chamar "Tema escuro"');
  const lua = await astro();
  ok(!lua.sol && lua.raios === '0' && /none|matrix\(1, 0, 0, 1, 0, 0\)/.test(lua.corpo), `no tema claro o desenho devia ser a lua: ${JSON.stringify(lua)}`);
  await foto(p, 'tema-lua', { clip: { x: 1340, y: 10, width: 100, height: 52 } });
  // claro -> escuro: varre da esquerda para a direita
  await bt.click();
  const indo = await raiz();
  ok(indo.vai === 'dir', `ao escurecer, a tela devia varrer da esquerda para a direita (data-tema-vai="${indo.vai}")`);
  await espera(120);
  const meio = await raiz(), meioAstro = await astro();
  ok(meio.anim.includes('tema-varre-dir'), `a varredura não está rodando: ${JSON.stringify(meio.anim)}`);
  ok(meio.tema === 'dark', 'no meio da varredura o tema novo já devia valer por baixo');
  ok(meioAstro.sol && meioAstro.corpo !== lua.corpo && !/matrix\(0\.5, /.test(meioAstro.corpo), `no meio da varredura a lua devia estar virando sol (nem lua, nem sol pronto): ${JSON.stringify(meioAstro)}`);
  if (pasta) for (const [i, ms] of [[1, 0], [2, 130], [3, 150]]) { await espera(ms); await p.screenshot({ path: `${pasta}/tema-varrendo-${i}.png` }); }
  await espera(1100);
  const escuro = await raiz(), sol = await astro();
  ok(escuro.tema === 'dark' && escuro.vai === null && !escuro.anim.some((a) => a.startsWith('tema-varre')), `depois da varredura: tema escuro e marca retirada (${JSON.stringify(escuro)})`);
  ok(sol.sol && sol.raios === '1' && /matrix\(0\.5, 0, 0, 0\.5/.test(sol.corpo) && /matrix\(1, 0, 0, 1, 10, -10\)/.test(sol.mordida), `no tema escuro o desenho devia ser o sol: ${JSON.stringify(sol)}`);
  ok(await bt.getAttribute('aria-label') === 'Tema claro', 'no tema escuro, o botão devia chamar "Tema claro"');
  ok(await p.evaluate(() => localStorage.getItem('trama-tema')) === 'dark', 'o tema escolhido não ficou guardado');
  await foto(p, 'tema-sol', { clip: { x: 1340, y: 10, width: 100, height: 52 } });
  await foto(p, 'topo-escuro', { clip: { x: 0, y: 0, width: 1440, height: 120 } });
  // escuro -> claro: volta da direita para a esquerda
  await bt.click();
  ok((await raiz()).vai === 'esq', 'ao clarear, a tela devia varrer da direita para a esquerda');
  await espera(120); ok((await raiz()).anim.includes('tema-varre-esq'), 'a varredura de volta não está rodando');
  await espera(1100);
  const volta = await raiz(), lua2 = await astro();
  ok(volta.tema === 'light' && volta.vai === null && !lua2.sol && lua2.raios === '0', `de volta ao claro: ${JSON.stringify({ volta, lua2 })}`);
  // dois cliques seguidos não deixam a tela presa numa varredura
  await bt.click(); await espera(60); await bt.click({ force: true }).catch(() => {}); await espera(1600);
  const dois = await raiz();
  ok(dois.vai === null && !dois.anim.some((a) => a.startsWith('tema-varre')) && (dois.tema === 'light' || dois.tema === 'dark'), `dois cliques seguidos deixaram a varredura presa: ${JSON.stringify(dois)}`);
  ok(await bt.getAttribute('aria-label') === (dois.tema === 'dark' ? 'Tema claro' : 'Tema escuro'), 'depois de dois cliques, o botão não bate com o tema');
  // pelo teclado
  const antes = (await raiz()).tema; await bt.focus(); await p.keyboard.press('Enter'); await espera(1300);
  ok((await raiz()).tema !== antes, 'Enter no botão do tema não trocou o tema');
  ok(!e.length, 'tema: ' + e.join(' | ')); await fecha();

  // quem pediu menos movimento: troca direto, sem varrer
  const q = await abrirTela(nav, { montar, onde: '/', reducedMotion: 'reduce' });
  const bq = q.p.locator('.page-hd .tpo-tema');
  await bq.click();
  const direto = await q.p.evaluate(() => ({ tema: document.documentElement.dataset.theme, vai: document.documentElement.dataset.temaVai ?? null, anim: document.getAnimations().map((a) => a.animationName ?? '').filter((n) => n.startsWith('tema-varre')), raios: getComputedStyle(document.querySelector('.page-hd .tpo-raios')).opacity }));
  ok(direto.tema === 'dark' && direto.vai === null && !direto.anim.length && direto.raios === '1', `com movimento reduzido, o tema devia trocar direto: ${JSON.stringify(direto)}`);
  ok(!q.erros.length, 'tema (movimento reduzido): ' + q.erros.join(' | ')); await q.fecha();
}

// ------------------------------------------------------------------ a janela da IA
if (roda('ia')) {
  const { p, erros: e, fecha } = await abrirTela(nav, { montar, onde: '/' });
  const bia = p.locator('.page-hd .tpo-ia'), janela = p.locator('.chat-dock');
  await bia.click(); await janela.waitFor(); await espera(700);
  ok(await bia.getAttribute('aria-pressed') === 'true', 'com a janela da IA aberta, o botão do alto não fica marcado');
  const t = await janela.evaluate((j) => {
    const h = j.querySelector('.chat-empty h2'), c = h && getComputedStyle(h), sub = getComputedStyle(j.querySelector('.chat-sub')), par = getComputedStyle(j.querySelector('.chat-empty p'));
    return { titulo: h?.textContent, tam: c?.fontSize, fam: c?.fontFamily, marca: !!j.querySelector('.chat-empty .tit.t-ia.g .tit-m svg'), dica: j.querySelector('.chat-empty .tit small')?.textContent, velho: j.querySelectorAll('.chat-hello').length,
      sub: { fam: sub.fontFamily, caixa: sub.textTransform, tam: sub.fontSize }, par: par.fontSize, maior: Math.max(...[...j.querySelectorAll('*')].map((x) => parseFloat(getComputedStyle(x).fontSize) || 0)) };
  });
  ok(t.titulo === 'Do que você precisa?' && t.tam === '18px' && /Inter/i.test(t.fam) && !/serif/i.test(t.fam.split(',')[0]), `o título da janela da IA devia ser o do design system, 18px na letra do app: ${JSON.stringify(t)}`);
  ok(t.marca && !!t.dica && t.velho === 0, 'o título da janela da IA devia ter a marca coral e a linha de apoio (e nada da letra antiga)');
  ok(t.maior <= 18.5, `nada na janela da IA devia passar de 18px (achou ${t.maior}px)`);
  ok(!/mono/i.test(t.sub.fam.split(',')[0]) && t.sub.caixa === 'none' && t.sub.tam === '12px', `a linha embaixo do nome da IA devia usar a letra normal: ${JSON.stringify(t.sub)}`);
  // ícone real de quem responde
  const marca = janela.locator('.chat-hd .chat-mark');
  ok(await marca.locator('.ic-agente[data-agente="claude"]').count() === 1 && (await marca.getAttribute('class')).includes('real'), 'o cabeçalho da janela devia mostrar o ícone real do Claude');
  ok(await janela.locator('.chat-sug').count() >= 3 && await janela.locator('.chat-sug > svg').count() === await janela.locator('.chat-sug').count(), 'cada sugestão devia ter um ícone');
  const quem = janela.getByRole('button', { name: 'Qual IA responde' });
  ok(await quem.locator('.ic-agente').count() === 1, 'a escolha de quem responde devia mostrar o ícone da IA');
  await foto(p, 'ia-janela');
  await quem.click(); const menu = p.locator('.sel-menu[role="listbox"]'); await menu.waitFor(); await espera(250);
  const ops = await menu.locator('[role="option"]').evaluateAll((l) => l.map((o) => ({ t: o.textContent.trim(), ic: o.querySelector('.ic-agente')?.getAttribute('data-agente') ?? null })));
  ok(ops.length === 3 && ops.every((o) => o.ic) && ops[0].ic === 'claude' && ops[2].ic === 'codex', `cada opção de "Qual IA responde" devia ter o ícone real: ${JSON.stringify(ops)}`);
  await foto(p, 'ia-quem-responde');
  await menu.locator('[role="option"]', { hasText: 'ChatGPT (minha conta)' }).click(); await espera(400);
  ok(await marca.locator('.ic-agente[data-agente="codex"]').count() === 1 && (await janela.locator('.chat-title').innerText()) === 'ChatGPT (minha conta)', 'trocar para o ChatGPT devia trocar o ícone e o nome do cabeçalho');
  // enquanto trabalha, o ícone se mexe
  await p.evaluate(() => { window.trama.agents.run = (r) => { window.__f.reg('agents.run', r.agent, r.prompt); return new Promise((ok) => setTimeout(() => ok({ text: 'Pronto.' }), 1500)); }; });
  await janela.locator('textarea').fill('Resuma o andamento'); await p.keyboard.press('Enter'); await espera(500);
  const vivo = await marca.evaluate((m) => ({ c: m.className, a: getComputedStyle(m.firstElementChild).animationName }));
  ok(vivo.c.includes('vivo') && vivo.a === 'chat-vivo', `enquanto a IA trabalha, o ícone dela devia se mexer: ${JSON.stringify(vivo)}`);
  await foto(p, 'ia-trabalhando');
  await espera(1800);
  ok(!(await marca.getAttribute('class')).includes('vivo'), 'terminou de responder e o ícone continuou se mexendo');
  // fecha pelo botão do alto e pelo atalho
  await bia.click(); ok(await sumiu(janela), 'o botão do alto não fechou a janela da IA');
  await p.keyboard.press('Control+j'); await janela.waitFor(); await espera(300); await p.keyboard.press('Control+j'); ok(await sumiu(janela), 'Ctrl+J não abre e fecha a janela da IA');
  ok(!e.length, 'ia: ' + e.join(' | ')); await fecha();

  // sem IA ligada: o aviso usa o mesmo título
  const s = await abrirTela(nav, { montar, onde: '/', cfg: { semIA: true } });
  await s.p.locator('.page-hd .tpo-ia').click(); await s.p.locator('.chat-dock').waitFor(); await espera(600);
  const sem = await s.p.locator('.chat-dock').evaluate((j) => ({ t: j.querySelector('.chat-empty h2')?.textContent, tam: j.querySelector('.chat-empty h2') && getComputedStyle(j.querySelector('.chat-empty h2')).fontSize, tom: !!j.querySelector('.chat-empty .tit.t-atencao'), marca: j.querySelector('.chat-hd .chat-mark').className }));
  ok(sem.t === 'Conecte uma IA' && sem.tam === '18px' && sem.tom && !sem.marca.includes('real'), `sem IA ligada: ${JSON.stringify(sem)}`);
  await foto(s.p, 'ia-sem-ia');
  ok(!s.erros.length, 'ia (sem IA): ' + s.erros.join(' | ')); await s.fecha();
}

// ------------------------------------------------------------------ conversas, comentários, dicas e teclado
if (roda('outros')) {
  const { p, erros: e, fecha } = await abrirTela(nav, { montar, onde: '/trilhas' });
  const tpo = p.locator('.page-hd .tpo'), bc = tpo.getByRole('button', { name: /^Conversas/ }), bm = tpo.getByRole('button', { name: /^Comentários desta tela/ });
  await bc.click(); await espera(700);
  ok(await p.locator('.cv-com.on').count() === 1 && await bc.getAttribute('aria-pressed') === 'true', 'o botão do alto não abriu as Conversas');
  await foto(p, 'conversas-pelo-topo');
  await bc.click(); ok(await sumiu(p.locator('.cv-com.on')) && await bc.getAttribute('aria-pressed') === 'false', 'o botão do alto não fechou as Conversas'); // o painel fica montado (as conversas continuam ligadas), só perde o "on"
  await bm.click(); const cm = p.locator('.cm-painel.pagina'); await cm.waitFor(); await espera(400);
  ok(/Trilhas/.test(await cm.innerText()) && await bm.getAttribute('aria-pressed') === 'true', 'os comentários da tela não abriram pelo botão do alto');
  const [bb, bcm] = [await bm.boundingBox(), await cm.boundingBox()];
  ok(bcm.x + bcm.width <= 1440 && bcm.y >= 0, 'o painel de comentários sai da tela');
  await foto(p, 'comentarios-pelo-topo');
  // escrever um comentário faz o número aparecer no botão
  await cm.locator('textarea, [contenteditable="true"]').first().fill('Rever a ordem das trilhas'); await p.keyboard.press('Control+Enter'); await espera(500);
  if (await tpo.locator('[data-cm-gatilho] .tpo-n').count() === 0) { await cm.getByRole('button', { name: /Comentar|Enviar/ }).first().click().catch(() => {}); await espera(500); }
  ok((await tpo.locator('[data-cm-gatilho] .tpo-n').innerText().catch(() => '')) === '1', 'um comentário aberto devia aparecer como "1" no botão do alto');
  await bm.click(); ok(await sumiu(cm) && bb.width === 34, 'o botão do alto não fechou os comentários');
  // dicas: aparecem logo, embaixo do botão, e dizem o atalho
  const dica = (alvo) => alvo.evaluate((b) => { const c = getComputedStyle(b, '::after'); return { texto: c.content, op: c.opacity }; });
  const bia = tpo.locator('.tpo-ia'); await bia.hover(); await espera(520);
  const d = await dica(bia);
  ok(/Conversar com a IA \((Ctrl J|⌘J)\)/.test(d.texto) && Number(d.op) > 0.9, `a dica do botão da IA não apareceu: ${JSON.stringify(d)}`);
  const sino = tpo.locator('[data-central-sino]'); await sino.hover(); await espera(520);
  ok(/Notificações/.test((await dica(sino)).texto) && Number((await dica(sino)).op) > 0.9, 'a dica do sino não apareceu');
  await foto(p, 'dica-do-sino', { clip: { x: 1100, y: 0, width: 340, height: 110 } });
  const tema = tpo.locator('.tpo-tema'); await tema.hover(); await espera(520);
  const dt = await tema.evaluate((b) => { const r = b.getBoundingClientRect(), c = getComputedStyle(b, '::after'); return { direita: parseFloat(c.right), larg: parseFloat(c.width) + parseFloat(c.paddingLeft) * 2, bot: r.right }; });
  ok(dt.bot - dt.direita <= 1440 && dt.bot - dt.larg >= 0, 'a dica do tema sai da tela');
  await p.mouse.move(400, 500);
  // teclado: Tab anda pelos cinco, na ordem
  await bia.focus(); const nomes = [];
  for (let i = 0; i < 5; i++) { nomes.push(await p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')); await p.keyboard.press('Tab'); }
  ok(NOMES.every((re, i) => re.test(nomes[i])), `Tab devia passar pelos cinco botões do alto, na ordem: ${JSON.stringify(nomes)}`);
  ok(!e.length, 'outros: ' + e.join(' | ')); await fecha();
}

// ------------------------------------------------------------------ dentro de um espaço (o quadro tem a barra dele)
if (roda('quadro')) {
  for (const [w, h] of [[1440, 900], [1024, 640]]) {
    const { p, erros: e, fecha } = await abrirTela(nav, { montar, onde: 'espaco', w, h });
    if (w === 1024) await p.evaluate(() => { const s = document.documentElement.style; s.setProperty('--wco-r', '138px'); s.setProperty('--janela-dir', '138px'); });
    await espera(400);
    const barra = p.locator('.cv-header'), sino = barra.locator('[data-central-sino]'), tema = barra.locator('.tpo-tema');
    const estreita = w === 1024; // 1024 com os botões do Windows: o tema sai desta barra para as visões não encostarem
    ok(await sino.count() === 1 && await tema.count() === 1 && await tema.isVisible() === !estreita, `quadro ${w}: a barra do espaço devia ter o sino${estreita ? ' e esconder o tema' : ' e o tema'}`);
    const m = await barra.evaluate((hd) => { const r = hd.getBoundingClientRect(), d = r.right - parseFloat(getComputedStyle(hd).paddingRight); const l = [...hd.querySelectorAll(':scope > .row:last-child > *')].filter((x) => x.getBoundingClientRect().width > 0).map((x) => { const b = x.getBoundingClientRect(); return { c: String(x.className).slice(0, 30), l: b.left, r: b.right, t: b.top, b: b.bottom }; }); return { d, topo: r.top, fundo: r.bottom, l, sobra: hd.scrollWidth - hd.clientWidth }; });
    ok(m.sobra <= 0 && m.l.at(-1).r <= m.d + 0.6, `quadro ${w}: a barra do espaço transborda (${m.sobra}px, último em ${m.l.at(-1).r.toFixed(1)} de ${m.d.toFixed(1)})`);
    for (let i = 1; i < m.l.length; i++) ok(m.l[i].l >= m.l[i - 1].r - 0.6, `quadro ${w}: "${m.l[i].c}" em cima de "${m.l[i - 1].c}"`);
    for (const x of m.l) ok(x.t >= m.topo - 6.6 && x.b <= m.fundo + 0.6, `quadro ${w}: "${x.c}" sai da barra`);
    const centro = await barra.evaluate((hd) => { const c = hd.querySelector('.center'), d = hd.querySelector(':scope > .row:last-child'), e1 = hd.querySelector(':scope > .row:first-child'); return c ? { c: [c.getBoundingClientRect().left, c.getBoundingClientRect().right], d: d.getBoundingClientRect().left, e: e1.getBoundingClientRect().right } : null; });
    if (centro) ok(centro.c[1] <= centro.d + 0.6 && centro.c[0] >= centro.e - 0.6, `quadro ${w}: as visões entram embaixo dos botões (${JSON.stringify(centro)})`);
    await sino.click(); const painel = p.locator('.ct-painel'); await painel.waitFor(); await espera(450);
    const [bs, bp] = [await sino.boundingBox(), await painel.boundingBox()];
    ok(bp.y >= bs.y + bs.height + 4 && Math.abs((bp.x + bp.width) - (bs.x + bs.width)) <= 8 && bp.x >= 0 && bp.x + bp.width <= w, `quadro ${w}: a central devia abrir embaixo do sino (${JSON.stringify({ bs, bp })})`);
    await foto(p, `quadro-central-${w}`);
    await p.keyboard.press('Escape'); ok(await sumiu(painel), `quadro ${w}: Esc não fechou a central`);
    if (!estreita) {
      await tema.click(); await espera(1300);
      ok(await p.evaluate(() => document.documentElement.dataset.theme) === 'dark' && await tema.getAttribute('aria-label') === 'Tema claro', `quadro ${w}: o botão do tema não trocou o tema`);
      await foto(p, `quadro-escuro-${w}`);
    } else {
      const folga = await barra.evaluate((hd) => { const c = hd.querySelector('.center').getBoundingClientRect(), d = hd.querySelector(':scope > .row:last-child').getBoundingClientRect(), e1 = hd.querySelector(':scope > .row:first-child').getBoundingClientRect(); return [Math.round(c.left - e1.right), Math.round(d.left - c.right)]; });
      ok(folga[0] >= 0 && folga[1] >= 0, `quadro ${w}: as visões encostam nos vizinhos (${JSON.stringify(folga)})`);
      await foto(p, `quadro-${w}`);
    }
    ok(!e.length, `quadro ${w}: ` + e.join(' | ')); await fecha();
  }
}

await nav.close();
if (erros.length) { console.error(`topo-tela: ${erros.length} de ${feitas} conferências falharam\n - ` + erros.join('\n - ')); process.exit(1); }
console.log(`topo-tela: ${feitas} conferências, tudo certo`);
