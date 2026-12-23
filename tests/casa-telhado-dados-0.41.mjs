// O telhado fecha a casa de qualquer formato, e a conta cobra o que o 3D mostra. Roda sem navegador. Rodar: node tests/casa-telhado-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const tinta = new Proxy({}, { get: (_, k) => (/^create(Linear|Radial)Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : /ImageData$/.test(String(k)) ? (a, b, w, h) => ({ data: new Uint8ClampedArray((w ?? a) * (h ?? b) * 4), width: w ?? a, height: h ?? b }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => tinta, width: 1, height: 1, style: {} }), createElementNS: () => ({ style: {} }) };
const THREE = await import('three'), C = await import('../src/data/casa.ts'), K = await import('../src/data/casaCusto.ts'), M = await import('../src/data/casaModelos.ts'), D = await import('../src/three/casa3d.ts');
const erros = []; let ok = 0; const t = (n, v, x) => { if (v) ok++; else erros.push(`${n}${x === undefined ? '' : ` → ${JSON.stringify(x)}`}`); };
const PAREDE = 'f0ece4';

/* ---------- casas de prova ---------- */
const S = (nome, x, y, w, d, mais = {}) => ({ nome, x, y, w, d, ...mais }), TIPOS = ['uma', 'duas', 'quatro'];
const comodos = (nome, cs, tipo) => M.completar(C.casaDeComodos(cs, { title: nome }), { telhado: { tipo } });
const desenha = (nome, ps, tipo) => { const c = C.novaCasa(nome); let n = c.niveis[0]; ps.forEach((a, i) => { n = C.inserirParede(n, a, ps[(i + 1) % ps.length], 'bloco14'); }); return M.completar({ ...c, niveis: [n] }, { telhado: { tipo } }); };
const gira = (g) => ([x, y]) => [Math.round((x * Math.cos(g) - y * Math.sin(g)) * 1000) / 1000, Math.round((x * Math.sin(g) + y * Math.cos(g)) * 1000) / 1000];
const formas = {
  L: (q) => comodos('L', [S('Sala', 0, 0, 5, 4.5, { junto: ['Cozinha'] }), S('Cozinha', 5, 0, 4, 4.5), S('Circulação', 0, 4.5, 1.2, 6), S('Quarto', 1.2, 4.5, 3.3, 3.5), S('Banheiro', 1.2, 8, 3.3, 2.5)], q),
  T: (q) => comodos('T', [S('Quarto', 0, 0, 3.5, 4), S('Sala', 3.5, 0, 4, 4), S('Suíte', 7.5, 0, 3.5, 4), S('Cozinha', 3.5, 4, 4, 3), S('Área de serviço', 3.5, 7, 2, 2.5), S('Banheiro', 5.5, 7, 2, 2.5)], q),
  U: (q) => comodos('U', [S('Sala', 0, 0, 4, 4), S('Cozinha', 4, 0, 4, 4), S('Quarto', 8, 0, 4, 4), S('Garagem', 0, 4, 4, 5), S('Suíte', 8, 4, 4, 3.5), S('Banheiro', 8, 7.5, 4, 1.8)], q),
  H: (q) => comodos('H', [S('Quarto', 0, 0, 3.5, 4), S('Banheiro', 0, 4, 3.5, 2), S('Suíte', 0, 6, 3.5, 4), S('Sala', 3.5, 3.5, 5, 3), S('Cozinha', 8.5, 0, 3.5, 5), S('Garagem', 8.5, 5, 3.5, 5)], q),
  'cantos a 45°': (q) => desenha('oito', [[2, 0], [8, 0], [10, 2], [10, 7], [8, 9], [2, 9], [0, 7], [0, 2]], q),
  'canto a 30°': (q) => desenha('trinta', [[0, 0], [9, 0], [9, 5], [5, 7.31], [0, 7.31]], q),
  'girada 30°': (q) => desenha('girada', [[0, 0], [8, 0], [8, 6], [0, 6]].map(gira(Math.PI / 6)), q),
};
const sobrado = (x, y, tipo) => {
  const cima = C.nivelDeComodos([S('Hall', x, 4, 5, 2), S('Suíte', x, y ? 6 : 0, 5, 4)], { nome: 'Superior' }), b = C.casaDeComodos([S('Sala', 0, 0, 5, 5), S('Cozinha', 5, 0, 4, 5), S('Circulação', 0, 5, 9, 1.5), S('Quarto', 0, 6.5, 5, 3.5), S('Garagem', 5, 6.5, 4, 3.5, { aberto: ['s'] })], { title: 'sobrado' });
  let c = { ...b, niveis: [{ ...b.niveis[0], laje: 'trelicada' }, cima] }; c = M.completar({ ...c, niveis: [M.porEscada(c, 0, []), cima] }, { telhado: { tipo } });
  return C.casaPronta({ ...c, niveis: [C.telhadoAutomatico({ ...c.niveis[0], telhados: [] }, { tipo }, c.niveis[1]), c.niveis[1]] });
};
/** O telhado que a pessoa puxou com a mão: para fora da casa, para dentro dela, com um pedaço a mais. */
const puxada = (c, f) => ({ ...c, niveis: c.niveis.map((n, i) => (i < c.niveis.length - 1 ? n : { ...n, telhados: n.telhados.map(f) })) }), doisQ = (q) => M.completar(M.MODELOS_CASA.find((m) => m.id === 'dois').faz(), { telhado: { tipo: q } });
/** A ponta de um braço que entra no corpo da casa, recolhida até quase sair dele: a cumeeira do braço fica acima da telha do corpo. */
const recolhe = (c, d) => puxada(c, (r, i) => (i !== 1 ? r : r.eixo === 'x' ? { ...r, x: r.x + d, w: r.w - d } : { ...r, y: r.y + d, d: r.d - d }));
const recolhidas = Object.fromEntries(['duas', 'quatro'].flatMap((q) => [1, 1.5, 2].flatMap((d) => [[`L com a ponta do braço recolhida ${d} m, ${q}`, recolhe(formas.L(q), d)], [`varanda com a ponta recolhida ${d} m, ${q}`, recolhe(doisQ(q), d)]])));
/** Casa em U de uma água: a ponta de um braço entra no corpo. Com a mesma inclinação ela passa da telha dele e é fechada; bem deitada, some embaixo dela. */
const entradas = Object.fromEntries([1, 2].flatMap((k) => [0.3, 2].flatMap((d) => [30, 12].map((incl) => [`U de uma água, braço ${k} a ${incl}% entrando ${d} m no corpo`, puxada(formas.U('uma'), (r, i) => (i !== k ? r : { ...r, incl, y: r.y - d, d: r.d + d }))]))));
const casas = { ...recolhidas, ...entradas, ...Object.fromEntries(TIPOS.flatMap((q) => [[`borda puxada 1 m para fora, ${q}`, puxada(formas.L(q), (r) => ({ ...r, x: r.x - 1, y: r.y - 1, w: r.w + 2, d: r.d + 2 }))], [`borda puxada só na ponta, ${q}`, puxada(doisQ(q), (r, i) => (i ? r : { ...r, d: r.d - 1.3, w: r.w + 0.8 }))], [`metade da casa, ${q}`, puxada(formas['canto a 30°'](q), (r, i) => (i ? r : { ...r, w: r.w / 2 }))]])), ...Object.fromEntries(Object.entries(formas).flatMap(([nome, faz]) => TIPOS.map((q) => [`${nome}, ${q}`, faz(q)]))), ...Object.fromEntries(M.MODELOS_CASA.map((m) => [m.nome, m.faz()])), 'sobrado recuado, uma': sobrado(0, 4, 'uma'), 'sobrado recuado, duas': sobrado(4, 4, 'duas'), 'sobrado recuado, quatro': sobrado(0, 0, 'quatro') };

const monta = (c) => { const g = D.montarCasa(c, { modo: 'pilha', nivel: 0, telhado: true, estrutura: false, moveis: false }).group; g.updateMatrixWorld(true); return g; }, cenas = new Map(), cena = (c) => { let g = cenas.get(c); if (!g) cenas.set(c, (g = monta(c))); return g; };
const doGrupo = (g, id) => { const r = []; g.traverse((o) => { if (o.userData.peca === id) r.push(o); }); return r; };
const malhas = (o) => { const r = []; o.traverse((m) => { if (m.isMesh) r.push(m); }); return r; };
const faces = (m, f) => { const p = m.geometry.getAttribute('position'), ix = m.geometry.index, q = (i) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld), N = ix ? ix.count : p.count; for (let i = 0; i < N; i += 3) f(q(i), q(i + 1), q(i + 2)); };
const topoDe = (c, ni) => C.basesDe(c)[ni] + c.niveis[ni].h + (C.ESP_LAJE[c.niveis[ni].laje] || 0);
const cima = (c, ni) => C.contornoAcima(c, ni);
/** A telha vista de cima, em quadradinhos de 4,37 cm (medida que não casa com a das paredes, para a borda não pender sempre para o mesmo lado): a altura de cada um, por peça. */
const Q = 0.0437, telhaDe = (c, tel) => {
  const alt = new Map();
  for (const o of doGrupo(cena(c), tel.id)) for (const m of malhas(o)) if (m.material.map || m.material.bumpMap) faces(m, (a, b, d) => {
    const s = (p, q, x, z) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x), A = s(a, b, d.x, d.z); if (Math.abs(A) < 1e-6) return;
    for (let i = Math.ceil(Math.min(a.x, b.x, d.x) / Q - 0.5); (i + 0.5) * Q <= Math.max(a.x, b.x, d.x); i++) for (let j = Math.ceil(Math.min(a.z, b.z, d.z) / Q - 0.5); (j + 0.5) * Q <= Math.max(a.z, b.z, d.z); j++) {
      const x = (i + 0.5) * Q, z = (j + 0.5) * Q, u = s(b, d, x, z) / A, v = s(d, a, x, z) / A, w = 1 - u - v; if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
      const k = i * 100003 + j, y = u * a.y + v * b.y + w * d.y; if (!(alt.get(k) >= y)) alt.set(k, y);
    }
  });
  return alt;
};
const telhas = new Map(), telhaCom = (c, tel) => { const k = c.niveis.map((n) => n.telhados.indexOf(tel)).join() + tel.id; let m = telhas.get(c); if (!m) telhas.set(c, (m = new Map())); let a = m.get(k); if (!a) m.set(k, (a = telhaDe(c, tel))); return a; };
const inclinadas = (n) => n.telhados.filter((x) => x.tipo !== 'laje'), na = (r, q, f = 0) => q[0] > r.x - f && q[0] < r.x + r.w + f && q[1] > r.y - f && q[1] < r.y + r.d + f;
const donoDe = (o) => { for (let x = o; x; x = x.parent) if (x.userData.peca) return x.userData.peca; return null; };

/* Do forro, em qualquer direção, se vê telha ou alvenaria: nunca a rua. */
for (const [nome, c] of Object.entries(casas)) {
  const g = cena(c), ray = new THREE.Raycaster(), fugas = []; let raios = 0;
  c.niveis.forEach((n, ni) => {
    if (!inclinadas(n).length) return;
    const y = topoDe(c, ni) + 0.03, fora = C.analisar(n.paredes).fora.map((f) => f.poly), acima = cima(c, ni), ps = fora.flat(), VOLTA = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]], junto = (p, vale) => VOLTA.every(([a, b]) => vale([p[0] + a, p[1] + b]));
    // Longe da alvenaria: dentro dela o raio nasceria do lado de lá da parede.
    const dentro = (p) => junto(p, (q) => fora.some((f) => C.dentroDe(q, f)) && !acima.some((f) => C.dentroDe(q, f))) && inclinadas(n).some((r) => junto(p, (q) => na(r, q)));
    for (let x = Math.min(...ps.map((p) => p[0])) + 0.35; x < Math.max(...ps.map((p) => p[0])); x += 1.1) for (let z = Math.min(...ps.map((p) => p[1])) + 0.35; z < Math.max(...ps.map((p) => p[1])); z += 1.1) {
      if (!dentro([x, z])) continue;
      for (let a = 0; a < 18; a++) for (const e of [2, 9, 17]) { const f = (a * 20 + 7) * Math.PI / 180, h = (e * Math.PI) / 180; ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(Math.cos(f) * Math.cos(h), Math.sin(h), Math.sin(f) * Math.cos(h))); raios++; if (!ray.intersectObject(g, true).length) fugas.push([+x.toFixed(1), +z.toFixed(1), a * 20 + 7, e]); }
    }
  });
  t(`${nome}: o telhado fecha a casa`, !fugas.length, [`${fugas.length} de ${raios}`, fugas.slice(0, 3)]);
}

/* Na volta da casa, a parede sobe até encostar na telha: reta, a 45°, a 30°, no lado alto e na ponta. */
for (const [nome, c] of Object.entries(casas)) {
  const g = cena(c), ray = new THREE.Raycaster(), vaos = []; let pontos = 0;
  c.niveis.forEach((n, ni) => {
    if (!inclinadas(n).length) return;
    const y = topoDe(c, ni), acima = cima(c, ni);
    for (const f of C.analisar(n.paredes).fora) {
      const s = Math.sign(f.poly.reduce((v, a, i) => { const b = f.poly[(i + 1) % f.poly.length]; return v + a[0] * b[1] - b[0] * a[1]; }, 0));
      f.poly.forEach((a, i) => {
        const b = f.poly[(i + 1) % f.poly.length], L = C.dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [u[1] * s, -u[0] * s];
        for (let k = 0.25; k < L - 0.2; k += 0.37) {
          const p = [a[0] + u[0] * k, a[1] + u[1] * k], em = (d, h) => new THREE.Vector3(p[0] + v[0] * d, y + h, p[1] + v[1] * d); if (acima.some((q) => C.dentroDe([p[0] - v[0] * 0.2, p[1] - v[1] * 0.2], q))) continue;
          ray.set(em(0.02, 0.002), new THREE.Vector3(0, 1, 0)); const teto = ray.intersectObject(g, true)[0], dona = teto && inclinadas(n).find((r) => r.id === donoDe(teto.object)); if (!teto || teto.distance < 0.12 || !dona || !na(dona, p, -0.03)) continue; pontos++; // beiral de outra parte da casa, passando por cima, não conta
          ray.set(em(0.3, teto.distance * 0.5), new THREE.Vector3(-v[0], 0, -v[1])); const h = ray.intersectObject(g, true)[0]; if (!h || h.distance > 0.5) vaos.push([+p[0].toFixed(1), +p[1].toFixed(1), +teto.distance.toFixed(2)]);
        }
      });
    }
  });
  t(`${nome}: a parede de fora chega à telha`, !vaos.length, [`${vaos.length} de ${pontos}`, vaos.slice(0, 3)]);
}

/* Alvenaria embaixo da telha: oitão, parede alta e parede inclinada. O 3D tem duas faces; a conta cobra uma. */
for (const [nome, c] of Object.entries(casas)) c.niveis.forEach((n) => inclinadas(n).forEach((tel, i) => {
  let a = 0; for (const o of doGrupo(cena(c), tel.id)) for (const m of malhas(o)) if (m.material.color.getHexString() === PAREDE) faces(m, (p, q, r) => { const v = q.clone().sub(p).cross(r.clone().sub(p)); if (Math.abs(v.y) < 0.1 * v.length()) a += v.length() / 4; });
  const b = K.levantar(c).filter((l) => l.peca === tel.id && l.insumo === 'assentar').reduce((s, l) => s + l.qtd, 0);
  // As laterais de 15 cm da parede alta e do oitão cortado entram só na medida do 3D.
  t(`${nome}, peça ${i + 1}: alvenaria do telhado, 3D e conta iguais`, a > b - 0.05 - b * 0.02 && a < b + 0.45 + b * 0.03, [+a.toFixed(2), +b.toFixed(2)]);
}));

/* A telha que se vê de cima é a telha que se paga. */
const comTelha = (nome, ts, base) => { const n = base ?? C.nivelDeComodos([S('Sala', 0, 0, 8, 6)]); return [nome, { ...C.novaCasa(nome), niveis: [{ ...n, telhados: ts.map((r, i) => ({ id: 't' + i, tipo: 'duas', eixo: 'x', incl: 30, beiral: 0.6, telha: 'ceramica', ...r })) }] }]; };
const dois = M.MODELOS_CASA.find((m) => m.id === 'dois').faz(), alinhada = { ...dois, niveis: [{ ...dois.niveis[0], telhados: dois.niveis[0].telhados.map((r, i) => (i ? r : { ...r, x: 0, w: r.w + r.x })) }] }, maior = { ...dois, niveis: [{ ...dois.niveis[0], telhados: dois.niveis[0].telhados.map((r, i) => (i ? { ...r, beiral: 1.5 } : r)) }] };
const corpo = { eixo: 'y', x: 0, y: 0, w: 8, d: 9 }, braco = { x: 0, y: 3, w: 5, d: 4 };
const montadas = { ...casas, 'duas peças com a borda na mesma linha': alinhada, 'beiral da peça menor maior que o da outra': maior, ...Object.fromEntries([['mesmo rumo', { ...braco, eixo: 'y' }], ['atravessada', { ...braco, eixo: 'x' }], ['atravessada, quatro águas', { ...braco, eixo: 'x', tipo: 'quatro' }]].flatMap(([nome, b]) => [comTelha(`borda na mesma linha, ${nome}`, [corpo, b]), comTelha(`borda na mesma linha, ${nome}, na ordem trocada`, [b, corpo])])) };
for (const [nome, c] of Object.entries(montadas)) c.niveis.forEach((n, ni) => {
  const ts = inclinadas(n); if (!ts.length || ts.length < n.telhados.length) return;
  const vista = new Set(ts.flatMap((x) => [...telhaCom(c, x).keys()])).size * Q * Q, paga = C.areaTelhado(n.telhados, cima(c, ni)).planta;
  t(`${nome}, ${n.nome}: telha vista de cima e telha paga iguais`, Math.abs(vista - paga) < 0.25 + paga * 0.008, [+vista.toFixed(1), +paga.toFixed(1)]);
  // Uma aba em cima da outra, com um vão no meio, é telha dobrada fora da parede.
  const fora = ts.flatMap((x) => [...telhaCom(c, x)].map(([k, y]) => [k, y])), por = new Map(); let dobra = 0; for (const [k, y] of fora) { const j = Math.round((((k % 100003) + 150004.5) % 100003 - 50001.5)), i = Math.round((k - j) / 100003), p = [(i + 0.5) * Q, (j + 0.5) * Q]; if (ts.some((r) => p[0] > r.x - 0.03 && p[0] < r.x + r.w + 0.03 && p[1] > r.y - 0.03 && p[1] < r.y + r.d + 0.03)) continue; if (por.has(k) && Math.abs(por.get(k) - y) > 0.25) dobra += Q * Q; por.set(k, y); }
  if (/mesma linha/.test(nome)) t(`${nome}: uma aba só em cada lugar`, dobra < 0.4, +dobra.toFixed(2));
});

/* A capa da cumeeira pousa na telha. */
for (const [nome, c] of Object.entries(montadas)) {
  const g = cena(c), ray = new THREE.Raycaster(), soltas = [];
  for (const n of c.niveis) for (const tel of inclinadas(n)) for (const o of doGrupo(g, tel.id)) for (const m of malhas(o)) if (m.geometry.type === 'CylinderGeometry') { const L = m.geometry.parameters.height; for (const f of [0.03, 0.25, 0.5, 0.75, 0.97]) { const p = new THREE.Vector3(0, (f - 0.5) * L, 0).applyMatrix4(m.matrixWorld); let vao = 99; for (const [a, b] of [[0, 0], [0.06, 0.06], [-0.06, 0.06], [0.06, -0.06], [-0.06, -0.06]]) { ray.set(new THREE.Vector3(p.x + a, p.y + 0.3, p.z + b), new THREE.Vector3(0, -1, 0)); const h = ray.intersectObject(g, true).find((x) => x.object.geometry.type !== 'CylinderGeometry'); if (h) vao = Math.min(vao, p.y - h.point.y); } if (vao > 0.2) soltas.push([+p.x.toFixed(1), +p.z.toFixed(1), +vao.toFixed(2)]); } }
  t(`${nome}: a cumeeira não passa da telha`, !soltas.length, soltas.slice(0, 4));
}

/* Peças que só se encostam: a ponta de uma não fura a telha da outra. */
for (const [nome, c] of Object.entries(casas)) for (const n of c.niveis) for (const a of inclinadas(n)) for (const b of inclinadas(n)) {
  const X = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), Y = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y); if (a === b || a.tipo === 'quatro' || Math.min(X, Y) > 0.05 || Math.min(X, Y) < -0.05) continue;
  const pela = a.eixo === 'x' ? Math.abs(X) <= 0.05 && Y > 0.5 : Math.abs(Y) <= 0.05 && X > 0.5; if (!pela) continue;
  const tb = telhaCom(c, b); let fura = 0; for (const [k, y] of telhaCom(c, a)) { const o = tb.get(k), j = Math.round((((k % 100003) + 150004.5) % 100003 - 50001.5)), i = Math.round((k - j) / 100003), p = [(i + 0.5) * Q, (j + 0.5) * Q]; if (o != null && y > o + 0.02 && p[0] > b.x + 0.06 && p[0] < b.x + b.w - 0.06 && p[1] > b.y + 0.06 && p[1] < b.y + b.d - 0.06) fura += Q * Q; }
  t(`${nome}: a ponta de uma peça não aparece por cima da outra`, fura < 0.03, +fura.toFixed(2));
}

/* Casa inclinada: o telhado reto cobre o retângulo em volta dela, e a pessoa precisa saber. */
{
  const aviso = (c) => K.avisosDaCasa(c).find((a) => a.id === 'telhado-sobra'), g = casas['girada 30°, duas'], a = aviso(g);
  t('casa girada: avisa que o telhado passa muito dela', !!a && a.acao === 'ver' && g.niveis[0].telhados.some((x) => x.id === a.peca), a); t('diz quantos metros sobram', /\b(4[0-9]|5[0-9])\s?m²/.test(a?.t ?? ''), a?.t);
  for (const nome of ['cantos a 45°, duas', 'canto a 30°, quatro', 'L, duas', 'H, uma', 'Casa de 2 quartos', 'Sobrado']) if (casas[nome]) t(`${nome}: sem esse aviso`, !aviso(casas[nome]), aviso(casas[nome]));
  const laje = desenha('girada', [[0, 0], [8, 0], [8, 6], [0, 6]].map(gira(Math.PI / 6)), 'laje'); t('vale também para a laje', !!aviso(laje));
}

/* Abrir a casa por um instante e fechar de novo: o telhado continua o mesmo, e a conta volta ao valor de antes. */
{
  const total = (c) => K.orcar(c).total, muda = (c, f) => { const x = { ...c, niveis: [f(c.niveis[0])] }; return C.acompanhar(c, x); };
  for (const [nome, c0] of [['um cômodo só', M.completar(C.casaDeComodos([S('Sala', 0, 0, 6, 5)]), { telhado: { tipo: 'duas' } })], ['kitnet', M.MODELOS_CASA.find((m) => m.id === 'kitnet').faz()], ['um cômodo com a borda do telhado puxada', puxada(M.completar(C.casaDeComodos([S('Sala', 0, 0, 6, 5)]), { telhado: { tipo: 'duas' } }), (r) => ({ ...r, w: r.w + 1 }))], ['um cômodo com o telhado mexido', puxada(M.completar(C.casaDeComodos([S('Sala', 0, 0, 6, 5)]), { telhado: { tipo: 'quatro' } }), (r) => ({ ...r, beiral: 0.9, incl: 45 }))]]) {
    const maior = c0.niveis[0].paredes.filter((p) => p.tipo === 'bloco14').sort((a, b) => C.compDe(b) - C.compDe(a))[0], aberta = muda(c0, (n) => C.mudarPeca(n, maior.id, { tipo: 'muro' })), volta = muda(aberta, (n) => C.mudarPeca(n, maior.id, { tipo: 'bloco14' })), id = (c) => c.niveis[0].telhados.map(({ id, ...r }) => r);
    t(`${nome}: parede trocada por muro e de volta, com o mesmo telhado`, JSON.stringify(id(volta)) === JSON.stringify(id(c0)) && Math.abs(total(volta) - total(c0)) < 0.5, [Math.round(total(c0)), Math.round(total(aberta)), Math.round(total(volta)), id(volta).length]);
    const depois = muda(volta, (n) => C.moverParede(n, maior.id, maior.a[1] === maior.b[1] ? [0, maior.a[1] < 1 ? -1 : 1] : [maior.a[0] < 1 ? -1 : 1, 0])), area = (c) => C.areaTelhado(c.niveis[0].telhados).planta; t(`${nome}: e o telhado continua acompanhando a parede`, area(depois) > area(volta) + 3, [area(volta), area(depois)]);
  }
  const um = M.completar(C.casaDeComodos([S('Sala', 0, 0, 6, 5)]), { telhado: { tipo: 'duas' } }), quase = um.niveis[0].paredes.slice(0, 3).reduce((c, p) => muda(c, (n) => C.apagarPeca(n, p.id)), um); t('com uma parede só de pé, o telhado sai junto', quase.niveis[0].telhados.length === 0, quase.niveis[0].telhados.length);
}

console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-telhado: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
