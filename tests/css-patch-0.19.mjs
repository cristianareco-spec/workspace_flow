// Edição visual → código (0.19): o remendo de CSS troca só o que precisa, sem bagunçar o arquivo.
// Uso: node tests/css-patch-0.19.mjs   (Node 22.18+ lê o .ts direto)
import { findRule, patchCss } from '../src/data/cssPatch.ts';
const r = {};
const a = `.btn { height: 34px; padding: 0 12px; color: #111; }\n/* .btn { fake } */\n.card,\n.painel > .item {\n  padding: 8px;\n  background: #fff\n}\n@media (max-width: 480px) {\n  .btn { height: 40px; }\n}\n`;
let t = patchCss(a, '.btn', { padding: '0 20px', 'border-radius': '12px' });
r.trocaEAcrescenta = t.startsWith('.btn { height: 34px; padding: 0 20px; color: #111; border-radius: 12px; }') && t.includes('/* .btn { fake } */');
r.restoIntacto = t.slice(t.indexOf('/*')) === a.slice(a.indexOf('/*'));
t = patchCss(a, '.card, .painel>.item', { background: '#000', gap: '4px' });
r.variasLinhas = t.includes('  padding: 8px;\n  background: #000;\n  gap: 4px;\n}');
t = patchCss(a, '.btn', { height: '48px' }, '@media (max-width: 480px)');
r.soNoCelular = t.includes('  .btn { height: 48px; }') && t.startsWith('.btn { height: 34px;');
t = patchCss(a, '.novo', { color: 'red' }, '@media (max-width: 480px)');
r.criaNoMedia = /\.btn \{ height: 40px; \}\n {2}\.novo \{ color: red; \}\n\}/.test(t);
t = patchCss(a, '.x', { color: 'red' }, '@media (max-width: 900px)');
r.criaMedia = t.endsWith('@media (max-width: 900px) {\n  .x { color: red; }\n}\n');
t = patchCss(a, '.outro', { margin: '0' });
r.criaRegra = t.endsWith('.outro { margin: 0; }\n');
r.ultimaVence = (() => { const s = '.a { color: red; }\n.a { color: blue; }'; return patchCss(s, '.a', { color: 'green' }) === '.a { color: red; }\n.a { color: green; }'; })();
r.important = patchCss('.a { color: red !important; }', '.a', { color: 'blue' }) === '.a { color: blue !important; }';
r.naoConfundeProp = patchCss('.a { background-color: red; }', '.a', { color: 'blue' }) === '.a { background-color: red; color: blue; }';
r.naoAcha = findRule(a, '.inexistente') === null;
const ok = Object.values(r).every((v) => v === true);
console.log(JSON.stringify({ ok, ...r }));
process.exit(ok ? 0 : 1);
