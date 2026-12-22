// Mutirão no app de verdade (0.42): Electron, servidor MCP real e um Claude Code simulado (não gasta IA).
// Confere o que só aparece com vários programas ao mesmo tempo: cada novelo com a sua pasta e a sua permissão,
// dois mexendo no mesmo quadro, limite da assinatura no meio da resposta (pausa, não "concluído"), queda do programa
// (tenta de novo limpando a metade) e parar tudo matando os programas. Também: programa que termina bem e sai com erro,
// passos do plano que não gastam o limite, e o orçamento que segura no meio da tarefa.
// Uso: npx vite --port 5174 &  VITE_URL=http://localhost:5174 xvfb-run -a node tests/mutirao-electron-0.42.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL0 = process.env.VITE_URL ?? 'http://localhost:5174';
let n = 0; const erros = []; const ok = (c, m) => { n++; if (!c) { erros.push(m); console.log('  ✗', m); } };
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-mutirao-'));
const casa = path.join(base, 'casa'), ud = path.join(base, 'dados'), LOG = path.join(casa, 'log');
for (const d of [path.join(casa, '.local', 'bin'), ud, LOG]) fs.mkdirSync(d, { recursive: true });

fs.writeFileSync(path.join(casa, '.local', 'bin', 'claude'), `#!${process.execPath}
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const a = process.argv.slice(2), LOG = ${JSON.stringify(LOG)};
if (a[0] === '--version') { console.log('2.1.0 (Claude Code)'); process.exit(0); }
if (a[0] === 'auth') { console.log(JSON.stringify({ loggedIn: true })); process.exit(0); }
let pedido = ''; process.stdin.on('data', (c) => { pedido += c; }).on('end', async () => {
  const diz = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const trabalho = (/Trabalho: ([\\s\\S]*)$/.exec(pedido) || [])[1] || '';
  const arq = a[a.indexOf('--mcp-config') + 1];
  await espera(150); // se dois dividirem a pasta, aqui um já escreveu por cima do outro
  const cfg = JSON.parse(fs.readFileSync(arq, 'utf8')).mcpServers.trama;
  const s = spawn(cfg.command, cfg.args, { env: { ...process.env, ...cfg.env }, stdio: ['pipe', 'pipe', 'inherit'] });
  let buf = '', k = 0; const esp = new Map();
  s.stdout.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); esp.get(m.id)?.(m.result ?? m.error); } });
  const rpc = (method, params) => new Promise((r) => { const id = ++k; esp.set(id, r); s.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\\n'); });
  const usa = async (name, args) => { const r = await rpc('tools/call', { name, arguments: args }); return { ok: !r.isError, t: r.content?.[0]?.text ?? JSON.stringify(r) }; };
  await rpc('initialize', {});
  const ferramentas = (await rpc('tools/list', {})).tools.map((t) => t.name);
  const quem = (/(?:Você é|Você agora é) ([^,. ]+)/.exec(pedido) || [])[1];
  const nomeArq = path.join(LOG, Date.now() + '-' + process.pid + '.json');
  const reg = { pid: process.pid, pasta: path.dirname(arq), token: cfg.env.TRAMA_NOVELO, quem, ferramentas, trabalho, pedido, de: Date.now(), usos: [] };
  const grava = () => fs.writeFileSync(nomeArq, JSON.stringify(reg)); grava();
  const faz = async (name, args) => { const r = await usa(name, args); reg.usos.push({ name, ...r }); grava(); return r; };
  const nota = (texto) => faz('criar_elementos', { espaco_id: 'eq', elementos: [{ tipo: 'nota', texto }] });
  const fala = (text) => diz({ type: 'stream_event', event: { delta: { type: 'text_delta', text } } });
  const fim = (x = {}) => { reg.ate = Date.now(); grava(); diz({ type: 'result', is_error: false, result: 'ok', total_cost_usd: 0.01, usage: { input_tokens: 1000, output_tokens: 200 }, ...x }); s.kill(); };
  const vez = (chave) => { const f = path.join(LOG, chave + '.vez'); const v = fs.existsSync(f) ? Number(fs.readFileSync(f, 'utf8')) + 1 : 1; fs.writeFileSync(f, String(v)); return v; };
  if (ferramentas.includes('entregar_plano')) {
    const ids = [...pedido.matchAll(/novelo_id ([\\w-]+)/g)].map((m) => m[1]);
    const T = (id, i, x) => ({ id, titulo: id, pedido: x.pedido ?? id, novelo_id: ids[i], ...x });
    const plano = /LIMITE/.test(trabalho) ? [T('limite', 0, {})] : /CAIR/.test(trabalho) ? [T('cair', 0, {})] : /PARAR/.test(trabalho) ? [T('parar1', 0, {}), T('parar2', 1, {})] : /SAIR/.test(trabalho) ? [T('sair', 0, {})] : /MARCAR/.test(trabalho) ? [T('marcar', 0, {})] : /ESTOURA/.test(trabalho) ? [T('estoura', 0, {})] : /DUAS/.test(trabalho) ? [T('duas', 0, {})] : [T('um', 0, { conferir: [{ o_que: 'criou', minimo: 2 }] }), T('dois', 1, {}), T('tres', 0, { depende: ['um', 'dois'] })];
    await faz('entregar_plano', { tarefas: plano }); fala('Plano entregue.'); return fim();
  }
  const o = trabalho.trim();
  if (o === 'um' || o === 'dois') { await nota(o + ' A'); await espera(500); await nota(o + ' B'); fala('Fiz ' + o + '.'); return fim(); }
  if (o === 'tres') { await nota('tres'); fala('Fechei.'); return fim(); }
  if (o === 'limite') {
    if (vez('limite') === 1) { await nota('antes do limite'); fala('Comecei e'); diz({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: Math.floor(Date.now() / 1000) + 3600, rateLimitType: 'five_hour' } }); return fim({ is_error: true, result: "You've hit your limit · resets 3pm" }); }
    await nota('depois do limite'); fala('Terminei.'); return fim();
  }
  if (o === 'cair') { if (vez('cair') === 1) { await nota('metade'); fala('Estou no meio'); reg.ate = Date.now(); grava(); s.kill(); setTimeout(() => process.exit(137), 50); return; } await nota('inteira'); fala('Agora sim.'); return fim(); }
  // Terminou bem, mas o programa saiu com código de erro (acontece ao fechar no Windows).
  if (o === 'sair') { await nota('sair'); fala('Fiz tudo.'); fim(); setTimeout(() => process.exit(1), 50); return; }
  // Leu algo de fora e pediu duas mudanças ao mesmo tempo: duas perguntas, uma de cada vez.
  if (o === 'duas') { await faz('ler_material', { espaco_id: 'eq', elemento_id: 'dc' }); await Promise.all([nota('d1'), nota('d2')]); fala('Fiz as duas.'); return fim(); }
  // Três passos de limite: três ações de verdade e um plano de cinco itens marcados um a um.
  if (o === 'marcar') {
    await faz('mostrar_plano', { passos: ['a', 'b', 'c', 'd', 'e'] });
    for (let i = 1; i <= 5; i++) { if (i < 4) await nota('m' + i); await faz('marcar_passo', { numero: i }); }
    fala('Marquei tudo.'); return fim();
  }
  if (o === 'estoura') {
    const volta = (id, entrada, stop_reason = 'tool_use') => { diz({ type: 'stream_event', event: { type: 'message_start', message: { id, usage: { input_tokens: entrada, output_tokens: 1 } } } }); diz({ type: 'stream_event', event: { type: 'message_delta', delta: { stop_reason }, usage: { output_tokens: 1000 } } }); };
    if (vez('estoura') === 1) { volta('m1', 5000); await nota('antes'); volta('m2', 60000); await espera(60000); return; }
    // A última resposta passa do orçamento, mas já é o fim: não é cortada.
    await nota('resto'); volta('m3', 60000, 'end_turn'); await espera(400); fala('Terminei.'); return fim();
  }
  await nota(o); await espera(60000);
});
`, { mode: 0o755 });
const logs = () => fs.readdirSync(LOG).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(LOG, f), 'utf8')));

const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], env: { ...process.env, HOME: casa, ELECTRON_DEV_URL: URL0 }, timeout: 40000 });
const page = await app.firstWindow();
page.setDefaultTimeout(30000);
page.on('pageerror', (e) => erros.push('página: ' + e));
const espera = async (f, a, o, ms = 25000) => { try { await page.waitForFunction(f, a, { timeout: ms, polling: 80 }); return true; } catch { ok(false, 'não chegou lá: ' + o + ' ' + JSON.stringify(await page.evaluate((id) => { const t = window.T(id); return { st: t?.status, m: t?.mutirao, r: t?.resposta, filhos: window.S.getState().trabalhos.filter((x) => x.pai === id).map((x) => [x.novelo, x.status, x.resposta, x.passos.map((y) => y.texto).slice(-4)]) }; }, a)).slice(0, 2500)); return false; } };
const notas = () => page.evaluate(() => window.S.getState().boards.eq.nodes.map((x) => x.data.text).sort());
const chamar = (objetivo, x = {}) => page.evaluate(([objetivo, x]) => { const r = window.M.chamarMutirao({ objetivo, espaco: 'eq', lider: 'nz', participantes: ['nz', 'np'], ...x }); return r.ok ? r.id : 'ERRO ' + r.motivo; }, [objetivo, x]);
const comeca = async (objetivo, x) => { const id = await chamar(objetivo, x); await espera((id) => window.T(id)?.pergunta?.ferramenta === 'aprovar_plano', id, 'plano de ' + objetivo); await page.evaluate((id) => window.N.responder(id, true), id); return id; };
try {
  await page.waitForFunction(() => !!document.querySelector('#root')?.children.length);
  await page.evaluate(async () => {
    const [s, m, nv, d] = await Promise.all(['/src/data/store.ts', '/src/ai/mutirao.ts', '/src/ai/novelos.ts', '/src/data/novelos.ts'].map((x) => import(/* @vite-ignore */ x)));
    Object.assign(window, { S: s.useTrama, M: m, N: nv, T: (id) => s.useTrama.getState().trabalhos.find((t) => t.id === id) });
    const mk = (id, nome) => ({ ...d.contratar('despachante', id, 1), nome, motor: 'claude' });
    s.useTrama.setState({ novelos: [mk('nz', 'Zé'), mk('np', 'Pingo')], spaces: [{ id: 'eq', name: 'Loja', kind: 'Implantação', owner: 'eu', meta: '', sub: '', thumb: [] }], boards: { eq: { nodes: [], edges: [] } } });
  });

  // 1) Dois ao mesmo tempo, começando no mesmo milésimo (o relógio do programa principal anda de 3 em 3 segundos).
  await app.evaluate(() => { const r = Date.now; globalThis.__hora = r; Date.now = () => Math.floor(r() / 3000) * 3000; });
  const a = await comeca('JUNTOS');
  await espera((id) => window.T(id)?.mutirao.fase === 'fim', a, 'fim dos dois juntos');
  await app.evaluate(() => { Date.now = globalThis.__hora; });
  const l = logs(), dois = l.filter((x) => /^(um|dois)$/.test(x.trabalho.trim()));
  ok(dois.length === 2 && dois[0].de < dois[1].ate && dois[1].de < dois[0].ate, 'os dois rodaram ao mesmo tempo');
  ok(dois[0]?.pasta !== dois[1]?.pasta && dois[0]?.token !== dois[1]?.token, 'cada um com a sua pasta e a sua permissão');
  ok(l.every((x) => x.usos.every((u) => u.ok)), 'todas as chamadas passaram: ' + JSON.stringify(l.flatMap((x) => x.usos.filter((u) => !u.ok))));
  ok((await notas()).join() === 'dois A,dois B,tres,um A,um B', 'nada se perdeu no quadro: ' + (await notas()));
  const t1 = await page.evaluate((id) => ({ r: window.T(id), f: window.S.getState().trabalhos.filter((x) => x.pai === id).map((x) => [x.pedido, Object.values(x.reg).flatMap((q) => Object.values(q.nos).map((m) => m.depois?.data.text)).sort().join()]) }), a);
  ok(t1.f.some((x) => x[0] === 'um' && x[1] === 'um A,um B') && t1.f.some((x) => x[0] === 'dois' && x[1] === 'dois A,dois B'), 'cada trabalho registrou só o que fez: ' + JSON.stringify(t1.f));
  ok(t1.r.usados.tokens === 4800 && t1.r.status === 'revisao', 'gasto somado: ' + t1.r.usados.tokens);
  await page.evaluate((id) => window.N.desfazerTrabalho(id), a);
  ok(!(await notas()).length, 'desfazer limpa tudo');

  // 2) Limite no meio da resposta
  const b = await comeca('LIMITE');
  await espera((id) => window.T(id)?.mutirao.pausa, b, 'pausa pelo limite');
  let t = await page.evaluate((id) => window.T(id), b);
  ok(t.mutirao.pausa?.motivo === 'limite' && t.mutirao.pausa.volta > Date.now() + 3000000 && t.mutirao.tarefas[0].estado === 'esperando', 'bateu no limite: pausa e sabe quando volta: ' + JSON.stringify([t.mutirao.pausa, t.mutirao.tarefas[0].estado]));
  await page.evaluate((id) => window.N.responder(id, true), b);
  await espera((id) => window.T(id)?.mutirao.fase === 'fim', b, 'continuou depois do limite');
  ok((await notas()).join() === 'depois do limite', 'recomeçou limpo: ' + (await notas()));
  await page.evaluate((id) => window.N.desfazerTrabalho(id), b);

  // 3) O programa caiu no meio
  const c = await comeca('CAIR');
  await espera((id) => window.T(id)?.mutirao.tarefas[0].tentativas > 0, c, 'percebeu a queda');
  t = await page.evaluate((id) => window.T(id), c);
  ok(t.mutirao.tarefas[0].estado === 'esperando' && t.mutirao.tarefas[0].depoisDe > Date.now(), 'queda não é entrega: tenta de novo daqui a pouco');
  await espera((id) => window.T(id)?.mutirao.fase === 'fim', c, 'segunda tentativa', 40000);
  ok((await notas()).join() === 'inteira', 'a metade saiu do quadro: ' + (await notas()));
  await page.evaluate((id) => window.N.desfazerTrabalho(id), c);

  // 4) Terminou bem e saiu com código de erro: é entrega
  const e = await comeca('SAIR');
  await espera((id) => window.T(id)?.mutirao.fase === 'fim', e, 'terminou e saiu com erro');
  t = await page.evaluate((id) => window.T(id), e);
  ok(t.mutirao.tarefas[0].estado === 'pronta' && !t.mutirao.tarefas[0].tentativas && t.mutirao.tarefas[0].trabalhos.length === 1, 'trabalho bom não vira falha: ' + JSON.stringify(t.mutirao.tarefas[0]));
  await page.evaluate((id) => window.N.desfazerTrabalho(id), e);

  // 5) Marcar o plano não gasta passo
  await page.evaluate(() => window.S.setState({ novelos: window.S.getState().novelos.map((x) => ({ ...x, maxPassos: 3 })) }));
  const g = await comeca('MARCAR');
  await espera((id) => window.T(id)?.mutirao.fase === 'fim', g, 'marcou o plano');
  t = await page.evaluate((id) => ({ r: window.T(id), f: window.S.getState().trabalhos.find((x) => x.pai === id && x.pedido === 'marcar') }), g);
  ok(t.r.mutirao.tarefas[0].estado === 'pronta' && t.f.usados.passos === 3 && t.f.plano.every((x) => x.feito) && (await notas()).join() === 'm1,m2,m3', 'três ações em três passos, plano marcado: ' + JSON.stringify([t.r.mutirao.tarefas[0].estado, t.r.mutirao.tarefas[0].motivo, t.f.usados, t.f.plano]));
  await page.evaluate((id) => { window.N.desfazerTrabalho(id); window.S.setState({ novelos: window.S.getState().novelos.map((x) => ({ ...x, maxPassos: 20 })) }); }, g);

  // 6) O orçamento segura no meio da tarefa
  const h = await comeca('ESTOURA', { orcamento: 50000 });
  await espera((id) => window.T(id)?.mutirao.pausa, h, 'pausa pelo orçamento', 12000);
  t = await page.evaluate((id) => window.T(id), h);
  ok(t.mutirao.pausa?.motivo === 'orcamento' && t.mutirao.tarefas[0].estado === 'esperando' && t.usados.tokens === 1200 + 67000, 'parou o programa no meio e contou o que gastou: ' + JSON.stringify([t.mutirao.pausa, t.mutirao.tarefas[0].estado, t.usados.tokens]));
  await page.evaluate((id) => window.N.responder(id, true), h);
  await espera((id) => window.T(id)?.mutirao.fase === 'fim', h, 'continuou com mais orçamento');
  ok((await notas()).join() === 'antes,resto' && /termine só o que falta/.test(logs().at(-1).pedido ?? ''), 'aproveitou o que já estava no quadro: ' + (await notas()));
  await page.evaluate((id) => window.N.desfazerTrabalho(id), h);

  // 7) Duas perguntas juntas: a pessoa responde uma de cada vez e nenhuma fica sem resposta
  await page.evaluate(() => { const s = window.S.getState(), b = s.boards.eq; s.replaceBoard('eq', { nodes: [...b.nodes, { id: 'dc', type: 'doc', position: { x: 900, y: 40 }, width: 220, height: 120, data: { title: 'Proposta', body: 'Texto de fora.' } }], edges: b.edges }); });
  const j = await comeca('DUAS');
  const pede = (q) => page.waitForFunction(([id, q]) => window.S.getState().trabalhos.find((x) => x.pai === id && x.pedido === 'duas' && x.status === 'esperando' && x.pergunta?.detalhe?.includes(q))?.id ?? false, [j, q], { timeout: 12000 }).then((h) => h.jsonValue());
  const p1 = await pede('d1');
  await page.evaluate((id) => window.N.responder(id, false), p1);
  const p2 = await pede('d2');
  await page.evaluate((id) => window.N.responder(id, true), p2);
  await espera((id) => window.T(id)?.mutirao.fase === 'fim', j, 'fim das duas');
  ok((await notas()).filter(Boolean).join() === 'd2', 'recusou a primeira e deixou a segunda: ' + (await notas()));
  await page.evaluate((id) => { window.N.desfazerTrabalho(id); const s = window.S.getState(); s.replaceBoard('eq', { nodes: [], edges: [] }); }, j);

  // 8) Parar tudo mata os programas
  const d = await comeca('PARAR');
  await espera(() => window.S.getState().boards.eq.nodes.length === 2, d, 'dois no meio');
  const pids = logs().filter((x) => /^parar/.test(x.trabalho.trim())).map((x) => x.pid);
  await page.evaluate((id) => window.N.pararTrabalho(id), d);
  await espera((id) => window.T(id)?.mutirao.fase === 'fim', d, 'parou');
  await page.waitForTimeout(300);
  const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  ok(pids.length === 2 && !pids.some(vivo), 'os dois programas foram encerrados');
  ok((await page.evaluate((id) => window.T(id).status, d)) === 'revisao', 'o que ficou pela metade espera a decisão da pessoa');
} catch (e) { erros.push(String(e.stack ?? e).slice(0, 600)); }
await app.close().catch(() => {});
fs.rmSync(base, { recursive: true, force: true });
console.log(erros.length ? `${erros.length} problema(s):\n` + erros.map((e) => ' - ' + e).join('\n') : `${n} verificações ok`);
process.exit(erros.length ? 1 : 0);
