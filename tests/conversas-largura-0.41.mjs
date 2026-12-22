/** O código de conectar cabe inteiro no painel Conversas. node --experimental-strip-types tests/conversas-largura-0.41.mjs */
import { larguraDoPainel as l, TRILHO } from '../src/data/painelConversas.ts';
const erros = [], igual = (a, b, o) => { if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); }, ok = (v, o) => { if (!v) erros.push(o); };
const base = { escolhida: 440, precisa: 0, janela: 1440, direita: 12 };
igual(l(base), { larg: 440, zoom: 1 }, 'sem código na tela, vale a largura da pessoa');
igual(l({ ...base, precisa: 580 }), { larg: 658, zoom: 1 }, 'o código do WhatsApp cabe inteiro'); igual(l({ ...base, escolhida: 900, precisa: 580 }), { larg: 900, zoom: 1 }, 'painel que já é largo não encolhe');
for (const janela of [1024, 1180, 1440, 1920]) for (const direita of [12, 444]) for (const precisa of [420, 580, 760]) { const r = l({ ...base, janela, direita, precisa }); ok(r.larg <= janela - direita, `${janela}/${direita}: passa da janela (${r.larg})`); ok(r.zoom === 0.6 || (r.larg - TRILHO) / r.zoom >= precisa, `${janela}/${direita}/${precisa}: a página ainda corta (${JSON.stringify(r)})`); }
{ const r = l({ ...base, janela: 1024, direita: 444, precisa: 580 }); ok(r.larg === 568 && r.zoom > 0.8 && r.zoom < 0.9, `com o chat aberto numa janela pequena, a página encolhe um pouco: ${JSON.stringify(r)}`); }
{ const r = l({ ...base, escolhida: 400, precisa: 580, arrastou: true }); ok(r.larg === 400 && r.zoom === 0.6, `a pessoa puxou a borda: o tamanho é o dela, ${JSON.stringify(r)}`); }
console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'conversas-largura: tudo certo'); process.exit(erros.length ? 1 : 0);
