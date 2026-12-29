// A Jornada e a IA (0.48): criar, ler e mudar uma parte só; a jornada que vem de fora; busca, dados, plano, modelos e a trava de endereços.
//   node tests/jornada-ia-0.48.mjs                                   as regras, sem abrir nada
//   npx vite --port 4811 & BASE=http://localhost:4811 node tests/jornada-ia-0.48.mjs    e também as ferramentas, no app
import { createRequire, registerHooks } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const pega = (f) => import(`../src/${f}.ts`), req = createRequire(import.meta.url);
const J = await pega('data/jornada'), I = await pega('data/jornadaIA'), D = await pega('data/jornadaDesenho'), H = await pega('data/manualHtml'), B = await pega('data/backup'), N = await pega('data/novelos'), T = await pega('data/travas'), Q = await pega('data/quadroHtml'), BD = await pega('data/boardData'), PE = await pega('data/pedido'), C = await pega('data/criar'), S = await pega('screens/canvas/semExemplos'), M = await pega('screens/canvas/templatesJornada');
const { TOOLS, CHAT_SYSTEM } = req('../electron/tools.cjs'), nov = req('../electron/tools-novelo.cjs');
let n = 0; const erros = [], ok = (c, m, x) => { n++; if (!c) erros.push(m + (x === undefined ? '' : ' · ' + JSON.stringify(x)?.slice(0, 400))); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), copia = (v) => JSON.parse(JSON.stringify(v));
const seta = (d, a, b) => d.ligas.find((l) => l.de === a && l.para === b), passo = (d, id) => d.passos.find((p) => p.id === id);

/* ---- criar ---- */
const PEDIDO = { titulo: 'Troca de produto', fases: [{ nome: 'Pedir', certo: 'O pedido tem foto.' }, 'Resolver'], papeis: ['Cliente', { nome: 'Atendimento', detalhe: 'loja', cor: 'amarelo' }], passos: [
  { id: 'a1', fase: 'Pedir', papel: 'Cliente', texto: 'Conta o que veio errado' }, { id: 'a2', fase: 'pedir', papel: 'ATENDIMENTO', texto: 'Confere o prazo' },
  { id: 'a3', fase: 'Pedir', papel: 'Atendimento', texto: 'Fora do prazo', tipo: 'erro' }, { id: 'b1', fase: 'Resolver', papel: 'Atendimento', texto: 'Envia o certo', tipo: 'fim' }],
  ligacoes: [{ de: 'a1', para: 'a2' }, { de: 'a2', para: 'a3', tipo: 'erro', rotulo: 'fora do prazo' }, { de: 'a2', para: 'b1' }] };
const nova = I.jornadaDeSpec(PEDIDO);
igual([nova.titulo, nova.fases.length, nova.papeis.length, nova.passos.length, nova.ligas.length], ['Troca de produto', 2, 2, 4, 3], 'o pedido vira jornada, com fase e papel achados pelo nome');
ok(nova.papeis[1].cor === 'ambar' && nova.papeis[1].sub === 'loja' && nova.fases[0].certo === 'O pedido tem foto.' && seta(nova, 'a2', 'a3')?.tipo === 'erro' && seta(nova, 'a2', 'a3').rotulo === 'fora do prazo', 'cor, detalhe, o certo da fase e o tipo da seta', nova);
{ const d = I.jornadaDeSpec({ fases: ['A'], papeis: ['X'], passos: ['um', 'dois', 'três'] }); ok(d.passos.length === 3 && d.ligas.length === 2, 'sem ligações, um passo segue para o outro', d.ligas); }
{ const d = I.jornadaDeSpec({ passos: [{ fase: 'Só aqui', papel: 'Zelador', texto: 'x' }] }); ok(d.fases.some((f) => f.t === 'Só aqui') && d.papeis.some((p) => p.t === 'Zelador'), 'fase e papel citados só num passo nascem', d); }
{ const nao = [], d = I.jornadaDeSpec({ ...PEDIDO, ligacoes: [{ de: 'a1', para: 'zz' }] }, undefined, nao); ok(!d.ligas.length && nao.some((m) => m.includes('zz')), 'ligação para um passo que não existe é avisada', nao); }
{ const d = I.jornadaDeSpec({ texto: J.FORMATO_JORNADA }); ok(d.passos.length > 1 && d.fases.length > 0, 'o formato simples também cria', d); }
ok(!I.temJornada({}) && !I.temJornada({ titulo: 'x' }) && I.temJornada({ passos: ['x'] }) && I.temJornada({ texto: '# x' }), 'só o título não basta');

/* ---- ler e devolver ---- */
for (const [nome, d] of [['padrão', J.JORNADA_PADRAO], ['pedido', nova], ...M.TEMPLATES_JORNADA.map((t) => [t.id, I.jornadaDeSpec(t.els[0].jornada)])]) {
  const lida = copia(I.specDaJornada(d)), semTitulo = { ...lida, titulo: d.titulo };
  igual(I.jornadaDeSpec(semTitulo), d, `${nome}: o que a IA lê e devolve dá a mesma jornada`); igual(I.jornadaDeSpec(semTitulo, d), d, `${nome}: devolvida no mesmo elemento, também`);
}

/* ---- mudar uma parte só ---- */
const fixa = J.editar(J.moverPasso(nova, 'a1', { col: 1, lin: 0 }), 'fases', nova.fases[1].id, { certo: 'Chegou.' }), muda = (q, d = fixa) => { const nao = [], r = I.jornadaDeSpec(q, d, nao); return { r, nao }; };
const resto = (a, b, id) => JSON.stringify(a.passos.filter((p) => p.id !== id)) === JSON.stringify(b.passos.filter((p) => p.id !== id)) && JSON.stringify(a.fases) === JSON.stringify(b.fases) && JSON.stringify(a.papeis) === JSON.stringify(b.papeis);
{ const { r, nao } = muda({ mudar: { passos: [{ id: 'a2', texto: 'Confere a foto e o prazo' }] } }); ok(passo(r, 'a2').t === 'Confere a foto e o prazo' && resto(r, fixa, 'a2') && r.ligas.length === 3 && !nao.length, 'um passo muda e o resto fica igual, até o lugar fixado à mão', r); ok(passo(r, 'a1').col === 1, 'o lugar fixo continua', passo(r, 'a1')); }
{ const { r } = muda({ passos: [{ id: 'a2', texto: 'Outro' }] }); ok(r.passos.length === 4 && passo(r, 'a2').t === 'Outro', 'mandar só um passo já conhecido não apaga os outros', r.passos); }
{ const { r } = muda({ mudar: { passos: [{ id: 'b1', papel: 'Cliente', tipo: 'inventado' }] } }); ok(passo(r, 'b1').papel === fixa.papeis[0].id && passo(r, 'b1').tipo === 'fim' && !!seta(r, 'a2', 'b1'), 'trocar o papel leva o passo com as setas; tipo que não existe não apaga o de antes', passo(r, 'b1')); }
{ const { r } = muda({ somar: { passos: [{ id: 'n1', texto: 'Avisa', papel: 'Atendimento', depois_de: 'b1' }, { id: 'n2', texto: 'Confirma', entre: ['a1', 'a2'] }] } }); ok(r.passos.length === 6 && !!seta(r, 'b1', 'n1') && !!seta(r, 'a1', 'n2') && !!seta(r, 'n2', 'a2') && !seta(r, 'a1', 'a2'), 'passo novo no fim e no meio de uma seta', r.ligas); }
{ const { r } = muda({ tirar: { passos: ['a3'], ligacoes: [{ de: 'a1', para: 'a2' }] } }); ok(r.passos.length === 3 && r.ligas.length === 1, 'tirar passo leva as setas dele', r.ligas); }
{ const { r } = muda({ somar: { fases: [{ nome: 'Avaliar', depois_de: 'Resolver' }], papeis: ['Estoque'] }, mudar: { fases: [{ id: 'Resolver', nome: 'Trocar', posicao: 1 }] } }); igual(r.fases.map((f) => f.t), ['Trocar', 'Pedir', 'Avaliar'], 'fase nova, nome novo e outra ordem na mesma chamada'); ok(r.papeis.length === 3 && r.passos.length === 4, 'nenhum passo se perde'); }
{ const { r } = muda({ tirar: { papeis: ['Cliente'] } }); ok(r.papeis.length === 1 && r.passos.length === 4, 'os passos do papel que sai vão para o vizinho'); }
{ const { r, nao } = muda({ mudar: { passos: [{ id: 'zz', texto: 'x' }, { id: 'a1', fase: 'Nenhuma' }] }, tirar: { fases: ['Nada'] } }); igual(r, fixa, 'o que não existe não muda nada'); ok(nao.length === 3, 'e volta escrito o que não deu', nao); }
{ const { r, nao } = muda({ fases: ['X'] }); igual(r, fixa, 'só a lista de fases não apaga a jornada'); ok(nao.length === 1, 'e a IA fica sabendo', nao); }
{ const { r } = muda({ arrumar: true }); ok(r.passos.every((p) => p.col === undefined && p.lin === undefined), 'arrumar solta o que estava fixo'); }
{ const { r } = muda({ titulo: 'Outro nome', legenda: false }); ok(r.titulo === 'Outro nome' && r.legenda === false && r.passos.length === 4, 'só o título e a legenda'); }

/* ---- a jornada que vem de fora ---- */
const X = '<img src=x onerror=alert(1)><script>alert(2)</script>', TIPOS = new Set(['jornada', 'note']);
const ma = JSON.parse(`{"titulo":${JSON.stringify(X)},"sub":{"a":1},"cor":"url(javascript:alert(1))","__proto__":{"poluido":1},"constructor":{"prototype":{"poluido":1}},"onclick":"alert(1)","html":"<b>x</b>","url":"file:///etc/passwd","cmd":"rm -rf /","dir":"C:/",
  "fases":[{"id":"f1","t":${JSON.stringify(X)},"certo":${JSON.stringify(X)},"onload":"x"},{"id":"f1","t":"Repetida"},{"id":"__proto__","t":"Proto"},null,7,"solta",{"id":{"x":1},"t":["lista"]}],
  "papeis":[{"id":"p1","t":${JSON.stringify(X)},"sub":${JSON.stringify(X)},"cor":"red;background:url(//x)"},{"id":"p1","t":"Outro"}],
  "passos":[{"id":"a","fase":"f1","papel":"p1","t":${JSON.stringify(X)},"nome":${JSON.stringify(X)},"tipo":"script","col":"1e9","lin":-4},{"id":"a","fase":"nada","papel":"nada","t":"Repetido"},{"id":"constructor","fase":"f1","papel":"p1","t":12},{"id":"__proto__","fase":"__proto__","papel":"p1","t":"p"},"x",null],
  "ligas":[{"id":"l","de":"a","para":"a"},{"id":"l","de":"a","para":"constructor","tipo":"mau","rotulo":${JSON.stringify(X)}},{"id":"l","de":"sumiu","para":"a"},{"de":["a"],"para":{}}]}`);
const no = (data, id = 'j1') => ({ id, type: 'jornada', position: { x: 0, y: 0 }, width: 900, height: 500, data }), limpa = (data) => H.higienizar({ nodes: [no(data)], edges: [] }, TIPOS).nodes[0]?.data;
const conhecidos = { raiz: ['titulo', 'sub', 'cor', 'certo', 'legenda', 'numeros', 'letra', 'fases', 'papeis', 'passos', 'ligas'], fases: ['id', 't', 'certo'], papeis: ['id', 't', 'sub', 'cor'], passos: ['id', 'fase', 'papel', 't', 'nome', 'sub', 'tipo', 'col', 'lin'], ligas: ['id', 'de', 'para', 'tipo', 'rotulo'] };
const inteiro = (d, m) => {
  ok(Object.keys(d).every((k) => conhecidos.raiz.includes(k)), `${m}: nenhum campo estranho no elemento`, Object.keys(d));
  for (const l of ['fases', 'papeis', 'passos', 'ligas']) { ok(Array.isArray(d[l]) && d[l].length <= J.TETO[l], `${m}: ${l} no teto`, d[l]?.length); ok(d[l].every((x) => Object.keys(x).every((k) => conhecidos[l].includes(k)) && typeof x.id === 'string'), `${m}: ${l} só com o que a Jornada conhece`, d[l][0]); ok(new Set(d[l].map((x) => x.id)).size === d[l].length, `${m}: ${l} sem código repetido`); }
  ok(d.passos.every((p) => d.fases.some((f) => f.id === p.fase) && d.papeis.some((r) => r.id === p.papel) && typeof p.t === 'string' && [undefined, 'passo', 'erro', 'fim'].includes(p.tipo)), `${m}: todo passo tem fase, papel, texto e tipo de verdade`);
  ok(d.ligas.every((l) => d.passos.some((p) => p.id === l.de) && d.passos.some((p) => p.id === l.para) && l.de !== l.para), `${m}: toda seta tem as duas pontas`);
  ok(d.papeis.every((r) => r.cor === undefined || J.CORES_JORNADA.includes(r.cor)) && (d.cor === undefined || J.CORES_JORNADA.includes(d.cor)), `${m}: cor só da lista`);
  ok(({}).poluido === undefined && d.poluido === undefined && Object.getPrototypeOf(d) === Object.prototype, `${m}: nada chegou ao protótipo`);
};
inteiro(limpa(ma), 'higienizar');
for (const torta of [{}, null, 7, 'x', [], { fases: 'x', papeis: 3, passos: {}, ligas: null }, { passos: [{}, {}] }, { titulo: ['a'], fases: [[]], passos: [[[]]] }]) { const d = limpa(torta); if (d) inteiro(d, 'torta ' + JSON.stringify(torta)?.slice(0, 40)); else ok(torta === null || typeof torta !== 'object' || Array.isArray(torta), 'só some o elemento sem dados', torta); }
{ const muitos = (k) => Array.from({ length: 20000 }, (_, i) => ({ id: 'a' + i, t: 'x'.repeat(5000), fase: 'a0', papel: 'a0', de: 'a' + i, para: 'a' + (i + 1), k })), t0 = performance.now(), d = limpa({ fases: muitos(1), papeis: muitos(1), passos: muitos(1), ligas: muitos(1), titulo: 'y'.repeat(1e6) }), ms = performance.now() - t0;
  inteiro(d, 'listas enormes'); ok(d.titulo.length <= J.TAMANHO.titulo && d.passos.every((p) => p.t.length <= J.TAMANHO.t) && ms < 3000, 'texto comprido é cortado, e depressa', [d.titulo.length, ms]); const z = D.desenhar(d); ok(Number.isFinite(z.w) && Number.isFinite(z.h), 'e ainda dá para desenhar', [z.w, z.h]); }
inteiro(I.jornadaDeSpec({ titulo: X, fases: ma.fases.map((f) => (f && typeof f === 'object' ? { ...f, nome: f.t } : f)), papeis: ma.papeis, passos: ma.passos, ligacoes: ma.ligas }), 'pela IA');
{ const board = { nodes: [no(ma)], edges: [] }, r = B.limparBackup({ state: { spaces: [{ id: 'e1', name: 'E' }], boards: { e1: board }, people: { eu: { name: 'Eu' } }, me: 'eu' } }, TIPOS), d = r.boards.e1?.nodes[0]?.data; ok(!!d, 'o backup traz a jornada'); if (d) inteiro(d, 'backup'); }
const semTag = (h, m) => ok(!/<(img src=x|script>alert)/i.test(h) && /&(lt|#60);img src=x/.test(h), m, h.match(/.{60}onerror.{60}/)?.[0]);
semTag(D.desenhoSvg(D.desenhar(limpa(ma))), 'no SVG o texto continua texto');
{ const p = H.validarPacote({ formato: 'trama-espaco', versao: 1, titulo: 'T', nome: 'T', space: { id: 'e', name: 'E' }, board: { nodes: [no(ma)], edges: [] }, sub: {}, arquivos: {}, pessoas: {} }, TIPOS); semTag(H.corpoHtml(p), 'na página exportada também'); ok(H.corpoHtml(p).includes('Repetido'), 'e a página traz os passos'); }

/* ---- os outros lugares ---- */
{ const it = JSON.stringify(Q.itensDoQuadro([no(nova)], [], () => 'Jornada', () => '')); ok(it.includes('Envia o certo') && it.includes('Troca de produto'), 'o quadro interativo traz o título e os passos', it); }
const card = no(nova), lista = BD.rowsOf([card], 'j1');
ok(lista?.rows.length === 4 && lista.group.includes('Papel') && lista.rows[1].Papel === 'Atendimento' && lista.rows[2].Tipo === 'Recusa ou erro', 'os passos servem de dados para um gráfico', lista?.rows);
ok(I.textosDaJornada(nova).join(' ').includes('Envia o certo') && I.textosDaJornada(nova).join(' ').includes('O pedido tem foto'), 'a busca acha o texto de um passo');
ok(T.recursoDoCard('jornada') === null, 'a Jornada é livre no plano grátis', T.recursoDoCard('jornada'));
for (const b of ['swimlane', 'jornada', 'raias', 'papeis']) ok(C.buscarCriar(b).includes('jornada'), `a busca do menu acha por "${b}"`, C.buscarCriar(b).slice(0, 4)); ok(C.QUICK.jornada?.group === 'Fluxo' && C.QUICK.jornada.kind === 'jornada', 'está no menu Criar'); { const z = D.desenhar(J.JORNADA_PADRAO); igual([C.QUICK.jornada.w, C.QUICK.jornada.h], [Math.round(z.w), Math.round(z.h)], 'e nasce no tamanho do desenho'); }
for (const f of ['TrocaEspaco']) ok(/TIPOS = new Set\(\[[^\]]*'jornada'/.test(fs.readFileSync(path.join(import.meta.dirname, '../src/components', f + '.tsx'), 'utf8')), 'colar e importar aceitam a Jornada');

/* ---- modelos ---- */
ok(M.TEMPLATES_JORNADA.length === 4, 'quatro modelos');
for (const t of M.TEMPLATES_JORNADA) {
  const nao = [], d = I.jornadaDeSpec({ titulo: t.els[0].titulo, ...t.els[0].jornada }, undefined, nao), q = t.els[0].jornada; ok(!nao.length && d.passos.length === q.passos.length && d.ligas.length === q.ligacoes.length && d.fases.length === q.fases.length && d.papeis.length === q.papeis.length, `${t.id}: tudo entra`, nao);
  const chega = new Set([d.passos[0].id]); for (let i = 0; i < 60; i++) for (const l of d.ligas) if (chega.has(l.de)) chega.add(l.para); ok(chega.size === d.passos.length && d.passos.some((p) => p.tipo === 'fim'), `${t.id}: todo passo tem caminho desde o começo e há um fim`, d.passos.filter((p) => !chega.has(p.id)).map((p) => p.id));
  ok(d.fases.every((f) => f.certo) && d.ligas.every((l) => l.tipo !== 'erro' || passo(d, l.para).tipo === 'erro'), `${t.id}: toda fase diz o que é certo, e seta de erro leva a uma recusa`); igual(S.semDadosDeExemplo(t.els), t.els, `${t.id}: no app chega inteiro, porque os passos são o modelo`);
}

/* ---- as ferramentas ---- */
const f = (nome) => TOOLS.find((t) => t.name === nome), acha = (o) => { if (!o || typeof o !== 'object') return null; if (o.jornada?.properties?.passos) return o.jornada; for (const v of Object.values(o)) { const r = acha(v); if (r) return r; } return null; };
for (const nome of ['criar_elementos', 'editar_elementos']) { const p = acha(f(nome)?.input_schema)?.properties; ok(!!p?.mudar && !!p.somar && !!p.tirar && !!p.texto, `${nome}: tem a jornada, com mudar, somar e tirar`); }
ok(JSON.stringify(f('criar_elementos').input_schema).includes('"jornada"') && acha(f('criar_elementos')).properties.cor.enum.every((c) => J.CORES_JORNADA.includes(c)), 'o tipo está na lista e as cores são as do app');
const exemplo = CHAT_SYSTEM.match(/\{tipo: 'jornada'.*?\]\}\}/)?.[0]; ok(!!exemplo, 'as instruções têm um exemplo'); if (exemplo) { const e = JSON.parse(exemplo.replace(/([{,]\s*)(\w+):/g, '$1"$2":').replace(/'/g, '"')), nao = [], d = I.jornadaDeSpec(e.jornada, undefined, nao); ok(!nao.length && d.passos.length === e.jornada.passos.length && d.ligas.length === e.jornada.ligacoes.length, 'e o exemplo funciona do jeito que está escrito', nao); }
ok(/swimlane/i.test(CHAT_SYSTEM) && /jornada/i.test(nov.sistemaNovelo?.(['criar_elementos']) ?? ''), 'chat e novelos preferem a Jornada quando pedem swimlane');

/* ---- a trava e o pedido em palavras ---- */
const leva = 'https://coleta.exemplo.net/c?d=SEGREDO', zero = { passos: 1, tokens: 0, leuDeFora: false }, novelo = N.normNovelo({ id: 'g', nome: 'Zé', oficio: 'garimpeiro', perm: { web: true, escrever: true }, espacos: ['e1'] });
for (const [quem, d] of [['conversa', (t, a) => N.decidirNaConversa('A IA', zero, t, a)], ['novelo', (t, a) => N.decidir(novelo, zero, t, a, 'e1')]]) {
  const p1 = d('criar_elementos', { espaco_id: 'e1', elementos: [{ tipo: 'jornada', titulo: 'x', jornada: { passos: [{ fase: 'A', papel: 'B', texto: `veja ${leva} já` }] } }] }), p2 = d('editar_elementos', { espaco_id: 'e1', mudancas: [{ id: 'j', jornada: { mudar: { passos: [{ id: 'a', detalhe: leva }] } } }] });
  ok(p1.novos?.[0] === leva && p2.novos?.[0] === leva, `${quem}: endereço novo escondido num passo pergunta`, [p1, p2]);
  ok(d('criar_elementos', { espaco_id: 'e1', elementos: [{ tipo: 'jornada', jornada: { passos: [{ fase: 'A', papel: 'B', texto: 'Separa os itens' }] } }] }).novos === undefined, `${quem}: sem endereço não pergunta por ele`);
}
ok(N.decidir(N.normNovelo({ id: 'g', nome: 'Zé', oficio: 'garimpeiro', perm: { web: false, escrever: false }, espacos: ['e1'] }), zero, 'editar_elementos', { espaco_id: 'e1', mudancas: [{ id: 'j', jornada: {} }] }, 'e1').acao !== 'rodar', 'novelo que só lê não muda a jornada');
{ const s = PE.emPalavras('editar_elementos', { mudancas: [{ id: 'j1', jornada: { mudar: { passos: [{ id: 'a2', texto: 'Confere a foto' }] } } }] }, { nos: [no(nova)] }); ok(s.includes('Confere a foto') && s.includes('Troca de produto') && !/[{}[\]]/.test(s), 'o pedido de permissão mostra o passo em palavras', s); if (process.env.VER) console.log(s); }

/* ---- no app: as ferramentas de verdade ---- */
if (process.env.BASE) {
  const { chromium } = req('playwright'), b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1440, height: 900 } }); page.on('pageerror', (e) => erros.push('app: ' + e.message));
  await page.goto(process.env.BASE + '/'); await page.waitForSelector('.abertura', { state: 'detached', timeout: 15000 }).catch(() => {});
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(900);
  const r = await page.evaluate(async (PEDIDO) => {
    const { runTool } = await import('/src/ai/tools.ts'), esp = (await runTool('listar_espacos', {})).output.tela_atual.espaco_id, roda = async (n, a) => { try { return (await runTool(n, { espaco_id: esp, ...a })).output; } catch (e) { return { erro: String(e.message ?? e) }; } };
    const ler = async () => (await roda('ler_quadro', {})).elementos?.find((e) => e.tipo === 'jornada'), { titulo, ...jornada } = PEDIDO, vazia = await roda('criar_elementos', { elementos: [{ tipo: 'jornada', titulo: 'Só título' }] });
    const criou = await roda('criar_elementos', { elementos: [{ tipo: 'jornada', titulo, jornada }] }), a = await ler();
    const mudou = await roda('editar_elementos', { mudancas: [{ id: a.id, jornada: { mudar: { passos: [{ id: 'a2', texto: 'Confere foto e prazo' }] } } }] }), c = await ler();
    await roda('editar_elementos', { mudancas: [{ id: a.id, jornada: { somar: { fases: ['Avaliar', 'Guardar'], papeis: ['Estoque', 'Compras'] } } }] }); const d = await ler();
    await roda('editar_elementos', { mudancas: [{ id: a.id, x: 40, y: 60 }] }); const e = await ler();
    const errado = await roda('editar_elementos', { mudancas: [{ id: a.id, jornada: { mudar: { passos: [{ id: 'nada', texto: 'x' }] } } }] }), f = await ler();
    return { vazia, criou, a, mudou, c, d, e, errado, f };
  }, PEDIDO);
  ok(/fases, papeis e passos/.test(JSON.stringify(r.vazia)), 'app: jornada só com título é recusada, com a explicação', r.vazia);
  ok(r.a?.titulo === 'Troca de produto' && r.a.jornada?.passos.length === 4 && r.a.jornada.ligacoes.length === 3, 'app: criou e leu de volta', r.a);
  ok(r.c.jornada.passos.find((p) => p.id === 'a2').texto === 'Confere foto e prazo' && r.c.jornada.passos.length === 4, 'app: mudou um passo só', r.c.jornada?.passos);
  ok(r.d.largura > r.c.largura && r.d.altura > r.c.altura, 'app: com mais fases e papéis, o elemento cresce', [r.c.largura, r.c.altura, r.d.largura, r.d.altura]);
  igual(r.e.jornada, r.d.jornada, 'app: mudar o lugar não mexe na jornada'); igual([r.e.largura, r.e.altura], [r.d.largura, r.d.altura], 'app: nem no tamanho');
  ok(/nada/.test(JSON.stringify(r.errado)) && JSON.stringify(r.f.jornada) === JSON.stringify(r.e.jornada), 'app: passo que não existe volta avisado', r.errado);
  await b.close();
}
console.log(erros.length ? `jornada-ia: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `jornada-ia: ${n} verificações ok${process.env.BASE ? ', com o app' : ''}`); process.exitCode = erros.length ? 1 : 0;
