// Edição visual → código (0.19): o remendo de CSS troca só o que precisa, sem bagunçar o arquivo.
// Uso: node tests/css-patch-0.19.mjs   (Node 22.18+ lê o .ts direto)
import { coresDoDegrade, escolherRegra, escritaNoArquivo, estadoDe, estadosCom, findRule, patchCss, semEstado, soDoArquivo, trocarCorDoDegrade } from '../src/data/cssPatch.ts';
const r = {};
const a = `.btn { height: 34px; padding: 0 12px; color: #111; }\n/* .btn { fake } */\n.card,\n.painel > .item {\n  padding: 8px;\n  background: #fff\n}\n@media (max-width: 480px) {\n  .btn { height: 40px; }\n}\n`;
let t = patchCss(a, '.btn', { padding: '0 20px', 'border-radius': '12px' });
r.trocaEAcrescenta = t.startsWith('.btn { height: 34px; padding: 0 20px; color: #111; border-radius: 12px; }') && t.includes('/* .btn { fake } */');
r.restoIntacto = t.slice(t.indexOf('/*')) === a.slice(a.indexOf('/*'));
t = patchCss(a, '.card, .painel>.item', { background: '#000', gap: '4px' });
r.variasLinhas = t.includes('  padding: 8px;\n  background: #000;\n  gap: 4px;\n}');
t = patchCss(a, '.btn', { height: '48px' }, '@media (max-width: 480px)');
r.soNoCelular = t.includes('  .btn { height: 48px; }') && t.startsWith('.btn { height: 34px;');
t = patchCss(a, '.novo', { color: 'red' }, '@media (max-width: 480px)');
r.criaNoMedia = /\.btn \{ height: 40px; \}\n {2}\.novo \{ color: red; \}\n\}/.test(t);
t = patchCss(a, '.x', { color: 'red' }, '@media (max-width: 900px)');
r.criaMedia = t.endsWith('@media (max-width: 900px) {\n  .x { color: red; }\n}\n');
t = patchCss(a, '.outro', { margin: '0' });
r.criaRegra = t.endsWith('.outro { margin: 0; }\n');
r.ultimaVence = (() => { const s = '.a { color: red; }\n.a { color: blue; }'; return patchCss(s, '.a', { color: 'green' }) === '.a { color: red; }\n.a { color: green; }'; })();
r.important = patchCss('.a { color: red !important; }', '.a', { color: 'blue' }) === '.a { color: blue !important; }';
r.naoConfundeProp = patchCss('.a { background-color: red; }', '.a', { color: 'blue' }) === '.a { background-color: red; color: blue; }';
r.naoAcha = findRule(a, '.inexistente') === null;
// 0.21 (achado A1 do QA): com o mouse em cima, a regra :hover também "casa". A mudança vai para a regra base.
const el = { classes: ['btn-primary'], id: '' };
const regras = [{ selector: '.btn-primary', file: '/p/src/index.css' }, { selector: '.btn-primary:hover', file: '/p/src/index.css' }, { selector: '.btn-primary:focus-visible, .btn-primary:active', file: '/p/src/index.css' }];
r.estado = estadoDe('.a:hover') === 'hover' && estadoDe('.a, .a:hover') === 'normal' && estadoDe('.a:focus-visible') === 'focus' && estadoDe('.hoverable') === 'normal' && estadoDe('.a:disabled') === 'disabled';
r.baseMesmoComHover = escolherRegra(regras, el)?.selector === '.btn-primary';
r.hoverSoSePedir = escolherRegra(regras, el, 'hover')?.selector === '.btn-primary:hover';
r.estadosDisponiveis = estadosCom(regras, el).join() === 'normal,hover,focus';
r.soHoverNaoVale = escolherRegra([{ selector: '.x:hover', file: '/p/a.css' }], { classes: ['x'] }) === null;
r.semEstado = semEstado('.a:hover > .b:focus-visible') === '.a > .b';
r.ignoraBiblioteca = escolherRegra([{ selector: '.btn', file: '/p/node_modules/x.css' }, { selector: 'body', file: '/p/a.css' }], { classes: ['btn'] }) === null;
const g = 'linear-gradient(135deg, rgb(124, 92, 255), rgb(59, 91, 219))';
r.degrade = coresDoDegrade(g).length === 2 && coresDoDegrade('none').length === 0 && coresDoDegrade('url(a.png)').length === 0;
r.trocaDegrade = trocarCorDoDegrade(g, 1, '#000000') === 'linear-gradient(135deg, rgb(124, 92, 255), #000000)';
// O Tailwind cria regras que só existem na página. Gravar uma delas no arquivo mudaria todos os elementos com a mesma classe.
const tw = '@import "tailwindcss";\n@theme { --font-sans: Inter; }\n@layer components {\n  .cartao { padding: 8px; }\n}\n@media (max-width: 480px) {\n  .so-celular { gap: 4px; }\n}\n/* .text-white { fake } */\n';
r.tailwindNaoEstaNoArquivo = !escritaNoArquivo(tw, '.text-white', 'src/index.css') && !escritaNoArquivo(tw, '.px-4', 'src/index.css') && !escritaNoArquivo('@tailwind utilities;', '.p-4');
r.achaDentroDeCamadaEMedia = escritaNoArquivo(tw, '.cartao') && escritaNoArquivo(tw, '.so-celular') && escritaNoArquivo(a, '.card, .painel>.item');
r.preprocessadorPodeAninhar = escritaNoArquivo('.card { &__titulo { color: red } }', '.card__titulo', 'src/card.scss');
const daPagina = [{ selector: '.cartao', file: '/p/src/index.css' }, { selector: '.text-white', file: '/p/src/index.css' }, { selector: '.p-4', file: '/p/src/index.css' }], botao = { classes: ['cartao', 'text-white', 'p-4'] };
r.escolheAQueExiste = escolherRegra(soDoArquivo(daPagina, { '/p/src/index.css': tw }), botao)?.selector === '.cartao';
r.soTailwindNaoTemRegra = escolherRegra(soDoArquivo(daPagina, { '/p/src/index.css': '@import "tailwindcss";' }), botao) === null;
r.semLerOArquivoNaoFiltra = soDoArquivo(daPagina, {}).length === 3;
const ok = Object.values(r).every((v) => v === true);
console.log(JSON.stringify({ ok, ...r }));
process.exit(ok ? 0 : 1);
