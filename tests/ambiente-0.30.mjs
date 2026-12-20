// Ambiente da Cena 3D (0.30): regras dos dados. Rodar: node tests/ambiente-0.30.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(spec + '.ts', ctx); throw e; } } });
const { sceneFromSpec, sceneToSpec, normScene, newScene } = await import('../src/data/scene.ts');
let ok = 0, falhas = 0; const t = (n, c) => { if (c) ok++; else { falhas++; console.log('FALHOU:', n); } };

const nova = newScene('X');
t('cena nova nasce sem ambiente', nova.ceu === undefined && nova.contato === undefined && nova.particulas === undefined);
const a = sceneFromSpec({ ceu: 'tarde', sombra_contato: true, particulas: 'chuva' });
t('a IA liga céu, sombra e partículas', a.ceu === 'tarde' && a.contato === true && a.particulas === 'chuva');
const s = sceneToSpec(a);
t('a IA lê de volta o que está ligado', s.ceu === 'tarde' && s.sombra_contato === true && s.particulas === 'chuva');
const s0 = sceneToSpec(nova);
t('sem ambiente a IA lê nenhum/nenhuma', s0.ceu === 'nenhum' && s0.sombra_contato === false && s0.particulas === 'nenhuma');
t('ida e volta mantém', (() => { const b = sceneFromSpec(s, a); return b.ceu === 'tarde' && b.contato === true && b.particulas === 'chuva'; })());
const d = sceneFromSpec({ ceu: 'nenhum', sombra_contato: false, particulas: 'nenhuma' }, a);
t('a IA desliga tudo', d.ceu === undefined && d.contato === undefined && d.particulas === undefined);
t('mudar outra coisa não mexe no ambiente', (() => { const b = sceneFromSpec({ estilo: 'realista' }, a); return b.ceu === 'tarde' && b.contato === true && b.particulas === 'chuva'; })());
t('maiúsculas valem', sceneFromSpec({ ceu: 'Noite', particulas: 'NEVE' }).ceu === 'noite' && sceneFromSpec({ ceu: 'Noite', particulas: 'NEVE' }).particulas === 'neve');
const ruim = normScene({ ceu: 'roxo', contato: 'sim', particulas: '<img onerror=x>' });
t('valor estranho de arquivo importado é descartado', ruim.ceu === undefined && ruim.contato === undefined && ruim.particulas === undefined);
t('valor inventado pela IA é descartado', sceneFromSpec({ ceu: 'aurora', particulas: 'fogo' }).ceu === undefined && sceneFromSpec({ ceu: 'aurora', particulas: 'fogo' }).particulas === undefined);
console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
