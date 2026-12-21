// 0.38: tela de Novelos em monitor grande (2000 px) e acompanhamento no quadro.
// - A página usa a largura toda (sem caixa presa no meio) e põe "Criar" numa coluna ao lado.
// - Nada de exemplo falso: sem o painel "Acompanhar" e sem a faixa "Nada aqui é de verdade".
// - No quadro, o card do novelo mostra abas só com o que o trabalho tem (linha do tempo, navegador,
//   equipe, tempo, trava), e o card cresce ali mesmo quando uma vista larga é aberta.
// - O modelo escolhido aparece no cartão da equipe.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/novelos-largo-tela-0.38.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 2000, height: 1000 }, deviceScaleFactor: out ? 2 : 1, reducedMotion: 'reduce' });
ctx.setDefaultTimeout(30000);
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
const foto = async (n) => { if (out) { await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${n}.png` }); } };
const ir = async (rota) => { await p.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, rota); await p.waitForTimeout(900); };

await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await p.keyboard.press('Escape').catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Em branco|Começar do zero|vazio/i }).first().click().catch(async () => { await p.keyboard.press('Escape'); });
await p.waitForTimeout(1500);
await ir('/');

// Estado real gravado: um novelo com Sonnet, um trabalho que abriu páginas, passou parte a um ajudante e teve algo negado.
await p.evaluate(() => {
  const chave = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1'));
  const o = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(chave));
  const st = o.state;
  const esp = st.spaces[0].id;
  const av = { pelo: 'laranja', comprimento: 2, olhos: 'redondos', acessorio: 'oculos', topete: 'liso', bochecha: true, bicho: 'novelo', forma: 'bola', textura: 'pelucia', sobrancelha: 'doce', barriga: false };
  const base = { espacos: [], perm: { escrever: true, apagar: 'perguntar', web: true, codigo: 'nunca' }, maxPassos: 20, maxTokens: 400000, criadoEm: Date.now() };
  st.novelos = [
    { ...base, id: 'nv-bolota', nome: 'Bolota', oficio: 'proprio', avatar: av, motor: 'claude', modelo: 'claude-sonnet-5-5', poderes: ['ler', 'criar', 'web'] },
    { ...base, id: 'nv-faro', nome: 'Faro', oficio: 'proprio', avatar: { ...av, pelo: 'azul' }, motor: 'auto' },
  ];
  const t = Date.now() - 600000;
  st.trabalhos = [
    { id: 'tb1', novelo: 'nv-bolota', espaco: esp, pedido: 'Montar o funil de vendas do trimestre', status: 'revisao', inicio: t, fim: t + 400000, usados: { passos: 6, tokens: 12000 }, reg: {}, motor: 'claude', modelo: 'claude-sonnet-5-5',
      passos: [
        { at: t + 10000, tipo: 'ferramenta', texto: 'Leu o quadro', ferramenta: 'ler_quadro' },
        { at: t + 60000, tipo: 'ferramenta', texto: 'Passou a pesquisa de preços para Faro', ferramenta: 'passar_para_novelo' },
        { at: t + 120000, tipo: 'negado', texto: 'O contrato não libera apagar sem perguntar', ferramenta: 'apagar' },
        { at: t + 300000, tipo: 'ferramenta', texto: 'Criou 3 cards', ferramenta: 'criar' },
      ] },
    { id: 'tb2', pai: 'tb1', novelo: 'nv-faro', espaco: esp, pedido: 'Pesquisar preços do concorrente', status: 'concluido', inicio: t + 70000, fim: t + 200000, usados: { passos: 3, tokens: 4000 }, reg: {},
      passos: [
        { at: t + 80000, tipo: 'ferramenta', texto: 'Abriu a página de preços', ferramenta: 'abrir_pagina' },
        { at: t + 90000, tipo: 'ferramenta', texto: 'Leu a tela', ferramenta: 'ler_tela' },
      ] },
  ];
  const b0 = st.boards[esp] ?? { nodes: [], edges: [] };
  b0.nodes = [...b0.nodes.filter((n) => n.type !== 'novelo'), { id: 'n-bolota', type: 'novelo', position: { x: 0, y: 0 }, width: 360, height: 460, data: { novelo: 'nv-bolota' } }];
  st.boards[esp] = b0;
  localStorage.setItem(chave, JSON.stringify(o));
  window.__esp = esp;
});
await p.reload();
await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await p.keyboard.press('Escape').catch(() => {});

// 1) Página Novelos larga, sem exemplo falso.
await ir('/novelos');
await p.waitForSelector('.nv-pg');
const larg = await p.evaluate(() => {
  const pg = document.querySelector('.nv-pg').getBoundingClientRect();
  const main = document.querySelector('.nv-pg').parentElement.getBoundingClientRect();
  const lado = document.querySelector('.nv-lado')?.getBoundingClientRect();
  const princ = document.querySelector('.nv-principal')?.getBoundingClientRect();
  return { pg: Math.round(pg.width), main: Math.round(main.width), lado: lado && Math.round(lado.left), princ: princ && Math.round(princ.right), ladoW: lado && Math.round(lado.width) };
});
r.larg = larg;
ok(larg.pg >= larg.main - 2, `a página devia ocupar a largura toda (${larg.pg} de ${larg.main})`);
ok(larg.lado > larg.princ, 'em tela larga, Criar fica numa coluna ao lado');
ok(await p.getByText('Nada aqui é de verdade').count() === 0, 'não pode ter o exemplo falso');
ok(await p.getByRole('heading', { name: 'Acompanhar' }).count() === 0, 'o painel Acompanhar saiu da página');
ok(await p.getByText('EM BREVE').count() === 0, 'modelos que não funcionam ficam escondidos');
r.modelo = await p.locator('.nv-membro').first().locator('.nv-motor-mini').innerText();
ok(/Sonnet 5\.5/.test(r.modelo), 'o cartão mostra o modelo escolhido');
// Nenhum texto do cartão da equipe passa da borda (ficha de números, rótulos).
const vaza = await p.evaluate(() => [...document.querySelectorAll('.nv-membro')].flatMap((card) => {
  const c = card.getBoundingClientRect();
  return [...card.querySelectorAll('dt, dd, b, span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > c.right - 4 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible'); }).map((e) => e.textContent.trim().slice(0, 20));
}));
ok(!vaza.length, `texto vazando do cartão: ${vaza.join(' | ')}`);
const linhasDt = await p.evaluate(() => [...document.querySelectorAll('.nv-membro .nv-ficha dt')].filter((e) => e.getBoundingClientRect().height > 18).map((e) => e.textContent));
ok(!linhasDt.length, `rótulo quebrando em duas linhas: ${linhasDt.join(', ')}`);
await p.locator('.nv-membro').first().screenshot({ path: out ? `${out}/novelo-membro.png` : '/tmp/claude-0/s/649855785298/scratchpad/m.png' });
await foto('novelos-largo');

// 2) No quadro: abas só com o que existe; abrir uma vista larga faz o card crescer.
const espId = await p.evaluate(() => Object.values(JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1')))).state.spaces)[0].id);
await ir(`/espacos/${espId}`);
await p.waitForSelector('.nv-el', { timeout: 12000 }).catch(async () => {
  console.log('DEBUG', await p.evaluate(() => ({ url: location.pathname, nos: [...document.querySelectorAll('.react-flow__node')].map((n) => n.className.slice(0, 60)), txt: document.body.innerText.slice(0, 300) })));
  await p.screenshot({ path: '/tmp/claude-0/s/649855785298/scratchpad/debug.png' });
  throw new Error('sem card do novelo');
});
const abas = await p.locator('.nv-el-abas [role=tab]').allInnerTexts();
r.abas = abas;
ok(abas.join(',') === 'Trabalho,Linha do tempo,Navegador,Equipe,Tempo,Trava', `abas erradas: ${abas.join(',')}`);
const w0 = await p.locator('.react-flow__node[data-id="n-bolota"]').evaluate((e) => e.getBoundingClientRect().width);
await p.locator('.nv-el-abas').getByRole('tab', { name: 'Linha do tempo' }).click();
await p.waitForTimeout(600);
const w1 = await p.locator('.react-flow__node[data-id="n-bolota"]').evaluate((e) => e.getBoundingClientRect().width);
r.cresceu = [Math.round(w0), Math.round(w1)];
ok(w1 > w0 * 1.5, 'o card devia crescer ao abrir a linha do tempo');
ok(await p.locator('.nv-el-vista').count() === 1, 'a vista aparece dentro do card');
await foto('novelo-card-linha');
await p.locator('.nv-el-abas').getByRole('tab', { name: 'Navegador' }).click();
await p.waitForTimeout(500);
ok(await p.locator('.nv-el-vista').innerText().then((t) => /página|Faro/i.test(t)), 'o navegador mostra as páginas do ajudante');
await foto('novelo-card-navegador');
await p.locator('.nv-el-abas').getByRole('tab', { name: 'Trabalho' }).click();
ok(await p.locator('.nv-el-pedido').isVisible(), 'a aba Trabalho volta ao pedido');

// 3) Novelo sem trabalho: nenhuma aba (nada inventado). Sai do quadro antes de gravar (senão o app grava por cima).
await ir('/');
await p.evaluate(() => {
  const chave = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1'));
  const o = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(chave));
  o.state.trabalhos = [];
  localStorage.setItem(chave, JSON.stringify(o));
});
await p.reload();
await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await ir(`/espacos/${await p.evaluate(() => Object.values(JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1')))).state.spaces)[0].id)}`);
await p.waitForSelector('.nv-el');
ok(await p.locator('.nv-el-abas').count() === 0, 'sem trabalho, sem abas');

await b.close();
console.log(JSON.stringify(r));
console.log(erros.length ? erros.join('\n') : 'novelos-largo-tela: sem erros');
process.exit(erros.length ? 1 : 0);
