/**
 * Conserto automático (0.45) na tela, com uma ponte de mentira: cartão, detalhe, conversa, a chave de cada projeto, por dentro e o exemplo da web.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/conserto-tela-0.45.mjs [cartao|painel|duvida|conversa|lugar|chave|duas|atraso|sumiu|foco|botoes|leitor|dentro|letra|cores|web|demo] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), { montarConferencias } = req('./apoio/conferencias-exemplo.cjs');
const [qual, pasta] = process.argv.slice(2), erros = [], nav = await chromium.launch(); let feitas = 0;
const ok = (v, o) => { feitas++; if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const foto = async (p, n, alvo) => { if (pasta) { await espera(350); await (alvo ?? p).screenshot({ path: `${pasta}/${n}.png` }); } };
/** Espera até `f()` devolver verdade (até 4 s). */
const ate = async (f, ms = 4000) => { const fim = Date.now() + ms; for (;;) { const v = await f(); if (v || Date.now() > fim) return v; await espera(60); } };
const junto = (s) => s.replace(/\s+/g, ' ').trim();
/** A cena de sempre: uma tarefa em cada situação. `mais` roda depois, dentro da página. */
const cena = (mais = '') => new Function('F', `(${String(montarConferencias)})(F); ${mais}`);
const cartao = (p, nome) => p.locator('.fr-cartao', { has: p.locator('.fr-titulo', { hasText: nome }) });
const coluna = (p, nome) => cartao(p, nome).evaluate((e) => e.closest('.fr-coluna, .fr-col, section')?.querySelector('h2, h3')?.textContent?.trim() ?? '');
const abre = async (p, nome) => { await ate(async () => (await cartao(p, nome).count()) === 1); await cartao(p, nome).locator('.fr-titulo').click(); await p.locator('.fr-painel').waitFor(); await ate(() => p.locator('.fr-painel [role=tab]').count()); await espera(350); };
const fechaPainel = async (p) => { await p.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await p.locator('.fr-painel').waitFor({ state: 'detached' }); };
const botoes = (l) => l.getByRole('button').allInnerTexts().then((x) => x.map(junto).filter(Boolean));
const aviso = (p, texto) => ate(async () => (await p.locator('body').innerText()).includes(texto));

const casos = {
  /** O cartão diz em que pé está, e só mostra o selo quando ele acrescenta algo. */
  async cartao() {
    const t = await abrirTela(nav, { montar: cena(), h: 1000 }), { p } = t; await foto(p, 'cartao');
    const le = async (nome) => (await ate(async () => (await cartao(p, nome).count()) === 1), { coluna: await coluna(p, nome), sinal: junto(await cartao(p, nome).locator('.fr-sinal').innerText()), selo: await cartao(p, nome).locator('.cf-selo').allInnerTexts().then((l) => l.map(junto)) });
    const espero = {
      'Busca de clientes': ['Validando', 'O trama está conferindo', []], 'Preparando a cópia': ['Validando', 'O trama está conferindo', []], 'Relatório do mês': ['Construindo', 'Consertando de novo (2 de 3)', []],
      'Filtro por cidade': ['Em revisão', 'A conferência falhou', []], 'Exportar em planilha': ['Em revisão', 'A conferência falhou', []], 'Tela de login': ['Em revisão', 'Pronto para você revisar', ['Conferido']],
      'Cupom de desconto': ['Em revisão', 'Pronto para você revisar', ['Passou, mas mexeu no teste']], 'Endereço de entrega': ['Em revisão', 'Pronto para você revisar', ['Nada novo falhou']], 'Trocar a cor': ['Em revisão', 'Pronto para você revisar', ['Falta permitir a conferência']],
      Bibliotecas: ['Em revisão', 'Pronto para você revisar', ['Não deu para conferir']], 'Mudou depois': ['Em revisão', 'Pronto para você revisar', ['Mudou depois da conferência']], 'Nunca conferida': ['Em revisão', 'Pronto para você revisar', []],
    };
    for (const [nome, [c, sinal, selo]] of Object.entries(espero)) igual(await le(nome), { coluna: c, sinal, selo }, `cartão ${nome}`);
    ok(/Rodando npm test/.test(await cartao(p, 'Busca de clientes').innerText()), 'conferindo: o cartão diz o comando que roda'); ok(/Copiando 12\.480 arquivos/.test(await cartao(p, 'Preparando a cópia').innerText()), 'preparando: o cartão conta os arquivos');
    igual(await cartao(p, 'Preparando a cópia').locator('.fr-faz, code, .mono, small').evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), [], 'preparando: a conta dos arquivos cabe no cartão');
    ok(/3 testes falharam, 2 por causa deste trabalho\. O agente fez uma pergunta\./.test(await cartao(p, 'Filtro por cidade').innerText()), 'falhou: a nota diz o que falhou e por que parou');
    // o principal: com a pergunta do agente, pedir o conserto; depois de três voltas, ver o que falta
    igual(await botoes(cartao(p, 'Filtro por cidade')).then((l) => l.filter((x) => /falha|conserto|Juntar|Revisar/.test(x))), ['Ver a falha', 'Pedir o conserto'], 'falhou: os dois botões, e nenhum Juntar');
    const principal = (nome) => cartao(p, nome).locator('.btn.p').allInnerTexts().then((l) => l.map(junto));
    igual([await principal('Filtro por cidade'), await principal('Exportar em planilha')], [['Pedir o conserto'], ['Ver a falha']], 'o botão em destaque muda quando o trama parou de pedir');
    const tops = await cartao(p, 'Filtro por cidade').locator('.fr-botoes .btn').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top))); ok(tops.length === 2 && tops[0] === tops[1], `os dois botões ficam na mesma linha: ${tops}`);
    // quem falhou vem antes de quem está pronto
    const ordem = await p.locator('.fr-cartao .fr-titulo').allInnerTexts(); ok(ordem.indexOf('Filtro por cidade') < ordem.indexOf('Tela de login') && ordem.indexOf('Exportar em planilha') < ordem.indexOf('Tela de login'), 'o que falhou fica no alto da coluna');
    // pedir o conserto direto do cartão
    await t.muda((F) => { F.aoConsertar = (x) => Object.assign(x, { viva: true, atividade: 'trabalhando', desde: Date.now(), ultimoSinal: Date.now(), confere: { ...x.confere, mandou: true, vez: 1, motivo: undefined } }); });
    await cartao(p, 'Filtro por cidade').getByRole('button', { name: 'Pedir o conserto' }).click();
    ok(await aviso(p, 'A falha foi para o Claude Code. O trama confere de novo no fim.'), 'a pessoa sabe que a falha foi'); igual(await t.chamadas('consertar'), [['c4']], 'pede o conserto da tarefa certa');
    ok(await ate(async () => (await le('Filtro por cidade').catch(() => ({}))).sinal === 'Consertando o que falhou'), 'o cartão passa a consertar'); // enquanto muda de coluna, ele existe nas duas
    igual((await le('Filtro por cidade')).coluna, 'Construindo', 'e volta para Construindo'); igual(await p.locator('.fr-painel').count(), 0, 'pedir pelo cartão não abre o detalhe');
    // Ver a falha abre no Resumo, com o que falhou à vista
    await cartao(p, 'Exportar em planilha').getByRole('button', { name: 'Ver a falha' }).click(); await p.locator('.fr-painel').waitFor(); await espera(400);
    igual(await p.locator('.fr-painel [role=tab][aria-selected=true]').innerText().then(junto), 'Resumo', 'Ver a falha abre no Resumo'); ok(await p.locator('.cf .cf-falhas li').first().isVisible(), 'com a falha à vista');
    erros.push(...t.erros); await t.fecha();
  },

  /** No detalhe: o resultado, os comandos, o que falhou e o próximo passo. */
  async painel() {
    const t = await abrirTela(nav, { montar: cena(), h: 1000 }), { p } = t, cf = p.locator('.fr-painel .cf');
    const le = async () => ({ titulo: junto(await cf.locator('h2, h3, h4').first().innerText()), texto: junto(await cf.locator(':scope > p').first().innerText()), botoes: await botoes(cf) });
    const vejo = async (nome, espero, n) => { await abre(p, nome); const r = p.getByRole('tab', { name: 'Resumo' }); if (await r.getAttribute('aria-selected') !== 'true') await r.click(); igual(await le(), espero, `detalhe ${nome}`); if (n) await foto(p, `painel-${n}`, p.locator('.fr-painel')); };
    await vejo('Filtro por cidade', { titulo: 'A conferência falhou', texto: 'O Claude Code terminou com uma pergunta. Responda, ou peça o conserto.', botoes: ['Pedir o conserto', 'Conferir de novo'] }, 'falhou');
    igual(await cf.locator('.cf-passos > li').evaluateAll((l) => l.map((e) => [e.className, e.querySelector('b').textContent, e.querySelector('.cf-nome code').textContent, e.querySelector('.cf-diz').textContent])),
      [['e-passou', 'Tipos', 'npm run typecheck', 'Passou em 6 s'], ['e-passou', 'Escrita', 'npm run lint', 'Passou em 2 s'], ['e-falhou', 'Testes', 'npm test', '3 testes falharam, 2 por causa deste trabalho']], 'os três comandos, com nome e resultado');
    igual(await cf.locator('.cf-falhas > ul > li').allInnerTexts(), ['clientes › busca por nome: esperava 1, veio 12', 'clientes › busca sem acento: esperava 3, veio 0'], 'o que este trabalho quebrou, à vista');
    igual(await cf.locator('.cf-falhas summary').allInnerTexts(), ['1 falha que já existia', 'O que o comando mostrou'], 'o resto fica recolhido'); ok(!(await cf.locator('.cf-falhas pre').isVisible()), 'a saída do comando começa fechada');
    await cf.locator('.cf-falhas summary').nth(1).press('Enter'); ok(await cf.locator('.cf-falhas pre').isVisible(), 'abre pelo teclado'); ok(/Tests\s+3 failed/.test(await cf.locator('.cf-falhas pre').innerText()), 'e mostra o fim da saída');
    igual(await p.locator('.fr-rodape .btn.p').count(), 0, 'com a conferência falhando, o Juntar não fica em destaque'); ok(await p.locator('.fr-rodape').getByRole('button', { name: 'Juntar ao projeto' }).isEnabled(), 'mas continua ali: a decisão é da pessoa'); await fechaPainel(p);
    // o texto do comando é só texto, nunca página
    await t.muda((F) => { const x = F.lista.find((y) => y.id === 'c4'); x.confere.passos[2].nNovos = 1; x.confere.passos[2].novos = ['<img src=x onerror="window.__furou=1"> falhou']; x.confere.passos[2].fim = '<script>window.__furou=1</script>'; }); await abre(p, 'Filtro por cidade');
    igual(await cf.locator('.cf-falhas > ul > li').innerText(), '<img src=x onerror="window.__furou=1"> falhou', 'o que o comando escreveu entra como texto'); igual([await cf.locator('img').count(), await p.evaluate(() => window.__furou ?? 0)], [0, 0], 'e não vira página'); await fechaPainel(p);

    await vejo('Exportar em planilha', { titulo: 'A conferência falhou', texto: 'O Cursor tentou 3 vezes e ainda falha. Veja o que falta e decida.', botoes: ['Pedir o conserto', 'Conferir de novo'] }, 'desistiu');
    ok(/O projeto tem um arquivo \.env, que não vai para a conferência/.test(await cf.innerText()), 'avisa que o .env não vai'); igual(await cf.locator('.btn.p').count(), 0, 'depois de três voltas, nenhum botão empurra mais uma'); await fechaPainel(p);
    await vejo('Busca de clientes', { titulo: 'O trama está conferindo', texto: 'Rodando npm test', botoes: [] }); igual(await cf.locator('.cf-passos > li .cf-diz').allInnerTexts(), ['Passou em 6 s', 'Passou em 2 s', 'Rodando'], 'conferindo: cada comando com o seu andamento');
    ok(await p.locator('.fr-rodape').getByRole('button', { name: 'Juntar ao projeto' }).isEnabled(), 'conferindo: dá para juntar sem esperar'); await fechaPainel(p);
    await vejo('Relatório do mês', { titulo: 'O Claude Code está consertando', texto: 'Volta 2 de 3. O trama confere de novo no fim.', botoes: [] }); await fechaPainel(p);
    await vejo('Tela de login', { titulo: 'A conferência passou', texto: 'O Claude Code consertou o que falhava, e agora nada falha.', botoes: ['Conferir de novo'] }, 'passou'); igual(await p.locator('.fr-rodape .btn.p').innerText().then(junto), 'Juntar ao projeto', 'passou: o principal é juntar'); await fechaPainel(p);
    await vejo('Endereço de entrega', { titulo: 'Nada novo falhou', texto: 'O que falha também falha sem este trabalho.', botoes: ['Conferir de novo'] }); igual(await cf.locator('.cf-diz').last().innerText(), '1 teste falhou, e já falhava antes', 'e o comando diz que já falhava'); await fechaPainel(p);
    await vejo('Trocar a cor', { titulo: 'Os comandos da conferência mudaram', texto: 'O Claude Code mexeu em package.json, que decide o que eles fazem. Veja antes de permitir.', botoes: ['Ver e permitir'] }, 'licenca'); await fechaPainel(p);
    await vejo('Bibliotecas', { titulo: 'Faltam as bibliotecas do projeto', texto: 'Instale as bibliotecas na pasta do projeto e confira de novo.', botoes: ['Conferir de novo'] }); await fechaPainel(p);
    await vejo('Mudou depois', { titulo: 'O trabalho mudou depois da conferência', texto: 'Confira de novo para o resultado valer.', botoes: ['Conferir de novo'] }); await fechaPainel(p);

    // passou mexendo no teste: o arquivo abre nas mudanças
    await vejo('Cupom de desconto', { titulo: 'Passou, mas olhe antes', texto: 'Para passar, o Claude Code mexeu no que confere o trabalho.', botoes: ['src/clientes/busca.test.ts', 'Conferir de novo'] }, 'atalho');
    igual(await cf.locator('.cf-atalhos li').innerText().then(junto), 'Mudou o teste src/clientes/busca.test.ts', 'diz o que ele mudou'); await cf.locator('.cf-atalhos button').click(); await espera(400);
    ok(/^Mudanças/.test(await p.locator('.fr-painel [role=tab][aria-selected=true]').innerText().then(junto)), 'o arquivo leva às mudanças'); ok(await ate(() => p.locator('.fr-painel .fr-diff').first().isVisible().catch(() => false)), 'com o que mudou nele já aberto');
    igual(await p.locator('.fr-painel [aria-expanded=true] code, .fr-painel .fr-arqs [aria-expanded=true]').first().innerText().then((x) => /busca\.test\.ts/.test(x)), true, 'e é o arquivo certo'); await fechaPainel(p);

    // nunca conferida: oferece, e o clique começa
    await t.muda((F) => { F.aoConferir = (x) => { x.confere = { estado: 'fila', vez: 0, de: 3, retrato: 'r1', em: Date.now(), passos: [] }; }; });
    await abre(p, 'Nunca conferida'); await cf.waitFor(); igual(await le(), { titulo: 'O trama ainda não conferiu', texto: 'Ele roda os testes do projeto numa cópia à parte, com este trabalho dentro, e mostra o que falha.', botoes: ['Conferir agora'] }, 'nunca conferida: oferece'); await foto(p, 'painel-nunca', p.locator('.fr-painel'));
    await cf.getByRole('button', { name: 'Conferir agora' }).click(); ok(await ate(async () => (await le().catch(() => ({}))).titulo === 'O trama está conferindo'), 'o clique começa a conferir'); igual(await t.chamadas('conferir'), [['c12']], 'na tarefa certa'); await fechaPainel(p);
    // a pessoa diz não na pergunta: tudo fica como estava, sem aviso de erro
    await t.muda((F) => { F.recusa = true; }); await abre(p, 'Trocar a cor'); await cf.getByRole('button', { name: 'Ver e permitir' }).click(); await espera(400);
    igual((await le()).titulo, 'Os comandos da conferência mudaram', 'o não da pessoa não muda nada'); ok(await cf.getByRole('button', { name: 'Ver e permitir' }).isEnabled(), 'e dá para pedir de novo'); await fechaPainel(p);
    // o motor recusa: o motivo aparece em português
    await t.muda((F) => { F.recusa = false; F.consertoErro = 'Esta tarefa ainda não mudou nenhum arquivo.'; }); await abre(p, 'Mudou depois'); await cf.getByRole('button', { name: 'Conferir de novo' }).click(); ok(await aviso(p, 'Esta tarefa ainda não mudou nenhum arquivo.'), 'o motivo da recusa aparece'); await fechaPainel(p);
    // um projeto sem nada ligado não enche a tela com uma oferta que não vale
    await t.muda((F) => { F.conserto['/p/loja'].passos = []; F.lista.push(F.tarefa('c13', { titulo: 'Sem teste', atividade: 'parado', turnos: 1, resposta: 'Pronto.', ...F.com([{ arquivo: 'a.ts', mais: 1, menos: 0 }]) })); }); await abre(p, 'Sem teste'); await espera(300); igual(await cf.count(), 0, 'sem comando nenhum, a oferta não aparece');
    erros.push(...t.erros); await t.fecha();
  },

  /** O que o motor não sabe ao certo: a tela não acusa o trabalho, não absolve, e mostra o que ele viu. */
  async duvida() {
    const t = await abrirTela(nav, { montar: cena(`
      const n = F.lista.find((x) => x.id === 'c4'), base = n.confere.passos, falha = { ...base[2], novos: [], nNovos: 0 }, nova = (id, titulo, x, confere = {}) => F.lista.push({ ...n, id, titulo, criada: Date.now(), confere: { estado: x.estado, vez: 0, de: 3, retrato: 'r1', em: Date.now(), passos: [base[0], base[1]], ...confere } });
      nova('c20', 'Sem a chave', { estado: 'duvida' }, { motivo: 'env', env: true, passos: [base[0], base[1], { ...falha, estado: 'duvida', motivo: 'env', resumo: '1 teste falhou' }] });
      nova('c21', 'Antes não respondeu', { estado: 'duvida' }, { motivo: 'semResposta', passos: [base[0], base[1], { ...falha, estado: 'duvida', motivo: 'semResposta', velhos: [], nVelhos: 0, resumo: '14 testes falharam', vistas: Array.from({ length: 12 }, (_, i) => 'clientes › caso ' + (i + 1)), nVistas: 14 }] });
      nova('c22', 'Falta o pnpm', { estado: 'ambiente' }, { motivo: 'programa', alvo: 'pnpm', passos: [base[0], { cmd: 'pnpm lint', tipo: 'lint', estado: 'naodeu', motivo: 'programa', alvo: 'pnpm', ms: 20, codigo: 127, fim: 'sh: 1: pnpm: not found' }, { cmd: 'pnpm test', tipo: 'teste', estado: 'pulou' }] });
      nova('c23', 'Falha às vezes', { estado: 'passou' }, { instavel: true, passos: [base[0], base[1], { cmd: 'npm test', tipo: 'teste', estado: 'passou', ms: 8100, codigo: 0, instavel: true }] });
      nova('c24', 'Sem espaço', { estado: 'ambiente' }, { motivo: 'disco', passos: [base[0], { cmd: 'npm test', tipo: 'teste', estado: 'naodeu', motivo: 'disco', ms: 900, codigo: 1, fim: 'ENOSPC: no space left on device' }, { cmd: 'npm run build', tipo: 'build', estado: 'pulou', motivo: 'parou' }] });
      nova('c25', 'Projeto mexeu', { estado: 'licenca' }, { motivo: 'package.json', por: 'projeto', passos: [] });
    `), h: 1000 }), { p } = t, cf = p.locator('.fr-painel .cf');
    const vejo = async (nome, titulo, texto, passos) => {
      await abre(p, nome); const r = p.getByRole('tab', { name: 'Resumo' }); if (await r.getAttribute('aria-selected') !== 'true') await r.click(); await foto(p, `duvida-${nome.normalize('NFD').replace(/[^a-z]+/gi, '-')}`, p.locator('.fr-painel'));
      igual([junto(await cf.locator('h2, h3, h4').first().innerText()), junto(await cf.locator(':scope > p').first().innerText())], [titulo, texto], `${nome}: o que diz`);
      if (passos) igual(await cf.locator('.cf-passos > li').evaluateAll((l) => l.map((e) => [e.className, e.querySelector('.cf-diz').textContent, !!e.querySelector('i svg path, i svg circle, i svg line')])), passos.map((x) => [...x, true]), `${nome}: cada comando, com o ícone dele`);
      const cor = await cf.locator('.cf-passos > li > i').evaluateAll((l) => l.map((e) => [e.parentElement.className, getComputedStyle(e).color])), amarelo = await p.evaluate(() => { const e = document.createElement('i'); e.style.color = 'var(--warn)'; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; });
      igual(cor.filter(([c]) => /e-(?:duvida|naodeu)/.test(c)).map(([, c]) => c), cor.filter(([c]) => /e-(?:duvida|naodeu)/.test(c)).map(() => amarelo), `${nome}: amarelo, e não cinza nem vermelho`);
      igual(await cf.evaluate((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('b, .cf-diz, li, p, .btn')].filter((e) => { const x = e.getBoundingClientRect(); return x.width && (x.right > r.right + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')); }).map((e) => e.textContent.slice(0, 40)); }), [], `${nome}: nada cortado`);
      igual(await cf.locator('.cf-nome code').evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), [], `${nome}: o comando aparece inteiro`);
    };
    const oks = [['e-passou', 'Passou em 6 s'], ['e-passou', 'Passou em 2 s']], sumarios = () => cf.locator('.cf-falhas summary').allInnerTexts();
    await vejo('Sem a chave', 'Não deu para saber se algo quebrou', 'O que falha também falha sem este trabalho. Pode ser a falta do seu .env, que não vai para a conferência.', [...oks, ['e-duvida', '1 teste falhou, e falha também sem este trabalho']]);
    igual([await sumarios(), await cf.locator('.fr-dica').count()], [['1 falha que já existia', 'O que o comando mostrou'], 0], 'sem o .env: o que falha fica à mão, e o aviso do .env não se repete'); igual(await p.locator('.fr-rodape .btn.p').innerText().then(junto), 'Juntar ao projeto', 'na dúvida a pessoa decide, e o Juntar continua ali'); await fechaPainel(p);
    await vejo('Antes não respondeu', 'Não deu para saber se algo quebrou', 'Falhou, e o trama não conseguiu ver se já falhava antes.', [...oks, ['e-duvida', '14 testes falharam, e não deu para ver se já falhava antes']]);
    igual([await cf.locator('.cf-falhas > ul > li').count(), await cf.locator('.cf-falhas > ul > li').last().innerText(), await sumarios()], [13, 'e mais 2', ['O que o comando mostrou']], 'sem comparação: o que falhou fica à vista, com a conta do que não coube'); await fechaPainel(p);
    await vejo('Falta o pnpm', 'Falta o programa pnpm', 'Instale neste computador e confira de novo.', [oks[0], ['e-naodeu', 'Falta o programa pnpm'], ['e-pulou', 'Não rodou: outra falhou antes']]); igual(await sumarios(), ['O que o comando mostrou'], 'não rodou: a saída do comando fica à mão'); await fechaPainel(p);
    await vejo('Sem espaço', 'Falta espaço no computador', 'Libere espaço e confira de novo. A conferência usa uma cópia das bibliotecas.', [oks[0], ['e-naodeu', 'Falta espaço no computador'], ['e-pulou', 'Não rodou']]); await fechaPainel(p);
    await vejo('Falha às vezes', 'Passou, mas falha às vezes', 'Um teste falhou uma vez e passou na outra, sem ninguém mudar nada.', [...oks, ['e-passou', 'Passou na segunda vez']]); await fechaPainel(p);
    await vejo('Projeto mexeu', 'Os comandos da conferência mudaram', 'O package.json do projeto mudou desde a sua permissão. Veja antes de permitir.'); await fechaPainel(p);
    igual(await Promise.all(['Sem a chave', 'Falta o pnpm', 'Falha às vezes'].map((n) => cartao(p, n).locator('.cf-selo').innerText().then(junto))), ['Não deu para saber se quebrou', 'Não deu para conferir', 'Passou, mas falha às vezes'], 'e os selos do cartão contam o mesmo');
    erros.push(...t.erros); await t.fecha();
  },

  /** Na conversa: quem falou com o agente foi o trama, e isso aparece como fala dele. */
  async conversa() {
    const t = await abrirTela(nav, { montar: cena(), h: 1000 }), { p } = t, naConversa = async (nome) => { await abre(p, nome); const a = p.getByRole('tab', { name: 'Conversa' }); if (await a.getAttribute('aria-selected') !== 'true') await a.click(); await p.locator('.fr-painel .fcv').waitFor(); await espera(500); };
    await naConversa('Exportar em planilha'); await foto(p, 'conversa-desistiu', p.locator('.fr-painel'));
    igual(await p.locator('.fr-painel .cf-fala').evaluateAll((l) => l.map((e) => [e.className.match(/t-\w+/)[0], e.querySelector('b').textContent, e.querySelector('p')?.textContent ?? ''])),
      [['t-vivo', 'O trama mandou a falha para o Cursor', '2 testes falharam.'], ['t-vivo', 'O trama mandou a falha de novo para o Cursor (2 de 3)', '1 teste falhou.'], ['t-erro', 'O trama parou de pedir: o Cursor tentou 3 vezes', '2 testes falharam.']], 'as falas do trama, na ordem');
    igual(await p.locator('.fr-painel .fcv-fala.voce').count(), 1, 'o recado do trama não aparece como se fosse da pessoa');
    igual(await botoes(p.locator('.fr-painel .cf-pe')), ['Pedir o conserto', 'Conferir de novo'], 'no fim da conversa, os próximos passos'); await fechaPainel(p);
    await naConversa('Busca de clientes'); const viva = p.locator('.fr-painel .cf-fala.viva'); igual([junto(await viva.locator('b').first().innerText()), await viva.locator('p').first().innerText()], ['O trama está conferindo', 'Rodando npm test'], 'conferindo: uma linha viva no fim');
    igual(await viva.locator('.cf-passos > li').count(), 3, 'com os três comandos'); igual(await p.locator('.fcv-compor-nota').innerText(), 'Enviar agora interrompe a conferência.', 'e a nota diz o que acontece se a pessoa escrever, com a chave ligada ou desligada'); await foto(p, 'conversa-viva', p.locator('.fr-painel'));
    // passou enquanto a pessoa olha
    await t.muda((F) => { const x = F.lista.find((y) => y.id === 'c1'); x.confere = { ...x.confere, estado: 'passou', passos: x.confere.passos.map((y) => ({ ...y, estado: 'passou', ms: 4100 })) }; F.conversas.c1.push({ em: Date.now(), de: 'trama', oque: 'conferiu', vez: 0, texto: '' }); x.falas = 9; });
    ok(await ate(async () => (await p.locator('.fr-painel .cf-fala.viva').count()) === 0), 'a linha viva sai quando termina'); ok(await ate(async () => (await p.locator('.fr-painel .cf-fala.t-ok b').allInnerTexts()).includes('O trama conferiu, e passou')), 'e fica a fala com o resultado');
    erros.push(...t.erros); await t.fecha();
  },

  /** Ler os comandos do projeto leva um instante: a janela já abre do tamanho certo, e nada anda embaixo da mão da pessoa. */
  async lugar() {
    const t = await abrirTela(nav, { montar: cena(`F.conserto['/p/loja'].ligado = false; F.demoraConferencia = 900;`), h: 1000 }), { p } = t, nova = p.locator('.fr-nova'), ch = nova.locator('.cf-chave'), alto = async (l) => Math.round((await l.boundingBox()).height);
    await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await ch.waitFor(); await espera(450); const a = [await alto(nova), await alto(ch)]; igual([await ch.getAttribute('aria-busy'), await ch.locator('.cf-nada').innerText(), await ch.getByRole('switch').isDisabled()], ['true', 'Vendo os testes deste projeto…', true], 'enquanto lê: diz o que faz, e a chave espera'); await foto(p, 'chave-lendo');
    await ch.locator('summary').waitFor(); await espera(300); igual([await alto(nova), await alto(ch)], a, 'lido: a janela e a chave continuam do mesmo tamanho'); igual(await ch.getAttribute('aria-busy'), 'false', 'e a chave atende');
    // a segunda vez já abre inteira, e confere por trás
    await p.keyboard.press('Escape'); await nova.waitFor({ state: 'detached' }); await t.muda((F) => { F.conserto['/p/loja'].ligado = true; }); await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await ch.waitFor(); await espera(200); igual([await ch.locator('summary').count(), await ch.getByRole('switch').getAttribute('aria-checked')], [1, 'false'], 'da segunda vez, o que ele leu antes já está lá'); ok(await ate(async () => (await ch.getByRole('switch').getAttribute('aria-checked')) === 'true'), 'e o que mudou aparece em seguida'); igual([await alto(nova), await alto(ch)], a, 'sem nada andar'); await p.keyboard.press('Escape'); await nova.waitFor({ state: 'detached' });
    // um projeto sem teste nenhum também cabe no mesmo lugar
    await t.muda((F) => { F.conserto['/p/loja'].passos = []; F.demoraConferencia = 10; }); await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await ch.locator('.cf-nada').waitFor(); await espera(400); igual([await ch.locator('.cf-nada').innerText(), await alto(ch)], ['Este projeto ainda não tem teste. Peça a um agente para criar.', a[1]], 'sem teste: a mesma altura'); await foto(p, 'chave-sem-teste'); igual([await ch.getByRole('switch').getAttribute('aria-checked'), await ch.getByRole('switch').isDisabled()], ['true', false], 'ligada num projeto que perdeu os testes: ainda dá para desligar');
    erros.push(...t.erros); await t.fecha();
  },

  /** A chave do projeto: ligar pede a palavra da pessoa; escolher comandos só vale depois do botão. */
  async chave() {
    const t = await abrirTela(nav, { montar: cena(`F.conserto['/p/loja'].ligado = false; F.conserto['/p/loja'].aceito = false;`), h: 1000 }), { p } = t, ch = p.locator('.fr-painel .cf-chave'), sw = ch.getByRole('switch'), lista = async () => { await espera(250); if (!(await ch.locator('label').first().isVisible())) await ch.locator('summary').click(); }; await abre(p, 'Tela de login'); await ch.waitFor();
    igual([await sw.getAttribute('aria-checked'), junto(await sw.innerText()), await ch.locator('summary').innerText()], ['false', 'Conserto automático O agente termina, o trama testa. Se algo quebrou, a falha volta para ele, até 3 vezes.', 'Roda npm run typecheck, npm run lint, npm test'], 'a chave começa desligada e diz o que roda');
    await ch.locator('summary').click(); igual(await ch.locator('label').allInnerTexts().then((l) => l.map(junto)), ['Tipos npm run typecheck', 'Escrita npm run lint', 'Testes npm test', 'Montagem npm run build Parece publicar, instalar ou mexer num banco de dados.'], 'os comandos achados no projeto, e por que um não vem ligado');
    igual(await ch.locator('input').evaluateAll((l) => l.map((x) => x.checked)), [true, true, true, false], 'o que parece publicar vem desligado'); ok(/pede a sua permissão/.test(await ch.innerText()), 'diz que vai pedir permissão');
    // desligada, desmarcar só muda o que ela vai pedir
    await ch.getByLabel(/npm run lint/).uncheck(); igual(await t.chamadas('ligarConserto'), [], 'desligada, marcar não chama ninguém'); igual(await ch.getByRole('button', { name: 'Usar estes comandos' }).count(), 0, 'e não há o que aplicar');
    // a pessoa diz não na pergunta
    await t.muda((F) => { F.recusa = true; }); await sw.click(); await espera(300); igual([await t.chamadas('ligarConserto'), await sw.getAttribute('aria-checked')], [[['/p/loja', true, ['npm run typecheck', 'npm test']]], 'false'], 'o não deixa a chave desligada'); ok(await ch.getByLabel(/npm run lint/).isVisible() && !(await ch.getByLabel(/npm run lint/).isChecked()), 'e o que a pessoa marcou continua marcado');
    // o resultado de uma conferência chega enquanto ela escolhe: a tela lê o projeto de novo, e a escolha fica
    await t.muda((F) => { const x = F.lista.find((y) => y.titulo === 'Tela de login'); x.confere = { ...x.confere, estado: x.confere.estado === 'passou' ? 'antes' : 'passou' }; }); await espera(400); ok(!(await ch.getByLabel(/npm run lint/).isChecked()), 'uma leitura nova, igual à de antes, não desfaz o que ela marcou');
    await t.muda((F) => { F.recusa = false; });
    await sw.press('Space'); ok(await ate(async () => (await sw.getAttribute('aria-checked')) === 'true'), 'liga pelo teclado'); igual((await t.chamadas('ligarConserto')).at(-1), ['/p/loja', true, ['npm run typecheck', 'npm test']], 'com os comandos marcados'); igual(await ch.locator('summary').innerText(), 'Roda npm run typecheck, npm test', 'e o resumo muda'); await foto(p, 'chave', ch);
    // ligada, mudar a lista só vale depois do botão
    await lista(); await ch.getByLabel(/npm run lint/).check(); igual((await t.chamadas('ligarConserto')).length, 2, 'ligada, marcar também não chama ninguém'); igual(await botoes(ch), ['Usar estes comandos', 'Voltar'], 'aparece o botão de aplicar');
    await ch.getByRole('button', { name: 'Voltar' }).click(); await espera(150); igual(await ch.getByLabel(/npm run lint/).isChecked().catch(() => null), false, 'Voltar desfaz'); await lista();
    await ch.getByLabel(/npm run lint/).check(); await ch.getByRole('button', { name: 'Usar estes comandos' }).click(); ok(await ate(async () => (await ch.locator('summary').innerText()) === 'Roda npm run typecheck, npm run lint, npm test'), 'Usar estes comandos aplica'); igual((await t.chamadas('ligarConserto')).at(-1), ['/p/loja', true, ['npm run typecheck', 'npm run lint', 'npm test']], 'com a lista nova');
    await lista(); for (const x of [/npm run typecheck/, /npm run lint/, /npm test/]) await ch.getByLabel(x).uncheck(); ok(await ch.getByRole('button', { name: 'Usar estes comandos' }).isDisabled(), 'sem nenhum comando, não há o que usar'); igual(await ch.locator('summary').innerText(), 'Nenhum comando escolhido', 'e o resumo diz isso'); await ch.getByRole('button', { name: 'Voltar' }).click();
    // o motor recusa: a chave não mente
    await t.muda((F) => { F.consertoErro = 'Este projeto ainda não tem histórico de versões.'; }); await sw.click(); ok(await aviso(p, 'Este projeto ainda não tem histórico de versões.'), 'o motivo aparece'); igual(await sw.getAttribute('aria-checked'), 'true', 'e a chave fica como estava');
    await t.muda((F) => { F.consertoErro = ''; }); await sw.click(); ok(await ate(async () => (await sw.getAttribute('aria-checked')) === 'false'), 'desliga'); igual((await t.chamadas('ligarConserto')).at(-1), ['/p/loja', false, null], 'desligar não manda comando nenhum'); await fechaPainel(p);
    // na nova tarefa, a mesma chave; e um projeto sem nada para rodar
    await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); const nova = p.locator('.cf-chave'); await nova.waitFor(); igual(await nova.getByRole('switch').getAttribute('aria-checked'), 'false', 'na nova tarefa, a chave do projeto escolhido'); await foto(p, 'chave-nova'); await p.keyboard.press('Escape'); await espera(400);
    await t.muda((F) => { F.conserto['/p/loja'].passos = []; }); await abre(p, 'Tela de login'); await ch.waitFor(); igual([await sw.isDisabled(), await ch.locator('.cf-nada').innerText(), await ch.locator('details').count()], [true, 'Este projeto ainda não tem teste. Peça a um agente para criar.', 0], 'sem nada para rodar: explica, e não liga');
    // no que já está no projeto, a chave não aparece
    await fechaPainel(p); await t.muda((F) => { const x = F.lista.find((y) => y.id === 'c6'); x.juntada = { em: Date.now(), commit: 'abc' }; x.viva = false; }); await espera(300); await abre(p, 'Tela de login'); igual([await ch.count(), await botoes(p.locator('.fr-painel .cf'))], [0, []], 'no projeto: sem chave e sem botão de conferir'); erros.push(...t.erros); await t.fecha();
  },

  /** A mesma chave em dois lugares da tela conta a mesma coisa, mesmo quando a pasta vem escrita de outro jeito. */
  async duas() {
    const t = await abrirTela(nav, { montar: cena(`F.conserto['/p/loja/'] = F.conserto['/p/loja']; F.lista.find((x) => x.id === 'c6').raiz = '/p/loja/';`), w: 1700, h: 1000 }), { p } = t, noPainel = p.locator('.fr-painel .cf-chave').getByRole('switch'), naNova = p.locator('.fr-nova .cf-chave').getByRole('switch'), as2 = async () => [await noPainel.getAttribute('aria-checked'), await naNova.getAttribute('aria-checked')];
    await abre(p, 'Tela de login'); await noPainel.waitFor(); const abreNova = () => p.getByRole('button', { name: 'Nova tarefa' }).first().press('Enter'); await abreNova(); // pelo teclado: o painel fica por cima do botão
    await naNova.waitFor(); await ate(async () => (await naNova.getAttribute('aria-checked')) === 'true'); igual(await as2(), ['true', 'true'], 'as duas começam ligadas'); await foto(p, 'duas');
    await naNova.click(); await ate(async () => (await naNova.getAttribute('aria-checked')) === 'false'); await espera(200); igual(await as2(), ['false', 'false'], 'desligou numa, desligou na outra');
    await p.keyboard.press('Escape'); await p.locator('.fr-nova').waitFor({ state: 'detached' }); await noPainel.click(); ok(await ate(async () => (await noPainel.getAttribute('aria-checked')) === 'true'), 'o clique seguinte liga de verdade'); igual((await t.chamadas('ligarConserto')).map((x) => x[1]), [false, true], 'e o motor recebe um desligar e um ligar');
    // o que ela está marcando numa não some porque a outra mudou
    const ch = p.locator('.fr-painel .cf-chave'); await ch.locator('summary').click(); await ch.getByLabel(/npm run lint/).uncheck(); await abreNova(); await naNova.waitFor(); await espera(200); await naNova.click(); await ate(async () => (await naNova.getAttribute('aria-checked')) === 'false'); await p.keyboard.press('Escape'); await p.locator('.fr-nova').waitFor({ state: 'detached' });
    igual([await noPainel.getAttribute('aria-checked'), await ch.getByLabel(/npm run lint/).isChecked(), await ch.getByLabel(/npm test/).isChecked()], ['false', false, true], 'a chave conta a verdade, e a escolha dela continua ali'); erros.push(...t.erros); await t.fecha();
  },

  /** Uma leitura que saiu antes do clique chega depois dele: não religa a chave. */
  async atraso() {
    const t = await abrirTela(nav, { montar: cena(), h: 1000 }), { p } = t, sw = p.locator('.fr-painel .cf-chave').getByRole('switch'); await abre(p, 'Tela de login'); await ate(async () => (await sw.getAttribute('aria-checked')) === 'true'); const lidas = (await t.chamadas('conferencia')).length;
    await t.muda((F) => { F.demoraConferencia = 900; const x = F.lista.find((y) => y.id === 'c6'); x.confere = { ...x.confere, estado: 'antes' }; }); ok(await ate(async () => (await t.chamadas('conferencia')).length > lidas), 'um resultado novo faz a tela ler de novo');
    await sw.click(); ok(await ate(async () => (await sw.getAttribute('aria-checked')) === 'false'), 'desligou'); await espera(1300); igual(await sw.getAttribute('aria-checked'), 'false', 'a leitura velha chegou e não valeu');
    // e a que sai depois do clique continua valendo
    await t.muda((F) => { F.demoraConferencia = 10; F.conserto['/p/loja'].ligado = true; const x = F.lista.find((y) => y.id === 'c6'); x.confere = { ...x.confere, estado: 'passou' }; }); ok(await ate(async () => (await sw.getAttribute('aria-checked')) === 'true'), 'a leitura nova vale'); erros.push(...t.erros); await t.fecha();
  },

  /** Um comando marcado saiu do projeto enquanto a pergunta estava aberta: ligou, e a tela diz que ligou. */
  async sumiu() {
    const t = await abrirTela(nav, { montar: cena(`F.conserto['/p/loja'].ligado = false; F.aoLigar = (c) => { c.passos = c.passos.filter((x) => x.cmd !== 'npm run lint'); };`), h: 1000 }), { p } = t, ch = p.locator('.fr-painel .cf-chave'), sw = ch.getByRole('switch'); await abre(p, 'Tela de login'); await ch.locator('summary').waitFor(); igual(await ch.locator('summary').innerText(), 'Roda npm run typecheck, npm run lint, npm test', 'começa com os três');
    await sw.click(); ok(await ate(async () => (await sw.getAttribute('aria-checked')) === 'true'), 'o motor ligou, e a chave mostra'); igual(await ch.locator('summary').innerText(), 'Roda npm run typecheck, npm test', 'com o que ficou no projeto');
    // o "não" com o projeto mudado: a chave conta a verdade, e a escolha dela fica
    await t.muda((F) => { F.conserto['/p/loja'].ligado = false; F.recusa = true; F.aoLigar = (c) => { c.passos = c.passos.filter((x) => x.cmd !== 'npm run build'); }; const x = F.lista.find((y) => y.id === 'c6'); x.confere = { ...x.confere, estado: 'antes' }; }); await ate(async () => (await sw.getAttribute('aria-checked')) === 'false');
    if (!(await ch.locator('label').first().isVisible())) await ch.locator('summary').click(); await ch.getByLabel(/npm run typecheck/).uncheck(); await sw.click(); ok(await ate(async () => (await ch.locator('label').count()) === 2), 'o comando que saiu some da lista'); igual([await sw.getAttribute('aria-checked'), await ch.getByLabel(/npm run typecheck/).isChecked(), await ch.getByLabel(/npm test/).isChecked()], ['false', false, true], 'o não deixa desligada, e a escolha dela continua'); erros.push(...t.erros); await t.fecha();
  },

  /** Pelo teclado, a chave não perde o foco enquanto a pergunta está aberta, e o Esc continua fechando o painel. */
  async foco() {
    const t = await abrirTela(nav, { montar: cena(`F.demoraLigar = 700;`), h: 1000 }), { p } = t, ch = p.locator('.fr-painel .cf-chave'), sw = ch.getByRole('switch'), onde = () => p.evaluate(() => { const e = document.activeElement; return e === document.body ? 'nada' : e.getAttribute('role') ?? e.className; }); await abre(p, 'Tela de login'); await ate(async () => (await sw.getAttribute('aria-checked')) === 'true');
    await sw.focus(); await p.keyboard.press('Space'); await espera(250); igual([await onde(), await sw.isDisabled()], ['switch', true], 'esperando a resposta: a chave não atende, e o foco continua nela'); await p.keyboard.press('Space'); await ate(async () => (await sw.getAttribute('aria-checked')) === 'false'); await espera(900); igual([(await t.chamadas('ligarConserto')).length, await onde(), await sw.getAttribute('aria-checked')], [1, 'switch', 'false'], 'o segundo toque não vira outro pedido, e o foco continua na chave');
    // escolher comandos: os botões somem depois do sim, e o foco fica na chave deles
    await sw.press('Space'); await ate(async () => (await sw.getAttribute('aria-checked')) === 'true'); if (!(await ch.locator('label').first().isVisible())) await ch.locator('summary').click(); await ch.getByLabel(/npm run lint/).uncheck(); const usar = ch.getByRole('button', { name: 'Usar estes comandos' }); await usar.focus(); await p.keyboard.press('Enter'); await usar.waitFor({ state: 'detached' }); await espera(120); ok(/\bcf-chave\b/.test(await onde()), `o foco fica na chave do projeto: ${await onde()}`);
    await p.keyboard.press('Escape'); await p.locator('.fr-painel').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {}); igual(await p.locator('.fr-painel').count(), 0, 'e o Esc fecha o painel'); erros.push(...t.erros); await t.fecha();
  },

  /** Os botões da conferência somem quando ela começa: o foco vai para o que ficou em volta, no detalhe e na conversa. */
  async botoes() {
    const t = await abrirTela(nav, { montar: cena(`F.aoConferir = (x) => { x.confere = { estado: 'fila', vez: x.confere?.vez ?? 0, de: 3, retrato: 'r1', em: Date.now(), passos: [] }; }; F.aoConsertar = (x) => Object.assign(x, { viva: true, atividade: 'trabalhando', desde: Date.now(), ultimoSinal: Date.now(), confere: { ...x.confere, mandou: true, vez: 1, motivo: undefined } });`), h: 1000 }), { p } = t, painel = p.locator('.fr-painel');
    const dentro = () => p.evaluate(() => { const a = document.activeElement; return a && a !== document.body && !!a.closest('.fr-painel') ? a.className : 'perdido'; }), esc = async (o) => { await p.keyboard.press('Escape'); await painel.waitFor({ state: 'detached', timeout: 3000 }).catch(() => {}); igual(await painel.count(), 0, `${o}: o Esc fecha o painel`); if (await painel.count()) await fechaPainel(p); };
    const some = async (nome, botao, aba, onde) => { await abre(p, nome); const a = p.getByRole('tab', { name: aba }); if (await a.getAttribute('aria-selected') !== 'true') await a.click(); await espera(300); const b = painel.getByRole('button', { name: botao }); await b.focus(); await p.keyboard.press('Enter'); await b.waitFor({ state: 'detached' }); await espera(150); const d = await dentro(); ok(onde.test(d), `${nome}, ${aba}: o foco fica no painel (${d})`); await esc(`${nome}, ${aba}`); };
    await some('Tela de login', 'Conferir de novo', 'Resumo', /(?:^| )cf(?: |$)/); await some('Nunca conferida', 'Conferir agora', 'Resumo', /(?:^| )cf(?: |$)/); await some('Exportar em planilha', 'Pedir o conserto', 'Conversa', /\bfcv\b/); await some('Filtro por cidade', 'Pedir o conserto', 'Resumo', /(?:^| )cf(?: |$)/);
    // abrir um arquivo do atalho troca de aba, e o foco também não cai
    await abre(p, 'Cupom de desconto'); await painel.locator('.cf-atalhos button').focus(); await p.keyboard.press('Enter'); await painel.locator('.cf').waitFor({ state: 'detached' }); await espera(200); ok((await dentro()) !== 'perdido', 'ver o arquivo: o foco continua no painel'); await esc('ver o arquivo');
    // quem já foi para outro lugar não é puxado de volta
    await abre(p, 'Endereço de entrega'); await t.muda((F) => { const antes = F.aoConferir; F.aoConferir = (x) => setTimeout(() => { antes(x); F.emitir(); }, 500); }); await painel.getByRole('button', { name: 'Conferir de novo' }).click(); await painel.getByRole('tab', { name: 'Resumo' }).focus(); await espera(1000); igual(await p.evaluate(() => document.activeElement.getAttribute('role')), 'tab', 'quem saiu do botão continua onde foi'); await fechaPainel(p);
    // com o mouse, o clique não deixa contorno em volta da conferência
    await t.muda((F) => { const x = F.lista.find((y) => y.id === 'c8'); x.confere = { ...x.confere, estado: 'passou' }; }); await abre(p, 'Endereço de entrega'); await painel.getByRole('button', { name: 'Conferir de novo' }).click(); await painel.getByRole('button', { name: 'Conferir de novo' }).waitFor({ state: 'detached' }); await espera(200); igual(await painel.locator('.cf').evaluate((e) => getComputedStyle(e).outlineStyle), 'none', 'com o mouse, sem contorno'); erros.push(...t.erros); await t.fecha();
  },

  /** O leitor de tela ouve o resultado, e não a conta dos arquivos copiados a cada meio segundo. */
  async leitor() {
    const t = await abrirTela(nav, { montar: cena(), h: 1000 }), { p } = t; await abre(p, 'Preparando a cópia'); const viva = p.locator('.fr-painel .cf [aria-live]'); igual([await viva.count(), await p.locator('.fr-painel .cf').getAttribute('aria-live')], [1, null], 'uma região viva só, e não a conferência inteira'); igual(junto(await viva.innerText()), 'O trama está conferindo', 'com o título'); igual(await p.locator('.fr-painel .cf').evaluate((e) => Math.round(e.querySelector(':scope > p').getBoundingClientRect().top - e.querySelector('.tit').getBoundingClientRect().bottom)), 10, 'o título continua com o respiro dele');
    await viva.evaluate((e) => { window.__n = 0; new MutationObserver((l) => { window.__n += l.length; }).observe(e, { subtree: true, characterData: true, childList: true }); });
    for (const k of [13_000, 14_500, 16_200]) { await t.muda((F, n) => { F.lista.find((y) => y.id === 'c2').confere.copiados = n; }, k); await espera(80); } ok(/Copiando 16\.200 arquivos/.test(await p.locator('.fr-painel .cf').innerText()), 'a conta anda na tela'); igual(await p.evaluate(() => window.__n), 0, 'e não é lida em voz alta');
    await t.muda((F) => { const x = F.lista.find((y) => y.id === 'c2'); x.confere = { ...x.confere, estado: 'passou', copiados: undefined, passos: [{ cmd: 'npm test', tipo: 'teste', estado: 'passou', ms: 900 }] }; }); await espera(200); igual([junto(await viva.innerText()), (await p.evaluate(() => window.__n)) > 0], ['A conferência passou', true], 'o resultado é'); erros.push(...t.erros); await t.fecha();
  },

  /** Por dentro da tarefa, no Workspace: a conferência fica entre o que mudou e a entrega, com o fio na cor do resultado. */
  async dentro() {
    const caixas = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.react-flow__node')].map((n) => { const r = n.getBoundingClientRect(); return [n.dataset.id, { x: r.x, y: r.y, w: r.width, h: r.height }]; })));
    for (const [id, titulo, fios] of [['c4', 'A conferência falhou', 1], ['c1', 'O trama está conferindo', 0], ['c6', 'A conferência passou', 0]]) {
      const t = await abrirTela(nav, { montar: cena(), onde: `/frota?dentro=t:${id}` }), { p } = t, no = p.locator('.dt-confere'); ok(await ate(() => no.count(), 15000), `${id}: a conferência aparece por dentro`); await espera(700); await foto(p, `dentro-${id}`);
      igual(junto(await no.locator('h2, h3, h4').first().innerText()), titulo, `${id}: o título`); const c = await caixas(p), k = Object.keys(c), de = (x) => c[k.find((y) => y.endsWith(x)) ?? ''], a = de('mudou'), b = de('confere'), e = de('entrega');
      ok(a && b && e, `${id}: as três peças na tela (${k})`); if (a && b && e) ok(a.y + a.h <= b.y && b.y + b.h <= e.y, `${id}: uma embaixo da outra, sem encostar: ${JSON.stringify([a, b, e])}`);
      igual(await p.locator('.tt-fio.j-erro').count(), fios, `${id}: o fio vermelho só quando falhou`);
      if (id === 'c4') { igual(await botoes(no), ['Conferir de novo'], 'o conserto fica no cartão da entrega, sem repetir'); await no.getByRole('button', { name: 'Conferir de novo' }).click(); await espera(300); igual(await t.chamadas('conferir'), [['c4']], 'e o botão funciona ali'); }
      erros.push(...t.erros.map((x) => `${id}: ${x}`)); await t.fecha();
    }
  },

  /** Letra grande: tudo cresce junto, sem cortar nem vazar. */
  async letra() {
    const t = await abrirTela(nav, { montar: cena(), w: 1280, h: 900, ls: {} }), { p } = t; await abre(p, 'Filtro por cidade'); await p.locator('[data-letra=grande]').click(); await espera(300); await foto(p, 'letra', p.locator('.fr-painel'));
    const vaza = () => p.locator('.fr-painel .cf').evaluate((cf) => { const r = cf.getBoundingClientRect(); return [...cf.querySelectorAll('b, code, .cf-diz, li, p, .btn')].filter((e) => { const x = e.getBoundingClientRect(); return x.width && (x.right > r.right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); }).map((e) => `${e.className || e.tagName}: ${e.textContent.slice(0, 40)}`); });
    igual(await vaza(), [], 'nada cortado nem para fora'); igual(await p.locator('.cf .cf-diz').last().evaluate((e) => getComputedStyle(e).fontSize), '15.625px', 'a letra dos passos cresceu'); erros.push(...t.erros); await t.fecha();
  },

  /** As duas cores do tema: todo texto da conferência tem contraste para ler. */
  async cores() {
    for (const tema of ['light', 'dark']) {
      const t = await abrirTela(nav, { montar: cena(), h: 1000, cfg: { tema } }), { p } = t;
      const fracos = (onde) => p.locator(onde).evaluateAll((l) => {
        const cor = (s) => { const c = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }); c.fillStyle = s; c.fillRect(0, 0, 1, 1); const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
        const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const fundo = (e) => { const pilha = []; for (let x = e; x; x = x.parentElement) { const c = cor(getComputedStyle(x).backgroundColor); if (c[3]) pilha.push(c); if (c[3] === 1) break; } return pilha.reverse().reduce((b, c) => [0, 1, 2].map((i) => c[i] * c[3] + b[i] * (1 - c[3])), [255, 255, 255]); };
        const ruins = [];
        for (const raiz of l) for (const e of raiz.querySelectorAll('*')) { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || !e.getBoundingClientRect().width || e.closest('[disabled], svg')) continue; const f = fundo(e), c = cor(getComputedStyle(e).color), a = lum(c), b = lum(f), r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (r < 4.5) ruins.push(`${e.className || e.tagName} "${e.textContent.trim().slice(0, 30)}" ${r.toFixed(2)}`); }
        return [...new Set(ruins)];
      });
      igual(await fracos('.fr-cartao .cf-selo'), [], `${tema}: selos`); for (const nome of ['Filtro por cidade', 'Cupom de desconto', 'Trocar a cor', 'Busca de clientes']) { await abre(p, nome); await p.evaluate(() => { for (const d of document.querySelectorAll('.fr-painel .cf details, .fr-painel .cf-chave details')) d.open = true; }); await espera(250); igual(await fracos('.fr-painel .cf, .fr-painel .cf-chave'), [], `${tema}: detalhe ${nome}`); await fechaPainel(p); }
      await abre(p, 'Exportar em planilha'); await p.getByRole('tab', { name: 'Conversa' }).click(); await espera(500); igual(await fracos('.fr-painel .cf-fala'), [], `${tema}: conversa`); erros.push(...t.erros.map((x) => `${tema}: ${x}`)); await t.fecha();
    }
  },

  /** Na web, o exemplo mostra a volta inteira, e nada ali finge que roda. */
  async web() {
    const t = await abrirTela(nav, { h: 1000 }), { p } = t, sinal = cartao(p, 'Relatório mensal').locator('.fr-sinal').last(), visto = [], fim = Date.now() + 42_000;
    while (Date.now() < fim && !(visto.includes('Consertando o que falhou') && visto.at(-1) === 'Pronto para você revisar')) { const x = junto(await sinal.innerText().catch(() => '')); if (x && visto.at(-1) !== x) visto.push(x); await espera(250); }
    const i = visto.indexOf('Consertando o que falhou'); ok(i > 0 && visto[i - 1] === 'O trama está conferindo' && visto[i + 1] === 'O trama está conferindo' && visto[i + 2] === 'Pronto para você revisar', `o exemplo faz a volta inteira: ${visto.join(' → ')}`);
    await abre(p, 'Tela de login mais simples'); const cf = p.locator('.fr-painel .cf'), ch = p.locator('.fr-painel .cf-chave'); igual(junto(await cf.locator('h2, h3, h4').first().innerText()), 'A conferência passou', 'o exemplo tem o resultado'); await foto(p, 'web', p.locator('.fr-painel'));
    ok(await cf.getByRole('button', { name: 'Conferir de novo' }).isDisabled(), 'e o botão não finge'); ok(/Exemplo: funciona no app para computador\./.test(await cf.innerText()), 'dizendo por quê'); ok(await ch.getByRole('switch').isDisabled(), 'a chave também não finge'); erros.push(...t.erros); await t.fecha();
  },

  /** Na web, com a conversa aberta o tempo todo: a volta inteira aparece ali, inclusive o resultado do fim. */
  async demo() {
    const t = await abrirTela(nav, { h: 1000 }), { p } = t; await abre(p, 'Relatório mensal'); const a = p.getByRole('tab', { name: 'Conversa' }); if (await a.getAttribute('aria-selected') !== 'true') await a.click(); await p.locator('.fr-painel .fcv').waitFor();
    const falas = () => p.locator('.fr-painel .cf-fala b').allInnerTexts(), visto = []; ok(await ate(async () => { const l = await falas(); for (const x of l) if (visto.at(-1) !== x) visto.push(x); return l.includes('O trama conferiu de novo, e agora passa'); }, 50_000), `o fim da volta aparece na conversa aberta: ${visto.join(' → ')}`); await foto(p, 'demo', p.locator('.fr-painel')); erros.push(...t.erros); await t.fecha();
  },
};
for (const [n, f] of Object.entries(casos)) if (!qual || qual === n || qual === '-') await f().catch((e) => erros.push(`${n}: ${e.stack?.slice(0, 900)}`));
await nav.close(); console.log(JSON.stringify({ erros }, null, 1)); if (!erros.length) console.log(`conserto-tela${qual ? ' ' + qual : ''}: ${feitas} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
