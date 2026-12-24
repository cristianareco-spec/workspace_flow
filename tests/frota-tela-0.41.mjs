// A tela da Frota nos detalhes que dependem de tempo e de ordem de chegada (0.41): clique duplo em duas permissões,
// projeto lento que responde depois, texto por salvar, leitura que não perde o lugar, teclado, câmera e movimento desligado.
// Usa uma ponte de mentira (tests/apoio/ponte-tela.cjs), então roda no navegador e em segundos.
// Uso: npm run build && npx vite preview --port 4173 & node tests/frota-tela-0.41.mjs [caso ...]
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela, perguntasDaTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const erros = [], ok = (c, m) => { if (!c) erros.push(m); };
const nav = await chromium.launch(), abrir = async (o) => { const x = await abrirTela(nav, o); return { ...x, fecha: async () => { erros.push(...x.erros); await x.fecha(); } }; };
const caixa = (l) => l.boundingBox();
const meio = async (l) => { const b = await caixa(l); return [b.x + b.width / 2, b.y + b.height / 2]; };
const zoom = (p) => p.evaluate(() => Number((/scale\(([\d.]+)\)/.exec(document.querySelector('.react-flow__viewport')?.style.transform ?? '') ?? [])[1]));
const no = (p, titulo) => p.locator('.react-flow__node', { hasText: titulo }).first();
const pausado = { atividade: 'parado', resposta: 'Pronto.' };

const CASOS = {
  /** O pedido seguinte entra no lugar do que saiu: o segundo clique do clique duplo não pode responder a ele. */
  async duplo() {
    const montar = (F) => { const n = Date.now(); F.lista = [F.tarefa('a', { titulo: 'Pagamento por Pix', criada: n - 100000, atividade: 'permissao', antes: 'trabalhando', permissao: F.pedido('p1', 'npm install frete') }), F.tarefa('b', { titulo: 'Tela de login', criada: n - 200000, atividade: 'permissao', antes: 'trabalhando', permissao: F.pedido('p2', 'git push origin main') }), F.tarefa('c', { titulo: 'Relatório', criada: n - 300000 })]; };
    await Promise.all([['espaco', '.fc', 'Permitir', [110, 200, 350]], ['quadro', '.fr-quadro', 'Permitir', [110, 330, 420]], ['quadro', '.fr-quadro', 'Negar', [350]], ['espaco', '.fc', 'Sempre nesta tarefa', [200]]].flatMap(([onde, area, botao, tempos]) => tempos.map(async (ms) => {
      const { p, chamadas, fecha } = await abrir({ montar, onde, w: 1280, h: 720 }), b = p.locator(`${area} .fr-cartao`).filter({ has: p.locator('.fr-perm') }).first().getByRole('button', { name: botao, exact: true });
      await b.waitFor(); await espera(700); const [x, y] = await meio(b); await p.mouse.move(x, y); await p.mouse.click(x, y); await espera(ms); await p.mouse.click(x, y); await espera(500);
      const r = await chamadas('responder'); ok(r.length === 1, `${onde}: o segundo clique em "${botao}" (${ms} ms) respondeu também a ${JSON.stringify(r[1])}`);
      // passado o susto, a próxima decisão funciona normalmente
      await espera(900); const outro = p.locator(`${area} .fr-perm`).first(); if (await outro.count()) { await outro.getByRole('button', { name: 'Permitir', exact: true }).click(); await espera(250); ok((await chamadas('responder')).length === 2, `${onde}: depois do clique duplo não dá para responder ao pedido seguinte`); }
      await fecha();
    })));
  },

  /** Janela estreita no app de verdade (sem a faixa de exemplo): a teia continua ocupando a tela. */
  async estreita() {
    const { p, fecha } = await abrir({ onde: 'workspace', montar: (F) => { F.lista = [F.tarefa('b', { titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto.', ...F.com(F.arqs(3)) })]; } });
    for (const w of [1440, 1101, 1100, 1093, 1024, 900]) { await p.setViewportSize({ width: w, height: 720 }); await espera(300); const a = await caixa(p.locator('.fr-area')); ok(a.height > 480, `janela de ${w} px: a teia ficou com ${Math.round(a.height)} px de altura`); }
    await fecha();
  },

  /** Fechar a janela do editor pergunta antes de jogar fora o que não foi salvo. */
  async editor() {
    const montar = (F) => { const em = Date.now() - 60000; F.lista = [F.tarefa('b', { titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto.', ...F.com([{ arquivo: 'src/login/Login.tsx', mais: 3, menos: 1, novo: false }]), passos: [{ n: 1, tipo: 'voce', alvo: '', em }, { n: 2, tipo: 'leu', alvo: 'src/total.ts', em: em + 1000, ok: true, fim: em + 1500 }, { n: 3, tipo: 'editou', alvo: 'src/login/Login.tsx', em: em + 2000, ok: true, fim: em + 2500 }, { n: 4, tipo: 'terminou', alvo: '', em: em + 3000, ok: true }] })]; };
    const { p, chamadas, fecha } = await abrir({ montar, onde: '/frota?dentro=t:b' }); const perguntas = []; let sim = false; const passou = await perguntasDaTela(p, perguntas, () => sim);
    const passo = p.locator('.dt-passo', { hasText: 'total.ts' }), jan = p.locator('.jn'), texto = jan.locator('.cm-content');
    await passo.click(); await texto.waitFor(); await texto.click(); await p.keyboard.type('// dez minutos de trabalho'); await espera(200);
    await jan.getByRole('button', { name: 'Fechar janela' }).click(); await passou(); ok(perguntas.length === 1 && await jan.count() === 1, `fechar pelo X com texto por salvar: perguntou ${perguntas.length} vez(es), janela ${await jan.count() ? 'aberta' : 'fechada'}`);
    if (await jan.count()) {
      await jan.locator('.jn-barra').click({ position: { x: 200, y: 10 } }); await p.keyboard.press('Escape'); await passou(); ok(perguntas.length === 2 && await jan.count() === 1, 'Esc com texto por salvar fechou sem perguntar');
      ok((await texto.innerText()).includes('dez minutos'), 'o texto por salvar sumiu depois de dizer não');
      await p.keyboard.press('Escape').catch(() => {}); await passou(); sim = true; await jan.getByRole('button', { name: 'Depurar' }).click(); await espera(300); await jan.getByRole('button', { name: 'Fechar janela' }).click(); await passou(); await espera(300);
      ok(await jan.count() === 0, 'a pessoa confirmou e a janela não fechou'); ok((await chamadas('dbg.start')).length === 1 && (await chamadas('dbg.cmd')).some((a) => a.includes('parar')), 'fechar a janela do editor deixou o programa rodando');
    }
    // "Editar" dentro do arquivo: trocar de aba não perde o que foi escrito; fechar a janela pergunta
    sim = false; perguntas.length = 0; await p.locator('.dt-arqs button', { hasText: 'Login.tsx' }).click(); await jan.getByRole('tab', { name: 'Editar' }).click(); await texto.waitFor(); await texto.click(); await p.keyboard.type('// meu ajuste'); await espera(200);
    await jan.getByRole('tab', { name: 'Mudanças' }).click(); await espera(300); await jan.getByRole('tab', { name: 'Editar' }).click(); await texto.waitFor(); await espera(300); ok((await texto.innerText()).includes('meu ajuste'), 'ir a Mudanças e voltar perdeu o que estava no editor');
    await jan.locator('.jn-barra').getByRole('button', { name: 'Fechar janela' }).click(); await passou(); ok(perguntas.length === 1 && await jan.count() === 1, 'fechar a janela do arquivo com texto por salvar não perguntou');
    // o que só está no editor não entraria no projeto, e a cópia some depois de juntar: primeiro a pessoa salva
    const jb = p.locator('.jn-barra'), b0 = await jb.boundingBox(); await p.mouse.move(b0.x + 200, b0.y + 12); await p.mouse.down(); await p.mouse.move(b0.x - 200, b0.y + 12, { steps: 6 }); await p.mouse.up();
    const juntar = p.getByRole('button', { name: /^Juntar( ao projeto)?$/ }).first(); await juntar.dispatchEvent('click'); await espera(500); ok((await chamadas('juntar')).length === 0, 'juntou com texto por salvar no editor'); ok(await p.getByText('Você tem texto por salvar em src/login/Login.tsx. Salve antes de juntar.').isVisible(), 'não disse o que falta salvar');
    await texto.click(); await p.keyboard.press('Control+s'); await espera(500); await juntar.dispatchEvent('click'); await espera(900); ok((await chamadas('juntar')).length === 1, 'depois de salvar, juntar funciona');
    await fecha();
  },

  /** Num espaço, com "Nova tarefa" aberta, o teclado é da janela: nada chega ao quadro atrás dela. */
  async teclado() {
    const { p, fecha } = await abrir({ onde: 'espaco', montar: (F) => { F.lista = [F.tarefa('b', { titulo: 'Tela de login' })]; } });
    const nos = () => p.evaluate(() => [...document.querySelectorAll('.react-flow__node')].map((e) => e.dataset.id).sort().join()), antes = await nos(), jan = p.locator('.fr-nova'), dentro = () => p.evaluate(() => !!document.activeElement?.closest('.fr-nova'));
    await p.locator('.fc').getByRole('button', { name: 'Nova tarefa' }).click(); await jan.locator('textarea').fill('Um pedido comprido'); const r = await caixa(jan.locator('footer small')); await p.mouse.click(r.x + 20, r.y + 6);
    for (const t of ['Backspace', 'Delete', 'Control+a', 'Backspace', 'Control+d', 'n']) { await p.keyboard.press(t); await espera(120); }
    await espera(400); ok(await nos() === antes, `o teclado mexeu no quadro atrás da janela: ${antes} virou ${await nos()}`); ok(await jan.count() === 1 && await jan.locator('textarea').inputValue() === 'Um pedido comprido', 'a janela ou o texto dela sumiu');
    if (await jan.count()) {
      await jan.locator('textarea').focus(); for (let i = 0; i < 24; i++) { await p.keyboard.press('Tab'); if (!await dentro()) { ok(false, `Tab saiu da janela na ${i + 1}ª vez`); break; } }
      await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('Escape'); await espera(400); ok(await jan.count() === 0, 'com o foco perdido, Esc não fecha a janela');
      ok(await p.evaluate(() => !!document.activeElement?.closest('.fc')), 'ao fechar, o foco não voltou ao botão que abriu a janela');
    }
    await fecha();
  },

  /** O projeto lento responde depois do escolhido: a tarefa nasce no que a pessoa escolheu por último. */
  async projeto() {
    const { p, chamadas, fecha } = await abrir({ montar: (F) => { F.atrasoProjeto = { '/p/loja': 1500, '/p/site': 60 }; F.lista = [F.tarefa('a', { titulo: 'Pagamento por Pix' }), F.tarefa('b', { titulo: 'Página inicial', root: '/p/site', raiz: '/p/site', projeto: 'site' })]; } });
    await p.locator('.page-hd').getByRole('button', { name: 'Nova tarefa' }).click(); const sel = p.locator('.fr-nova select[aria-label="Projeto"]'); await sel.selectOption('/p/site'); await espera(30); ok(await sel.inputValue() === '/p/site', 'o projeto escolhido só aparece depois de abrir');
    await p.locator('.fr-nova textarea').fill('Trocar o rodapé'); await espera(1900); ok(await sel.inputValue() === '/p/site', `o projeto lento tomou o lugar do escolhido: ${await sel.inputValue()}`);
    await p.locator('.fr-nova').getByRole('button', { name: 'Começar' }).click(); await espera(300); const c = await chamadas('criar'); ok(c.length === 1 && c[0][0].root === '/p/site', `a tarefa começou em ${c[0]?.[0].root}`);
    await fecha();
  },

  /** O que a pessoa escreveu não some porque ela fechou, trocou de vista ou recolheu o cartão. */
  async rascunho() {
    const lista = (F) => { F.lista = [F.tarefa('b', { titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto.', ...F.com(F.arqs(3)) }), F.tarefa('c', { titulo: 'Relatório' })]; };
    await Promise.all([
      (async () => {
        const { p, chamadas, fecha } = await abrir({ onde: 'workspace', montar: lista }), abre = async () => { await no(p, 'Tela de login').locator('.fr-titulo').click(); await espera(700); }, campo = p.locator('.tt-aberto textarea'), naJan = p.locator('.jn textarea'), le = (l) => l.inputValue({ timeout: 1500 }).catch(() => 'sem campo');
        await abre(); await campo.fill('Ajuste escrito no quadro'); await p.locator('.tt-aberto').getByRole('button', { name: 'Abrir numa janela' }).first().click(); await espera(700); ok(await le(naJan) === 'Ajuste escrito no quadro', `do cartão para a janela, o ajuste virou "${await le(naJan)}"`);
        await naJan.fill('Ajuste escrito na janela'); await p.locator('.jn').getByRole('button', { name: 'Fechar janela' }).click(); await espera(400); await abre(); ok(await le(campo) === 'Ajuste escrito na janela', `fechou a janela e o ajuste virou "${await le(campo)}"`);
        await p.locator('.tt-aberto').getByRole('button', { name: 'Recolher' }).first().click(); await espera(400); await abre(); ok(await le(campo) === 'Ajuste escrito na janela', 'recolher o cartão apagou o ajuste');
        await p.locator('.tt-aberto').getByRole('button', { name: 'Pedir ajuste' }).click(); await espera(400); ok(await le(campo) === '' && (await chamadas('mandar')).length === 1, 'depois de mandar, o campo não ficou vazio');
        const barra = p.locator('.fr-comando textarea'); await barra.fill('Pedido comprido na barra'); await p.getByRole('tab', { name: 'Quadro' }).click(); await espera(400); await p.getByRole('tab', { name: 'Workspace' }).click(); await espera(1500); ok(await le(barra) === 'Pedido comprido na barra', 'ir ao Quadro e voltar apagou a barra de comando');
        await fecha();
      })(),
      (async () => {
        const { p, fecha } = await abrir({ montar: lista }), nova = () => p.locator('.page-hd').getByRole('button', { name: 'Nova tarefa' }).click(), campo = p.locator('.fr-nova textarea');
        await nova(); await campo.fill('Um pedido longo'); await p.keyboard.press('Escape'); await espera(400); await nova(); ok(await campo.inputValue() === 'Um pedido longo', 'Esc jogou fora o pedido da nova tarefa');
        await p.locator('.fr-nova').getByRole('button', { name: 'Cancelar' }).click(); await espera(400); await nova(); ok(await campo.inputValue() === '', 'Cancelar não limpou o pedido'); await p.keyboard.press('Escape'); await espera(400);
        await p.locator('.fr-cartao', { hasText: 'Tela de login' }).locator('.fr-titulo').click(); const aj = p.locator('.fr-painel textarea'); await aj.fill('Ajuste no painel'); await p.keyboard.press('Escape'); await espera(400); await p.locator('.fr-cartao', { hasText: 'Tela de login' }).locator('.fr-titulo').click(); ok(await aj.inputValue() === 'Ajuste no painel', 'Esc no painel jogou fora o ajuste');
        await fecha();
      })(),
      // a resposta sobre a conta da pessoa pode chegar depois da das chaves: o pedido espera, e vai uma vez só
      (async () => {
        const { p, chamadas, fecha } = await abrir({ onde: 'workspace', montar: lista, cfg: { soConta: true, contaDemora: 700 } }), barra = p.locator('.fr-comando textarea'); await barra.fill('Loja completa com Pix'); await p.locator('.fr-comando').getByRole('button', { name: 'Dividir com a IA' }).click(); await espera(2200);
        const foi = (await chamadas('agents.run')).filter(([, x]) => /Loja completa com Pix/.test(x)).length; ok(foi === 1 && await barra.inputValue() === '', `com a conta demorando a responder, "Dividir com a IA" mandou o pedido ${foi} vezes`); await fecha();
      })(),
      (async () => {
        const { p, chamadas, fecha } = await abrir({ onde: 'workspace', montar: lista, cfg: { soConta: true, contaDemora: 900 } }); await p.keyboard.press('Control+j'); const sug = p.locator('.chat-sug').first(); await sug.click(); await espera(1900);
        const idas = (await chamadas('agents.run')).length; ok(idas === 1, `sugestão clicada enquanto a conta responde: mandou ${idas} vezes`); await fecha();
      })(),
      // sem IA ligada, "Dividir com a IA" não leva o texto embora
      (async () => {
        const { p, fecha } = await abrir({ onde: 'workspace', montar: lista, cfg: { semIA: true } }), barra = p.locator('.fr-comando textarea'); await barra.fill('Loja completa'); await p.locator('.fr-comando').getByRole('button', { name: 'Dividir com a IA' }).click(); await espera(600);
        ok(await barra.inputValue() === 'Loja completa', 'sem IA ligada, "Dividir com a IA" apagou o pedido da barra'); await fecha();
      })(),
      (async () => { const { p, fecha } = await abrir({ onde: 'workspace' }), barra = p.locator('.fr-comando textarea'); await barra.fill('Loja completa'); ok(await p.locator('.fr-comando').getByRole('button', { name: 'Dividir com a IA' }).isDisabled(), 'na demonstração, "Dividir com a IA" parece funcionar'); await fecha(); })(),
    ]);
  },

  /** Ler as mudanças com o agente ainda trabalhando: a leitura fica no lugar, e arquivo sem texto se explica. */
  async revisar() {
    const montar = (F) => {
      const longo = '@@ -1,200 +1,200 @@\n' + Array.from({ length: 200 }, (_, i) => (i % 5 === 2 ? '+' : ' ') + `linha ${i + 1}`).join('\n'), l = [...F.arqs(1, 'rel/'), { arquivo: 'public/logo.png', mais: 0, menos: 0, novo: false }, { arquivo: 'src/quebrado.ts', mais: 2, menos: 0, novo: false }, { arquivo: 'src/vazio.ts', mais: 0, menos: 0, novo: true }];
      F.diffs = { [l[0].arquivo]: longo, 'public/logo.png': 'diff --git a/public/logo.png b/public/logo.png\nindex 1a2b3c..4d5e6f 100644\nBinary files a/public/logo.png and b/public/logo.png differ\n', 'src/quebrado.ts': { erro: 'A cópia desta tarefa não está mais no computador.' }, 'src/vazio.ts': 'diff --git a/src/vazio.ts b/src/vazio.ts\nnew file mode 100644\nindex 0000000..e69de29\n' };
      F.lista = [F.tarefa('c', { titulo: 'Relatório', ...F.com(l) })];
    };
    const mexe = (F) => { const t = F.lista[0]; t.retrato = 'r' + Math.random(); t.ultimoSinal = Date.now(); t.arquivos = [...t.arquivos.filter((a) => a.arquivo !== 'outro.ts'), { arquivo: 'outro.ts', mais: 1, menos: 0, novo: true }]; };
    await Promise.all([
      (async () => {
        const { p, muda, fecha } = await abrir({ montar }), painel = p.locator('.fr-painel'); await p.locator('.fr-cartao .fr-titulo').click(); await painel.getByRole('tab', { name: /Mudanças/ }).click(); await painel.locator('.fr-arqs li > button').first().click(); await painel.locator('.fr-diff span').nth(150).waitFor();
        const onde = () => p.evaluate(() => { let r = document.querySelector('.fr-painel .fr-diff'); while (r && !(r.scrollHeight > r.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(r).overflowY))) r = r.parentElement; return Math.round(r?.scrollTop ?? -1); });
        await p.evaluate(() => { let r = document.querySelector('.fr-painel .fr-diff'); while (r && !(r.scrollHeight > r.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(r).overflowY))) r = r.parentElement; r.scrollTop = 1200; }); await espera(150);
        const lido = await onde(); await muda(mexe); const v = new Set(); for (let i = 0; i < 20; i++) { await espera(25); v.add(await onde()); } ok(lido > 600 && v.size === 1 && v.has(lido), `lendo na altura ${lido}, o agente mexeu em outro arquivo e a leitura foi para ${[...v].join(', ')}`);
        await painel.locator('.fr-arqs li > button').first().click();
        for (const [n, re] of [['logo.png', /não é de texto/], ['quebrado.ts', /não está mais no computador/], ['vazio.ts', /vazio/i]]) { const li = painel.locator('.fr-arqs li', { hasText: n }); await li.locator('> button').first().click(); await espera(250); const x = await li.locator('.fr-diff').innerText(); ok(re.test(x), `${n} aberto mostra ${JSON.stringify(x)}`); await li.locator('> button').first().click(); await espera(80); }
        await fecha();
      })(),
      (async () => {
        const { p, fecha } = await abrir({ onde: '/frota?dentro=t:b', montar: (F) => { F.lista = [F.tarefa('b', { titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto.', ...F.com(F.arqs(75, 'login/')) })]; } });
        const cartao = p.locator('.react-flow__node-mudou'), n = await cartao.locator('.dt-arqs button').count(); ok(n === 75 || /mais 15 arquivos/.test(await cartao.textContent()), `75 arquivos mudaram, a lista mostra ${n} e não avisa dos outros`); await fecha();
      })(),
    ]);
  },

  /** Muitos arquivos em comum: as tarefas continuam na tela, e o número dos que ficaram de fora aparece. */
  async comuns() {
    await Promise.all([[2, 30], [2, 60], [8, 210]].map(async ([tarefas, q]) => {
      const { p, fecha } = await abrir({ onde: 'workspace', cfg: { q, tarefas }, montar: (F, c) => { const n = Date.now(); F.lista = Array.from({ length: c.tarefas }, (_, i) => F.tarefa('a' + i, { criada: n - (20 - i) * 100000, titulo: 'Tarefa número ' + i, ...F.com(F.arqs(c.q)) })); } });
      const v = await p.evaluate(() => { const A = document.querySelector('.fr-area').getBoundingClientRect(), t = [...document.querySelectorAll('.react-flow__node-tarefa')].map((e) => e.getBoundingClientRect()); return { inteiras: t.filter((r) => r.top >= A.top && r.bottom <= A.bottom && r.left >= A.left && r.right <= A.right).length, total: t.length, nos: document.querySelectorAll('.react-flow__node').length }; });
      ok(tarefas > 2 || v.inteiras === v.total, `${tarefas} tarefas com ${q} arquivos em comum: ${v.inteiras} de ${v.total} tarefas na tela (zoom ${await zoom(p)})`); ok(v.nos < 60, `${tarefas} tarefas com ${q} arquivos em comum: ${v.nos} cartões na teia`);
      ok(await p.locator('.tt-arq.briga').count() >= 1 && /mais \d+ arquivos/.test(await p.locator('.tt-resto').first().innerText().catch(() => '')), `${q} arquivos em comum: a disputa ou o aviso dos que faltam não aparece`);
      await fecha();
    }));
  },

  /** O cartão aberto no quadro é para usar: selecionar texto não arrasta, clique duplo não troca de tela, Esc fecha. */
  async cartao() {
    const { p, fecha } = await abrir({ onde: 'workspace', montar: (F) => { F.lista = [F.tarefa('a', { titulo: 'Pagamento por Pix', atividade: 'permissao', antes: 'trabalhando', permissao: F.pedido('p1', 'npm install frete') }), F.tarefa('b', { titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto. '.repeat(90), ...F.com(F.arqs(3)) })]; } });
    const lugar = () => p.evaluate(() => document.querySelector('.tt-aberto')?.closest('.react-flow__node')?.style.transform), foco = () => p.evaluate(() => { const a = document.activeElement; return a === document.body ? 'nada' : a.closest('.tt-aberto') ? 'cartão aberto' : a.className; });
    // o cartão abre crescendo: medir no meio do caminho erra o lugar. A medida só vale quando ele para
    const parado = async (l) => { let r = await caixa(l); for (let i = 0; i < 30; i++) { await espera(100); const v = await caixa(l); if (v.x === r.x && v.y === r.y && v.width === r.width) return v; r = v; } return r; };
    const puxa = async (l, dx) => { const r = await parado(l); await p.mouse.move(r.x + 14, r.y + 12); await p.mouse.down(); await p.mouse.move(r.x + 14 + dx, r.y + 15, { steps: 8 }); await p.mouse.up(); await espera(200); };
    const palavra = no(p, 'Pagamento por Pix').locator('code'); const c = await caixa(palavra); await p.mouse.dblclick(c.x + 20, c.y + 12); await espera(500); ok(!/dentro=/.test(p.url()), 'clique duplo no comando trocou de tela');
    await no(p, 'Tela de login').locator('.fr-titulo').focus(); await p.keyboard.press('Enter'); await espera(900); ok(await foco() === 'cartão aberto', `abriu pelo teclado e o foco ficou em ${await foco()}`);
    let a = await lugar(); const campo = p.locator('.tt-aberto textarea'); await campo.fill('Troque a cor do botão e deixe o título maior'); await puxa(campo, 150); ok(await lugar() === a, 'selecionar texto no campo de ajuste arrastou o cartão'); ok(await campo.evaluate((e) => e.selectionEnd - e.selectionStart) > 3, 'não deu para selecionar o texto do campo');
    a = await lugar(); await puxa(p.locator('.tt-aberto .fr-resposta'), 160); ok(await lugar() === a, 'selecionar a resposta do agente arrastou o cartão'); ok((await p.evaluate(() => getSelection().toString())).length > 3, 'não deu para selecionar a resposta do agente');
    a = await lugar(); const cab = await caixa(p.locator('.tt-aberto .fr-ph .fr-sinal')); await p.mouse.move(cab.x + 300, cab.y + 6); await p.mouse.down(); await p.mouse.move(cab.x + 340, cab.y + 40, { steps: 6 }); await p.mouse.up(); await espera(250); ok(await lugar() !== a, 'pelo cabeçalho o cartão devia arrastar');
    await p.locator('.tt-aberto').getByRole('tab', { name: 'Resumo' }).focus(); await p.keyboard.press('Escape'); await espera(500); ok(await p.locator('.tt-aberto').count() === 0, 'Esc não recolheu o cartão aberto'); ok(/fr-titulo/.test(await foco()), `recolheu e o foco ficou em ${await foco()}`);
    await fecha();
  },

  /** A câmera vai até o que a pessoa abriu e fica parada enquanto ela decide. */
  async camera() {
    const comum = (F) => { const n = (i) => ({ criada: Date.now() - (9 - i) * 100000 }), c = { arquivo: 'src/ui/Campo.tsx', mais: 4, menos: 1, novo: false }; F.lista = [F.tarefa('a', { ...n(1), titulo: 'Pagamento por Pix', ...F.com([...F.arqs(3, 'pix/'), c]) }), F.tarefa('b', { ...n(2), titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto.', ...F.com([...F.arqs(3, 'login/'), c]) }), F.tarefa('d', { ...n(4), titulo: 'Busca por nome', ...F.com([...F.arqs(3, 'busca/'), c]) })]; };
    const chegou = async (p, quem) => { await no(p, quem).locator('.fr-titulo').click(); await espera(1400); const r = await caixa(p.locator('.tt-aberto')), A = await caixa(p.locator('.fr-area')); return r && r.height > 300 && r.y >= A.y - 2 && r.y + r.height <= A.y + A.height + 2 ? '' : `${JSON.stringify(r)} zoom ${await zoom(p)}`; };
    await Promise.all([
      ...['Pagamento por Pix', 'Tela de login', 'Busca por nome'].map(async (t) => { const { p, fecha } = await abrir({ onde: 'workspace', montar: comum }), x = await chegou(p, t); ok(!x, `abrir "${t}" não levou a câmera até ela: ${x}`); await fecha(); }),
      (async () => { const { p, fecha } = await abrir({ onde: 'workspace' }), x = await chegou(p, 'Tela de login mais simples'); ok(!x, `na demonstração, abrir a tarefa não levou a câmera: ${x}`); await fecha(); })(),
      // com um pedido na tela, arquivo e projeto novos não tiram o botão do lugar
      (async () => {
        const { p, muda, fecha } = await abrir({ onde: 'workspace', montar: (F) => { F.lista = [F.tarefa('a', { titulo: 'Pagamento por Pix', criada: Date.now() - 900000, atividade: 'permissao', antes: 'trabalhando', permissao: F.pedido('p1', 'npm install frete') }), F.tarefa('b', { titulo: 'Tela de login', criada: Date.now() - 800000, ...F.com(F.arqs(2, 'login/')) }), F.tarefa('c', { titulo: 'Relatório', criada: Date.now() - 700000, ...F.com(F.arqs(1, 'rel/')) })]; } });
        const b = p.getByRole('button', { name: 'Permitir', exact: true }); let a = await meio(b); for (let i = 0; i < 24; i++) { await espera(250); const x = await meio(b), parou = Math.hypot(x[0] - a[0], x[1] - a[1]) < 0.5; a = x; if (parou) break; } // a câmera ainda pode estar chegando
        await muda((F) => { Object.assign(F.lista[1], F.com(F.arqs(6, 'login/'))); F.lista[2].ultimoSinal = Date.now(); }); await espera(1100); let d = await meio(b); ok(Math.hypot(d[0] - a[0], d[1] - a[1]) < 3, `arquivos novos de outra tarefa moveram "Permitir" ${Math.round(Math.hypot(d[0] - a[0], d[1] - a[1]))} px`);
        await muda((F) => { F.lista.push(F.tarefa('z', { titulo: 'Página inicial', root: '/p/site', raiz: '/p/site', projeto: 'site', criada: Date.now() })); }); await espera(1100); d = await meio(b); ok(Math.hypot(d[0] - a[0], d[1] - a[1]) < 3, `um projeto novo moveu "Permitir" ${Math.round(Math.hypot(d[0] - a[0], d[1] - a[1]))} px`);
        await fecha();
      })(),
    ]);
  },

  /** Num espaço, o fio continua dizendo em que pé a Frota está mesmo com o card fora da tela. */
  async longe() {
    const { p, muda, fecha } = await abrir({ onde: 'espaco', w: 1280, h: 800, montar: (F) => { F.lista = [F.tarefa('a', { titulo: 'Pagamento por Pix', atividade: 'permissao', antes: 'trabalhando', permissao: F.pedido('p1', 'npm install frete') }), F.tarefa('c', { titulo: 'Relatório' })]; } });
    const fio = () => p.evaluate(() => document.querySelector('.react-flow__edge[data-id="l1"] .edge-path')?.style.stroke ?? 'sem fio'); await p.waitForFunction(() => document.querySelector('.react-flow__edge[data-id="l1"] .edge-path'), null, { timeout: 8000 }).catch(() => {}); const perto = await fio(); ok(/warn/.test(perto), 'com o card na tela, o fio não mostra a espera: ' + perto);
    for (let i = 0; i < 4 && await p.locator('.fc').count(); i++) { await p.mouse.move(700, 110); await p.mouse.down({ button: 'middle' }); await p.mouse.move(1000, 110, { steps: 6 }); await p.mouse.up({ button: 'middle' }); await espera(250); }
    ok(await p.locator('.fc').count() === 0, 'o teste não tirou o card da tela'); ok(await fio() === perto, `com o card fora da tela, o fio virou ${await fio()}`);
    await muda((F) => { F.lista[1].ultimoSinal = Date.now(); }); await espera(250); ok(await p.locator('.tt-luz').count() > 0, 'com o card fora da tela, a luz não passa');
    await fecha();
  },

  /** Quem pediu menos movimento (no sistema ou no modo leve) não vê nada andar. */
  async quieto() {
    const montar = (F) => { F.lista = [F.tarefa('a', { titulo: 'Pagamento por Pix', ...F.com(F.arqs(3)) }), F.tarefa('c', { titulo: 'Relatório', atividade: 'parado', resposta: 'ok', ...F.com(F.arqs(3, 'rel/')) })]; };
    await Promise.all([['menos movimento', { reducedMotion: 'reduce' }], ['modo leve', { ls: { 'trama-leve': 'sempre' } }]].flatMap(([nome, o]) => [
      (async () => {
        const { p, muda, fecha } = await abrir({ montar, ...o });
        const filma = (sel, texto) => p.evaluate(async ([s, t]) => { const l = new Set(), t0 = performance.now(); let visto = 0; while (performance.now() - (visto || t0) < (visto ? 600 : 2500)) { await new Promise(requestAnimationFrame); const e = [...document.querySelectorAll(s)].find((x) => !t || x.innerText.includes(t)); if (e) { visto ||= performance.now(); const r = e.getBoundingClientRect(); l.add([r.x, r.y, r.width].map((x) => Math.round(x)).join('/')); } } return [...l]; }, [sel, texto]);
        let f = filma('.fr-cartao', 'Pagamento por Pix'); await muda((F) => { Object.assign(F.lista[0], { atividade: 'parado', resposta: 'ok' }); }); let v = await f; ok(v.length <= 2, `${nome}: o cartão andou por ${v.length} lugares ao mudar de coluna`);
        f = filma('.fr-painel', ''); await p.locator('.fr-cartao', { hasText: 'Relatório' }).locator('.fr-titulo').click(); v = await f; ok(v.length === 1, `${nome}: o painel deslizou (${v.length} posições)`); await p.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await espera(300);
        f = filma('.fr-nova', ''); await p.locator('.page-hd').getByRole('button', { name: 'Nova tarefa' }).click(); v = await f; ok(v.length === 1, `${nome}: "Nova tarefa" cresceu ao abrir (${v.length} tamanhos)`); await fecha();
      })(),
      (async () => { const { p, muda, fecha } = await abrir({ montar, onde: 'espaco', ...o }); await muda((F) => { F.lista[0].ultimoSinal = Date.now(); }); await espera(120); const n = await p.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.classList?.contains('tt-luz')).length); ok(n === 0, `${nome}: a luz do fio anda no espaço`); await fecha(); })(),
    ]));
  },
};

const quais = process.argv.slice(2).filter((x) => x in CASOS), t0 = Date.now();
await Promise.all((quais.length ? quais : Object.keys(CASOS)).map(async (n) => { try { await CASOS[n](); } catch (e) { erros.push(`${n}: ${String(e.message ?? e).split('\n').slice(0, 3).join(' | ')}`); } }));
await nav.close(); console.log(JSON.stringify({ erros, casos: quais.length || Object.keys(CASOS).length, segundos: Math.round((Date.now() - t0) / 1000) }, null, 1)); process.exit(erros.length ? 1 : 0);
