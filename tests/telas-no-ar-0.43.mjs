// "O projeto está no ar?" (0.43, parte 2 do Editor de telas). A faixa da aba Telas e a janela do Editor de telas perguntam
// isto ao mesmo tempo, cada uma com o seu estado. Este teste simula, com uma ponte de mentira no lugar do Electron e dois
// servidores de verdade, os casos em que a resposta ficava presa ou errada:
//   1. o terminal do projeto já roda e não conta o endereço            -> vale a porta de sempre
//   2. "Rodar de novo" com o servidor só lento                          -> volta sozinho, sem ficar "rodando" para sempre
//   3. "Rodar de novo" com o servidor de pé                             -> não derruba o servidor que está funcionando
//   4. sem comando para rodar, a pessoa escreve o endereço no editor    -> a faixa também sai do "não achei como rodar"
//   5. o endereço está com outro projeto                                -> não fotografa o projeto errado, e avisa
//   6. o projeto subiu de novo em outra porta                           -> a faixa vai para o endereço novo
//   7. clique duplo em "Rodar o projeto"                                -> um terminal só; e o comando que nem começa aparece como falha
// Uso (precisa do servidor de desenvolvimento):
//   npx vite --port 5174 --strictPort & BASE=http://localhost:5174 node tests/telas-no-ar-0.43.mjs [--so 1,5] [--fotos pasta]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
const exige = createRequire(import.meta.url), { chromium, espera, abrirTela } = exige('./apoio/ponte-tela.cjs'), { analisar } = exige('../electron/sistema.cjs');
let n = 0; const erros = [], ok = (c, m, veio) => { n++; if (!c) erros.push(`${m}${veio === undefined ? '' : `: veio ${JSON.stringify(veio)?.slice(0, 500)}`}`); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const args = process.argv.slice(2), pasta = args.includes('--fotos') ? args[args.indexOf('--fotos') + 1] : '', so = args.includes('--so') ? args[args.indexOf('--so') + 1].split(',') : null; if (pasta) fs.mkdirSync(pasta, { recursive: true });
const PA = 5611, PB = 5612, UM = '/p/um', DOIS = '/p/dois';

/** Um servidor de verdade, que o teste deixa lento ou tira do ar. `modo`: 'ok', 'fora', ou os milésimos de demora. */
const servidor = (porta) => new Promise((pronto) => {
  const s = { modo: 'ok', pedidos: 0 }, h = http.createServer((req, res) => {
    s.pedidos++; const m = s.modo; if (m === 'fora') { req.socket.destroy(); return; }
    const manda = () => { if (res.destroyed) return; res.writeHead(200, { 'content-type': 'text/html' }); res.end('<h1>projeto</h1>'); };
    if (typeof m === 'number') setTimeout(manda, m); else manda();
  });
  h.listen(porta, '127.0.0.1', () => pronto(Object.assign(s, { fecha: () => new Promise((f) => { h.closeAllConnections?.(); h.close(f); }) })));
});
const A = await servidor(PA), B = await servidor(PB);

const PROJETO = {
  'package.json': JSON.stringify({ name: 'loja', scripts: { dev: 'vite' }, dependencies: { react: '19', 'react-dom': '19', 'react-router-dom': '6' }, devDependencies: { vite: '6' } }),
  'src/main.tsx': "import { createRoot } from 'react-dom/client';\nimport { BrowserRouter, Routes, Route } from 'react-router-dom';\nimport Inicio from './pages/Inicio';\nimport Clientes from './pages/Clientes';\ncreateRoot(document.getElementById('root')!).render(<BrowserRouter><Routes><Route path=\"/\" element={<Inicio />} /><Route path=\"/clientes\" element={<Clientes />} /></Routes></BrowserRouter>);",
  'src/pages/Inicio.tsx': 'export default function Inicio() { return <h1>Início</h1>; }', 'src/pages/Clientes.tsx': 'export default function Clientes() { return <h1>Clientes</h1>; }',
};
const sistema = analisar(new Map(Object.entries(PROJETO)));
igual(sistema.pecas.filter((p) => p.tipo === 'tela').map((p) => p.rota).sort(), ['/', '/clientes'], 'o projeto de teste tem duas telas');
// o segundo projeto tem endereços com pedaços que mudam; e a cópia de um agente tem uma tela a mais que o primeiro
const rotas = (l, marca = '') => `import { createRoot } from 'react-dom/client';\nimport { BrowserRouter, Routes, Route } from 'react-router-dom';\n${l.map(([, n]) => `import ${n} from './pages/${n}';`).join('\n')}\ncreateRoot(document.getElementById('root')!).render(<BrowserRouter${marca}><Routes>${l.map(([r, n]) => `<Route path="${r}" element={<${n} />} />`).join('')}</Routes></BrowserRouter>);`;
const pagina = (n) => `export default function ${n}() { return <h1>${n}</h1>; }`;
const projeto = (l, marca) => ({ 'package.json': PROJETO['package.json'], 'src/main.tsx': rotas(l, marca), ...Object.fromEntries(l.map(([, n]) => [`src/pages/${n}.tsx`, pagina(n)])) });
// o segundo projeto é servido num caminho (/painel/): o roteador segue o Vite, e o leitor acha o começo na configuração dele
const sistema2 = analisar(new Map(Object.entries({ ...projeto([['/', 'Inicio'], ['/lojas/:loja/pedidos/:id', 'Pedido'], ['/blog/:slug?', 'Blog']], ' basename={import.meta.env.BASE_URL}'), 'vite.config.ts': "import { defineConfig } from 'vite';\nexport default defineConfig({ base: '/painel/' });" })));
igual([sistema2.pecas.filter((p) => p.tipo === 'tela').map((p) => p.rota).sort(), sistema2.comeco], [['/', '/blog/:slug?', '/lojas/:loja/pedidos/:id'], '/painel'], 'o segundo projeto tem telas com pedaços que mudam, e é servido em /painel');
const copia = analisar(new Map(Object.entries(projeto([['/', 'Inicio'], ['/clientes', 'Clientes'], ['/novidades', 'Novidades']]))));
const cmd = (porta, livre = false) => ({ comando: 'npm run dev', instalar: '', porta, motivo: 'package.json', gerenciador: 'npm', checks: { node: true, gerenciador: true, dependencias: true, portaLivre: livre } });

/** A Frota com dois projetos, a leitura deles, uma câmera que anota, e terminais que o teste comanda. */
const montar = (F, cfg) => {
  const P = window.trama.proj, T = window.trama.term, sai = (ms) => new Promise((r) => setTimeout(r, ms));
  // a leitura: cada projeto com o código dele; a cópia de um agente (frota:…) traz uma tela a mais, e diz que ela é nova
  const NADA = { arquivos: 0, antigas: [], semDestino: [], fios: { entrou: [], saiu: [] }, pecas: { entrou: [], saiu: [], mudou: [] } };
  P.sistema = async (r, antes) => { F.reg('sistema', r); await sai(30); if (/^frota:/.test(r)) return JSON.parse(JSON.stringify({ sistema: cfg.copia, arquivos: 6, cortado: false, ms: 20, quando: Date.now(), assinatura: 'COPIA', git: { ramo: 'trama/t0', base: null, commits: [] }, mudou: { ...NADA, desde: antes, arquivos: 2, pecas: { entrou: ['tela:/novidades'], saiu: [], mudou: [] } } })); return JSON.parse(JSON.stringify({ sistema: cfg.sistemas[r] ?? cfg.sistema, arquivos: 5, cortado: false, ms: 20, quando: Date.now(), assinatura: F.assina[r] ?? 'A1', git: { ramo: 'main', base: null, commits: [] }, mudou: null })); };
  P.pararSistema = async () => undefined; P.onSistema = () => () => undefined; P.vigiar = async () => true; P.desvigiar = async () => undefined;
  // o vigia: F.mexe diz que o código de uma pasta mudou, F.estilo que só uma folha de estilo mudou. F.assina é a assinatura que a leitura devolve
  const mexeu = new Set(), visual = new Set(); P.onMexeu = (cb) => { mexeu.add(cb); return () => mexeu.delete(cb); }; P.onVisual = (cb) => { visual.add(cb); return () => visual.delete(cb); };
  F.assina = {}; F.mexe = (r) => { for (const cb of mexeu) cb(r); }; F.estilo = (r) => { for (const cb of visual) cb(r); };
  const scan = P.scan; P.scan = async (r) => ({ ...(await scan(r)), screens: [], apis: [], tables: [] });
  F.cmds = cfg.cmds; P.run = async (r) => { F.reg('proj.run', r); await sai(15); const c = F.cmds[r]; return c ? JSON.parse(JSON.stringify(c)) : null; };
  // os terminais: F.terms[id] é o que o processo principal responderia; F.conta e F.servidor fazem o papel do programa rodando
  const ouv = { data: new Set(), server: new Set(), exit: new Set(), fail: new Set() }, liga = (k) => (cb) => { ouv[k].add(cb); return () => ouv[k].delete(cb); };
  F.terms = {}; F.naoComeca = false; F.demoraFoto = 40; F.calado = false; F.recusa = false;
  T.attach = async (id) => { F.reg('term.attach', id); await sai(10); const s = F.terms[id]; return { id, cwd: '/', preset: 'rodar', running: false, buffer: '', ...(s ?? {}) }; };
  T.start = async (id, o) => { F.reg('term.start', id, o?.preset); await sai(30); if (F.naoComeca) throw new Error('Muitos terminais abertos. Feche algum antes.'); F.terms[id] = { running: true, failed: false, buffer: '$ npm run dev\r\n' }; return { id, running: true, buffer: F.terms[id].buffer, cwd: '/', preset: 'rodar' }; };
  T.rerun = async (id) => { F.reg('term.rerun', id); return F.terms[id]?.server ? 'rodando' : 'ok'; };
  T.stop = async (id) => { F.reg('term.stop', id); if (F.terms[id]) F.terms[id].running = false; return true; };
  T.onData = liga('data'); T.onServer = liga('server'); T.onExit = liga('exit'); T.onFail = liga('fail');
  F.conta = (id, texto) => { F.terms[id].buffer += texto; for (const cb of ouv.data) cb(id, texto); };
  F.servidor = (id, up) => { F.terms[id].server = up; for (const cb of ouv.server) cb(id, up); };
  const cams = new Set(), PONTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  window.trama.retratos = {
    ver: async (r) => { F.reg('retratos.ver', r); return {}; },
    // a câmera de mentira: F.demoraFoto (ms por foto), F.calado (o projeto não responde) e F.recusa (o app não aceita o pedido)
    tirar: async (r, itens, junta) => {
      F.reg('retratos.tirar', r, itens.map((i) => i.url), !!junta);
      if (F.recusa) throw new Error('Pasta não liberada.');
      if (F.calado) { await sai(60); return { total: itens.length, feitos: 0, parou: 'sem-resposta' }; }
      for (const i of itens) { for (const cb of cams) cb(r, i.id, { andando: true }); await sai(junta ? 5 : F.demoraFoto); for (const cb of cams) cb(r, i.id, { foto: PONTO, quando: Date.now(), url: i.url }); }
      return { total: itens.length, feitos: itens.length };
    },
    esquecer: async (r) => { F.reg('retratos.esquecer', r); },
    parar: async (r) => { F.reg('retratos.parar', r); }, onRetrato: (cb) => { cams.add(cb); return () => cams.delete(cb); },
  };
  window.trama.live.aoTeclar = () => () => undefined;
  F.lista = cfg.raizes.map((r, i) => F.tarefa('t' + i, { titulo: 'Tela de clientes', root: r, raiz: r, projeto: r.split('/').pop(), atividade: 'parado', resposta: 'Pronto.' }));
};

const nav = await chromium.launch();
/** Abre o trama na Frota (a teia das tarefas). Os terminais e o que mais o caso pedir entram antes de a aba Telas abrir. */
const abrir = async (nome, cmds, ls = {}, cru = {}, cfg2 = false) => {
  const x = await abrirTela(nav, { montar, onde: 'workspace', w: 1440, h: 900, cfg: { sistema, sistemas: { [DOIS]: cfg2 ? sistema2 : sistema }, copia, raizes: [UM, DOIS], cmds }, ls: { ...Object.fromEntries(Object.entries(ls).map(([k, v]) => [k, JSON.stringify(v)])), ...cru } }), { p } = x;
  const fala = async () => ((await p.locator('.tq-faixa').innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  return {
    ...x, fala,
    /** Uma janela de terminal do projeto, como a que o botão Rodar abre, já com o que o terminal de verdade responderia. */
    terminal: (root, estado) => p.evaluate(async ([r, e]) => { const { useAbertos } = await import('/src/data/frotaAbertos.ts'); const id = useAbertos.getState().janela({ k: 'card', de: r.split('/').pop(), d: { kind: 'terminal', title: 'npm run dev', preset: 'rodar', root: r } }, undefined, true); window.__f.terms[id] = e; return id; }, [root, estado]),
    terminais: (root) => p.evaluate(async (r) => { const { useAbertos } = await import('/src/data/frotaAbertos.ts'); return useAbertos.getState().janelas.filter((j) => j.c.k === 'card' && j.c.d.kind === 'terminal' && j.c.d.root === r).map((j) => j.id); }, root),
    telas: async (root, ver = 'telas') => { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, `/frota?dentro=${encodeURIComponent(`p:${root}`)}&ver=${ver}`); await espera(600); },
    /** Espera a faixa dizer isto. Devolve se disse a tempo. */
    diz: (re, ms = 15000) => p.waitForFunction(([s, f]) => new RegExp(s, f).test((document.querySelector('.tq-faixa')?.innerText ?? '').replace(/\s+/g, ' ')), [re.source, re.flags], { timeout: ms }).then(() => true, () => false),
    botao: (texto) => p.locator('.tq-faixa button', { hasText: texto }),
    guardado: () => p.evaluate(() => JSON.parse(localStorage.getItem('trama.telas.endereco') ?? '{}')),
    foto: async (f) => { if (pasta) await p.screenshot({ path: `${pasta}/${nome}-${f}.png` }); },
    fecha: async () => { erros.push(...x.erros.map((e) => `${nome}: ${e}`)); await x.fecha(); },
  };
};
const caso = async (num, nome, f) => { if (so && !so.includes(String(num))) return; A.modo = 'ok'; B.modo = 'ok'; const antes = erros.length; try { await f(); } catch (e) { erros.push(`${num}. ${nome}: o teste parou: ${String(e.message).split('\n')[0]}`); } for (let i = antes; i < erros.length; i++) if (!/^\d+\. /.test(erros[i])) erros[i] = `${num}. ${erros[i]}`; };
const LOCAL = `  ➜  Local:   http://localhost:${PA}/\r\n`;
const ate = async (f, ms = 8000) => { const fim = Date.now() + ms; for (;;) { if (await f()) return true; if (Date.now() > fim) return false; await espera(150); } };
/** A janela do trama fica escondida (minimizada, ou atrás de outra), ou volta. */
const esconder = (p, sim) => p.evaluate((s) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => s }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (s ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, sim);
const NO_AR = { running: true, failed: false, server: true, buffer: `$ npm run dev\r\n  ➜  Local:   http://localhost:${PA}/\r\n` };

try {
  await caso(1, 'terminal sem endereço', async () => {
    const t = await abrir('1', { [UM]: cmd(PA) });
    await t.terminal(UM, { running: true, failed: false, server: true, buffer: '$ npm run dev\r\nservidor pronto\r\n' });
    await t.telas(UM);
    ok(await t.diz(new RegExp(`No ar em localhost:${PA}`)), 'o terminal do projeto roda e não conta o endereço: vale a porta de sempre', await t.fala());
    ok(!/já estava rodando/.test(await t.fala()), 'e é o terminal deste projeto: não aparece "já estava rodando"', await t.fala());
    igual((await t.guardado())[UM], `http://localhost:${PA}/`, 'o endereço fica guardado para o projeto');
    ok((await t.chamadas('retratos.tirar')).length > 0, 'e os retratos começam');
    await t.foto('no-ar'); await t.fecha();
  });

  await caso(2, 'rodar de novo com o servidor lento', async () => {
    const t = await abrir('2', { [UM]: cmd(PA) });
    await t.terminal(UM, { running: true, failed: false, server: true, buffer: `$ npm run dev\r\n${LOCAL}` });
    await t.telas(UM);
    ok(await t.diz(new RegExp(`No ar em localhost:${PA}`)), 'começa no ar', await t.fala());
    A.modo = 7000; // o servidor continua de pé, só não responde a tempo
    ok(await t.diz(/O projeto parou de responder/, 22000), 'duas tentativas sem resposta: a faixa avisa', await t.fala());
    await t.botao('Rodar de novo').click();
    await espera(1500); A.modo = 'ok';
    ok(await t.diz(new RegExp(`No ar em localhost:${PA}`), 25000), 'o servidor volta a responder: a faixa volta sozinha para o ar', await t.fala());
    igual((await t.chamadas('term.stop')).length, 0, 'ninguém mandou parar o terminal');
    igual((await t.terminais(UM)).length, 1, 'e continua um terminal só');
    await t.fecha();
  });

  await caso(3, 'rodar de novo com o servidor de pé', async () => {
    const t = await abrir('3', { [UM]: cmd(PA) });
    const id = await t.terminal(UM, { running: true, failed: false, server: true, buffer: `$ npm run dev\r\n${LOCAL}` });
    await t.telas(UM);
    ok(await t.diz(new RegExp(`No ar em localhost:${PA}`)), 'começa no ar', await t.fala());
    A.modo = 7000;
    ok(await t.diz(/O projeto parou de responder/, 22000), 'a faixa avisa que parou de responder', await t.fala());
    A.modo = 'ok'; await t.botao('Rodar de novo').click(); // o servidor já respondia de novo quando a pessoa clicou
    ok(await t.diz(new RegExp(`No ar em localhost:${PA}`), 15000), 'a faixa volta para o ar', await t.fala());
    igual((await t.chamadas('term.stop')).length, 0, 'o servidor que estava funcionando não é derrubado');
    igual(await t.terminais(UM), [id], 'e o terminal é o mesmo de antes');
    await t.fecha();
  });

  await caso(4, 'endereço escrito no editor', async () => {
    const t = await abrir('4', { [UM]: null }), { p } = t;
    await t.telas(UM);
    ok(await t.diz(/Não achei como rodar este projeto/), 'sem comando para rodar: a faixa diz', await t.fala());
    await t.botao('Escrever o endereço').click();
    const campo = p.locator('.tl-end input'); await campo.waitFor(); await campo.fill(`localhost:${PA}`); await campo.press('Enter');
    ok(await t.diz(new RegExp(`No ar em localhost:${PA}`)), 'a pessoa escreveu o endereço no editor: a faixa da aba Telas também vai para o ar', await t.fala());
    igual((await t.guardado())[UM], `http://localhost:${PA}/`, 'o endereço que a pessoa escreveu fica guardado para o projeto');
    await t.foto('escrito'); await t.fecha();
  });

  await caso(5, 'endereço com outro projeto', async () => {
    // a) dois projetos do trama na mesma porta: o primeiro está rodando, o segundo guardou esse endereço num outro dia
    { const t = await abrir('5a', { [UM]: cmd(PA), [DOIS]: cmd(PA) }, { 'trama.telas.endereco': { [DOIS]: `http://localhost:${PA}/` } });
      await t.terminal(UM, { running: true, failed: false, server: true, buffer: `$ npm run dev\r\n${LOCAL}` });
      await t.telas(DOIS);
      ok(await t.diz(/Projeto parado\. O endereço dele está com outro projeto/), 'o endereço guardado está com outro projeto do trama: a faixa diz, e não mostra como no ar', await t.fala());
      await espera(1500);
      igual((await t.chamadas('retratos.tirar')).filter(([r]) => r === DOIS).length, 0, 'nenhum retrato é tirado do projeto errado');
      ok(await t.botao('Olhar de novo').count() === 1 && await t.botao('Rodar o projeto').count() === 1, 'a pessoa pode rodar este projeto ou mandar olhar de novo');
      await espera(7000);
      ok(/Projeto parado\. O endereço dele está com outro projeto/.test(await t.fala()), 'e a faixa continua assim enquanto o outro projeto estiver lá', await t.fala());
      await t.foto('outro'); await t.fecha(); }
    // b) um programa que já estava no endereço, rodado fora do trama: vale, mas o aviso não some ao trocar de aba
    { const t = await abrir('5b', { [UM]: cmd(PA), [DOIS]: cmd(PA) }), { p } = t;
      await t.telas(DOIS);
      ok(await t.diz(new RegExp(`No ar em localhost:${PA}.*já estava rodando`)), 'achado no ar sem terminal do trama: a faixa avisa que já estava rodando', await t.fala());
      ok(!(await t.guardado())[DOIS], 'e o endereço só achado não fica guardado', await t.guardado());
      await t.telas(DOIS, 'pastas'); await espera(900); await t.telas(DOIS);
      ok(await t.diz(new RegExp(`No ar em localhost:${PA}.*já estava rodando`)), 'trocar de aba e voltar não apaga o aviso', await t.fala());
      // c) o Editor de telas provou que a página é de outro projeto
      const provar = (dono) => p.evaluate(async ([r, u, d]) => { const m = await import('/src/components/telas/useRodar.ts'); m.provado(r, u, d); }, [DOIS, `http://localhost:${PA}/clientes`, dono]);
      const antes = (await t.chamadas('retratos.tirar')).length;
      await provar('outro');
      ok(await t.diz(/Projeto parado\. O endereço dele está com outro projeto/), 'o editor provou que a página é de outro projeto: a aba Telas para', await t.fala());
      igual((await t.chamadas('retratos.esquecer')).map((c) => c[0]), [DOIS], 'e as fotos tiradas do outro projeto são esquecidas');
      await espera(7500);
      ok(/Projeto parado\. O endereço dele está com outro projeto/.test(await t.fala()), 'e não volta sozinha para o ar enquanto o endereço responder', await t.fala());
      igual((await t.chamadas('retratos.tirar')).length, antes, 'sem tirar mais retratos');
      await t.botao('Olhar de novo').click();
      ok(await t.diz(new RegExp(`No ar em localhost:${PA}`)), '"Olhar de novo" confere outra vez', await t.fala());
      await provar('este');
      ok(await t.diz(new RegExp(`No ar em localhost:${PA}\\.(?!.*já estava rodando)`)), 'o editor provou que é deste projeto: some o "já estava rodando"', await t.fala());
      igual((await t.guardado())[DOIS], `http://localhost:${PA}/`, 'e o endereço fica guardado');
      await t.fecha(); }
  });

  await caso(6, 'subiu de novo em outra porta', async () => {
    const t = await abrir('6', { [UM]: cmd(PA) }), { p } = t;
    const id = await t.terminal(UM, { running: true, failed: false, server: true, buffer: `$ npm run dev\r\n${LOCAL}` });
    await t.telas(UM);
    ok(await t.diz(new RegExp(`No ar em localhost:${PA}`)), 'começa no ar', await t.fala());
    // a pessoa parou e rodou de novo no mesmo terminal, e a porta de sempre estava ocupada
    A.modo = 'fora'; await p.evaluate(([i, pb]) => window.__f.conta(i, `^C\r\n$ npm run dev\r\nPort in use, trying another one...\r\n  ➜  Local:   http://localhost:${pb}/\r\n`), [id, PB]);
    ok(await t.diz(new RegExp(`No ar em localhost:${PB}`), 20000), 'o terminal contou um endereço novo: a faixa vai para ele', await t.fala());
    igual((await t.guardado())[UM], `http://localhost:${PB}/`, 'e o endereço guardado passa a ser o novo');
    await t.fecha();
  });

  await caso(7, 'clique duplo, comando que não começa, e o campo do endereço', async () => {
    { const t = await abrir('7a', { [UM]: cmd(PA, true) }), { p } = t;
      A.modo = 700; // a porta responde devagar: dá tempo de um segundo clique chegar no meio
      await t.telas(UM);
      ok(await t.diz(/Projeto parado\. Com ele no ar, as telas ganham retrato\./), 'projeto parado: a faixa oferece rodar', await t.fala());
      await t.botao('Rodar o projeto').dblclick();
      ok(await t.diz(/Rodando o projeto neste computador\./), 'a faixa diz que está rodando', await t.fala());
      await espera(1500);
      igual((await t.terminais(UM)).length, 1, 'dois cliques seguidos abrem um terminal só');
      igual((await t.chamadas('term.stop')).length, 0, 'e o segundo clique não fecha o terminal que o primeiro abriu');
      ok(await p.evaluate(() => document.activeElement?.classList.contains('tq-faixa')), 'o botão clicado sumiu: o foco fica na faixa, e não no começo da página', await p.evaluate(() => document.activeElement?.className));
      // o terminal não conta o endereço e a porta já estava ocupada: depois de um tempo a pessoa pode escrever onde o projeto está
      ok(await t.botao('Escrever o endereço').count() === 0, 'logo de início não há o que escrever');
      await t.botao('Escrever o endereço').waitFor({ timeout: 15000 }).catch(() => undefined);
      ok(await t.botao('Escrever o endereço').count() === 1, 'rodando há um tempo sem endereço: a faixa oferece escrever o endereço', await t.fala());
      A.modo = 'ok'; await t.botao('Escrever o endereço').click();
      const campo = p.locator('.tl-end input'); await campo.waitFor({ timeout: 20000 }).catch(() => undefined);
      ok(await campo.count() === 1, 'e a janela do editor, ainda "rodando", também mostra o campo do endereço');
      if (await campo.count()) { await campo.fill(`localhost:${PA}`); await campo.press('Enter'); }
      ok(await t.diz(new RegExp(`No ar em localhost:${PA}`)), 'escrito o endereço, os dois lugares vão para o ar', await t.fala());
      await t.fecha(); }
    { const t = await abrir('7b', { [UM]: cmd(PB, true) }), { p } = t;
      B.modo = 'fora'; await p.evaluate(() => { window.__f.naoComeca = true; });
      await t.telas(UM);
      ok(await t.diz(/Projeto parado/), 'projeto parado', await t.fala());
      await t.botao('Rodar o projeto').click();
      ok(await t.diz(/O projeto não subiu\. O motivo está no terminal\./), 'o terminal não conseguiu nem começar o comando: a faixa mostra a falha, em vez de esperar para sempre', await t.fala());
      await t.foto('nao-comecou'); await t.fecha(); }
  });

  await caso(8, 'retratos: voltar à aba, código que muda e janela escondida', async () => {
    const t = await abrir('8', { [UM]: cmd(PA) }), { p } = t;
    const rodadas = async () => (await t.chamadas('retratos.tirar')).filter((c) => !c[2]).map((c) => c[1].length), lidas = async () => (await t.chamadas('sistema')).filter((c) => c[0] === UM).length;
    const guardada = () => p.evaluate((r) => JSON.parse(localStorage.getItem('trama.telas.rodada') ?? '{}')[r], UM);
    await t.terminal(UM, NO_AR); await t.telas(UM); const inicio = Date.now();
    ok(await t.diz(/No ar em .*2 retratos/), 'primeira visita: as duas telas ganham retrato', await t.fala());
    igual([await rodadas(), await guardada()], [[2], 'A1'], 'numa rodada só, e o trama guarda para que código esses retratos valem');
    // a) sair da aba e voltar: o trama lê o projeto de novo, e o código é o mesmo
    // (a troca de aba tem uma animação: sem esperar ela acabar, a aba Telas nem chega a sair)
    let n = await lidas(); await t.telas(UM, 'mapa'); await espera(2500); await t.telas(UM);
    ok(await ate(async () => (await lidas()) > n, 9000), 'ao voltar à aba, o trama lê o projeto de novo');
    await espera(5000);
    igual(await rodadas(), [2], 'voltar à aba com o código igual não fotografa o projeto de novo');
    // b) o código muda com a janela do trama escondida: a renovação espera a janela voltar, e não se perde
    await esconder(p, true); n = await lidas();
    await p.evaluate((r) => { window.__f.assina[r] = 'A2'; window.__f.mexe(r); }, UM);
    ok(await ate(async () => (await lidas()) > n, 9000), 'o código mudou, e o trama leu de novo');
    await espera(Math.max(5000, inicio + 22_500 - Date.now()));
    igual(await rodadas(), [2], 'com a janela escondida, a câmera espera');
    await esconder(p, false);
    ok(await ate(async () => (await rodadas()).length === 2, 9000), 'a janela voltou: os retratos se renovam, o pedido não se perdeu', await rodadas());
    ok(await ate(async () => (await guardada()) === 'A2', 5000), 'e passam a valer para o código novo', await guardada());
    // c) o código muda com a aba Telas fechada: ao voltar, os retratos se renovam sem esperar
    await t.telas(UM, 'mapa'); n = await lidas(); await p.evaluate((r) => { window.__f.assina[r] = 'A3'; window.__f.mexe(r); }, UM);
    ok(await ate(async () => (await lidas()) > n, 9000), 'com a aba Telas fechada, o código mudou e o mapa leu de novo');
    await t.telas(UM);
    ok(await ate(async () => (await rodadas()).length === 3, 5000), 'ao voltar à aba, os retratos se renovam na hora', await rodadas());
    // d) só uma folha de estilo mudou: o mapa não é lido de novo, e os retratos se renovam
    // (a leitura que a volta à aba pede termina antes: só depois se conta quantas houve)
    ok(await t.diz(/2 retratos/), 'a rodada termina', await t.fala()); await espera(4500); n = await lidas(); const antes = Date.now();
    await p.evaluate((r) => { window.__f.estilo(r); }, UM);
    ok(await ate(async () => (await rodadas()).length === 4, 26_000), 'mudou uma folha de estilo: os retratos se renovam', await rodadas());
    ok(Date.now() - antes > 3000, 'depois de esperar o projeto assentar', Date.now() - antes);
    igual(await lidas(), n, 'sem ler o projeto de novo');
    await t.fecha();
  });

  await caso(9, 'retratos: a conta da rodada, o projeto que demora e o modo leve', async () => {
    { const t = await abrir('9', { [UM]: cmd(PA) }), { p } = t;
      await p.evaluate(() => { window.__f.demoraFoto = 3000; });
      await t.terminal(UM, NO_AR); await t.telas(UM);
      ok(await t.diz(/Tirando os retratos: 1 de 2\./), 'a rodada começa pela primeira tela', await t.fala());
      // a) uma foto avulsa, de outra tela, chega no meio: não é da rodada
      await p.evaluate(async ([r, u]) => { const m = await import('/src/components/telas/retratos.ts'); m.tirarUm(r, 'tela:/avulsa', u); }, [UM, `http://localhost:${PA}/avulsa`]);
      await espera(500);
      ok(/Tirando os retratos: 1 de 2\./.test(await t.fala()), 'a foto avulsa não adianta a conta da rodada', await t.fala());
      ok(await t.diz(/2 retratos/, 12000), 'e a rodada chega ao fim', await t.fala());
      // b) o projeto demora a responder no meio de uma rodada
      await p.evaluate(() => { window.__f.demoraFoto = 40; window.__f.calado = true; });
      await t.botao('Atualizar').click();
      ok(await t.diz(/Os retratos pararam no meio\. O projeto demorou a responder\./), 'a rodada que parou diz o que houve com os retratos', await t.fala());
      ok(/No ar em/.test(await t.fala()) && !/O projeto não respondeu/.test(await t.fala()), 'sem dizer "o projeto não respondeu" ao lado de "No ar"', await t.fala());
      await p.evaluate(() => { window.__f.calado = false; });
      await t.botao('Atualizar').click();
      ok(await t.diz(/No ar em [^.]*\. 2 retratos/), 'a pessoa pede de novo: os retratos voltam e o aviso some', await t.fala());
      // c) o app não aceitou o pedido
      await p.evaluate(() => { window.__f.recusa = true; }); await t.botao('Atualizar').click();
      ok(await t.diz(/Não deu para tirar os retratos\./), 'o pedido que o app não aceitou aparece, em vez de a rodada acabar calada', await t.fala());
      await t.fecha(); }
    // d) no modo leve a câmera só trabalha quando a pessoa pede
    { const t = await abrir('9-leve', { [UM]: cmd(PA) }, {}, { 'trama-leve': 'sempre' });
      await t.terminal(UM, NO_AR); await t.telas(UM);
      ok(await t.diz(/No ar em .*0 de 2 retratos/), 'no modo leve o projeto aparece no ar, e os retratos esperam', await t.fala());
      await espera(3000);
      igual((await t.chamadas('retratos.tirar')).length, 0, 'sem a pessoa pedir, a câmera não fotografa');
      await t.botao('Tirar os retratos').click();
      ok(await t.diz(/2 retratos/), 'ela pede, e os retratos saem', await t.fala());
      await t.fecha(); }
  });

  await caso(10, 'o exemplo do endereço e a cópia de um agente', async () => {
    { const t = await abrir('10', { [DOIS]: cmd(PA) }, {}, {}, true), { p } = t;
      await t.terminal(DOIS, NO_AR); await t.telas(DOIS);
      ok(await t.diz(/No ar em/), 'o projeto com endereços que mudam está no ar', await t.fala());
      const cartao = (rota) => p.locator('.tq-card', { has: p.locator('.tq-rota', { hasText: rota }) }), ped = cartao('/lojas/:loja/pedidos/:id'), form = ped.locator('.tq-exemplo'), usar = form.getByRole('button', { name: 'Usar' }), aviso = async () => (await form.locator('[role=status]').innerText()).trim();
      ok(await form.waitFor({ timeout: 9000 }).then(() => true, () => false), 'a tela com dois pedaços que mudam pede os exemplos');
      igual(await form.locator('label span').allInnerTexts(), ['loja', 'id'], 'um campo para cada pedaço');
      ok(await usar.isDisabled(), 'sem nada escrito, "Usar" espera');
      await form.locator('input').nth(0).fill('centro');
      ok(await usar.isDisabled(), 'com um pedaço só o endereço ainda não fecha: "Usar" continua esperando');
      igual(await aviso(), 'Falta o valor de id.', 'e o cartão diz o que falta');
      await form.locator('input').nth(1).fill('..');
      igual([await aviso(), await usar.isDisabled()], ['Um ponto sozinho não serve de exemplo: no endereço, ele troca de pasta.', true], 'dois pontos sozinhos não servem de exemplo, e o cartão diz por quê');
      ok(!(await form.evaluate((el) => { const b = el.getBoundingClientRect(); return [...el.querySelectorAll('p, label, button')].some((x) => { const a = x.getBoundingClientRect(); return a.width > 0 && (a.bottom > b.bottom + 1 || a.right > b.right + 1); }); })), 'nada do formulário fica cortado, mesmo com dois campos e o aviso');
      await t.foto('exemplo');
      await form.locator('input').nth(1).fill('12'); ok(await usar.isEnabled(), 'com os dois pedaços, dá para usar');
      await usar.click();
      const alvo = `http://localhost:${PA}/painel/lojas/centro/pedidos/12`, pedidos = async () => (await t.chamadas('retratos.tirar')).flatMap((c) => c[1]);
      ok(await ate(async () => (await pedidos()).includes(alvo), 8000), 'e a câmera fotografa o endereço montado com os dois, depois do começo do projeto (/painel)', await pedidos());
      const fora = (await pedidos()).filter((u) => !String(u).startsWith(`http://localhost:${PA}/painel/`));
      igual([fora, (await pedidos()).includes(`http://localhost:${PA}/painel/`)], [[], true], 'num projeto servido em /painel, nenhum retrato é pedido fora dele, e a entrada é /painel/');
      // o pedaço que pode faltar
      const blog = cartao('/blog/:slug?');
      igual([await blog.locator('.tq-foto').count(), await blog.locator('.tq-exemplo').count()], [1, 0], 'a tela com um pedaço que pode faltar não pede exemplo: o endereço fecha sem ele');
      igual(await blog.locator('.tq-ex').getAttribute('aria-label'), 'Exemplo usado no endereço: nenhum. Trocar', 'o botão do exemplo tem nome para quem usa leitor de tela');
      await blog.locator('.tq-ex').click();
      igual(await blog.locator('.tq-exemplo input').getAttribute('placeholder'), 'pode ficar vazio', 'e, ao trocar o exemplo, o campo diz que pode ficar vazio');
      await t.fecha(); }
    // a lente na cópia de um agente: a tela nova dela não abre no editor, e as outras avisam o que cada botão abre
    { const t = await abrir('10-lente', { [UM]: cmd(PA) }), { p } = t;
      await t.terminal(UM, NO_AR); await t.telas(UM);
      ok(await t.diz(/2 retratos/), 'o projeto está no ar, com os retratos', await t.fala());
      const rodadas = (await t.chamadas('retratos.tirar')).length;
      await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, `/frota?dentro=${encodeURIComponent(`p:${UM}`)}&ver=telas&lente=t0`);
      const cartao = (rota) => p.locator('.tq-card', { has: p.locator('.tq-rota', { hasText: rota }) }), nova = cartao('/novidades'), velha = cartao('/clientes'), editar = (c) => c.getByRole('button', { name: 'Editar', exact: true });
      ok(await nova.waitFor({ timeout: 9000 }).then(() => true, () => false), 'com a lente na cópia do agente, a tela nova dela aparece');
      igual([await editar(nova).isDisabled(), await editar(nova).getAttribute('title')], [true, 'Esta tela só existe na cópia do agente. Dá para editar depois de juntar.'], 'a tela que só existe na cópia não abre no editor, e o botão diz por quê');
      ok(await nova.locator('.tq-foto-b').isDisabled(), 'nem tocando no lugar do retrato');
      ok(/O editor mostra o projeto no ar/.test(await editar(velha).getAttribute('title')), 'nas outras telas, "Editar" avisa que abre o projeto no ar, e não a cópia', await editar(velha).getAttribute('title'));
      ok(/na cópia do agente/.test(await velha.getByRole('button', { name: 'Código', exact: true }).getAttribute('title')), 'e "Código" avisa que abre a cópia');
      await espera(5000);
      igual((await t.chamadas('retratos.tirar')).length, rodadas, 'a leitura da cópia não manda fotografar o projeto de novo');
      await t.foto('lente'); await t.fecha(); }
  });
} finally { await nav.close(); await A.fecha(); await B.fecha(); }

console.log(erros.length ? `${erros.join('\n')}\ntelas-no-ar: ${erros.length} de ${n} falharam` : `telas-no-ar: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
