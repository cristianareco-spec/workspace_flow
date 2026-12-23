// Por dentro (0.43): a planta do mapa (src/components/pordentro/planta.ts), com o motor de verdade e o código do próprio trama.
// Confere o que o olho não perdoa: linha em cima de linha, coluna fora da tela, fio que começa ou termina no lugar errado,
// duas ligações diferentes na mesma raia, e a rolagem que não chega até a última linha.
// Uso: node tests/por-dentro-planta-0.43.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import * as P from '../src/data/porDentro.ts';
import * as L from '../src/components/pordentro/planta.ts';
const exige = createRequire(import.meta.url), { analisar } = exige('../electron/sistema.cjs'), { ler } = exige('../electron/sistema/leitor.cjs');
let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)?.slice(0, 400)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const mede = (t, mono, leve) => t.length * (mono ? 6.9 : leve ? 6 : 6.4) + 2;

/* ---------- quem ganha raia: o menor número possível ---------- */
{
  let semente = 7; const sorte = () => ((semente = (semente * 48271) % 2147483647) / 2147483647);
  let pior = null;
  for (let v = 0; v < 400 && !pior; v++) {
    const l = []; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (sorte() < 0.3) l.push([`s|${a}`, `d|${b}`]);
    const c = L.cobre(l), pontas = [...new Set(l.flat())]; let menor = pontas.length;
    for (let m = 0; m < 1 << pontas.length; m++) { const s = new Set(pontas.filter((_, i) => m & (1 << i))); if (s.size < menor && l.every(([a, b]) => s.has(a) || s.has(b))) menor = s.size; }
    if (c.size !== menor || !l.every(([a, b]) => c.has(a) || c.has(b))) pior = { l, veio: [...c], menor };
  }
  igual(pior, null, 'toda ligação tem raia, e com o menor número de raias (400 desenhos ao acaso)');
}
{
  // Um dado usado por vinte APIs é uma raia com vinte nós.
  const o = { 'package.json': JSON.stringify({ dependencies: { next: '15', '@supabase/supabase-js': '2' } }), 'lib/db.ts': "import { createClient } from '@supabase/supabase-js';\nexport const db = createClient('a','b');", 's/migrations/1.sql': 'create table pedidos (id int);' };
  for (let i = 0; i < 16; i++) o[`app/api/a${i}/route.ts`] = "import { db } from '@/lib/db';\nexport async function GET() { return Response.json(await db.from('pedidos').select()); }";
  const ix = P.indice(analisar(new Map(Object.entries(o)))), pl = L.planta(P.mapa(ix, { abertos: new Set() }), 900, 600, mede), redes = pl.canais.flatMap((c) => c.redes);
  igual([redes.length, redes[0]?.outros.length], [1, 16], 'dezesseis APIs no mesmo dado: uma raia, dezesseis nós');
}

/* ---------- os projetos: um vazio, um cheio, um largo e o próprio trama ---------- */
const cheio = { 'package.json': JSON.stringify({ dependencies: { next: '15', '@supabase/supabase-js': '2', stripe: '17' } }), 'lib/db.ts': "import { createClient } from '@supabase/supabase-js';\nexport const db = createClient('a','b');" };
const T = ['pedidos', 'clientes', 'itens', 'pagamentos', 'estoque', 'avisos', 'entregas'];
cheio['supabase/migrations/1.sql'] = T.map((t) => `create table ${t} (id int);`).join('\n');
T.forEach((t, i) => {
  cheio[`app/api/${t}/route.ts`] = `import { db } from '@/lib/db';\nexport async function GET() { await db.from('${T[(i + 2) % 7]}').select(); return Response.json(await db.from('${t}').select()); }\nexport async function POST() { await db.from('${t}').insert({}); await db.from('${T[(i + 3) % 7]}').update({}); return new Response(); }`;
  cheio[`app/${t}/page.tsx`] = `'use client';\nimport { useEffect } from 'react';\nimport { db } from '@/lib/db';\nexport default function T${i}() { useEffect(() => { fetch('/api/${t}'); fetch('/api/${T[(i + 1) % 7]}'); }, []); const s = async () => { await fetch('/api/${t}', { method: 'POST' }); await db.from('${T[(i + 4) % 7]}').delete(); }; return <button onClick={s}>Salvar</button>; }`;
});
// Um sistema largo: vinte APIs encadeadas (cada uma na sua tabela e na seguinte) e trinta e seis que só mexem na delas.
// Não cabe uma raia para cada uma, e as que nunca se encostam dividem.
const largo = { 'package.json': cheio['package.json'], 'lib/db.ts': cheio['lib/db.ts'] }, dois = (i) => String(i).padStart(2, '0');
largo['supabase/migrations/1.sql'] = Array.from({ length: 56 }, (_, i) => `create table t${dois(i)}_dados (id int);`).join('\n');
for (let i = 0; i < 56; i++) largo[`app/api/a${dois(i)}/route.ts`] = `import { db } from '@/lib/db';\nexport async function GET() { ${i < 20 ? `await db.from('t${dois((i + 1) % 20)}_dados').insert({}); ` : ''}return Response.json(await db.from('t${dois(i)}_dados').select()); }`;
const trama = await ler(path.resolve(import.meta.dirname, '..'));
const projetos = { vazio: P.indice({ modo: 'sistema', pecas: [], fios: [], lacunas: [] }), cheio: P.indice(analisar(new Map(Object.entries(cheio)))), largo: P.indice(analisar(new Map(Object.entries(largo)))), trama: P.indice(trama.sistema) };
certo(projetos.trama.s.pecas.length > 100, 'o próprio trama é lido', projetos.trama.s.pecas.length);

const visoes = [];
for (const [nome, ix] of Object.entries(projetos)) {
  visoes.push([nome, P.mapa(ix)]);
  const tela = ix.s.pecas.find((p) => p.tipo === 'tela'), dado = ix.s.pecas.find((p) => p.tipo === 'tabela');
  for (const p of [tela, dado]) if (p) visoes.push([`${nome}, foco em ${p.nome}`, P.mapa(ix, { foco: { id: p.id }, so: P.caminho(ix, p.id).pecas })]);
  const g = P.mapa(ix).colunas.flat().filter((l) => l.k === 'grupo').map((l) => l.id); if (g.length) visoes.push([`${nome}, tudo aberto`, P.mapa(ix, { abertos: new Set(g) })]);
}
const LARGURAS = [420, 520, 700, 940, 1280, 1600], falha = {}, nota = (r, onde, x) => { (falha[r] ??= []).push(`${onde}: ${JSON.stringify(x)}`); };
let rotas = 0, dividem = 0;
for (const [nome, m] of visoes) for (const larg of LARGURAS) for (const alt of [300, 560, 900]) {
  const onde = `${nome} em ${larg}x${alt}`, pl = L.planta(m, larg, alt, mede);
  /* colunas e linhas */
  pl.colunas.forEach((c, i) => { if (![c.x, c.w].every(Number.isFinite) || c.x < 0 || c.x + c.w > pl.larg + 1) nota('coluna fora da folha', onde, c); if (i && pl.colunas[i - 1].x + pl.colunas[i - 1].w > c.x) nota('coluna em cima de coluna', onde, [pl.colunas[i - 1], c]); });
  pl.colunas.forEach((_, col) => { const l = [...pl.postos.values()].filter((p) => p.col === col).sort((a, b) => a.y - b.y); l.forEach((p, i) => { if (i && l[i - 1].y + l[i - 1].h > p.y + 0.01) nota('linha em cima de linha', onde, [l[i - 1].l.nome, p.l.nome]); }); });
  if (pl.larg < larg || (pl.larg > larg && pl.canais.some((c) => c.x1 - c.x0 > Math.max(30, c.redes.length * 6 + 20) + 1.01))) nota('a folha passa da tela sem precisar', onde, [pl.larg, pl.canais.map((c) => [c.x1 - c.x0, c.redes.length])]);
  /* uma rota por ligação */
  const vivos = m.tracos.filter((t) => pl.postos.has(t.de) && pl.postos.has(t.para)); rotas += pl.rotas.length;
  if (pl.rotas.length !== vivos.length || new Set(pl.rotas.map((r) => r.t.id)).size !== vivos.length) nota('ligação sem fio, ou com dois', onde, [pl.rotas.length, vivos.length]);
  /* raias dentro do vão, e quem divide uma raia nunca se encosta, em nenhum ponto da rolagem */
  pl.canais.forEach((c, k) => {
    for (const r of c.redes) if (!(r.x > c.x0 && r.x < c.x1)) nota('raia fora do vão', onde, [k, r.x, c.x0, c.x1]);
    const por = new Map(); for (const r of c.redes) por.set(r.x, [...(por.get(r.x) ?? []), r]);
    for (const l of por.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) for (const s of [0, 0.3, 0.5, 0.8, 1]) {
      dividem++;
      const faixa = (r) => { const ys = [r.dono, ...r.outros].map((p) => (p.linha === undefined ? pl.topo - 10 : L.meio(pl, p.linha, s))); return [Math.min(...ys), Math.max(...ys)]; }, [a, b] = [faixa(l[i]), faixa(l[j])];
      if (a[1] >= b[0] && b[1] >= a[0]) nota('duas ligações diferentes na mesma raia', onde, [l[i].id, l[j].id, s]);
    }
    const porAltura = [...c.redes].sort((a, b) => (L.meio(pl, a.dono.linha, 0.5) ?? 0) - (L.meio(pl, b.dono.linha, 0.5) ?? 0));
    if (L.cruzamentos(pl, c.redes) > L.cruzamentos(pl, porAltura)) nota('ordem das raias cruza mais do que a ordem simples', onde, [L.cruzamentos(pl, c.redes), L.cruzamentos(pl, porAltura)]);
  });
  /* o fio: sai da borda de quem liga, chega na borda de quem é ligado, só anda reto e passa pelo nó */
  for (const s of [0, 0.5, 1]) {
    const em = (id) => L.meio(pl, id, s), borda = (id, x) => { const p = pl.postos.get(id), c = pl.colunas[p.col]; return Math.abs(x - c.x) < 0.01 || Math.abs(x - c.x - c.w) < 0.01; };
    for (const r of pl.rotas) {
      const t = L.trajeto(pl, r, em); if (!t) continue;
      const a = t.pts[0], b = t.pts.at(-1), vis = (id) => em(id) > pl.topo + 4 && em(id) < alt - 4;
      if (!t.pts.flat().every(Number.isFinite)) nota('ponto sem número', onde, t.pts);
      if (t.pts.some((p, i) => i && Math.abs(p[0] - t.pts[i - 1][0]) > 0.01 && Math.abs(p[1] - t.pts[i - 1][1]) > 0.01)) nota('fio torto', onde, t.pts);
      if (vis(r.t.de) && (!borda(r.t.de, a[0]) || Math.abs(a[1] - em(r.t.de)) > 4)) nota('fio não sai de quem liga', onde, [r.t.id, a, em(r.t.de)]);
      if (vis(r.t.para) && (!borda(r.t.para, b[0]) || Math.abs(b[1] - em(r.t.para)) > 4)) nota('fio não chega em quem é ligado', onde, [r.t.id, b, em(r.t.para)]);
      if (vis(r.t.de) && vis(r.t.para) && !t.no) nota('ligação à vista sem nó', onde, r.t.id);
      if (t.no && !t.pts.some((p) => Math.hypot(p[0] - t.no.x, p[1] - t.no.y) < 0.01)) nota('nó fora do fio', onde, t.no);
      if (t.no && !new RegExp(`[ML]${Math.round(t.no.x * 10) / 10} ${Math.round(t.no.y * 10) / 10}(?![\\d.])`).test(L.dobra(t.pts, t.no))) nota('a quina do nó foi arredondada', onde, t.no);
    }
    const d = Object.values(L.desenha(pl, em)).join(''); if (/NaN|undefined|Infinity/.test(d)) nota('desenho com número quebrado', onde, d.match(/.{0,30}(?:NaN|undefined|Infinity)/)?.[0]);
  }
  /* a rolagem chega em tudo */
  for (const p of pl.postos.values()) { const c = pl.colunas[p.col]; if (L.meio(pl, p.l.id, 0) - p.h / 2 < pl.topo - 0.01) nota('linha escondida no começo', onde, p.l.nome); if (p.y + p.h >= c.alt - 12.01 && L.meio(pl, p.l.id, 1) + p.h / 2 > alt + 0.01) nota('a última linha não aparece no fim da rolagem', onde, p.l.nome); }
  if (pl.rola) for (const p of [...pl.postos.values()].filter((_, i) => i % 5 === 0)) {
    const s = L.rolagemPara(pl, [p.l.id], 0), y = L.meio(pl, p.l.id, s); if (y < pl.topo - 0.5 || y > alt + 0.5) nota('rolar até a linha não mostra a linha', onde, [p.l.nome, y]);
    const alvo = pl.topo + (alt - pl.topo) / 2, z = L.rolagemEm(pl, p.l.id, alvo), yz = L.meio(pl, p.l.id, z); if (z > 0 && z < 1 && Math.abs(yz - alvo) > 1) nota('a linha tocada foge da mão', onde, [p.l.nome, yz, alvo]);
  }
}

/* ---------- janela pequena: nome nenhum é cortado enquanto couber em duas linhas ---------- */
{
  const loja = P.indice(exige('../src/data/porDentroExemplo.json').projeto.sistema), cortados = [], arquivos = { com: 0, sem: 0 }; let quebrados = 0, inteiros = 0;
  const vistas = [['mapa inteiro', P.mapa(loja)], ...loja.s.pecas.filter((p) => p.tipo !== 'moldura').map((p) => [p.nome, P.mapa(loja, { foco: { id: p.id }, so: P.caminho(loja, p.id).pecas })])];
  // 443 é o que sobra para o mapa na menor janela (1024), com a ficha aberta ao lado.
  for (const [nome, m] of vistas) for (const larg of [443, 520, 640, 900, 1300]) {
    const pl = L.planta(m, larg, 420, mede, (l) => (l.k === 'peca' && l.peca?.tipo === 'tela' ? 26 : 0));
    for (const p of pl.postos.values()) {
      if (p.l.k === 'titulo') continue;
      const w = pl.colunas[p.col].w, r = p.l.peca ? P.rotulo(p.l.peca) : { nome: p.l.nome, mono: p.l.k === 'grupo' }, tem = w - L.fora(p.l) - (p.l.k === 'peca' && p.l.peca?.tipo === 'tela' ? 26 : 0), partes = p.nome ?? [r.nome];
      if (partes.some((t) => mede(t, r.mono, p.l.k === 'cena') > tem + 0.5)) cortados.push([`${nome} em ${larg}`, r.nome, partes, Math.round(tem)]);
      if (partes.join('').replace(/ /g, '') !== r.nome.replace(/ /g, '')) nota('nome quebrado perdeu letra', nome, partes);
      if (p.nome) { quebrados++; if (p.h < 36) nota('duas linhas em altura de uma', nome, p); } else inteiros++;
      if (p.l.nota) { arquivos[p.seco ? 'sem' : 'com']++; if (!p.seco && !p.nome && mede(p.l.nota, false) > w - 20 + 0.5) nota('arquivo cortado em vez de sair', nome, [p.l.nota, w]); if (!p.seco && p.nome) nota('nome em duas linhas e arquivo embaixo', nome, p.nome); }
    }
  }
  igual(cortados.slice(0, 6), [], `nenhum nome cortado, nem na menor janela (${cortados.length})`);
  certo(quebrados > 10 && inteiros > quebrados && arquivos.com > 10 && arquivos.sem > 10, 'o teste passou por nome quebrado e inteiro, com arquivo e sem', { quebrados, inteiros, ...arquivos });
}
certo(rotas > 5000 && dividem > 50, 'o teste passou por bastante ligação e por raia dividida', { rotas, dividem });
for (const r of ['coluna fora da folha', 'a folha passa da tela sem precisar', 'coluna em cima de coluna', 'nome quebrado perdeu letra', 'duas linhas em altura de uma', 'arquivo cortado em vez de sair', 'nome em duas linhas e arquivo embaixo', 'linha em cima de linha', 'ligação sem fio, ou com dois', 'raia fora do vão', 'duas ligações diferentes na mesma raia', 'ordem das raias cruza mais do que a ordem simples', 'ponto sem número', 'fio torto', 'fio não sai de quem liga', 'fio não chega em quem é ligado', 'ligação à vista sem nó', 'nó fora do fio', 'a quina do nó foi arredondada', 'desenho com número quebrado', 'linha escondida no começo', 'a última linha não aparece no fim da rolagem', 'rolar até a linha não mostra a linha', 'a linha tocada foge da mão']) certo(!falha[r], `nunca acontece: ${r}`, falha[r] && { vezes: falha[r].length, primeiras: falha[r].slice(0, 2) });
certo(Object.keys(falha).length === 0 || erros.length > 0, 'nenhuma regra ficou sem nome');

if (erros.length) { console.log(erros.join('\n')); console.log(`\npor-dentro-planta: ${n - erros.length} ok, ${erros.length} falha(s)`); process.exit(1); }
console.log(`por-dentro-planta: ${n} verificações ok (${rotas} ligações desenhadas em ${visoes.length * LARGURAS.length * 3} mapas, ${dividem} pares na mesma raia)`);
