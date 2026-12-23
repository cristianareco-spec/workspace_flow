// O 3D mostra o que a conta cobra. Roda sem navegador: as texturas saem de um canvas de mentira. Rodar: node tests/casa-3d-dados-0.41.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const tinta = new Proxy({}, { get: (_, k) => (/^create(Linear|Radial)Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : /ImageData$/.test(String(k)) ? (a, b, w, h) => ({ data: new Uint8ClampedArray((w ?? a) * (h ?? b) * 4), width: w ?? a, height: h ?? b }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => tinta, width: 1, height: 1, style: {} }), createElementNS: () => ({ style: {} }) };
const THREE = await import('three'), C = await import('../src/data/casa.ts'), K = await import('../src/data/casaCusto.ts'), M = await import('../src/data/casaModelos.ts'), D = await import('../src/three/casa3d.ts');
const erros = []; let ok = 0; const t = (n, v, x) => { if (v) ok++; else erros.push(`${n}${x === undefined ? '' : ` → ${JSON.stringify(x)}`}`); };
/** Triângulos de uma peça no mundo, com o tamanho de cada um. */
const faces = (o, f) => { o.updateMatrixWorld(true); o.traverse((m) => { if (!m.isMesh || m.userData.semContorno) return; const p = m.geometry.getAttribute('position'), ix = m.geometry.index, q = (i) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld), N = ix ? ix.count : p.count; for (let i = 0; i < N; i += 3) f(q(i), q(i + 1), q(i + 2)); }); };
const volume = (o) => { let v = 0; faces(o, (a, b, c) => { v += a.dot(b.clone().cross(c)) / 6; }); return Math.abs(v); };
const montar = (c) => { const por = new Map(); D.montarCasa(c, { modo: 'pilha', nivel: 0, telhado: true, estrutura: false, moveis: false }).group.traverse((o) => { const id = o.userData?.peca; if (id) por.set(id, [...(por.get(id) ?? []), o]); }); return por; };
const qtd = (c, id) => K.orcar(c).linhas.find((l) => l.id === id)?.qtd ?? 0;

/* A mureta da laje: 15 cm por 50 cm, só onde não há outra laje nem parede do andar de cima. */
{
  const nu = (ts, cima) => ({ ...C.novaCasa(), niveis: [{ ...C.nivelDeComodos([{ nome: 'Sala', x: 0, y: 0, w: 8, d: 6 }]), laje: 'trelicada', telhados: ts.map((r, i) => ({ id: 'l' + i, tipo: 'laje', eixo: 'x', incl: 2, beiral: 0, telha: 'ceramica', ...r })) }, ...(cima ? [{ ...C.nivelDeComodos([cima]), id: 'cima', laje: 'trelicada' }] : [])] });
  // O contrapiso da laje (cinza) fica fora da conta. O rufo em cima da mureta tem 3,5 cm e passa 3 cm de cada lado.
  const metros = (c) => { const por = montar(c); return c.niveis.reduce((s, n) => s + n.telhados.filter((x) => x.tipo === 'laje').reduce((r, x) => r + (por.get(x.id) ?? []).flatMap((o) => o.children).filter((m) => m.material.color.getHexString() !== 'b9bbb9').reduce((v, m) => v + volume(m), 0) / (0.15 * 0.5 + 0.21 * 0.035), 0), 0); };
  const casos = { 'uma laje só': nu([{ x: 0, y: 0, w: 8, d: 6 }]), 'em L': nu([{ x: 0, y: 0, w: 8, d: 6 }, { x: 5, y: 6, w: 3, d: 4 }]), 'em L pelo outro lado': nu([{ x: 0, y: 0, w: 8, d: 4 }, { x: 0, y: 4, w: 5, d: 3 }]), 'andar de cima encostado': nu([{ x: 5, y: 0, w: 3, d: 6 }], { nome: 'Quarto', x: 0, y: 0, w: 5, d: 6 }), 'andar de cima em metade do lado': nu([{ x: 5, y: 0, w: 3, d: 6 }], { nome: 'Quarto', x: 0, y: 0, w: 5, d: 3 }), ...Object.fromEntries(M.MODELOS_CASA.map((m) => [m.nome, m.faz()])) };
  for (const [nome, c] of Object.entries(casos)) { const a = metros(c), b = qtd(c, 'platibanda'); t(`mureta da laje, ${nome}: 3D e conta iguais`, Math.abs(a - b) < 0.45 + b * 0.03, [+a.toFixed(2), +b.toFixed(2)]); }
}

/* ---------- casas de prova ---------- */
const VISTA = { modo: 'pilha', nivel: 0, telhado: true, estrutura: false, moveis: true }, pronta = (id) => M.MODELOS_CASA.find((m) => m.id === id).faz(), S = (nome, x, y, w, d, mais = {}) => ({ nome, x, y, w, d, ...mais });
const monta = (c, v = {}) => { const g = D.montarCasa(c, { ...VISTA, ...v }).group; g.updateMatrixWorld(true); return g; };
const doGrupo = (g, id) => { const r = []; g.traverse((o) => { if (o.userData.peca === id) r.push(o); }); return r; }, donoDe = (o) => { for (let x = o; x; x = x.parent) if (x.userData.peca) return x.userData.peca; return null; };
const casaL = (tipo = 'duas') => M.completar(C.casaDeComodos([S('Sala', 0, 0, 5, 4.2, { junto: ['Cozinha'] }), S('Cozinha', 5, 0, 3.6, 4.2), S('Área de serviço', 8.6, 0, 2, 4.2), S('Circulação', 0, 4.2, 1.2, 6.3), S('Quarto', 1.2, 4.2, 3.3, 3.3), S('Banheiro', 1.2, 7.5, 3.3, 1.5), S('Suíte', 1.2, 9, 3.3, 3.4), S('Closet', 0, 10.5, 1.2, 1.9)], { title: 'L' }), { telhado: { tipo } });
const oito = () => { const c = C.novaCasa('Oito lados'), ps = [[2, 0], [8, 0], [10, 2], [10, 7], [8, 9], [2, 9], [0, 7], [0, 2]]; let n = c.niveis[0]; ps.forEach((a, i) => { n = C.inserirParede(n, a, ps[(i + 1) % ps.length], 'bloco14'); }); return { ...c, niveis: [C.telhadoAutomatico(n, { tipo: 'duas' })] }; };
const casas = { ...Object.fromEntries(M.MODELOS_CASA.map((m) => [m.nome, m.faz()])), 'L de duas águas': casaL(), 'L de quatro águas': casaL('quatro') };

/* Duas peças no mesmo plano, à vista: o 3D pisca quando a câmera anda. */
{
  const visiveis = (g) => {
    const planos = new Map(), ray = new THREE.Raycaster(), malhas = [];
    g.traverse((m) => { if (m.isMesh && !m.userData.semContorno && !m.material.transparent) malhas.push(m); });
    // Conta como tapado também o ponto que está dentro de um sólido: o raio precisa enxergar o avesso das faces.
    const lados = new Map(malhas.map((m) => [m.material, m.material.side])); lados.forEach((_, m) => { m.side = THREE.DoubleSide; });
    malhas.forEach((m, k) => faces(m, (a, b, c) => { const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.length() < 1e-5) return; n.normalize(); const d = n.dot(a), ch = (e) => [n.x, n.y, n.z].map((v) => Math.round(v * 200)).join() + '|' + (Math.round(d * 250) + e); for (const e of [0]) { const x = ch(e); planos.set(x, [...(planos.get(x) ?? []), { k, t: [a, b, c], n }]); } }));
    let area = 0; const onde = new Map();
    for (const ts of planos.values()) {
      if (new Set(ts.map((x) => x.k)).size < 2) continue;
      const n = ts[0].n, u = (Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).cross(n).normalize(), v = n.clone().cross(u), o = ts[0].t[0], P = (q) => { const e = q.clone().sub(o); return [e.dot(u), e.dot(v)]; }, tri = ts.map((x) => ({ k: x.k, p: x.t.map(P) }));
      const sinal = (p) => (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]), areaDe = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
      const corta = (a, b) => { const s = Math.sign(sinal(b)); return b.reduce((R, q, i) => { const r = b[(i + 1) % 3], l = (p) => s * ((r[0] - q[0]) * (p[1] - q[1]) - (r[1] - q[1]) * (p[0] - q[0])); return R.flatMap((p, j) => { const w = R[(j + 1) % R.length], x = l(p), y = l(w), t = x / (x - y), m = [p[0] + (w[0] - p[0]) * t, p[1] + (w[1] - p[1]) * t]; return x >= 0 ? (y >= 0 ? [w] : [m]) : y >= 0 ? [m, w] : []; }); }, a); };
      for (let i = 0; i < tri.length; i++) for (let j = i + 1; j < tri.length; j++) {
        // Da mesma cor lisa não se vê diferença; a face virada para o chão, embaixo de tudo, ninguém vê.
        const [ma, mb] = [malhas[tri[i].k].material, malhas[tri[j].k].material]; if (tri[i].k === tri[j].k || (!ma.map && !mb.map && ma.color.getHex() === mb.color.getHex()) || (n.y < -0.9 && Math.abs(o.y) < 0.02)) continue; const r = corta(tri[i].p, tri[j].p); if (r.length < 3) continue; const A = areaDe(r); if (A < 0.002) continue;
        const c = [0, 1].map((e) => r.reduce((s, p) => s + p[e], 0) / r.length), q = o.clone().addScaledVector(u, c[0]).addScaledVector(v, c[1]).addScaledVector(n, 0.012);
        const livre = [n, n.clone().add(new THREE.Vector3(0.2, 0.6, 0.3)), n.clone().add(new THREE.Vector3(-0.3, 0.4, -0.2))].some((d) => { ray.set(q, d.clone().normalize()); ray.far = 60; return !ray.intersectObjects(malhas, false).length; });
        if (livre) { area += A; const nome = [tri[i].k, tri[j].k].map((k) => String(donoDe(malhas[k])).slice(0, 5)).sort().join(' e '); onde.set(nome, (onde.get(nome) ?? 0) + A); }
      }
    }
    lados.forEach((s, m) => { m.side = s; });
    return [+area.toFixed(3), [...onde].map(([a, b]) => `${a}: ${b.toFixed(2)}`).slice(0, 4)];
  };
  for (const [nome, c] of Object.entries(casas)) { const r = visiveis(monta(c, { moveis: false })); t(`${nome}: nada pisca (faces à vista no mesmo plano)`, r[0] < 0.02, r); }
}

/* Aba do telhado: onde o braço corre por dentro do corpo da casa, não sai aba dele pela parede. */
{
  const dobra = (c) => c.niveis.map((n, ni) => { const g = monta(c, { moveis: false }), pol = C.analisar(n.paredes).fora.map((f) => f.poly), ts = n.telhados.filter((x) => x.tipo !== 'laje').flatMap((x) => doGrupo(g, x.id)), ray = new THREE.Raycaster(); let a = 0; if (!ts.length) return 0; const b = new THREE.Box3(); ts.forEach((o) => b.expandByObject(o));
    for (let x = b.min.x; x < b.max.x; x += 0.1) for (let z = b.min.z; z < b.max.z; z += 0.1) { if (pol.some((p) => C.dentroDe([x, z], p)) || !n.telhados.some((a, i) => n.telhados.some((b, j) => i !== j && (a.eixo === 'x' ? x > Math.max(a.x, b.x) && x < Math.min(a.x + a.w, b.x + b.w) : z > Math.max(a.y, b.y) && z < Math.min(a.y + a.d, b.y + b.d)))) || c.niveis.slice(ni + 1).some((m) => C.analisar(m.paredes).fora.some((f) => C.dentroDe([x, z], f.poly)))) continue; ray.set(new THREE.Vector3(x + 0.013, 40, z + 0.017), new THREE.Vector3(0, -1, 0)); const ys = ray.intersectObjects(ts, true).filter((h) => h.face.normal.y > 0.3).map((h) => h.point.y); if (ys.length > 1 && Math.max(...ys) - Math.min(...ys) > 0.35) a += 0.01; } return +a.toFixed(2); });
  for (const [nome, c] of Object.entries(casas)) { const r = dobra(c); t(`${nome}: a aba do braço não atravessa a parede`, r.every((x) => x < 0.1), r); }
}

/* Cumeeira e espigão: a capa aparece só onde a linha está por cima das outras peças, e a soma é a que a conta cobra. Enterrada, só no mergulho curto em que ela entra na outra água. */
{
  for (const [nome, c] of Object.entries(casas)) {
    const g = monta(c, { moveis: false }), ray = new THREE.Raycaster(), fura = []; let soma = 0;
    for (const n of c.niveis) for (const x of n.telhados.filter((y) => y.tipo !== 'laje')) {
      const malhas = (id, capa) => doGrupo(g, id).flatMap((o) => o.children.filter((m) => m.isMesh && (m.geometry.type === 'CylinderGeometry') === capa)), outras = n.telhados.filter((o) => o !== x && o.tipo !== 'laje').flatMap((o) => malhas(o.id, false));
      for (const m of malhas(x.id, true)) {
        const L = m.geometry.parameters.height, N = Math.ceil(L / 0.02); let meio = 0;
        for (let k = 0; k < N; k++) { const p = new THREE.Vector3(0, ((k + 0.5) / N - 0.5) * L, 0).applyMatrix4(m.matrixWorld); ray.set(new THREE.Vector3(p.x, p.y + 20, p.z), new THREE.Vector3(0, -1, 0)); const alto = Math.max(-9, ...ray.intersectObjects(outras, false).filter((h) => h.face.normal.y > 0.3).map((h) => h.point.y - p.y)); if (alto < 0.012) soma += L / N; else if (alto < 0.07) meio += L / N; }
        if (meio > 0.75) fura.push(+meio.toFixed(2));
      }
    }
    t(`${nome}: nenhuma cumeeira fura o telhado vizinho`, !fura.length, fura); const q = qtd(c, 'cumeeira'); t(`${nome}: cumeeira e espigão, 3D e conta iguais`, Math.abs(soma - q) < 0.1 + q * 0.02, [+soma.toFixed(2), +q.toFixed(2)]);
  }
}

/* Nada fica no ar: muro, parede solta, pilar e escada do quintal encostam no chão. */
{
  const c0 = pronta('dois'); let n = c0.niveis[0]; n = C.inserirParede(n, [10, -1], [10, 11], 'muro'); n = C.inserirParede(n, [12, 2], [12, 6], 'bloco14');
  n = { ...n, pilares: [...n.pilares, { id: 'pq', p: [13.5, 3], w: 0.14, d: 0.26 }], escadas: [{ id: 'eq', p: [16, 4], w: 0.9, tipo: 'reta', rot: 0 }] };
  const g = monta({ ...c0, niveis: [n] }), pe = (id) => { const b = new THREE.Box3(); doGrupo(g, id).forEach((o) => b.expandByObject(o)); return +b.min.y.toFixed(3); };
  const m = n.paredes.find((p) => p.tipo === 'muro' && p.a[0] === 10), w = n.paredes.find((p) => p.a[0] === 12 && p.b[0] === 12); t('muro, parede solta, pilar e escada do quintal encostam na grama', [m.id, w.id, 'pq', 'eq'].every((id) => pe(id) <= 0.013), [m.id, w.id, 'pq', 'eq'].map(pe));
  for (const [nome, c] of Object.entries(casas)) { const g = monta(c), poly = C.analisar(c.niveis[0].paredes).fora.map((f) => f.poly), soltos = c.niveis[0].pilares.filter((p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([a, b]) => !poly.some((q) => C.dentroDe([p.p[0] + (a * p.w) / 2.1, p.p[1] + (b * p.d) / 2.1], q)))).filter((p) => doGrupo(g, p.id).length), alto = soltos.filter((p) => { const b = new THREE.Box3(); doGrupo(g, p.id).forEach((o) => b.expandByObject(o)); return b.min.y > 0.013; }); t(`${nome}: pilar na borda do piso desce até o chão`, !alto.length, [soltos.length, alto.length]); }
  const so = monta({ ...c0, niveis: [n] }, { modo: 'so' }), b = new THREE.Box3(); doGrupo(so, 'pq').forEach((o) => b.expandByObject(o)); t('só o pavimento escolhido: também encosta', b.min.y <= 0.013, b.min.y);
}

/* O último degrau encosta no piso de cima, em qualquer pé-direito. */
{
  const vaos = [], s0 = pronta('sobrado'); for (const tipo of ['reta', 'U']) for (let h = 2.4; h < 3.35; h += 0.05) {
    const c = { ...s0, niveis: s0.niveis.map((n, i) => (i ? n : { ...n, h: +h.toFixed(2), escadas: [{ ...n.escadas[0], tipo, rot: 0, p: [3, 5] }] })) }, e = c.niveis[0].escadas[0], H = C.alturaDaEscada(c, 0), m = C.escadaMedidas(e, H), o = doGrupo(monta(c), e.id)[0], y0 = C.basesDe(c)[0], alto = y0 + m.espelho * (m.degraus - 1); let z0 = 9, z1 = -9;
    faces(o, (a, b, d) => { if ([a, b, d].every((q) => Math.abs(q.y - alto) < 0.002)) for (const q of [a, b, d]) { z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); } }); const cx = C.caixaDaEscada(e, H).map((q) => q[1]), falta = tipo === 'reta' ? z0 - Math.min(...cx) : Math.max(...cx) - z1; if (falta > 0.03) vaos.push([tipo, +h.toFixed(2), +falta.toFixed(3)]);
  }
  t('o último degrau encosta no piso de cima', !vaos.length, vaos.slice(0, 6));
}

/* Bancada embaixo da janela não ganha armário por cima dela. */
{
  for (const [nome, c] of Object.entries(casas)) { const g = monta(c), ruins = []; c.niveis.forEach((n, ni) => { const y0 = C.basesDe(c)[ni]; for (const o of n.aberturas.filter((x) => x.tipo === 'janela')) { const p = n.paredes.find((w) => w.id === o.parede), q = C.centroAbertura(p, o), u = [(p.b[0] - p.a[0]) / C.compDe(p), (p.b[1] - p.a[1]) / C.compDe(p)], pias = n.moveis.filter((m) => m.tipo === 'pia').flatMap((m) => doGrupo(g, m.id)); if (!pias.length) continue; for (const lado of [1, -1]) for (const f of [-0.35, 0, 0.35]) { const ray = new THREE.Raycaster(new THREE.Vector3(q[0] + u[0] * f * o.w, y0 + o.peit + o.h * 0.75, q[1] + u[1] * f * o.w), new THREE.Vector3(-u[1] * lado, 0, u[0] * lado), 0.05, 0.9); if (ray.intersectObjects(pias, true).length) ruins.push([n.nome, o.w, f]); } } }); t(`${nome}: a janela da pia fica livre`, !ruins.length, ruins.slice(0, 3)); }
  const c = pronta('kitnet'), semJ = { ...c, niveis: c.niveis.map((n) => ({ ...n, aberturas: n.aberturas.filter((o) => o.tipo !== 'janela') })) }, pia = c.niveis[0].moveis.find((m) => m.tipo === 'pia' && m.w >= 1.5) , topo = (x) => { const b = new THREE.Box3(); doGrupo(monta(x), pia.id).forEach((o) => b.expandByObject(o)); return b.max.y; }; if (pia) t('sem janela atrás, a bancada continua com o armário alto', topo(semJ) > 2, topo(semJ));
}

/* Muro que sai do canto: a quina da casa sobe inteira até o topo. */
{
  const c0 = M.MODELOS_CASA[1].faz(), base = c0.niveis[0], X = Math.max(...base.paredes.flatMap((p) => [p.a[0], p.b[0]])), cobre = (n) => { const g = monta({ ...c0, niveis: [n] }, { telhado: false, moveis: false }), ray = new THREE.Raycaster(), ms = []; n.paredes.filter((p) => p.tipo !== 'muro').forEach((p) => doGrupo(g, p.id).forEach((o) => o.traverse((x) => x.isMesh && ms.push(x)))); let v = 0, tot = 0; for (let x = X - 0.07; x < X + 0.07; x += 0.01) for (let z = -0.07; z < 0.07; z += 0.01) { tot++; ray.set(new THREE.Vector3(x + 0.0033, 9, z + 0.0021), new THREE.Vector3(0, -1, 0)); const h = ray.intersectObjects(ms, false)[0]; if (h && h.point.y > 2.5) v++; } return v / tot; };
  t('canto sem muro: 100% coberto', cobre(base) > 0.98, cobre(base)); for (const [nome, ate] of [['reto', [X + 2.3, 0]], ['a 45°', [X + 2, -2]], ['para trás', [X, -2]]]) { const r = cobre(C.inserirParede(base, [X, 0], ate, 'muro')); t(`muro ${nome} saindo do canto não corta a quina`, r > 0.98, +r.toFixed(2)); }
  const um = C.inserirParede(C.inserirParede({ ...C.novaCasa().niveis[0] }, [0, 0], [4, 0], 'bloco14'), [4, 0], [4, 3], 'muro'), g = monta({ ...C.novaCasa(), niveis: [um] }), ray = new THREE.Raycaster(); let v = 0, tot = 0; for (let x = 3.935; x < 4.07; x += 0.01) for (let z = -0.065; z < 0.07; z += 0.01) { tot++; ray.set(new THREE.Vector3(x + 0.0033, 9, z + 0.0021), new THREE.Vector3(0, -1, 0)); if (ray.intersectObjects(doGrupo(g, um.paredes.find((p) => p.tipo !== 'muro').id), true)[0]?.point.y > 2.5) v++; } t('parede que vira muro: a ponta dela fecha a quina', v / tot > 0.95, +(v / tot).toFixed(2));
}

/* A empena acaba onde a parede acaba. */
{
  const c = oito(), n = c.niveis[0], g = monta(c), tel = n.telhados[0], ray = new THREE.Raycaster(), y = C.basesDe(c)[0] + n.h + (C.ESP_LAJE[n.laje] || 0) + 0.35, X = tel.eixo === 'x', em = []; for (let v = 0.3; v < (X ? 9 : 10); v += 0.2) { const o = X ? new THREE.Vector3(30, y, v) : new THREE.Vector3(v, y, 30), d = X ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 0, -1); ray.set(o, d); const h = ray.intersectObjects(doGrupo(g, tel.id), true).find((h) => Math.abs(X ? h.face.normal.x : h.face.normal.z) > 0.9 && h.object.material.color.getHexString() === 'f0ece4'); if (h) em.push(+v.toFixed(1)); }
  const [de, ate] = X ? [2, 7] : [2, 8]; t('casa de oito lados: a empena só existe em cima da parede', em.length > 3 && Math.min(...em) >= de - 0.15 && Math.max(...em) <= ate + 0.15, [em[0], em.at(-1), de, ate]);
  // A conta cobra o mesmo triângulo que o 3D mostra: uma face de cada lado da parede.
  const area = (c, n, tel) => { let a = 0; doGrupo(monta(c), tel.id).forEach((o) => o.children.filter((m) => m.isMesh && m.material.color.getHexString() === 'f0ece4').forEach((m) => faces(m, (p, q, r) => { const v = q.clone().sub(p).cross(r.clone().sub(p)); if (Math.abs(tel.eixo === 'x' ? v.x : v.z) > 0.9 * v.length()) a += v.length() / 4; }))); return a; };
  for (const [nome, x] of Object.entries({ ...casas, 'oito lados': oito() })) for (const m of x.niveis) for (const tel of m.telhados.filter((q) => q.tipo === 'duas')) { const a = area(x, m, tel), b = K.levantar(x).filter((l) => l.peca === tel.id && l.insumo === 'assentar').reduce((s, l) => s + l.qtd, 0); t(`${nome}: empena, 3D e conta iguais`, Math.abs(a - b) < 0.05 + b * 0.02, [+a.toFixed(2), +b.toFixed(2)]); }
}

/* Enquadrar: a casa inteira cabe, em qualquer formato de tela e de qualquer lado. */
{
  const A = await import('../src/three/mira.ts'), ruins = [], pequenas = [], DIR = { canto: [1, 0.75, 1.1], frente: [0, 0.35, 1], 'de cima': [0, 1, 0.001], 'por trás': [-1, 0.3, -0.6] };
  for (const [nome, c] of Object.entries(casas)) for (const modo of ['pilha', 'separado']) { const g = monta(c, { modo }), box = new THREE.Box3(); g.children.forEach((x) => { if (!x.userData.decor) box.expandByObject(x); }); for (const [v, d] of Object.entries(DIR)) for (const aspecto of [0.46, 0.75, 1, 1.6, 2.4]) { const cam = new THREE.PerspectiveCamera(38, aspecto, 0.1, 2000), r = A.enquadrar(box, new THREE.Vector3(...d), cam); cam.position.copy(r.pos); cam.lookAt(r.alvo); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); const ps = A.cantos(box).map((q) => q.project(cam)), xs = ps.map((q) => q.x), ys = ps.map((q) => q.y), L = Math.max(...xs) - Math.min(...xs), H = Math.max(...ys) - Math.min(...ys); if (Math.min(...xs) < -0.96 || Math.max(...xs) > 0.96 || Math.min(...ys) < -0.96 || Math.max(...ys) > 0.86 || ps.some((q) => q.z > 1)) ruins.push([nome, modo, v, aspecto, ...[Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((x) => +x.toFixed(2))]); if (L < 1.6 && H < 1.45) pequenas.push([nome, modo, v, aspecto, +L.toFixed(2), +H.toFixed(2)]); if (!A.cabe(box, cam)) ruins.push([nome, 'cabe() diz que não', v, aspecto]); } }
  t('a casa inteira cabe na tela, com lugar para os botões', !ruins.length, [ruins.length, ruins.slice(0, 4)]); t('e ocupa a tela, sem sobra grande', !pequenas.length, [pequenas.length, pequenas.slice(0, 4)]);
}

/* Com Estrutura ligada, o clique pega o que se vê através da parede. */
{
  const A = await import('../src/three/mira.ts');
  for (const id of [1, 3]) { const c = M.MODELOS_CASA[id].faz(), g = monta(c, { estrutura: true, telhado: false }), ray = new THREE.Raycaster(), olho = new THREE.Vector3(25, 18, 28), alvos = c.niveis.flatMap((n) => [...n.pilares, ...n.vigas].map((x) => x.id)); let vistos = 0, certos = 0;
    for (const a of alvos) { const o = doGrupo(g, a)[0]; if (!o) continue; const b = new THREE.Box3().expandByObject(o), q = b.getCenter(new THREE.Vector3()); ray.set(olho, q.clone().sub(olho).normalize()); const hs = ray.intersectObject(g, true), solido = hs.find((h) => !h.object.material.userData.fantasma); if (!solido || donoDe(solido.object) !== a) continue; vistos++; if (donoDe(A.acertoVisto(hs)?.object) === a) certos++; } t(`${c.title}: pilar e viga à vista abrem no clique`, vistos > 8 && certos === vistos, [vistos, certos]);
    // Atrás da parede transparente só há chão: quem abre é ela.
    const w = c.niveis[0].paredes.filter((p) => C.espDe(p) > 0.1).flatMap((p) => [0.2, 0.35, 0.5, 0.65, 0.8].flatMap((k) => [0.6, 1.2, 1.8, 2.3].map((y) => { ray.set(olho, new THREE.Vector3(p.a[0] + (p.b[0] - p.a[0]) * k, 0.15 + y, p.a[1] + (p.b[1] - p.a[1]) * k).sub(olho).normalize()); const hs = ray.intersectObject(g, true), s = hs.find((h) => !h.object.material.userData.fantasma); return s?.object.userData.fundo && donoDe(hs[0].object) === p.id ? donoDe(A.acertoVisto(hs).object) === p.id : null; }))).filter((x) => x != null); t(`${c.title}: a parede transparente continua clicável onde só há chão atrás`, w.length > 2 && w.every(Boolean), [w.length, w.filter(Boolean).length]); }
}

console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-3d: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
