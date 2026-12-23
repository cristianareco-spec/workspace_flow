/**
 * A conversa da tarefa e o que cada projeto deixa rodar sem perguntar (0.41), na tela, com uma ponte de mentira.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/conversa-tarefa-tela-0.41.mjs [ler|ajudantes|rolar|permitir|site] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), { montarConversa: montar } = req('./apoio/conversa-exemplo.cjs');
const [qual, pasta] = process.argv.slice(2), erros = [], nav = await chromium.launch();
const ok = (v, o) => { if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const foto = async (p, n) => { if (pasta) { await espera(350); await p.screenshot({ path: `${pasta}/${n}.png` }); } };
const abre = async (p, nome = 'Busca de clientes') => { await p.locator('.fr-cartao .fr-titulo', { hasText: nome }).click(); await p.locator('.fr-painel').waitFor(); await p.getByRole('tab', { name: 'Conversa' }).click(); await p.locator('.fcv li').first().waitFor(); await espera(350); };
const doFim = (p) => p.locator('.fcv').evaluate((c) => Math.round(c.scrollHeight - c.scrollTop - c.clientHeight));

const casos = {
  async ler() {
    for (const [w, h, tema] of [[1440, 900, 'light'], [1440, 900, 'dark'], [1024, 640, 'light'], [1024, 640, 'dark']]) {
      const t = await abrirTela(nav, { montar, w, h, cfg: { tema } }), { p } = t, n = `${w} ${tema}`; await abre(p);
      igual(await p.locator('.fcv > ol > li').evaluateAll((l) => l.map((x) => (x.classList.contains('fcv-passou') ? 'passou' : x.classList.contains('voce') ? 'voce' : 'agente'))), ['voce', 'agente', 'voce', 'agente', 'passou', 'voce', 'agente'], `${n}: a ordem das falas`);
      const txt = await p.locator('.fcv').innerText(); for (const x of ['Coloque um campo de busca', 'Claude Code', 'Codex', 'O limite do seu plano acabou por agora.', 'O Codex assumiu a tarefa', 'o_nome_do_campo', 'Conferiu e falhou']) ok(txt.includes(x), `${n}: falta “${x}”`);
      ok(!/```|\|---|##|\*\*/.test(txt), `${n}: sobrou marca de Markdown na tela`); igual([await p.locator('.fcv pre').innerText(), await p.locator('.fcv table tr').count(), await p.locator('.fcv a').getAttribute('href')], ['npm run dev', 3, 'https://exemplo.com/busca'], `${n}: código, tabela e link`);
      ok(await doFim(p) < 4, `${n}: abre no fim, onde está o que acontece agora`); igual([await p.locator('.fcv-fez.vivo li').allInnerTexts().then((l) => l.map((x) => x.replace(/\s+/g, ' ').trim())), await p.locator('.fcv-fez.vivo .agora').count()], [['Leu 3 arquivos Clientes.tsx', 'Editou busca.ts', 'Conferindo npm test'], 1], `${n}: o que ele faz agora`);
      // contraste de verdade (WCAG) em cada texto que tem cor própria
      const c = await p.locator('.fcv').evaluate((e) => { const nums = (x) => x.match(/[\d.]+/g).map(Number), luz = ([r, g, b]) => [r, g, b].map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); const fundo = (x) => { for (let y = x; y; y = y.parentElement) { const b = nums(getComputedStyle(y).backgroundColor); if (b.length === 3 || b[3] === 1) return b; } return [255, 255, 255]; }; return ['.voce .fcv-balao', '.agente .fcv-balao p', '.fcv-balao a', '.fcv-balao pre', '.fcv-fez .mais button', '.fcv-fez code', '.fcv-fez .ruim b', 'time', '.fcv-passou', '.fcv-fim.ruim'].map((q) => { const x = e.querySelector(q); if (!x) return [q, 0]; const a = luz(nums(getComputedStyle(x).color)), b = luz(fundo(x)); return [q, Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 10) / 10]; }); });
      ok(c.every(([, v]) => v >= 4.5), `${n}: contraste ${JSON.stringify(c.filter(([, v]) => v < 4.5))}`);
      // muitos passos ficam dobrados, e um clique mostra todos
      const primeira = p.locator('.fcv-fala.agente').first(); igual(await primeira.locator('.fcv-fez li').count(), 7, `${n}: seis passos e o "mais"`); await primeira.getByRole('button', { name: 'Mais 3 passos antes' }).click(); igual(await primeira.locator('.fcv-fez li').count(), 9, `${n}: todos os passos`);
      // nada passa da largura do painel, e as abas cabem numa linha
      igual(await p.locator('.fr-painel').evaluate((e) => { const c = e.querySelector('.fcv'), l = [...e.querySelectorAll('.seg [role=tab]')].map((x) => Math.round(x.getBoundingClientRect().top)); return [c.scrollWidth <= c.clientWidth, new Set(l).size, l.length]; }), [true, 1, 4], `${n}: cabe`);
      await foto(p, `fim-${w}-${tema}`); await p.locator('.fcv').evaluate((c) => { c.scrollTop = 0; }); await foto(p, `comeco-${w}-${tema}`); erros.push(...t.erros.map((e) => `${n}: ${e}`)); await t.fecha();
    }
    // no Workspace, o card aberto mostra a mesma conversa
    const t = await abrirTela(nav, { montar, onde: 'workspace', cfg: {} }), { p } = t; await p.locator('.tt-tarefa', { hasText: 'Busca de clientes' }).first().dblclick(); await espera(900); const aba = p.getByRole('tab', { name: 'Conversa' }).first(); ok(await aba.isVisible().catch(() => false), 'Workspace: a aba existe'); if (await aba.isVisible().catch(() => false)) { await aba.click(); await p.locator('.fcv li').first().waitFor(); await foto(p, 'workspace'); } erros.push(...t.erros); await t.fecha();
  },
  /** O agente encerrou a própria vez e os ajudantes continuam: nada de "pronto para revisar", e a conversa diz o que se espera. */
  async ajudantes() {
    const poe = (F) => { const y = F.lista[0], em = Date.now(); Object.assign(y, { agente: 'claude', viva: true, atividade: 'trabalhando', desde: em, ultimoSinal: em, fazendo: 'Esperando 2 ajudantes', falas: 2, permissao: undefined, passos: [{ n: 1, tipo: 'voce', alvo: '', em }, { n: 2, tipo: 'ajudante', alvo: 'Escreve os testes', em, ok: true }, { n: 3, tipo: 'segue', alvo: '', em }] }); F.conversas[y.id] = [{ em, de: 'voce', texto: 'Coloque um campo de busca' }, { em, de: 'agente', quem: 'claude', texto: 'A parte principal está pronta. Dois ajudantes escrevem os testes.', passos: [{ tipo: 'ajudante', alvo: 'Escreve os testes', ok: true }], fim: 'segue' }]; };
    for (const [w, h, tema] of [[1440, 900, 'light'], [1024, 640, 'dark']]) {
      const t = await abrirTela(nav, { montar, w, h, cfg: { tema } }), { p } = t, n = `${w} ${tema}`; await t.muda(poe); await abre(p); const cartao = p.locator('.fr-cartao', { hasText: 'Busca de clientes' }).first(), diz = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
      ok(/Trabalhando/.test(await diz(cartao)) && !/Revisar|Juntar/.test(await diz(cartao)), `${n}: o cartão continua em trabalhando: ${await diz(cartao)}`);
      const c = await diz(p.locator('.fcv')); ok(/Os ajudantes continuaram o trabalho\./.test(c) && /Esperando 2 ajudantes…/.test(c), `${n}: a conversa diz o que se espera: ${c}`); ok(!/Juntar ao projeto/.test(await diz(p.locator('.fr-painel'))), `${n}: não oferece juntar`);
      await foto(p, `ajudantes-${w}-${tema}`); await p.getByRole('tab', { name: 'Resumo' }).click(); await espera(300); await foto(p, `ajudantes-resumo-${w}-${tema}`); erros.push(...t.erros.map((e) => `${n}: ${e}`)); await t.fecha();
    }
  },
  async rolar() {
    const t = await abrirTela(nav, { montar, cfg: {} }), { p } = t; await abre(p); const soma = (texto) => t.muda((F, x) => { const y = F.lista[0]; F.conversas[y.id].push({ em: Date.now(), de: 'agente', quem: 'codex', texto: x, passos: [], fim: 'terminou' }); y.falas++; y.atividade = 'parado'; F.emitir(); }, texto);
    await soma('Primeira resposta nova\n\nlinha\n\nlinha\n\nlinha'); await p.getByText('Primeira resposta nova').waitFor(); await espera(200); ok(await doFim(p) < 4, 'quem está no fim acompanha'); igual(await p.locator('.fcv-fez.vivo').count(), 0, 'terminou: a vez de agora some');
    await p.locator('.fcv').evaluate((c) => { c.scrollTop = 40; }); await espera(150); await soma('Segunda resposta nova'); await p.getByText('Segunda resposta nova').waitFor({ state: 'attached' }); await espera(200); igual(await p.locator('.fcv').evaluate((c) => Math.round(c.scrollTop)), 40, 'quem subiu para reler não é puxado');
    // a conversa não abriu: diz por quê, e as outras abas continuam
    await t.muda((F) => { window.trama.frota.conversa = () => Promise.reject(new Error('Tarefa não encontrada.')); F.lista[1].falas = 1; F.emitir(); }); await p.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await p.locator('.fr-painel').waitFor({ state: 'detached' }); await p.locator('.fr-cartao', { hasText: 'Outra' }).click(); await p.getByRole('tab', { name: 'Conversa' }).click(); await p.locator('.fr-painel [role=alert]').waitFor(); await p.getByRole('tab', { name: 'Resumo' }).click(); ok(await p.locator('.fr-pedido').isVisible(), 'o resumo continua'); erros.push(...t.erros); await t.fecha();
  },
  async permitir() {
    const comPedido = (F) => { F.lista = [F.tarefa('a', { titulo: 'Testes', falas: 1, atividade: 'permissao', permissao: F.pedido('p1', 'npm test'), passos: [{ n: 1, tipo: 'voce', alvo: '', em: Date.now() - 9000 }, { n: 2, tipo: 'conferiu', alvo: 'npm test', em: Date.now() - 3000, pediu: true }] })]; F.liberados = { '/p/loja': ['npm run lint'] }; };
    for (const [w, h, tema] of [[1440, 900, 'light'], [1024, 640, 'dark']]) {
      const t = await abrirTela(nav, { montar: comPedido, w, h, cfg: { tema } }), { p } = t; await espera(1200); await foto(p, `cartao-${w}-${tema}`);
      ok(await p.locator('.fr-cartao .fr-perm').evaluate((e) => e.scrollWidth <= e.clientWidth && [...e.querySelectorAll('button')].every((b) => b.getBoundingClientRect().right <= e.getBoundingClientRect().right + 1)), `${w}: os botões cabem no card`);
      await abre(p, 'Testes'); ok(await p.locator('.fcv .fr-perm').isVisible() && await p.locator('.fcv .agora').count() === 0, `${w}: o pedido aparece na conversa, uma vez só`); await espera(900); await foto(p, `pede-${w}-${tema}`);
      await p.locator('.fcv .fr-perm').getByRole('button', { name: 'Sempre neste projeto' }).click(); await espera(300); igual(await t.chamadas('responder'), [['a', 'p1', 'projeto']], `${w}: a resposta vale para o projeto`);
      await p.getByRole('tab', { name: 'Resumo' }).click(); const lista = p.locator('.fr-painel .fr-sem'); await lista.waitFor(); await foto(p, `sem-${w}-${tema}`); await lista.getByRole('button', { name: 'Voltar a perguntar antes de npm run lint' }).click(); await lista.waitFor({ state: 'detached' }); igual(await t.chamadas('tirarLiberado'), [['/p/loja', 'npm run lint']], `${w}: dá para tirar`);
      erros.push(...t.erros); await t.fecha();
    }
    // já estava liberado e o arquivo mudou: o pedido volta e diz qual
    { const t = await abrirTela(nav, { montar: (F) => { F.lista = [F.tarefa('a', { titulo: 'Testes', atividade: 'permissao', permissao: { ...F.pedido('p1', 'npm test'), mudou: 'pacotes/api/package.json' } })]; }, w: 1024, h: 640, cfg: {} }), { p } = t, linha = p.locator('.fr-cartao .fr-mudou'); await linha.waitFor(); await espera(900); igual(await linha.innerText(), 'Você já liberou este comando, mas pacotes/api/package.json mudou depois. Confira de novo.', 'diz o que mudou'); ok(await p.locator('.fr-cartao .fr-perm').evaluate((e) => e.scrollWidth <= e.clientWidth), 'e cabe no card'); await foto(p, 'mudou'); erros.push(...t.erros); await t.fecha(); }
    // na hora de criar, a pessoa vê o que aquele projeto já deixa
    const t = await abrirTela(nav, { montar: comPedido, cfg: {} }), { p } = t; await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await p.locator('.fr-nova').waitFor(); await espera(600); ok(await p.locator('.fr-nova .fr-sem code').innerText() === 'npm run lint', 'Nova tarefa mostra a lista do projeto'); await foto(p, 'nova'); erros.push(...t.erros); await t.fecha();
  },
  async site() {
    // no site, os exemplos também têm conversa, sem nada para responder
    const t = await abrirTela(nav, { onde: 'quadro' }), { p } = t, vistos = [], l = p.locator('.fr-cartao:not(.fr-proposta) .fr-titulo'); await l.first().waitFor(); // proposta da IA ainda não é tarefa
    for (let i = 0; i < await l.count(); i++) { await l.nth(i).click(); await p.locator('.fr-painel').waitFor(); await p.getByRole('tab', { name: 'Conversa' }).click(); await p.locator('.fcv li').first().waitFor(); vistos.push(await p.locator('.fcv > ol > li').count()); if (i === 1) await foto(p, 'site'); await p.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await p.locator('.fr-painel').waitFor({ state: 'detached' }); }
    ok(vistos.length > 1 && vistos.every((n) => n >= 1), `site: ${vistos}`); erros.push(...t.erros); await t.fecha();
  },
};
for (const [n, f] of Object.entries(casos)) if (!qual || qual === n) await f().catch((e) => erros.push(`${n}: ${e.stack?.slice(0, 700)}`));
await nav.close(); console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
