/**
 * Jeitos de trabalhar (0.41): a página dentro da Ajuda, o fio que só puxa com fato, e cada botão abrindo a tela dele.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/jeitos-tela-0.41.mjs [ver|botoes|lugares|site] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela, tortos } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const [qual, pasta] = process.argv.slice(2), erros = [], nav = await chromium.launch(), BASE = process.env.BASE || 'http://localhost:4173';
const ok = (v, o) => { if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const IDS = ['git', 'gh', 'claude', 'codex', 'cursor', 'antigravity', 'copilot', 'opencode', 'aider', 'gemini'], PC = (x = {}, resto = 'falta') => IDS.map((id) => ({ id, estado: x[id] ?? resto }));
const NADA = (F) => { F.lista = []; }, UMA = (F) => { F.lista = [F.tarefa('a', { titulo: 'Busca de clientes', atividade: 'parado', mudou: { arquivos: 2, mais: 9, menos: 1 }, resposta: 'Pronto.' })]; };
const foto = async (p, n) => { if (pasta) { await espera(900); await p.screenshot({ path: `${pasta}/${n}.png` }); } };
const ir = async (p, hash) => { await p.evaluate((h) => { history.pushState(null, '', `/ajuda#${h}`); dispatchEvent(new PopStateEvent('popstate')); }, hash); await p.locator('.jt-painel').waitFor(); await espera(500); };
const nome = (p) => p.locator('.jt-painel .tit h2').first().innerText(), passos = (p) => p.locator('.jt-passo').evaluateAll((l) => l.map((x) => (x.classList.contains('feito') ? 'feito' : x.classList.contains('agora') ? 'agora' : '-')));
/** Nada vaza para fora da página, e o fio passa pelo centro de cada nó. */
const inteiro = (p) => p.evaluate(() => {
  const main = document.getElementById('guia-main'), r = main.getBoundingClientRect(), fora = [...main.querySelectorAll('.jt *')].filter((e) => { const x = e.getBoundingClientRect(); return x.width && !e.closest('svg') && (x.right > r.right + 1 || x.left < r.left - 1); }).length;
  const lista = document.querySelector('.jt-passos').getBoundingClientRect(), nos = [...document.querySelectorAll('.jt-no')].map((n) => { const x = n.getBoundingClientRect(); return [x.left + x.width / 2 - lista.left, x.top + x.height / 2 - lista.top]; });
  const pontas = [...document.querySelectorAll('.jt-fios .solto, .jt-fios .puxado')].flatMap((c) => { const f = c.getPointAtLength(0), g = c.getPointAtLength(c.getTotalLength()); return [[f.x, f.y], [g.x, g.y]]; });
  return { fora, soltos: nos.filter(([x, y]) => !pontas.some(([a, b]) => Math.hypot(a - x, b - y) < 1.5)).length, rola: main.scrollWidth > main.clientWidth + 1 };
});

const casos = {
  async ver() {
    for (const [w, h, tema] of [[1440, 900, 'light'], [1024, 640, 'dark'], [1440, 900, 'dark'], [1024, 640, 'light']]) {
      const t = await abrirTela(nav, { montar: NADA, w, h, cfg: { tema, programas: PC({ git: 'pronto', claude: 'pronto' }) } }), { p } = t, q = `${w} ${tema}`;
      await p.locator('.sb').getByRole('button', { name: 'Ajuda' }).or(p.locator('.sb').getByRole('link', { name: 'Ajuda' })).first().click(); await p.locator('.jt-painel').waitFor(); await espera(500);
      igual([await nome(p), await p.locator('.jt-frentes [aria-selected=true]').innerText()], ['Um espaço por cliente', 'Organizar o trabalho'], `${q}: a Ajuda abre nos jeitos`);
      await foto(p, `trabalho-${w}-${tema}`); await p.getByRole('tab', { name: 'Criar software com agentes' }).click(); await espera(500);
      igual([await nome(p), await passos(p)], ['A primeira tarefa', ['feito', 'agora', '-', '-']], `${q}: agente pronto puxa o fio até o projeto`);
      igual(await inteiro(p), { fora: 0, soltos: 0, rola: false }, `${q}: cabe, e o fio passa nos nós`); await foto(p, `software-${w}-${tema}`);
      for (const b of await p.locator('.jt-lista button').all()) { await b.click(); await espera(260); const x = await inteiro(p); if (x.fora || x.soltos || x.rola) erros.push(`${q}: ${await nome(p)} ${JSON.stringify(x)}`); if (/entende/.test(await nome(p))) await foto(p, `pedido-${w}-${tema}`); }
      igual(await tortos(p, '.jt'), [], `${q}: letras inteiras`); erros.push(...t.erros); await t.fecha();
    }
  },
  async botoes() {
    const t = await abrirTela(nav, { montar: UMA, cfg: { programas: PC({ git: 'pronto', claude: 'pronto', codex: 'pronto' }), spaces: [{ id: 'e1', name: 'Loja da Ana', kind: 'Implantação', phase: 'Descoberta', health: 'No prazo', owner: 'EU', updated: Date.now() }], boards: { e1: { nodes: [], edges: [] } } } }), { p } = t;
    const toca = async (hash, botao) => { await ir(p, hash); await p.locator('.jt-passo').getByRole('button', { name: botao }).first().click(); await espera(500); };
    igual((await (await ir(p, 'jeito-primeira-tarefa'), passos(p))), ['feito', 'feito', 'feito', 'agora'], 'tarefa em revisão: falta juntar'); igual((await (await ir(p, 'jeito-limite'), passos(p)))[0], 'feito', 'dois agentes prontos');
    await toca('jeito-pedido-claro', 'Usar o modelo'); const campo = p.getByLabel('O que você quer?'); await campo.waitFor(); ok(/^Onde: \nHoje: \nQuero: \nEstá certo quando: $/.test(await campo.inputValue()), 'o modelo chega preenchido: ' + JSON.stringify(await campo.inputValue())); await foto(p, 'modelo');
    igual(await p.getByRole('button', { name: 'Usar modelo de pedido' }).count(), 0, 'com o modelo no campo, o botão some'); await campo.fill('Arrume a busca'); await p.getByRole('button', { name: 'Usar modelo de pedido' }).click(); ok((await campo.inputValue()).startsWith('Arrume a busca\n\nOnde: '), 'o que a pessoa escreveu fica'); await p.keyboard.press('Escape'); await espera(400);
    igual(await p.evaluate(() => location.pathname + location.search), '/frota', 'fechar limpa o endereço');
    await toca('jeito-agentes-juntos', 'Ver a teia'); igual([await p.locator('.fr-ws').count(), new URL(p.url()).pathname], [1, '/frota'], 'a teia abre'); await toca('jeito-agentes-juntos', 'Abrir a Frota'); igual(await p.locator('.fr-quadro').count(), 1, 'e o quadro também');
    await toca('jeito-primeira-tarefa', 'Preparar os agentes'); ok(await p.locator('.pr').isVisible(), 'os agentes'); await p.keyboard.press('Escape'); await espera(300); await toca('jeito-primeira-tarefa', 'Trazer um projeto'); ok(await p.locator('.pr').isVisible(), 'o projeto'); await p.keyboard.press('Escape'); await espera(300);
    await toca('jeito-espaco-cliente', 'Novo espaço'); ok(await p.getByRole('dialog', { name: 'Novo espaço' }).isVisible() && !p.url().includes('novo='), 'novo espaço, com o endereço limpo'); await p.keyboard.press('Escape'); await espera(200);
    await toca('jeito-reuniao', 'Abrir o Cronograma'); igual(await p.evaluate(() => location.pathname + location.search), '/espacos/e1?view=cronograma', 'o cronograma do espaço'); await toca('jeito-espaco-cliente', 'Ver as ferramentas'); ok(await p.locator('.itg').first().isVisible(), 'as ferramentas'); await p.keyboard.press('Escape'); await espera(300);
    await toca('jeito-conversa-tarefa', 'Abrir Conversas'); ok(await p.locator('.cv-com.on').isVisible(), 'as conversas'); await p.locator('.page-hd .tpo').getByRole('button', { name: /^Conversas/ }).click(); await espera(400); await toca('jeito-conversa-tarefa', 'Ajustar os avisos'); ok(/secao=avisos/.test(p.url()) && await p.getByText('Mostrar o começo da mensagem', { exact: false }).first().isVisible(), 'os avisos');
    // busca com as palavras da pessoa, e o caminho para o guia
    await ir(p, 'jeitos'); await p.getByLabel('Buscar na ajuda').fill('acabou o limite'); await espera(200); await p.keyboard.press('Enter'); await espera(400); igual(await nome(p), 'Acabou o limite? Passe adiante', 'a busca acha o jeito'); await foto(p, 'busca');
    await p.locator('.jt-pe').getByRole('button', { name: /assinaturas/ }).click(); await espera(300); ok(/varias-assinaturas$/.test(p.url()) && await p.locator('.guia-steps').isVisible(), 'e o tópico do guia'); await p.goBack(); erros.push(...t.erros); await t.fecha();
  },
  async lugares() {
    const v = await abrirTela(nav, { montar: NADA, cfg: { programas: PC({ git: 'pronto', claude: 'pronto' }) } }); await v.p.getByRole('button', { name: 'Como começar' }).waitFor(); await foto(v.p, 'frota-vazia'); await v.p.getByRole('button', { name: 'Como começar' }).click(); await v.p.locator('.jt-painel').waitFor(); igual(await nome(v.p), 'A primeira tarefa', 'Frota vazia leva ao começo'); erros.push(...v.erros); await v.fecha();
    const t = await abrirTela(nav, { montar: UMA, cfg: { programas: PC({ git: 'pronto', claude: 'pronto' }) } }), { p } = t; await p.locator('.fr-cartao', { hasText: 'Busca de clientes' }).locator('.fr-titulo').click(); await p.locator('.fr-painel').waitFor(); await espera(400); await foto(p, 'revisar'); await p.getByRole('button', { name: 'Como conferir sem programar' }).click(); await p.locator('.jt-painel').waitFor(); igual(await nome(p), 'Conferir sem saber programar', 'na revisão, o caminho para conferir'); erros.push(...t.erros); await t.fecha();
  },
  async site() {
    const p = await nav.newPage({ viewport: { width: 1440, height: 900 } }), es = []; p.on('pageerror', (e) => es.push(e.message)); await p.goto(`${BASE}/ajuda#jeito-agentes-juntos`); await p.locator('.jt-painel').waitFor(); await espera(700);
    igual([await nome(p), await passos(p)], ['Vários agentes sem briga', ['agora', '-', '-', '-']], 'no site, tarefa de exemplo não conta'); await foto(p, 'site'); await p.goto(`${BASE}/ajuda#frota`); await p.locator('.guia-steps').waitFor(); ok(await p.locator('.guia-main .tit').count() >= 2, 'tópico antigo abre pelo endereço, com marca nos títulos'); await foto(p, 'topico'); erros.push(...es); await p.close();
  },
};
for (const [n, f] of Object.entries(casos)) if (!qual || qual === 'todos' || qual === n) { try { await f(); } catch (e) { erros.push(`${n}: ${String(e?.message ?? e).split('\n').slice(0, 3).join(' ')}`); } }
await nav.close(); console.log(JSON.stringify({ qual: qual || 'todos', erros }, null, 1)); process.exit(erros.length ? 1 : 0);
