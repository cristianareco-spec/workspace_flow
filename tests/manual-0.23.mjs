// Regras do manual em HTML e da senha (0.23). Rodar: node tests/manual-0.23.mjs
import { registerHooks } from 'node:module';
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.') && !/\.\w+$/.test(spec)) return next(spec + '.ts', ctx); throw e; } } });
const { cifrar, decifrar, ehEnvelope, senhaFraca } = await import('../src/data/cofreArquivo.ts');
const { esc, mdHtml, higienizar, validarPacote, paginaHtml, corpoHtml, lerArquivo, linkSeguro } = await import('../src/data/manualHtml.ts');
let ok = 0, falhas = 0;
const t = (nome, cond) => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome); } };

// Senha
t('senha curta é recusada', !!senhaFraca('abc'));
t('senha boa passa', senhaFraca('trilha-azul-2026') === '');
const env = await cifrar('conteúdo secreto ção', 'trilha-azul-2026', 100_000);
t('envelope válido', ehEnvelope(env));
t('texto não aparece no envelope', !JSON.stringify(env).includes('secreto'));
t('ida e volta', (await decifrar(env, 'trilha-azul-2026')) === 'conteúdo secreto ção');
let errou = ''; try { await decifrar(env, 'senha-errada-1') } catch (e) { errou = e.message; }
t('senha errada avisa', errou === 'Senha incorreta.');
const mexido = { ...env, dados: env.dados.slice(0, -6) + (env.dados.slice(-6, -5) === 'A' ? 'B' : 'A') + env.dados.slice(-5) };
let mex = false; try { await decifrar(mexido, 'trilha-azul-2026') } catch { mex = true; }
t('arquivo alterado não abre', mex);
t('envelope com poucas voltas é recusado', !ehEnvelope({ ...env, it: 10 }));
const e2 = await cifrar('x', 'trilha-azul-2026', 100_000);
t('sal e iv mudam a cada vez', e2.sal !== env.sal && e2.iv !== env.iv);

// Texto seguro
t('esc', esc('<img src=x onerror=alert(1)>') === '&lt;img src=x onerror=alert(1)&gt;');
t('md não deixa passar tag', !mdHtml('**oi** <script>alert(1)</script>').includes('<script'));
t('md negrito e lista', mdHtml('**a**\n- um\n- [x] dois').includes('<strong>a</strong>') && mdHtml('- um').includes('<ul>'));
t('link javascript recusado', linkSeguro('javascript:alert(1)') === '' && linkSeguro('https://exemplo.com/a') !== '');
t('md não cria link javascript', !mdHtml('veja javascript:alert(1)').includes('href'));

// Higienizar
const sujo = { nodes: [
  { id: 'a', type: 'dev', position: { x: 0, y: 0 }, data: { kind: 'terminal', preset: 'rodar', root: 'C:\\Users\\fulano\\proj', auto: true, cwd: '/x', title: 'Term' } },
  { id: 'b', type: 'image', position: { x: 1, y: 2 }, data: { url: 'file:///etc/passwd', title: 'img' } },
  { id: 'c', type: 'step', position: { x: 1, y: 2 }, parentId: 'nao-existe', data: { title: 'Etapa', n: '01', body: 'corpo' } },
  { id: 'c', type: 'step', position: { x: 1, y: 2 }, data: {} },
  { id: 'd', type: 'Tipo Ruim!', position: { x: 1, y: 2 }, data: {} },
  { id: 'e', type: 'note', position: { x: NaN, y: 2 }, data: {} },
  { id: 'f', type: 'alien', position: { x: 0, y: 0 }, data: {} },
  JSON.parse('{"id":"g","type":"note","position":{"x":0,"y":0},"data":{"__proto__":{"polui":1},"text":"ok"}}'),
], edges: [{ id: 'e1', source: 'a', target: 'c' }, { id: 'e2', source: 'a', target: 'sumiu' }] };
const limpo = higienizar(sujo, new Set(['dev', 'image', 'step', 'note']));
const A = limpo.nodes.find((n) => n.id === 'a');
t('tira pasta, auto e cwd', A && !('root' in A.data) && !('auto' in A.data) && !('cwd' in A.data));
t('rodar vira shell', A?.data.preset === 'shell');
t('url file:// sai', !('url' in limpo.nodes.find((n) => n.id === 'b').data));
t('pai inexistente sai', !limpo.nodes.find((n) => n.id === 'c').parentId);
t('id repetido, tipo ruim, posição ruim e tipo desconhecido saem', limpo.nodes.length === 4);
t('sem poluição de protótipo', ({}).polui === undefined && !Object.prototype.hasOwnProperty.call(limpo.nodes.find((n) => n.id === 'g').data, '__proto__'));
t('ligação órfã sai', limpo.edges.length === 1);

// Imagens guardadas neste computador: ficam só enquanto o pacote vai embutir; em qualquer outra hora, saem.
const local = { nodes: [{ id: 'k', type: 'casa', position: { x: 0, y: 0 }, data: { title: 'Casa', preview: 'trama://arquivos/foto.jpg' } }, { id: 'i', type: 'image', position: { x: 0, y: 0 }, data: { url: 'trama://arquivos/a.png', clip: 'trama://arquivos/v.mp4' } }, { id: 'w', type: 'image', position: { x: 0, y: 0 }, data: { url: 'blob:http://x/1', bg: 'file:///etc/passwd' } }] };
const dado = (q, id) => q.nodes.find((n) => n.id === id).data;
t('endereço deste computador não viaja', !('preview' in dado(higienizar(local), 'k')) && !('url' in dado(higienizar(local), 'i')) && !('url' in dado(higienizar(local), 'w')));
t('quem vai embutir recebe as imagens, e só elas', dado(higienizar(local, undefined, true), 'k').preview === 'trama://arquivos/foto.jpg' && dado(higienizar(local, undefined, true), 'i').url === 'trama://arquivos/a.png' && dado(higienizar(local, undefined, true), 'w').url === 'blob:http://x/1' && !('clip' in dado(higienizar(local, undefined, true), 'i')) && !('bg' in dado(higienizar(local, undefined, true), 'w')));

// Pacote e página
const pacote = validarPacote({ formato: 'trama-espaco', versao: 2, exportadoEm: '2026-12-19T10:00:00Z', space: { id: 'esp', name: 'Treino <b>Vendas</b>', kind: 'Implantação' },
  board: { nodes: [
    { id: 'f1', type: 'phase', position: { x: 0, y: 0 }, data: { title: 'Abertura', label: 'FASE 1' } },
    { id: 's1', type: 'step', parentId: 'f1', position: { x: 10, y: 10 }, data: { n: '01', title: 'Boas-vindas </script><script>alert(1)</script>', minutes: 15, body: '## Objetivo\nReceber a turma.', owner: 'CA' } },
    { id: 's2', type: 'step', parentId: 'f1', position: { x: 10, y: 200 }, data: { n: '02', title: 'Prática', minutes: 30, body: '' } },
    { id: 'n1', type: 'note', position: { x: 900, y: 0 }, data: { text: 'Lembrar do café', color: 'azul' } },
  ], edges: [{ id: 'e', source: 's1', target: 's2' }] },
  sub: { s1: { nodes: [{ id: 'k', type: 'checklist', position: { x: 0, y: 0 }, data: { title: 'Antes de começar', items: [{ t: 'Testar o projetor', done: true }, { t: 'Imprimir lista' }] } }, { id: 'i', type: 'image', position: { x: 0, y: 300 }, data: { title: 'Sala', url: 'trama-arq:a1' } }], edges: [] }, 'chave ruim!': { nodes: [], edges: [] } },
  pessoas: { CA: 'Cris' }, arquivos: { a1: 'data:image/png;base64,iVBORw0KGgo=', ruim: 'data:text/html;base64,PHNjcmlwdD4=' } });
t('subtela com chave ruim sai', Object.keys(pacote.sub).length === 1);
t('arquivo que não é imagem sai', Object.keys(pacote.arquivos).join() === 'a1');
let naoE = false; try { validarPacote({ formato: 'outro' }) } catch { naoE = true; }
t('arquivo estranho é recusado', naoE);
const corpo = corpoHtml(pacote);
t('subtela entra na página da etapa', corpo.includes('Dentro desta etapa') && corpo.includes('Testar o projetor') && corpo.includes('data-arq="a1"'));
t('fluxo vai para', corpo.includes('Vai para') && corpo.includes('Prática'));
t('responsável pelo nome', corpo.includes('Cris'));
t('nota solta em materiais', corpo.includes('Lembrar do café'));
const html = paginaHtml(pacote);
t('página sem tag injetada', !html.includes('<script>alert(1)') && !/<b>Vendas/.test(html));
t('política sem rede', html.includes("default-src 'none'") && !/https?:\/\/[^"' ]+\.(js|css)/.test(html));
const lido = lerArquivo(html);
t('lê o pacote de volta do HTML', 'pacote' in lido && validarPacote(lido.pacote).board.nodes.length === 4 && validarPacote(lido.pacote).sub.s1.nodes.length === 2);
const cofre = await cifrar(JSON.stringify({ corpo, pacote }), 'trilha-azul-2026', 100_000);
const fechado = paginaHtml(pacote, cofre);
t('com senha nada do conteúdo fica legível', !fechado.includes('Testar o projetor') && !fechado.includes('Receber a turma') && !fechado.includes('iVBORw0KGgo='));
const l2 = lerArquivo(fechado);
t('lê o cofre do HTML', 'cofre' in l2 && ehEnvelope(l2.cofre));
t('cofre abre e traz o pacote', JSON.parse(await decifrar(l2.cofre, 'trilha-azul-2026')).pacote.space.name === pacote.space.name);
t('json puro também é lido', 'pacote' in lerArquivo(JSON.stringify(pacote)));
let lixo = false; try { lerArquivo('<html><body>oi</body></html>') } catch { lixo = true; }
t('html qualquer é recusado', lixo);

console.log(falhas ? `${falhas} falha(s), ${ok} ok` : `manual-0.23: ${ok} verificações ok`);
process.exit(falhas ? 1 : 0);
