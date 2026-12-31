/**
 * Dois projetos pequenos de verdade para a edição ao vivo do APK Star. São os mesmos de tests/telas-projetos-0.42.mjs
 * (React 19 com CSS comum, e HTML puro sem recarga automática), com a tela na largura de um celular.
 */
import { createServer } from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { servir } from './telas-sessao.mjs';

const RAIZ = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
export const portaLivre = () => new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
/** Todos os arquivos do projeto, para provar o que mudou e o que não mudou. */
export const todos = (d) => Object.fromEntries((function anda(p) { return fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.name === 'node_modules' ? [] : e.isDirectory() ? anda(path.join(p, e.name)) : [path.join(p, e.name)])); })(d).map((f) => [path.relative(d, f).split(path.sep).join('/'), fs.readFileSync(f).toString('base64')]));

export async function projetoReact(tmp) {
  const P = path.join(tmp, 'react'); fs.mkdirSync(path.join(P, 'src'), { recursive: true }); fs.symlinkSync(path.join(RAIZ, 'node_modules'), path.join(P, 'node_modules'), 'junction');
  const w = (f, t) => fs.writeFileSync(path.join(P, f), t); w('package.json', '{ "name": "react", "type": "module", "scripts": { "dev": "vite" } }');
  w('vite.config.js', `import react from '@vitejs/plugin-react'\nexport default { plugins: [react()], cacheDir: ${JSON.stringify(path.join(tmp, 'cache'))}, server: { fs: { strict: false } } }\n`);
  w('index.html', '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>');
  w('src/main.jsx', "import { createRoot } from 'react-dom/client'\nimport './app.css'\nimport App from './App.jsx'\ncreateRoot(document.getElementById('root')).render(<App />)\n");
  w('src/Botao.jsx', 'export function Botao({ children, tipo }) {\n  return <button className={`botao ${tipo === "claro" ? "claro" : "forte"}`}>{children}</button>\n}\n');
  w('src/App.jsx', `import { useState } from 'react'\nimport { Botao } from './Botao.jsx'\nimport { itens } from './dados.js'\nexport default function App() {\n  const [n, setN] = useState(0)\n  return (\n    <main>\n      <h1 onClick={() => setN(n + 1)}>Ol\u00e1, {n} vezes</h1>\n      <p style={{ color: '#333333' }}>Texto &amp; igual</p>\n      <ul className="lista">{itens.map((x) => <li key={x.nome} className="item"><b>{x.nome}</b></li>)}</ul>\n      <Botao>Pagar</Botao>\n      <Botao tipo="claro">Voltar</Botao>\n    </main>\n  )\n}\n`);
  w('src/dados.js', "export const itens = [{ nome: 'Um' }, { nome: 'Dois' }, { nome: 'Tr\u00eas' }]\n");
  w('src/app.css', '* { box-sizing: border-box }\nmain { margin: 20px; font-family: sans-serif }\n.lista { display: flex; gap: 10px; padding: 0; list-style: none }\n.item {\n  padding: 8px 12px;\n  background: #eeeeee;\n}\n.botao { padding: 10px 20px; border: 0; border-radius: 6px }\n.forte { background: #b91c1c; color: #fff }\n.claro { background: #e5e5e5 }\n');
  const porta = await portaLivre(), srv = await servir(P, [process.execPath, path.join(RAIZ, 'node_modules/vite/bin/vite.js'), '--port', String(porta), '--strictPort', '--host', '0.0.0.0'], `http://localhost:${porta}/`);
  return { pasta: P, porta, url: `http://localhost:${porta}/`, parar: srv.parar, ler: (f) => fs.readFileSync(path.join(P, f), 'utf8') };
}

export async function projetoHtml(tmp) {
  const P = path.join(tmp, 'html'); fs.mkdirSync(P);
  fs.writeFileSync(path.join(P, 'index.html'), '\ufeff<!doctype html>\r\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="estilo.css"></head>\r\n<body>\r\n  <h1>Padaria &amp; caf\u00e9</h1>\r\n  <a class="botao" href="#">Encomendar</a>\r\n</body></html>\r\n');
  fs.writeFileSync(path.join(P, 'outra.html'), '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="estilo.css"></head><body><h2>Outra tela</h2></body></html>'); fs.writeFileSync(path.join(P, 'estilo.css'), 'body { margin: 30px }\r\n.botao { display: inline-block; padding: 10px 18px; background: #7c2d12; color: #fff }\r\n');
  const srv = createServer((q, r) => { const f = path.join(P, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', f.endsWith('.css') ? 'text/css' : 'text/html'); r.end(fs.readFileSync(f)); }); await new Promise((r) => { srv.listen(0, '127.0.0.1', r); });
  return { pasta: P, url: `http://127.0.0.1:${srv.address().port}/`, parar: () => { srv.closeAllConnections(); srv.close(); }, ler: (f) => fs.readFileSync(path.join(P, f), 'utf8') };
}
