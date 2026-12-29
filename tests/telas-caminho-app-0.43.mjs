/**
 * Projeto servido num caminho (0.43, parte 2 do Editor de telas) no app de verdade, com um projeto de verdade no ar.
 *
 * A loja deste ensaio não mora na raiz: o Vite serve em /loja/ e o roteador segue o Vite (`import.meta.env.BASE_URL`).
 * Fora de /loja/ o servidor só devolve uma página de erro. Então cada retrato com a cor certa prova que a câmera abriu
 * o endereço com o começo. O que este ensaio confere, do começo ao fim:
 *  - os cartões mostram o endereço como o código escreve, sem o começo;
 *  - a câmera fotografa cada tela no endereço com o começo;
 *  - "abriu em" conta para onde a tela foi, também sem o começo;
 *  - a tela de sair continua sem retrato;
 *  - Editar abre o Editor de telas no endereço com o começo;
 *  - a IA de fora vê os mesmos endereços e acha a tela pelo endereço inteiro, com o começo.
 *
 *   npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node tests/telas-caminho-app-0.43.mjs [pasta das fotos]
 * No Windows roda sem o xvfb-run (é o que o GitHub faz em .github/workflows/testes-windows.yml).
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { abrirTelas, espera } from './apoio/app-telas.mjs';
const AQUI = path.dirname(path.dirname(fileURLToPath(import.meta.url))), fotos = process.argv[2] ?? '', T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-caminho-')), P = path.join(T, 'loja'), PORTA = 5351; if (fotos) fs.mkdirSync(fotos, { recursive: true });
const erros = []; let n = 0; const ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? '  ok  ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); }, eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });

/* ---------- o projeto: React com rotas, servido em /loja/; cada tela é de uma cor só, para o retrato dizer de quem é ---------- */
const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(P, f)), { recursive: true }); fs.writeFileSync(path.join(P, f), t); }, git = (...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', ...a], { cwd: P, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const VITE = path.join(fs.realpathSync(path.join(AQUI, 'node_modules/vite')), 'bin/vite.js');
const COR = { '/': [29, 78, 216], '/produtos': [21, 128, 61], '/conta': [15, 118, 110], '/entrar': [190, 18, 60] }, hex = (c) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
w('package.json', JSON.stringify({ name: 'loja', private: true, type: 'module', scripts: { dev: `node ${JSON.stringify(VITE.replace(/\\/g, '/'))} --port ${PORTA} --strictPort` }, dependencies: { react: '^19.0.0', 'react-router': '^7.0.0' } }, null, 2)); w('.gitignore', 'node_modules\n');
w('vite.config.js', `import react from '@vitejs/plugin-react'\nexport default { base: '/loja/', plugins: [react()], cacheDir: ${JSON.stringify(path.join(T, 'cache'))}, server: { fs: { strict: false } } }\n`);
w('index.html', '<!doctype html>\n<html lang="pt-BR"><head><meta charset="utf-8"><title>Loja</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>\n');
w('src/main.jsx', "import { createRoot } from 'react-dom/client'\nimport { BrowserRouter } from 'react-router'\nimport './app.css'\nimport App from './App.jsx'\ncreateRoot(document.getElementById('root')).render(<BrowserRouter basename={import.meta.env.BASE_URL}><App /></BrowserRouter>)\n");
w('src/App.jsx', "import { Route, Routes } from 'react-router'\nimport { Inicio } from './telas/Inicio.jsx'\nimport { Produtos } from './telas/Produtos.jsx'\nimport { Sair } from './telas/Sair.jsx'\nimport { Conta } from './telas/Conta.jsx'\nimport { Entrar } from './telas/Entrar.jsx'\nexport default function App() {\n  return (\n    <Routes>\n      <Route path=\"/\" element={<Inicio />} />\n      <Route path=\"/produtos\" element={<Produtos />} />\n      <Route path=\"/sair\" element={<Sair />} />\n      <Route path=\"/conta\" element={<Conta />} />\n      <Route path=\"/entrar\" element={<Entrar />} />\n    </Routes>\n  )\n}\n");
w('src/telas/Inicio.jsx', "import { Link } from 'react-router'\nexport function Inicio() {\n  return (\n    <main className=\"inicio\">\n      <h1>Loja do bairro</h1>\n      <Link to=\"/produtos\">Produtos</Link>\n    </main>\n  )\n}\n");
w('src/telas/Produtos.jsx', "export function Produtos() {\n  return <main className=\"produtos\"><h1>Produtos</h1></main>\n}\n");
// esta tira a pessoa da conta assim que abre: a câmera não pode passar por ela
w('src/telas/Sair.jsx', "import { useEffect } from 'react'\nexport function Sair() {\n  useEffect(() => { localStorage.removeItem('entrou') }, [])\n  return <main className=\"sair\"><h1>Você saiu</h1></main>\n}\n");
// esta só abre para quem entrou: sem o login, manda para a tela de entrar
w('src/telas/Conta.jsx', "import { Navigate } from 'react-router'\nexport function Conta() {\n  if (!localStorage.getItem('entrou')) return <Navigate to=\"/entrar\" replace />\n  return <main className=\"conta\"><h1>Minha conta</h1></main>\n}\n");
w('src/telas/Entrar.jsx', "export function Entrar() {\n  return <main className=\"entrar\"><h1>Entrar</h1></main>\n}\n");
w('src/app.css', `* { box-sizing: border-box }\nbody { margin: 0; font-family: sans-serif }\nmain { min-height: 100vh; padding: 32px; color: #ffffff }\na { display: block; color: #ffffff }\n.inicio { background: ${hex(COR['/'])} }\n.produtos { background: ${hex(COR['/produtos'])} }\n.sair { background: #464646 }\n.conta { background: ${hex(COR['/conta'])} }\n.entrar { background: ${hex(COR['/entrar'])} }\n`);
fs.symlinkSync(path.dirname(path.dirname(path.dirname(VITE))), path.join(P, 'node_modules'), 'junction'); git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'A loja');
const quemAtende = () => { try { return Number(process.platform === 'win32' ? execFileSync('powershell', ['-NoProfile', '-Command', `(Get-NetTCPConnection -LocalPort ${PORTA} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess`], { encoding: 'utf8' }).trim() : execFileSync('lsof', ['-ti', `tcp:${PORTA}`, '-sTCP:LISTEN'], { encoding: 'utf8' }).trim().split('\n')[0]) || 0; } catch { return 0; } };
const derruba = () => { const quem = quemAtende(); if (!quem) return false; try { process.kill(quem); return true; } catch { return false; } };

const t = await abrirTelas(P, { fotos, w: 1440, h: 900 }), { p, ate } = t;
const cartao = (rota) => p.locator('.tq-card', { has: p.locator('.tq-rota', { hasText: new RegExp(`^${rota.replace(/[/:]/g, '\\$&')}$`) }) }), faixa = () => p.locator('.tq-faixa').innerText().then((x) => x.replace(/\s*\n\s*/g, ' | ').trim());
/** A cor do retrato, longe do título: o cartão mostra a foto que a câmera tirou. */
const cor = (rota) => cartao(rota).locator('.tq-foto img').evaluate(async (img) => { await img.decode().catch(() => undefined); const k = document.createElement('canvas'); k.width = 16; k.height = 10; const g = k.getContext('2d'); g.drawImage(img, 0, 0, 16, 10); return [...g.getImageData(8, 8, 1, 1).data].slice(0, 3); }).catch(() => null);
const perto = (a, b) => !!a && a.every((x, i) => Math.abs(x - b[i]) <= 26), temCor = (rota, c, ms = 30_000) => ate(async () => perto(await cor(rota), c), ms);
/** As telas na ordem dos cartões, como o código escreve: sem o /loja na frente. */
const TODAS = ['/', '/produtos', '/conta', '/entrar', '/sair'];
/** A IA de fora, pela porta de verdade do app (a mesma do MCP). A janela de licença é do sistema: o teste responde por ela (1 permite, 0 recusa). */
const porta = () => { for (const f of [path.join(t.ud, 'mcp.json'), ...fs.readdirSync(t.ud).map((x) => path.join(t.ud, x, 'mcp.json'))]) if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8')); throw new Error('sem mcp.json'); };
const ia = async (tool, args = {}) => { const { port, token } = porta(); const r = await (await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', headers: { 'x-trama-token': token }, body: JSON.stringify({ tool, args: { ...args, __conexao: 'c0de'.repeat(8) }, novelo: 'c0de'.repeat(8) }) })).json(); return r.ok ? (r.result.output ?? r.result) : { erro: r.error }; };
const responde = (x) => t.app.evaluate((_e, v) => { globalThis.__d.msgs.length = 0; globalThis.__d.resposta = v; }, x);
const editor = () => p.locator('.jn', { has: p.locator('.jn-barra b', { hasText: 'Telas' }) }), naTela = (caminho, ms = 20_000) => ate(async () => (await t.dentro('location.pathname').catch(() => '')) === caminho, ms);
try {
  /* ---------- os cartões: o endereço como o código escreve ---------- */
  await p.getByRole('tab', { name: /^Telas/ }).click(); await p.locator('.tq-card').first().waitFor({ timeout: 30_000 }); await espera(900);
  eq(await p.locator('.tq-card .tq-rota').allInnerTexts(), TODAS, 'os cartões mostram o endereço de cada tela sem o começo do projeto');
  ok(/Projeto parado/.test(await faixa()), 'com o projeto parado, a faixa diz isso', await faixa());

  /* ---------- rodar: fora de /loja/ o servidor só devolve erro, então a cor certa prova o endereço com o começo ---------- */
  await p.locator('.tq-faixa').getByRole('button', { name: 'Rodar o projeto' }).click();
  ok(await ate(async () => new RegExp(`No ar em localhost:${PORTA}`).test(await faixa()), 60_000), 'rodar pela faixa põe o projeto no ar', await faixa());
  ok(await temCor('/', COR['/']), 'o retrato da entrada é a tela da entrada, aberta em /loja/', await cor('/'));
  ok(await temCor('/produtos', COR['/produtos']), 'o dos Produtos é a dos Produtos, aberta em /loja/produtos', await cor('/produtos'));
  ok(await temCor('/entrar', COR['/entrar']), 'e o da tela de entrar também', await cor('/entrar'));

  /* ---------- a tela que manda para outra: "abriu em" sem o começo ---------- */
  ok(await temCor('/conta', COR['/entrar']), 'a tela que pede login sai com a foto da tela de entrar', await cor('/conta'));
  { const visto = await cartao('/conta').locator('.tq-selo-foto').evaluate((el) => { const c = el.cloneNode(true); c.querySelector('.tq-so-leitor')?.remove(); return c.textContent.trim(); }).catch(() => '');
    eq(visto, 'abriu em /entrar', 'e o cartão diz onde ela foi parar, do jeito que o código escreve'); }

  /* ---------- a tela de sair continua sem retrato ---------- */
  ok(await ate(async () => /4 retratos/.test(await faixa()) && !/Tirando/.test(await faixa()), 30_000), 'a faixa conta os retratos: todas as telas, menos a de sair', await faixa());
  ok(/Tela de sair/.test(await cartao('/sair').locator('.tq-vazio').innerText().catch(() => '')) && await cartao('/sair').locator('.tq-foto img').count() === 0, 'a tela de sair fica sem retrato, e o cartão diz por quê', await cartao('/sair').innerText().catch(() => ''));
  await t.foto('caminho-1-retratos');

  /* ---------- do cartão para o Editor de telas ---------- */
  await cartao('/produtos').getByRole('button', { name: 'Editar', exact: true }).click(); await t.pronta();
  eq([await t.dentro('location.pathname'), await t.texto('h1')], ['/loja/produtos', 'Produtos'], 'Editar abre o Editor de telas no endereço com o começo'); await t.foto('caminho-2-editor');
  await editor().getByRole('button', { name: 'Fechar janela' }).click(); await espera(700);

  /* ---------- a IA de fora: os mesmos endereços, e a tela achada pelo endereço inteiro ---------- */
  { await responde(0); let r = await ia('ver_telas_do_projeto'); const de = (e) => r.telas?.find((x) => x.endereco === e) ?? {};
    eq([r.quantas, r.telas?.map((x) => x.endereco)], [5, TODAS], 'a IA vê os mesmos endereços dos cartões, sem o começo');
    eq([r.projeto_no_ar, de('/conta').abre_em, TODAS.filter((x) => de(x).encerra_sessao)], [true, '/entrar', ['/sair']], 'sabe para onde a tela da conta foi (sem o começo) e qual é a tela de sair');
    r = await ia('abrir_tela_no_editor', { tela: '/loja/produtos' }); ok(r.aberta === true && await naTela('/loja/produtos'), 'pelo endereço inteiro, com o começo, a IA acha a tela e abre', [r, await t.dentro('location.pathname').catch(() => '')]);
    r = await ia('abrir_tela_no_editor', { tela: '/entrar' }); ok(r.aberta === true && await naTela('/loja/entrar') && await editor().count() === 1, 'pelo endereço do cartão, a mesma janela vai para outra tela', [r, await t.dentro('location.pathname').catch(() => '')]);
    for (const tela of ['/sair', '/loja/sair']) { r = await ia('abrir_tela_no_editor', { tela }); await espera(500);
      ok(r.aberta === false && /encerra a sessão/.test(r.motivo ?? '') && await t.dentro('location.pathname').catch(() => '') === '/loja/entrar', `a IA não abre a tela de sair (${tela})`, [r, await t.dentro('location.pathname').catch(() => '')]); }
    eq(git('status', '--short'), '', 'e nada mudou no projeto');
    await editor().getByRole('button', { name: 'Fechar janela' }).click(); await espera(700); await t.app.evaluate(() => { globalThis.__d.resposta = 0; }); }
  ok(!t.erros.length, 'nenhum erro na janela do app', t.erros);
} catch (e) { ok(false, String(e.message).split('\n').slice(0, 5).join(' | ')); await t.foto('caminho-erro'); }
derruba(); await t.sair(); for (const d of [t.T, T]) try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* no Windows um arquivo ainda preso não derruba o teste */ } console.log(erros.length ? `\ntelas-caminho-app: ${erros.length} de ${n} falharam` : `\ntelas-caminho-app: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
