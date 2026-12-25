// O conserto que saiu do Debug, depois que a pessoa o juntou ao projeto (0.45), na tela: o trama espera o projeto recarregar, abre as
// mesmas telas sozinho e diz se o problema sumiu. Se continua, "Mandar de novo" abre o pedido com a história do que já foi tentado.
// As regras puras estão em tests/conserto-debug-0.45.mjs. Aqui o motor é de mentira (tests/apoio/debug-tela.cjs).
//   npx vite --port 5174 --strictPort & BASE=http://localhost:5174 node tests/conserto-debug-tela-0.45.mjs [caso|-] [pasta das fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const exige = createRequire(import.meta.url), { chromium, espera, abrirTela } = exige('./apoio/ponte-tela.cjs'), { abrirDebug, sistema } = exige('./apoio/debug-tela.cjs');
let n = 0; const erros = [], ok = (c, m, veio) => { n++; if (!c) erros.push(`${m}${veio === undefined ? '' : `: veio ${JSON.stringify(veio)?.slice(0, 400)}`}`); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const [qual = '-', pasta = ''] = process.argv.slice(2); if (pasta) fs.mkdirSync(pasta, { recursive: true });
const nav = await chromium.launch();
const veste = (nome, x) => ({ ...x, foto: async (f) => { if (pasta) { await x.p.mouse.move(2, 2); await espera(150); await x.p.screenshot({ path: `${pasta}/${nome}-${f}.png` }); } }, fecha: async () => { erros.push(...x.erros.map((e) => `${nome}: ${e}`)); await x.fecha(); } });
const LOCAL = sistema('loja', { nome: 'Loja da Ana', url: 'http://localhost:3000/', ambiente: 'maquina', root: '/p/loja' }), TESTE = sistema('loja', { nome: 'Loja da Ana' }), RUINS = ['/relatorios', '/clientes/3', '/relatorios/vendas', '/ajustes/pagamentos'];
const bt = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }), faixa = (p) => p.locator('.dg-faixa'), painel = (p) => p.locator('.dg-painel'), jan = (p, name) => p.getByRole('dialog', { name });
const conta = async (p) => (await painel(p).getByRole('list', { name: 'Telas por saúde' }).locator('li').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
const cartao = (p, nome) => p.locator('.dg-quadro .dg-aba', { has: p.locator('h3', { hasText: new RegExp(`^${nome}$`) }) }), linha = (p, t) => painel(p).locator('.dg-pb', { hasText: t }).first();
/** Espera a faixa dizer isto, e devolve quanto levou. */
const diz = async (p, t, ms = 30_000) => { const i = Date.now(); try { await faixa(p).getByRole('status').getByText(t).first().waitFor({ timeout: ms }); ok(true, ''); } catch { ok(false, `a faixa diz “${t}”`, await faixa(p).getByRole('status').innerText().catch(() => 'sem faixa')); } return Date.now() - i; };
const visitas = (p) => p.evaluate(() => window.__f.debug.visitas.length), quais = (p, de) => p.evaluate((x) => window.__f.debug.visitas.slice(x), de);
/** O app no sistema, já caçado, com um conserto pedido para o que está quebrado. `t`: a tarefa que nasceu. */
async function pedido(nome, { s = LOCAL, debug = {}, ...o } = {}) {
  const x = veste(nome, await abrirDebug(nav, { onde: '/debug?s=loja', debug: { sistemas: [s], visita: 20, ...debug }, ...o })), { p } = x;
  await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).waitFor({ timeout: 40_000 }); await espera(500);
  await bt(p, 'Mandar consertar 4').click(); const f = jan(p, 'Nova tarefa'); await f.waitFor(); if (!s.root) { await f.getByRole('button', { name: /loja/ }).first().click().catch(() => undefined); }
  return { ...x, f, comeca: async () => { await f.getByRole('button', { name: 'Começar' }).click(); await f.waitFor({ state: 'detached' }); await espera(400); } };
}
/** A pessoa juntou: a Frota conta que o trabalho entrou no projeto. `depois`: os caminhos que o conserto arrumou de verdade. */
const junta = (muda, depois = RUINS, commit = 'abc1234def') => muda((F, [d, c]) => { const t = F.lista.at(-1); t.juntada = { em: Date.now(), commit: c }; t.viva = false; t.atividade = 'parado'; F.debug.depois = d; }, [depois, commit]);

const CASOS = {
  /** O exemplo, na web: quem olha vê o ciclo inteiro se fechar, sem tocar em mais nada. */
  async exemplo() {
    const x = veste('exemplo', await abrirTela(nav, { onde: '/debug', w: 1366, h: 768 })), { p } = x; await bt(p, 'Ver o exemplo').click(); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).waitFor({ timeout: 40_000 }); await espera(400);
    await bt(p, 'Mandar consertar 4').click(); await espera(500); ok(/Claude Code está consertando\./.test(await cartao(p, 'Relatórios').innerText()), 'o agente conserta'); await x.foto('1-consertando');
    await diz(p, 'O conserto entrou. Confiro já.', 12_000); ok(/Conserto no projeto\. Confiro já\./.test(await cartao(p, 'Relatórios').innerText()), 'o cartão também diz que o trama vai conferir', await cartao(p, 'Relatórios').innerText()); igual(await cartao(p, 'Relatórios').locator('button[aria-label^="Conferir de novo"].p').count(), 0, 'e não pede que a pessoa faça isso'); await x.foto('2-espera');
    await diz(p, /Conferindo de novo/, 6000); await x.foto('3-conferindo'); await diz(p, 'Os 4 problemas sumiram.'); igual(await conta(p), ['9 boas', '4 com atenção'], 'nenhuma tela continua quebrada'); ok(await faixa(p).locator('.dg-faixa-t.ok').count() === 1, 'a faixa fica verde'); await x.foto('4-sumiram');
    await espera(5000); await diz(p, 'Os 4 problemas sumiram.', 500); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).click(); await diz(p, /Tramando: abri/, 5000); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).waitFor({ timeout: 40_000 }); await diz(p, /telas vistas/, 3000); await x.fecha();
  },
  /** O app: entrou no projeto, as mesmas quatro telas são abertas uma vez, e só elas. */
  async sumiu() {
    const x = await pedido('sumiu'), { p } = x; await x.comeca(); const antes = await visitas(p); await junta(x.muda); await diz(p, 'O conserto entrou. Confiro já.', 3000); igual(await visitas(p), antes, 'espera o projeto recarregar antes de abrir'); igual(await faixa(p).getByRole('button', { name: /Entrar/ }).count(), 0, 'e a faixa não oferece outra coisa enquanto isso'); await x.foto('espera');
    await diz(p, 'Os 4 problemas sumiram.'); igual((await quais(p, antes)).sort(), [...RUINS].sort(), 'abriu as quatro telas do conserto, uma vez cada'); igual(await conta(p), ['9 boas', '4 com atenção'], 'as quatro ficam boas'); ok(/4 resolvidos/.test(await painel(p).innerText()), 'o painel conta o que foi resolvido'); await x.foto('sumiram');
    igual(await p.locator('.av-card').count(), 0, 'quem está olhando não recebe aviso no canto'); igual((await x.chamadas('debug.comecar')).at(-1)[1], { palavra: false }, 'e nunca se passa pela pessoa');
    const g = await p.evaluate(() => JSON.parse(window.__f.debug.resultados.loja).consertos.at(-1)); ok(g.junto?.commit === 'abc1234def' && g.onde?.length === 4, 'fica guardado quando entrou, e onde estava cada problema', g); await x.fecha();
  },
  /** O projeto demorou para recarregar: o trama olha outra vez antes de dizer que não deu certo. */
  async demora() {
    const x = await pedido('demora'), { p } = x; await x.comeca(); await junta(x.muda, []); const antes = await visitas(p); await diz(p, 'Ainda aparece. Olho de novo já.', 12_000); await x.muda((F, d) => { F.debug.depois = d; }, RUINS); await x.foto('de-novo');
    const ms = await diz(p, 'Os 4 problemas sumiram.', 25_000); ok(ms > 6000, 'dá tempo de um servidor voltar', ms); igual((await quais(p, antes)).length, 8, 'olhou as quatro telas duas vezes'); ok(/4 resolvidos/.test(await painel(p).innerText()), 'e o antes continua sendo o de antes do conserto', (await painel(p).innerText()).slice(0, 300)); await x.fecha();
  },
  /** O conserto não bastou: a pessoa manda de novo com um clique, e o pedido conta o que já foi tentado. */
  async continua() {
    const x = await pedido('continua'), { p } = x; await x.comeca(); await junta(x.muda, []); await diz(p, 'O conserto entrou, e os 4 problemas continuam.', 40_000); await x.foto('continuam');
    ok(/continua depois do conserto/.test(await linha(p, 'Erro no programa da tela').innerText()), 'a linha do problema diz que o conserto não bastou', await linha(p, 'Erro no programa da tela').innerText()); ok(await bt(p, 'Mandar consertar 4').isEnabled(), 'e ele pode ser escolhido outra vez'); igual((await x.chamadas('criar')).length, 1, 'nenhuma tarefa nasce sozinha');
    await cartao(p, 'Relatórios').getByRole('button', { name: /^Ver a tela/ }).click(); await espera(700); ok(/O conserto entrou, e o problema continua\. Se o projeto não recarrega sozinho, reinicie/.test((await painel(p).innerText()).replace(/\s+/g, ' ')), 'a tela aberta diz o que fazer', (await painel(p).innerText()).slice(0, 400)); ok(await painel(p).getByRole('button', { name: 'Mandar de novo' }).isVisible(), 'com o botão de mandar de novo'); await x.foto('uma-tela'); await painel(p).getByRole('button', { name: 'Todas as telas' }).click(); await espera(400);
    await faixa(p).getByRole('button', { name: 'Mandar de novo' }).click(); await x.f.waitFor(); const t = await x.f.locator('textarea').first().inputValue(); ok(/^Consertar de novo 4 problemas em Loja da Ana\n/.test(t), 'o pedido já vai escrito', t.slice(0, 120)); ok(/Um conserto já entrou no projeto para isto, e não bastou: o trama conferiu de novo depois/.test(t) && /git diff abc1234\^1 abc1234/.test(t), 'com o que já foi tentado, e como ver', t.slice(0, 900)); await x.foto('pedido');
    await x.comeca(); ok(/consertando/.test(await linha(p, 'Erro no programa da tela').innerText()), 'mandado, volta a dizer quem conserta'); await junta(x.muda, ['/relatorios'], 'fff9999aaa'); await diz(p, /^3 de 4 problemas continuam\./, 40_000);
    ok(/continua depois de 2 consertos/.test(await painel(p).innerText()), 'e conta os dois', (await painel(p).innerText()).slice(0, 700)); await x.fecha();
  },
  /** Quem está em outra parte do trama recebe o aviso no canto, e ele leva ao sistema. */
  async fora() {
    const x = await pedido('fora'), { p } = x; await x.comeca(); await p.evaluate(() => { history.pushState({}, '', '/tarefas'); dispatchEvent(new PopStateEvent('popstate')); }); await p.locator('.page-hd').waitFor(); await espera(500); await junta(x.muda); const av = p.locator('.av-card', { hasText: 'Conferi o conserto' }); await av.waitFor({ timeout: 25_000 }).catch(() => undefined);
    ok(/Loja da Ana/.test(await av.innerText().catch(() => '')) && /Conferi o conserto\. Os 4 problemas sumiram\./.test(await av.innerText().catch(() => '')), 'o aviso diz de que sistema é e o que deu', await p.locator('.avs-stack').innerText().catch(() => 'sem aviso')); await x.foto('aviso'); await av.getByRole('button', { name: /^Abrir/ }).click(); await diz(p, 'Os 4 problemas sumiram.', 8000); await x.fecha();
  },
  /** O projeto está desligado: o trama não liga nada, diz o que houve e deixa um botão. */
  async caiu() {
    const x = await pedido('caiu'), { p } = x; await x.comeca(); await x.muda((F) => { F.debug.falha = 'ERR_CONNECTION_REFUSED'; }); await junta(x.muda); await diz(p, 'O sistema parou de responder. Confira se ele está no ar.', 40_000); igual((await x.chamadas('debug.comecar')).length, 3, 'tentou duas vezes, e parou'); await x.foto('caiu');
    await x.muda((F) => { F.debug.falha = null; }); await faixa(p).getByRole('button', { name: 'Tentar de novo' }).click(); await diz(p, 'Os 4 problemas sumiram.'); await x.fecha();
  },
  /** A entrada acabou: nenhuma janela se abre sozinha na frente da pessoa. */
  async entrar() {
    const x = await pedido('entrar'), { p } = x; await x.comeca(); await x.muda((F) => { F.debug.pedeEntrada = true; }); await junta(x.muda); await diz(p, 'A sua entrada neste sistema acabou. Entre de novo para conferir.', 40_000); await espera(700); igual(await p.getByRole('dialog').count(), 0, 'nenhuma janela se abre sozinha'); await x.foto('entrar');
    await faixa(p).getByRole('button', { name: 'Entrar' }).click(); await p.getByRole('dialog').waitFor(); await x.fecha();
  },
  /** Num sistema de teste, o conserto só chega depois de publicado: quem sabe disso é a pessoa. */
  async teste() {
    const x = await pedido('teste', { s: { ...TESTE, root: '/p/loja' } }), { p } = x; await x.comeca(); const antes = await visitas(p); await junta(x.muda, []); await espera(6000); igual(await visitas(p), antes, 'o trama não abre nada sozinho'); await diz(p, '4 telas para conferir', 500); ok(/só chega depois de publicado/.test(await faixa(p).getByRole('status').getAttribute('title') ?? ''), 'e a dica diz por quê');
    await faixa(p).getByRole('button', { name: 'Conferir de novo' }).click(); await diz(p, 'O conserto entrou, e os 4 problemas continuam.'); await cartao(p, 'Relatórios').getByRole('button', { name: /^Ver a tela/ }).click(); await espera(600); ok(/Aqui ele só chega depois de publicado\./.test(await painel(p).innerText()), 'a tela diz que falta publicar', (await painel(p).innerText()).slice(0, 300)); await x.foto('continua');
    await painel(p).getByRole('button', { name: 'Mandar de novo' }).click(); await x.f.waitFor(); const t = await x.f.locator('textarea').first().inputValue(); ok(/pode ainda não ter chegado neste ambiente/.test(t) && !/não bastou/.test(t), 'e o pedido não acusa um conserto que pode não ter sido publicado', t.slice(0, 700)); await x.fecha();
  },
  /** Já havia uma caçada andando: ele espera ela acabar, e só abre o que ela ainda não tinha visto depois do conserto. */
  async ocupado() {
    const x = await pedido('ocupado', { debug: { visita: 350 } }), { p } = x;
    await x.comeca(); let de = await visitas(p); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).click(); await diz(p, /Tramando: abri/, 5000); await junta(x.muda); await diz(p, 'Os 4 problemas sumiram.', 40_000);
    igual([(await x.chamadas('debug.comecar')).length, (await quais(p, de)).filter((c) => RUINS.includes(c)).length], [2, 4], 'a caçada já abriu as quatro depois do conserto: ninguém abre outra vez'); await x.fecha();
    // a caçada tinha acabado de ver as quatro, ainda com o problema
    const y = await pedido('ocupado-fim', { debug: { visita: { '/ajuda': 6000, '/equipe': 6000, '/ajustes/equipe': 6000 } } }), q = y.p; await y.comeca(); de = await visitas(q); await faixa(q).getByRole('button', { name: 'Caçar de novo' }).click();
    await q.waitForFunction((k) => { const v = window.__f.debug.visitas.slice(k.de); return k.l.every((c) => v.includes(c)); }, { de, l: RUINS }, { timeout: 30_000 }); await espera(600); const andando = await faixa(q).getByRole('button', { name: 'Parar' }).count(); await junta(y.muda); await diz(q, 'Os 4 problemas sumiram.', 40_000);
    igual([andando, (await y.chamadas('debug.comecar')).length, (await quais(q, de)).filter((c) => RUINS.includes(c)).length], [1, 3, 8], 'viu as quatro antes do conserto: ele espera a caçada e abre as quatro de novo'); await y.fecha();
  },
  /** Quem confere, ou manda parar, toma a vez dele. */
  async pessoa() {
    const y = await pedido('na-mao'), { p } = y; await y.comeca(); await cartao(p, 'Relatórios').getByRole('button', { name: /^Ver a tela/ }).click(); await espera(700); await junta(y.muda); await diz(p, 'O conserto entrou. Confiro já.', 3000); await painel(p).getByRole('button', { name: 'Conferir de novo' }).click(); await espera(6000);
    igual((await y.chamadas('debug.comecar')).length, 2, 'a pessoa conferiu uma tela na mão: ele não abre as mesmas telas por cima'); await diz(p, '3 telas para conferir', 500); await y.fecha();
    const z = await pedido('parar', { debug: { visita: 500 } }); await z.comeca(); await faixa(z.p).getByRole('button', { name: 'Caçar de novo' }).click(); await diz(z.p, /Tramando: abri/, 5000); await junta(z.muda); await espera(300); await faixa(z.p).getByRole('button', { name: 'Parar' }).click(); await espera(6000); igual([(await z.chamadas('debug.comecar')).length, /Confiro já/.test(await faixa(z.p).innerText())], [2, false], 'a pessoa parou: o trama não começa outra visita sozinho'); await z.fecha();
  },
  /** Outro conserto entra enquanto ele confere o primeiro: nenhum dos dois fica para trás. */
  async dois() {
    const x = veste('dois', await abrirDebug(nav, { onde: '/debug?s=loja', debug: { sistemas: [LOCAL], visita: 20 } })), { p } = x, f = jan(p, 'Nova tarefa'); await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).waitFor({ timeout: 40_000 }); await espera(500);
    for (const nome of ['Relatórios', 'Pagamentos']) { await cartao(p, nome).getByRole('button', { name: /^Ver a tela/ }).click(); await espera(700); await painel(p).getByRole('button', { name: 'Mandar consertar' }).click(); await f.waitFor(); await f.getByRole('button', { name: 'Começar' }).click(); await f.waitFor({ state: 'detached' }); await espera(400); await painel(p).getByRole('button', { name: 'Todas as telas' }).click(); await espera(300); }
    const entra = (n, d) => x.muda((F, [i, c]) => { const t = F.lista.at(i); t.juntada = { em: Date.now(), commit: 'c' + i }; t.viva = false; t.atividade = 'parado'; F.debug.depois = c; F.debug.visita = 900; }, [n, d]);
    await entra(-2, ['/relatorios']); await diz(p, /Conferindo de novo 1 tela/, 8000); await entra(-1, ['/relatorios', '/ajustes/pagamentos']); await diz(p, 'Os 2 problemas sumiram.', 40_000); await x.fecha();
  },
  /** Só a API mostrava: a chamada é feita de novo, e nenhuma tela é aberta por isso. */
  async api() {
    const x = veste('api', await abrirDebug(nav, { onde: '/debug?s=loja', debug: { sistemas: [LOCAL], visita: 20 } })), { p } = x; await faixa(p).getByRole('button', { name: 'Caçar problemas' }).click(); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).waitFor({ timeout: 40_000 });
    const folha = jan(p, 'Ligar a API'); await p.locator('.page-hd').getByRole('button', { name: 'Ligar a API' }).click(); await folha.getByRole('button', { name: 'Ligar e conferir' }).waitFor({ timeout: 10_000 }); await folha.getByRole('button', { name: 'Ligar e conferir' }).click(); await folha.waitFor({ state: 'detached' }); await faixa(p).getByRole('button', { name: 'Caçar de novo' }).waitFor({ timeout: 40_000 }); await espera(400);
    await painel(p).getByRole('tab', { name: /^APIs/ }).click(); await painel(p).locator('.dg-li', { has: p.locator('code[title="GET /api/cupons"]') }).click(); await espera(300); await painel(p).getByRole('button', { name: 'Mandar consertar' }).click(); const f = jan(p, 'Nova tarefa'); await f.waitFor(); await f.getByRole('button', { name: 'Começar' }).click(); await f.waitFor({ state: 'detached' }); await espera(400);
    const antes = await visitas(p), chamou = (await x.chamadas('debug.apiChamar')).length; await junta(x.muda, ['/api/cupons']); await diz(p, 'O problema sumiu.', 25_000); igual(await visitas(p), antes, 'nenhuma tela foi aberta'); igual((await x.chamadas('debug.apiChamar')).slice(chamou).map(([u]) => new URL(u).pathname), ['/api/cupons'], 'só aquela chamada foi feita'); await x.foto('sumiu'); await x.fecha();
  },
  /** O trama foi fechado e aberto depois do pedido. A pessoa junta pela Frota, sem passar pelo Debug, e ele se lembra. */
  async lembra() {
    const x = await pedido('lembra'); await x.comeca(); const [resultado, tarefa] = await x.p.evaluate(() => [window.__f.debug.resultados.loja, window.__f.lista.at(-1)]); await x.fecha();
    const y = veste('lembra', await abrirDebug(nav, { onde: '/frota', debug: { sistemas: [sistema('outro', { url: 'http://localhost:4000/', ambiente: 'maquina' }), LOCAL], visita: 20, resultados: { loja: resultado } }, cfg: { trabalhos: [] }, montarMais: undefined })), { p } = y; await p.locator('.page-hd').waitFor(); await y.muda((F, t) => { F.lista.push({ ...t, atividade: 'parado', viva: false, desde: Date.now() }); }, tarefa); await espera(500); await junta(y.muda);
    const av = p.locator('.av-card', { hasText: 'Conferi o conserto' }); await av.waitFor({ timeout: 25_000 }).catch(() => undefined); ok(/Os 4 problemas sumiram\./.test(await av.innerText().catch(() => '')), 'o aviso chega mesmo sem o Debug aberto', await p.locator('.avs-stack').innerText().catch(() => 'sem aviso')); await y.foto('na-frota'); igual((await y.chamadas('debug.comecar')).map(([id]) => id), ['loja'], 'e só o sistema daquele conserto foi aberto'); await y.fecha();
  },
};

for (const [nome, f] of Object.entries(CASOS)) if (qual === '-' || qual === nome) { const i = n; try { await f(); console.log(`ok  ${nome} (${n - i})`); } catch (e) { erros.push(`${nome}: ${String(e?.message ?? e).slice(0, 500)}`); console.log(`não ${nome}`); } }
await nav.close(); if (!n) erros.push(`Não há caso "${qual}". Há: ${Object.keys(CASOS).join(', ')}`);
if (erros.length) { console.log(`conserto-debug-tela: ${erros.length} de ${n} falharam`); for (const e of erros) console.log(' - ' + e); process.exit(1); }
console.log(`conserto-debug-tela: ${n} conferências, tudo certo`);
