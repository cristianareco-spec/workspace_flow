// Novelos mais leves (0.41), pela chave de API e na página: o relatório curto entre novelos (inclusive quando o
// ajudante falha), o medidor somando as voltas, a trava valendo para os atalhos e a leitura de um quadro grande.
// A IA é um roteiro (não gasta nada). Uso: npx vite --port 5174 & VITE_URL=http://localhost:5174 node tests/novelos-leve-tela-0.41.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.VITE_URL || 'http://localhost:5174';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 900 }, reducedMotion: 'reduce' });
page.setDefaultTimeout(30000);
page.on('pageerror', (e) => erros.push('app: ' + e.message));
await page.addInitScript(() => {
  localStorage.setItem('trama.integrar.visto', '1'); localStorage.setItem('trama-leve', 'sempre');
  const w = window, nada = () => () => {}, async0 = async () => undefined;
  w.__chats = []; w.__roteiro = null;
  const fixo = {
    platform: 'linux', win: { theme: () => {} },
    state: { load: () => null, save: () => {}, saveNow: () => {} },
    ai: { status: async () => ({ anthropic: true, openai: false, gemini: false, encrypted: true }), chat: async (q) => { w.__chats.push(JSON.parse(JSON.stringify(q))); return w.__roteiro(q); }, campos: async (t) => ({ tipos: [{ tipo: t[0], campos: { minimo: { type: 'number' } } }] }), onDelta: nada, abort: () => {}, models: async () => [], setKey: async () => true },
    agents: { status: async () => (w.__agente ? [{ id: 'claude', name: 'Claude', installed: true, loggedIn: true }] : []), limites: async () => ({}), onDelta: nada, abort: () => {}, run: async (q) => w.__agente(q) },
    mcp: { onCall: nada, installClaudeDesktop: async0 },
  };
  const prox = (o) => new Proxy(o, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^on[A-Z]/.test(k) ? nada : prox(async0)), apply: () => Promise.resolve(undefined) });
  w.trama = new Proxy(fixo, { get: (t, k) => (k in t ? (typeof t[k] === 'object' ? new Proxy(t[k], { get: (o, kk) => (kk in o ? o[kk] : /^on[A-Z]/.test(String(kk)) ? nada : async0) }) : t[k]) : prox(function () {})) });
});
await page.goto(base + '/'); await page.waitForTimeout(1500);

const r = await page.evaluate(async () => {
  const { useTrama } = await import('/src/data/store.ts');
  const { comecar } = await import('/src/ai/novelos.ts');
  const { contratar } = await import('/src/data/novelos.ts');
  const { runTool } = await import('/src/ai/tools.ts');
  const st = () => useTrama.getState();
  const esp = st().createSpace('Leve', 'Implantação');
  const cr = (await runTool('criar_elementos', { espaco_id: esp, elementos: [{ ref: 'a', tipo: 'fase_pipe', pipe: 'Vendas', titulo: 'Lead' }, { ref: 'b', tipo: 'fase_pipe', pipe: 'Vendas', titulo: 'Proposta' }, { tipo: 'nota', texto: 'Oi' }] }, 'app')).output;
  const els = (await runTool('ler_quadro', { espaco_id: esp })).output.elementos;
  const lead = els.find((e) => e.titulo === 'Lead').id, prop = els.find((e) => e.titulo === 'Proposta').id;
  const nv = (id, nome, extra = {}) => { const n = contratar('despachante', id, 1); return { ...n, nome, motor: 'api', ...extra }; };
  st().salvarNovelo(nv('aj', 'Pingo')); st().salvarNovelo(nv('ch', 'Zé', { equipe: ['aj'] }));
  const base = contratar('despachante', 'so', 1);
  st().salvarNovelo({ ...base, nome: 'Leitor', motor: 'api', perm: { ...base.perm, escrever: false } });

  const resp = (text, calls = [], usage = { input: 100, output: 10, cached: 1000, written: 50, fixo: 14000 }) => ({ text, calls, note: '', raw: null, model: 'x', usage });
  const roda = async (novelo, passos, pedido = 'Faça') => {
    const vez = {}; window.__chats = [];
    window.__roteiro = (q) => { const k = /ajudando/.test(q.messages[0].text) ? 'Pingo' : Object.keys(passos)[0]; const i = (vez[k] = (vez[k] ?? 0) + 1) - 1; const p = passos[k][Math.min(i, passos[k].length - 1)]; if (p instanceof Error) throw p; return p; };
    const id = comecar({ novelo, espaco: esp, pedido });
    for (let i = 0; i < 200; i++) { await new Promise((z) => setTimeout(z, 50)); const t = st().trabalhos.find((x) => x.id === id); if (!['rodando', 'esperando'].includes(t.status)) return { t, chats: window.__chats }; }
    return { t: st().trabalhos.find((x) => x.id === id), chats: window.__chats };
  };
  const nota = (texto) => ({ id: 'n' + texto, name: 'anotar', input: { espaco_id: esp, notas: [{ texto }] } });
  const passar = { id: 'p', name: 'passar_para_novelo', input: { novelo_id: 'aj', pedido: 'Resuma' } };
  const out = {};
  const devolvido = (x) => x.chats.flatMap((q) => q.messages).filter((m) => m.role === 'tool').flatMap((m) => m.results).find((z) => z.name === 'passar_para_novelo');
  // A) ajudante com resposta enorme
  const a = await roda('ch', { 'Zé': [resp('', [passar]), resp('Pronto.')], Pingo: [resp('', [nota('do Pingo')]), resp('Achei muita coisa. '.repeat(600))] });
  out.a = { rel: devolvido(a), pedidoAjudante: a.chats.find((q) => /ajudando/.test(q.messages[0].text))?.messages[0].text, gasto: a.t.gasto, usados: a.t.usados, status: a.t.status, filho: st().trabalhos.find((x) => x.pai === a.t.id) };
  // B) ajudante que falha depois de mexer
  const f = await roda('ch', { 'Zé': [resp('', [passar]), resp('Pronto.')], Pingo: [resp('', [nota('meio')]), new Error('sem crédito')] });
  out.b = { rel: devolvido(f), filho: st().trabalhos.find((x) => x.pai === f.t.id)?.status };
  // C) trava dos atalhos: sem poder de escrever; card de novelo nunca é mexido
  const c = await roda('so', { Leitor: [resp('', [nota('não pode'), { id: 'm', name: 'mover_card', input: { espaco_id: esp, cards: [{ card_id: 'x', para_fase: prop }] } }]), resp('Fim.')] });
  out.c = { res: c.chats[1].messages.at(-1).results, ferr: c.chats[0].ferramentas };
  st().setBoard?.(esp, st().boards[esp]);
  const q = st().boards[esp];
  useTrama.setState((s) => ({ boards: { ...s.boards, [esp]: { ...q, nodes: [...q.nodes, { id: 'cartao-nv', type: 'novelo', position: { x: 0, y: 0 }, data: { novelo: 'ch' } }] } } }));
  const d = await roda('ch', { 'Zé': [resp('', [{ id: 'm', name: 'mover_card', input: { espaco_id: esp, cards: [{ card_id: 'cartao-nv', para_fase: prop }] } }, { id: 'v', name: 'ver_campos', input: { tipos: ['widget'] } }, { id: 'z', name: 'mover_card', input: { espaco_id: esp } }, { id: 'l', name: 'ligar_elementos', input: { espaco_id: esp, ligacoes: [{ de: 'cartao-nv#1', para: lead }] } }]), resp('Fim.')] });
  out.d = d.chats[1].messages.at(-1).results;
  // E) pela assinatura: falhou depois de gastar
  window.__agente = async () => ({ text: '', erro: 'Claude: sem saldo', gasto: { entrada: 10, gravado: 20, lido: 100, saida: 5, voltas: 3 }, fixo: 14000 });
  st().salvarNovelo({ ...nv('as', 'Nina'), motor: 'claude' });
  const e = await roda('as', { Nina: [resp('')] });
  out.e = { status: e.t.status, resposta: e.t.resposta, gasto: e.t.gasto, tokens: e.t.usados.tokens };
  window.__agente = null;
  // D) quadro grande: antes (inteiro, como era) e agora
  await runTool('criar_elementos', { espaco_id: esp, elementos: Array.from({ length: 200 }, (_, i) => ({ tipo: 'card_pipe', fase_pipe: i % 2 ? lead : prop, titulo: 'Cliente ' + i, notas: 'Conversa com o cliente sobre o que ele precisa. '.repeat(6), campos: { Valor: 'R$ ' + i } })) }, 'app');
  const ler = async (args, op) => JSON.stringify((await runTool('ler_quadro', { espaco_id: esp, ...args }, 'app', op)).output).length;
  out.leitura = { antes: await ler({}), indice: await ler({}, { cabe: 24000 }), umCard: await ler({ busca: 'Cliente 42' }, { cabe: 24000 }), fase: await ler({ fase: 'Lead', resumo: true }, { cabe: 24000 }) };
  out.cr = cr;
  return out;
});
// A
const rel = r.a.rel?.output ?? '';
ok(r.a.rel?.ok && rel.length < 1900, `relatório com ${rel.length} letras`);
ok(/Pingo: feito\. 1 criados?/.test(rel) && /No quadro:/.test(rel) && /cortado/.test(rel), 'relatório: ' + rel.slice(0, 200) + ' … ' + rel.slice(-300));
ok(/conteudo_de_fora/.test(rel), 'o relatório do ajudante entra como dado');
ok(/até 5 linhas/.test(r.a.pedidoAjudante ?? ''), 'o ajudante não soube do relatório curto: ' + r.a.pedidoAjudante);
ok(r.a.filho?.resposta?.length > 5000, 'a resposta inteira do ajudante continua salva: ' + r.a.filho?.resposta?.length);
ok(r.a.gasto?.voltas === 2 && r.a.gasto.entrada === 200 && r.a.gasto.gravado === 100 && r.a.gasto.lido === 2000 && r.a.gasto.saida === 20 && r.a.gasto.fixo === 14000, 'medidor: ' + JSON.stringify(r.a.gasto));
ok(r.a.usados.tokens === 4 * (100 + 50 + 10 + 100), 'orçamento conta o gravado e um décimo do lido, com as voltas do ajudante: ' + r.a.usados.tokens);
ok(r.a.gasto?.leitura?.passar_para_novelo?.letras <= 1500, 'leitura do relatório: ' + JSON.stringify(r.a.gasto?.leitura));
// B
ok(r.b.rel && !r.b.rel.ok && /Pingo: falhou/.test(r.b.rel.output) && /sem crédito/.test(r.b.rel.output), 'ajudante que falhou depois de mexer: ' + JSON.stringify(r.b));
ok(r.b.filho === 'revisao', 'para a pessoa continua dando para revisar: ' + r.b.filho);
// C
ok(!r.c.ferr.some((f) => ['mover_card', 'criar_card', 'anotar', 'ver_campos'].includes(f)), 'sem escrever, os atalhos nem aparecem: ' + r.c.ferr);
ok(r.c.res.every((x) => !x.ok && /contrato/i.test(x.output)), 'atalho não fura a trava: ' + JSON.stringify(r.c.res));
ok(!r.d[0].ok && /só a pessoa mexe/.test(r.d[0].output), 'card de novelo pelo atalho: ' + JSON.stringify(r.d[0]));
ok(r.d[1].ok && /minimo/.test(r.d[1].output), 'ver_campos: ' + JSON.stringify(r.d[1]));
ok(!r.d[2].ok && /cards/.test(r.d[2].output), 'pedido sem cards explica: ' + JSON.stringify(r.d[2]));
ok(!r.d[3].ok && /só a pessoa mexe/.test(r.d[3].output), 'ligar pela linha do card de novelo também é negado: ' + JSON.stringify(r.d[3]));
// E
ok(r.e.status === 'falhou' && /sem saldo/.test(r.e.resposta) && r.e.tokens === 45 && r.e.gasto?.voltas === 3, 'falha pela assinatura conta o gasto: ' + JSON.stringify(r.e));
// D
const l = r.leitura;
console.log(`Ler um quadro com 200 cards: ${l.antes} letras antes; agora ${l.indice} (índice), ${l.fase} (lista de uma fase), ${l.umCard} (um card).`);
ok(l.indice <= 24500 && l.fase < l.antes / 4 && l.umCard < 3000, 'leitura: ' + JSON.stringify(l));
await b.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'novelos-leve-tela: sem erros');
process.exit(erros.length ? 1 : 0);
