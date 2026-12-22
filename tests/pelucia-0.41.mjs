// 0.41: a mesma pelúcia do guarda em todos os novelos (docs do kit, Parte B).
// - nenhuma ponta solta no contorno da cabeça, em textura, comprimento e forma;
// - o topete de novelos antigos continua salvo, mas não muda o desenho; o editor não oferece mais;
// - um WebGL só para muitos novelos; o objeto muda o desenho; cada humor tem uma pose;
// - computador sem placa de vídeo: o guarda vira foto e os novelos viram desenho simples, sem travar.
// Uso: npx vite --port 5174 & node tests/pelucia-0.41.mjs   (ou VITE_URL=http://localhost:5174)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
let URL_ = process.env.VITE_URL, vite;
if (!URL_) { vite = spawn('npx', ['vite', '--port', '5179', '--strictPort'], { stdio: 'ignore' }); URL_ = 'http://localhost:5179'; for (let i = 0; i < 60; i++) { if (await fetch(URL_).then(() => true, () => false)) break; await new Promise((r) => setTimeout(r, 500)); } }
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const abrir = async () => {
  const p = await b.newPage(); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await p.route('**/pagina-vazia', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(URL_ + '/pagina-vazia');
  await p.evaluate(() => {
    let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; window.semear = () => { s = 7; };
    window.quadros = []; window.requestAnimationFrame = (f) => { window.quadros.push(f); return window.quadros.length; };
    const orig = HTMLCanvasElement.prototype.getContext; window.webgls = 0; const vistos = new Set();
    HTMLCanvasElement.prototype.getContext = function (t, ...r) { const c = orig.call(this, t, ...r); if (/webgl/.test(t) && c && !vistos.has(this)) { vistos.add(this); window.webgls++; } return c; };
  });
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
      const d = cv.getContext('2d').getImageData(0, 0, T, T).data, topo = [];
      for (let x = 0; x < T; x++) { let y = 0; while (y < T && d[(y * T + x) * 4 + 3] < 60) y++; topo.push(y); }
      // Só a cabeça: colunas do meio. Uma ponta solta é uma coluna bem mais alta que as vizinhas dos dois lados.
      let ponta = 0, serra = 0; for (let x = Math.round(T * 0.34); x < T * 0.66; x++) { ponta = Math.max(ponta, Math.min(topo[x - 3] - topo[x], topo[x + 3] - topo[x])); serra += Math.abs(topo[x - 1] - 2 * topo[x] + topo[x + 1]); }
      // Fiapo solto no ar: pixel de cima separado do corpo por um buraco.
      let solto = 0; for (let x = Math.round(T * 0.3); x < T * 0.7; x++) { let y = topo[x]; while (y < T && d[(y * T + x) * 4 + 3] >= 20) y++; if (y < T * 0.6) solto++; }
      out.push([a.textura, a.comprimento, a.forma, ponta, solto, serra]); v.soltar();
    }
    return { out, webgls: window.webgls };
  });
  if (process.argv.includes('--medidas')) console.log(JSON.stringify(r.out));
  // serra: o quanto o topo da cabeça sobe e desce de uma coluna para a outra (pelo assentado fica bem abaixo de 40)
  for (const [t, c, f, ponta, solto, serra] of r.out) ok(ponta <= 2 && solto === 0 && serra < 40, `ponta solta na cabeça: ${t} ${c} ${f} (ponta ${ponta}, soltos ${solto}, serra ${serra})`);
  ok(r.out.length === 6, 'faltaram casos: ' + r.out.length);
  await p.close();
};
const avatares = async () => {
  const p = await abrir();
  const r = await p.evaluate(async () => {
    const m = await import('/src/three/pelucia.ts'), n = await import('/src/data/novelos.ts');
    const foto = (a, h = 'parado') => { window.semear(); const cv = document.createElement('canvas'), v = m.montarPelucia(cv, a, 58, h, true); const u = cv.toDataURL(); v?.soltar(); return u; };
    const desp = n.OFICIOS.find((o) => o.id === 'despachante').avatar;
    const antigo = n.normAvatar({ ...desp, topete: 'arrepiado' });
    const objetos = new Set(n.ACESSORIOS.map((acessorio) => foto({ ...desp, acessorio }))).size, humores = new Set(['parado', 'trabalhando', 'esperando', 'feliz', 'triste'].map((h) => foto(desp, h))).size;
    // muitos de uma vez, no mesmo WebGL
    const vs = Array.from({ length: 24 }, (_, i) => m.montarPelucia(document.createElement('canvas'), n.OFICIOS[i % 7].avatar, 30, 'parado', true));
    const res = { guardaTopete: antigo.topete, igual: foto(antigo) === foto(desp), objetos, humores, vivos: vs.filter(Boolean).length, webgls: window.webgls, oficios: new Set(n.OFICIOS.map((o) => foto(o.avatar))).size };
    vs.forEach((v) => v?.soltar()); return res;
  });
  ok(r.guardaTopete === 'arrepiado' && r.igual, 'novelo antigo com topete abre igual, sem espetar: ' + JSON.stringify(r));
  ok(r.objetos === 8 && r.humores === 5 && r.oficios === 7, 'cada objeto, humor e ofício tem o seu desenho: ' + JSON.stringify(r));
  ok(r.vivos === 24 && r.webgls === 1, 'um WebGL só para 24 novelos: ' + JSON.stringify(r));
  await p.close();
};
const lento = async () => {
  const p = await abrir();
  const r = await p.evaluate(async () => {
    const m = await import('/src/three/pelucia.ts'), g = await import('/src/three/guarda.ts'), n = await import('/src/data/novelos.ts');
    // Relógio falso: cada quadro "demora" 400 ms.
    let agora = performance.now(), dentro = false; const real = performance.now.bind(performance); performance.now = () => (dentro ? (agora += 400) : agora);
    let t = agora; const roda = (k) => { let i = 0; for (; i < k; i++) { const fs = window.quadros.splice(0); if (!fs.length) break; t += 1000; dentro = true; for (const f of fs) f(t); dentro = false; agora = t; } return i; };
    const cv = document.createElement('canvas'); document.body.append(cv); let caiu = 0; m.aoDesligar(() => caiu++);
    m.montarPelucia(cv, n.OFICIOS[1].avatar, 30, 'parado', false); const qN = roda(40);
    window.quadros.length = 0; let foto = 0; const c2 = document.createElement('canvas'); document.body.append(c2); g.montarGuarda(c2, 60, 'fechado', false, () => foto++); const qG = roda(40);
    performance.now = real; return { caiu, qN, foto, qG, tem: m.temPelucia() };
  });
  ok(r.caiu === 1 && !r.tem && r.qN <= 14, 'novelos: sem placa de vídeo, vira desenho simples em poucos quadros: ' + JSON.stringify(r));
  ok(r.foto === 1 && r.qG <= 8, 'guarda: sem placa de vídeo, vira foto em poucos quadros: ' + JSON.stringify(r));
  await p.close();
};
/** Um engasgo não estraga o pelo; o gesto não fica preso com quem saiu da tela; sem ninguém à vista, nada roda. */
const ritmo = async () => {
  const p = await abrir();
  const r = await p.evaluate(async () => {
    let avisa; window.IntersectionObserver = class { constructor(f) { avisa = (cv, v) => f([{ target: cv, isIntersecting: v }]); } observe() {} unobserve() {} disconnect() {} };
    const m = await import('/src/three/pelucia.ts'), g = await import('/src/three/guarda.ts'), n = await import('/src/data/novelos.ts');
    let agora = performance.now(), custo = 0, dentro = false; const real = performance.now.bind(performance); performance.now = () => (dentro ? (agora += custo) : agora);
    let t = agora; const roda = (k, c = 0) => { let i = 0; for (; i < k; i++) { const fs = window.quadros.splice(0); if (!fs.length) break; t += 250; custo = c; dentro = true; for (const f of fs) f(t); dentro = false; agora = t; } return i; };
    const vivos = [], quali = [], P = m.Pelucia.prototype, passo = P.passo, qualidade = P.qualidade;
    P.passo = function (...a) { if (!vivos.includes(this)) vivos.push(this); return passo.apply(this, a); }; P.qualidade = function (q) { quali.push(q); return qualidade.call(this, q); };
    const monta = () => { const cv = document.createElement('canvas'); document.body.append(cv); return [cv, m.montarPelucia(cv, n.OFICIOS[1].avatar, 100, 'parado')]; };
    const [c1] = monta(), [c2] = monta(); roda(2); const [a, z] = vivos;
    roda(2, 260); roda(6); const engasgo = Math.min(1, ...quali); // um engasgo curto: dois quadros acima de 200 ms
    a.gestoEm = 0; z.gestoEm = 99; roda(2); const comecou = a.gestoT < 1;
    avisa(c1, false); z.gestoEm = 0; roda(3); const passou = z.gestoT < 1;
    avisa(c2, false); const sobra = roda(20); avisa(c2, true); const volta = roda(5);
    // O guarda que falha logo no primeiro desenho avisa e devolve nada: fica a foto.
    window.quadros.length = 0; let falhou = 0; const c3 = document.createElement('canvas'); c3.getContext('2d').drawImage = () => { throw new Error('placa falhou'); };
    const nulo = g.montarGuarda(c3, 60, 'fechado', false, () => falhou++) === null;
    performance.now = real; return { engasgo, comecou, passou, sobra, volta, nulo, falhou };
  });
  ok(r.engasgo === 1, 'um engasgo curto não tira o pelo: qualidade ' + r.engasgo);
  ok(r.comecou && r.passou, 'quem sai da tela passa a vez do gesto: ' + JSON.stringify(r));
  ok(r.sobra <= 2 && r.volta === 5, 'sem novelo à vista a animação para, e volta quando ele aparece: ' + JSON.stringify(r));
  ok(r.nulo && r.falhou === 1, 'guarda que falha no primeiro desenho devolve nada: ' + JSON.stringify(r));
  await p.close();
};
await Promise.all([contorno(), avatares(), lento(), ritmo()].map((x) => x.catch((e) => erros.push('falhou: ' + String(e).slice(0, 500)))));
const { readFileSync } = await import('node:fs');
ok(!/Topete/.test(readFileSync('src/components/NoveloUI.tsx', 'utf8') + readFileSync('src/components/NoveloAvatar.tsx', 'utf8')), 'o editor não oferece topete e o desenho simples não tem topete');
ok(!/fiapos|uTop\b/.test(readFileSync('src/three/pelucia.ts', 'utf8')), 'sem fios soltos na pelúcia');
await b.close(); vite?.kill();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') + `\npelucia-0.41: ${erros.length} falha(s)` : 'pelucia-0.41: sem erros'); process.exit(erros.length ? 1 : 0);
