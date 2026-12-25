// O leitor de tela (electron/page-reader.cjs): o nome de um campo nunca é o que a pessoa escreveu nele. Vale para o Debug, para
// o Mapa do sistema e para as explicações, que usam o mesmo leitor. Roda numa página de verdade, sem o trama em volta.
// Uso: node tests/leitor-pagina-0.44.mjs
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium } = req('playwright'), { readerScript } = req('../electron/page-reader.cjs');
let n = 0; const erros = [], igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`); };
const nav = await chromium.launch(), p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
const ler = async (corpo, o = { mapa: true, limite: 160 }) => { await p.setContent(`<!doctype html><title>Teste</title><body>${corpo}`); return p.evaluate(readerScript(o)); };
const nomes = async (corpo) => (await ler(corpo)).itens.map((i) => i.rotulo);

/* ---------- o que a pessoa pôs no campo não é o nome dele ---------- */
const SEGREDO = [
  ['<input type="password" name="smtp_senha" value="S3nh@F0rte">', 'smtp_senha'],
  ['<input name="ctl00$corpo$txtNome" value="Maria Aparecida">', 'txtNome'],
  ['<input name="cliente[endereco][cidade]" value="Recife">', 'cidade'],
  ['<input name="cliente.cpf" value="111.444.777-35">', 'cpf'],
  ['<textarea name="obs">Paciente com diabetes</textarea>', 'obs'],
  ['<select name="cliente"><option>Marta Reis</option><option selected>Davi Lopes</option></select>', 'cliente'],
  ['<input type="checkbox" name="ativo" value="contrato-991">', 'ativo'],
  ['<input title="Busca" value="Ana">', 'Busca'],
  ['<input type="date" name="nascimento" value="1990-02-03">', 'nascimento'],
  ['<div contenteditable="true" title="Anotação">Contrato de Joana Prado</div>', 'Anotação'],
  ['<div role="textbox" aria-placeholder="Escreva aqui">Joana Prado</div>', 'Escreva aqui'],
  ['<button role="combobox" title="Responsável">Davi Lopes</button>', 'Responsável'],
  // o rótulo que tem o campo dentro, ou que aponta para ele mesmo (listas do Material)
  ['<label>Responsável <select><option>Marta Reis</option></select></label>', 'Responsável'],
  ['<label for="r">Responsável <select id="r"><option>Marta Reis</option></select></label>', 'Responsável'],
  ['<label>Nota <span role="textbox" contenteditable="true">Joana Prado</span></label>', 'Nota'],
  ['<span id="rot">Dono</span><div role="combobox" id="val" aria-labelledby="rot val" tabindex="0">Marta Reis</div>', 'Dono'],
  ['<div id="caixa">Dono <input id="d" value="Marta Reis"></div><input aria-labelledby="caixa d" value="Marta Reis">', 'Dono'],
];
for (const [corpo, nome] of SEGREDO) { const l = await nomes(corpo); igual(l.includes(nome), true, `o nome vem do rótulo, da dica ou do código: ${corpo.slice(0, 70)} (${JSON.stringify(l)})`); igual(l.filter((x) => /S3nh|Maria|Recife|111\.|diabetes|Marta|Davi|991|Ana|1990|Joana/.test(x)), [], `o que está escrito no campo não sai: ${corpo.slice(0, 70)}`); }
// sem rótulo, sem dica e sem nome no código, o campo fica sem nome: melhor calado do que contando o que a pessoa escreveu
igual(await nomes('<input value="Marta Reis"><textarea>Marta Reis</textarea><div contenteditable="true">Marta Reis</div>'), [], 'campo sem nome nenhum fica de fora');

/* ---------- e o que sempre teve nome continua com ele ---------- */
for (const [corpo, nome] of [
  ['<button>Salvar</button>', 'Salvar'], ['<input type="submit" value="Entrar">', 'Entrar'], ['<input type="button" value="Voltar">', 'Voltar'], ['<input type="image" alt="Buscar" style="width:30px;height:30px">', 'Buscar'],
  ['<label for="c">Cidade</label><input id="c" value="Recife">', 'Cidade'], ['<label>Cidade <input value="Recife"></label>', 'Cidade'], ['<input placeholder="Buscar cliente" value="Ana">', 'Buscar cliente'], ['<input aria-label="CPF" value="1">', 'CPF'],
  ['<fieldset><legend>Período</legend><input value="1"></fieldset>', 'Período'], ['<a href="https://x.test/a">Pedidos</a>', 'Pedidos'], ['<button title="Fechar"><svg width="9" height="9"></svg></button>', 'Fechar'], ['<span id="t">Total</span><button aria-labelledby="t">x</button>', 'Total'],
]) igual((await nomes(corpo)).includes(nome), true, `${nome}: ${corpo.slice(0, 60)}`);

/* ---------- as outras perguntas do leitor ---------- */
{ const o = { alvos: ['x'] }; await p.setContent('<body><div id="e" contenteditable="true" tabindex="0">Joana Prado</div>'); await p.focus('#e'); igual((await p.evaluate(readerScript(o))).foco, '', 'o campo em foco não conta o que tem dentro');
  await p.setContent('<body><input id="e" name="mae" value="Joana Prado">'); await p.focus('#e'); igual((await p.evaluate(readerScript(o))).foco, 'mae', 'e diz o nome dele'); }
{ await p.setContent('<body style="margin:0"><textarea style="width:300px;height:100px" name="obs">Joana Prado</textarea>'); igual((await p.evaluate(readerScript({ ponto: { x: 20, y: 20 } }))).rotulo, 'obs', 'nem o campo debaixo do ponteiro'); }
{ const l = await ler('<label>Cidade <input value="Recife"></label>', {}); igual(l.itens.map((i) => [i.rotulo, i.valor]), [['Cidade', 'Recife']], 'fora do Debug o valor vai no lugar dele, e não no nome'); }
await nav.close();
if (erros.length) { console.error(`leitor-pagina: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}`); process.exit(1); }
console.log(`leitor-pagina: ${n} conferências, tudo certo`);
