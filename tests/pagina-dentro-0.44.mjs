// Levar uma página embutida (o <webview> do app) para outro endereço enquanto ela ainda está nascendo (0.44).
//
// Medido no Electron de verdade: até a página ter um número, `loadURL` dá erro na hora, antes de devolver a promessa, e o
// `.catch` de quem chamou não pega. Dentro de um efeito do React, esse erro derrubava o app inteiro ("Algo saiu do lugar").
// Foi achado no Windows: o projeto voltava ao ar e a IA pedia uma tela no mesmo instante.
//   node --experimental-strip-types --no-warnings tests/pagina-dentro-0.44.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { levar } from '../src/data/paginaDentro.ts';
let n = 0; const erros = [], ok = (c, m, x) => { n++; if (!c) erros.push(`${m}${x === undefined ? '' : `: veio ${JSON.stringify(x)}`}`); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/** Uma página como a do Electron: antes de `nasce()`, toda ordem dá erro na hora. */
const pagina = ({ pronta = false, falha = false } = {}) => {
  const w = { isConnected: true, idas: [], tentou: 0, pronta, nasce() { w.pronta = true; }, loadURL(u) { w.tentou++; if (!w.pronta) throw new Error('The WebView must be attached to the DOM and the dom-ready event emitted before this method can be called.'); w.idas.push(u); return falha ? Promise.reject(new Error('ERR_ABORTED (-3)')) : Promise.resolve(); } };
  return w;
};
const soltos = []; process.on('unhandledRejection', (e) => soltos.push(String(e.message)));

{ const w = pagina({ pronta: true }); levar(w, 'http://localhost:1/a'); igual(w.idas, ['http://localhost:1/a'], 'página pronta: vai na hora'); }
{ const w = pagina(); let caiu = ''; try { levar(w, 'http://localhost:1/a'); } catch (e) { caiu = e.message; }
  igual(caiu, '', 'página nascendo: o pedido não dá erro em quem chamou'); igual(w.idas, [], 'e espera');
  await espera(130); w.nasce(); await espera(200); igual(w.idas, ['http://localhost:1/a'], 'quando a página aceita, ela vai, uma vez só');
  const t = w.tentou; await espera(300); igual(w.tentou, t, 'e ninguém fica tentando depois'); }
{ const w = pagina(); levar(w, 'http://localhost:1/a'); levar(w, 'http://localhost:1/b'); await espera(60); levar(w, 'http://localhost:1/c'); w.nasce(); await espera(300);
  igual(w.idas, ['http://localhost:1/c'], 'vários pedidos enquanto ela nasce: vale só o último'); }
{ const w = pagina(); levar(w, 'http://localhost:1/a'); w.nasce(); levar(w, 'http://localhost:1/b'); await espera(300);
  igual(w.idas, ['http://localhost:1/b'], 'um pedido novo com a página já pronta tira o que esperava: ela não volta para o antigo'); }
{ const w = pagina(); levar(w, 'http://localhost:1/a'); w.isConnected = false; await espera(150); const t = w.tentou; await espera(400); w.nasce(); await espera(300);
  igual([w.idas, w.tentou - t], [[], 0], 'a janela fechou antes: ninguém continua tentando'); }
{ const w = pagina({ pronta: true, falha: true }); levar(w, 'http://localhost:1/a'); await espera(50); igual(soltos, [], 'a página não abriu: quem conta isso é o aviso dela, e não um erro solto'); }
{ const w = pagina(); levar(w, 'http://localhost:1/a'); await espera(3000); const t = w.tentou; ok(t < 25, 'página que demora muito: as tentativas ficam mais espaçadas', t); w.nasce(); await espera(1100); igual(w.idas, ['http://localhost:1/a'], 'e ela ainda vai'); }

// a lição vira regra: trocar o endereço direto só onde a pessoa clica com a página já aberta. Num efeito, é sempre por `levar`
{ const raiz = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'src'), anda = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? anda(path.join(d, x.name)) : /\.tsx?$/.test(x.name) ? [path.join(d, x.name)] : []));
  igual(anda(raiz).filter((f) => /\.loadURL\(/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(raiz, f).replaceAll('\\', '/')).sort(), ['components/debug/JanelaSistema.tsx', 'data/paginaDentro.ts', 'screens/canvas/LiveScreen.tsx'], 'só a janela do Debug (Tentar de novo) e a Tela ao vivo (endereço digitado) mandam direto, e as duas num clique'); }

console.log(erros.length ? `página de dentro: ${erros.length} de ${n} falharam\n  ${erros.join('\n  ')}` : `página de dentro: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
