/**
 * As telas do projeto em cartões (0.43, parte 2 do Editor de telas) no app de verdade, com um projeto de verdade no ar.
 *
 * O caminho inteiro da pessoa: traz o projeto para a Frota, abre a aba Telas, vê um cartão por tela, roda o projeto, e a
 * câmera escondida tira o retrato de cada uma. Depois: a tela com um pedaço do endereço que muda, a tela que tenta sair do
 * computador, a tela de sair (que fica sem retrato), a tela que pede permissões, abrir o Editor de telas pelo cartão, a IA
 * de fora, o login feito no editor que vale para os retratos, o retrato que se renova quando o código muda, e o projeto que para.
 *
 *   npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node tests/telas-vista-app-0.43.mjs [pasta das fotos]
 * No Windows roda sem o xvfb-run (é o que o GitHub faz em .github/workflows/testes-windows.yml).
 */
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { abrirTelas, espera } from './apoio/app-telas.mjs';
const AQUI = path.dirname(path.dirname(fileURLToPath(import.meta.url))), fotos = process.argv[2] ?? '', T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-vista-')), P = path.join(T, 'padaria'), PORTA = 5341, FORA = 5342; if (fotos) fs.mkdirSync(fotos, { recursive: true });
const erros = []; let n = 0; const ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? '  ok  ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); }, eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });

/* ---------- o projeto: React com rotas; cada tela é de uma cor só, para o retrato dizer de quem é ---------- */
const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(P, f)), { recursive: true }); fs.writeFileSync(path.join(P, f), t); }, le = (f) => fs.readFileSync(path.join(P, f), 'utf8'), git = (...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', ...a], { cwd: P, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const VITE = path.join(fs.realpathSync(path.join(AQUI, 'node_modules/vite')), 'bin/vite.js');
const COR = { '/': [29, 78, 216], '/produtos': [21, 128, 61], '/pedido/:id': [180, 83, 9], '/cliente/:nome': [126, 34, 206], '/conta': [15, 118, 110], '/entrar': [190, 18, 60], '/parceiro': [17, 17, 17], '/avisos': [202, 138, 4] }, hex = (c) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
w('package.json', JSON.stringify({ name: 'padaria', private: true, type: 'module', scripts: { dev: `node ${JSON.stringify(VITE.replace(/\\/g, '/'))} --port ${PORTA} --strictPort` }, dependencies: { react: '^19.0.0', 'react-router': '^7.0.0' } }, null, 2)); w('.gitignore', 'node_modules\n');
w('vite.config.js', `import react from '@vitejs/plugin-react'\nexport default { plugins: [react()], cacheDir: ${JSON.stringify(path.join(T, 'cache'))}, server: { fs: { strict: false } } }\n`);
w('index.html', '<!doctype html>\n<html lang="pt-BR"><head><meta charset="utf-8"><title>Padaria</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>\n');
w('src/main.jsx', "import { createRoot } from 'react-dom/client'\nimport { BrowserRouter } from 'react-router'\nimport './app.css'\nimport App from './App.jsx'\ncreateRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)\n");
w('src/App.jsx', "import { Route, Routes } from 'react-router'\nimport { Inicio } from './telas/Inicio.jsx'\nimport { Produtos } from './telas/Produtos.jsx'\nimport { Pedido } from './telas/Pedido.jsx'\nimport { Cliente } from './telas/Cliente.jsx'\nimport { Sair } from './telas/Sair.jsx'\nimport { Parceiro } from './telas/Parceiro.jsx'\nimport { Avisos } from './telas/Avisos.jsx'\nimport { Conta } from './telas/Conta.jsx'\nimport { Entrar } from './telas/Entrar.jsx'\nexport default function App() {\n  return (\n    <Routes>\n      <Route path=\"/\" element={<Inicio />} />\n      <Route path=\"/produtos\" element={<Produtos />} />\n      <Route path=\"/pedido/:id\" element={<Pedido />} />\n      <Route path=\"/cliente/:nome\" element={<Cliente />} />\n      <Route path=\"/sair\" element={<Sair />} />\n      <Route path=\"/parceiro\" element={<Parceiro />} />\n      <Route path=\"/avisos\" element={<Avisos />} />\n      <Route path=\"/conta\" element={<Conta />} />\n      <Route path=\"/entrar\" element={<Entrar />} />\n    </Routes>\n  )\n}\n");
w('src/telas/Inicio.jsx', "import { Link } from 'react-router'\nexport function Inicio() {\n  return (\n    <main className=\"inicio\">\n      <h1>Padaria do bairro</h1>\n      <Link to=\"/produtos\">Produtos</Link>\n      <Link to=\"/pedido/12\">Pedido de hoje</Link>\n    </main>\n  )\n}\n");
w('src/telas/Produtos.jsx', "export function Produtos() {\n  return <main className=\"produtos\"><h1>Produtos</h1></main>\n}\n");
w('src/telas/Pedido.jsx', "import { useParams } from 'react-router'\nexport function Pedido() {\n  const { id } = useParams()\n  return <main className=\"pedido\"><h1>Pedido {id}</h1></main>\n}\n");
w('src/telas/Cliente.jsx', "import { useParams } from 'react-router'\nexport function Cliente() {\n  const { nome } = useParams()\n  return <main className=\"cliente\"><h1 id=\"quem\">Cliente {nome}</h1></main>\n}\n");
// esta tela manda a pessoa para outro site assim que abre: a câmera não pode ir junto
w('src/telas/Parceiro.jsx', `import { useEffect } from 'react'\nexport function Parceiro() {\n  useEffect(() => { window.location.href = 'http://127.0.0.2:${FORA}/tchau' }, [])\n  return <main className="parceiro"><h1>Indo ao parceiro</h1></main>\n}\n`);
// esta tira a pessoa da conta assim que abre: se a câmera passasse por ela, quem entrou pelo editor sairia sem saber
w('src/telas/Sair.jsx', "import { useEffect } from 'react'\nexport function Sair() {\n  useEffect(() => { localStorage.removeItem('entrou') }, [])\n  return <main className=\"sair\"><h1>Você saiu</h1></main>\n}\n");
// esta pede para mostrar avisos e pergunta se pode saber a localização: a cor de fundo conta a resposta que recebeu
w('src/telas/Avisos.jsx', "import { useEffect, useState } from 'react'\nexport function Avisos() {\n  const [v, setV] = useState('')\n  useEffect(() => {\n    Promise.all([Notification.requestPermission(), navigator.permissions.query({ name: 'geolocation' }).then((x) => x.state)])\n      .then(([a, b]) => setV(a === 'denied' && b === 'denied' ? 'negado' : 'liberado'), () => setV('liberado'))\n  }, [])\n  return <main className={'avisos ' + v}><h1>Avisos</h1></main>\n}\n");
// esta só abre para quem entrou: sem o login, manda para a tela de entrar
w('src/telas/Conta.jsx', "import { Navigate } from 'react-router'\nexport function Conta() {\n  if (!localStorage.getItem('entrou')) return <Navigate to=\"/entrar\" replace />\n  return <main className=\"conta\"><h1>Minha conta</h1></main>\n}\n");
w('src/telas/Entrar.jsx', "import { useNavigate } from 'react-router'\nexport function Entrar() {\n  const ir = useNavigate()\n  return (\n    <main className=\"entrar\">\n      <h1>Entrar</h1>\n      <button id=\"entra\" onClick={() => { localStorage.setItem('entrou', '1'); ir('/conta') }}>Entrar na padaria</button>\n    </main>\n  )\n}\n");
const CSS = `* { box-sizing: border-box }\nbody { margin: 0; font-family: sans-serif }\nmain { min-height: 100vh; padding: 32px; color: #ffffff }\na { display: block; color: #ffffff }\n.inicio { background: ${hex(COR['/'])} }\n.produtos { background: ${hex(COR['/produtos'])} }\n.pedido { background: ${hex(COR['/pedido/:id'])} }\n.cliente { background: ${hex(COR['/cliente/:nome'])} }\n.parceiro { background: ${hex(COR['/parceiro'])} }\n.sair { background: #464646 }\n.avisos { background: #555555 }\n.avisos.negado { background: ${hex(COR['/avisos'])} }\n.avisos.liberado { background: #ff00ff }\n.conta { background: ${hex(COR['/conta'])} }\n.entrar { background: ${hex(COR['/entrar'])} }\nbutton { font-size: 20px; padding: 12px 20px }\n`; w('src/app.css', CSS);
fs.symlinkSync(path.dirname(path.dirname(path.dirname(VITE))), path.join(P, 'node_modules'), 'junction'); git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'A padaria');
/** O site de fora: anota quem bate nele. Ninguém pode bater. */
const bateram = [], fora = http.createServer((q, r) => { bateram.push(q.url); r.end('<h1>fora</h1>'); }); await new Promise((r) => fora.listen(FORA, '127.0.0.2', r));
const quemAtende = () => { try { return Number(process.platform === 'win32' ? execFileSync('powershell', ['-NoProfile', '-Command', `(Get-NetTCPConnection -LocalPort ${PORTA} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess`], { encoding: 'utf8' }).trim() : execFileSync('lsof', ['-ti', `tcp:${PORTA}`, '-sTCP:LISTEN'], { encoding: 'utf8' }).trim().split('\n')[0]) || 0; } catch { return 0; } };
const derruba = () => { const quem = quemAtende(); if (!quem) return false; try { process.kill(quem); return true; } catch { return false; } };

const t = await abrirTelas(P, { fotos, w: 1440, h: 900 }), { p, ate } = t;
const cartao = (rota) => p.locator('.tq-card', { has: p.locator('.tq-rota', { hasText: new RegExp(`^${rota.replace(/[/:]/g, '\\$&')}$`) }) }), faixa = () => p.locator('.tq-faixa').innerText().then((x) => x.replace(/\s*\n\s*/g, ' | ').trim());
/** A cor do retrato, longe do título: o cartão mostra a foto que a câmera tirou. */
const cor = (rota) => cartao(rota).locator('.tq-foto img').evaluate(async (img) => { await img.decode().catch(() => undefined); const k = document.createElement('canvas'); k.width = 16; k.height = 10; const g = k.getContext('2d'); g.drawImage(img, 0, 0, 16, 10); return [...g.getImageData(8, 8, 1, 1).data].slice(0, 3); }).catch(() => null);
const perto = (a, b) => !!a && a.every((x, i) => Math.abs(x - b[i]) <= 26), temCor = (rota, c, ms = 30_000) => ate(async () => perto(await cor(rota), c), ms);
/** O que a pessoa escreve como exemplo de endereço. Fica neste computador: a IA não pode receber. */
const DIGITADO = 'ana-7731';
/** As telas na ordem dos cartões. Todas ganham retrato, menos a de sair. */
const TODAS = ['/', '/produtos', '/pedido/:id', '/avisos', '/cliente/:nome', '/conta', '/entrar', '/parceiro', '/sair'];
/** A IA de fora, pela porta de verdade do app (a mesma do MCP). A janela de licença é do sistema: o teste responde por ela (1 permite, 0 recusa). */
const porta = () => { for (const f of [path.join(t.ud, 'mcp.json'), ...fs.readdirSync(t.ud).map((x) => path.join(t.ud, x, 'mcp.json'))]) if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8')); throw new Error('sem mcp.json'); };
const ia = async (tool, args = {}) => { const { port, token } = porta(); const r = await (await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', headers: { 'x-trama-token': token }, body: JSON.stringify({ tool, args }) })).json(); return r.ok ? (r.result.output ?? r.result) : { erro: r.error }; };
const perguntou = () => t.app.evaluate(() => globalThis.__d.msgs.map((m) => `${m.message}\n${m.detail}`)), responde = (x) => t.app.evaluate((_e, v) => { globalThis.__d.msgs.length = 0; globalThis.__d.resposta = v; }, x);
const editor = () => p.locator('.jn', { has: p.locator('.jn-barra b', { hasText: 'Telas' }) }), naTela = (caminho, ms = 20_000) => ate(async () => (await t.dentro('location.pathname').catch(() => '')) === caminho, ms);
try {
  /* ---------- a aba, os cartões e o projeto parado ---------- */
  await p.getByRole('tab', { name: /^Telas/ }).click(); await p.locator('.tq-card').first().waitFor({ timeout: 30_000 }); await espera(900);
  eq(await p.locator('.tt-abas button span').allInnerTexts(), ['Pastas', 'Telas', 'Mapa', 'Dados', 'O que mudou'], 'a aba Telas fica entre as Pastas e o Mapa');
  eq(await p.locator('.tq-card .tq-rota').allInnerTexts(), TODAS, 'um cartão por tela: a entrada, quem ela abre, e o resto');
  eq(await p.getByRole('tab', { name: /^Telas/ }).locator('em').innerText(), '9', 'a aba conta as telas achadas');
  eq(await cartao('/').locator('h3').innerText(), 'Início', 'o cartão diz o nome da tela'); eq(await cartao('/').locator('.tq-arq').innerText(), 'src/telas/Inicio.jsx', 'e o arquivo dela');
  ok(/^abre 2 telas/.test(await cartao('/').locator('.tq-fatos').innerText()), 'a entrada diz quantas telas abre', await cartao('/').locator('.tq-fatos').innerText());
  eq(await p.locator('.fr-ws .react-flow__edge').count(), 3, 'e um fio vai dela para cada uma (o terceiro é o da conta, que manda para a tela de entrar)');
  ok(/Projeto parado/.test(await faixa()), 'com o projeto parado, a faixa diz isso', await faixa()); eq(await p.locator('.tq-foto img').count(), 0, 'e nenhum cartão inventa retrato');
  ok(/com o projeto no ar/.test(await cartao('/').locator('.tq-vazio').innerText()), 'o cartão diz quando o retrato aparece'); await t.foto('vista-1-parado');

  /* ---------- rodar: a câmera tira o retrato de cada tela ---------- */
  await p.locator('.tq-faixa').getByRole('button', { name: 'Rodar o projeto' }).click();
  ok(await ate(async () => /No ar em localhost:5341/.test(await faixa()), 60_000), 'rodar pela faixa põe o projeto no ar', await faixa());
  eq([await p.locator('.jn.fundo').count(), await p.locator('.jn:not(.fundo)').count()], [1, 0], 'o terminal do projeto roda no fundo, sem tampar os cartões');
  ok(await temCor('/', COR['/']), 'o retrato da entrada é a tela da entrada', await cor('/')); ok(await temCor('/produtos', COR['/produtos']), 'o dos Produtos é a dos Produtos', await cor('/produtos'));
  ok(await temCor('/pedido/:id', COR['/pedido/:id']), 'a tela com código no endereço usa o exemplo que o próprio código escreve', await cor('/pedido/:id')); eq((await cartao('/pedido/:id').locator('.tq-ex').innerText()).trim(), '12', 'e mostra qual foi');
  await t.foto('vista-2-retratos');

  /* ---------- a tela sem exemplo: a pessoa escreve um ---------- */
  const cli = cartao('/cliente/:nome'); ok(/tem um pedaço que muda/.test(await cli.locator('.tq-exemplo').innerText()), 'sem exemplo no código, o cartão pede um'); eq(await cli.locator('.tq-foto').count(), 0, 'e não fotografa um endereço inventado');
  await cli.locator('.tq-exemplo input').fill(DIGITADO); await cli.getByRole('button', { name: 'Usar' }).click();
  ok(await temCor('/cliente/:nome', COR['/cliente/:nome']), 'com o exemplo, o retrato vem', await cor('/cliente/:nome')); eq((await cli.locator('.tq-ex').innerText()).trim(), DIGITADO, 'e o exemplo fica à vista, para trocar');
  eq(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('trama.telas.exemplos') ?? '{}'))[0]), { 'tela:/cliente/:nome': { nome: DIGITADO } }, 'o exemplo fica guardado neste computador');

  /* ---------- a tela que tenta sair do computador ---------- */
  ok(await temCor('/parceiro', COR['/parceiro']), 'a tela que manda para outro site é fotografada antes de sair', await cor('/parceiro'));
  // o selo tem duas partes: o que aparece, e a explicação que só o leitor de tela lê
  const selo = (rota) => cartao(rota).locator('.tq-selo-foto').evaluate((el) => { const c = el.cloneNode(true), l = c.querySelector('.tq-so-leitor'), oculto = l?.textContent ?? ''; l?.remove(); return [c.textContent.trim(), oculto]; });
  { const [visto, oculto] = await selo('/parceiro'); eq(visto, 'sai para 127.0.0.2', 'e o cartão diz para onde ela tenta ir'); ok(/tentou sair deste computador/.test(oculto), 'com a explicação para quem usa leitor de tela', oculto); }
  eq(bateram, [], 'a câmera não foi até o site de fora');

  /* ---------- a janela dos retratos não ganha permissão, e a tela de sair fica sem retrato ---------- */
  ok(await temCor('/avisos', COR['/avisos']), 'a tela que pede para mostrar avisos e saber a localização recebe "não" na janela dos retratos', await cor('/avisos'));
  eq((await perguntou()).filter((m) => / quer /.test(m)), [], 'e o trama não pergunta nada à pessoa em nome dessa janela');
  ok(await ate(async () => /8 retratos/.test(await faixa()) && !/Tirando/.test(await faixa()), 30_000), 'a faixa conta os retratos: todas as telas, menos a de sair', await faixa());
  ok(/Tela de sair/.test(await cartao('/sair').locator('.tq-vazio').innerText().catch(() => '')) && await cartao('/sair').locator('.tq-foto img').count() === 0, 'a tela de sair fica sem retrato, e o cartão diz por quê', await cartao('/sair').innerText().catch(() => ''));
  await t.foto('vista-3-completa');

  /* ---------- do cartão para o Editor de telas ---------- */
  await cartao('/produtos').getByRole('button', { name: 'Editar', exact: true }).click(); await t.pronta();
  eq(await t.dentro('location.pathname'), '/produtos', 'Editar abre o Editor de telas naquela tela'); await t.foto('vista-4-editor');
  await editor().getByRole('button', { name: 'Fechar janela' }).click(); await espera(700);

  /* ---------- a IA de fora: pede licença, vê as telas e abre uma no editor, sem mudar nada no projeto ---------- */
  { await responde(0); let r = await ia('ver_telas_do_projeto'); const m0 = await perguntou();
    ok(m0.length === 1 && m0[0].startsWith('Deixar a IA ler este projeto?') && m0[0].includes('Uma IA de fora do trama') && m0[0].includes(P), 'antes de ver as telas, a IA de fora pede licença para ler aquele projeto', m0);
    eq([r.quantas, r.telas?.map((x) => x.endereco)], [9, TODAS], 'com a licença, a IA vê as mesmas telas dos cartões'); ok(path.basename(P) === r.projeto, 'do projeto certo', r.projeto);
    eq([r.projeto_no_ar, r.telas?.map((x) => x.retrato)], [true, TODAS.map((x) => (x === '/sair' ? 'não tem' : 'tem'))], 'sabe que o projeto está no ar e de que telas há retrato');
    const de = (e) => r.telas?.find((x) => x.endereco === e) ?? {};
    eq([de('/pedido/:id').exemplo, de('/cliente/:nome').exemplo, de('/parceiro').tenta_sair_para], [{ id: '12' }, 'escolhido pela pessoa', '127.0.0.2'], 'o exemplo que o código escreve vai, o que a pessoa digitou não, e a tela que tenta sair vem marcada');
    eq(TODAS.filter((x) => de(x).encerra_sessao), ['/sair'], 'a tela de sair também vem marcada: abrir encerra a sessão');
    ok(!JSON.stringify(r).includes(DIGITADO) && !/data:image|base64/.test(JSON.stringify(r)), 'nem o valor digitado nem as fotos saem do computador', r);
    r = await ia('abrir_tela_no_editor', { tela: '/cliente/:nome' });
    ok(r.aberta === true && /Cliente/.test(r.tela ?? '') && await naTela(`/cliente/${DIGITADO}`), 'abrir a tela usa o exemplo da pessoa', [r, await t.dentro('location.pathname').catch(() => '')]); ok(!JSON.stringify(r).includes(DIGITADO), 'sem devolver o valor para a IA', r);
    r = await ia('abrir_tela_no_editor', { tela: 'produtos' }); ok(r.aberta === true && await naTela('/produtos') && await editor().count() === 1, 'pelo nome, a mesma janela vai para outra tela', r);
    r = await ia('abrir_tela_no_editor', { tela: '/pedido/:id', exemplo: { id: 'A/7?x=1' } }); ok(r.aberta === true && await naTela('/pedido/A%2F7%3Fx%3D1'), 'o exemplo que a IA manda entra como texto: não muda de pasta nem vira pergunta no endereço', [r, await t.dentro('location.href').catch(() => '')]);
    await t.pronta(); const v = await ia('ver_editor_de_telas', { listar: true }); ok(Array.isArray(v.na_tela) && v.na_tela.length > 0 && v.editor?.id === r.editor?.id, 'daí as ferramentas do editor enxergam a tela aberta', v); await t.foto('vista-ia');
    r = await ia('abrir_tela_no_editor', { tela: '/sair' }); await espera(700);
    ok(r.aberta === false && /encerra a sessão/.test(r.motivo ?? '') && await t.dentro('location.pathname').catch(() => '') === '/pedido/A%2F7%3Fx%3D1', 'a IA não abre a tela de sair: isso tiraria a pessoa da conta dela no projeto', [r, await t.dentro('location.pathname').catch(() => '')]);
    eq([(await perguntou()).length, git('status', '--short'), bateram], [1, '', []], 'a licença foi pedida uma vez só, nada mudou no projeto e ninguém foi ao site de fora');
    await editor().getByRole('button', { name: 'Fechar janela' }).click(); await espera(700); await t.app.evaluate(() => { globalThis.__d.resposta = 0; }); }

  /* ---------- a tela atrás do login: quem entra pelo Editor de telas aparece logado no retrato ---------- */
  ok(await temCor('/conta', COR['/entrar']), 'a tela que pede login sai com a foto da tela de entrar', await cor('/conta')); { const [visto, oculto] = await selo('/conta'); eq(visto, 'abriu em /entrar', 'e o cartão diz onde ela foi parar'); ok(/o projeto levou para outro/.test(oculto), 'com a explicação para quem usa leitor de tela', oculto); }
  await cartao('/entrar').getByRole('button', { name: 'Editar', exact: true }).click(); await t.pronta(); await editor().getByRole('radio', { name: 'Usar' }).click(); await espera(300);
  await t.clica('#entra'); ok(await naTela('/conta'), 'a pessoa entra pelo Editor de telas, no modo Usar', await t.dentro('location.pathname').catch(() => ''));
  // a página do projeto, no editor: uma sessão só dela, e permissão só com a palavra da pessoa (a janela é do sistema: 1 é "Bloquear")
  eq(await t.app.evaluate(({ webContents, session }) => { const x = webContents.getAllWebContents().find((y) => y.getType() === 'webview'); return [x.session === session.fromPartition('persist:trama-local'), x.session === session.fromPartition('persist:trama-navegador')]; }), [true, false], 'a página do projeto roda na sessão das páginas do projeto, separada da do navegador do trama');
  await responde(1); eq(await t.dentro('Notification.requestPermission()'), 'denied', 'no Editor de telas, a página do projeto só mostra avisos se a pessoa deixar');
  { const q = await perguntou(); ok(q.length === 1 && q[0].startsWith('localhost:5341 quer mostrar notificações.'), 'e quem pergunta é o trama, dizendo de que endereço veio o pedido', q); } await responde(0);
  await editor().getByRole('button', { name: 'Fechar janela' }).click(); await espera(700); await p.locator('.tq-faixa').getByRole('button', { name: 'Atualizar' }).click();
  ok(await temCor('/conta', COR['/conta']), 'depois de Atualizar, o retrato é o da tela de dentro: o login feito no editor vale para a câmera', await cor('/conta'));
  ok(await ate(async () => await cartao('/conta').locator('.tq-selo-foto').count() === 0 && !/Tirando/.test(await faixa()), 30_000), 'e o selo do desvio some', await cartao('/conta').innerText().catch(() => ''));
  // a rodada inteira passou, e a pessoa continua dentro: a câmera não abriu a tela de sair
  await cartao('/conta').getByRole('button', { name: 'Editar', exact: true }).click(); await t.pronta();
  eq([await t.dentro('location.pathname'), await t.texto('h1')], ['/conta', 'Minha conta'], 'depois dos retratos, a pessoa continua dentro do projeto');
  await editor().getByRole('button', { name: 'Fechar janela' }).click(); await espera(700);

  /* ---------- a trava das sessões: página embutida só entra em sessão da lista ---------- */
  await p.evaluate(() => { const x = document.createElement('webview'); x.id = 'intrusa'; x.setAttribute('partition', 'persist:qualquer-outra'); x.setAttribute('src', 'about:blank'); x.style.cssText = 'position:fixed;left:0;top:0;width:12px;height:12px;opacity:0;pointer-events:none'; document.body.appendChild(x); });
  eq(await ate(() => t.app.evaluate(({ webContents, session }) => { const x = webContents.getAllWebContents().find((y) => y.getType() === 'webview'); return x ? (x.session === session.fromPartition('persist:trama-navegador') ? 'a do navegador' : x.session === session.fromPartition('persist:qualquer-outra') ? 'a que ela pediu' : 'outra') : ''; }), 10_000), 'a do navegador', 'uma página embutida que pede uma sessão fora da lista fica na do navegador do trama');
  await p.evaluate(() => document.getElementById('intrusa')?.remove()); await ate(() => t.app.evaluate(({ webContents }) => !webContents.getAllWebContents().some((y) => y.getType() === 'webview')), 10_000);

  /* ---------- o código muda: o retrato se renova ---------- */
  const ROXO = [88, 28, 135]; w('src/app.css', CSS.replace(hex(COR['/produtos']), hex(ROXO))); await espera(600);
  await p.locator('.tq-faixa').getByRole('button', { name: 'Atualizar' }).click(); ok(await temCor('/produtos', ROXO), 'Atualizar tira o retrato de novo, já com a cor nova', await cor('/produtos'));
  const CINZA = [55, 65, 81]; await ate(async () => /retratos/.test(await faixa()) && !/Tirando/.test(await faixa()), 30_000); w('src/app.css', CSS.replace(hex(COR['/produtos']), hex(ROXO)).replace(hex(COR['/']), hex(CINZA)));
  ok(await temCor('/', CINZA, 60_000), 'e sem pedir: o código mudou, o retrato da entrada se renova sozinho', await cor('/')); await t.foto('vista-5-renovou');

  /* ---------- o terminal: no fundo até a pessoa pedir ---------- */
  await p.locator('.tq-faixa').getByRole('button', { name: 'Ver o terminal do projeto' }).click(); await espera(500);
  eq([await p.locator('.jn.fundo').count(), await p.locator('.jn:not(.fundo) .jn-barra b').allInnerTexts()], [0, ['Terminal']], 'o botão da faixa mostra o terminal que roda o projeto'); await t.foto('vista-terminal');

  /* ---------- o projeto para ---------- */
  ok(derruba(), 'o servidor do projeto cai'); ok(await ate(async () => /parou de responder/.test(await faixa()), 30_000), 'a faixa avisa que o projeto parou', await faixa());
  ok(perto(await cor('/produtos'), ROXO), 'e os retratos tirados continuam nos cartões'); await t.foto('vista-6-parou');
  // com o projeto parado, a IA fica sabendo, e abrir uma tela só mostra o botão de rodar: quem roda é a pessoa
  { let r = await ia('ver_telas_do_projeto'); eq([r.projeto_no_ar, /Rodar o projeto/.test(r.para_abrir ?? '')], [false, true], 'a IA vê que o projeto parou e o que falta para abrir', r);
    const terminais = () => p.locator('.jn .jn-barra b', { hasText: 'Terminal' }).count(), tinha = await terminais();
    r = await ia('abrir_tela_no_editor', { tela: '/produtos' }); await espera(1500);
    ok(r.aberta === false && /parado/.test(r.motivo ?? '') && /quem põe o projeto para rodar é a pessoa/i.test(r.proximo_passo ?? ''), 'abrir uma tela com o projeto parado: a IA fica sabendo que não abriu e que rodar é com a pessoa', r);
    eq([await editor().count(), await editor().locator('webview, iframe').count(), await terminais() - tinha], [1, 0, 0], 'a janela do editor abre sem a tela, e a IA não abre terminal nenhum');
    // o terminal de antes continua aberto, mas o servidor dele caiu: o editor não fica esperando para sempre, oferece rodar de novo
    ok(/O projeto está parado\./.test(await editor().innerText()) && await editor().getByRole('button', { name: 'Rodar o projeto' }).count() === 1, 'e a janela diz que o projeto está parado, com o botão de rodar', await editor().innerText().catch(() => ''));
    ok(!quemAtende(), 'ninguém pôs o projeto no ar pela IA'); await t.foto('vista-ia-parado');
    // quem roda é a pessoa: um clique na janela, e o servidor volta no mesmo terminal
    await editor().getByRole('button', { name: 'Rodar o projeto' }).click();
    ok(await ate(async () => !!quemAtende(), 90_000), 'Rodar o projeto, na janela, põe o servidor no ar de novo'); eq(await terminais(), tinha, 'no mesmo terminal, sem abrir outro');
    ok(await ate(async () => (await ia('ver_telas_do_projeto')).projeto_no_ar === true, 60_000), 'a IA passa a ver o projeto no ar');
    r = await ia('abrir_tela_no_editor', { tela: '/produtos' }); ok(r.aberta === true && await naTela('/produtos'), 'e agora abre a tela que tinha pedido', [r, await t.dentro('location.pathname').catch(() => '')]);
    // o servidor cai de novo e a janela abre logo em seguida, antes de o terminal perceber a queda: ela não fica esperando à toa
    // (o terminal confere a porta a cada 3 s: só depois de ele mostrar "rodando" a queda é uma queda para ele)
    await editor().getByRole('button', { name: 'Fechar janela' }).click(); await ate(async () => /rodando/.test(await p.locator('.jn .term-t small').first().innerText().catch(() => '')), 20_000);
    ok(derruba(), 'o servidor cai outra vez'); r = await ia('abrir_tela_no_editor', { tela: '/' });
    // (no Windows o terminal conta a queda como falha do comando: a janela pode dizer "não subiu" no lugar de "parado". As duas servem)
    ok(r.aberta === false && await ate(async () => /O projeto está parado\.|O projeto não subiu\./.test(await editor().innerText().catch(() => '')), 30_000), 'aberta logo depois da queda, a janela diz que o projeto parou, em vez de esperar para sempre', [r, await editor().innerText().catch(() => '')]);
    // a pessoa roda de novo no próprio terminal, sem tocar no editor: a janela acorda sozinha
    ok(await ate(async () => /parou de responder|Projeto parado/.test(await faixa()), 40_000) && await p.locator('.tq-faixa').getByRole('button', { name: 'Ver o terminal', exact: true }).count() === 1, 'a faixa do projeto parado também leva ao terminal, onde está o motivo', await faixa());
    await editor().getByRole('button', { name: 'Ver o terminal' }).click(); await espera(500);
    await p.locator('.jn', { has: p.locator('.jn-barra b', { hasText: 'Terminal' }) }).locator('.xterm').first().click(); await p.keyboard.type('npm run dev'); await p.keyboard.press('Enter');
    ok(await ate(async () => !!quemAtende(), 90_000) && await ate(async () => await editor().locator('webview').count() === 1, 30_000) && await naTela('/'), 'rodando de novo no terminal, a janela do editor acorda sozinha', [await editor().innerText().catch(() => ''), await t.dentro('location.pathname').catch(() => '')]);
    eq(await terminais(), tinha, 'e continua um terminal só'); await t.foto('vista-acordou');
    // duas telas pedidas em seguida: a segunda chega quando a página acabou de nascer e ainda não aceita ordem. O app ia abaixo inteiro
    // (0.44, achado no Windows: o projeto voltava ao ar e a IA pedia a tela no mesmo instante). O segundo clique sai no momento exato,
    // e a página demora a nascer como numa máquina ocupada: sem essa demora, aqui ela fica pronta antes e o defeito não aparece
    await t.app.evaluate(({ app }) => { globalThis.__lenta = true; app.on('web-contents-created', (_e, w) => { if (!globalThis.__lenta || w.getType() !== 'webview') return; const fim = Date.now() + 700; while (Date.now() < fim); }); });
    await editor().getByRole('button', { name: 'Fechar janela' }).evaluate((x) => x.click()); await ate(async () => await editor().count() === 0 && /No ar em/.test(await faixa()), 30_000);
    await p.evaluate(([a, b]) => new Promise((fim) => {
      const botao = (r) => [...document.querySelectorAll('.tq-card')].find((c) => c.querySelector('.tq-rota')?.textContent.trim() === r).querySelector('.btn.p');
      const o = new MutationObserver(() => { if (!document.querySelector('.tl-web')) return; o.disconnect(); botao(b).click(); fim(); }); o.observe(document.body, { childList: true, subtree: true }); botao(a).click();
    }), ['/', '/produtos']);
    // com o app caído, a página que nasceu fica sem dono e nunca responde: por isso a pergunta tem prazo
    const ficou = async () => (await p.getByText('Algo saiu do lugar').count() ? 'o app caiu' : Promise.race([t.dentro('location.pathname').catch(() => ''), espera(1500).then(() => 'sem resposta')]));
    await ate(async () => ['/produtos', 'o app caiu'].includes(await ficou()), 20_000); await t.app.evaluate(() => { globalThis.__lenta = false; }); await t.foto('vista-em-seguida');
    eq([await ficou(), await editor().count()], ['/produtos', 1], 'duas telas pedidas em seguida: o app continua de pé, e a janela mostra a última');
    // a pessoa tira a licença: a IA de fora não vê mais nada, e nada abre (o terminal está na frente: o fechar do editor vai sem depender do que o cobre)
    await editor().getByRole('button', { name: 'Fechar janela' }).evaluate((x) => x.click()); await espera(700);
    await p.evaluate(() => window.trama.agente.revogar()); await responde(1); r = await ia('ver_telas_do_projeto');
    ok(/não liberou a leitura/.test(r.erro ?? '') && !r.telas && (await perguntou()).length === 1, 'sem a licença, a IA de fora não vê as telas do projeto', r);
    r = await ia('abrir_tela_no_editor', { tela: '/produtos' }); await espera(500); ok(/não liberou a leitura/.test(r.erro ?? '') && await editor().count() === 0, 'nem abre tela nenhuma', r); }
  eq(bateram, [], 'do começo ao fim, ninguém bateu no site de fora');
  ok(!t.erros.length, 'nenhum erro na janela do app', t.erros);
} catch (e) { ok(false, String(e.message).split('\n').slice(0, 5).join(' | ')); await t.foto('vista-erro'); }
derruba(); fora.close(); await t.sair(); for (const d of [t.T, T]) try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* no Windows um arquivo ainda preso não derruba o teste */ } console.log(erros.length ? `\ntelas-vista-app: ${erros.length} de ${n} falharam` : `\ntelas-vista-app: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
