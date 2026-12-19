// Regras do estoque na cena (0.26). Roda sem navegador.
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) { try { return n(s + '.ts', c); } catch { return n(s + '.tsx', c); } } throw e; } } });
const { nivelEstoque, temEstoque, sceneFromSpec, sceneToSpec, normScene } = await import('../src/data/scene.ts');
const { valorDaFonte, comEstoque, textoEstoque, fontesDaCena } = await import('../src/data/estoque.ts');
let ok = 0; const erros = []; const t = (n, c) => { if (c) ok++; else erros.push(n); };

t('sem quantidade não é estoque', nivelEstoque({ t: 'palete' }) === null && !temEstoque({ t: 'palete' }));
t('peça que não é de estoque', nivelEstoque({ t: 'van', qtd: 5 }) === null);
let n = nivelEstoque({ t: 'palete', qtd: 8, cap: 16 });
t('metade do palete', n.desenhadas === 8 && n.frac === 0.5 && !n.baixo);
n = nivelEstoque({ t: 'palete', qtd: 500, cap: 1000 });
t('quantidade grande cabe no desenho', n.desenhadas === 8 && n.max === 16);
t('acima da capacidade não passa do cheio', nivelEstoque({ t: 'palete', qtd: 99, cap: 16 }).desenhadas === 16);
t('zero desenha nada', nivelEstoque({ t: 'caixas', qtd: 0, cap: 10 }).desenhadas === 0);
t('pouco ainda mostra uma', nivelEstoque({ t: 'caixas', qtd: 1, cap: 1000 }).desenhadas === 1);
t('negativo vira zero', nivelEstoque({ t: 'caixas', qtd: -4 }).qtd === 0);
t('sem capacidade, a capacidade é o que cabe', nivelEstoque({ t: 'palete', qtd: 4 }).cap === 16);
t('ponto de reposição', nivelEstoque({ t: 'palete', qtd: 3, cap: 16, min: 3 }).baixo && !nivelEstoque({ t: 'palete', qtd: 4, cap: 16, min: 3 }).baixo);
t('estante: vagas pelos níveis', nivelEstoque({ t: 'estante', qtd: 10, cap: 10, n: 5 }).max === 20 && nivelEstoque({ t: 'estante', qtd: 5, cap: 10, n: 2 }).desenhadas === 4);
t('texto', textoEstoque({ t: 'palete', qtd: 3, cap: 16, min: 5 }) === '3 de 16 caixas · repor' && textoEstoque({ t: 'caixas', qtd: 2.5 }) === '2,5 caixas');

// fontes do quadro
const tabela = { id: 'tb', type: 'dev', data: { kind: 'notion', nt: { title: 'Estoque', props: [{ name: 'Produto', type: 'title' }, { name: 'Saldo', type: 'number' }, { name: 'Local', type: 'select' }],
  rows: [{ cells: { Produto: 'Parafuso', Saldo: '120', Local: 'A' } }, { cells: { Produto: 'Porca', Saldo: '1.250', Local: 'A' } }, { cells: { Produto: 'Arruela', Saldo: 'x', Local: 'B' } }] } } };
const lista = { id: 'ck', type: 'checklist', data: { title: 'Pedidos', items: [{ t: 'a', done: true }, { t: 'b', done: false }] } };
const nodes = [tabela, lista];
t('contar linhas', valorDaFonte(nodes, { conta: 'tb', modo: 'contar' }) === 3 && valorDaFonte(nodes, { conta: 'ck', modo: 'contar' }) === 2);
t('somar coluna (milhar com ponto, texto ignorado)', valorDaFonte(nodes, { conta: 'tb', modo: 'somar', campo: 'Saldo' }) === 1370);
t('valor de uma linha', valorDaFonte(nodes, { conta: 'tb', modo: 'linha', campo: 'Saldo', linha: 'Parafuso' }) === 120);
t('linha que não existe', valorDaFonte(nodes, { conta: 'tb', modo: 'linha', campo: 'Saldo', linha: 'Prego' }) === null);
t('valor que não é número', valorDaFonte(nodes, { conta: 'tb', modo: 'linha', campo: 'Saldo', linha: 'Arruela' }) === null);
t('fonte apagada', valorDaFonte(nodes, { conta: 'sumiu', modo: 'contar' }) === null);
t('checklist não tem coluna para somar', valorDaFonte(nodes, { conta: 'ck', modo: 'somar' }) === null);

const cena = { items: [
  { id: 'a', t: 'palete', x: 0, z: 0, fonte: { conta: 'tb', modo: 'linha', campo: 'Saldo', linha: 'Parafuso' }, cap: 200, min: 150 },
  { id: 'b', t: 'caixas', x: 0, z: 0, qtd: 5, sub: 'Corredor 2' },
  { id: 'c', t: 'estante', x: 0, z: 0, fonte: { conta: 'sumiu', modo: 'contar' }, qtd: 9 },
  { id: 'd', t: 'van', x: 0, z: 0, qtd: 5 },
  { id: 'e', t: 'palete', x: 0, z: 0 },
] };
const r = comEstoque(cena, nodes);
t('quantidade vem da fonte', r.items[0].qtd === 120 && r.items[0].sub === '120 de 200 caixas · repor' && r.items[0].hi === true && r.items[0].label === 'Repor');
t('número digitado com detalhe', r.items[1].sub === 'Corredor 2 · 5 caixas' && !r.items[1].hi);
t('fonte que sumiu não inventa número', r.items[2].qtd === undefined && /sem dados/.test(r.items[2].sub));
t('peças sem estoque ficam iguais', r.items[3] === cena.items[3] && r.items[4] === cena.items[4]);
t('a cena original não muda', cena.items[0].qtd === undefined && cena.items[1].sub === 'Corredor 2');
t('cena sem estoque volta a mesma', comEstoque({ items: [cena.items[4]] }, nodes).items[0] === cena.items[4]);
t('fontes da cena', JSON.stringify(fontesDaCena(cena)) === '["tb","sumiu"]');
// a quantidade muda quando o dado muda
tabela.data.nt.rows[0].cells.Saldo = '180';
t('dado novo, cena nova', comEstoque(cena, nodes).items[0].qtd === 180 && !comEstoque(cena, nodes).items[0].hi);

// IA: ida e volta
const s = normScene(sceneFromSpec({ pecas: [{ peca: 'palete', quantidade: 6, capacidade: 16, repor_abaixo_de: 4 }] }));
t('IA cria com estoque', s.items[0].qtd === 6 && s.items[0].cap === 16 && s.items[0].min === 4);
const volta = sceneToSpec(s).pecas[0];
t('IA lê o estoque', volta.quantidade === 6 && volta.capacidade === 16 && volta.repor_abaixo_de === 4);

if (erros.length) { console.error('estoque-0.26 FALHOU:', erros); process.exit(1); }
console.log(`estoque-0.26: ${ok} verificações ok`);
