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
  // cada laje desenha também o piso dela, de 3 cm: sai da conta do volume. O rufo em cima da mureta tem 3,5 cm e passa 3 cm de cada lado.
  const metros = (c) => { const por = montar(c); return c.niveis.reduce((s, n) => s + n.telhados.filter((x) => x.tipo === 'laje').reduce((r, x) => r + ((por.get(x.id) ?? []).reduce((v, o) => v + volume(o), 0) - x.w * x.d * 0.03) / (0.15 * 0.5 + 0.21 * 0.035), 0), 0); };
  const casos = { 'uma laje só': nu([{ x: 0, y: 0, w: 8, d: 6 }]), 'em L': nu([{ x: 0, y: 0, w: 8, d: 6 }, { x: 5, y: 6, w: 3, d: 4 }]), 'em L pelo outro lado': nu([{ x: 0, y: 0, w: 8, d: 4 }, { x: 0, y: 4, w: 5, d: 3 }]), 'andar de cima encostado': nu([{ x: 5, y: 0, w: 3, d: 6 }], { nome: 'Quarto', x: 0, y: 0, w: 5, d: 6 }), 'andar de cima em metade do lado': nu([{ x: 5, y: 0, w: 3, d: 6 }], { nome: 'Quarto', x: 0, y: 0, w: 5, d: 3 }), ...Object.fromEntries(M.MODELOS_CASA.map((m) => [m.nome, m.faz()])) };
  for (const [nome, c] of Object.entries(casos)) { const a = metros(c), b = qtd(c, 'platibanda'); t(`mureta da laje, ${nome}: 3D e conta iguais`, Math.abs(a - b) < 0.45 + b * 0.03, [+a.toFixed(2), +b.toFixed(2)]); }
}

console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-3d: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
