// Conexões da IA que são programas deste computador (0.47): o trama abre, conversa pela entrada e pela saída, e fecha tudo no fim.
// O programa é de mentira (tests/apoio/programa-mcp.cjs), e os processos são de verdade.
//   node tests/conexoes-programa-0.47.mjs
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), erros = []; let n = 0;
const ok = (c, m) => { n += 1; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`), dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const Mod = req('node:module'), antes = Mod._load; Mod._load = (q, ...r) => (q === 'electron' ? { app: { getPath: () => '/tmp' }, session: {}, ipcMain: { handle() {} } } : antes(q, ...r));
const { criarPrograma } = req('../electron/conexoes-programa.cjs'), FALSO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'apoio/programa-mcp.cjs');
const recusa = async (p) => { try { await p; return ''; } catch (e) { return e.message; } }, vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } }, ate = async (f, ms = 8000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (f()) return true; await dorme(40); } return false; };
const novo = (modos = [], o = {}) => criarPrograma({ arquivo: process.execPath, args: [FALSO, ...modos], env: { ...process.env, CHAVE_FALSA: 'segredo' }, nome: 'Falso', versao: '1', ...o });
const estado = async (p) => JSON.parse((await p.chamar('get_status')).content[0].text);

for (const modo of [[], ['novo'], ['fala']]) {
  const p = novo(modo), l = await p.listar(), nome = modo[0] ?? 'comum'; igual(l.map((f) => f.name), ['abrir_pagina', 'get_status', 'demora'], `${nome}: lista`); igual(l[1].annotations, { readOnlyHint: true }, `${nome}: com as marcas`);
  igual((await p.chamar('abrir_pagina', { url: 'https://a.exemplo' })).content, [{ type: 'text', text: 'abriu https://a.exemplo' }], `${nome}: chama`);
  const [a, b] = await Promise.all([p.chamar('demora'), p.chamar('get_status')]); igual([a.content[0].text, /"pid"/.test(b.content[0].text)], ['demorou', true], `${nome}: dois pedidos ao mesmo tempo, cada um com a sua resposta`);
  igual(await p.chamar('nao_existe'), { content: [{ type: 'text', text: 'Unknown tool: nao_existe' }], isError: true }, `${nome}: a recusa dele volta como resposta`);
  const e = await estado(p); igual([e.chave, vivo(e.pid)], ['segredo', true], `${nome}: recebe o ambiente`); await p.fechar(); ok(await ate(() => !vivo(e.pid)), `${nome}: fechar fecha`); ok(/fechad/.test(await recusa(p.chamar('get_status'))), `${nome}: e depois de fechado não abre de novo`);
}
// a pasta é a que o trama manda, e o programa só abre no primeiro pedido
{ const pasta = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-prog-'))), p = novo([], { cwd: pasta }); igual(p.ligado(), false, 'antes do primeiro pedido nada abre'); igual((await estado(p)).pasta, pasta, 'abre na pasta certa'); igual(p.ligado(), true, 'agora está aberto'); await p.fechar(); ok(await ate(() => { try { fs.rmdirSync(pasta); return true; } catch { return false; } }), 'fechado, ele solta a pasta'); }
// quem ele abriu fecha junto
{ let neto = 0; const p = novo(['neto'], { aoErro: (t) => { const m = /neto (\d+)/.exec(t); if (m) neto = Number(m[1]); } }); const e = await estado(p); ok(await ate(() => neto > 0) && vivo(neto), 'ele abriu outro programa'); await p.fechar(); ok(await ate(() => !vivo(e.pid) && !vivo(neto)), 'fechar leva os dois'); }
// o que dá errado, com a frase certa
ok(/não respondeu a tempo/.test(await recusa(novo(['mudo'], { inicio: 400 }).listar())), 'programa mudo: desiste no prazo');
{ const p = novo(['fecha']); const m = await recusa(p.listar()); ok(/fechou/.test(m) && /falta a chave do serviço/.test(m), `programa que sai: conta o que ele disse (${m})`); await p.fechar(); }
ok(/não abriu|não achei/i.test(await recusa(criarPrograma({ arquivo: path.join(os.tmpdir(), 'nao-existe-mesmo'), args: [], nome: 'Falso' }).listar())), 'programa que não existe');
{ const p = novo(['demora']), c = new AbortController(), t = Date.now(); setTimeout(() => c.abort(), 150); ok(/cancelado/.test(await recusa(p.chamar('demora', {}, { sinal: c.signal }))) && Date.now() - t < 5000, 'cancelar solta quem esperava'); const e = await estado(p); igual(e.cancelados.length, 1, 'e avisa o programa'); ok(/a tempo/.test(await recusa(p.chamar('demora', {}, { prazo: 200 }))), 'ação que passa do prazo'); await p.fechar(); }
// saiu sozinho no meio: o próximo pedido abre outro
{ const p = novo(); const a = await estado(p); process.kill(a.pid); ok(await ate(() => !p.ligado()), 'percebe que ele saiu'); const b = await estado(p); ok(b.pid !== a.pid, 'e abre outro no próximo pedido'); await p.fechar(); }

console.log(erros.length ? `conexoes-programa: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `conexoes-programa: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
