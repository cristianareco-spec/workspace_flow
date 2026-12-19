// Peças de construção da Cena 3D (0.24): regras. Rodar: node tests/cena-kit-0.24.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(spec + '.ts', ctx); throw e; } } });
const { desmontar, kitDims, itemBox, PROPS, findProp, sceneFromSpec, sceneToSpec, normScene } = await import('../src/data/scene.ts');
let ok = 0, falhas = 0; const t = (n, c) => { if (c) ok++; else { falhas++; console.log('FALHOU:', n); } };
const perto = (a, b) => Math.abs(a - b) < 1e-6;

t('parede usa a medida do catálogo quando não tem', kitDims({ t: 'parede' }).w === 4 && kitDims({ t: 'parede' }).h === 2.8);
t('medida própria vale e é limitada', kitDims({ t: 'parede', w: 7.5 }).w === 7.5 && kitDims({ t: 'bloco', w: 999 }).w === PROPS.bloco.kit.max && kitDims({ t: 'bloco', w: -3 }).w === PROPS.bloco.kit.min);
t('peça comum ignora w/h/d', kitDims({ t: 'caminhao', w: 99 }).w === PROPS.caminhao.w);
const b0 = itemBox({ id: 'a', t: 'parede', x: 0, z: 0, w: 6, d: 0.2 }), b90 = itemBox({ id: 'a', t: 'parede', x: 0, z: 0, w: 6, d: 0.2, ry: 90 }), b45 = itemBox({ id: 'a', t: 'parede', x: 0, z: 0, w: 6, d: 0.2, ry: 45 });
t('giro de 90° troca largura e profundidade', perto(b0.w, 6) && perto(b90.w, 0.2) && perto(b90.d, 6));
t('giro livre de 45° dá a caixa que envolve', b45.w > 4 && b45.w < 4.5 && perto(b45.w, b45.d));
t('nomes do dia a dia viram peças', findProp('tijolo') === 'bloco' && findProp('laje') === 'piso' && findProp('porta') === 'parede_porta' && findProp('coluna') === 'pilar');

const casa = { id: 'c', t: 'casa', x: 10, z: -4, ry: 0, label: 'Casa da Ana' };
const p = desmontar(casa);
t('casa vira 6 peças', p.length === 6 && p.map((x) => x.t).join() === 'piso,parede_porta,parede,parede_janela,parede_janela,telhado');
t('peças ficam no lugar da casa', perto(p[0].x, 10) && perto(p[0].z, -4) && perto(p[1].z, -4 + 4 - 0.1) && perto(p[3].x, 10 - 3.5 + 0.1));
t('paredes sobem do piso e o telhado fica em cima', p[1].y === 0.15 && perto(p[5].y, 3.15) && p[1].h === 3);
t('ids novos e diferentes', new Set(p.map((x) => x.id)).size === 6 && !p.some((x) => x.id === 'c'));
const g = desmontar({ ...casa, ry: 90 });
t('casa girada: a frente gira junto', perto(g[1].x, 10 + 3.9) && perto(g[1].z, -4) && g[1].ry === 90 && g[3].ry === 180);
t('prédio: altura pelos andares e cobertura plana', desmontar({ id: 'p', t: 'predio', x: 0, z: 0, n: 4 })[1].h === 12 && desmontar({ id: 'p', t: 'predio', x: 0, z: 0 })[5].t === 'piso');
t('o que não é construção fica como está', desmontar({ id: 'v', t: 'van', x: 1, z: 2 }).length === 1);
t('escala entra nas medidas', perto(desmontar({ ...casa, s: 2 })[0].w, 14));

const cena = sceneFromSpec({ pecas: [{ peca: 'parede', x_m: 0, z_m: 0, largura_m: 5, altura_m: 3, profundidade_m: 0.2, elevacao_m: 0.15, giro: 30, material: 'madeira' }, { peca: 'placa', x_m: 2, z_m: 2, inclinacao: 22 }, { peca: 'parede', x_m: 5, z_m: 5, material: 'ouro' }] });
t('IA cria peça com medidas, elevação, giro e material', cena.items[0].w === 5 && cena.items[0].y === 0.15 && cena.items[0].ry === 30 && cena.items[0].mat === 'madeira');
t('placa avulsa com inclinação', cena.items[1].t === 'placa_solar' && cena.items[1].inc === 22);
t('material desconhecido é ignorado', cena.items[2].mat === undefined);
const volta = sceneToSpec(normScene(cena)).pecas[0];
t('a IA lê as mesmas medidas de volta', volta.largura_m === 5 && volta.elevacao_m === 0.15 && volta.material === 'madeira');

console.log(falhas ? `${falhas} falha(s), ${ok} ok` : `cena-kit-0.24: ${ok} verificações ok`);
process.exit(falhas ? 1 : 0);
