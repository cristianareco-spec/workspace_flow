// Apoio dos testes do mutirão (0.42): abre o app no vite dev com uma ponte de mentira e uma IA que segue um roteiro.
// O roteiro é uma função guardada na página: recebe { quem, papel, volta, pedido, sistema, ultimo } e devolve
// { usa: [[ferramenta, dados]] }, { texto }, { erro } ou 'preso' (nunca responde até alguém parar).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
export const URL0 = process.env.VITE_URL ?? 'http://localhost:5174';

/** `movimento: 'no-preference'` liga as animações; por padrão a tela abre com "reduzir movimento". */
export async function abrir(out, { movimento = 'reduce', video } = {}) {
const c = { n: 0, erros: [] };
const { erros } = c;
const ok = (x, m) => { c.n++; if (!x) { erros.push(m); console.log('  ✗', m); } };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1600, height: 950 }, deviceScaleFactor: out ? 2 : 1, reducedMotion: movimento, ...(video ? { recordVideo: { dir: video, size: { width: 1600, height: 950 } } } : {}) });
ctx.setDefaultTimeout(40000);
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('página: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
const foto = async (nome) => { if (out) { await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${nome}.png` }); } };
await p.addInitScript(() => {
  const w = window, CH = 'teste.mutirao';
  localStorage.setItem('trama.integrar.visto', '1');
  const nada = () => () => {}, async0 = async () => undefined;
  w.__chats = []; w.__presos = new Map();
  // O roteiro fica guardado: continua valendo depois de fechar e abrir.
  const falar = async (req) => {
    const quem = (req.sistemaExtra.match(/Você (?:agora )?é ([^,.\s]+)/) || [])[1];
    const papel = req.ferramentas.includes('entregar_plano') ? 'plano' : req.ferramentas.includes('dar_parecer') ? 'fiscal' : 'tarefa';
    const volta = req.messages.filter((m) => m.role === 'tool').length + 1;
    const ultimo = req.messages.at(-1);
    const reg = { quem, papel, volta, ferramentas: req.ferramentas, pedido: req.messages[0].text, sistema: req.sistemaExtra, ultimo: ultimo.results?.map((r) => ({ ok: r.ok, t: r.output })) };
    w.__chats.push(reg);
    const f = new Function('c', 'return (' + localStorage.getItem('teste.roteiro') + ')(c)');
    const r = await f(reg);
    if (r === 'preso') return new Promise((res, rej) => w.__presos.set(req.id, rej));
    if (r?.erro) throw new Error(r.erro);
    if (r?.espera) await new Promise((x) => setTimeout(x, r.espera));
    return { text: r.texto ?? '', calls: (r.usa ?? []).map(([name, input], i) => ({ id: req.id + i, name, input })), note: '', raw: null, model: 'x', usage: { input: r.tokens ?? 900, output: 100 } };
  };
  const fixo = {
    platform: 'linux', win: { theme: () => {} },
    state: { load: () => localStorage.getItem(CH), save: (j) => localStorage.setItem(CH, j), saveNow: (j) => localStorage.setItem(CH, j) },
    ai: { status: async () => ({ anthropic: true, openai: false, gemini: false, encrypted: true }), chat: falar, onDelta: nada, abort: (id) => { w.__presos.get(id)?.(new Error('Interrompido.')); w.__presos.delete(id); }, models: async () => [], setKey: async () => true },
    agents: { status: async () => [], limites: async () => ({}), onDelta: nada, abort: () => {}, run: async () => ({ text: '', tokens: 0 }) },
    mcp: { onCall: nada, installClaudeDesktop: async0 },
  };
  const prox = (base) => new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^on[A-Z]/.test(k) ? nada : prox(async0)), apply: () => Promise.resolve(undefined) });
  w.trama = new Proxy(fixo, { get: (t, k) => (k in t ? (typeof t[k] === 'object' ? new Proxy(t[k], { get: (o, kk) => (kk in o ? o[kk] : /^on[A-Z]/.test(String(kk)) ? nada : async0) }) : t[k]) : prox(function () {})) });
});


const ligar = async () => {
  await p.waitForFunction(() => !!document.querySelector('#root')?.children.length);
  await p.evaluate(async () => {
    const [s, m, nv, d] = await Promise.all(['/src/data/store.ts', '/src/ai/mutirao.ts', '/src/ai/novelos.ts', '/src/data/novelos.ts'].map((x) => import(/* @vite-ignore */ x)));
    Object.assign(window, { S: s.useTrama, M: m, N: nv, D: d, T: (id) => s.useTrama.getState().trabalhos.find((t) => t.id === id) });
  });
};
const roteiro = (f) => p.evaluate((x) => { localStorage.setItem('teste.roteiro', x); window.__chats = []; }, f.toString());
const quadro = () => p.evaluate(() => { const q = window.S.getState().boards.eq; return JSON.stringify({ n: [...q.nodes].map((x) => ({ id: x.id, type: x.type, data: x.data, parentId: x.parentId, position: x.position })).sort((a, z) => (a.id < z.id ? -1 : 1)), e: q.edges.map((x) => x.id).sort() }); });
const espera = async (f, a, o) => { try { await p.waitForFunction(f, a, { timeout: 25000, polling: 60 }); return true; } catch { ok(false, 'não chegou lá: ' + o + ' ' + JSON.stringify(await p.evaluate((id) => { const t = window.T(id); return { st: t?.status, m: t?.mutirao, r: t?.resposta, q: t?.pergunta, passos: t?.passos.slice(-4).map((x) => x.texto), filhos: window.S.getState().trabalhos.filter((x) => x.pai === id).map((x) => [x.novelo, x.status, x.resposta, x.passos.map((y) => y.texto).slice(-5)]) }; }, typeof a === 'string' ? a : a.id)).slice(0, 3000)); return false; } };
const chamar = (x = {}) => p.evaluate((x) => { const r = window.M.chamarMutirao({ objetivo: 'Montar o lançamento da loja', espaco: 'eq', lider: 'nz', participantes: ['nz', 'np'], ...x }); return r.ok ? r.id : 'ERRO ' + r.motivo; }, x);
const raiz = (id) => p.evaluate((id) => window.T(id), id);
const filhos = (id) => p.evaluate((id) => window.S.getState().trabalhos.filter((t) => t.pai === id), id);
const chats = () => p.evaluate(() => window.__chats);


/** Um espaço "eq" com duas notas, e os novelos Zé, Pingo e o Fiscal Lupa. */
const montar = async () => {
  await p.goto(URL0 + '/'); await ligar();
  await p.evaluate(() => {
    const { S, D } = window, s = S.getState();
    const mk = (of, id, nome, x = {}) => ({ ...D.contratar(of, id, 1), nome, maxPassos: 20, ...x });
    const nota = (id, y) => ({ id, type: 'note', position: { x: 40, y }, data: { text: 'Já estava aqui ' + id }, width: 200, height: 120 });
    S.setState({ welcomed: true, novelos: [mk('despachante', 'nz', 'Zé'), mk('despachante', 'np', 'Pingo'), mk('fiscal', 'nl', 'Lupa')], trabalhos: [], receitas: [], rituais: [], spaces: [{ id: 'eq', name: 'Loja', kind: 'Implantação', owner: s.me ?? 'eu', meta: '', sub: '', thumb: [] }, ...s.spaces.filter((e) => e.id !== 'eq')], boards: { ...s.boards, eq: { nodes: [nota('v1', 40), nota('v2', 200)], edges: [] } } });
  });
};
/* Do jeito que a pessoa usa a tela. */
const ir = (rota) => p.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')); }, rota);
const tem = (s, texto, ms = 9000) => p.waitForFunction(([s, t]) => [...document.querySelectorAll(s)].some((x) => x.getBoundingClientRect().height > 0 && (!t || new RegExp(t).test(x.textContent))), [s, texto], { timeout: ms }).then(() => true, () => false);
const some = (s, ms = 6000) => p.waitForFunction((s) => ![...document.querySelectorAll(s)].some((x) => x.getBoundingClientRect().height > 0 && getComputedStyle(x).visibility !== 'hidden'), s, { timeout: ms }).then(() => true, () => false);
const frase = (t) => tem('.te-frase', t);
/** Leva até o card que mostra este trabalho (cria um se não houver), como faz o aviso. */
/** Um card de mutirão de cada vez no quadro: os anteriores saem. */
const limpo = async () => { await ir('/'); await some('.te-el'); await p.evaluate(() => { const s = window.S.getState(), b = s.boards.eq; s.replaceBoard('eq', { nodes: b.nodes.filter((n) => n.type !== 'mutirao'), edges: b.edges }); }); };
const mostrar = async (id) => { await ir(await p.evaluate(async (id) => (await import('/src/components/tear/lugar.ts')).irAoTrabalho(window.T(id)), id)); await tem('.te-el', ''); await p.waitForTimeout(900); };
/** Clique duplo de gente: o segundo sai um instante depois, no mesmo lugar, sem esperar a tela terminar o que o primeiro começou. */
const duplo = async (alvo, ms = 140) => {
  const r = await alvo.boundingBox(), um = p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  await new Promise((x) => setTimeout(x, ms));
  await Promise.all([um, p.mouse.down({ clickCount: 2 }).then(() => p.mouse.up({ clickCount: 2 }))]);
};
const fim = async () => {
  await b.close();
  console.log(erros.length ? `${erros.length} problema(s):\n` + erros.map((e) => ' - ' + e).join('\n') : `${c.n} verificações ok`);
  process.exit(erros.length ? 1 : 0);
};
return { p, ok, foto, ligar, roteiro, quadro, espera, chamar, raiz, filhos, chats, montar, ir, tem, some, frase, limpo, mostrar, duplo, fim };
}
