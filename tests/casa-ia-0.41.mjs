// A IA e o projeto de casa (0.41): as opções da ferramenta são as do app, o pedido vira casa e a edição não perde o que a pessoa fez.
// Uso: node tests/casa-ia-0.41.mjs
import { createRequire, registerHooks } from 'node:module';
registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
const C = await import('../src/data/casa.ts'), M = await import('../src/data/casaModelos.ts'), K = await import('../src/data/casaCusto.ts');
const { TOOLS } = createRequire(import.meta.url)('../electron/tools.cjs');
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const acha = (o, nome) => { if (!o || typeof o !== 'object') return null; if (o.casa?.properties?.pavimentos) return o.casa; for (const v of Object.values(o)) { const r = acha(v, nome); if (r) return r; } return null; };
const casa = acha(TOOLS), P = casa?.properties ?? {};
t('a ferramenta tem o projeto de casa', !!casa);
const igual = (nome, lista, aceita) => t(`opções de ${nome} são as do app`, JSON.stringify([...(lista ?? [])].sort()) === JSON.stringify([...aceita].sort()), [lista, aceita]);
igual('telha', P.telha?.enum, Object.keys(C.TELHAS)); igual('telhado', P.telhado?.enum, [...Object.keys(C.TELHADOS), 'nenhum']); igual('padrão', P.padrao?.enum, Object.keys(C.PADROES)); igual('região', P.regiao?.enum, Object.keys(C.REGIOES)); igual('fundação', P.fundacao?.enum, Object.keys(C.FUNDACOES));
igual('modelo', P.modelo_casa?.enum, M.MODELOS_CASA.map((m) => m.id)); igual('uso', P.comodos?.items.properties.uso.enum, Object.keys(C.USOS)); igual('piso', P.comodos?.items.properties.piso.enum, Object.keys(C.PISOS)); igual('abertura', P.aberturas?.items.properties.tipo.enum, [...Object.keys(C.PORTAS), ...Object.keys(C.JANELAS)]);
const nova = M.casaDeSpec({ titulo: 'Casa da praia', telhado: 'quatro', comodos: [{ nome: 'Sala', x_m: 0, y_m: 3, largura_m: 5, fundo_m: 4 }, { nome: 'Quarto', x_m: 0, y_m: 0, largura_m: 3, fundo_m: 3 }, { nome: 'Banheiro', x_m: 3, y_m: 0, largura_m: 2, fundo_m: 3 }], aberturas: [{ comodo: 'Sala', lado: 'sul', tipo: 'correr', largura_m: 2 }] });
t('o pedido vira casa com três cômodos, porta de vidro na frente e telhado', C.ambientes(nova.niveis[0]).length === 3 && nova.niveis[0].aberturas.some((o) => o.modelo === 'correr') && nova.niveis[0].telhados[0]?.tipo === 'quatro', nova.niveis[0].aberturas.map((o) => o.modelo));
t('sai com custo', K.orcar(nova).total > 40000, K.orcar(nova).total);
const n = nova.niveis[0], w = n.paredes.find((p) => p.a[0] === p.b[0] && p.a[0] > 4.9), mexida = { ...nova, niveis: [C.moverParede(n, w.id, [1, 0])] };
const depois = M.casaDeSpec({ padrao: 'alto' }, C.normCasa(mexida));
t('mudar só o padrão mantém a parede que a pessoa esticou', JSON.stringify(depois.niveis[0].paredes) === JSON.stringify(C.normCasa(mexida).niveis[0].paredes) && depois.padrao === 'alto');
const lida = M.specDaCasa(nova); t('a IA lê as medidas de cada cômodo', lida.pavimentos[0].comodos.every((c) => c.largura_m > 1 && c.area_m2 > 1));
const volta = M.casaDeSpec(lida); t('o que a IA lê ela consegue devolver', C.ambientes(volta.niveis[0]).length === 3, C.ambientes(volta.niveis[0]).map((a) => a.c.nome));
t('pedido torto não quebra', !!M.casaDeSpec({ comodos: [null, {}, { nome: 'X', largura_m: -1 }], pavimentos: 'x', telhado: 5 }).niveis.length);
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-ia: sem erros', `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
