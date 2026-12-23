/**
 * Agentes em dia na tela (0.41): o cartão aparece uma vez, no canto e sem cobrir nada; atualiza os livres e diz quem espera;
 * a falha leva ao motivo; "Agora não" vale até a próxima versão.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/versoes-tela-0.41.mjs [aviso|todos|falha|depois|janela|muitos|claro|escuro|foco|calma] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const [qual, pasta] = process.argv.slice(2), erros = [], nav = await chromium.launch();
const ok = (v, o) => { if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const PROG = (x = {}) => ['git', 'gh', 'claude', 'codex', 'cursor', 'opencode', 'antigravity', 'copilot', 'aider', 'gemini'].map((id) => ({ id, estado: 'falta', ...x[id] }));
const BASE = { git: { estado: 'pronto', versao: '2.47.1' }, gh: { estado: 'pronto', versao: '2.63.2' } }, OCUPADO = { onde: 'frota', nome: 'Arrumar a página de pagamento', n: 1 };
const CLAUDE = { estado: 'pronto', versao: '2.1.340', nova: '2.1.357' }, CODEX = { estado: 'pronto', versao: '0.170.0', nova: '0.180.0' }, CURSOR = { estado: 'instalado', versao: '2026.11.2', nova: '2026.12.15' };
const TRES = PROG({ ...BASE, claude: CLAUDE, codex: CODEX, cursor: { ...CURSOR, ocupado: OCUPADO } }), UM = PROG({ ...BASE, claude: CLAUDE, codex: { estado: 'pronto', versao: '0.180.0' } });
const FROTA = { montar: (F) => { F.lista = [F.tarefa('a', { titulo: 'Arrumar a página de pagamento', agente: 'cursor' }), F.tarefa('b', { titulo: 'Cupom de desconto', atividade: 'parado', viva: false })]; } };
const card = (p) => p.locator('.aed'), bot = (p, n) => card(p).getByRole('button', { name: n, exact: true }), titulo = (p) => card(p).getByRole('heading').innerText(), anda = (p) => card(p).locator('[data-anda]').evaluateAll((l) => l.map((x) => `${x.dataset.programa} ${x.dataset.anda}`));
const muda = (p, id, x) => p.evaluate(([i, y]) => window.__f.programa(i, y), [id, x]).then(() => espera(150)), trocando = (id, saiu) => ({ fila: null, rodando: { acao: 'atualizar', terminal: `preparo-${id}-1`, ...(saiu ? { saiu } : {}) } }), subiu = (versao) => ({ fila: null, rodando: null, nova: null, ocupado: null, versao });
const jan = (p) => p.locator('.pr'), prog = (p, id) => p.locator(`.pr [data-programa="${id}"]`), foto = async (p, n, so) => { if (pasta) { await espera(500); await (so ? card(p) : p).screenshot({ path: `${pasta}/${n}.png` }); } };
/** Abre com estes programas e conta à tela que eles existem, como o motor faz depois de procurar. */
const abre = async (programas, x = {}) => { const t = await abrirTela(nav, { montar: () => {}, ...x, cfg: { programas, ...x.cfg } }); await conta(t.p); return t; };
const conta = (p) => p.evaluate(() => { for (const x of window.__f.programas) window.__f.programa(x.id, {}); });
/** Quantos destes o cartão tapa. */
const cobre = (p, seletor) => card(p).evaluate((c, sel) => { const q = c.getBoundingClientRect(); return [...document.querySelectorAll(sel)].filter((b) => { const z = b.getBoundingClientRect(); return z.width && z.left < q.right && z.right > q.left && z.top < q.bottom && z.bottom > q.top; }).length; }, seletor);
const some = (p, ms = 6000) => card(p).waitFor({ state: 'detached', timeout: ms }).then(() => true, () => false), aparece = (p, ms = 6000) => card(p).waitFor({ timeout: ms }).then(() => espera(400)).then(() => true, () => false);

/** Nas telas onde ele mais aparece, nos dois tamanhos de janela. */
async function lugares(tema) {
  for (const [w, h] of [[1440, 900], [1024, 640]]) for (const [nome, onde] of [['inicio', '/'], ['quadro', 'espaco'], ['frota', 'workspace']]) {
    const t = await abre(TRES, { onde, w, h, cfg: { tema }, ...(onde === 'workspace' ? FROTA : {}) }), { p } = t; ok(await aparece(p), `${nome} ${tema} ${w}: aparece`);
    const r = await card(p).boundingBox(); ok(r && r.x >= 0 && r.y >= 40 && r.x + r.width <= w - 12 && r.y + r.height <= h - 12, `${nome} ${tema} ${w}: cabe na tela ${JSON.stringify(r)}`);
    // tudo o que está no cartão está por cima e inteiro, e o que se usa embaixo dele continua livre
    igual(await card(p).getByRole('button').evaluateAll((l) => l.every((b) => { const q = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); })), true, `${nome} ${tema} ${w}: os botões estão à mão`);
    if (nome !== 'inicio') igual(await cobre(p, nome === 'quadro' ? '.cv-tools button' : '.fr-comando :is(textarea, button, select)'), 0, `${tema} ${w}: não cobre a ${nome === 'quadro' ? 'barra do quadro' : 'caixa de pedido da Frota'}`);
    igual(await card(p).evaluate((c) => [...c.querySelectorAll('h2, b, .aed-st, button')].filter((x) => x.scrollWidth > x.clientWidth + 1).length), 0, `${nome} ${tema} ${w}: nada cortado`); await foto(p, `${nome}-${tema}-${w}`); erros.push(...t.erros); await t.fecha();
  }
}

const casos = {
  async aviso() {
    const t = await abre(TRES), { p } = t; ok(await aparece(p), 'o cartão aparece'); igual(await titulo(p), '3 agentes têm versão nova', 'título'); igual(await anda(p), ['claude livre', 'codex livre', 'cursor esperando'], 'os três, na ordem de sempre');
    const txt = (await card(p).innerText()).replace(/\s+/g, ' '); ok(txt.includes('2.1.340') && txt.includes('2.1.357') && txt.includes('0.170.0') && txt.includes('0.180.0'), `as versões de antes e de agora: ${txt}`); ok(txt.includes('Aberto na tarefa “Arrumar a página de pagamento”'), `o ocupado diz por quê: ${txt}`);
    igual(await card(p).locator('[data-agente]').evaluateAll((l) => l.map((x) => x.dataset.agente)), ['claude', 'codex', 'cursor'], 'os logos de verdade'); igual(await p.locator('.sr[role="status"]').first().innerText(), '3 agentes têm versão nova', 'a leitura de tela conta uma vez');
    igual(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0, 'não cria barra de rolagem na página'); igual(await p.evaluate(() => !!document.activeElement?.closest('.aed')), false, 'o cartão não tira o teclado de quem está digitando'); await foto(p, 'aviso'); erros.push(...t.erros); await t.fecha();
    // janela aberta: espera ela fechar
    const j = await abrirTela(nav, { montar: () => {}, cfg: { programas: UM } }); await j.p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await j.p.locator('[aria-modal="true"]').first().waitFor(); await conta(j.p); await espera(4200); igual(await card(j.p).count(), 0, 'não aparece por cima de uma janela');
    await j.p.keyboard.press('Escape'); await j.p.locator('[aria-modal="true"]').first().waitFor({ state: 'detached' }); igual(await card(j.p).count(), 0, 'nem no instante em que ela fecha'); ok(await aparece(j.p), 'aparece depois que ela fecha');
    igual([await titulo(j.p), await card(j.p).locator('li').count()], ['Claude Code tem versão nova', 0], 'um agente só: sem lista'); ok(await bot(j.p, 'Atualizar').isVisible(), 'e o botão é "Atualizar"'); await foto(j.p, 'aviso-um', true); erros.push(...j.erros); await j.fecha();
    // outro aviso na tela: um de cada vez
    const a = await abrirTela(nav, { montar: () => {}, cfg: { programas: UM } }); await a.p.evaluate(() => { const d = document.createElement('div'); d.className = 'toast'; d.id = 'outro'; document.body.append(d); }); await conta(a.p); await espera(4200); igual(await card(a.p).count(), 0, 'espera o outro aviso sair'); await a.p.evaluate(() => document.getElementById('outro').remove()); ok(await aparece(a.p), 'e então aparece'); await a.fecha();
  },
  async todos() {
    const t = await abre(TRES), { p } = t; await aparece(p); await bot(p, 'Atualizar todos').click(); await espera(300);
    igual(await t.chamadas('preparo.atualizar'), [[['claude', 'codex', 'cursor']]], 'um pedido só, com os três'); igual([await titulo(p), await anda(p)], ['Atualizando os agentes', ['claude fila', 'codex fila', 'cursor esperando']], 'os livres entram na fila');
    await muda(p, 'claude', trocando('claude')); igual(await anda(p), ['claude indo', 'codex fila', 'cursor esperando'], 'um de cada vez'); ok(!/\d\s*%/.test(await card(p).innerText()), 'sem porcentagem inventada'); await foto(p, 'todos-indo', true);
    // esconder não para nada, e o resultado volta
    await bot(p, 'Esconder').click(); ok(await some(p), 'dá para esconder o andamento'); igual((await t.chamadas('preparo.parar')).length, 0, 'esconder não para a atualização');
    await muda(p, 'claude', subiu('2.1.357')); await muda(p, 'codex', trocando('codex')); await espera(500); igual(await card(p).count(), 0, 'enquanto atualiza, continua escondido'); await muda(p, 'codex', subiu('0.180.0')); ok(await aparece(p), 'terminou: conta o resultado');
    igual([await titulo(p), await anda(p)], ['Cursor ficou esperando', ['claude pronto', 'codex pronto', 'cursor esperando']], 'quem ficou, e por quê'); await foto(p, 'todos-esperando', true); igual(await t.chamadas('preparo.atualizar').then((l) => l.length), 1, 'ninguém atualiza sozinho');
    // ficou livre: a pessoa decide
    await muda(p, 'cursor', { ocupado: null }); igual(await titulo(p), 'Cursor tem versão nova', 'ficou livre'); await espera(700); igual(await t.chamadas('preparo.atualizar').then((l) => l.length), 1, 'ficou livre e continua esperando o clique');
    await bot(p, 'Atualizar').click(); await espera(250); igual((await t.chamadas('preparo.atualizar')).at(-1), [['cursor']], 'o clique atualiza só ele'); await muda(p, 'cursor', trocando('cursor')); await muda(p, 'cursor', subiu('2026.12.15')); await espera(500);
    igual([await titulo(p), await card(p).getByRole('button').count()], ['Tudo em dia', 0], 'no fim, só a boa notícia'); await foto(p, 'todos-fim', true); await card(p).hover(); ok(await some(p, 9000), 'e o cartão sai sozinho, mesmo com o ponteiro parado onde a pessoa clicou'); await espera(3500); igual(await card(p).count(), 0, 'sem voltar'); erros.push(...t.erros); await t.fecha();
    // a pessoa disse sim com ele ocupado e fechou o app: na próxima abertura, só ele volta, e quando estiver livre
    const q = await abre(TRES); await aparece(q.p); await espera(5600); await bot(q.p, 'Atualizar todos').click(); await espera(300); await q.p.reload(); await q.p.locator('.sb-item').first().waitFor(); await espera(600); await conta(q.p); await espera(3600); igual(await card(q.p).count(), 0, 'reabriu e ele segue ocupado: espera'); await muda(q.p, 'cursor', { ocupado: null }); ok(await aparece(q.p), 'ficou livre: lembra'); igual(await anda(q.p), ['cursor livre'], 'só de quem ficou para trás'); await bot(q.p, 'Agora não').click(); await some(q.p); await conta(q.p); await espera(3600); igual(await card(q.p).count(), 0, 'e aí "Agora não" vale'); await q.fecha();
  },
  async falha() {
    const t = await abre(PROG({ ...BASE, claude: CLAUDE, codex: CODEX })), { p } = t; await aparece(p); await bot(p, 'Atualizar todos').click(); await espera(200); await muda(p, 'claude', trocando('claude')); await muda(p, 'claude', subiu('2.1.357')); await muda(p, 'codex', trocando('codex')); await muda(p, 'codex', trocando('codex', 1));
    igual([await titulo(p), await anda(p)], ['Codex não atualizou', ['claude pronto', 'codex falhou']], 'falhou'); ok((await card(p).innerText()).includes('Continua na 0.170.0'), 'a versão antiga continua'); await foto(p, 'falha', true);
    await bot(p, 'Ver o motivo').click(); await jan(p).waitFor(); await espera(700); ok(await prog(p, 'codex').getByText('Não atualizou. A versão 0.170.0 continua funcionando').isVisible() && await prog(p, 'codex').locator('.term-host').isVisible(), 'o motivo está na janela, com o terminal');
    igual([await prog(p, 'codex').getByText('Pronto', { exact: true }).count(), await prog(p, 'claude').getByText('Pronto', { exact: true }).count()], [0, 1], '"Pronto" só para quem atualizou'); ok(await prog(p, 'codex').getByText('Atualização oficial do Codex').isVisible(), 'diz o que é o terminal'); await foto(p, 'falha-janela');
    await prog(p, 'codex').getByRole('button', { name: /^Tentar de novo/ }).click(); await espera(250); igual((await t.chamadas('preparo.atualizar')).at(-1), [['codex']], 'tentar de novo'); ok(await prog(p, 'codex').getByText('Na fila para atualizar').isVisible(), 'volta para a fila'); await prog(p, 'codex').getByRole('button', { name: 'Tirar da fila' }).click(); await espera(150); igual((await t.chamadas('preparo.parar')).at(-1), ['codex'], 'dá para tirar da fila');
    await prog(p, 'codex').getByRole('button', { name: /^Atualizar/ }).click(); await espera(200); await muda(p, 'codex', trocando('codex')); ok(await prog(p, 'codex').getByText('Atualizando…').isVisible() && await p.locator('.pr [data-fio="codex"]').getAttribute('data-jeito') === 'puxando', 'atualizando: o fio dele puxa'); await p.keyboard.press('Escape'); await jan(p).waitFor({ state: 'detached' }); await espera(400);
    igual(await titulo(p), 'Atualizando o Codex', 'fechou a janela no meio: o cartão conta o andamento'); await muda(p, 'codex', subiu('0.180.0')); await espera(300); igual(await titulo(p), 'Codex em dia', 'e o fim'); erros.push(...t.erros); await t.fecha();
    // viu a falha na janela: ela não se repete no cartão
    const u = await abre(PROG({ ...BASE, codex: CODEX })); await aparece(u.p); await bot(u.p, 'Atualizar').click(); await espera(250); await muda(u.p, 'codex', trocando('codex', 1)); await bot(u.p, 'Ver o motivo').click(); await jan(u.p).waitFor(); await espera(300); await u.p.keyboard.press('Escape'); await jan(u.p).waitFor({ state: 'detached' }); await espera(3500); igual(await card(u.p).count(), 0, 'a falha já vista não volta'); await u.fecha();
  },
  async depois() {
    const t = await abre(PROG({ ...BASE, claude: CLAUDE, codex: CODEX })), { p } = t; await aparece(p); await bot(p, 'Agora não').click(); ok(await some(p), 'o cartão sai'); igual((await t.chamadas('preparo.atualizar')).length, 0, '"Agora não" não atualiza nada'); await conta(p); await espera(3500); igual(await card(p).count(), 0, 'e não volta');
    const reabre = async () => { await p.reload(); await p.locator('.sb-item').first().waitFor(); await espera(600); await conta(p); };
    await reabre(); await espera(4500); igual(await card(p).count(), 0, 'nem ao abrir o app de novo'); await muda(p, 'codex', { nova: '0.181.0' }); ok(await aparece(p), 'saiu a próxima versão: volta'); igual([await titulo(p), await anda(p)], ['Codex tem versão nova', ['codex livre']], 'só com o agente dela');
    // viu e não clicou em nada: também não insiste na próxima abertura
    await espera(6200); await reabre(); await muda(p, 'codex', { nova: '0.181.0' }); await espera(4500); igual(await card(p).count(), 0, 'visto e deixado de lado: não volta a cada abertura'); erros.push(...t.erros); await t.fecha();
    // todos trabalhando: não há o que clicar, então não interrompe
    const o = await abre(PROG({ ...BASE, claude: { ...CLAUDE, ocupado: { onde: 'terminal', n: 1 } } })); await espera(4200); igual(await card(o.p).count(), 0, 'com todos ocupados, espera'); await muda(o.p, 'claude', { ocupado: null }); ok(await aparece(o.p), 'ficou livre: avisa'); await o.fecha();
  },
  async janela() {
    const t = await abre(TRES), { p } = t; await aparece(p); await bot(p, 'Ver').click(); await jan(p).waitFor(); await espera(700); igual(await p.locator('.pr-pe').innerText(), 'Fechar', 'a janela aberta pelo aviso não fala em voltar a uma tarefa');
    ok(await prog(p, 'claude').getByText('Versão 2.1.340 → 2.1.357').isVisible() && await prog(p, 'claude').getByText('Pronto', { exact: true }).isVisible(), 'a linha mostra as versões, e o agente segue pronto'); ok(await prog(p, 'cursor').getByText('Aberto na tarefa “Arrumar a página de pagamento”', { exact: false }).isVisible() && await prog(p, 'cursor').getByRole('button', { name: /^Atualizar/ }).isDisabled(), 'o ocupado não tem o que clicar, e diz por quê'); await foto(p, 'janela');
    await p.getByRole('button', { name: 'Atualizar os 2' }).click(); await espera(250); igual((await t.chamadas('preparo.atualizar')).at(-1), [['claude', 'codex']], 'atualiza os livres de uma vez'); await muda(p, 'claude', trocando('claude')); await espera(500); ok(await prog(p, 'claude').locator('.term-host').isVisible(), 'o terminal aparece na linha'); await prog(p, 'claude').getByRole('button', { name: 'Parar' }).click(); await espera(150); igual((await t.chamadas('preparo.parar')).at(-1), ['claude'], 'dá para parar');
    await p.keyboard.press('Escape'); await jan(p).waitFor({ state: 'detached' }); erros.push(...t.erros); await t.fecha();
    // quem viu na janela já foi avisado
    const v = await abrirTela(nav, { montar: () => {}, cfg: { programas: UM } }); await v.p.locator('.sb-item', { hasText: 'Ajuda' }).click(); await v.p.getByRole('button', { name: 'Preparar os agentes' }).click(); await jan(v.p).waitFor(); await conta(v.p); await espera(600); await v.p.keyboard.press('Escape'); await jan(v.p).waitFor({ state: 'detached' }); await espera(4200); igual(await card(v.p).count(), 0, 'visto na janela: o cartão não repete'); await v.fecha();
    // no site: nada aparece sozinho, e a janela tem um exemplo, dito como exemplo
    const w = await abrirTela(nav, {}); await espera(11_000); igual(await card(w.p).count(), 0, 'no site o cartão não existe'); await w.p.getByRole('button', { name: 'Novo projeto' }).first().click(); await jan(w.p).waitFor(); await w.p.locator('.pr-passos').getByRole('button', { name: 'Os agentes' }).click(); await espera(500);
    ok(await w.p.getByText('Isto é uma demonstração.', { exact: false }).first().isVisible() && await prog(w.p, 'claude').getByText('Versão 2.1.340 → 2.1.357').isVisible(), 'o exemplo vem marcado'); await prog(w.p, 'claude').getByRole('button', { name: /^Atualizar/ }).click(); await espera(300); ok(await prog(w.p, 'claude').getByText('Atualizando…').isVisible(), 'e anda'); await espera(2800); ok(await prog(w.p, 'claude').getByText('Versão 2.1.357', { exact: true }).isVisible(), 'até o fim'); erros.push(...w.erros); await w.fecha();
  },
  async muitos() {
    const id = ['claude', 'codex', 'cursor', 'opencode', 'antigravity', 'copilot', 'aider', 'gemini'], OITO = PROG({ ...BASE, ...Object.fromEntries(id.map((x) => [x, { estado: 'pronto', versao: '1.0.0', nova: '1.1.0' }])) });
    for (const onde of ['/', 'espaco', 'workspace']) {
      const t = await abre(OITO, { onde, w: 1024, h: 640, ...(onde === 'workspace' ? FROTA : {}) }), { p } = t; ok(await aparece(p), `${onde}: aparece com os oito`); igual([await titulo(p), (await anda(p)).length], ['8 agentes têm versão nova', 8], `${onde}: os oito`);
      const r = await card(p).boundingBox(); ok(r.y >= 56, `${onde}: não sobe por cima da barra do topo ${JSON.stringify(r)}`); await card(p).locator('li').last().scrollIntoViewIfNeeded(); await espera(150);
      igual(await card(p).locator('li').last().evaluate((l) => { const q = l.getBoundingClientRect(); return l.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); }), true, `${onde}: dá para chegar ao último`); ok(await bot(p, 'Atualizar todos').isVisible(), `${onde}: os botões continuam à vista`); await foto(p, `muitos-${onde.replace('/', 'inicio')}`); erros.push(...t.erros); await t.fecha();
    }
  },
  claro: () => lugares('light'),
  escuro: () => lugares('dark'),
  async foco() {
    // apresentando o quadro para alguém: nem aparece, nem fica na frente se já estava
    const t = await abre(TRES, { onde: 'espaco' }), { p } = t, sai = p.locator('.present-bar').getByRole('button').last(); ok(await aparece(p), 'no quadro, aparece'); await p.getByRole('button', { name: 'Apresentar' }).click(); await p.locator('.present-bar').waitFor(); await espera(500); igual(await card(p).isVisible(), false, 'começou a apresentar: o cartão sai da frente'); await foto(p, 'apresentando'); await sai.click(); await p.locator('.present-bar').waitFor({ state: 'detached' }); await espera(300); igual(await card(p).isVisible(), true, 'terminou: volta'); erros.push(...t.erros); await t.fecha();
    const a = await abrirTela(nav, { montar: () => {}, onde: 'espaco', cfg: { programas: UM } }); await a.p.getByRole('button', { name: 'Apresentar' }).click(); await a.p.locator('.present-bar').waitFor(); await conta(a.p); await espera(4200); igual(await card(a.p).count(), 0, 'apresentando: espera'); await a.p.locator('.present-bar').getByRole('button').last().click(); ok(await aparece(a.p), 'e aparece depois'); erros.push(...a.erros); await a.fecha();
    // telas que ocupam tudo dentro do quadro (3D, ao vivo, manual, boletim, CRM): também espera
    const d = await abre(TRES, { onde: 'espaco' }); ok(await aparece(d.p), 'no quadro, aparece antes do 3D'); await d.p.keyboard.press('Shift+3'); await d.p.locator('.v3d').waitFor(); await espera(700); igual(await card(d.p).isVisible(), false, 'abriu o 3D: o cartão sai da frente'); await foto(d.p, 'tela-cheia'); await d.p.keyboard.press('Escape'); await d.p.locator('.v3d').waitFor({ state: 'detached' }); await espera(300); ok(await card(d.p).isVisible(), 'fechou o 3D: o cartão volta'); await d.fecha();
    // gravando a tela: o resultado não entra no vídeo, e espera a gravação acabar para ser visto
    const g = await abre(UM, { onde: 'espaco' }), q = g.p; ok(await aparece(q), 'um agente no quadro'); await bot(q, 'Atualizar').click(); await espera(250); await muda(q, 'claude', trocando('claude')); await bot(q, 'Esconder').click(); await some(q);
    await q.getByRole('button', { name: 'Gravar tela' }).first().click(); await q.locator('.rec-pick').waitFor(); await muda(q, 'claude', subiu('2.1.357')); await espera(800); igual(await card(q).isVisible().catch(() => false), false, 'gravando: o resultado não aparece'); await espera(6500);
    await q.locator('.rec-pick').getByRole('button', { name: 'Cancelar' }).click(); await q.locator('.rec-pick').waitFor({ state: 'detached' }); await espera(400); ok(await card(q).isVisible().catch(() => false), 'acabou de gravar: o resultado aparece'); if (await card(q).count()) igual(await titulo(q), 'Claude Code em dia', 'e diz como ficou'); ok(await some(q, 9000), 'e sai sozinho'); erros.push(...g.erros); await g.fecha();
  },
  async calma() {
    const t = await abre(TRES, { reducedMotion: 'reduce' }), { p } = t; await aparece(p); await bot(p, 'Atualizar todos').click(); await muda(p, 'claude', trocando('claude')); await espera(300); igual(await card(p).evaluate((c) => c.getAnimations({ subtree: true }).length), 0, 'menos movimento: nada anda'); ok((await card(p).innerText()).includes('Atualizando'), 'e o texto conta o andamento'); await t.fecha();
    const l = await abre(TRES); await l.p.evaluate(() => document.documentElement.classList.add('leve')); await aparece(l.p); await bot(l.p, 'Atualizar todos').click(); await muda(l.p, 'claude', trocando('claude')); await espera(300); igual(await card(l.p).evaluate((c) => c.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length), 0, 'modo leve: nada anda'); await l.fecha();
  },
};
for (const [n, f] of Object.entries(casos)) if (!qual || qual === n) try { await f(); } catch (e) { erros.push(`${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`); }
await nav.close(); console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
