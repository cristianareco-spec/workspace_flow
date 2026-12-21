// Gráficos do Trama: escala, marcas do eixo, caminhos e fatias (src/data/graficos.ts). Uso: node tests/graficos-dados.mjs
import { escala, passoBonito, marcas, numeroCurto, pontosDaSerie, caminhoLinha, caminhoArea, maisPerto, barras, fatias, caminhoArco, fracao, rotulosVisiveis } from '../src/data/graficos.ts';

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const perto = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// 1) escala
const s = escala(0, 100, 200, 0);
ok(s(0) === 200 && s(100) === 0 && s(50) === 100, 'escala invertida (y do SVG)');
ok(escala(5, 5, 0, 10)(5) === 5, 'domínio sem largura cai no meio');

// 2) passo e marcas bonitas
ok(passoBonito(100, 4) === 25, 'passo 25 para 0–100: ' + passoBonito(100, 4));
ok(passoBonito(7, 4) === 2, 'passo 2 para 0–7: ' + passoBonito(7, 4));
ok(passoBonito(0) === 1 && passoBonito(NaN) === 1, 'passo de segurança');
ok(marcas(3, 97).join() === '0,25,50,75,100', 'marcas 0–100: ' + marcas(3, 97).join());
ok(marcas(12, 22, 4, false).join() === '10,12.5,15,17.5,20,22.5', 'sem zero: ' + marcas(12, 22, 4, false).join());
ok(marcas(-30, 40).join() === '-40,-20,0,20,40', 'negativos: ' + marcas(-30, 40).join());
ok(marcas(0, 0).join() === '0,0.25,0.5,0.75,1', 'tudo zero vira 0–1: ' + marcas(0, 0).join());
ok(marcas(5, 5)[0] === 0 && marcas(5, 5).at(-1) >= 5, 'valor único começa no zero');
ok(marcas(0.1, 0.33).every((v) => String(v).length < 8), 'sem lixo de ponto flutuante: ' + marcas(0.1, 0.33).join());
const mm = marcas(1234, 98765);
ok(mm[0] <= 1234 && mm.at(-1) >= 98765 && mm.length <= 7, 'marcas cobrem os dados: ' + mm.join());

// 3) número curto
ok(numeroCurto(950) === '950', '950');
ok(numeroCurto(12500) === '12,5 mil', 'mil: ' + numeroCurto(12500));
ok(numeroCurto(3400000) === '3,4 mi', 'mi: ' + numeroCurto(3400000));
ok(numeroCurto(2.345) === '2,3', 'decimal: ' + numeroCurto(2.345));
ok(numeroCurto(NaN) === '', 'NaN vira vazio');

// 4) pontos e caminhos
const p = pontosDaSerie([0, 10, 5], 100, escala(0, 10, 50, 0));
ok(p[0].x === 0 && p[2].x === 100 && p[1].y === 0 && p[0].y === 50, 'pontos da série');
ok(pontosDaSerie([7], 80, () => 1)[0].x === 40, 'ponto único no meio');
const d = caminhoLinha(p);
ok(/^M0 50 C/.test(d) && (d.match(/C/g) || []).length === 2, 'linha suave com 2 curvas: ' + d);
ok(caminhoLinha(p, false) === 'M0 50 L50 0 L100 25', 'linha reta: ' + caminhoLinha(p, false));
ok(caminhoLinha([]) === '' && caminhoLinha([{ x: 1, y: 2 }]) === 'M1 2', 'linha vazia e de um ponto');
// monotônica: no topo (10) a curva não passa do valor — tangente zero no pico
ok(d.split(/[ MCL]+/).filter(Boolean).every((n, i) => i % 2 === 0 || Number(n) >= 0), 'pico sem passar do valor: ' + d);
const a = caminhoArea(p, 50);
ok(a.endsWith('L100 50 L0 50 Z'), 'área fecha na base: ' + a);
ok(caminhoArea([{ x: 0, y: 0 }], 10) === '', 'área precisa de 2 pontos');
ok(maisPerto(p, 60) === 1 && maisPerto(p, 99) === 2 && maisPerto([], 3) === -1, 'ponto mais perto');

// 5) barras
const b = barras(4, 200, 0.5);
ok(b.length === 4 && b[0].w === 25 && b[0].x === 12.5 && b[3].x === 162.5, 'barras com folga: ' + JSON.stringify(b));
ok(barras(0, 100).length === 0 && barras(3, 0).length === 0, 'sem barras');

// 6) rosca
const f = fatias([1, 1, 2]);
ok(f.length === 3 && perto(f[2].parte, 0.5), 'partes da rosca');
ok(perto(f[0].a0, -Math.PI / 2) && perto(f[2].a1, Math.PI * 1.5), 'começa no topo e fecha a volta');
ok(fatias([0, 0]).length === 0, 'sem total não tem fatia');
ok(fatias([3, -2])[1].valor === 0, 'negativo conta zero');
const fv = fatias([1, 1], 0.1);
ok(perto(fv[0].a1 - fv[0].a0, Math.PI - 0.1), 'vão entre fatias');
const arco = caminhoArco(50, 50, 30, 40, -Math.PI / 2, 0);
ok(/^M50 10 A40 40 0 0 1 90 50 L80 50 A30 30 0 0 0 50 20 Z$/.test(arco), 'arco de 90°: ' + arco);
ok((caminhoArco(50, 50, 30, 40, 0, Math.PI * 2).match(/M/g) || []).length === 2, 'círculo inteiro em duas metades');
ok(caminhoArco(0, 0, 1, 2, 1, 1) === '', 'arco vazio');

// 7) radial
ok(fracao(50) === 0.5 && fracao(150) === 1 && fracao(-3) === 0 && fracao(5, 5, 5) === 0, 'fração presa');

// 8) rótulos do eixo
ok(rotulosVisiveis(5, 8).join() === '0,1,2,3,4', 'todos cabem');
const rv = rotulosVisiveis(30, 6);
ok(rv[0] === 0 && rv.at(-1) === 29 && rv.length === 6, 'espaçados com primeiro e último: ' + rv.join());
ok(rotulosVisiveis(0, 4).length === 0, 'sem rótulos');

console.log(falhas ? `graficos-dados: ${falhas} falha(s)` : 'graficos-dados: sem falhas');
process.exit(falhas ? 1 : 0);
