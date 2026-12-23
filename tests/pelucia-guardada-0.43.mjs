// 0.43: parada, a mesma pelúcia na mesma expressão é sempre a mesma imagem. Ela fica guardada: sem placa de vídeo, cada
// desenho leva mais de 100 ms, e um novelo andando pelo quadro troca de expressão a toda hora.
// - voltar a uma expressão já vista, ou abrir outro igual, não desenha nada e mostra a mesma imagem;
// - outro novelo, outro tamanho ou outra expressão nunca pega a imagem errada;
// - o que fica guardado tem teto; e quem volta a poder se mexer volta a se mexer.
// Uso: npx vite --port 5174 & node tests/pelucia-guardada-0.43.mjs   (ou VITE_URL=http://localhost:5174)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = process.env.VITE_URL ?? 'http://localhost:5174', erros = []; let n = 0;
const ok = (c, m) => { n++; if (!c) { erros.push(m); console.log('  ✗', m); } };
const b = await chromium.launch();
const abrir = async (semDesenho, reducedMotion) => {
  const p = await b.newPage({ reducedMotion }); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await p.route('**/pagina-vazia', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(URL_ + '/pagina-vazia');
  await p.evaluate((semDesenho) => {
    window.desenhos = 0;
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const era = C?.prototype[f]; if (era) C.prototype[f] = function (...x) { window.desenhos++; return semDesenho ? undefined : era.apply(this, x); }; }
    window.quadros = []; window.requestAnimationFrame = (f) => { window.quadros.push(f); return window.quadros.length; }; window.cancelAnimationFrame = () => { window.quadros.length = 0; };
    window.roda = (max = 300) => { for (let i = 0; window.quadros.length && i < max; i++) for (const f of window.quadros.splice(0)) f(performance.now()); };
    /** Quantos desenhos a ação pediu, até ninguém pedir mais quadro. */
    window.custa = (f) => { const d = window.desenhos; f(); window.roda(); return window.desenhos - d; };
    window.foto = (cv) => cv.toDataURL();
  }, semDesenho);
  await p.evaluate(async () => { const [m, d] = await Promise.all([import('/src/three/pelucia.ts'), import('/src/data/novelos.ts')]); Object.assign(window, { m, d, avatar: (x = {}) => d.normAvatar({ pelo: 'coral', forma: 'bola', bicho: 'novelo', textura: 'pelucia', acessorio: 'nenhum', comprimento: 2, olhos: 'redondos', sobrancelha: 'nenhuma', bochecha: false, barriga: false, ...x }), novo: (a, tam = 62, humor = 'parado', quieto = false) => { const cv = document.createElement('canvas'); document.body.append(cv); return { cv, v: m.montarPelucia(cv, a, tam, humor, quieto) }; } }); });
  return p;
};

/* 1. Guardada: a mesma imagem, sem desenhar. */
let p = await abrir(false, 'reduce');
const um = await p.evaluate(() => {
  const { avatar, novo, custa, foto, roda } = window, a = avatar(); let x, y;
  const r = { nasce: custa(() => { x = novo(a); }) }; r.parado = foto(x.cv);
  r.trabalha = custa(() => x.v.humor('trabalhando')); r.trabalhando = foto(x.cv);
  r.volta = custa(() => x.v.humor('parado')); r.parado2 = foto(x.cv);
  r.outraVez = custa(() => x.v.humor('trabalhando')); r.trabalhando2 = foto(x.cv);
  r.outroIgual = custa(() => { y = novo(avatar()); }); r.outro = foto(y.cv);
  r.outroBicho = custa(() => { y = novo(avatar({ pelo: 'azul' })); }); r.azul = foto(y.cv);
  r.outroTamanho = custa(() => { y = novo(a, 40); }); r.pequeno = [y.cv.width, foto(y.cv)];
  // Voltar a uma expressão guardada não estraga a imagem de quem já estava com ela.
  x.v.humor('parado'); roda(); r.fim = foto(x.cv);
  return r;
});
ok(um.nasce > 0 && um.trabalha > 0, `a primeira vez de cada expressão é desenhada (${um.nasce}, ${um.trabalha})`);
ok(um.parado !== um.trabalhando, 'as duas expressões são imagens diferentes');
ok(um.volta === 0 && um.parado2 === um.parado, `voltar a uma expressão já vista não desenha de novo e mostra a mesma imagem (${um.volta} desenhos)`);
ok(um.outraVez === 0 && um.trabalhando2 === um.trabalhando, `trabalhando de novo: também (${um.outraVez} desenhos)`);
ok(um.outroIgual === 0 && um.outro === um.parado, `outro novelo igual aproveita a imagem (${um.outroIgual} desenhos)`);
ok(um.outroBicho > 0 && um.azul !== um.parado, 'novelo de outra cor nunca pega a imagem deste');
ok(um.outroTamanho > 0 && um.pequeno[1] !== um.parado, 'em outro tamanho, desenha no tamanho certo');
ok(um.fim === um.parado, 'a imagem guardada continua inteira no fim');
await p.close();

/* 2. Teto: guardar não pode encher a memória. */
p = await abrir(true, 'reduce');
const teto = await p.evaluate(() => {
  const { avatar, novo, custa, d } = window, a = avatar(); const x = novo(a, 160); window.roda();
  const antes = custa(() => { x.v.humor('trabalhando'); }) && custa(() => { x.v.humor('parado'); });
  let feitos = 0; for (const pelo of d.PELOS) for (const forma of d.FORMAS) for (const humor of ['parado', 'triste', 'esperando']) { const y = novo(avatar({ pelo, forma }), 160, humor); window.roda(); y.v.soltar(); feitos++; }
  x.v.humor('trabalhando'); window.roda();
  return { antes, feitos, depois: custa(() => { x.v.humor('parado'); }) };
});
ok(teto.antes === 0, 'guardada enquanto cabe');
ok(teto.feitos > 60 && teto.depois > 0, `depois de ${teto.feitos} imagens novas, a mais antiga saiu e é desenhada de novo (${teto.depois})`);
await p.close();

/* 3. Quem pode se mexer não usa imagem guardada; e quem estava parado volta a se mexer. */
p = await abrir(true, 'no-preference');
const vivo = await p.evaluate(async () => {
  const { avatar, novo } = window, x = novo(avatar(), 62, 'parado'); window.roda(30); await new Promise((r) => setTimeout(r, 120));
  const d = window.desenhos; for (let i = 0; i < 12; i++) { window.roda(1); await new Promise((r) => setTimeout(r, 20)); }
  return { d: window.desenhos - d, x: !!x.v };
});
ok(vivo.d > 0, `mexendo-se, continua desenhando (${vivo.d})`);
await p.emulateMedia({ reducedMotion: 'reduce' }); await p.waitForTimeout(80);
const parou = await p.evaluate(async () => { window.roda(60); await new Promise((r) => setTimeout(r, 80)); const d = window.desenhos; for (let i = 0; i < 6; i++) { window.roda(1); await new Promise((r) => setTimeout(r, 20)); } return window.desenhos - d; });
ok(parou === 0, `com "reduzir movimento", descansa (${parou} desenhos)`);
await p.emulateMedia({ reducedMotion: 'no-preference' }); await p.waitForTimeout(80);
const voltou = await p.evaluate(async () => { window.roda(30); await new Promise((r) => setTimeout(r, 80)); const d = window.desenhos; for (let i = 0; i < 12; i++) { window.roda(1); await new Promise((r) => setTimeout(r, 20)); } return window.desenhos - d; });
ok(voltou > 0, `tirou "reduzir movimento": volta a se mexer (${voltou})`);

await b.close();
console.log(erros.length ? JSON.stringify(erros, null, 1) : `${n} verificações ok`); process.exit(erros.length ? 1 : 0);
