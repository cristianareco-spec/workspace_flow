// 0.40: modo leve e conversas que dormem (regras puras).
import { modoLeveLigado, limiteAcordadas, quemFicaAcordada, memoriaAlta, OCIOSA_MS } from '../src/data/leveza.ts';
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
ok(modoLeveLigado('auto', 4) && modoLeveLigado('auto', 2) && !modoLeveLigado('auto', 8), 'modo leve automático em 4 GB ou menos');
ok(!modoLeveLigado('auto', undefined), 'sem saber a memória, não liga sozinho');
ok(modoLeveLigado('sempre', 16) && !modoLeveLigado('nunca', 2), 'a escolha da pessoa vale');
ok(limiteAcordadas(false) === 4 && limiteAcordadas(true) === 2 && limiteAcordadas(false, true) === 1, 'limites');
const agora = 1e9;
const usadoEm = { whatsapp: agora - 1000, telegram: agora - 2000, slack: agora - OCIOSA_MS - 1, discord: agora - 5000, teams: agora - 3000 };
// a aberta na tela fica sempre
let r = quemFicaAcordada({ abertas: ['whatsapp', 'telegram', 'slack', 'discord', 'teams'], usadoEm, comAviso: new Set(), ativa: 'slack', agora, limite: 2 });
ok(r.includes('slack') && r.length === 2, 'a conversa na tela fica: ' + r);
ok(r.includes('whatsapp'), 'a mais recente fica: ' + r);
// parada há mais de 10 min e sem aviso dorme, mesmo cabendo
r = quemFicaAcordada({ abertas: ['whatsapp', 'slack'], usadoEm, comAviso: new Set(), ativa: null, agora, limite: 4 });
ok(r.join() === 'whatsapp', 'ociosa sem aviso devia dormir: ' + r);
// com aviso ligado fica acordada, mesmo parada, e passa na frente
r = quemFicaAcordada({ abertas: ['whatsapp', 'telegram', 'slack'], usadoEm, comAviso: new Set(['slack']), ativa: null, agora, limite: 2 });
ok(r.includes('slack') && r.includes('whatsapp') && !r.includes('telegram'), 'quem dá aviso passa na frente: ' + r);
// quem dá aviso nunca dorme (dormindo, o aviso não chegaria), mesmo acima do limite
r = quemFicaAcordada({ abertas: ['whatsapp', 'telegram'], usadoEm, comAviso: new Set(['whatsapp', 'telegram']), ativa: null, agora, limite: limiteAcordadas(false, true) });
ok(r.length === 2, 'com aviso ficam acordadas: ' + r);
// memória alta: das sem aviso, só uma
const recente = { whatsapp: agora - 1000, telegram: agora - 2000, slack: agora - 3000 };
r = quemFicaAcordada({ abertas: ['whatsapp', 'telegram', 'slack'], usadoEm: recente, comAviso: new Set(), ativa: null, agora, limite: limiteAcordadas(false, true) });
ok(r.join() === 'whatsapp', 'memória alta deixa uma acordada: ' + r);
ok(memoriaAlta(1600, 4096) && !memoriaAlta(800, 4096) && !memoriaAlta(1600, 16384) && memoriaAlta(4200, 16384), 'limite de memória');
console.log(falhas ? `leveza: ${falhas} falha(s)` : 'leveza: sem erros');
process.exit(falhas ? 1 : 0);
