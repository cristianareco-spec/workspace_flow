// 0.40: gravação adiada. Muitas mudanças seguidas viram uma gravação só; nada se perde ao fechar.
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
const { gravacaoAdiada } = await import('../src/data/gravacao.ts');
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const gravados = [];
const base = { getItem: () => null, setItem: (n, v) => { gravados.push(JSON.parse(JSON.stringify(v))); }, removeItem: () => {} };
const ja = [];
const s = gravacaoAdiada(base, (json) => ja.push(JSON.parse(json)), 50);
for (let i = 0; i < 100; i++) s.setItem('k', { state: { n: i }, version: 2 });
ok(gravados.length === 0, 'gravou antes da espera');
await new Promise((r) => setTimeout(r, 120));
ok(gravados.length === 1 && gravados[0].state.n === 99, '100 mudanças deviam virar 1 gravação com a última: ' + JSON.stringify(gravados));
// fechar a janela grava na hora, pelo caminho que espera o arquivo
s.setItem('k', { state: { n: 'fechando' }, version: 2 });
window.dispatchEvent(new Event('beforeunload'));
ok(ja.length === 1 && ja[0].state.n === 'fechando', 'fechar não gravou na hora');
await new Promise((r) => setTimeout(r, 120));
ok(gravados.length === 1, 'gravou de novo depois de já ter gravado ao fechar');
// trocar de aba também grava
s.setItem('k', { state: { n: 'aba' }, version: 2 });
document.visibilityState = 'hidden'; document.dispatchEvent(new Event('visibilitychange'));
ok(gravados.length === 2 && gravados[1].state.n === 'aba', 'esconder a janela não gravou');
console.log(falhas ? `gravacao-adiada: ${falhas} falha(s)` : 'gravacao-adiada: sem erros');
process.exit(falhas ? 1 : 0);
