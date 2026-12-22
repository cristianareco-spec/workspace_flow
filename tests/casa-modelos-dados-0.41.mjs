// Casas prontas, mobília e casa descrita (IA) (0.41). Uso: node tests/casa-modelos-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts');
const { MODELOS_CASA, casaDeSpec, specDaCasa, modeloDe } = await import('../src/data/casaModelos.ts');
const { orcar, avisosDaCasa, CUB, SINAPI } = await import('../src/data/casaCusto.ts');
// Régua: o SINAPI (média do país, todos os padrões) é o piso do padrão médio; o CUB médio, o piso do alto. O teto é o maior CUB.
const PISO = { economico: SINAPI.m2.brasil * 0.85, medio: SINAPI.m2.brasil, alto: CUB.medio[0] };
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const cx = (ps) => ({ x0: Math.min(...ps.map((p) => p[0])), y0: Math.min(...ps.map((p) => p[1])), x1: Math.max(...ps.map((p) => p[0])), y1: Math.max(...ps.map((p) => p[1])) });

for (const m of MODELOS_CASA) {
  const c = m.faz(), o = orcar(c), a = C.areasDaCasa(c);
  console.log(m.nome.padEnd(30), a.construida.toFixed(0).padStart(4) + ' m²', ('R$ ' + Math.round(o.total).toLocaleString('pt-BR')).padStart(12), 'R$/m² ' + Math.round(o.m2) + ' eq ' + Math.round(o.m2eq), c.niveis.map((n) => `${n.paredes.length}p ${n.aberturas.length}a ${n.pilares.length}i ${n.moveis.length}m`).join(' | '));
  t(m.nome + ': sem avisos', avisosDaCasa(c).length === 0, avisosDaCasa(c));
  t(m.nome + ': normalizar não muda nada', JSON.stringify(C.normCasa(JSON.parse(JSON.stringify(c)))) === JSON.stringify(c));
  t(m.nome + ': preço por m² plausível', o.m2eq > PISO[c.padrao] && o.m2eq < CUB[c.padrao][1], o.m2eq);
  for (const [ni, n] of c.niveis.entries()) {
    const amb = C.ambientes(n);
    t(`${m.nome} ${n.nome}: todo cômodo tem área`, amb.length === n.comodos.length, [amb.length, n.comodos.length]);
    // móveis dentro de um cômodo, sem bater entre si nem tapar portas
    const ms = n.moveis.filter((q) => !['piscina', 'arvore'].includes(q.tipo)), cs = ms.map((q) => cx(C.caixaGirada(q.p, q.w, q.d, q.rot)));
    t(`${m.nome} ${n.nome}: móveis dentro dos cômodos`, ms.every((q) => amb.some((z) => C.dentroDe(q.p, z.f.poly))));
    t(`${m.nome} ${n.nome}: móveis não se atravessam`, cs.every((p, i) => cs.every((q, k) => k <= i || p.x0 >= q.x1 - 0.03 || p.x1 <= q.x0 + 0.03 || p.y0 >= q.y1 - 0.03 || p.y1 <= q.y0 + 0.03)));
    t(`${m.nome} ${n.nome}: quarto tem cama e banheiro tem vaso`, amb.every((z) => (z.c.uso === 'quarto' ? ms.some((q) => ['cama', 'solteiro'].includes(q.tipo) && C.dentroDe(q.p, z.f.poly)) : z.c.uso === 'banheiro' ? ms.some((q) => q.tipo === 'vaso' && C.dentroDe(q.p, z.f.poly)) : true)), amb.filter((z) => z.c.uso === 'quarto').map((z) => z.c.nome));
    // escada cabe no cômodo e chega num cômodo de cima
    for (const e of n.escadas) { const q = C.caixaDaEscada(e, C.alturaDaEscada(c, ni)); t(`${m.nome}: escada cabe`, q.every(([x, y]) => amb.some((z) => C.dentroDe([x + (e.p[0] - x) * 0.02, y + (e.p[1] - y) * 0.02], z.f.poly))), q); t(`${m.nome}: escada chega em cima sem furar parede`, C.ambientes(c.niveis[ni + 1]).some((z) => q.every(([x, y]) => C.dentroDe([x + (e.p[0] - x) * 0.02, y + (e.p[1] - y) * 0.02], z.f.poly)))); }
  }
}
/* Casa descrita */
{
  const c = casaDeSpec({ titulo: 'Casa da praia', padrao: 'Alto', regiao: 'Nordeste', telhado: 'quatro águas', telha: 'ceramica', comodos: [
    { nome: 'Sala', x_m: 0, y_m: 0, largura_m: 5, fundo_m: 4, integrado: 'Cozinha' }, { nome: 'Cozinha', x_m: 5, y_m: 0, largura_m: 3, fundo_m: 4 }, { nome: 'Quarto', x_m: 0, y_m: 4, largura_m: 4, fundo_m: 3.5 }, { nome: 'Banheiro', x_m: 4, y_m: 4, largura_m: 2, fundo_m: 3.5 }, { nome: 'Varanda', x_m: 0, y_m: -2, largura_m: 8, fundo_m: 2, aberto: ['norte', 'leste', 'oeste'] },
  ], aberturas: [{ comodo: 'Sala', lado: 'norte', tipo: 'porta de correr de vidro', largura_m: 2.4 }] });
  t('título, padrão, região e telhado', c.title === 'Casa da praia' && c.padrao === 'alto' && c.regiao === 'nordeste' && c.niveis[0].telhados[0].tipo === 'quatro');
  t('5 cômodos', C.ambientes(c.niveis[0]).length === 5);
  t('porta pedida está lá', c.niveis[0].aberturas.some((a) => a.modelo === 'correr' && Math.abs(a.w - 2.4) < 0.01));
  t('sem avisos', avisosDaCasa(c).length === 0, avisosDaCasa(c));
  const s = specDaCasa(c); t('volta para a IA', s.pavimentos[0].comodos.length === 5 && s.pavimentos[0].comodos.every((q) => q.area_m2 > 0));
  const so = casaDeSpec({ margem: 15, telha: 'metalica' }, c);
  t('mudar só a margem e a telha não mexe nas paredes', so.margin === 15 && so.niveis[0].telhados[0].telha === 'metalica' && so.niveis[0].paredes === c.niveis[0].paredes);
  const p2 = casaDeSpec({ pavimentos: [{ comodos: [{ nome: 'Sala', x: 0, y: 0, largura: 5, fundo: 6 }, { nome: 'Cozinha', x: 5, y: 0, largura: 3, fundo: 6 }] }, { comodos: [{ nome: 'Quarto', x: 0, y: 0, largura: 5, fundo: 6 }, { nome: 'Circulação', x: 5, y: 0, largura: 3, fundo: 6 }] }] });
  t('dois pavimentos ganham escada e laje', p2.niveis.length === 2 && p2.niveis[0].escadas.length === 1 && p2.niveis[0].laje === 'trelicada', p2.niveis.map((n) => [n.laje, n.escadas.length]));
  t('modelo pelo nome', casaDeSpec({ modelo_casa: 'sobrado' }).niveis.length === 2);
  t('lixo não quebra', casaDeSpec({ comodos: [{ nome: 'x' }, null, 3], telhado: 'marte', precos: { bloco14: 'abc' } }).niveis.length === 1);
  t('nomes de abertura', modeloDe('Porta de entrada') === 'externa' && modeloDe('janela grande') === 'correr4' && modeloDe('portão') === 'portao' && modeloDe('maxim-ar') === 'maximar');
}
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-modelos: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
