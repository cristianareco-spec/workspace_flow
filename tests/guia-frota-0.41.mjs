/** Refaz os prints do guia que falam da Frota (0.41): quadro, workspace, por dentro do projeto, card, várias assinaturas, conversa da tarefa, permissão por projeto e falar com o agente (0.42.1). Precisa do build em 4173 ou em BASE.
 *   BASE=http://localhost:4173 node tests/guia-frota-0.41.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium, abrirTela } = req('./apoio/ponte-tela.cjs'), { montarConversa } = req('./apoio/conversa-exemplo.cjs');
const base = process.env.BASE || 'http://localhost:4173', pasta = process.argv[2] || 'public/guia', espera = (ms) => new Promise((r) => setTimeout(r, ms));
const nav = await chromium.launch(), p = await nav.newPage({ viewport: { width: 1600, height: 950 } }); p.setDefaultTimeout(9000);
await p.goto(base + '/'); await p.locator('.sb-item').first().waitFor(); await espera(900); await p.keyboard.press('Escape'); await p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });
await p.locator('.sb-item', { hasText: 'Frota' }).click(); await p.locator('.fr-quadro').waitFor(); await espera(3200); await p.screenshot({ path: `${pasta}/frota.png` });

await p.getByRole('tab', { name: 'Workspace' }).click(); await p.locator('.tt-no').first().waitFor(); await espera(3400);
// a foto espera uma luz no meio do fio
await p.waitForFunction(() => [...document.querySelectorAll('.tt-luz')].some((x) => x.getAnimations().some((a) => a.currentTime > 250 && a.currentTime < 520)), null, { polling: 30, timeout: 9000 }).catch(() => {}); await p.screenshot({ path: `${pasta}/frota-workspace.png` });
// por dentro do projeto: a tela Checkout aberta no mapa
await p.locator('.btn', { hasText: 'Ver por dentro' }).first().click(); await p.getByRole('tab', { name: 'Mapa' }).click(); await p.locator('.pd-mapa .pd-l', { hasText: 'Checkout' }).first().click(); await p.locator('.pd-lado').getByRole('heading', { name: /Checkout/ }).waitFor(); await p.mouse.move(800, 24); await espera(1400); await p.screenshot({ path: `${pasta}/frota-por-dentro.png` });

await p.locator('.sb-item', { hasText: 'Espaços' }).click(); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar mapeando meu projeto de código' }).click();
await p.locator('.fc').waitFor({ state: 'attached' }); await espera(1000); await p.locator('button', { hasText: /^Frota$/ }).last().click(); await espera(700); await p.getByRole('button', { name: 'Recolher painel' }).click().catch(() => {}); await p.mouse.move(800, 24); await espera(6500); await p.keyboard.press('Escape'); await espera(400); await p.screenshot({ path: `${pasta}/frota-card.png` });

// quem faz: a escolha aparece no app instalado, com os agentes do computador; aqui a ponte do app é simulada
const montar = (F) => { F.lista = [F.tarefa('a', { titulo: 'Busca de clientes', atividade: 'parado', resposta: 'Pronto.', ...F.com(F.arqs(3)) }), F.tarefa('b', { titulo: 'Relatório de vendas', agente: 'codex' }), F.tarefa('c', { titulo: 'Tela de pagamento', agente: 'cursor' })]; };
const programas = ['git', 'gh', 'claude', 'codex', 'cursor', 'antigravity', 'copilot', 'opencode', 'aider', 'gemini'].map((id) => ({ id, estado: id === 'copilot' ? 'instalado' : /opencode|aider|gemini/.test(id) ? 'falta' : 'pronto' }));
const t = await abrirTela(nav, { montar, cfg: { programas }, w: 1600, h: 950 }), q = t.p; await q.addStyleTag({ content: '.bv-lista { display: none !important }' });
await q.getByRole('button', { name: 'Nova tarefa' }).first().click(); const d = q.getByRole('dialog', { name: 'Nova tarefa' }); await d.locator('.fr-agentes label').nth(4).waitFor();
await d.locator('textarea').fill('Coloque um campo de busca na lista de clientes.'); await d.locator('.fr-agentes label', { hasText: 'Cursor' }).click(); await espera(700); await q.screenshot({ path: `${pasta}/varias-assinaturas.png` });
// a conversa de uma tarefa, e a permissão que o projeto lembra
const c = await abrirTela(nav, { montar: montarConversa, w: 1440, h: 900 }), r = c.p; await r.addStyleTag({ content: '.bv-lista { display: none !important }' });
await r.locator('.fr-cartao .fr-titulo', { hasText: 'Busca de clientes' }).click(); await r.getByRole('tab', { name: 'Conversa' }).click(); await r.locator('.fcv li').first().waitFor(); await espera(500);
await r.locator('.fcv').evaluate((e) => { e.scrollTop = 0; }); await espera(400); await r.screenshot({ path: `${pasta}/conversa-tarefa.png` });
await c.muda((F) => { const t = F.lista[0]; t.atividade = 'permissao'; t.permissao = F.pedido('p1', 'npm test'); t.passos.at(-1).pediu = true; F.emitir(); }); await r.locator('.fcv .fr-perm').waitFor(); await r.locator('.fcv').evaluate((e) => { e.scrollTop = e.scrollHeight; }); await espera(900); await r.screenshot({ path: `${pasta}/permissao-projeto.png` });
// falar com o agente (0.42.1): o cartão aberto no Workspace, esticado, com o agente trabalhando e dois recados na fila
const montarFala = (F) => {
  const a = Date.now(), m = 60000, t = F.tarefa('f1', { titulo: 'Busca de clientes', pedido: 'Coloque um campo de busca na lista de clientes.', agente: 'claude', atividade: 'trabalhando', falas: 1, ...F.com([{ arquivo: 'src/telas/Clientes.tsx', mais: 34, menos: 2, novo: false }, { arquivo: 'src/busca.ts', mais: 18, menos: 0, novo: true }]) });
  t.passos = [{ n: 1, tipo: 'voce', alvo: '', em: a - 4 * m }, { n: 2, tipo: 'leu', alvo: 'src/telas/Clientes.tsx', em: a - 3 * m, ok: true, vezes: 2 }, { n: 3, tipo: 'editou', alvo: 'src/busca.ts', em: a - m, ok: true }, { n: 4, tipo: 'conferiu', alvo: 'npm test', em: a - 4000 }];
  F.lista = [t]; F.conversas = { f1: [{ em: a - 4 * m, de: 'voce', texto: 'Coloque um campo de busca na lista de clientes.\nEle filtra pelo nome e pelo telefone.' }] };
};
const agora = Date.now(), guardado = { 'trama.frota.fila': JSON.stringify({ f1: [{ n: 1, texto: 'Mostre também quantos clientes apareceram.', em: agora - 40000 }, { n: 2, texto: 'E deixe o campo um pouco maior.', em: agora - 9000 }] }), 'trama.frota.aberto': JSON.stringify({ 't:f1': { w: 640, h: 690 } }) };
const f = await abrirTela(nav, { montar: montarFala, onde: 'workspace', ls: guardado, w: 1600, h: 950 }), v = f.p; await v.addStyleTag({ content: '.bv-lista { display: none !important }' });
await v.locator('.tt-tarefa .fr-titulo', { hasText: 'Busca de clientes' }).first().click(); await v.locator('.tt-aberto .fcv-fala.voce.espera').nth(1).waitFor(); await v.mouse.move(800, 24); await espera(1800); await v.screenshot({ path: `${pasta}/falar-agente.png` });
await nav.close(); console.log('guia-frota: 8 prints'); process.exit(0);
