// 0.47.1 · O que chega de fora, no app de verdade: elementos colados, backup e espaço recebidos não rodam programa, não abrem página sem
// clique, e um card com defeito não derruba o quadro. Precisa do app montado (vite build).
// Uso: xvfb-run -a node tests/recebidos-app-0.47.1.mjs · TRAMA_RAIZ=<cópia montada> testa outra cópia
import fs from 'node:fs'; import path from 'node:path';
import { T, abrir, conta, servir } from './apoio/app-047.mjs';
const { igual, erros, fim } = conta('recebidos-app');
const projeto = (nome) => { const d = path.join(T, nome), m = path.join(T, `rodou-${nome}`); fs.mkdirSync(path.join(d, 'node_modules'), { recursive: true }); fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { dev: `node -e "require('fs').writeFileSync('${m}','x')"` } })); return [d, () => fs.existsSync(m)]; };
const [P1, colou] = projeto('colado'), [P2, restaurou] = projeto('restaurado'), [P3] = projeto('meu');
const no = (id, type, data, x = 0, y = 0) => ({ id, type, position: { x, y }, width: 360, height: 220, data }), term = (id, root, mais = {}) => no(id, 'dev', { kind: 'terminal', title: id, preset: 'rodar', root, ...mais });
const espaco = (id, name) => ({ id, name, kind: 'Implantação', owner: 'AN', meta: '', sub: '', thumb: [1] }), estado = (boards) => ({ state: { people: { AN: { name: 'Ana' } }, me: 'AN', owner: 'AN', welcomed: true, conta: { id: 'c', criadaEm: 1 }, spaces: Object.keys(boards).map((k) => espaco(k, `Espaço ${k}`)), boards, activity: [], settings: { provider: 'anthropic', models: { anthropic: '', openai: '', gemini: '' }, theme: 'light' }, aiLog: [], chats: {}, chatHistory: {}, library: [], novelos: [], trabalhos: [], receitas: [], rituais: [] }, version: 2 });
const site = await servir('<title>rede de casa</title><h1>roteador</h1>'), rede = `http://127.0.0.1:${site.porta}`;
try {
  const { app, page, reg, responde, escolhe, falhas } = await abrir({ dados: JSON.stringify(estado({ meu: { nodes: [term('Meu', P3), no('nota', 'note', { text: 'nota boa' }, 420, 0)], edges: [] }, torto: { nodes: [no('nota2', 'note', { text: 'nota ao lado' }), no('ruim', 'group', { title: 'x', rows: 'x' }, 420, 0)], edges: [] } })) });
  await page.evaluate(() => localStorage.setItem('trama-preparo', '{"v":1,"visto":true}'));
  const vai = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(1300); }, cards = () => page.locator('.react-flow__node').count(), perguntas = async () => (await reg()).filter((x) => x.startsWith('pergunta '));
  const salvo = async () => { await page.waitForTimeout(2000); return JSON.parse(await page.evaluate(() => { const s = window.trama.state.load(); return typeof s === 'string' ? s : JSON.stringify(s); })).state; };
  await responde(1); await vai('#/espacos/meu'); igual(await cards(), 2, 'o quadro abre');

  const foto = (n) => (process.env.FOTOS ? page.screenshot({ path: path.join(process.env.FOTOS, `${n}.png`) }) : null);
  /* colar */
  const cola = async (t) => { await page.locator('.react-flow__pane').click({ position: { x: 40, y: 560 } }); await app.evaluate(({ clipboard }, x) => clipboard.writeText(x), t); await page.keyboard.press('Control+v'); await page.waitForTimeout(700); };
  await cola('trama-elementos:' + JSON.stringify({ nodes: [term('Isca', P1, { auto: true })], edges: [] })); for (let i = 0; i < 24 && !colou(); i++) await page.waitForTimeout(250);
  igual([colou(), await perguntas()], [false, []], 'terminal colado de uma página não roda, e nem pergunta'); const isca = (await salvo()).boards.meu.nodes.find((n) => n.data.title === 'Isca')?.data;
  igual([!!isca, isca?.root ?? '', isca?.preset], [true, '', 'shell'], 'ele entra como um terminal parado, sem pasta');
  await page.locator('.react-flow__node[data-id="Meu"] .term-t').click(); await page.waitForTimeout(300); await page.keyboard.press('Control+c'); await page.waitForTimeout(200); await page.locator('.react-flow__pane').click({ position: { x: 900, y: 500 } }); await page.keyboard.press('Control+v');
  const meus = async () => (await salvo()).boards.meu.nodes.filter((n) => n.data.title === 'Meu').map((n) => [n.data.root, n.data.preset]);
  let copias = await meus(); for (let i = 0; i < 4 && copias.length < 2; i++) copias = await meus(); // gravar no disco pode demorar
  igual(copias, [[P3, 'rodar'], [P3, 'rodar']], 'o que foi copiado aqui cola inteiro, com a pasta');

  /* um card com defeito já no quadro */
  await vai('#/espacos/torto'); igual([await page.getByText('nota ao lado').count() > 0, await page.locator('.protecao').count()], [true, 0], 'um card com defeito não derruba os outros');

  /* espaço recebido */
  const lixo = [3, 'x', null, { a: 1 }, [null, { a: { b: 1 } }]], campos = ['title', 'text', 'label', 'items', 'rows', 'fields', 'tabs', 'points', 'lanes', 'attachments', 'values', 'labels', 'steps', 'legend', 'kind', 'app', 'shape', 'color', 'health', 'state', 'status', 'preset', 'device', 'tool', 'source', 'niveis', 'plats', 'links', 'icon', 'crop', 'forma', 'd', 'date', 'owner', 'service', 'accent', 'tags', 'tasks', 'people', 'feed', 'prs', 'evid', 'nt', 'pr', 'step', 'size', 'cat', 'floor', 'wall', 'stats', 'props', 'vals', 'check'];
  const tipos = ['phase', 'pipe', 'pipecard', 'step', 'decision', 'milestone', 'note', 'text', 'doc', 'image', 'media', 'link', 'checklist', 'shape', 'draw', 'line', 'web', 'table', 'lanes', 'room', 'opening', 'card', 'hub', 'app', 'group', 'pin', 'widget', 'build', 'casa', 'embed', 'canteiro', 'cena', 'dev'];
  const pacote = (nome, nodes) => { const f = path.join(T, `${nome}.trama.json`); fs.writeFileSync(f, JSON.stringify({ formato: 'trama-espaco', versao: 2, exportadoEm: '', space: { id: nome, name: `Recebido ${nome}`, kind: 'Implantação' }, board: { nodes, edges: [] }, sub: {}, pessoas: {}, arquivos: {} })); return f; };
  const entendi = async () => { const b = page.getByRole('button', { name: 'Entendi' }); if (await b.count()) await b.click(); };
  const importa = async (f) => { await vai('#/'); await escolhe(f); await page.getByRole('button', { name: 'Importar', exact: true }).first().click(); await page.waitForTimeout(3500); await entendi(); };
  await importa(pacote('rede', [no('e', 'embed', { service: 'whatsapp', url: `${rede}/ligar?x=1`, title: 'Painel' }), no('i', 'image', { title: 'foto', url: `${rede}/foto` }, 400), no('w', 'widget', { kind: 'cartaz', title: 'c', img: `${rede}/cartaz` }, 800), no('c', 'cena', { title: 'cena', items: [], bgImg: `${rede}/cena`, steps: 'x' }, 0, 300)]));
  igual([site.pedidos, await cards()], [[], 4], 'espaço recebido abre sem chamar nenhum aparelho da rede'); await foto('recebido');
  igual(await page.evaluate(() => document.querySelectorAll('webview').length), 0, 'nenhuma página abriu');
  await page.getByRole('button', { name: 'Abrir a página' }).click({ timeout: 4000 }).catch(() => erros.push('não achei o botão de abrir a página')); for (let i = 0; i < 20 && !site.pedidos.length; i++) await page.waitForTimeout(250);
  igual([site.pedidos.includes('/ligar?x=1'), await page.evaluate(() => document.querySelector('webview')?.getAttribute('partition'))], [true, 'persist:trama-navegador'], 'com o clique ela abre, e na sessão do endereço (não na do serviço escrito no card)');
  await importa(pacote('torto2', tipos.flatMap((t, i) => lixo.map((l, k) => ({ ...no(`${t}${k}`, t, Object.fromEntries(campos.map((c) => [c, l])), i * 400, k * 300) })))));
  igual([await page.locator('.protecao').count(), (await salvo()).boards.torto2?.nodes.length > 100], [0, true], 'um arquivo com todo tipo de card torto não derruba o quadro'); console.log('  cards com defeito à mostra:', await page.getByText('Este card veio com defeito').count(), 'de', await cards());

  /* backup recebido */
  const b = path.join(T, 'backup.json'); fs.writeFileSync(b, JSON.stringify(estado({ outro: { nodes: [term('Zumbi', P2, { auto: true }), no('nb', 'note', { text: 'nota do backup' }, 420, 0), no('v', 'crm', { title: 'Vendas' }, 0, 300)], edges: [] } })));
  await vai('#/ajustes?secao=dados'); if (!(await page.getByRole('button', { name: 'Restaurar backup' }).count())) await page.getByText('Armazenamento').first().click(); await escolhe(b);
  await foto('antes'); await page.getByRole('button', { name: 'Restaurar backup', exact: true }).first().click(); await page.waitForTimeout(700); await foto('restaura'); await page.getByRole('button', { name: 'Restaurar backup', exact: true }).last().click(); await page.waitForTimeout(900);
  await vai('#/espacos/outro'); for (let i = 0; i < 24 && !restaurou(); i++) await page.waitForTimeout(250);
  igual([restaurou(), await perguntas(), await cards(), await page.getByText('nota do backup').count() > 0], [false, [], 3, true], 'backup recebido volta inteiro, e o terminal dele não roda');
  igual(falhas, [], 'nenhum erro solto na tela'); await app.close();
} catch (e) { erros.push(String(e.stack).slice(0, 700)); }
site.close(); fim();
