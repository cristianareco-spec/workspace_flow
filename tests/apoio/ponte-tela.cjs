// A tela do app com uma Frota que o teste controla: uma ponte de mentira no lugar do Electron.
// Serve para casos que dependem de segundos e de ordem de chegada (clique duplo, projeto lento, agente mexendo num
// arquivo enquanto a pessoa lê). O teste muda `window.__f.lista` e chama `window.__f.emitir()`; `chamadas` guarda o que a tela pediu.
const { chromium } = require('playwright');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Roda dentro da página, antes do app. `cfg.montar` é o texto de uma função (F, cfg) que cria a lista inicial. */
function ponte(cfg) {
  const off = () => {}, sai = (ms) => new Promise((r) => setTimeout(r, ms)), agora = Date.now();
  // o que o teste não usa responde vazio, sem quebrar a tela
  const parte = (alvo = {}) => new Proxy(alvo, { get: (o, k) => (k in o ? o[k] : typeof k !== 'string' || k === 'then' || k === 'toJSON' ? undefined : /^on[A-Z]/.test(k) ? () => off : () => Promise.resolve(undefined)), has: () => true });
  const F = { lista: [], chamadas: [], cbs: new Set(), atrasoProjeto: {}, diffs: {}, projetos: {}, textos: {}, programas: null, conhecidos: [], repos: [], negar: false };
  window.__f = F;
  F.emitir = () => { const l = JSON.parse(JSON.stringify(F.lista)); for (const cb of F.cbs) cb(l); };
  F.reg = (nome, ...a) => F.chamadas.push({ nome, a });
  F.esperas = {}; F.seqPergunta = 0; F.pergunta = (q) => new Promise((r) => { const id = ++F.seqPergunta; F.esperas[id] = r; F.abrirPergunta?.(id, q); });
  F.tarefa = (id, x = {}) => ({ id, root: '/p/loja', raiz: '/p/loja', projeto: 'loja', titulo: 'Tarefa ' + id, pedido: 'Pedido ' + id, agente: 'claude', ramo: 'trama/' + id, base: 'main', criada: agora - 600000, viva: true, atividade: 'trabalhando', desde: agora - 60000, ultimoSinal: agora - 1000, turnos: 0, mudou: { arquivos: 0, mais: 0, menos: 0 }, arquivos: [], passos: [{ n: 1, tipo: 'voce', alvo: '', em: agora - 60000 }], retrato: 'r0', ...x });
  F.pedido = (id, texto, x = {}) => ({ id, ferramenta: 'Bash', oque: 'rodar um comando', texto, motivo: '', perigo: '', sempre: true, em: Date.now(), ...x });
  F.arqs = (n, pre = 'src/') => Array.from({ length: n }, (_, i) => ({ arquivo: `${pre}pasta${i % 7}/Arquivo${i}.tsx`, mais: 3 + (i % 9), menos: i % 4, novo: i % 5 === 0 }));
  F.com = (l) => ({ arquivos: l, mudou: { arquivos: l.length, mais: 20, menos: 3 } });
  const de = (id) => F.lista.find((t) => t.id === id);
  // primeira abertura: o teste diz o que existe no computador (F.programas) e o que muda (F.programa); o clone anda por F.clonar
  const progs = new Set(), clones = new Set(), copia = (x) => JSON.parse(JSON.stringify(x));
  F.programa = (id, x) => { const p = F.programas.find((y) => y.id === id); Object.assign(p, x); if (x.rodando === null) delete p.rodando; for (const cb of progs) cb(copia(p)); return copia(p); };
  F.clonar = (x) => { F.clone = { ...F.clone, ...x }; for (const cb of clones) cb(copia(F.clone)); if (x.estado && x.estado !== 'indo') F.fimClone?.(copia(F.clone)); };
  let salvo = JSON.stringify({ state: { people: { EU: { name: 'Ana' } }, me: 'EU', owner: cfg.dono || 'EU', welcomed: true, spaces: cfg.spaces || [], boards: cfg.boards || {}, activity: [], settings: { provider: 'anthropic', models: { anthropic: 'x', openai: '', gemini: '' }, theme: cfg.tema || 'light' }, aiLog: [], chats: {}, chatHistory: {}, library: [], novelos: cfg.novelos || [], trabalhos: cfg.trabalhos || [], conta: { id: 'c1', criadaEm: agora } }, version: 2 });
  const guarda = (v) => { salvo = v; };
  window.trama = {
    desktop: true, platform: 'linux', win: parte(), state: { load: () => salvo, save: guarda, saveNow: guarda }, saveFile: () => Promise.resolve(''),
    ai: parte({ status: () => Promise.resolve({ anthropic: !cfg.semIA && !cfg.soConta, openai: false, gemini: false, encrypted: true }), chat: (r) => { F.reg('ai.chat', r.messages?.at(-1)?.text); return Promise.resolve({ text: 'ok', calls: [], note: '', raw: null, model: 'x', usage: {} }); }, models: () => Promise.resolve([]) }),
    backup: parte({ list: () => Promise.resolve([]) }), app: parte({ info: () => Promise.resolve({ version: '0.41.0', data: '/d', files: '/f', packaged: true, mcp: { command: '', args: [], env: {} } }) }),
    update: parte(), live: parte(),
    // a janela do navegador (0.46): F.abas é a lista, F.mudaAbas(l) faz o papel dela, e F.pedeSites() é a página inicial pedindo os sites dos espaços
    browser: parte({ abas: () => Promise.resolve(copia(F.abas ?? [])), onAbas: (cb) => { F.mudaAbas = (l) => cb(copia(F.abas = l)); return () => { F.mudaAbas = null; }; }, onPedeSites: (cb) => { F.pedeSites = cb; return () => { F.pedeSites = null; }; }, sites: (l) => F.reg('browser.sites', l),
      open: (...a) => { F.reg('browser.open', ...a); return Promise.resolve(); }, ir: (id) => { F.reg('browser.ir', id); return F.irFalha ? Promise.reject(new Error('A janela fechou')) : Promise.resolve(true); }, quadro: (...a) => { F.reg('browser.quadro', ...a); return Promise.resolve(1); } }), rec: parte(), accounts: parte({ status: () => Promise.resolve({}) }), agente: parte({ lista: () => Promise.resolve([]) }), nuvem: parte({ status: () => Promise.resolve({}) }), memoria: parte(),
    proj: parte({
      pick: () => Promise.resolve(F.pasta || '/p/novo'), list: () => Promise.resolve([]), git: () => Promise.resolve(null), search: () => Promise.resolve([]), symbols: () => Promise.resolve([]), points: () => Promise.resolve([]), run: () => Promise.resolve(null),
      scan: (r) => sai(200).then(() => ({ root: r, name: r.split('/').pop(), linhas: 12000, arquivos: 80, testes: 4, todos: 2, linguagens: [{ nome: 'TypeScript', linhas: 9000, cor: '#3178c6', arquivos: 60 }], pastas: [], areas: [], modulos: [], ligacoes: [] })),
      read: (r, f) => Promise.resolve({ texto: F.textos[f] ?? 'linha um\nlinha dois\nlinha tres\n', mtime: 1, tamanho: 10, ext: 'ts', linguagem: 'TypeScript', cor: '#3178c6', area: 'front' }),
      write: (r, f, t) => { F.reg('write', r, f, t); F.textos[f] = t; return Promise.resolve({ mtime: 2 }); },
      // as novidades do repositório (0.46). F.novidades[raiz]: o que o app sabe dele (sem nada, o selo não aparece). F.chegou(raiz, x): o app avisa que mudou.
      // F.aoOlhar(raiz) e F.aoAtualizar(raiz): o teste faz o papel do motor. F.novidadesErro, F.atualizarErro: a recusa.
      novidades: async (r, forca) => { F.reg('novidades', r, !!forca); await sai(forca ? F.demoraOlhar ?? 60 : 10); if (forca && F.novidadesErro) throw new Error(F.novidadesErro); if (forca) F.aoOlhar?.(r); return copia(F.novidades?.[r] ?? null); },
      atualizar: async (r, novo, gravar) => { F.reg('atualizar', r, novo, !!gravar); await sai(F.demoraAtualizar ?? 60); if (F.atualizarErro) throw new Error(F.atualizarErro); return copia(F.aoAtualizar?.(r) ?? { ok: true, arquivos: 1 }); },
      prepararJuncao: async (r, gravar) => { F.reg('prepararJuncao', r, !!gravar); await sai(60); if (F.atualizarErro) throw new Error(F.atualizarErro); return { ramo: 'refs/trama/novidades/b2' }; },
      onNovidades: (cb) => { F.chegou = (r, x) => { F.novidades[r] = { ...F.novidades[r], ...x }; cb({ root: r, ...copia(F.novidades[r]) }); }; return () => { F.chegou = null; }; },
    }),
    dbg: parte({ start: (...a) => { F.reg('dbg.start', ...a); return Promise.resolve({ id: 'd1' }); }, cmd: (...a) => { F.reg('dbg.cmd', ...a); return Promise.resolve(true); } }),
    dev: parte({ watch: () => Promise.resolve({ scan: { root: '', name: '', framework: '', frameworkLabel: '', mobile: false, files: 0, scripts: [], screens: [], apis: [], tables: [] }, git: null }) }),
    term: parte({ presets: () => Promise.resolve([{ id: 'shell', name: 'Terminal', installed: true }]), start: (id) => { F.reg('term.start', id); return Promise.resolve({ id, running: true, buffer: '', cwd: '/', preset: 'shell' }); }, attach: (id) => Promise.resolve({ id, running: true, buffer: Array.from({ length: 200 }, (_, i) => `linha ${i} do terminal`).join('\r\n'), cwd: '/', preset: 'claude' }), write: (id, d) => F.reg('term.write', id, d), resize: () => {}, stop: (id) => { F.reg('term.stop', id); return Promise.resolve(true); }, clear: () => Promise.resolve(true) }),
    sessoes: parte({ list: () => Promise.resolve([]), commits: () => Promise.resolve(null) }), dados: parte({ status: () => Promise.resolve({ meta: false, gads: false, clickup: false, csv: true }) }), sso: parte({ config: () => Promise.resolve(null) }), rede: parte({ status: () => Promise.resolve({ acessos: [] }) }), n8n: parte({ status: () => Promise.resolve({ connected: false, url: '' }) }), notion: parte({ status: () => Promise.resolve({ token: false, user: '', workspace: '' }) }), github: parte({ status: () => Promise.resolve({ cli: false, token: false, user: '' }) }),
    agents: parte({ status: () => sai(cfg.contaDemora ?? 0).then(() => [{ id: 'claude', name: 'Claude Code', installed: true, loggedIn: !cfg.semIA }, { id: 'codex', name: 'Codex', installed: true, loggedIn: !cfg.semIA }]), run: (r) => { F.reg('agents.run', r.agent, r.prompt); return Promise.resolve({ text: 'ok' }); }, mcpList: () => Promise.resolve([]), limites: () => Promise.resolve({}) }), mcp: parte(),
    ...(cfg.programas ? { preparo: {
      lista: async (f) => { F.reg('preparo.lista', !!f); await sai(20); return copia(F.programas); }, onMudou: (cb) => { progs.add(cb); return () => progs.delete(cb); },
      rodar: async (id, acao) => { F.reg('preparo.rodar', id, acao); await sai(20); return F.programa(id, { rodando: { acao, terminal: `preparo-${id}-1` } }); }, parar: async (id) => { F.reg('preparo.parar', id); F.programa(id, { rodando: null, fila: null }); }, site: async (id) => { F.reg('preparo.site', id); },
      // versão nova: quem está livre entra na fila, e o teste conta o resto por F.programa
      novidades: async () => { F.reg('preparo.novidades'); await sai(20); return copia(F.programas); },
      atualizar: async (ids) => { F.reg('preparo.atualizar', ids); await sai(20); for (const id of ids) { const p = F.programas.find((y) => y.id === id); if (p?.nova && !p.ocupado) F.programa(id, { fila: true, rodando: null }); } return copia(F.programas); },
    }, comecar: {
      onde: () => Promise.resolve({ pasta: '/casa/Projetos', curta: '~/Projetos' }), trocar: () => Promise.resolve({ pasta: '/casa/Obras', curta: '~/Obras' }),
      clonar: (u) => { F.reg('comecar.clonar', u); return new Promise((r) => { F.fimClone = r; F.clone = { nome: u.split('/').pop().replace('.git', ''), estado: 'indo', fase: 'ligando', pct: 0, comecou: Date.now() }; F.clonar({}); }); }, cancelar: async () => { F.reg('comecar.cancelar'); F.clonar({ estado: 'cancelado' }); return true; }, estado: () => Promise.resolve(F.clone ?? null),
      novo: async (n) => { F.reg('comecar.novo', n); await sai(60); if (F.negar) throw new Error('Já existe uma pasta com esse nome.'); return '/casa/Projetos/loja-da-ana'; }, solto: async () => { F.reg('comecar.solto'); return '/casa/Projetos/rascunhos'; },
      varios: () => Promise.resolve({ pasta: '~/Obras', repos: F.repos }), trazer: async (l) => { F.reg('comecar.trazer', l); await sai(40); return F.negar ? [] : l; }, conhecidos: async () => { await sai(F.atrasoConhecidos ?? 60); return F.conhecidos; }, onClone: (cb) => { clones.add(cb); return () => clones.delete(cb); },
    } } : {}),
    // a pergunta do processo principal (0.42.1): o teste faz o papel dele com F.pergunta({...}), que espera a resposta da tela
    pergunta: { onAbrir: (cb) => { F.abrirPergunta = cb; return () => { F.abrirPergunta = null; }; }, onFechar: (cb) => { F.fecharPergunta = cb; return () => { F.fecharPergunta = null; }; }, responder: (id, sim) => { F.reg('pergunta.resposta', id, sim); F.esperas[id]?.(sim); delete F.esperas[id]; } },
    frota: {
      lista: () => sai(5).then(() => JSON.parse(JSON.stringify(F.lista))), onMudou: (cb) => { F.cbs.add(cb); return () => F.cbs.delete(cb); },
      projeto: async (r) => { await sai(F.atrasoProjeto[r] ?? 40); if (F.projetos[r] === null) throw new Error('Esta pasta não existe mais.'); return { root: r, nome: r.split('/').pop(), ramo: 'main', semGravar: 0, pronto: true, ...(F.projetos[r] || {}) }; },
      preparar: async (r) => { F.reg('preparar', r); F.projetos[r] = { pronto: true }; return { root: r, nome: r.split('/').pop(), ramo: 'main', semGravar: 0, pronto: true }; },
      criar: async (p) => { F.reg('criar', p); await sai(80); const t = F.tarefa('n' + F.lista.length, { titulo: p.pedido.split('\n')[0], pedido: p.pedido, agente: p.agente, root: p.root, raiz: p.root, projeto: p.root.split('/').pop(), criada: Date.now(), atividade: 'abrindo', desde: Date.now() }); F.lista.push(t); setTimeout(F.emitir, 60); return t; },
      passar: async (id, agente, texto) => { F.reg('passar', id, agente, texto); await sai(80); const t = de(id); t.jaFez = [...new Set([...(t.jaFez ?? []), t.agente])].filter((x) => x !== agente); Object.assign(t, { agente, viva: true, atividade: 'trabalhando', desde: Date.now(), ultimoSinal: Date.now() }); for (const k of ['limite', 'falha', 'naTela', 'resposta', 'interrompida']) delete t[k]; setTimeout(F.emitir, 60); return t; },
      // F.mandarErro: o motor recusa. F.aoMandar(t, texto): o teste faz o papel do motor (a fala entra na conversa e o agente volta a trabalhar)
      mandar: async (id, texto) => { F.reg('mandar', id, texto); await sai(F.mandarMs ?? 80); if (F.mandarErro) throw new Error(F.mandarErro); F.aoMandar?.(de(id), texto); return de(id); }, continuar: async (id) => { F.reg('continuar', id); await sai(80); return de(id); }, parar: async (id) => { F.reg('parar', id); await sai(80); return de(id); },
      responder: async (id, pedido, r) => { const t = de(id); F.reg('responder', id, pedido, r); await sai(30); if (!t || t.permissao?.id !== pedido) throw new Error('Este pedido já foi respondido.'); delete t.permissao; t.atividade = 'trabalhando'; t.ultimoSinal = Date.now(); t.desde = Date.now(); setTimeout(F.emitir, F.emitirMs ?? 60); },
      conversa: async (id) => { await sai(20); const t = de(id); return F.conversas?.[id] ?? [{ em: t.criada, de: 'voce', texto: t.pedido }, ...(t.resposta ? [{ em: t.desde, de: 'agente', quem: t.agente, texto: t.resposta, passos: [], fim: 'terminou' }] : [])]; },
      liberados: async (r) => { await sai(10); return F.liberados?.[r] ?? []; }, tirarLiberado: async (r, c) => { F.reg('tirarLiberado', r, c); F.liberados[r] = F.liberados[r].filter((x) => x !== c); return F.liberados[r]; },
      // conserto automático (0.45). F.conserto[raiz]: { ligado, aceito, passos }. F.recusa: a pessoa diz não na pergunta. F.aoConferir(t): o teste faz o papel do motor.
      // A leitura é uma foto da hora em que foi pedida, e pode demorar a chegar (F.demoraConferencia). F.demoraLigar: a pergunta aberta. F.aoLigar(c): o projeto mudou antes do sim.
      conferencia: async (r) => { F.reg('conferencia', r); const c = copia(F.conserto?.[r] ?? { ligado: false, aceito: false, passos: [] }); await sai(F.demoraConferencia ?? 10); return c; },
      ligarConserto: async (r, ligado, cmds) => { F.reg('ligarConserto', r, ligado, cmds ?? null); await sai(F.demoraLigar ?? 60); const c = F.conserto[r]; F.aoLigar?.(c); if (F.consertoErro) throw new Error(F.consertoErro); if (ligado && F.recusa) return copia(c); c.ligado = ligado; if (ligado) c.aceito = true; if (cmds) for (const p of c.passos) p.ligado = cmds.includes(p.cmd); return copia(c); },
      conferir: async (id) => { F.reg('conferir', id); await sai(60); if (F.consertoErro) throw new Error(F.consertoErro); if (F.recusa) return false; F.aoConferir?.(de(id)); setTimeout(F.emitir, 30); return true; },
      consertar: async (id) => { F.reg('consertar', id); await sai(60); if (F.consertoErro) throw new Error(F.consertoErro); F.aoConsertar?.(de(id)); setTimeout(F.emitir, 30); },
      arquivos: async (id) => { await sai(20); return de(id)?.arquivos ?? []; }, retrato: () => Promise.resolve('r'),
      diff: async (id, a) => { await sai(20); const d = F.diffs[a]; if (d?.erro) throw new Error(d.erro); return d ?? '@@ -1,2 +1,3 @@\n um\n-dois\n+dois novo\n+tres\n'; },
      juntar: async (id) => { F.reg('juntar', id); await sai(300); const t = de(id); t.juntada = { em: Date.now(), commit: 'abc' }; t.viva = false; t.atividade = 'parado'; setTimeout(F.emitir, 60); return { ok: true }; },
      acertar: async (id) => { F.reg('acertar', id); return de(id); }, descartar: async (id) => { F.reg('descartar', id); if (F.perguntaAoDescartar && !(await F.pergunta({ titulo: `Descartar “${de(id)?.titulo}”?`, detalhe: 'A cópia desta tarefa é apagada. O projeto não muda. Não dá para desfazer.', botao: 'Descartar', perigo: true, icone: 'trash' }))) return false; F.lista = F.lista.filter((t) => t.id !== id); setTimeout(F.emitir, 60); return true; }, pasta: () => Promise.resolve(''),
    },
  };
  if (cfg.programas) F.programas = cfg.programas;
  (0, eval)('(' + cfg.montar + ')')(F, cfg);
}

/** Um espaço "Loja nova" com um card da Frota ligado a uma nota. */
const espaco = () => ({
  spaces: [{ id: 'e1', name: 'Loja nova', kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 }],
  boards: { e1: { nodes: [
    { id: 'nota1', type: 'note', position: { x: 60, y: 120 }, width: 240, height: 110, data: { text: 'Lançar a loja nova', color: 'amarelo' } },
    { id: 'nota2', type: 'note', position: { x: 60, y: 380 }, width: 240, height: 110, data: { text: 'Outra nota', color: 'azul' } },
    { id: 'frota1', type: 'dev', position: { x: 460, y: 60 }, width: 360, height: 560, data: { kind: 'frota', title: 'Frota' } },
  ], edges: [{ id: 'l1', source: 'nota1', sourceHandle: 'r', target: 'frota1', targetHandle: 'l', type: 'flow', data: {} }], viewport: { x: 20, y: 20, zoom: 1 } } },
});

/**
 * Abre uma aba com a ponte. `onde`: 'quadro', 'workspace', 'espaco' (o card dentro de um espaço) ou um endereço.
 * Sem `montar`, abre a demonstração do site, sem ponte nenhuma.
 */
async function abrirTela(nav, { montar, onde = 'quadro', w = 1440, h = 900, cfg = {}, ls = {}, ...ctx } = {}) {
  const base = process.env.BASE || 'http://localhost:4173', c = await nav.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', ...ctx }), p = await c.newPage(), erros = [];
  p.setDefaultTimeout(20_000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await p.addInitScript((x) => { for (const [k, v] of Object.entries(x)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, { 'trama.frota.modo': onde === 'workspace' || /dentro=/.test(onde) ? 'workspace' : 'quadro', 'trama-preparo': '{"v":1,"visto":true}', ...ls });
  if (montar) await p.addInitScript(ponte, { montar: String(montar), ...(onde === 'espaco' ? espaco() : {}), ...cfg });
  await p.goto(base + '/'); await p.locator('.sb-item').first().waitFor(); await espera(500); await p.keyboard.press('Escape');
  if (onde === 'espaco') { await p.getByText('Loja nova').first().click(); await p.locator('.fc').waitFor(); await espera(900); }
  else if (/^\//.test(onde)) { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, onde); await espera(1800); }
  else { await p.locator('.sb-item', { hasText: 'Frota' }).click(); await p.locator(onde === 'workspace' ? '.react-flow__node' : '.fr-quadro, .fr-vazio').first().waitFor(); await espera(onde === 'workspace' ? 2200 : 500); }
  return { p, erros, fecha: () => c.close(), chamadas: (nome) => p.evaluate((n) => window.__f.chamadas.filter((x) => x.nome === n).map((x) => x.a), nome), muda: (f, x) => p.evaluate(([t, y]) => { (0, eval)('(' + t + ')')(window.__f, y); window.__f.emitir(); }, [String(f), x]) };
}
/** Quanto do quadrinho do ícone se destaca do fundo (contraste de `minimo` para 1 ou mais: a cor da marca sobre o fundo neutro), medido na foto da tela. */
async function visivel(p, alvo, minimo = 2.6) {
  const foto = (await alvo.screenshot({ animations: 'disabled' })).toString('base64');
  return p.evaluate(async ([b64, minimo]) => {
    const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d');
    x.drawImage(im, 0, 0); const { data: d } = x.getImageData(0, 0, im.width, im.height);
    const lum = (i) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]); };
    // o fundo é o tom mais comum da borda da foto
    const conta = {}, borda = []; for (let i = 0; i < im.width; i++) borda.push(i * 4, ((im.height - 1) * im.width + i) * 4);
    for (const i of borda) { const k = `${d[i]},${d[i + 1]},${d[i + 2]}`; conta[k] = conta[k] || { n: 0, i }; conta[k].n++; }
    const fundo = lum(Object.values(conta).sort((a, b) => b.n - a.n)[0].i); let bons = 0;
    for (let i = 0; i < d.length; i += 4) { const l = lum(i), r = (Math.max(l, fundo) + 0.05) / (Math.min(l, fundo) + 0.05); if (r >= minimo) bons++; }
    return bons / (d.length / 4);
  }, [foto, minimo]);
}
/**
 * Logos fora do lugar: o ponto de apoio das animações (transform-origin) também desloca quem tem `transform` no desenho.
 * Compara cada traço com e sem esse apoio; parado, tem de dar no mesmo. Devolve os que andam mais de 2% do tamanho.
 */
const tortos = (p, sel = '[data-ferramenta], [data-agente]') => p.evaluate((sel) => {
  const l = [...document.querySelectorAll(sel)].filter((s) => s.getBoundingClientRect().width > 4), larg = l.map((s) => s.getBoundingClientRect().width); // na página, e não na moldura: dentro de outro svg ela anda junto com o desenho
  const mede = () => l.map((s) => [...s.querySelectorAll('path,rect,circle,ellipse,polygon')].filter((e) => !e.closest('defs')).map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top]; }));
  const com = mede(), t = document.createElement('style'); t.textContent = '[data-ferramenta] *, [data-agente] * { transform-box: view-box !important; transform-origin: 0 0 !important; animation: none !important; }'; document.head.append(t); const sem = mede(); t.remove();
  return [...new Set(l.filter((_, i) => com[i].some((a, k) => Math.hypot(a[0] - sem[i][k][0], a[1] - sem[i][k][1]) > larg[i] * 0.02)).map((s) => s.getAttribute('data-ferramenta') ?? s.getAttribute('data-agente')))];
}, sel);

/**
 * As perguntas do trama aparecem na tela desde a 0.42.1 (antes, caixa do navegador). Responde como o teste respondia
 * a caixa: guarda o título em `falas` e clica no botão que `sim()` mandar. Devolve `passou()`, que espera a pergunta
 * aberta sair da tela (sem pergunta nenhuma, volta logo).
 */
async function perguntasDaTela(p, falas, sim) {
  await p.exposeFunction('__perguntaDoTeste', (t) => { falas.push(t); return !!sim(); });
  await p.evaluate(() => {
    const ver = () => {
      const d = document.querySelector('dialog.pg[open]:not([data-teste])'); if (!d) return; d.dataset.teste = '1';
      // os primeiros 200 ms da pergunta não contam: clica depois disso, e de novo se ela ainda estiver lá
      void window.__perguntaDoTeste(d.querySelector('h2')?.textContent ?? '').then((s) => { const clicar = () => { if (!d.isConnected) return; d.querySelector(s ? '.pg-sim' : '.pg-nao')?.click(); setTimeout(clicar, 150); }; setTimeout(clicar, 260); });
    };
    new MutationObserver(ver).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] }); ver();
  });
  return async () => { await espera(200); await p.locator('dialog.pg').waitFor({ state: 'detached' }); await espera(150); };
}
module.exports = { tortos, chromium, espera, abrirTela, visivel, perguntasDaTela };
