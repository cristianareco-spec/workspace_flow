/**
 * Primeira abertura na tela (0.41): abre sozinha uma vez, os estados mudam na hora, o projeto chega à Frota e nada se perde ao fechar.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/preparo-tela-0.41.mjs [primeira|agentes|projeto|clone|boas|calma] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const [qual, pasta] = process.argv.slice(2), erros = [], nav = await chromium.launch();
const ok = (v, o) => { if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const PROG = (x = {}) => ['git', 'gh', 'claude', 'codex', 'cursor', 'opencode', 'antigravity', 'copilot', 'aider', 'gemini'].map((id) => ({ id, estado: 'falta', ...x[id] }));
const PRONTO = { estado: 'pronto', versao: '2.1.0' }, BOM = PROG({ git: PRONTO, gh: { estado: 'entrar' }, claude: PRONTO, codex: { estado: 'entrar' } }), NUNCA = { 'trama-preparo': '{"v":1}' }, vazio = () => {};
const com = (programas, resto = {}) => ({ montar: vazio, ...resto, cfg: { programas, ...resto.cfg } });
const jan = (p) => p.locator('.pr'), prog = (p, id) => p.locator(`.pr [data-programa="${id}"]`), estado = async (p, id) => prog(p, id).getAttribute('data-estado'), fio = (p, id) => p.locator(`.pr [data-fio="${id}"]`).getAttribute('data-jeito'), faixa = (p, id) => p.locator(`.pr [data-faixa="${id}"]`).getAttribute('data-jeito');
const pe = (p, n) => p.locator('.pr-pe').getByRole('button', { name: n, exact: true }), foto = async (p, n) => { if (pasta) { await espera(350); await p.screenshot({ path: `${pasta}/${n}.png` }); } };
const abre = async (p) => { await p.getByRole('button', { name: 'Novo projeto' }).first().click(); await jan(p).waitFor(); await espera(300); };
const passo = (p, n) => p.locator('.pr-passos').getByRole('button', { name: n }).click();

const casos = {
  async primeira() {
    // primeira vez na Frota, sem tarefas: aparece sozinha, uma vez só
    const t = await abrirTela(nav, com(BOM, { ls: NUNCA })), { p } = t; await jan(p).waitFor(); await espera(1800); await foto(p, 'primeira');
    ok(await p.getByRole('heading', { name: 'Que agentes você usa?' }).isVisible(), 'abre no passo dos agentes'); ok(!(await jan(p).innerText()).includes('demonstração'), 'no app não fala em demonstração');
    igual(await p.evaluate(() => document.activeElement?.closest('.pr') !== null), true, 'o teclado entra na janela'); for (let i = 0; i < 40; i++) await p.keyboard.press('Tab'); igual(await p.evaluate(() => !!document.activeElement?.closest('.pr')), true, 'e o Tab não sai dela');
    await p.keyboard.press('Escape'); await jan(p).waitFor({ state: 'detached' }); ok(await p.getByText('Você volta aqui em Ajuda').isVisible(), 'fechar no meio conta onde ela fica');
    await p.locator('.sb-item', { hasText: 'Pessoas' }).click(); await espera(300); await p.locator('.sb-item', { hasText: 'Frota' }).click(); await espera(900); igual(await jan(p).count(), 0, 'não abre de novo sozinha');
    await p.locator('.sb-item', { hasText: 'Ajuda' }).click(); await p.getByRole('button', { name: 'Preparar os agentes' }).click(); await jan(p).waitFor(); await p.keyboard.press('Escape'); await jan(p).waitFor({ state: 'detached' });
    await p.locator('.sb-item', { hasText: 'Ajustes' }).click(); await p.getByRole('button', { name: 'Chaves de API das IAs' }).click(); await p.getByRole('button', { name: 'Preparar os agentes' }).click(); await jan(p).waitFor(); erros.push(...t.erros); await t.fecha();
    // quem já trabalha com a Frota não é interrompido
    const u = await abrirTela(nav, com(BOM, { ls: NUNCA, montar: (F) => { F.lista = [F.tarefa('a')]; } })); await espera(900); igual(await jan(u.p).count(), 0, 'com tarefas, não interrompe'); await u.fecha();
    // no site só abre a pedido, e diz que é exemplo
    const w = await abrirTela(nav, { ls: NUNCA }); await espera(700); igual(await jan(w.p).count(), 0, 'no site não abre sozinha'); await abre(w.p); await passo(w.p, 'Os agentes'); await espera(600); ok(await w.p.getByText('Isto é uma demonstração.', { exact: false }).first().isVisible(), 'no site diz que é demonstração'); erros.push(...w.erros); await w.fecha();
  },
  async agentes() {
    const t = await abrirTela(nav, com(PROG({ git: { estado: 'procurando' }, claude: { estado: 'procurando' }, codex: { estado: 'procurando' } }), { ls: NUNCA })), { p } = t; await jan(p).waitFor(); await espera(500);
    const muda = (id, x) => p.evaluate(([i, y]) => window.__f.programa(i, y), [id, x]).then(() => espera(120));
    igual([await fio(p, 'claude'), await faixa(p, 'git')], ['procurando', 'procurando'], 'procurando: fio pontilhado'); ok(await p.getByText('Procurando os agentes…').isVisible(), 'o motivo aparece no rodapé'); ok(await pe(p, 'Pular este passo').isVisible(), 'dá para pular');
    await muda('git', { estado: 'falta' }); await muda('claude', { estado: 'falta' }); await muda('codex', { estado: 'falta' }); ok(await p.getByText('Falta o Git e um agente.').isVisible(), 'diz o que falta'); igual(await fio(p, 'claude'), 'solto', 'falta: fio pendurado');
    ok(await prog(p, 'cursor').count() === 0, 'a lista começa curta'); await p.getByRole('button', { name: /Ver mais 6 agentes/ }).click(); ok(await prog(p, 'cursor').isVisible() && await prog(p, 'aider').count() === 1, 'e mostra todos a pedido');
    await prog(p, 'claude').getByRole('button', { name: 'Instalar' }).click(); await espera(400); igual((await t.chamadas('preparo.rodar'))[0], ['claude', 'instalar'], 'instalar chama o instalador oficial'); igual([await estado(p, 'claude'), await fio(p, 'claude')], ['instalar', 'puxando'], 'instalando: a luz corre no fio');
    ok(await prog(p, 'claude').locator('.term-host').isVisible() && await p.getByText('Instalador oficial do Claude Code').isVisible(), 'o terminal abre embaixo da linha'); await espera(500); igual(await prog(p, 'claude').locator('.term-host').evaluate((h) => h.querySelector('.xterm-screen').getBoundingClientRect().bottom <= h.getBoundingClientRect().bottom + 0.5), true, 'a última linha do terminal aparece inteira'); await foto(p, 'instalando');
    // Esc dentro do terminal é do programa, não da janela
    await prog(p, 'claude').locator('.term-host').click(); await p.keyboard.press('Escape'); await espera(200); ok(await jan(p).isVisible(), 'Esc no terminal não fecha a janela');
    await prog(p, 'claude').getByRole('button', { name: 'Página oficial' }).click(); igual((await t.chamadas('preparo.site'))[0], ['claude'], 'a página oficial fica à mão');
    await muda('claude', { estado: 'entrar', rodando: null }); igual([await fio(p, 'claude'), await prog(p, 'claude').locator('.term-host').count()], ['meio', 0], 'instalou: o terminal some e falta a conta');
    await prog(p, 'claude').getByRole('button', { name: 'Entrar na conta' }).click(); await espera(300); ok(await p.getByText('Esperando você entrar na conta').isVisible() && await p.getByText('O trama não vê a sua senha.', { exact: false }).isVisible(), 'espera a pessoa e diz que não vê a senha');
    await muda('claude', { estado: 'pronto', versao: '2.1.355', rodando: null }); igual([await estado(p, 'claude'), await fio(p, 'claude')], ['pronto', 'firme'], 'entrou: o fio estica na hora'); ok(await prog(p, 'claude').getByText('Versão 2.1.355').isVisible(), 'com a versão');
    ok(await p.getByText('Falta o Git.', { exact: true }).isVisible(), 'só falta o Git'); await muda('git', PRONTO); ok(await pe(p, 'Continuar').isVisible() && (await pe(p, 'Continuar').getAttribute('class')).includes(' p'), 'com um agente e o Git dá para seguir');
    // falhou: o terminal fica, com o motivo
    await prog(p, 'codex').getByRole('button', { name: 'Instalar' }).click(); await espera(200); await muda('codex', { rodando: { acao: 'instalar', terminal: 'preparo-codex-1', saiu: 1 } }); ok(await p.getByText('Não instalou. O motivo está no terminal').isVisible() && await prog(p, 'codex').locator('.term-host').count() === 1, 'falha: diz e deixa o terminal'); await prog(p, 'codex').getByRole('button', { name: 'Fechar o terminal' }).click(); await espera(200); igual(await prog(p, 'codex').locator('.term-host').count(), 0, 'e dá para fechar');
    // só com quem não trabalha na Frota
    await muda('claude', { estado: 'falta', versao: undefined }); await muda('cursor', { estado: 'instalado' }); ok(await p.getByText('O Cursor abre no terminal do quadro.', { exact: false }).isVisible(), 'avisa que a Frota precisa de outro');
    await p.getByRole('button', { name: 'Procurar de novo' }).click(); await espera(200); ok((await t.chamadas('preparo.lista')).some((a) => a[0] === true), 'procurar de novo confere tudo');
    const antes = (await t.chamadas('preparo.lista')).length; await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await espera(150); igual((await t.chamadas('preparo.lista')).length, antes + 1, 'voltar para o trama confere de novo');
    // passo das ferramentas: a mesma tela de conectar, por cima
    await passo(p, 'As ferramentas'); await p.locator('.pr [data-ligar="notion"]').waitFor(); await espera(500); await p.locator('.pr [data-ligar="notion"]').click(); await p.locator('.pr .itg-pback').waitFor(); await foto(p, 'ferramentas'); await p.keyboard.press('Escape'); await p.locator('.itg-pback').waitFor({ state: 'detached' }); ok(await jan(p).isVisible(), 'Esc fecha primeiro a ligação'); erros.push(...t.erros); await t.fecha();
  },
  async projeto() {
    const CON = [{ root: '/p/antiga', nome: 'antiga', conversas: 7, ultima: Date.now() - 86_400_000, agentes: ['claude', 'codex'], git: true }, { root: '/p/outra', nome: 'outra', conversas: 1, ultima: Date.now() - 9e8, agentes: ['codex'], git: true }];
    const novo = async (cfg = {}, montar = vazio) => { const t = await abrirTela(nav, { montar, cfg: { programas: BOM, ...cfg } }); await t.muda((F, l) => { F.conhecidos = l; }, CON); await abre(t.p); return t; };
    const t = await novo(), { p } = t; ok(await p.getByRole('heading', { name: 'Em que projeto eles vão trabalhar?' }).isVisible(), '"Novo projeto" abre direto no projeto'); ok(await pe(p, 'Terminar sem projeto').isVisible(), 'sem projeto também termina'); igual(await faixa(p, 'projeto'), 'solto', 'falta a faixa do projeto');
    await p.getByText('Você já usou agentes aqui').waitFor(); ok(await p.getByText('7 conversas. A última ontem').isVisible(), 'conta as conversas de antes');
    // pasta sem histórico
    await t.muda((F) => { F.pasta = '/p/velho'; F.projetos['/p/velho'] = { pronto: false }; }); await p.locator('[data-jeito="pasta"]').click(); await p.locator('[data-escolhido="velho"]').waitFor(); await espera(200); ok(await p.getByText('Ainda sem histórico de versões. A Frota precisa dele').isVisible() && await faixa(p, 'projeto') === 'meio', 'pasta sem histórico avisa, e a faixa dela não fecha'); await foto(p, 'projeto');
    await p.getByRole('button', { name: 'Criar histórico' }).click(); await espera(250); igual([(await t.chamadas('preparar'))[0], await p.getByRole('button', { name: 'Criar histórico' }).count()], [['/p/velho'], 0], 'e cria a pedido');
    igual(await faixa(p, 'projeto'), 'firme', 'a faixa do projeto fecha');
    // conversa antiga: a licença vem uma vez, no fim
    await p.locator('.pr-marca', { hasText: 'antiga' }).click(); igual((await t.chamadas('comecar.trazer')).length, 0, 'marcar não abre nada ainda'); await pe(p, 'Abrir 2 projetos na Frota').click(); await jan(p).waitFor({ state: 'detached' }); igual((await t.chamadas('comecar.trazer'))[0], [['/p/antiga']], 'a licença é pedida só para o que falta');
    await espera(1500); igual(new URL(p.url()).pathname, '/frota', 'vai para a Frota'); ok(await p.locator('.react-flow__node').filter({ hasText: 'velho' }).count() >= 1 && await p.locator('.react-flow__node').filter({ hasText: 'antiga' }).count() >= 1, 'os dois aparecem no Workspace, sem tarefa nenhuma'); await foto(p, 'projeto-frota');
    igual(await p.evaluate(() => JSON.parse(localStorage.getItem('trama-preparo')).feito), true, 'e fica marcado como feito'); erros.push(...t.erros); await t.fecha();
    // do zero, com um nome que já existe; depois certo, e abre por dentro
    const z = await novo(); await z.p.locator('[data-jeito="zero"]').click(); await z.p.getByLabel('Nome do projeto').fill('Loja da Ana'); ok(await z.p.locator('.pr-lugar').innerText().then((x) => x.includes('~/Projetos/loja-da-ana')), 'mostra a pasta que vai nascer'); await z.p.getByRole('button', { name: 'Trocar' }).click(); await espera(150); ok((await z.p.locator('.pr-lugar').innerText()).includes('~/Obras/'), 'e deixa trocar o lugar');
    await z.muda((F) => { F.negar = true; }); await z.p.getByRole('button', { name: 'Criar projeto' }).click(); await z.p.getByText('Já existe uma pasta com esse nome.').waitFor(); igual(await z.p.getByLabel('Nome do projeto').inputValue(), 'Loja da Ana', 'nome repetido: diz e não perde o que a pessoa digitou'); await z.muda((F) => { F.negar = false; }); await z.p.getByRole('button', { name: 'Criar projeto' }).click(); await z.p.locator('[data-escolhido="loja-da-ana"]').waitFor(); await pe(z.p, 'Abrir na Frota').click(); await espera(1500); ok(z.p.url().includes('dentro=p%3A%2Fcasa'), 'um projeto só abre por dentro: ' + z.p.url()); erros.push(...z.erros); await z.fecha();
    // licença negada: continua na tela, sem levar nada
    const n = await novo(); await n.muda((F) => { F.negar = true; }); await n.p.locator('.pr-marca', { hasText: 'antiga' }).click(); await pe(n.p, 'Abrir na Frota').click(); await espera(500); ok(await jan(n.p).isVisible() && await pe(n.p, 'Abrir na Frota').isEnabled(), 'negou a licença: continua na tela');
    // vários de uma vez
    await n.muda((F) => { F.negar = false; F.repos = [{ root: '/o/a', nome: 'a', ramo: 'main' }, { root: '/o/b', nome: 'b', ramo: 'dev' }, { root: '/o/c', nome: 'c' }]; }); await n.p.locator('[data-jeito="varios"]').click(); await n.p.getByText('Achei 3 projetos em ~/Obras').waitFor(); await n.p.locator('.pr-form .pr-marca').nth(1).click(); await n.p.getByRole('button', { name: 'Trazer 2 projetos' }).click(); await espera(300); igual((await n.chamadas('comecar.trazer')).at(-1), [['/o/a', '/o/c']], 'traz só os marcados'); igual(await n.p.locator('[data-escolhido]').count(), 2, 'e eles entram na lista');
    // fechar no meio não perde o que já entrou
    await n.p.locator('.pr-hd').getByRole('button', { name: 'Fechar' }).click(); await jan(n.p).waitFor({ state: 'detached' }); igual(await n.p.evaluate(() => JSON.parse(localStorage.getItem('trama.frota.projetos')).map((x) => (Array.isArray(x) ? x[0] : x.root ?? x))), ['/o/a', '/o/c'], 'fechar guarda os projetos que já entraram'); erros.push(...n.erros); await n.fecha();
    // agente solto
    const s = await novo(); await s.p.locator('.pr-jeitos [data-jeito="solto"]').click(); await espera(900); igual((await s.chamadas('comecar.solto')).length, 1, 'agente solto usa a pasta de rascunhos'); ok(await s.p.getByText('rascunhos').first().isVisible() && await s.p.locator('.fr-nova, [role=dialog]').first().isVisible(), 'e já abre a tarefa nova nela'); await foto(s.p, 'solto'); erros.push(...s.erros); await s.fecha();
  },
  async clone() {
    const t = await abrirTela(nav, { montar: vazio, cfg: { programas: BOM } }), { p } = t, URL = 'https://github.com/ana/loja-nova.git'; await abre(p); await p.locator('[data-jeito="clonar"]').click();
    const campo = p.getByLabel('Endereço do repositório'), clonar = p.locator('.pr-form').getByRole('button', { name: 'Clonar', exact: true }), anda = (x) => t.muda((F, y) => F.clonar(y), x).then(() => espera(200));
    await campo.fill('qualquer coisa'); ok(await clonar.isDisabled() && await p.getByText('Cole o endereço que aparece no botão Code').isVisible(), 'endereço estranho: explica e não deixa'); await campo.fill(URL); ok((await p.locator('.pr-lugar').innerText()).includes('~/Projetos/loja-nova'), 'mostra para onde vai');
    await clonar.click(); await espera(250); const barra = p.getByRole('progressbar', { name: 'Baixando loja-nova' }); ok(await barra.isVisible(), 'a barra aparece'); await anda({ fase: 'baixando', pct: 50, peso: '8 MB' }); const a = Number(await barra.getAttribute('aria-valuenow')); await anda({ pct: 90 }); const b = Number(await barra.getAttribute('aria-valuenow')); ok(a > 0 && b > a && b < 100, `anda com o que chegou: ${a}, ${b}`); igual(await faixa(p, 'projeto'), 'puxando', 'a trama cresce junto'); ok((await p.locator('.pr .tr-nome').last().innerText()).includes('loja-nova'), 'com o nome do projeto'); await foto(p, 'clonando');
    // sai do passo e volta: continua de onde está
    await passo(p, 'Os agentes'); await espera(400); await passo(p, 'O projeto'); await espera(400); ok(await barra.isVisible(), 'voltar ao passo mostra o mesmo download'); await anda({ estado: 'pronto', pct: 100, root: '/casa/Projetos/loja-nova' }); await p.locator('[data-escolhido="loja-nova"]').waitFor(); ok(await pe(p, 'Abrir na Frota').isVisible(), 'chegou: dá para abrir'); await p.getByRole('button', { name: 'Tirar loja-nova' }).click();
    // cancelar
    await p.locator('[data-jeito="clonar"]').click(); await campo.fill(URL); await clonar.click(); await espera(150); await p.getByRole('button', { name: 'Cancelar' }).click(); await espera(200); igual([(await t.chamadas('comecar.cancelar')).length, await barra.count(), await campo.inputValue()], [1, 0, URL], 'cancelar para e guarda o endereço');
    // repositório fechado: a conta do GitHub entra ali mesmo
    await p.locator('.pr-form').getByRole('button', { name: /Clonar|Tentar de novo/ }).click(); await espera(150); await anda({ estado: 'erro', erro: 'Este repositório é fechado. Entre na sua conta do GitHub e tente de novo.', fechado: true }); ok(await p.getByText('Este repositório é fechado.', { exact: false }).isVisible() && await p.locator('.pr-form [data-programa="gh"]').getByRole('button', { name: 'Entrar na conta' }).isVisible(), 'repositório fechado mostra o GitHub'); await foto(p, 'fechado'); ok(await p.getByRole('button', { name: 'Tentar de novo' }).isVisible(), 'e deixa tentar de novo');
    // fechar com o download no meio: continua, e avisa quando chega
    await p.getByRole('button', { name: 'Tentar de novo' }).click(); await espera(150); await pe(p, 'Deixar baixando').click(); await jan(p).waitFor({ state: 'detached' }); ok(await p.getByText('loja-nova continua baixando.', { exact: false }).isVisible(), 'fechar conta que continua'); igual((await t.chamadas('comecar.cancelar')).length, 1, 'e não cancela'); await anda({ estado: 'pronto', pct: 100, root: '/casa/Projetos/loja-nova' }); ok(await p.getByText('loja-nova chegou. Está na Frota.').isVisible(), 'avisa quando chega'); ok(await p.getByText('loja-nova está pronto.').isVisible(), 'e o quadro vazio já fala dele'); await foto(p, 'chegou'); erros.push(...t.erros); await t.fecha();
  },
  async boas() {
    const abrirBoas = async (x = {}) => { const t = await abrirTela(nav, { montar: vazio, onde: '/ajuda', cfg: { programas: BOM }, ...x }); await t.p.locator('.guia-bv').first().click(); await t.p.locator('.bv-fundo').waitFor(); await espera(500); return t; };
    const t = await abrirBoas(), { p } = t; ok(await p.getByRole('heading', { name: 'O que você quer fazer primeiro?' }).isVisible(), 'quem começa responde uma pergunta'); await espera(1500); await foto(p, 'boas-pergunta');
    await p.locator('[data-caminho="software"]').click(); await jan(p).waitFor(); await p.locator('.bv-fundo').waitFor({ state: 'detached' }); ok(await p.getByRole('heading', { name: 'Que agentes você usa?' }).isVisible(), 'criar software abre a preparação dos agentes'); await p.keyboard.press('Escape'); await espera(500); ok(await p.getByText('Primeiros passos').first().isVisible(), 'e os outros passos ficam na lista'); erros.push(...t.erros); await t.fecha();
    const u = await abrirBoas(); await u.p.locator('[data-caminho="trabalho"]').click(); await espera(500); await u.p.locator('.bv-passos button').nth(1).click(); await u.p.locator('.bv-ferr [data-ligar="notion"]').waitFor(); await espera(700); igual(await u.p.locator('.bv-ferr [data-ligar]').count(), 15, 'todas as ferramentas, com o logo delas'); igual(await u.p.evaluate(() => { const v = document.querySelector('.bv').getBoundingClientRect(), a = document.querySelector('.bv-anim'); return [[...document.querySelectorAll('.bv-ferr [data-ligar], .bv-ft button')].filter((b) => { const r = b.getBoundingClientRect(); return r.right > v.right || r.bottom > v.bottom; }).map((b) => b.textContent.slice(0, 20)), a.scrollWidth > a.clientWidth]; }), [[], false], 'tudo cabe, com o rodapé à vista'); await foto(u.p, 'boas-ferramentas');
    await u.p.locator('.bv-ferr [data-ligar="notion"]').click(); await u.p.locator('.itg-pback').waitFor(); await espera(300); await foto(u.p, 'boas-ligar'); await u.p.keyboard.press('Escape'); await u.p.locator('.itg-pback').waitFor({ state: 'detached' }); ok(await u.p.locator('.bv-fundo').isVisible(), 'Esc fecha primeiro a ligação'); await u.p.keyboard.press('Escape'); await u.p.locator('.bv-fundo').waitFor({ state: 'detached' }); erros.push(...u.erros); await u.fecha();
  },
  async calma() {
    // menos movimento, escuro e janela estreita: nada anda sozinho e nada sai da tela
    for (const [w, h] of [[1000, 640], [760, 700], [560, 760]]) {
      const t = await abrirTela(nav, com(BOM, { ls: NUNCA, w, h, reducedMotion: 'reduce', colorScheme: 'dark', cfg: { tema: 'dark' } })), { p } = t; await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      if (!await jan(p).count()) { await p.evaluate(() => { history.pushState({}, '', '/frota'); dispatchEvent(new PopStateEvent('popstate')); }); } await jan(p).waitFor(); await espera(500);
      igual(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity && a.effect.target?.closest?.('.pr')).length), 0, `${w}: nada anda sozinho`);
      for (const n of ['Os agentes', 'As ferramentas', 'O projeto']) {
        await p.locator('.pr-passos button').nth(['Os agentes', 'As ferramentas', 'O projeto'].indexOf(n)).click(); await espera(300); await foto(p, `calma-${w}-${n.split(' ')[1]}`);
        const fora = await p.evaluate(() => { const c = document.querySelector('.pr-corpo'), r = c.getBoundingClientRect(); return [c.scrollWidth > c.clientWidth + 1 ? 'rolagem lateral' : '', ...[...document.querySelectorAll('.pr button, .pr h2, .pr h3')].filter((b) => { const q = b.getBoundingClientRect(); return q.width && (q.right > innerWidth + 1 || q.left < -1 || (c.contains(b) && q.right > r.right + 1)); }).map((b) => b.textContent.slice(0, 30))].filter(Boolean); }); igual(fora, [], `${w}, ${n}: tudo cabe`);
      }
      erros.push(...t.erros); await t.fecha();
    }
  },
};
for (const [n, f] of Object.entries(casos)) if (!qual || qual === n) try { await f(); } catch (e) { erros.push(`${n}: ${String(e).split('\n').slice(0, 5).join(' ').slice(0, 420)}`); }
await nav.close(); console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : `preparo-tela${qual ? ` (${qual})` : ''}: tudo certo`); process.exit(erros.length ? 1 : 0);
