// Pelúcia dos novelos (0.41): do avatar para o pelo, só contas. As 13 cores (raiz, meio e ponta), a altura do pelo,
// quanto cada tamanho se mexe (tabela do kit do app), a cor dos objetos e do bico, e o novelo antigo que abre igual.
// Uso: node tests/pelucia-dados-0.41.mjs
import { readFileSync } from 'node:fs';
import { ACESSORIOS, normAvatar, PELO_COR, PELOS, TEXTURAS, TOPETES } from '../src/data/novelos.ts';
import { alturaDoPelo, camadasDe, corDoObjeto, hexCss, movimentoDe, TONS, tonsClaros, tonsDoBico, tonsSobrancelha } from '../src/data/peloNovelo.ts';

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const luz = (c) => { const [r, g, b] = rgb(c); return 0.299 * r + 0.587 * g + 0.114 * b; };
const longe = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));

// 1) Cores: raiz bem mais escura, ponta mais clara, e o meio é a cor que a pessoa escolheu.
ok(Object.keys(TONS).length === 13 && PELOS.every((p) => TONS[p]), 'faltou cor de pelo');
for (const p of PELOS) {
  const [raiz, meio, ponta] = TONS[p], escolhida = parseInt(PELO_COR[p].hex.slice(1), 16);
  ok(luz(raiz) < luz(meio) * 0.7 && luz(meio) < luz(ponta), `${p}: raiz, meio e ponta fora de ordem`);
  ok(longe(meio, escolhida) < 40, `${p}: o pelo (${hexCss(meio)}) não parece a cor do botão (${PELO_COR[p].hex})`);
  ok(Math.abs(luz(tonsSobrancelha(p)[1]) - luz(meio)) > 25, `${p}: a sobrancelha some no pelo`);
  ok(p === 'creme' ? longe(tonsClaros(p)[1], meio) > 20 : luz(tonsClaros(p)[1]) > luz(meio), `${p}: a sola do pé não se separa do pelo`);
}

// 2) Altura: curto, médio e peludão, sempre crescendo. Na pelúcia, os números do kit.
for (const t of TEXTURAS) { const h = [1, 2, 3].map((comprimento) => alturaDoPelo({ textura: t, comprimento })); ok(h[0] < h[1] && h[1] < h[2], `${t}: a altura não cresce (${h})`); }
ok([1, 2, 3].map((c) => alturaDoPelo({ textura: 'pelucia', comprimento: c })).join() === '0.11,0.15,0.19', 'altura da pelúcia fora do kit');

// 3) Movimento e camadas por lugar: editor 220, criar 120 a 190, Novelos 76 e 88, card 58, listas 20 a 48.
for (const t of [220, 190, 150, 120, 88, 76]) ok(movimentoDe(t) === 'completo', `${t}px devia se mexer por completo`);
ok(movimentoDe(58) === 'leve', 'o card do quadro se mexe de leve');
for (const t of [48, 40, 36, 34, 30, 28, 24, 20]) ok(movimentoDe(t) === 'parado', `${t}px devia ficar parado`);
ok(movimentoDe(220, true) === 'parado', 'quieto é sempre parado');
const camadas = [220, 150, 88, 58, 30].map(camadasDe);
ok(camadas.every((n, i) => !i || n <= camadas[i - 1]) && camadas[2] < camadas[0], `camadas não caem com o tamanho (${camadas})`);

// 4) Objeto e bico nunca somem no pelo.
for (const p of PELOS) {
  for (const acessorio of ACESSORIOS.filter((x) => !['nenhum', 'oculos', 'cracha'].includes(x))) ok(longe(corDoObjeto({ acessorio, pelo: p }), TONS[p][1]) > 50, `${acessorio} some no pelo ${p}`);
  ok(longe(tonsDoBico(p).cima[1], TONS[p][1]) > 40, `o bico some no pelo ${p}`);
}

// 5) Novelo guardado antes: abre com a mesma cor, bicho, forma e objeto. O topete continua no arquivo e não muda nada.
const antigo = { pelo: 'verde', comprimento: 3, olhos: 'sono', acessorio: 'bone', topete: 'arrepiado', bochecha: true, bicho: 'urso', forma: 'pera', textura: 'cacheado', sobrancelha: 'brava', barriga: true };
ok(JSON.stringify(normAvatar(antigo)) === JSON.stringify(antigo), 'o novelo antigo mudou ao abrir');
ok(TOPETES.includes(normAvatar({ pelo: 'azul' }).topete), 'novelo sem topete não abre');
for (const topete of TOPETES) ok(alturaDoPelo(normAvatar({ ...antigo, topete })) === alturaDoPelo(antigo), 'o topete não pode mudar o pelo');
ok(!/Topete/.test(readFileSync(new URL('../src/components/NoveloUI.tsx', import.meta.url), 'utf8')), 'o editor não oferece mais o topete');

if (falhas) { console.log(`pelucia-dados: ${falhas} falha(s)`); process.exit(1); }
console.log('pelucia-dados: sem erros');
