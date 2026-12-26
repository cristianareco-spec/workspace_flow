/**
 * Várias assinaturas ao mesmo tempo (0.41): a tela oferece só os agentes deste computador, prepara mais um sem perder o que
 * a pessoa escreveu, e passa uma tarefa de um agente para outro.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/quem-faz-tela-0.41.mjs [nova|procura|barra|passar|proposta] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const [qual, pasta] = process.argv.slice(2), erros = [], nav = await chromium.launch();
const ok = (v, o) => { if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const IDS = ['git', 'gh', 'claude', 'codex', 'cursor', 'antigravity', 'copilot', 'opencode', 'aider', 'gemini'], PC = (x = {}, resto = 'falta') => IDS.map((id) => ({ id, estado: x[id] ?? resto }));
const VARIOS = PC({ git: 'pronto', gh: 'pronto', claude: 'pronto', codex: 'pronto', cursor: 'entrar', copilot: 'instalado' });
const UMA = (F) => { F.lista = [F.tarefa('a', { titulo: 'Busca de clientes' })]; };
const foto = async (p, n) => { if (pasta) { await espera(350); await p.screenshot({ path: `${pasta}/${n}.png` }); } };
const muda = (p, id, x) => p.evaluate(([i, y]) => window.__f.programa(i, y), [id, x]).then(() => espera(150));
const nova = (p) => p.locator('.fr-nova'), nomes = (p) => p.locator('.fr-agentes label b').allInnerTexts(), marcado = (p) => p.locator('.fr-agentes label.on b').allInnerTexts();
const abreNova = async (p) => { await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await nova(p).waitFor(); await espera(500); };
const comecar = (p) => nova(p).getByRole('button', { name: 'Começar' });

const casos = {
  async nova() {
    for (const tema of ['light', 'dark']) {
      const t = await abrirTela(nav, { montar: UMA, cfg: { programas: VARIOS, tema } }), { p } = t; await abreNova(p);
      igual(await nomes(p), ['Claude Code', 'Codex', 'Cursor', 'GitHub Copilot'], 'só quem está neste computador'); igual(await marcado(p), ['Claude Code'], 'o primeiro pronto já vem escolhido');
      ok(await p.locator('.fr-outro').innerText().then((x) => /Preparar outro/.test(x) && /Antigravity/.test(x)), 'e um caminho para preparar o que falta'); await p.getByLabel('O que você quer?').fill('Coloque um campo de busca na lista de clientes.'); await foto(p, `nova-${tema}`);
      if (tema === 'dark') { await t.fecha(); continue; }
      // sem conta: avisa, e a janela dos agentes abre por cima, já na entrada da conta
      await p.locator('.fr-agentes label', { hasText: 'Cursor' }).click(); ok(await nova(p).getByText('Falta entrar na conta do Cursor.', { exact: false }).isVisible() && await comecar(p).isEnabled(), 'escolheu quem está sem conta: avisa, sem impedir');
      igual(await nova(p).getByText('Quanto pensar').count(), 0, 'o Cursor não tem "Quanto pensar"'); await nova(p).getByRole('button', { name: 'Entrar na conta' }).click(); await p.locator('.pr').waitFor(); await espera(700);
      ok(await p.evaluate(() => { const r = document.querySelector('.pr').getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + 40)?.closest('.pr'); }), 'a janela dos agentes fica por cima'); igual((await t.chamadas('preparo.rodar')).at(-1), ['cursor', 'entrar'], 'e já abre a entrada da conta'); ok(await p.locator('.pr [data-programa="cursor"] .pr-term').evaluate((e) => { const a = e.getBoundingClientRect(), b = e.closest('.pr-corpo').getBoundingClientRect(); return a.height > 60 && a.bottom <= b.bottom + 1 && a.top >= b.top; }), 'com o terminal inteiro à vista'); await foto(p, 'entrar');
      igual(await p.locator('.pr-passos').count(), 0, 'sem os outros passos'); await muda(p, 'cursor', { estado: 'pronto', rodando: null }); await p.locator('.pr-pe').getByRole('button', { name: 'Voltar à tarefa' }).click(); await p.locator('.pr').waitFor({ state: 'detached' });
      ok(await nova(p).isVisible() && (await p.getByLabel('O que você quer?').inputValue()).startsWith('Coloque um campo'), 'volta para a tarefa com o texto inteiro'); igual([await marcado(p), await nova(p).getByText('Falta entrar', { exact: false }).count()], [['Cursor'], 0], 'com o Cursor escolhido e pronto'); igual(await p.getByText('Você volta aqui em Ajuda').count(), 0, 'sem aviso de "Continuar depois"');
      // preparar outro, e o Esc fecha só a janela de cima
      await p.locator('.fr-outro').click(); await p.locator('.pr').waitFor(); await espera(400); await p.locator('.pr h2').click(); await p.keyboard.press('Tab'); igual(await p.evaluate(() => !!document.activeElement?.closest('.pr')), true, 'o teclado fica na janela de cima'); await p.keyboard.press('Escape'); await p.locator('.pr').waitFor({ state: 'detached' }); ok(await nova(p).isVisible(), 'Esc fecha só a de cima');
      // o modelo é de cada agente
      await p.locator('.fr-agentes label', { hasText: 'Claude Code' }).click(); await nova(p).getByText('Mais opções').click(); await nova(p).getByLabel('Modelo').selectOption({ index: 1 }); ok(await nova(p).getByLabel('Modelo').inputValue() !== '', 'modelo escolhido'); await p.locator('.fr-agentes label', { hasText: 'Copilot' }).click(); await espera(150); igual(await nova(p).getByLabel('Modelo').inputValue(), '', 'trocou de agente: o modelo volta ao padrão dele');
      await comecar(p).click(); await nova(p).waitFor({ state: 'detached' }); igual((await t.chamadas('criar')).map(([x]) => [x.agente, x.modelo, x.esforco]), [['copilot', '', '']], 'começa com quem a pessoa escolheu');
      await p.locator('.fr-painel:not([inert])').waitFor(); await p.locator('.fr-painel:not([inert])').getByRole('button', { name: 'Fechar', exact: true }).click(); await p.locator('.fr-painel:not([inert])').waitFor({ state: 'detached' }); await abreNova(p); igual(await marcado(p), ['GitHub Copilot'], 'a próxima já vem com o último usado'); await nova(p).getByRole('button', { name: 'Cancelar' }).click(); erros.push(...t.erros); await t.fecha();
    }
  },
  async procura() {
    const t = await abrirTela(nav, { montar: UMA, cfg: { programas: PC({}, 'procurando') } }), { p } = t; await abreNova(p); await p.getByLabel('O que você quer?').fill('x');
    ok(await p.getByText('Procurando os agentes deste computador…').isVisible() && await comecar(p).isDisabled(), 'procurando: diz e espera'); await muda(p, 'copilot', { estado: 'instalado' }); igual([await nomes(p), await marcado(p)], [['GitHub Copilot'], []], 'quem respondeu primeiro não é escolhido sozinho');
    await muda(p, 'claude', { estado: 'falta' }); await muda(p, 'codex', { estado: 'pronto' }); igual(await marcado(p), ['Codex'], 'escolhe o primeiro da ordem quando dá para saber'); ok(await comecar(p).isEnabled(), 'e já dá para começar'); for (const id of ['cursor', 'antigravity']) await muda(p, id, { estado: 'pronto' }); igual(await marcado(p), ['Codex'], 'e não troca mais');
    erros.push(...t.erros); await t.fecha();
    const n = await abrirTela(nav, { montar: UMA, cfg: { programas: PC({ git: 'pronto' }) } }); await abreNova(n.p); ok(await n.p.locator('.fr-outro').innerText().then((x) => /Preparar um agente/.test(x)) && await comecar(n.p).isDisabled(), 'nenhum agente: o caminho é preparar um'); await foto(n.p, 'nenhum'); erros.push(...n.erros); await n.fecha();
  },
  async barra() {
    for (const [w, h] of [[1440, 900], [1024, 640]]) {
      const t = await abrirTela(nav, { montar: UMA, onde: 'workspace', w, h, cfg: { programas: VARIOS } }), { p } = t, sel = p.locator('.fr-comando .fr-quem');
      igual(await sel.innerText(), 'Claude Code', `${w}: a barra mostra quem faz`); await sel.click(); await p.locator('.sel-menu').waitFor(); await espera(250); await foto(p, `barra-${w}`);
      igual((await p.locator('.sel-opt').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim().toLowerCase()), ['claude code', 'codex', 'cursor falta a conta', 'github copilot', '+ preparar outro agente'], `${w}: as opções`);
      const m = await p.locator('.sel-menu').boundingBox(); ok(m.y >= 0 && m.y + m.height <= h && m.x + m.width <= w, `${w}: o menu cabe na tela`);
      await p.getByRole('option', { name: 'Codex' }).click(); await p.getByLabel('O que você quer no projeto?').fill('Mude o preço'); await p.locator('.fr-comando').getByRole('button', { name: 'Começar' }).click(); await espera(500); igual((await t.chamadas('criar')).at(-1)?.[0].agente, 'codex', `${w}: começa com o Codex`);
      await sel.click(); await p.getByRole('option', { name: /Preparar outro/ }).click(); await p.locator('.pr').waitFor(); await p.keyboard.press('Escape'); await p.locator('.pr').waitFor({ state: 'detached' }); igual(await sel.innerText(), 'Codex', `${w}: a escolha fica`); erros.push(...t.erros); await t.fecha();
    }
    // sem agente nenhum, a barra leva para preparar; e começar sem agente não perde o texto
    const n = await abrirTela(nav, { montar: UMA, onde: 'workspace', cfg: { programas: PC({ git: 'pronto' }) } }); await n.p.getByLabel('O que você quer no projeto?').fill('Mude o preço'); ok(await n.p.locator('.fr-comando').getByRole('button', { name: 'Preparar um agente' }).isVisible(), 'sem agente: preparar um');
    await n.p.locator('.fr-comando').getByRole('button', { name: 'Começar' }).click(); await n.p.locator('.pr').waitFor(); igual([(await n.chamadas('criar')).length, await n.p.getByLabel('O que você quer no projeto?').inputValue()], [0, 'Mude o preço'], 'começar sem agente abre a preparação, com o texto guardado'); erros.push(...n.erros); await n.fecha();
  },
  async passar() {
    const LIM = 'O limite do seu plano da IA foi atingido. Espere renovar e continue daqui.';
    const monta = (F) => { F.lista = [F.tarefa('a', { titulo: 'Tela de pagamento', atividade: 'falhou', limite: true, falha: 'O limite do seu plano da IA foi atingido. Espere renovar e continue daqui.', ...F.com(F.arqs(3)) }), F.tarefa('b', { titulo: 'Relatório', agente: 'cursor', atividade: 'abrindo', naTela: 'conta' }), F.tarefa('c', { titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto.', ...F.com(F.arqs(2)) })]; };
    const t = await abrirTela(nav, { montar: monta, cfg: { programas: VARIOS } }), { p } = t, cartao = (n) => p.locator('.fr-cartao', { hasText: n });
    await espera(300); ok(await cartao('Tela de pagamento').getByRole('button', { name: 'Continuar com o Codex' }).isVisible() && await cartao('Tela de pagamento').getByText(LIM).isVisible(), 'limite do plano: a outra assinatura continua'); ok(await cartao('Relatório').getByRole('button', { name: 'Entrar na conta' }).isVisible() && await cartao('Relatório').getByText('Falta entrar na conta').isVisible(), 'falta a conta: o cartão diz e leva'); await foto(p, 'cartoes');
    await cartao('Tela de pagamento').locator('.fr-titulo').click(); await p.locator('.fr-painel:not([inert])').waitFor(); await espera(500); ok(await p.locator('.fr-painel .fr-decide').getByRole('button', { name: 'Continuar com o Codex' }).isVisible() && await p.locator('.fr-painel:not([inert])').getByRole('button', { name: 'Tentar de novo' }).isVisible(), 'no painel também'); await foto(p, 'limite');
    await p.locator('.fr-painel .fr-decide').getByRole('button', { name: 'Continuar com o Codex' }).click(); await espera(500); igual((await t.chamadas('passar')).at(-1), ['a', 'codex', ''], 'passa com um clique'); ok(await p.locator('.fr-painel .fr-ficha').innerText().then((x) => x.includes('Codex') && x.includes('Antes')) && await p.locator('.fr-painel .fr-antes [data-agente="claude"]').count() === 1, 'a ficha diz quem faz e quem fez antes'); await foto(p, 'passou'); await p.keyboard.press('Escape');
    // sem conta: o terminal, com o que fazer nele
    await cartao('Relatório').getByRole('button', { name: 'Entrar na conta' }).click(); await p.locator('.fr-painel .fr-xterm').waitFor(); await espera(500); ok(await p.locator('.fr-painel .fr-aviso').innerText().then((x) => /Falta entrar na conta do Cursor/.test(x) && /Aperte qualquer tecla/.test(x)), 'diz o que fazer no terminal'); ok(await p.locator('.fr-painel .fr-aviso').getByRole('button', { name: 'Continuar com o Claude Code' }).isVisible(), 'ou outra assinatura continua'); await foto(p, 'conta'); await p.locator('.fr-painel:not([inert])').getByRole('button', { name: 'Fechar', exact: true }).click(); await p.locator('.fr-painel:not([inert])').waitFor({ state: 'detached' });
    // no recado: outro agente assume, com ou sem texto
    await cartao('Tela de login').locator('.fr-titulo').click(); await p.locator('.fr-painel:not([inert])').waitFor(); await espera(500); const env = p.locator('.fr-para'), campo = p.locator('.fr-painel:not([inert])').getByLabel('Pedir ajuste ao agente'); ok(await env.getByRole('button', { name: 'Pedir ajuste' }).isDisabled(), 'sem texto não há ajuste');
    await env.locator('.fr-quem').click(); await p.getByRole('option', { name: 'GitHub Copilot' }).click(); ok(await env.getByRole('button', { name: 'Passar tarefa' }).isEnabled() && (await campo.getAttribute('placeholder')).startsWith('O GitHub Copilot lê'), 'outro agente: passa a tarefa, mesmo sem texto'); await foto(p, 'recado'); await campo.fill('Falta o botão de sair'); await env.getByRole('button', { name: 'Passar tarefa' }).click(); await espera(500);
    igual((await t.chamadas('passar')).at(-1), ['c', 'copilot', 'Falta o botão de sair'], 'com o recado'); igual((await t.chamadas('mandar')).length, 0, 'e não manda para o antigo'); erros.push(...t.erros); await t.fecha();
    // por dentro da tarefa, o mesmo seletor
    const d = await abrirTela(nav, { montar: monta, onde: '/frota?dentro=t:c', cfg: { programas: VARIOS } }), b = d.p.locator('.fr-comando'); await b.locator('.fr-quem').click(); await d.p.getByRole('option', { name: 'Codex' }).click(); await espera(200); await foto(d.p, 'dentro'); await b.getByRole('button', { name: 'Passar tarefa' }).click(); await espera(400); igual((await d.chamadas('passar')).at(-1), ['c', 'codex', ''], 'por dentro da tarefa também'); erros.push(...d.erros); await d.fecha();
    // uma assinatura só: continua como antes, e oferece preparar outra
    const s = await abrirTela(nav, { montar: monta, cfg: { programas: PC({ git: 'pronto', claude: 'pronto' }) } }); await s.p.locator('.fr-cartao', { hasText: 'Tela de pagamento' }).getByRole('button', { name: 'Continuar', exact: true }).waitFor(); await s.p.locator('.fr-cartao', { hasText: 'Tela de pagamento' }).locator('.fr-titulo').click(); await espera(500); ok(await s.p.locator('.fr-painel:not([inert])').getByRole('button', { name: 'Continuar de onde parou' }).isVisible() && await s.p.locator('.fr-painel:not([inert])').getByRole('button', { name: 'Preparar outro agente' }).isVisible(), 'só uma assinatura: esperar ou preparar outra'); erros.push(...s.erros); await s.fecha();
  },
  async proposta() {
    // a IA sugere um agente: vale se ele estiver pronto aqui; se não estiver, faz quem a pessoa costuma usar
    const P = (id, titulo, agente) => ({ id, root: '/p/loja', projeto: 'loja', titulo, pedido: titulo, em: Date.now(), ...(agente ? { agente } : {}) }), propostas = [P('p1', 'Tela de busca', 'codex'), P('p2', 'Tela de ajuda', 'cursor'), P('p3', 'Tela de sair')];
    const t = await abrirTela(nav, { montar: UMA, cfg: { programas: VARIOS }, ls: { 'trama.frota.ia': JSON.stringify({ propostas, pareceres: {} }) } }), { p } = t, card = (n) => p.locator('.fr-proposta', { hasText: n }), quem = (n) => card(n).locator('header [data-agente]').getAttribute('data-agente');
    igual([await quem('Tela de busca'), await quem('Tela de ajuda'), await quem('Tela de sair')], ['codex', 'claude', 'claude'], 'quem aparece em cada proposta'); await foto(p, 'propostas');
    await card('Tela de busca').getByRole('button', { name: 'Começar' }).click(); await espera(500); igual((await t.chamadas('criar')).at(-1)?.[0].agente, 'codex', 'começa com o sugerido'); await card('Tela de ajuda').getByRole('button', { name: 'Ajustar' }).click(); await nova(p).waitFor(); await espera(400); igual((await marcado(p)).length, 1, 'ao ajustar, a pessoa vê e troca quem faz'); erros.push(...t.erros); await t.fecha();
  },
};
await Promise.all((qual && qual !== '-' ? [qual] : Object.keys(casos)).map((c) => casos[c]().catch((e) => erros.push(`${c}: ${String(e.message).split('\n').slice(0, 4).join(' | ')}`))));
await nav.close(); console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
