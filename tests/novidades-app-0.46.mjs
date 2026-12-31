/**
 * Novidades do repositório (0.46) no app de verdade: um projeto clonado por https, outra pessoa que envia trabalho, e o trama que
 * traz tudo com um clique. O "GitHub" é o Git de verdade atendendo neste computador (tests/apoio/git-https.cjs).
 *
 * Cada tela do projeto é de uma cor só. Assim a cor do retrato prova que a tela que a pessoa vê é a nova, sem clonar de novo.
 * O que este ensaio confere, do começo ao fim:
 *  - o projeto recém-clonado aparece "Em dia";
 *  - depois que a Maria envia, o selo conta as novidades, e a janelinha diz quem fez, o que chegou e que telas mudam;
 *  - olhar não muda nada na pasta da pessoa;
 *  - "Atualizar o projeto" traz os arquivos, e o que a pessoa estava mexendo continua como estava;
 *  - a lista de telas e os retratos se renovam sozinhos;
 *  - quando as duas mexem na mesma linha, um agente junta na cópia dele, e o projeto só muda quando a pessoa aprova.
 *
 *   npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node tests/novidades-app-0.46.mjs [pasta das fotos]
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
import { execFile, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { abrirTelas, espera } from './apoio/app-telas.mjs';
const { servidorGit } = createRequire(import.meta.url)('./apoio/git-https.cjs');
process.env.GIT_SSL_NO_VERIFY = '1'; // o certificado do servidor de mentira é feito na hora
const AQUI = path.dirname(path.dirname(fileURLToPath(import.meta.url))), fotos = process.argv[2] ?? '', T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-novidades-')), MARIA = path.join(T, 'maria'), P = path.join(T, 'loja'), CASA = path.join(T, 'servidor'), PORTA = 5352; if (fotos) fs.mkdirSync(fotos, { recursive: true });
const erros = []; let n = 0; const ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? '  ok  ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); }, eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });

/* ---------- o projeto da Maria, no servidor, e o clone da pessoa ---------- */
// COMO_WINDOWS=1 liga aqui a regra do Git do Windows, que troca o fim de linha (autocrlf)
if (process.env.COMO_WINDOWS) { process.env.GIT_CONFIG_GLOBAL = path.join(T, 'como-windows.gitconfig'); fs.writeFileSync(process.env.GIT_CONFIG_GLOBAL, '[core]\n\tautocrlf = true\n'); }
const g = (base, quem, ...a) => execFileSync('git', ['-c', `user.name=${quem}`, '-c', `user.email=${quem.toLowerCase()}@exemplo.com`, ...a], { cwd: base, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const poe = (base, arqs) => { for (const [f, t] of Object.entries(arqs)) { fs.mkdirSync(path.dirname(path.join(base, f)), { recursive: true }); fs.writeFileSync(path.join(base, f), t); } }, ler = (f) => { try { return fs.readFileSync(path.join(P, f), 'utf8').replace(/\r\n/g, '\n'); } catch (e) { return e.code; } };
const envia = (arqs, dito) => { poe(MARIA, arqs); g(MARIA, 'Maria', 'add', '-A'); g(MARIA, 'Maria', 'commit', '-qm', dito); g(MARIA, 'Maria', 'push', '-q', 'origin', 'main'); return g(MARIA, 'Maria', 'rev-parse', 'HEAD'); };
const VITE = path.join(fs.realpathSync(path.join(AQUI, 'node_modules/vite')), 'bin/vite.js'), hex = (c) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
const AZUL = [29, 78, 216], VERDE = [21, 128, 61], ROXO = [126, 34, 206], VINHO = [159, 18, 57];
const tela = (nome, classe, titulo) => `export function ${nome}() {\n  return (\n    <main className="${classe}">\n      <h1>${titulo}</h1>\n    </main>\n  )\n}\n`;
const app = (telas) => `import { Route, Routes } from 'react-router'\n${telas.map(([nome]) => `import { ${nome} } from './telas/${nome}.jsx'\n`).join('')}export default function App() {\n  return (\n    <Routes>\n${telas.map(([nome, rota]) => `      <Route path="${rota}" element={<${nome} />} />\n`).join('')}    </Routes>\n  )\n}\n`;
const folha = (cores) => `* { box-sizing: border-box }\nbody { margin: 0; font-family: sans-serif }\nmain { min-height: 100vh; padding: 32px; color: #ffffff }\n${Object.entries(cores).map(([c, x]) => `.${c} { background: ${hex(x)} }\n`).join('')}`;
fs.mkdirSync(MARIA); fs.mkdirSync(CASA); g(CASA, 'Maria', 'init', '-q', '--bare', '-b', 'main', 'loja.git'); g(MARIA, 'Maria', 'init', '-q', '-b', 'main'); g(MARIA, 'Maria', 'remote', 'add', 'origin', path.join(CASA, 'loja.git'));
const primeira = envia({
  'package.json': JSON.stringify({ name: 'loja', private: true, type: 'module', scripts: { dev: `node ${JSON.stringify(VITE.replace(/\\/g, '/'))} --port ${PORTA} --strictPort` }, dependencies: { react: '^19.0.0', 'react-router': '^7.0.0' } }, null, 2), '.gitignore': 'node_modules\n', 'LEIAME.md': 'A loja do bairro.\n',
  'vite.config.js': `import react from '@vitejs/plugin-react'\nexport default { plugins: [react()], cacheDir: ${JSON.stringify(path.join(T, 'cache'))}, server: { fs: { strict: false } } }\n`,
  'index.html': '<!doctype html>\n<html lang="pt-BR"><head><meta charset="utf-8"><title>Loja</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>\n',
  'src/main.jsx': "import { createRoot } from 'react-dom/client'\nimport { BrowserRouter } from 'react-router'\nimport './app.css'\nimport App from './App.jsx'\ncreateRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)\n",
  'src/App.jsx': app([['Inicio', '/'], ['Produtos', '/produtos']]), 'src/telas/Inicio.jsx': tela('Inicio', 'inicio', 'Loja do bairro'), 'src/telas/Produtos.jsx': tela('Produtos', 'produtos', 'Produtos'), 'src/app.css': folha({ inicio: AZUL, produtos: VERDE }),
}, 'A loja');
const servidor = await servidorGit(CASA); await new Promise((r, x) => { execFile('git', ['clone', '-q', servidor.url('loja.git'), 'loja'], { cwd: T }, (e) => (e ? x(e) : r())); }); // sem parar este programa: o servidor mora nele
 for (const [k, v] of [['user.name', 'Ana'], ['user.email', 'ana@exemplo.com']]) g(P, 'Ana', 'config', k, v);
fs.symlinkSync(path.dirname(path.dirname(path.dirname(VITE))), path.join(P, 'node_modules'), 'junction');
const quemAtende = () => { try { return Number(process.platform === 'win32' ? execFileSync('powershell', ['-NoProfile', '-Command', `(Get-NetTCPConnection -LocalPort ${PORTA} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess`], { encoding: 'utf8' }).trim() : execFileSync('lsof', ['-ti', `tcp:${PORTA}`, '-sTCP:LISTEN'], { encoding: 'utf8' }).trim().split('\n')[0]) || 0; } catch { return 0; } };

const t = await abrirTelas(P, { fotos, w: 1440, h: 900 }), { p, ate } = t, junto = (x) => x.replace(/\s+/g, ' ').trim();
const selo = p.locator('.nvd'), jan = p.locator('.nvd-pop'), diz = () => selo.getAttribute('aria-label').then((x) => junto(x ?? '').replace(/^Repositório: /, ''), () => ''), conta = () => jan.innerText().then(junto, () => ''), botao = (nome) => jan.getByRole('button', { name: nome, exact: true });
const abre = async () => { if (!await jan.count()) await selo.click(); await jan.waitFor(); await espera(400); }, olha = async () => { await abre(); await botao('Olhar agora').click(); await botao('Olhar agora').waitFor({ timeout: 40_000 }); await espera(300); };
const cartao = (rota) => p.locator('.tq-card', { has: p.locator('.tq-rota', { hasText: new RegExp(`^${rota.replace(/[/:]/g, '\\$&')}$`) }) }), rotas = () => p.locator('.tq-card .tq-rota').allInnerTexts();
const cor = (rota) => cartao(rota).locator('.tq-foto img').evaluate(async (img) => { await img.decode().catch(() => undefined); const k = document.createElement('canvas'); k.width = 16; k.height = 10; const c = k.getContext('2d'); c.drawImage(img, 0, 0, 16, 10); return [...c.getImageData(8, 8, 1, 1).data].slice(0, 3); }).catch(() => null);
const temCor = (rota, c, ms = 45_000) => ate(async () => { const a = await cor(rota); return !!a && a.every((x, i) => Math.abs(x - c[i]) <= 26); }, ms);
try {
  /* ---------- recém-clonado ---------- */
  ok(await ate(async () => /^Em dia/.test(await diz()), 30_000), 'o projeto recém-clonado aparece em dia', await diz());
  await p.getByRole('tab', { name: /^Telas/ }).click(); await p.locator('.tq-card').first().waitFor({ timeout: 30_000 }); eq(await rotas(), ['/', '/produtos'], 'as telas de antes');
  await p.locator('.tq-faixa').getByRole('button', { name: 'Rodar o projeto' }).click(); ok(await temCor('/', AZUL, 80_000) && await temCor('/produtos', VERDE), 'os retratos de antes', [await cor('/'), await cor('/produtos')]); await t.foto('novidades-1-antes');

  /* ---------- a Maria envia; a pessoa estava mexendo em outra coisa ---------- */
  envia({ 'src/telas/Ofertas.jsx': tela('Ofertas', 'ofertas', 'Ofertas da semana'), 'src/App.jsx': app([['Inicio', '/'], ['Produtos', '/produtos'], ['Ofertas', '/ofertas']]), 'src/app.css': folha({ inicio: AZUL, produtos: VERDE, ofertas: VINHO }) }, 'Página de ofertas');
  const segunda = envia({ 'src/telas/Produtos.jsx': tela('Produtos', 'produtos', 'Produtos novos'), 'src/app.css': folha({ inicio: AZUL, produtos: ROXO, ofertas: VINHO }) }, 'Produtos com a cor nova');
  poe(P, { 'LEIAME.md': 'A loja do bairro. Anotei uma coisa aqui.\n' }); await olha();
  ok(/^2 novidades/.test(await diz()), 'o selo conta o que chegou', await diz()); { const x = await conta();
    ok(/Produtos com a cor nova Maria, .*Página de ofertas Maria, /.test(x), 'a janelinha diz o que chegou e quem fez, do mais novo para o mais antigo', x); ok(/2 versões novas, 4 arquivos mudam/.test(x), 'e quantos arquivos mudam', x);
    const l = await jan.locator('.nvd-telas li').allInnerTexts(); ok(l.length === 2 && /Ofertas/.test(l[0]) && /nova/.test(l[0]) && /Produtos/.test(l[1]), 'as telas que mudam, com a nova na frente', l); }
  eq([g(P, 'Ana', 'rev-parse', 'HEAD'), g(P, 'Ana', 'status', '--short'), g(P, 'Ana', 'for-each-ref', '--format=%(refname) %(objectname)', 'refs/remotes/origin/main')], [primeira, 'M LEIAME.md', `refs/remotes/origin/main ${primeira}`], 'olhar não muda nada no projeto da pessoa'); await t.foto('novidades-2-chegou');

  /* ---------- atualizar ---------- */
  await botao('Atualizar o projeto').click(); ok(await ate(async () => /Atualizado\. 4 arquivos mudaram\./.test(await conta()), 30_000), 'um clique atualiza', await conta()); ok(/^Em dia/.test(await diz()), 'e o selo volta a dizer que está em dia', await diz()); await t.foto('novidades-3-atualizado');
  eq([g(P, 'Ana', 'rev-parse', 'HEAD'), g(P, 'Ana', 'status', '--short'), ler('LEIAME.md'), /Ofertas da semana/.test(ler('src/telas/Ofertas.jsx'))], [segunda, 'M LEIAME.md', 'A loja do bairro. Anotei uma coisa aqui.\n', true], 'o projeto tem o que chegou, e o que a pessoa mexia continua como estava');
  await p.keyboard.press('Escape'); await jan.waitFor({ state: 'detached' }); ok(await ate(async () => (await rotas()).includes('/ofertas'), 30_000), 'a tela nova aparece sozinha na lista', await rotas());
  ok(await temCor('/ofertas', VINHO), 'com o retrato dela', await cor('/ofertas')); ok(await temCor('/produtos', ROXO), 'e a que mudou ganha o retrato novo, sem ninguém pedir', await cor('/produtos')); await t.foto('novidades-4-telas-novas');

  /* ---------- as duas mexem na mesma linha ---------- */
  const terceira = envia({ 'src/telas/Inicio.jsx': tela('Inicio', 'inicio', 'Loja da Maria') }, 'Nome da loja'); poe(P, { 'src/telas/Inicio.jsx': tela('Inicio', 'inicio', 'Loja da Ana') }); await olha();
  ok(/Você também mexeu em Inicio\.jsx\. O trama grava o que é seu e junta os dois\./.test(await conta()), 'as duas mexeram no mesmo arquivo: o trama diz o que vai fazer', await conta()); await botao('Gravar o meu e atualizar').click();
  ok(await ate(async () => /Você e o repositório mexeram no mesmo lugar em Inicio\.jsx\. Um agente junta os dois numa cópia, e você aprova no fim\. Antes, o trama grava o que você mudou\./.test(await conta()), 20_000), 'era a mesma linha: em vez de escolher um lado, ele oferece um agente', await conta()); await t.foto('novidades-5-bateu');
  eq([g(P, 'Ana', 'rev-parse', 'HEAD'), g(P, 'Ana', 'status', '--short').split('\n').map((x) => x.trim()), /Loja da Ana/.test(ler('src/telas/Inicio.jsx'))], [segunda, ['M LEIAME.md', 'M src/telas/Inicio.jsx'], true], 'e até aqui nada mudou no projeto');
  await botao('Gravar e pedir a um agente').click(); const nova = p.locator('.fr-nova'); await nova.waitFor(); ok(/^Junte as novidades de loja/.test(await nova.getByLabel('O que você quer?').inputValue()), 'o pedido já vem escrito', await nova.getByLabel('O que você quer?').inputValue());
  await nova.getByRole('button', { name: 'Começar' }).click(); await nova.waitFor({ state: 'detached' }); const minha = g(P, 'Ana', 'rev-parse', 'HEAD'); eq([g(P, 'Ana', 'log', '-1', '--format=%s'), g(P, 'Ana', 'status', '--short')], ['Minhas mudanças, antes de atualizar', ''], 'o que é da pessoa fica guardado numa versão dela'); ok(await ate(() => p.getByText('Pronto para você revisar').count(), 60_000), 'o agente junta na cópia dele, e o cartão avisa quando está pronto'); await t.foto('novidades-6-cartao');
  await p.locator('.tt-projeto').getByRole('button', { name: 'Ver por dentro' }).click(); await selo.waitFor(); ok(await ate(async () => /^Pronto para juntar/.test(await diz())), 'dentro do projeto, o selo também diz que está pronto', await diz());
  ok(g(P, 'Ana', 'rev-parse', 'HEAD') === minha && /Loja da Ana/.test(ler('src/telas/Inicio.jsx')) && !/Loja da Maria/.test(ler('src/telas/Inicio.jsx')), 'até aqui o projeto continua só com o dela');
  await abre(); await botao('Ver e aprovar').click(); const juntar = p.getByRole('button', { name: 'Juntar', exact: true }); await juntar.waitFor(); await espera(900); await t.foto('novidades-7-aprovar'); await juntar.click();
  ok(await ate(() => /Loja da Ana/.test(ler('src/telas/Inicio.jsx')) && /Loja da Maria/.test(ler('src/telas/Inicio.jsx')), 30_000), 'a pessoa aprova, e o projeto fica com o que as duas fizeram', ler('src/telas/Inicio.jsx'));
  ok(g(P, 'Ana', 'merge-base', 'HEAD', terceira) === terceira && !/<{7}|>{7}/.test(ler('src/telas/Inicio.jsx')) && g(P, 'Ana', 'status', '--short') === '', 'com a versão da Maria dentro, sem marca de conflito e sem sobra', g(P, 'Ana', 'status', '--short'));
  ok(!t.erros.length, 'nenhum erro na janela do app', t.erros);
} catch (e) { ok(false, String(e.message).split('\n').slice(0, 5).join(' | ')); await t.foto('novidades-erro'); }
{ const quem = quemAtende(); if (quem) try { process.kill(quem); } catch { /* já saiu */ } }
await t.sair(); await servidor.fecha(); for (const d of [t.T, T]) try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* no Windows um arquivo ainda preso não derruba o teste */ }
console.log(erros.length ? `\nnovidades-app: ${erros.length} de ${n} falharam` : `\nnovidades-app: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
