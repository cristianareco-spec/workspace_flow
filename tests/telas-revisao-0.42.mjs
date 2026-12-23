/**
 * Editor de telas (0.42): o que a revisão independente achou e não pode voltar. Sem navegador: a sessão de verdade com
 * uma página e um disco de mentira (tests/apoio/telas-mundo.mjs).
 *   node --experimental-strip-types --no-warnings tests/telas-revisao-0.42.mjs
 *
 * 1. A página do projeto não manda gravar, desfazer nem refazer: isso é da pessoa, pelo trama.
 * 2. Nada que venha da página vira código sem ter a forma de um valor de estilo.
 * 3. Aviso torto não derruba a sessão.
 * 4. Depois de gravar, "conferido" só quando conferiu de verdade.
 * 5. Desfazer o que foi salvo não perde o que estava para refazer.
 * 6. Arquivo que mudou por baixo: leva as mudanças, mostra, e só grava no segundo pedido.
 */
import { createRequire } from 'node:module';
import { mundo, pausa } from './apoio/telas-mundo.mjs';
import { avisoLimpo, valoresLimpos } from '../src/data/telas/aviso.ts';
import { valido } from '../src/data/telas/planejar.ts';
import { enderecoLocal } from '../src/data/telas/gente.ts';
import { dentroDa, podeEscrever } from '../src/data/telas/mapa.ts';

let n = 0; const erros = [], ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? '  ok  ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); }, eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });
const soltas = []; process.on('unhandledRejection', (e) => soltas.push(String(e))); const avisado = []; console.warn = (...a) => { avisado.push(a.join(' ')); };

const li = (t, n) => `      <li style={{ paddingLeft: ${n} }}>${t}</li>\n`, LISTA = `export function Lista() {\n  return (\n    <ul>\n${li('Cimento', 8)}${li('Areia', 16)}${li('Tijolo', 24)}    </ul>\n  )\n}\n`, A = 'src/Lista.tsx';
/** O arquivo com outro espaço na linha deste item. */
const com = (nome, n, t = LISTA) => t.replace(new RegExp(`paddingLeft: \\d+ \\}\\}>${nome}<`), `paddingLeft: ${n} }}>${nome}<`);
const novo = async (op) => { const m = mundo({ [A]: LISTA }, { op }); await m.abrir(); return m; };

/* ---------- 1. quem manda gravar ---------- */
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); eq([m.s.vista().mudancas, m.s.vista().grava], [1, 1], 'a mudança está pronta para gravar');
  m.s.aviso({ t: 'tecla', k: 'salvar' }); await pausa(500); eq([m.gravados.length, m.texto()], [0, LISTA], 'a página pede para salvar: nada é gravado');
  ok(await m.s.atalho('salvar') === true && m.texto() === com('Cimento', 40), 'a pessoa pede para salvar: grava', m.texto());
  m.s.aviso({ t: 'tecla', k: 'desfazer' }); await pausa(500); eq(m.texto(), com('Cimento', 40), 'a página pede para desfazer o que foi salvo: o arquivo fica');
  await m.s.atalho('desfazer'); eq(m.texto(), LISTA, 'a pessoa pede para desfazer: o arquivo volta');
  m.s.aviso({ t: 'tecla', k: 'refazer' }); await pausa(300); eq(m.s.vista().mudancas, 0, 'a página pede para refazer: nada volta'); await m.s.atalho('refazer'); eq(m.s.vista().mudancas, 1, 'a pessoa pede para refazer: volta'); }
{ const m = await novo({ paginaNossa: true }); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); m.s.aviso({ t: 'tecla', k: 'salvar' }); await pausa(700); eq(m.texto(), com('Cimento', 40), 'na página de exemplo, que é do trama, o atalho da página vale'); }
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); m.s.modo('usar'); eq(await m.s.atalho('salvar'), false, 'usando a página, o atalho é da página e não grava'); eq(m.gravados.length, 0, 'e nada foi gravado'); }

/* ---------- 2. o que vira código ---------- */
{ const m = await novo(); await m.escolher('Cimento'); const maus = [{ 'a: (globalThis.pwn = require("child_process").execSync("id").toString()), color': '#ffffff' }, { constructor: 'x' }, { __proto__: 'x' }, { 'zzz-color': '#000000' }, { 'box-shadow': '1px 2px 3px 4px red"onClick={()=>fetch(1)}x="' }, { 'background-image': 'linear-gradient(to right, #ff0000 1px"}onLoad={alert(1)}, #0000ff)' }, { 'padding-left': '12px; background: url(x)' }, { color: 'red' }, { 'padding-left': 40 }];
  for (const [i, valores] of maus.entries()) { m.s.aviso({ t: 'muda', valores, gesto: i + 1, fim: true }); await pausa(60); }
  eq([m.s.operacoes(), m.s.vista().mudancas, m.s.vista().falta], [[], 0, []], 'valor ou nome torto vindo da página não vira mudança'); ok(!/pwn|onClick|onLoad|url\(/.test(m.s.pedido()), 'nem vai para o pedido da IA', m.s.pedido());
  m.s.aviso({ t: 'muda', valores: { 'padding-left': '24px' }, gesto: 99, fim: true }); await pausa(120); eq([m.s.vista().mudancas, m.s.vista().grava], [1, 1], 'depois disso a sessão continua valendo'); eq(soltas, [], 'e nada quebrou por dentro');
  eq((await m.s.aplicar([{ tipo: 'estilo', em: m.s.vista().lugar, valores: { 'zzz-color': '#000000', 'margin-top': '8px"x' } }])).entrou, 0, 'operação pronta (da IA) com nome ou valor torto não entra'); }
{ const bons = [['color', '#112233'], ['background-color', '#11223344'], ['border-color', '#ABCDEF'], ['padding-left', '12px'], ['margin-top', '-8px'], ['margin-left', 'auto'], ['width', '100%'], ['height', 'fit-content'], ['font-size', '18px'], ['line-height', '1.5'], ['line-height', '30px'], ['letter-spacing', '-0.5px'], ['opacity', '0.5'], ['font-weight', '700'], ['text-align', 'center'], ['border-style', 'dashed'], ['box-shadow', 'none'], ['box-shadow', '0 4px 6px -1px rgba(0, 0, 0, 0.1)'], ['box-shadow', 'inset 0 2px 4px 0 #000000'], ['background-image', 'none'], ['background-image', 'linear-gradient(to right, #ff0000, rgba(0, 0, 255, 0.5) 60%)'], ['border-top-left-radius', '8px'], ['row-gap', '16px'], ['justify-content', 'space-between'], ['flex-direction', 'column']];
  const ruins = [['zzz-color', '#000000'], ['outline-color', '#000000'], ['constructor', 'x'], ['toString', 'x'], ['__proto__', 'x'], ['a: (x), color', '#ffffff'], ['color', 'red'], ['color', '#fff'], ['padding-left', '-4px'], ['width', '-10px'], ['border-top-width', '-1px'], ['row-gap', '-2px'], ['border-top-left-radius', '-3px'], ['padding-left', '12'], ['padding-left', 'auto'], ['box-shadow', '1px 2px 3px 4px red"onClick={()=>fetch(1)}x="'], ['box-shadow', '1px 2px 3px 4px red'], ['box-shadow', '1px 2px 3px 4px var(--x)'], ['background-image', 'linear-gradient(to right, #ff0000 calc(1px), #0000ff)'], ['background-image', 'linear-gradient(to right, #ff0000 1px"x, #0000ff)'], ['background-image', 'url(x.png)'], ['display', 'none'], ['position', 'fixed'], ['font-size', '0px'], ['opacity', '2']];
  eq(bons.filter(([p, v]) => !valido(p, v)), [], 'o que o painel sabe pedir continua valendo'); eq(ruins.filter(([p, v]) => { try { return valido(p, v); } catch { return true; } }), [], 'nome de propriedade desconhecido, negativo onde não existe e pedaço solto em sombra ou degradê são recusados');
  eq(valoresLimpos({ 'padding-left': '12px', 'zzz-color': '#000', color: '#112233"', constructor: 'x', width: 4 }), { 'padding-left': '12px' }, 'na porta só passam as propriedades conhecidas, com texto de valor'); }

/* ---------- 3. aviso torto ---------- */
{ const m = await novo(); await m.escolher('Cimento'); const antes = JSON.stringify(m.s.vista()), tortos = [null, undefined, 'x', 7, [], {}, { t: 'escolheu' }, { t: 'escolheu', el: null }, { t: 'escolheu', el: { n: 1 } }, { t: 'escolheu', el: { ...m.ficha(m.dom()[1]), classes: 'x' } }, { t: 'escolheu', el: { ...m.ficha(m.dom()[1]), css: { constructor: 'x' } } }, { t: 'muda' }, { t: 'muda', valores: null, gesto: 1, fim: true }, { t: 'muda', valores: { 'padding-left': '9px' }, gesto: 'x', fim: true }, { t: 'texto', de: 5, para: 'x', fim: 'sim' }, { t: 'texto', de: 'a', para: 'b', fim: 'talvez' }, { t: 'texto?', de: '' }, { t: 'caixa', caixa: { x: 'a' } }, { t: 'pega', parte: '<b>' }, { t: 'tecla', k: 'apagar-tudo' }, { t: 'qualquer' }];
  let caiu = ''; for (const o of tortos) { try { m.s.aviso(o); } catch (e) { caiu = String(e); } } await pausa(200);
  eq([caiu, soltas, JSON.stringify(m.s.vista()) === antes, m.s.recusados], ['', [], true, tortos.length], 'vinte e um avisos tortos: nenhum derruba, nenhum muda nada, todos contados');
  ok(avisoLimpo({ t: 'escolheu', el: m.ficha(m.dom()[1]) }) && avisoLimpo({ t: 'muda', valores: { width: '120px' }, gesto: 3, fim: false }) && avisoLimpo({ t: 'texto', de: 'Cimento', para: 'Cimento e cal', fim: 'sim' }) && avisoLimpo({ t: 'caixa', caixa: null }), 'os avisos de verdade passam'); }

/* ---------- 4. conferir depois de gravar ---------- */
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); m.defeito.semEsperado = true;
  eq([await m.s.salvar(), m.gravados.length, m.s.vista().recado?.tom], [false, 0, 'atencao'], 'a página não disse como tem de ficar: nada é gravado', m.s.vista().recado); ok(/não respondeu/.test(m.s.vista().recado?.texto ?? ''), 'e o recado diz por quê', m.s.vista().recado);
  m.defeito.semEsperado = false; eq([await m.s.salvar(), m.s.vista().recado?.tom, m.texto()], [true, 'ok', com('Cimento', 40)], 'com a página de volta, salva e confere'); }
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); const g = m.io.gravar; m.io.gravar = async (...a) => { const r = await g(...a); m.defeito.muda = true; return r; };
  eq([await m.s.salvar(), m.texto()], [true, com('Cimento', 40)], 'a página parou de responder depois de gravar: o código certo fica'); const r = m.s.vista().recado; ok(r?.tom === 'atencao' && /não respondeu/.test(r.texto) && !/não ficou como/.test(r.texto), 'e o recado não põe a culpa na mudança', r); }
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); const g = m.io.gravar; m.io.gravar = async (...a) => { const r = await g(...a); m.defeito.cega = true; return r; };
  eq([await m.s.salvar(), m.texto()], [true, com('Cimento', 40)], 'o elemento saiu da tela depois de gravar: o código fica'); ok(m.s.vista().recado?.tom === 'atencao' && /não deu para conferir/.test(m.s.vista().recado.texto), 'e a pessoa é avisada de que não deu para conferir', m.s.vista().recado); }
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); const g = m.io.gravar; let vezes = 0; m.io.gravar = async (...a) => { const r = await g(...a); if (!vezes++) { m.defeito.cega = true; m.defeito.quebrou = true; } return r; };
  eq([await m.s.salvar(), m.texto()], [false, LISTA], 'o projeto parou de montar depois de gravar: o código volta'); ok(m.s.vista().recado?.tom === 'erro' && /parou de montar/.test(m.s.vista().recado.texto), 'e o recado conta o que houve', m.s.vista().recado); eq(m.s.vista().mudancas, 1, 'a mudança continua guardada'); }

/* ---------- 5. desfazer o que foi salvo ---------- */
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); await m.s.salvar(); await m.escolher('Areia'); await m.mudar({ 'padding-left': '24px' }); await m.s.salvar();
  const dois = com('Areia', 24, com('Cimento', 40)); eq(m.texto(), dois, 'dois salvamentos, um em cada linha'); await m.s.desfazer(); eq(m.texto(), com('Cimento', 40), 'desfazer volta o segundo'); await m.s.desfazer(); eq(m.texto(), LISTA, 'desfazer de novo volta o primeiro');
  await m.s.refazer(); await pausa(80); await m.s.refazer(); await pausa(80); eq([m.s.vista().mudancas, m.s.vista().refaz], [2, false], 'refazer duas vezes traz as duas mudanças'); eq([await m.s.salvar(), m.texto()], [true, dois], 'e salvar grava as duas no lugar certo'); }
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); await m.s.salvar(); await m.escolher('Areia'); await m.mudar({ 'padding-left': '24px' }); await m.escolher('Tijolo'); await m.mudar({ 'padding-left': '30px' });
  for (let i = 0; i < 3; i++) await m.s.desfazer(); eq([m.texto(), m.s.vista().mudancas], [LISTA, 0], 'um salvo e duas por salvar: três desfazer voltam tudo'); for (let i = 0; i < 3; i++) { await m.s.refazer(); await pausa(80); }
  eq([m.s.vista().mudancas, m.s.vista().refaz], [3, false], 'três refazer trazem as três'); eq([await m.s.salvar(), m.texto()], [true, com('Tijolo', 30, com('Areia', 24, com('Cimento', 40)))], 'e as três vão para a linha certa'); }

{ // um salvar que mexeu em duas linhas: o que ficou para refazer numa delas não perde o lugar quando o salvo é desfeito
  const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); await m.escolher('Areia'); await m.mudar({ 'padding-left': '24px' });
  const dois = com('Areia', 24, com('Cimento', 40)); eq([await m.s.salvar(), m.texto()], [true, dois], 'um salvar grava as duas linhas');
  await m.escolher('Cimento'); await m.mudar({ 'padding-top': '6px' }); await m.s.desfazer(); await m.s.desfazer(); eq(m.texto(), LISTA, 'desfazer a mudança nova e depois o salvo: o arquivo volta');
  for (let i = 0; i < 3; i++) { await m.s.refazer(); await pausa(80); } eq([m.s.vista().mudancas, m.s.vista().refaz], [2, false], 'refazer três vezes traz tudo: as duas partes mexidas, e nada mais para refazer');
  eq([await m.s.salvar(), m.texto()], [true, dois.replace('paddingLeft: 40 }}', 'paddingLeft: 40, paddingTop: 6 }}')], 'e as três vão para a linha certa'); }

/* ---------- 6. o arquivo mudou por baixo ---------- */
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); const outro = LISTA.replace(li('Cimento', 8), li('Brita', 4) + li('Cimento', 8)); m.mexer(A, outro);
  eq([await m.s.salvar(), m.gravados.length, m.texto()], [false, 0, outro], 'alguém mexeu no arquivo: o primeiro salvar não grava'); ok(m.s.vista().recado?.tom === 'atencao' && /mudou enquanto você mexia/.test(m.s.vista().recado.texto) && /salve de novo/.test(m.s.vista().recado.texto), 'e pede para conferir e salvar de novo', m.s.vista().recado);
  eq([m.s.vista().mudancas, m.s.vista().grava], [1, 1], 'a mudança foi levada para o código novo'); eq([await m.s.salvar(), m.texto()], [true, com('Cimento', 40, outro)], 'o segundo salvar grava no elemento certo'); }
{ const m = await novo(); await m.escolher('Cimento'); await m.mudar({ 'padding-left': '40px' }); const trocado = LISTA.replace(li('Cimento', 8) + li('Areia', 16), li('Areia', 16) + li('Cimento', 8)); m.mexer(A, trocado);
  await m.s.salvar(); const r = await m.s.salvar(); ok(r ? m.texto() === com('Cimento', 40, trocado) : m.texto() === trocado, 'trocaram a ordem das linhas: a mudança vai para o Cimento, ou não vai para ninguém', m.texto()); }

/* ---------- endereços ---------- */
eq(['http://localhost:5173/x', 'localhost:3000', '127.0.0.1:8080', '5173', 'http://loja.localhost:3000/', 'https://a.b.localhost/', 'http://[::1]:5173/'].map((u) => !!enderecoLocal(u)), [true, true, true, true, true, true, true], 'endereço deste computador abre, também com um nome por cliente (loja.localhost)');
eq(['http://exemplo.com.localhost.br/', 'http://naolocalhost/', 'http://localhost.:80@exemplo.com/', 'http://usuario:senha@localhost/', 'ftp://localhost/', 'http://[::2]/', 'http://0.0.0.0/'].filter((u) => enderecoLocal(u)), [], 'e o que só parece deste computador não abre');
eq(['https://exemplo.com/', 'http://127.0.0.2:5173/', 'http://localhost.exemplo.com/', 'http://localhost@exemplo.com/', 'http://192.168.0.10:5173/', 'file:///etc/passwd', 'javascript:alert(1)'].filter((u) => enderecoLocal(u)), [], 'endereço de fora não abre no editor');

/* ---------- "Onde isso vale": o número do projeto só aparece quando dá para afirmar ---------- */
{ const tela = (como) => `${como}\nexport function Tela() {\n  return (\n    <main>\n      <Cartao />\n      <Cartao />\n    </main>\n  );\n}\n`, cartao = (como) => `${como} function Cartao() {\n  return (\n    <div style={{ paddingLeft: 8 }}>Cartão</div>\n  );\n}\n`;
  const frase = async (arquivos) => { const m = mundo(arquivos, { arquivo: 'src/Cartao.jsx' }); await m.abrir(); await m.escolher('Cartão'); await pausa(200); return m.s.vista().onde?.frase; };
  eq(await frase({ 'src/Cartao.jsx': cartao('export'), 'src/Tela.jsx': tela("import { Cartao } from './Cartao';") }), 'Muda os 2 lugares que usam Cartao', 'componente importado pelo nome: a frase diz quantos lugares');
  eq(await frase({ 'src/Cartao.jsx': cartao('export default'), 'src/Tela.jsx': tela("import Cartao from './Cartao';") }), 'Muda todo lugar que usa Cartao', 'componente que sai por padrão pode ter outro nome em outro arquivo: a frase não diz número');
  eq(await frase({ 'src/Cartao.jsx': cartao('export'), 'src/Tela.jsx': tela("import { Cartao } from './Cartao';"), 'src/outra/Cartao.jsx': cartao('export'), 'src/Outra.jsx': tela("import { Cartao } from './outra/Cartao';") }), 'Muda todo lugar que usa Cartao', 'dois componentes com o mesmo nome: a frase não soma os lugares de um no outro');
  eq(await frase({ 'src/Cartao.jsx': cartao('export default') }), 'Muda só este', 'componente de uma tela só, sem outro lugar que o use: a frase continua simples');
}

/* ---------- onde o trama pode escrever ---------- */
// no Windows e no Mac a caixa da letra não conta, e a barra do Windows é barra: "Node_Modules" é a node_modules
eq(['src/App.tsx', 'src/telas/Inicio.jsx', 'index.html', 'app/page.tsx', 'packages/loja/src/a.css'].filter((a) => !podeEscrever(a)), [], 'código do projeto: pode');
eq(['node_modules/x/a.jsx', 'Node_Modules/x/a.jsx', 'NODE_MODULES/x/a.jsx', '.GIT/hooks/a.js', 'Dist/index.html', 'DIST/index.html', 'Build/index.html', 'dist\\index.html', 'src\\..\\node_modules\\x\\a.jsx', 'node_modules\\x\\a.jsx', '..\\fora\\a.tsx', 'src/../node_modules/x/a.jsx', './node_modules/x/a.jsx', '/etc/passwd', 'C:\\x\\a.tsx', 'a.min.js', 'A.MIN.JS', '.Next/server/a.js', 'node_modules./x/a.js', '.git /config', '.git::$INDEX_ALLOCATION/config', 'src/a.tsx:fluxo', ''].filter((a) => podeEscrever(a)), [], 'biblioteca, pasta gerada e caminho para fora: não pode, com qualquer caixa de letra e qualquer barra');
eq([dentroDa('/p/loja', '/p/loja/src/App.tsx'), dentroDa('/p/loja', '/p/loja/../outra/src/App.tsx'), dentroDa('/p/loja', '/p/loja/src/../../outra/a.tsx'), dentroDa('/p/loja', '/p/lojas/a.tsx'), dentroDa('C:\\p\\loja', 'c:/P/LOJA/src/./a.jsx'), dentroDa('/p/loja', '/p/loja/src/../a.tsx')], ['src/App.tsx', '', '', '', 'src/a.jsx', 'a.tsx'], 'o caminho dentro da pasta não sai dela com ".."');
{ const { pastaProibida: pp } = createRequire(import.meta.url)('../electron/projeto.cjs');
  eq(['src/a.tsx', 'app/page.tsx', 'minha.git/a.js', 'node_modules_meus/a.js', 'src/gitignore.ts'].filter((a) => pp(a)), [], 'a ponte de gravar: código do projeto passa');
  eq(['.git/config', '.GIT/config', '.Git\\hooks\\a', 'node_modules/x/a.js', 'Node_Modules/x/a.js', 'pacotes/ui/NODE_MODULES/a.js', '.git./config', '.git /config', '.git::$INDEX_ALLOCATION/config', 'node_modules.../a.js'].filter((a) => !pp(a)), [], 'a ponte de gravar: .git e node_modules não passam, escritos de qualquer jeito'); }

{ // a ponte de gravar numa pasta de verdade: atalho para a biblioteca, atalho para fora, atalho quebrado e pasta nova
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { inside } = createRequire(import.meta.url)('../electron/projeto.cjs');
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-ponte-')), base = path.join(raiz, 'loja'), fora = path.join(raiz, 'fora');
  for (const d of ['src', '.git', 'node_modules/x']) fs.mkdirSync(path.join(base, d), { recursive: true }); fs.mkdirSync(fora);
  fs.writeFileSync(path.join(base, 'src/a.tsx'), 'x'); fs.writeFileSync(path.join(base, 'node_modules/x/a.js'), 'x');
  const tenta = (f, write = true) => { try { inside(base, f, { write }); return 'passa'; } catch (e) { return /fora do projeto/.test(e.message) ? 'fora' : /não escreve/.test(e.message) ? 'proibida' : `erro: ${e.message}`; } };
  eq([tenta('src/a.tsx'), tenta('src/novo.tsx'), tenta('nova/pasta/a.txt'), tenta('node_modules/x/a.js', false)], ['passa', 'passa', 'passa', 'passa'], 'na pasta de verdade: código, arquivo novo e pasta nova passam, e ler a biblioteca também');
  eq([tenta('.git/config'), tenta('.GIT/config'), tenta('node_modules/x/a.js'), tenta('Node_Modules/x/novo.js'), tenta('../fora/a.txt'), tenta(path.join(fora, 'a.txt'))], ['proibida', 'proibida', 'proibida', 'proibida', 'fora', 'fora'], 'na pasta de verdade: .git, node_modules e fora da pasta não passam');
  // atalho de pasta ("junction" no Windows, que não pede permissão); atalho de arquivo pode pedir, então é à parte
  let pastas = true; try { fs.symlinkSync(path.join(base, 'node_modules/x'), path.join(base, 'atalho'), 'junction'); fs.symlinkSync(fora, path.join(base, 'saida'), 'junction'); } catch { pastas = false; }
  if (pastas) eq([tenta('atalho/a.js'), tenta('atalho/novo.js'), tenta('saida/a.txt'), tenta('saida/nova/pasta/a.txt'), tenta('atalho/a.js', false)], ['proibida', 'proibida', 'fora', 'fora', 'passa'], 'atalho para dentro da biblioteca e atalho para fora da pasta não passam, nem com pasta nova no fim');
  else console.log('  (este computador não deixou criar atalho de pasta: conferência pulada)');
  let arquivo = true; try { fs.symlinkSync(path.join(fora, 'nao-existe.txt'), path.join(base, 'quebrado.txt'), 'file'); } catch { arquivo = false; }
  if (arquivo) eq([tenta('quebrado.txt'), tenta('quebrado.txt', false)], ['fora', 'fora'], 'atalho quebrado, que criaria um arquivo fora da pasta, não passa');
  else console.log('  (este computador não deixou criar atalho de arquivo: conferência pulada)');
  fs.rmSync(raiz, { recursive: true, force: true });
}

/* ---------- a porta do projeto já tem dono? ---------- */
// No Windows, quem roda em "localhost" costuma atender só no ::1. Escutar no 127.0.0.1 dá certo com a porta ocupada:
// por isso a regra também tenta entrar na porta, pelos dois endereços deste computador.
{ const net = await import('node:net'), { portaLivre } = createRequire(import.meta.url)('../electron/rodar.cjs');
  const sobe = (em) => new Promise((r) => { const s = net.createServer(); s.once('error', () => r(null)); s.listen(0, em, () => r(s)); }), desce = (s) => new Promise((r) => s.close(r));
  const escuta = (porta, em) => new Promise((r) => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(porta, em, () => s.close(() => r(true))); });
  const a = await sobe('127.0.0.1'), pa = a.address().port; eq(await portaLivre(pa), false, 'porta com alguém no 127.0.0.1: ocupada'); await desce(a); eq(await portaLivre(pa), true, 'porta sem ninguém: livre'); eq(await portaLivre(0), true, 'projeto sem porta: nada a conferir');
  const b = await sobe('::1');
  if (b) { const pb = b.address().port, cabe = await escuta(pb, '127.0.0.1'); eq(await portaLivre(pb), false, `porta com alguém só no ::1: ocupada${cabe ? ' (e escutar no 127.0.0.1 dava certo)' : ''}`); await desce(b); eq(await portaLivre(pb), true, 'e livre de novo quando ele sai'); }
  else console.log('  (este computador não tem o endereço ::1: conferência pulada)'); }

/* ---------- o teclado que o trama vê dentro da página ---------- */
{ const { atalhoDeTelas: at } = createRequire(import.meta.url)('../electron/browser.cjs'), k = (key, m = {}) => ({ type: 'keyDown', key, control: true, ...m });
  eq([at(k('s')), at(k('S')), at(k('z')), at(k('Z', { shift: true })), at(k('y')), at(k('s', { control: false, meta: true }))], ['salvar', 'salvar', 'desfazer', 'refazer', 'refazer', 'salvar'], 'Ctrl+S, Ctrl+Z, Ctrl+Shift+Z e Ctrl+Y (ou Cmd) são os atalhos');
  eq([at(k('s', { control: false })), at(k('s', { alt: true })), at(k('s', { type: 'keyUp' })), at(k('a')), at(null), at({}), at(k('s', { shift: true }))], ['', '', '', '', '', '', ''], 'tecla solta, com Alt, ao soltar ou outra letra: nada'); }

console.log(erros.length ? `\ntelas-revisao: ${erros.length} de ${n} falharam` : `\ntelas-revisao: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
