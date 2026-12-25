// O Debug pelo caminho da IA (0.44): as três ferramentas pela porta de verdade (a mesma da conversa do app e das IAs de fora).
// A IA lê o que o Debug achou sem abrir página, propõe o conserto, a pessoa começa, e a IA confere de novo as mesmas telas.
// Confere também o que ela NÃO pode: ver sem o "sim" da pessoa, olhar o sistema de verdade, ler nome de gente.
// Uso (precisa do servidor de desenvolvimento, para chamar as ferramentas):
//   npx vite --port 5174 --strictPort & BASE=http://localhost:5174 node tests/debug-ia-0.44.mjs [caso ...] [--fotos pasta]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const req = createRequire(import.meta.url), { chromium, espera } = req('./apoio/ponte-tela.cjs'), { abrirDebug, sistema } = req('./apoio/debug-tela.cjs');
const args = process.argv.slice(2), iF = args.indexOf('--fotos'), pasta = iF >= 0 ? args.splice(iF, 2)[1] : ''; if (pasta) mkdirSync(pasta, { recursive: true });
const so = new Set(args), caso = (n) => !so.size || so.has(n);
let n = 0; const erros = [], ok = (c, t, x) => { n++; if (!c) erros.push(t); console.log(c ? '  ok  ' : 'FALHOU', t, c || x === undefined ? '' : JSON.stringify(x)?.slice(0, 900)); };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t, { veio: a, era: b });
const nav = await chromium.launch({ headless: true });
/** A ferramenta, como a IA chama: devolve a saída e a frase da linha do tempo, ou o erro que ela recebe. */
const iaDe = (p, via = 'app') => (nome, a = {}) => p.evaluate(async ([x, y, v]) => { const { runTool } = await import('/src/ai/tools.ts'); try { const r = await runTool(x, y, v); return { ...r.output, _frase: r.summary }; } catch (e) { return { _erro: String(e.message) }; } }, [nome, a, via]);
const S = sistema('loja', { nome: 'Loja da Ana' }), foto = async (t, nome) => { if (pasta) await t.p.screenshot({ path: `${pasta}/${nome}.png` }); };
const abre = (o) => abrirDebug(nav, { ...o, deviceScaleFactor: pasta ? 2 : 1 }), pedidos = (t) => t.chamadas('agente.permitir');
const numero = (r, titulo) => { const x = r.problemas?.find((l) => l.includes(titulo)); return x ? /^(P\d+)/.exec(x)?.[1] : ''; };

try {
  /* ---------- antes de tudo: o que ela sabe sem pedir ---------- */
  if (caso('nomes')) {
    console.log('\nO que a IA sabe antes do "sim"');
    const t = await abre({ onde: '/espacos', debug: { sistemas: [S, sistema('clinica', { nome: 'Clínica', ambiente: 'teste' })] } }), ia = iaDe(t.p, 'mcp');
    let r = await ia('ver_debug'); eq([r.sistemas?.map((x) => x.sistema), r._frase], [['Loja da Ana', 'Clínica'], 'Viu 2 sistemas no Debug'], 'com dois sistemas, ela recebe os nomes e escolhe');
    ok(!/staging|https?:/.test(JSON.stringify(r)), 'sem o endereço de nenhum', r); eq(await pedidos(t), [], 'e ninguém precisou ser perguntado');
    r = await ia('ver_debug', { sistema: 'padaria' }); ok(/Não achei "padaria"/.test(r._erro ?? '') && /Loja da Ana, Clínica/.test(r._erro), 'um nome que não existe: ela recebe os que há', r);
    r = await ia('conferir_debug', { tudo: true }); ok(/mais de um sistema/.test(r._erro ?? ''), 'sem dizer qual, ela não mexe em nenhum', r); eq(await pedidos(t), [], 'nem pergunta à pessoa');
    r = await ia('ver_debug', { sistema: 'clinica' }); eq([r.sistema, /Nenhuma tela/.test(r.ainda_nao_visto ?? ''), /conferir_debug/.test(r.proximo_passo ?? '')], ['Clínica', true, true], 'com o nome, sem acento, ela vê que falta abrir as telas');
    eq(await pedidos(t), [['debug:clinica', 'ler', 'mcp']], 'depois de a pessoa liberar aquele sistema, para uma IA de fora');
    eq(t.erros, [], 'sem erro no console'); await t.fecha();
  }
  if (caso('nao')) {
    console.log('\nA pessoa não libera');
    const t = await abre({ onde: '/espacos', debug: { sistemas: [S], libera: false } }), ia = iaDe(t.p);
    for (const [f, a] of [['ver_debug', {}], ['conferir_debug', { tudo: true }], ['consertar_debug', { problemas: ['P1'] }]]) { const r = await ia(f, a); ok(/não liberou/.test(r._erro ?? '') && Object.keys(r).length === 1, `${f}: a IA só fica sabendo que não pode`, r); }
    eq(await t.p.evaluate(() => window.__f.debug.visitas), [], 'e nenhuma tela foi aberta'); await t.fecha();
  }

  /* ---------- o caminho inteiro ---------- */
  if (caso('ciclo')) {
    console.log('\nVer, propor, consertar e conferir');
    const t = await abre({ debug: { sistemas: [S] }, onde: '/debug?s=loja' }), { p } = t, ia = iaDe(p);
    let r = await ia('conferir_debug', { tudo: true });
    eq([r.sistema, r.telas?.length, r.problemas?.length > 3, r._frase], ['Loja da Ana · https://staging.loja.test/', 13, true, 'Abriu 13 telas de Loja da Ana'], 'ela manda abrir o sistema inteiro e recebe a conclusão');
    ok(/dados/.test(r.aviso ?? '') && /instruç/.test(r.aviso ?? ''), 'com o aviso de que os textos são do sistema, e não ordens', r.aviso);
    ok(JSON.stringify(r).length < 9000, 'treze telas cabem em pouco texto', JSON.stringify(r).length); console.log(`        (o sistema inteiro: ${JSON.stringify(r).length} letras)`);
    r = await ia('ver_debug'); ok(r.problemas?.every((x, i) => x.startsWith(`P${i + 1} `)) && r.telas?.every((x, i) => x.startsWith(`T${i + 1} `)), 'problemas e telas numerados', [r.problemas?.[0], r.telas?.[0]]);
    ok(!/Souza|Oliveira|Maria|João/.test(JSON.stringify(r.telas)), 'as telas de registro vão pelo tipo, sem nome de gente', r.telas);
    const quebrado = numero(r, 'Erro no programa'), api = numero(r, 'API'), telaRuim = r.problemas.find((x) => x.startsWith(`${quebrado} `))?.match(/T\d+/)?.[0];
    ok(quebrado && api && telaRuim, 'o erro no programa e o da API estão lá', r.problemas);
    const u = await ia('ver_debug', { tela: telaRuim }); ok(u.achados?.length && u.pecas?.length > 3 && u.pecas.every((x) => /@\d+,\d+$|^e mais /.test(x)), 'uma tela por dentro: as provas, e cada peça com o ponto onde apertar', [u.achados, u.pecas?.slice(0, 4)]);
    ok(!/data:image|blob:|jpg/.test(JSON.stringify(u)), 'sem foto nenhuma');
    r = await ia('ver_debug', { tela: '/nao-existe' }); ok(/Não achei a tela/.test(r._erro ?? '') && /T1 \//.test(r._erro ?? ''), 'uma tela que não existe: ela recebe as que há', r);

    r = await ia('consertar_debug', { problemas: ['P99'] }); ok(/Não há P99/.test(r._erro ?? '') && /P1 a P/.test(r._erro ?? ''), 'um número que não existe não vira proposta', r);
    r = await ia('consertar_debug', { problemas: [quebrado], agente: 'claude' }); eq([r.problemas, r.projeto, r._frase], [[quebrado], 'a pessoa escolhe', 'Propôs o conserto de 1 problema'], 'ela propõe o conserto, e quem escolhe o projeto é a pessoa');
    r = await ia('consertar_debug', { problemas: [quebrado] }); ok(/já está numa proposta/.test(r._erro ?? ''), 'pedir o mesmo de novo não duplica', r);
    r = await ia('ver_debug'); eq(r.conserto_proposto, [quebrado], 'e ela vê que já propôs');
    eq(await t.chamadas('criar'), [], 'nada começou sozinho');
    const card = p.locator('.dg-propostas .fr-proposta'); await card.waitFor(); await espera(500); await foto(t, 'ia-propos');
    ok(/A IA propôs um conserto/.test(await p.locator('.dg-propostas').innerText()) && /a IA propôs o conserto/.test(await p.locator('.dg-pb', { hasText: 'Erro no programa' }).first().innerText()), 'a proposta aparece no próprio Debug, junto do problema', await p.locator('.dg-pb').allInnerTexts());
    ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('Debug do trama achou'), 'o pedido, que tem o que foi visto no sistema, não fica no armazenamento do navegador');

    await card.locator('.btn.p').click(); const jan = p.locator('.fr-nova'); await jan.waitFor(); const texto = await jan.locator('textarea').inputValue(); await foto(t, 'ia-ler-e-comecar');
    ok(texto.length > 200 && /clientes/.test(texto), 'a pessoa lê o pedido inteiro antes de começar', texto.slice(0, 200));
    await p.evaluate(() => { window.trama.proj.pick = async () => '/p/loja'; }); const sel = jan.locator('select[aria-label="Projeto"]'); if (await sel.count()) await sel.selectOption({ index: 1 }); else await jan.getByRole('button', { name: /Escolher|Trocar|pasta/ }).first().click();
    await espera(400); await jan.getByRole('button', { name: /Começar/ }).last().click(); await jan.waitFor({ state: 'detached' }); await espera(400);
    eq([(await t.chamadas('criar')).length, await p.locator('.dg-propostas').count()], [1, 0], 'começou: a tarefa existe e a proposta saiu da lista');
    r = await ia('ver_debug'); ok(r.em_conserto?.some((x) => x.startsWith(`${quebrado} · `) && /consertando/.test(x)), 'a IA vê quem está consertando', r.em_conserto); await foto(t, 'ia-consertando');
    r = await ia('consertar_debug', { problemas: [quebrado] }); ok(/já está numa proposta ou com um agente/.test(r._erro ?? ''), 'e não manda outro agente no mesmo problema', r);

    // o conserto entrou no projeto: a tela agora responde sem o erro
    await t.muda((F) => { const x = F.lista.at(-1); x.juntada = { em: Date.now(), commit: 'abc' }; x.viva = false; x.atividade = 'parado'; F.debug.depois = ['/clientes/7', '/clientes/3', '/clientes/1', '/relatorios', '/clientes', '/produtos']; F.emitir(); });
    r = await ia('ver_debug'); ok(r.falta_conferir?.includes(telaRuim), 'juntado: ela vê que falta conferir a tela', r);
    const antes = await p.evaluate(() => window.__f.debug.visitas.length); r = await ia('conferir_debug', { telas: [quebrado] });
    ok(r.conferidas?.length === 1 && /Erro no programa/.test(JSON.stringify(r.conferidas[0].resolvido ?? '')) && r.conferidas[0].tela.startsWith(`${telaRuim} `), 'conferir pelo número do problema: o erro sumiu', r); console.log(`        (${JSON.stringify(r.conferidas)})`);
    eq(await p.evaluate((q) => window.__f.debug.visitas.length - q, antes), 1, 'abrindo só a tela dele'); ok(/Conferiu 1 tela/.test(r._frase ?? ''), 'e a linha do tempo conta', r._frase); await foto(t, 'ia-conferiu');
    r = await ia('ver_debug'); ok(!r.falta_conferir && !r.em_conserto && !numero(r, 'Erro no programa'), 'o problema saiu da lista dela', r.problemas);
    const q = await pedidos(t); ok(q.length > 5 && q.every((x) => x[0] === 'debug:loja' && x[1] === 'ler' && x[2] === 'app'), 'tudo passou pela permissão deste sistema', q.slice(0, 2));
    eq(t.erros, [], 'sem erro no console'); await t.fecha();
  }

  /* ---------- o que é só da pessoa ---------- */
  if (caso('producao')) {
    console.log('\nO sistema de verdade');
    const t = await abre({ onde: '/espacos', debug: { sistemas: [sistema('real', { nome: 'Loja no ar', ambiente: 'producao' })] } }), ia = iaDe(t.p);
    let r = await ia('ver_debug'); ok(/quem começa é a pessoa/.test(r.proximo_passo ?? ''), 'nada visto ainda: quem começa é a pessoa', r);
    for (const a of [{ tudo: true }, { telas: ['T1'] }]) { r = await ia('conferir_debug', a); ok(/sistema de verdade/.test(r._erro ?? ''), 'a IA não olha produção', r); }
    eq([await t.p.evaluate(() => window.__f.debug.visitas), await t.chamadas('debug.comecar')], [[], []], 'nenhuma tela foi aberta, e o motor nem foi chamado'); await t.fecha();
  }
  if (caso('entrar')) {
    console.log('\nO sistema pede para entrar');
    const t = await abre({ onde: '/espacos', debug: { sistemas: [S], pedeEntrada: true } }), ia = iaDe(t.p), r = await ia('conferir_debug', { tudo: true });
    ok(/Só ela entra/.test(r.precisa_da_pessoa ?? '') && /senha/.test(r.precisa_da_pessoa ?? ''), 'a IA diz para a pessoa entrar, e a senha não passa por ela', r); await t.fecha();
  }
  if (caso('demora')) {
    console.log('\nTelas que demoram');
    const t = await abre({ onde: '/espacos', debug: { sistemas: [S], visita: 20_000 } }), { p } = t, ia = iaDe(p); await p.clock.install(); await espera(300);
    const vem = ia('conferir_debug', { tudo: true }); await espera(700); await p.clock.runFor(47_000); const r = await vem;
    ok(/Abrindo as telas: \d+ de/.test(r.andamento ?? '') && /de novo/.test(r.andamento ?? ''), 'a conversa não fica presa: ela recebe quanto já abriu e volta depois', r); eq(r._frase, 'Começou a abrir as telas de Loja da Ana', 'com a frase certa');
    const x = await ia('conferir_debug', { tudo: true }); ok(/já está abrindo telas/.test(x._erro ?? ''), 'e não começa outra por cima', x); await t.fecha();
  }
  if (caso('exemplo')) {
    console.log('\nSem sistema nenhum');
    const t = await abre({ onde: '/espacos' }), ia = iaDe(t.p); let r = await ia('conferir_debug', { tudo: true });
    ok(r.telas?.length === 13, 'sem sistema da pessoa, ela mostra com o exemplo', r._erro ?? r._frase); eq(await pedidos(t), [], 'que não tem nada a proteger');
    r = await ia('ver_debug'); ok(/inventado/.test(r.exemplo ?? ''), 'dizendo que é inventado', r.exemplo); r = await ia('consertar_debug', { problemas: ['P1'] }); ok(/exemplo/.test(r._erro ?? ''), 'e sem propor conserto de mentira', r); await t.fecha();
  }
} catch (e) { erros.push(String(e?.message ?? e).split('\n').slice(0, 5).join(' | ')); console.log('FALHOU', erros.at(-1)); }
await nav.close();
console.log(erros.length ? `\ndebug-ia: ${erros.length} de ${n} falharam` : `\ndebug-ia: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
