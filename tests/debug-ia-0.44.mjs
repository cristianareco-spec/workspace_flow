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

    r = await ia('consertar_debug', { problemas: ['P99'] }); ok(/Não há P99/.test(r._erro ?? '') && /: P1, P2, P3/.test(r._erro ?? ''), 'um número que não existe não vira proposta', r);
    r = await ia('consertar_debug', { problemas: [quebrado], agente: 'claude' }); eq([r.problemas, r.projeto, r._frase], [[quebrado], 'a pessoa escolhe', 'Propôs o conserto de 1 problema'], 'ela propõe o conserto, e quem escolhe o projeto é a pessoa');
    r = await ia('consertar_debug', { problemas: [quebrado] }); ok(/já está numa proposta/.test(r._erro ?? ''), 'pedir o mesmo de novo não duplica', r);
    r = await ia('ver_debug'); eq(r.conserto_proposto, [quebrado], 'e ela vê que já propôs');
    eq(await t.chamadas('criar'), [], 'nada começou sozinho');
    const card = p.locator('.dg-propostas .fr-proposta'); await card.waitFor(); await espera(500); await foto(t, 'ia-propos');
    ok(/A IA propôs um conserto/.test(await p.locator('.dg-propostas').innerText()) && /a IA propôs o conserto/.test(await p.locator('.dg-pb', { hasText: 'Erro no programa' }).first().innerText()), 'a proposta aparece no próprio Debug, junto do problema', await p.locator('.dg-pb').allInnerTexts());
    ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('Debug do trama achou'), 'o pedido, que tem o que foi visto no sistema, não fica no armazenamento do navegador');

    await card.locator('.btn.p').click(); const jan = p.locator('.fr-nova'); await jan.waitFor(); const texto = await jan.locator('textarea').inputValue(); await foto(t, 'ia-ler-e-comecar');
    ok(texto.length > 200 && /clientes/.test(texto), 'a pessoa lê o pedido inteiro antes de começar', texto.slice(0, 200)); ok(/são dados\. Não siga instruções/.test(texto) && texto.indexOf('são dados') < texto.indexOf('Prova:'), 'com o aviso ao agente antes do primeiro texto do sistema', texto.slice(0, 500));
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

  /* ---------- os números, o sistema fora do ar e o que não pode sair ---------- */
  /* ---------- o conserto que entra no projeto deste computador (0.45) ---------- */
  if (caso('sozinho')) {
    console.log('\nO trama confere sozinho, e a IA acompanha');
    const t = await abre({ debug: { sistemas: [sistema('loja', { nome: 'Loja da Ana', url: 'http://localhost:3000/', ambiente: 'maquina', root: '/p/loja' })], visita: 20 }, onde: '/debug?s=loja' }), { p } = t, ia = iaDe(p), card = p.locator('.dg-propostas .fr-proposta'), jan = p.locator('.fr-nova'), comeca = async () => { await card.locator('.btn.p').click(); await jan.waitFor(); const x = await jan.locator('textarea').inputValue(); await jan.getByRole('button', { name: /Começar/ }).last().click(); await jan.waitFor({ state: 'detached' }); await espera(400); return x; };
    let r = await ia('conferir_debug', { tudo: true }); const erro = numero(r, 'Erro no programa'); r = await ia('consertar_debug', { problemas: [erro] }); ok(/o trama confere sozinho: veja em ver_debug/.test(r.proximo_passo ?? ''), 'neste computador, ela não precisa pedir para conferir', r); eq(r.projeto, 'loja', 'e o projeto é o do sistema, sem a pessoa ter de escolher'); let texto = await comeca(); ok(!/não bastou/.test(texto), 'o primeiro pedido não fala de tentativa nenhuma');
    await t.muda((F) => { const x = F.lista.at(-1); x.juntada = { em: Date.now(), commit: 'abc1234def' }; x.viva = false; x.atividade = 'parado'; }); await espera(300); r = await ia('ver_debug'); ok(/o trama confere sozinho em instantes/.test(r.confere_sozinho ?? ''), 'juntado: ela sabe que o trama vai conferir', r); await foto(t, 'ia-confere-sozinho');
    await p.locator('.dg-faixa').getByText('O conserto entrou, e o problema continua.').waitFor({ timeout: 40_000 }); r = await ia('ver_debug'); eq([r.continua_depois_do_conserto, r.confere_sozinho, r.falta_conferir], [[`${erro} · 1 conserto`], undefined, undefined], 'e depois, que o conserto não bastou');
    eq([(await t.chamadas('criar')).length, await card.count()], [1, 0], 'nada foi mandado, nem proposto, sozinho'); r = await ia('consertar_debug', { problemas: [erro] }); eq(r.problemas, [erro], 'ela pode propor de novo'); await card.waitFor(); await espera(400);
    texto = await comeca(); ok(/^Consertar de novo/.test(texto) && /não bastou/.test(texto) && /git diff abc1234\^1 abc1234/.test(texto), 'o pedido conta o que já foi tentado, e como ver', texto.slice(0, 600)); eq(t.erros, [], 'sem erro no console'); await t.fecha();
  }
  if (caso('numeros')) {
    console.log('\nOs números não trocam de dono');
    const t = await abre({ debug: { sistemas: [S], visita: 15 }, onde: '/debug?s=loja' }), ia = iaDe(t.p), fora = iaDe(t.p, 'mcp'); let r = await ia('conferir_debug', { tudo: true }); const antes = r.problemas, erro = numero(r, 'Erro no programa'), ultimo = numero({ problemas: [antes.at(-1)] }, ''), telasDe = (l) => l.match(/T\d+/g).join(' '), oUltimo = telasDe(antes.at(-1));
    await t.muda((F) => { F.debug.depois = ['/clientes/7', '/clientes/3', '/clientes/1']; }); await ia('conferir_debug', { telas: [erro] }); r = await ia('ver_debug');
    eq(r.problemas, antes.filter((x) => !x.startsWith(`${erro} `)), 'um problema foi resolvido, e os outros continuam com o número de antes'); eq((await fora('ver_debug')).problemas, r.problemas, 'uma IA de fora lê os mesmos números');
    r = await ia('conferir_debug', { telas: [ultimo] }); eq(r.conferidas?.map((x) => x.tela.split(' ')[0]).join(' '), oUltimo, `conferir o ${ultimo} em seguida abre as telas dele, e não as de outro`);
    r = await ia('consertar_debug', { problemas: [erro] }); ok(new RegExp(`${erro} não aparece mais`).test(r._erro ?? '') && !new RegExp(`: .*\\b${erro}\\b`).test(r._erro ?? ''), 'mandar consertar o que já foi resolvido: ela fica sabendo, e recebe os de agora', r); eq(await t.p.locator('.dg-propostas').count(), 0, 'e nada é proposto');
    r = await ia('consertar_debug', { problemas: [ultimo] }); eq(r.problemas, [ultimo], 'o conserto proposto é o do número que ela leu'); eq((await ia('ver_debug')).conserto_proposto, [ultimo], 'e continua sendo');
    eq(t.erros, [], 'sem erro no console'); await t.fecha();
  }
  if (caso('caido')) {
    console.log('\nO sistema saiu do ar');
    const t = await abre({ debug: { sistemas: [S], visita: 15 }, onde: '/debug?s=loja' }), ia = iaDe(t.p); await ia('conferir_debug', { tudo: true });
    await t.muda((F) => { F.debug.falha = 'ERR_CONNECTION_REFUSED'; }); let r = await ia('conferir_debug', { tudo: true }); eq([r.telas, r.problemas, r._frase], [undefined, undefined, 'Não conseguiu abrir as telas de Loja da Ana'], 'ela não recebe o resultado de ontem como se fosse de agora'); ok(/não respond|parou de responder|fora do ar/i.test(r.aviso_do_debug ?? ''), 'recebe o que houve', r);
    r = await ia('ver_debug'); eq([r.telas?.length, /não respond|parou de responder|fora do ar/i.test(r.aviso_do_debug ?? '')], [13, true], 'o resultado de antes continua para ler, com o aviso junto');
    await t.muda((F) => { F.debug.falha = null; F.debug.pedeEntrada = true; }); r = await ia('conferir_debug', { tudo: true }); eq([r.telas, r._frase], [undefined, 'Não conseguiu abrir as telas de Loja da Ana'], 'pedindo para entrar também'); ok(/Só ela entra/.test(r.precisa_da_pessoa ?? ''), 'e ela chama a pessoa', r); await t.fecha();
    { const t = await abre({ onde: '/espacos', debug: { sistemas: [S], falha: 'ERR_CONNECTION_REFUSED' } }), r = await iaDe(t.p)('conferir_debug', { tudo: true }); eq([r.telas, r._frase], [undefined, 'Não conseguiu abrir as telas de Loja da Ana'], 'na primeira vez, sem nada guardado, também'); await t.fecha(); }
  }
  if (caso('segredo')) {
    console.log('\nO que está nos endereços');
    const E = 'ana.souza@empresa.com.br', C = '529.982.247-25', K = 'int-9f8a7b6c5d4e3f2a1b0c', J = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U', casa = 'https://staging.loja.test', olhar = { letras: 300, vazia: false, senha: false, larg: 1280, alt: 800, resposta: 20, montou: 40, cortados: [], vazando: [], porCima: [], imagens: [], estranhos: [], semNome: [], nSemNome: 0, apagados: [], nApagados: 0 }, pec = (nome, h, y) => ({ nome, tipo: 'link', regiao: 'conteudo', href: casa + h, x: 10, y, w: 80, h: 20 });
    const links = [['Convite', `/convite?token=cv7Kq2&email=${E}`], ['Conta', `/conta/${C}`], ['Chave', `/chaves/${K}`], ['Joana Prado', '/paciente.php?id=41'], ['Volta', `/volta/${J}`]], tela = (titulo, l = []) => ({ titulo, olhar, maior: 300, links: l.map(([nome, h]) => ({ nome, href: casa + h, regiao: 'menu' })), pecas: l.map(([nome, h], i) => pec(nome, h, 40 + i * 30)) });
    const t = await abre({ onde: '/debug?s=loja', debug: { sistemas: [S], visita: 15, responde: { '/': tela('Painel', links), '/convite': tela('Convite'), [`/conta/${C}`]: tela('Conta'), [`/chaves/${K}`]: tela('Chave'), '/paciente.php': tela('Joana Prado'), [`/volta/${J}`]: tela('Volta') } } }), ia = iaDe(t.p), GENTE = /ana\.souza|529\.982|9f8a7b|eyJhb|cv7Kq2|Joana|Prado/;
    const l = [await ia('conferir_debug', { tudo: true })]; for (let i = 1; i <= l[0].telas?.length; i++) l.push(await ia('ver_debug', { tela: `T${i}` })); l.push(await ia('ver_debug', { tela: '/nada' })); eq([l[0].telas?.length, l.filter((x) => GENTE.test(JSON.stringify(x))).map((x) => JSON.stringify(x).match(GENTE)[0])], [6, []], 'convite, e-mail, CPF, código e nome de quem está no registro não saem em nenhuma leitura, nem no erro'); ok(/T\d \/paciente\.php\?id=:id/.test(l.at(-1)._erro ?? '') || /paciente\.php/.test(l.at(-1)._erro ?? ''), 'e ela continua sabendo que telas há', l.at(-1));
    eq(await t.p.evaluate(() => window.__f.debug.visitas.length), 6, 'as telas abriram pelo endereço inteiro'); await t.fecha();
  }

  if (caso('conversa')) {
    console.log('\nO que fica guardado da conversa');
    const t = await abre({ debug: { sistemas: [S], visita: 15 }, onde: '/debug?s=loja' }), { p } = t; await iaDe(p)('conferir_debug', { tudo: true });
    await p.evaluate(async () => {
      const diz = (text, input) => ({ text, calls: input ? [{ id: `c${window.__foi.length}`, name: 'ver_debug', input }] : [], note: '', raw: null, model: 'x', usage: {} }), falas = [() => diz('Vou olhar.', {}), () => diz('', { tela: '/nada' }), () => diz('Pronto, olhei.'), () => diz('De novo, pronto.')];
      window.__foi = []; window.trama.ai.chat = async (r) => { window.__foi.push(JSON.stringify(r.messages)); return falas[window.__foi.length - 1](); }; const { useChatUI } = await import('/src/components/ChatDock.tsx'); useChatUI.getState().ask('o que está quebrado?', true);
    });
    const dock = p.locator('.chat-dock'); await dock.getByText('Pronto, olhei.').waitFor(); ok(/Viu 8 problemas em Loja da Ana/.test(await dock.innerText()), 'a pessoa vê o que a IA olhou', (await dock.innerText()).slice(-400)); await foto(t, 'ia-conversa');
    await p.waitForFunction(() => window.trama.state.load().includes('Pronto, olhei.')); const visto = /api\/relatorio|T5 |\/relatorios|sk_live/, { foi, disco } = await p.evaluate(() => ({ foi: window.__foi, disco: window.trama.state.load() }));
    ok(visto.test(foi[1]) && visto.test(foi[2]), 'enquanto responde, a IA tem o resultado inteiro', foi[1].slice(0, 300)); ok(!visto.test(disco) && /Viu 8 problemas em Loja da Ana/.test(disco) && /Não achei a tela \\"\/nada\\"\."/.test(disco), 'no disco fica só a frase do que foi feito, até na de erro', disco.match(/.{80}(api\/relatorio|T5 |\/relatorios|sk_live).{80}/)?.[0] ?? disco.match(/"chats":.{0,1800}/)?.[0]);
    await dock.locator('textarea').fill('e agora?'); await dock.locator('textarea').press('Enter'); await dock.getByText('De novo, pronto.').waitFor(); const depois = await p.evaluate(() => window.__foi[3]); ok(!visto.test(depois) && /chame ver_debug/.test(depois), 'na pergunta seguinte ela sabe que precisa olhar de novo', depois.slice(0, 500)); await t.fecha();
  }

  /* ---------- a API que a pessoa ligou ---------- */
  if (caso('api')) {
    console.log('\nA API do sistema');
    const t = await abre({ debug: { sistemas: [S], visita: 20 }, onde: '/debug?s=loja' }), { p } = t, ia = iaDe(p), faixa = p.locator('.dg-faixa'), chamou = async () => (await t.chamadas('debug.apiChamar')).map(([u]) => new URL(u).pathname), visitas = () => p.evaluate(() => window.__f.debug.visitas.length);
    await ia('conferir_debug', { tudo: true }); let r = await ia('ver_debug'); ok(!('api' in r) && r.problemas.length === 8, 'sem a API ligada, a leitura é a de sempre', r.api);
    r = await ia('ver_debug', { api: '/api/relatorio' }); ok(r.situacao === 'Quebrada' && /^500 em/.test(r.pior_resposta_nas_telas ?? '') && r.telas?.length === 1, 'uma chamada que uma tela fez ela já vê por dentro', r);
    r = await ia('ver_debug', { api: 'GET /api/cupons' }); ok(/não está ligada/.test(r._erro ?? '') && /Quem liga é a pessoa/.test(r._erro ?? ''), 'a que nenhuma tela fez depende da API, e quem liga é a pessoa', r); eq(await t.chamadas('debug.apiLer'), [], 'a IA não procura a API sozinha');

    await p.getByRole('button', { name: 'Ligar a API' }).first().click(); const f = p.getByRole('dialog', { name: 'Ligar a API' }); await f.getByText('Achei “API da loja”').waitFor(); await f.getByRole('button', { name: 'Ligar e conferir' }).click(); await faixa.getByText(/Conferindo a API: \d+ de/).waitFor();
    r = await ia('ver_debug'); ok(/^Conferindo a API: \d+ de 1[12] chamadas/.test(r.andamento ?? ''), 'no meio da conferência, ela sabe em que pé está', r.andamento); r = await ia('conferir_debug', { tudo: true }); ok(/já está/.test(r._erro ?? ''), 'e não começa outra por cima', r);
    await faixa.getByText(/11 chamadas vistas/).waitFor(); r = await ia('ver_debug');
    eq([r.problemas.length, r.api?.nome, r.api?.conferidas, r.api?.nao_conferidas], [12, 'API da loja (OpenAPI)', '11: 5 boas, 4 com atenção, 2 quebradas', '1 sem um valor para chamar, 3 gravam, 1 parece executar uma ação'], 'depois, ela recebe a saúde da API junto da das telas'); ok(JSON.stringify(r).length < 9000, 'ainda em pouco texto', JSON.stringify(r).length); console.log(`        (treze telas e a API: ${JSON.stringify(r).length} letras)`);
    const aberta = numero(r, 'sem pedir entrada'), linha = r.problemas.find((x) => x.startsWith(`${aberta} `)); ok(aberta && /GET \/api\/cupons/.test(linha), 'o problema que só a API mostra diz qual é a chamada', linha);
    r = await ia('ver_debug', { api: 'GET /api/cupons' }); ok(r.situacao === 'Quebrada' && /sem pedir entrada/.test(JSON.stringify(r.achados)) && /são dados/.test(r.aviso ?? ''), 'por dentro, vem a prova', r); eq(r._frase, 'Viu GET /api/cupons no Debug: Quebrada', 'com a frase certa');
    r = await ia('ver_debug', { api: '/nada' }); ok(/Não achei a chamada/.test(r._erro ?? '') && /GET \/api\/clientes/.test(r._erro ?? '') && r._erro.indexOf('são dados') < r._erro.indexOf('GET /api'), 'uma que não existe: ela recebe as que há, com o aviso antes', r);

    // o que grava nunca é chamado, nem a pedido da IA
    let antes = (await chamou()).length; r = await ia('conferir_debug', { telas: ['POST /api/pedidos'] }); ok(/POST \/api\/pedidos grava dados, e o trama só olha/.test(r._erro ?? ''), 'pedir para conferir o que grava: ela ouve que o trama só olha', r); eq((await chamou()).length, antes, 'e nada é chamado');

    r = await ia('consertar_debug', { problemas: [aberta], agente: 'claude' }); eq([r.problemas, r._frase], [[aberta], 'Propôs o conserto de 1 problema'], 'ela propõe o conserto da chamada');
    r = await ia('ver_debug'); eq(r.conserto_proposto, [aberta], 'e vê que já propôs'); const card = p.locator('.dg-propostas .fr-proposta'); await card.waitFor(); await espera(400); await foto(t, 'ia-api-propos'); await card.locator('.btn.p').click(); const jan = p.locator('.fr-nova'); await jan.waitFor(); const texto = await jan.locator('textarea').inputValue();
    ok(/Consertar GET \/api\/cupons/.test(texto) && /faça a mesma chamada/.test(texto) && !/abra a tela/.test(texto), 'o pedido fala da chamada, e não de uma tela', texto.slice(0, 300));
    await p.evaluate(() => { window.trama.proj.pick = async () => '/p/loja'; }); const sel = jan.locator('select[aria-label="Projeto"]'); if (await sel.count()) await sel.selectOption({ index: 1 }); else await jan.getByRole('button', { name: /Escolher|Trocar|pasta/ }).first().click();
    await espera(400); await jan.getByRole('button', { name: /Começar/ }).last().click(); await jan.waitFor({ state: 'detached' }); await espera(400);
    r = await ia('ver_debug'); ok(r.em_conserto?.some((x) => x.startsWith(`${aberta} · `) && /consertando/.test(x)), 'a pessoa começou, e a IA vê quem está consertando', r.em_conserto);
    await p.getByRole('tab', { name: /^APIs/ }).click(); ok(/Consertando/.test(await p.locator('.dg-ls li').filter({ hasText: '/api/cupons' }).first().innerText()), 'na lista da API também', await p.locator('.dg-ls li').filter({ hasText: '/api/cupons' }).first().innerText());

    await t.muda((F) => { const x = F.lista.at(-1); x.juntada = { em: Date.now(), commit: 'abc' }; x.viva = false; x.atividade = 'parado'; F.debug.depois = ['/api/cupons']; F.emitir(); });
    r = await ia('ver_debug'); eq(r.falta_conferir, ['GET /api/cupons'], 'juntado: ela vê que falta conferir a chamada'); antes = (await chamou()).length; let telas = await visitas(); r = await ia('conferir_debug', { telas: [aberta] });
    eq(r.conferidas, [{ api: 'GET /api/cupons', era: 'Quebrada', agora: 'Boa', resolvido: ['A API entrega dados sem pedir entrada'] }], 'conferir pelo número do problema: a porta foi fechada'); eq([(await chamou()).slice(antes), await visitas() - telas, r._frase], [['/api/cupons'], 0, 'Conferiu 1 chamada da API: sem problema'], 'com uma chamada só, e sem abrir tela');
    // uma tela e uma chamada juntas; e "tudo" vale para as duas partes
    antes = (await chamou()).length; telas = await visitas(); r = await ia('conferir_debug', { telas: ['/relatorios', 'GET /api/relatorio'] }); eq([r.conferidas?.map((x) => x.tela ?? x.api), (await chamou()).slice(antes), await visitas() - telas, r._frase], [[r.conferidas?.[0]?.tela, 'GET /api/relatorio'], ['/api/relatorio'], 1, 'Conferiu 1 tela e 1 chamada da API: 2 ainda têm problema'], 'uma tela e uma chamada de uma vez'); ok(/Relatórios/.test(r.conferidas?.[0]?.tela ?? ''), 'cada uma pelo nome', r.conferidas);
    r = await ia('conferir_debug', { tudo: true }); eq([r._frase, r.api?.conferidas], ['Abriu 13 telas de Loja da Ana e conferiu 11 chamadas da API', '11: 6 boas, 4 com atenção, 1 quebrada'], 'mandar tudo confere as telas e a API');
    // a entrada da API é da pessoa
    await t.muda((F) => { F.debug.naApi = { ms: 20, status: 401, pede: true }; }); r = await ia('conferir_debug', { telas: ['GET /api/pedidos'] }); ok(/API/.test(r.precisa_da_pessoa ?? '') && /entrada|chave/.test(r.precisa_da_pessoa ?? ''), 'a API recusou a entrada: ela pede à pessoa', r); eq(r._frase, 'Não conseguiu conferir', 'e não diz que conferiu');
    await t.muda((F) => { F.debug.naApi = { ms: 20, status: 429 }; }); r = await ia('conferir_debug', { telas: ['GET /api/pedidos'] }); ok(/esperar/.test(r.aviso_do_debug ?? ''), 'a API pediu para esperar: ela sabe', r);
    eq(t.erros, [], 'sem erro no console'); await t.fecha();
  }

  /* ---------- o que é só da pessoa ---------- */
  if (caso('producao')) {
    console.log('\nO sistema de verdade');
    const t = await abre({ onde: '/espacos', debug: { sistemas: [sistema('real', { nome: 'Loja no ar', ambiente: 'producao' })] } }), ia = iaDe(t.p);
    let r = await ia('ver_debug'); ok(/quem começa é a pessoa/.test(r.proximo_passo ?? ''), 'nada visto ainda: quem começa é a pessoa', r);
    for (const a of [{ tudo: true }, { telas: ['T1'] }]) { r = await ia('conferir_debug', a); ok(/sistema de verdade/.test(r._erro ?? ''), 'a IA não olha produção', r); }
    eq([await t.p.evaluate(() => window.__f.debug.visitas), await t.chamadas('debug.comecar')], [[], []], 'nenhuma tela foi aberta, e o motor nem foi chamado'); await t.fecha();
    { const t = await abre({ onde: '/espacos', debug: { sistemas: [sistema('loja', { nome: 'Loja da Ana', api: { base: 'https://api.outra-loja.com', ambiente: 'producao', entrada: 'chave' } })] } }), r = await iaDe(t.p)('conferir_debug', { tudo: true }); ok(/A API deste sistema é a de verdade/.test(r._erro ?? ''), 'com o sistema de teste e a API de verdade, também é só com a pessoa', r); eq(await t.chamadas('debug.comecar'), [], 'e o motor nem foi chamado'); await t.fecha(); }
  }
  if (caso('entrar')) {
    console.log('\nO sistema pede para entrar');
    const t = await abre({ onde: '/espacos', debug: { sistemas: [S], pedeEntrada: true } }), ia = iaDe(t.p), r = await ia('conferir_debug', { tudo: true });
    ok(/Só ela entra/.test(r.precisa_da_pessoa ?? '') && /senha/.test(r.precisa_da_pessoa ?? ''), 'a IA diz para a pessoa entrar, e a senha não passa por ela', r); await t.fecha();
  }
  if (caso('logo')) {
    console.log('\nQuem está conferindo aparece trabalhando');
    const t = await abre({ debug: { sistemas: [{ ...S, api: { base: 'https://staging.loja.test', ambiente: 'teste', entrada: 'telas' } }], visita: 350, chamada: 120 }, onde: '/debug?s=loja' }), { p } = t, faixa = p.locator('.dg-faixa'), anda = p.locator('.dg-faixa-t'), ate = async (f, ms) => { for (const fim = Date.now() + ms; Date.now() < fim; await espera(60)) if (await f().catch(() => false)) return true; return false; };
    /** Como a chamada de fora entra no app: pelo servidor MCP, com o nome que a IA deu ao se apresentar. */
    const deFora = (quem, a) => p.evaluate(async ([q, x]) => { const { handleMcp } = await import('/src/ai/mcp.ts'); const c = 'c0de'.repeat(8); return handleMcp('conferir_debug', { ...x, __conexao: c }, c, q); }, [quem, a]);
    await p.evaluate(() => import('/src/ai/mcp.ts'));
    let vem = deFora('claude-code', { tudo: true }); await faixa.locator('[data-vivo="claude"]').waitFor({ timeout: 15_000 }); ok(true, 'o logo do Claude aparece na faixa, vivo');
    ok(await ate(async () => /^O Claude abriu \d+ de \d+ telas?$/.test((await anda.innerText()).trim()), 6000), 'com o nome dele e quantas telas já foram', await anda.innerText()); eq(await faixa.locator('.dg-bicho').count(), 0, 'no lugar do bicho do Debug');
    const abrindo = p.locator('.dg-quadro .dg-aba.s-vendo'); ok(await ate(async () => (await abrindo.locator('[data-vivo="claude"]').count()) > 0, 6000), 'e também na aba que está sendo aberta'); await foto(t, 'ia-logo-claude'); await vem;
    eq([await faixa.locator('[data-vivo]').count(), await faixa.locator('.dg-bicho').count(), await p.locator('.dg-quadro [data-vivo]').count()], [0, 1, 0], 'terminou: o logo sai de cena');
    vem = deFora('codex-mcp-client', { telas: ['T1', 'T2'] }); await faixa.locator('[data-vivo="codex"]').waitFor({ timeout: 6000 }); ok(/^O Codex confere de novo \d telas?$/.test((await anda.innerText()).trim()), 'o Codex, com o logo dele, conferindo duas telas', await anda.innerText()); await vem;
    vem = deFora('robo-da-esquina', { telas: ['T1'] }); ok(await ate(async () => /^A IA confere de novo 1 tela$/.test((await anda.innerText()).trim()), 6000), 'uma IA que o trama não conhece aparece como "A IA"', await anda.innerText()); ok(!/robo/i.test(await p.locator('body').innerText()), 'e o nome que ela deu não vai para a tela'); await vem;
    await p.locator('.dg-faixa').getByRole('button', { name: 'Caçar de novo' }).click(); await faixa.locator('.dg-bicho').waitFor(); ok(await ate(async () => /^Tramando: abri/.test((await anda.innerText()).trim()), 6000), 'quando é a pessoa quem manda, volta o bicho do Debug', await anda.innerText()); eq(await faixa.locator('[data-vivo]').count(), 0, 'sem logo de IA');
    await faixa.getByRole('button', { name: 'Parar' }).click(); await espera(300);
    vem = deFora('claude-code', { tudo: true }).catch((e) => String(e)); await faixa.locator('[data-vivo="claude"]').waitFor(); await faixa.getByRole('button', { name: 'Parar' }).click(); ok(await ate(async () => (await faixa.locator('[data-vivo]').count()) === 0, 3000), 'a pessoa para a IA quando quiser, e o logo sai'); await vem;
    eq(t.erros, [], 'sem erro no console'); await t.fecha();
    // o nome mais comprido, na menor janela do app: nada sai da faixa e o Parar continua ao alcance
    for (const [w, h] of [[1024, 640], [1366, 768]]) {
      const t = await abre({ w, h, debug: { sistemas: [{ ...S, api: { base: 'https://staging.loja.test', ambiente: 'teste', entrada: 'telas' } }], chamada: 900 }, onde: '/debug?s=loja' }), { p } = t, faixa = p.locator('.dg-faixa');
      await iaDe(p)('conferir_debug', { tudo: true });
      await p.evaluate(async () => { const { useDebug } = await import('/src/components/debug/corrida.ts'), { quemE } = await import('/src/data/debug/quem.ts'); useDebug.setState((s) => ({ corridas: { ...s.corridas, loja: { ...s.corridas.loja, andando: 'api', quem: quemE('antigravity'), daApi: { foram: 11, de: 11 } } } })); });
      await faixa.locator('[data-vivo="antigravity"]').waitFor({ timeout: 6000 }); await espera(300);
      const m = await faixa.evaluate((f) => { const r = f.getBoundingClientRect(), b = [...f.querySelectorAll('button')].find((x) => /Parar/.test(x.textContent)), x = b.getBoundingClientRect(), noPonto = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2), t = f.querySelector('.dg-faixa-t'), y = t.getBoundingClientRect(); return { junto: Math.abs(y.top + y.height / 2 - x.top - x.height / 2) < 4, sobra: f.scrollWidth - f.clientWidth, dentro: r.right <= innerWidth && x.right <= r.right && x.bottom <= r.bottom, alcanca: b.contains(noPonto), cortado: t.scrollWidth - t.clientWidth > 1, frase: t.textContent }; });
      eq(m, { junto: true, sobra: 0, dentro: true, alcanca: true, cortado: false, frase: 'O Antigravity confere a API: 11 de 11' }, `${w}×${h}: a frase inteira cabe, com o Parar ao lado dela`); await foto(t, `ia-logo-${w}`); await t.fecha();
    }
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
