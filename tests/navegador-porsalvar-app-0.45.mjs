/**
 * Página com texto por salvar, no app de verdade: antes de sair, o trama pergunta (0.45). Sem isso, o endereço, o Voltar, o Recarregar e o
 * link não faziam nada, e ninguém dizia por quê. As regras, sem abrir o app, estão em tests/navegador-janelas-0.45.mjs.
 *   xvfb-run -a -s "-screen 0 1600x1000x24" node tests/navegador-porsalvar-app-0.45.mjs [pasta das fotos]
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const req = createRequire(import.meta.url), raiz = path.join(import.meta.dirname, '..'), pasta = process.argv[2] && path.resolve(process.argv[2]), T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-porsalvar-')), dados = path.join(T, 'dados'), saida = path.join(T, 'saida.json'), agora = Date.now(); fs.mkdirSync(dados); if (pasta) fs.mkdirSync(pasta, { recursive: true });
const FORM = `<textarea id="r" style="width:260px;height:70px"></textarea><p><a id="lk" href="/ajuda">Ajuda</a></p><button id="bt" onclick="location.href='/botao'">Próxima</button><script>addEventListener('beforeunload', (e) => { if (r.value) { e.preventDefault(); e.returnValue = 'x'; } });</script>`;
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); r.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${q.url === '/form' ? 'Pedido' : 'Página'}</title><body style="font:16px system-ui;padding:90px 40px"><h1>${q.url === '/form' ? 'Pedido novo' : 'Página'}</h1>${q.url === '/form' ? FORM : ''}`); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const SITE = `http://127.0.0.1:${srv.address().port}`;
fs.writeFileSync(path.join(dados, 'dados.json'), JSON.stringify({ version: 2, state: { people: { EU: { name: 'Ana' } }, me: 'EU', owner: 'EU', welcomed: true, activity: [], aiLog: [], chats: {}, chatHistory: {}, library: [], novelos: [], trabalhos: [], conta: { id: 'c1', criadaEm: agora }, settings: { provider: 'anthropic', models: { anthropic: '', openai: '', gemini: '' }, theme: 'light' },
  spaces: [{ id: 'e1', name: 'Loja', kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 }],
  boards: { e1: { nodes: [{ id: 'w1', type: 'web', position: { x: 0, y: 0 }, width: 420, data: { title: 'Loja', active: 0, tabs: [{ id: 'a1', title: '', url: `${SITE}/form`, notes: [] }] } }], edges: [], viewport: { x: 60, y: 150, zoom: 1 } } } } }));
const p = spawn(req('electron'), ['-r', path.join(raiz, 'tests/apoio/porsalvar-app.cjs'), process.env.APP_ASAR || raiz, '--no-sandbox', '--no-proxy-server', `--user-data-dir=${dados}`], { env: { ...process.env, HOME: T, USERPROFILE: T, SITE, SAIDA: saida, FOTOS: pasta ?? '' }, stdio: ['ignore', 'ignore', 'pipe'] });
let dito = ''; p.stderr.on('data', (d) => { dito = (dito + d).slice(-1500); }); const prazo = setTimeout(() => p.kill('SIGKILL'), 100_000); await new Promise((r) => p.on('exit', r)); clearTimeout(prazo); srv.close(); srv.closeAllConnections?.();
let r; try { r = JSON.parse(fs.readFileSync(saida, 'utf8')); } catch { r = { n: 0, erros: [`o app não respondeu. ${dito}`] }; } fs.rmSync(T, { recursive: true, force: true, maxRetries: 5 });
console.log(r.erros.length ? `FALHAS:\n- ${r.erros.join('\n- ')}` : `página com texto por salvar: ${r.n} conferências, tudo certo`); process.exit(r.erros.length || !r.n ? 1 : 0);
