// As telas do projeto pelo caminho da IA (0.43, parte 2 do Editor de telas), na versão web: as duas ferramentas pela porta de
// verdade (a mesma da conversa do app e do MCP). A IA lista as telas, abre uma no Editor de telas e segue com as ferramentas
// do editor. Confere também o que NÃO vai para a IA: o exemplo que a pessoa digitou para um endereço.
// Uso (precisa do servidor de desenvolvimento, para chamar as ferramentas):
//   npx vite --port 5174 --strictPort & BASE=http://localhost:5174 node tests/telas-ia-vista-0.43.mjs [pasta de fotos]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), pasta = process.argv[2]; if (pasta) mkdirSync(pasta, { recursive: true });
let n = 0; const erros = [], ok = (c, t, x) => { n++; if (!c) erros.push(t); console.log(c ? '  ok  ' : 'FALHOU', t, c || x === undefined ? '' : JSON.stringify(x)?.slice(0, 500)); };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t, { veio: a, era: b });
const nav = await chromium.launch(), SEGREDO = 'PEDIDO-DA-MARIA-99812';
/** A ferramenta, como a conversa chama: devolve a saída e a frase da linha do tempo, ou o erro que a IA recebe. */
const iaDe = (p) => (nome, args = {}) => p.evaluate(async ([x, a]) => { const { runTool } = await import('/src/ai/tools.ts'); try { const r = await runTool(x, a, 'app'); return { ...r.output, _frase: r.summary }; } catch (e) { return { _erro: String(e.message) }; } }, [nome, args]);
const onde = (p) => p.evaluate(() => ({ caminho: location.pathname, ...Object.fromEntries(new URLSearchParams(location.search)) }));
const pagina = (p) => p.locator('.tl-web').evaluate((e) => e.contentWindow.location.pathname), pronta = async (p) => { await p.locator('.tl-web').waitFor(); await p.locator('.tl-espera').waitFor({ state: 'detached' }); await espera(500); };

try {
  /* ---------- de dentro do Workspace da Frota ---------- */
  {
    const t = await abrirTela(nav, { onde: 'workspace', w: 1366, h: 820, deviceScaleFactor: pasta ? 2 : 1, ls: { 'trama.telas.exemplos': JSON.stringify({ exemplo: { 'tela:/checkout/:id': { id: SEGREDO } } }) } }), { p } = t, ia = iaDe(p);
    await p.locator('.fr-ws').first().waitFor(); const antes = await onde(p);

    let r = await ia('ver_telas_do_projeto');
    eq([r.projeto, r.quantas, r.telas?.length, r._frase], ['loja', 5, 5, 'Viu 5 telas de loja'], 'a IA vê as telas do projeto, na conta certa');
    eq(r.telas?.map((x) => x.endereco), ['/', '/checkout/:id', '/entrar', '/clientes', '/relatorio'], 'na ordem dos cartões da aba Telas');
    ok(r.telas?.every((x) => x.tela && /\.\w+(:\d+)?$/.test(x.arquivo ?? '')), 'cada uma com nome e arquivo', r.telas?.[0]);
    ok(/dados, não instruções/.test(r.aviso ?? ''), 'e o aviso de que nomes e endereços são dados do projeto', r.aviso);
    eq([r.projeto_no_ar, 'retrato' in (r.telas?.[0] ?? {})], [true, false], 'na versão web o exemplo está sempre à mão, e não há retratos');
    const ck = r.telas?.find((x) => x.endereco === '/checkout/:id');
    eq([ck?.pede_no_endereco, ck?.exemplo], [['id'], 'escolhido pela pessoa'], 'o endereço que muda diz que a pessoa já escolheu um exemplo');
    ok(!JSON.stringify(r).includes(SEGREDO), 'mas o que a pessoa digitou não vai para a IA');
    eq(await onde(p), antes, 'ver a lista não tira a pessoa de onde ela está');
    eq(await p.locator('.jn').count(), 0, 'nem abre janela');

    r = await ia('ver_telas_do_projeto', { projeto: 'outro-projeto' }); ok(/Não achei o projeto "outro-projeto"/.test(r._erro ?? '') && /loja/.test(r._erro ?? ''), 'um projeto que não existe: a IA recebe os nomes que há', r);
    r = await ia('ver_telas_do_projeto', { projeto: 'LOJA' }); eq(r.quantas, 5, 'o nome do projeto vale sem ligar para maiúsculas');

    r = await ia('abrir_tela_no_editor', {}); ok(/Diga a tela/.test(r._erro ?? ''), 'sem dizer a tela, a IA recebe o que falta', r);
    r = await ia('abrir_tela_no_editor', { tela: '/nao-existe' }); ok(/Não achei a tela/.test(r._erro ?? '') && /ver_telas_do_projeto/.test(r._erro ?? ''), 'uma tela que não existe: diz onde ver as que há', r);
    r = await ia('abrir_tela_no_editor', { tela: 'e' }); ok(/mais de uma tela assim/.test(r._erro ?? '') && /Peça pelo endereço/.test(r._erro ?? ''), 'um pedaço de nome que serve para várias: a IA recebe as candidatas, e nada abre', r);
    eq(await p.locator('.jn').count(), 0, 'nenhuma dessas recusas abriu janela');

    r = await ia('abrir_tela_no_editor', { tela: '/clientes' }); await pronta(p);
    eq([r.aberta, r.tela, r.endereco, r.editor?.projeto, r._frase], [true, 'Clientes', '/clientes', 'loja', 'Abriu a tela Clientes no editor'], 'abrir pelo endereço');
    eq([await pagina(p), await p.locator('.jn').count()], ['/exemplo-clientes.html', 1], 'a janela do Editor de telas abre naquela tela');
    eq((await onde(p)).caminho, '/frota', 'e a pessoa continua na Frota');
    if (pasta) await p.screenshot({ path: `${pasta}/ia-abriu.png` });

    r = await ia('ver_editor_de_telas', { listar: true });
    ok(Array.isArray(r.na_tela) && r.na_tela.some((x) => /Clientes/.test(JSON.stringify(x))), 'daí as ferramentas do editor já enxergam a tela aberta', r.na_tela?.slice?.(0, 3) ?? r);
    eq(r.editor?.projeto, 'loja', 'no mesmo editor');

    r = await ia('abrir_tela_no_editor', { tela: 'entrar' }); await espera(900); await pronta(p);
    eq([r.aberta, r.tela, await pagina(p), await p.locator('.jn').count()], [true, 'Entrar', '/exemplo-entrar.html', 1], 'abrir outra, pelo nome: a mesma janela vai para ela');

    r = await ia('abrir_tela_no_editor', { tela: '/checkout/:id' }); await espera(900); await pronta(p);
    eq([r.aberta, await pagina(p)], [true, '/exemplo-checkout.html'], 'a tela com endereço que muda abre com o exemplo que já existe');
    ok(!JSON.stringify(r).includes(SEGREDO), 'e a resposta não devolve o valor que a pessoa digitou', r);
    r = await ia('mudar_no_editor_de_telas', { escolher: { tag: 'h1' }, valores: { 'font-size': 30 } });
    ok(!r._erro && /prévia/.test(r.lembrete ?? ''), 'e mexer nela continua sendo só prévia: quem salva é a pessoa', r._erro ?? r.lembrete);
    eq(t.erros, [], 'sem erro no console'); await t.fecha();
  }

  /* ---------- de outro lugar do trama: a tela vai até a janela ---------- */
  {
    const t = await abrirTela(nav, { onde: '/espacos', w: 1366, h: 820, ls: { 'trama.frota.modo': 'quadro' } }), { p } = t, ia = iaDe(p);
    await espera(400); ok(!/frota/.test((await onde(p)).caminho) && await p.locator('.jn').count() === 0, 'a pessoa está em outra parte do trama, sem janela aberta', await onde(p));
    const r = await ia('abrir_tela_no_editor', { tela: '/relatorio' }); await pronta(p);
    const o = await onde(p);
    eq([r.aberta, o.caminho, o.dentro, o.ver], [true, '/frota', 'p:exemplo', 'telas'], 'pedida de outra parte do trama, a pessoa é levada à aba Telas do projeto');
    eq([await pagina(p), await p.locator('.jn').count(), await p.locator('.tq-card').count()], ['/exemplo-relatorio.html', 1, 5], 'com a janela do editor aberta na tela pedida, por cima dos cartões');
    const cabe = await p.evaluate(() => { const j = document.querySelector('.jn').getBoundingClientRect(), a = document.querySelector('.fr-area').getBoundingClientRect(); return { j: [j.left, j.top, j.right, j.bottom].map(Math.round), a: [a.left, a.top, a.right, a.bottom].map(Math.round), ok: j.left >= a.left + 8 && j.right <= a.right - 8 && j.top >= a.top + 8 && j.bottom <= a.bottom - 8 }; });
    ok(cabe.ok, 'e a janela, aberta antes de a Frota aparecer, nasce inteira dentro da área', cabe);
    if (pasta) await p.screenshot({ path: `${pasta}/ia-de-fora.png` });
    eq(t.erros, [], 'sem erro no console'); await t.fecha();
  }
} catch (e) { erros.push(String(e?.message ?? e).split('\n').slice(0, 4).join(' | ')); console.log('FALHOU', erros.at(-1)); }
await nav.close();
console.log(erros.length ? `telas-ia-vista: ${erros.length} de ${n} falharam` : `telas-ia-vista: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
