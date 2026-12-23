// 0.41: a mesma pelúcia do guarda em todos os novelos (docs do kit, Parte B).
// - nenhuma ponta solta no contorno da cabeça, em textura, comprimento e forma;
// - o topete de novelos antigos continua salvo, mas não muda o desenho; o editor não oferece mais;
// - um WebGL só para muitos novelos; o objeto muda o desenho; cada humor tem uma pose (dormindo também);
// - um engasgo não tira o pelo, um gesto de cada vez, e sem ninguém à vista nada roda;
// - computador sem placa de vídeo: o guarda vira foto e os novelos ficam na pose parada, sem prender a janela.
// Uso: npx vite --port 5174 & node tests/pelucia-0.41.mjs   (ou VITE_URL=http://localhost:5174)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
let URL_ = process.env.VITE_URL, vite;
if (!URL_) { vite = spawn('npx', ['vite', '--port', '5179', '--strictPort'], { stdio: 'ignore' }); URL_ = 'http://localhost:5179'; for (let i = 0; i < 60; i++) { if (await fetch(URL_).then(() => true, () => false)) break; await new Promise((r) => setTimeout(r, 500)); } }
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const abrir = async (semDesenho = false) => {
  const p = await b.newPage(); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await p.route('**/pagina-vazia', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(URL_ + '/pagina-vazia');
  await p.evaluate((semDesenho) => {
    // Onde só o ritmo importa, a placa não desenha nada: o teste fica rápido e não depende dela.
    if (semDesenho) for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (C?.prototype[f]) C.prototype[f] = () => {};
    let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; window.semear = () => { s = 7; };
    window.quadros = []; window.requestAnimationFrame = (f) => { window.quadros.push(f); return window.quadros.length; }; window.cancelAnimationFrame = () => { window.quadros.length = 0; };
    // Os novelos que não couberam na hora aparecem nos quadros seguintes: roda até ninguém pedir mais.
    window.assenta = (max = 300) => { let i = 0; for (; window.quadros.length && i < max; i++) for (const f of window.quadros.splice(0)) f(performance.now()); return i; };
    /** Quanto do quadradinho está pintado (0 a 1): foto em branco não serve de prova. */
    window.cheio = (cv) => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) n++; return n / (cv.width * cv.height); };
    const orig = HTMLCanvasElement.prototype.getContext; window.webgls = 0; const vistos = new Set();
    HTMLCanvasElement.prototype.getContext = function (t, ...r) { const c = orig.call(this, t, ...r); if (/webgl/.test(t) && c && !vistos.has(this)) { vistos.add(this); window.webgls++; } return c; };
  }, semDesenho);
  return p;
};
const contorno = async () => {
  const p = await abrir();
  const r = await p.evaluate(async () => {
    const m = await import('/src/three/pelucia.ts'), n = await import('/src/data/novelos.ts');
    const base = n.normAvatar({ pelo: 'coral', forma: 'bola', bicho: 'novelo', textura: 'pelucia', acessorio: 'nenhum', comprimento: 2, olhos: 'redondos', sobrancelha: 'nenhuma', bochecha: false, barriga: false, topete: 'liso' });
    const T = 150, casos = [];
    for (const textura of n.TEXTURAS) for (const comprimento of [1, 3]) casos.push({ ...base, topete: ['arrepiado', 'liso', 'cacho', 'arrepiado', 'franja', 'arrepiado'][casos.length], textura, comprimento, forma: n.FORMAS[casos.length % 4], pelo: n.PELOS[casos.length * 2] });
    const out = [];
    for (const a of casos) {
      const cv = document.createElement('canvas'), v = m.montarPelucia(cv, a, T, 'parado', true); if (!v) { out.push(['sem 3D']); continue; }
      window.assenta(); const pintado = window.cheio(cv);
      const d = cv.getContext('2d').getImageData(0, 0, T, T).data, topo = [];
      for (let x = 0; x < T; x++) { let y = 0; while (y < T && d[(y * T + x) * 4 + 3] < 60) y++; topo.push(y); }
      // Só a cabeça: colunas do meio. Uma ponta solta é uma coluna bem mais alta que as vizinhas dos dois lados.
      let ponta = 0, serra = 0; for (let x = Math.round(T * 0.34); x < T * 0.66; x++) { ponta = Math.max(ponta, Math.min(topo[x - 3] - topo[x], topo[x + 3] - topo[x])); serra += Math.abs(topo[x - 1] - 2 * topo[x] + topo[x + 1]); }
      // Fiapo solto no ar: pixel de cima separado do corpo por um buraco.
      let solto = 0; for (let x = Math.round(T * 0.3); x < T * 0.7; x++) { let y = topo[x]; while (y < T && d[(y * T + x) * 4 + 3] >= 20) y++; if (y < T * 0.6) solto++; }
      out.push([a.textura, a.comprimento, a.forma, ponta, solto, serra, pintado]); v.soltar();
    }
    return { out, webgls: window.webgls };
  });
  if (process.argv.includes('--medidas')) console.log(JSON.stringify(r.out));
  // serra: o quanto o topo da cabeça sobe e desce de uma coluna para a outra (pelo assentado fica bem abaixo de 40)
  for (const [t, c, f, ponta, solto, serra, pintado] of r.out) ok(pintado > 0.25 && ponta <= 2 && solto === 0 && serra < 40, `ponta solta na cabeça: ${t} ${c} ${f} (ponta ${ponta}, soltos ${solto}, serra ${serra}, pintado ${pintado})`);
  ok(r.out.length === 6, 'faltaram casos: ' + r.out.length);
  await p.close();
};
const avatares = async () => {
  const p = await abrir();
  const r = await p.evaluate(async () => {
    const m = await import('/src/three/pelucia.ts'), n = await import('/src/data/novelos.ts');
    let brancos = 0; const foto = (a, h = 'parado') => { window.semear(); const cv = document.createElement('canvas'), v = m.montarPelucia(cv, a, 58, h, true); window.assenta(); if (window.cheio(cv) < 0.25) brancos++; const u = cv.toDataURL(); v?.soltar(); return u; };
    const desp = n.OFICIOS.find((o) => o.id === 'despachante').avatar;
    const antigo = n.normAvatar({ ...desp, topete: 'arrepiado' });
    const objetos = new Set(n.ACESSORIOS.map((acessorio) => foto({ ...desp, acessorio }))).size, humores = new Set(['parado', 'trabalhando', 'esperando', 'feliz', 'triste', 'dormindo'].map((h) => foto(desp, h))).size;
    // muitos de uma vez, no mesmo WebGL
    const cvs = Array.from({ length: 24 }, () => document.createElement('canvas')), vs = cvs.map((cv, i) => m.montarPelucia(cv, n.OFICIOS[i % 7].avatar, 30, 'parado', true)); window.assenta();
    const res = { pintados: cvs.filter((cv) => window.cheio(cv) > 0.25).length, guardaTopete: antigo.topete, igual: foto(antigo) === foto(desp), objetos, humores, vivos: vs.filter(Boolean).length, webgls: window.webgls, oficios: new Set(n.OFICIOS.map((o) => foto(o.avatar))).size, brancos };
    vs.forEach((v) => v?.soltar()); return res;
  });
  ok(r.guardaTopete === 'arrepiado' && r.igual, 'novelo antigo com topete abre igual, sem espetar: ' + JSON.stringify(r));
  ok(r.brancos === 0 && r.objetos === 8 && r.humores === 6 && r.oficios === 7, 'cada objeto, humor e ofício tem o seu desenho: ' + JSON.stringify(r));
  ok(r.vivos === 24 && r.pintados === 24 && r.webgls === 1, 'um WebGL só para 24 novelos: ' + JSON.stringify(r));
  await p.close();
};
const lento = async () => {
  const p = await abrir();
  const r = await p.evaluate(async () => {
    const m = await import('/src/three/pelucia.ts'), g = await import('/src/three/guarda.ts'), n = await import('/src/data/novelos.ts');
    // Computador sem placa de vídeo: cada desenho copiado para a tela custa 450 ms no relógio.
    let agora = performance.now(); const real = performance.now.bind(performance), D = CanvasRenderingContext2D.prototype, copia = D.drawImage; performance.now = () => agora; D.drawImage = function (...a) { agora += 450; return copia.apply(this, a); };
    const roda = (k) => { let i = 0; for (; i < k; i++) { const fs = window.quadros.splice(0); if (!fs.length) break; agora += 16; const t = agora; for (const f of fs) f(t); } return i; };
    const cv = document.createElement('canvas'), c1 = document.createElement('canvas'); document.body.append(cv, c1); let caiu = 0; m.aoDesligar(() => caiu++);
    m.montarPelucia(cv, n.OFICIOS[1].avatar, 100, 'parado', false); const qN = roda(40), pintado = window.cheio(cv);
    m.montarPelucia(c1, n.OFICIOS[2].avatar, 100, 'parado', false); const qOutro = roda(40), outro = window.cheio(c1);
    window.quadros.length = 0; let foto = 0; const g1 = document.createElement('canvas'), g2 = document.createElement('canvas'); document.body.append(g1, g2);
    const vivo = !!g.montarGuarda(g1, 60, 'fechado', false, () => foto++), qG = roda(40), depois = g.montarGuarda(g2, 60, 'fechado', false, () => foto++), qD = roda(40);
    performance.now = real; D.drawImage = copia; return { caiu, qN, pintado, qOutro, outro, vivo, foto, qG, depois: !!depois, qD, tem: m.temPelucia() };
  });
  ok(r.qN <= 14 && r.qOutro <= 2 && r.pintado > 0.25 && r.outro > 0.25 && r.caiu === 0 && r.tem, 'novelos: sem placa de vídeo, ficam na pose parada em poucos quadros, e o próximo já nasce parado: ' + JSON.stringify(r));
  ok(r.vivo && r.foto === 1 && r.qG <= 8, 'guarda: sem placa de vídeo, vira foto em poucos quadros: ' + JSON.stringify(r));
  ok(!r.depois && r.qD === 0, 'guarda: o próximo já nasce na foto, sem travar de novo: ' + JSON.stringify(r));
  await p.close();
};
/** Um engasgo não estraga o pelo; o gesto não fica preso com quem saiu da tela; sem ninguém à vista, nada roda. */
const ritmo = async () => {
  const p = await abrir(true);
  const r = await p.evaluate(async () => {
    let avisa; window.IntersectionObserver = class { constructor(f) { avisa = (cv, v) => f([{ target: cv, isIntersecting: v }]); } observe() {} unobserve() {} disconnect() {} };
    const g = await import('/src/three/guarda.ts'), m = await import('/src/three/pelucia.ts'), n = await import('/src/data/novelos.ts');
    // Relógio do teste: cada quadro anda o que a gente mandar.
    let t = performance.now(); const real = performance.now.bind(performance); performance.now = () => t;
    const roda = (k, passo = 16) => { let i = 0; for (; i < k; i++) { const fs = window.quadros.splice(0); if (!fs.length) break; t += passo; for (const f of fs) f(t); } return i; };
    const vivos = [], quali = [], P = m.Pelucia.prototype, passo = P.passo, qualidade = P.qualidade;
    P.passo = function (...a) { if (!a[4] && !vivos.includes(this)) vivos.push(this); return passo.apply(this, a); }; P.qualidade = function (q) { quali.push(q); return qualidade.call(this, q); };
    const monta = () => { const cv = document.createElement('canvas'); document.body.append(cv); m.montarPelucia(cv, n.OFICIOS[1].avatar, 100, 'parado'); return cv; };
    const c1 = monta(), c2 = monta(); roda(20); const [a, z] = vivos, dois = vivos.length;
    // Um gesto de cada vez: enquanto um faz o dele, o outro espera; e quem sai da tela não segura a vez.
    a.gesto = 0; z.gesto = 99; roda(6); const comecou = a.gestoT < 1; z.gesto = 0; roda(20); const esperou = z.gestoT > 90;
    avisa(c1, false); let passou = false; for (let i = 0; i < 40 && !passou; i++) { roda(25); passou = z.gestoT < 1; } avisa(c1, true); roda(2);
    // Um engasgo de meio segundo não tira o pelo; lento de verdade, o tempo todo, tira.
    roda(90); quali.length = 0; roda(1, 500); roda(90); const engasgo = Math.min(1, ...quali); roda(90, 60); const lento = Math.min(1, ...quali);
    avisa(c1, false); avisa(c2, false); const sobra = roda(20); avisa(c2, true); const volta = roda(5);
    // O guarda que falha logo no primeiro desenho avisa e devolve nada: fica a foto.
    window.quadros.length = 0; let falhou = 0; const c3 = document.createElement('canvas'); c3.getContext('2d').drawImage = () => { throw new Error('placa falhou'); };
    const nulo = g.montarGuarda(c3, 60, 'fechado', false, () => falhou++) === null;
    performance.now = real; return { dois, comecou, esperou, passou, engasgo, lento, sobra, volta, nulo, falhou };
  });
  ok(r.dois === 2 && r.comecou && r.esperou && r.passou, 'um gesto de cada vez, e quem sai da tela não segura a vez: ' + JSON.stringify(r));
  ok(r.engasgo === 1 && r.lento < 1, 'um engasgo não tira o pelo; lentidão de verdade tira: ' + JSON.stringify(r));
  ok(r.sobra <= 2 && r.volta === 5, 'sem novelo à vista a animação para, e volta quando ele aparece: ' + JSON.stringify(r));
  ok(r.nulo && r.falhou === 1, 'guarda que falha no primeiro desenho devolve nada: ' + JSON.stringify(r));
  await p.close();
};
// Dá para pedir uma parte só: node tests/pelucia-0.41.mjs lento
const partes = { contorno, avatares, lento, ritmo }, pediu = process.argv.slice(2).filter((x) => partes[x]);
await Promise.all((pediu.length ? pediu : Object.keys(partes)).map((k) => { const ini = Date.now(); return partes[k]().catch((e) => erros.push('falhou: ' + String(e).slice(0, 500))).then(() => { if (process.argv.includes('--medidas')) console.log(k, ((Date.now() - ini) / 1000).toFixed(1) + ' s'); }); }));
const { readFileSync } = await import('node:fs');
ok(!/Topete/.test(readFileSync('src/components/NoveloUI.tsx', 'utf8') + readFileSync('src/components/NoveloAvatar.tsx', 'utf8')), 'o editor não oferece topete e o desenho simples não tem topete');
await b.close(); vite?.kill();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') + `\npelucia-0.41: ${erros.length} falha(s)` : 'pelucia-0.41: sem erros'); process.exit(erros.length ? 1 : 0);
