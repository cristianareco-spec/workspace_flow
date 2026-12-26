// As novidades do repositório (0.46), na tela: o selo na linha do projeto, a janelinha com as telas que mudam, atualizar com um clique, pedir a um
// agente quando os dois lados mexeram no mesmo lugar, o selo pequeno no editor de telas e o aviso no sino. O caso `web` roda na versão web; os
// outros, com uma ponte de mentira no lugar do Electron. O motor de verdade tem teste próprio (novidades-motor-0.46.cjs).
// Uso: npm run build && npx vite preview --port 4173 & node tests/novidades-tela-0.46.mjs [caso|todos] [pasta das fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const exige = createRequire(import.meta.url), { chromium, espera, abrirTela } = exige('./apoio/ponte-tela.cjs'), LOJA = exige('../src/data/porDentroExemplo.json');
let n = 0; const erros = [], ok = (c, m) => { n++; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)?.slice(0, 300)}`);
const qual = process.argv[2] ?? 'todos', pasta = process.argv[3] ?? ''; if (pasta) fs.mkdirSync(pasta, { recursive: true });
const nav = await chromium.launch(), junto = (s) => (s ?? '').replace(/\s+/g, ' ').trim(), MIN = 60_000;
const ate = async (f, m, ms = 7000) => { const fim = Date.now() + ms; let v; while (Date.now() < fim) { v = await f().catch(() => undefined); if (v) { n++; return v; } await espera(50); } ok(false, `${m} (esperei ${ms / 1000} s)`); return v; };

/** O que o app diz de um repositório com duas versões novas. */
const EST = (x = {}) => ({ tem: true, lugar: 'github.com/ana/loja', github: 'ana/loja', ramo: 'main', la: 'main', aqui: 'a1', novo: 'b2', quando: Date.now() - 2 * MIN, olhando: false, quantas: 2, minhas: 0, total: 3, bibliotecas: [], mexidos: [], soltos: 0, conflito: [], jeito: 'reto',
  commits: [{ sha: 'b2', autor: 'Bia', quando: Date.now() - 14 * MIN, titulo: 'Busca na lista de clientes' }, { sha: 'b1', autor: 'Rafa', quando: Date.now() - 95 * MIN, titulo: 'Botão de pagar maior' }], arquivos: [{ f: 'src/clientes/Lista.tsx', st: 'M' }, { f: 'src/checkout/Checkout.tsx', st: 'M' }, { f: 'src/telas/Trocas.tsx', st: 'A' }], ...x });
const EM_DIA = { quantas: 0, commits: [], arquivos: [], total: 0, jeito: 'em-dia' };
/** A Frota com um projeto lido de verdade, e o repositório dele no estado que o caso pede. */
const comRepo = (F, cfg) => {
  const agora = Date.now(), P = window.trama.proj, sai = (ms) => new Promise((r) => setTimeout(r, ms)); F.novidades = { '/p/loja': cfg.est }; F.mexeu = new Set();
  P.sistema = async (r) => { F.reg('sistema', r); await sai(50); return JSON.parse(JSON.stringify({ ...cfg.loja.projeto, ms: 40, quando: Date.now(), git: { ramo: 'main', base: null, commits: [] }, mudou: null })); };
  const scan = P.scan; P.scan = async (r) => ({ ...(await scan(r)), screens: [], apis: [], tables: [] }); P.vigiar = async () => true; P.onMexeu = (cb) => { F.mexeu.add(cb); return () => F.mexeu.delete(cb); };
  if (cfg.gh) window.trama.github = { status: async () => ({ cli: false, token: true, user: 'ana' }), prs: async (d, r) => { F.reg('prs', d, r); return { repo: `${d}/${r}`, at: Date.now(), prs: cfg.gh }; }, files: async () => [], runs: async () => [], branches: async () => [] };
  Object.assign(window.trama.term, { attach: async (id) => ({ id, running: false, buffer: '', cwd: '/', preset: 'shell' }), start: async (id, o) => { F.reg('term.start', o.cwd, o.preset, o.usar ?? null); return { id, running: true, buffer: '', cwd: o.cwd, preset: o.preset }; } });
  F.conhecidos = [{ root: '/p/loja', nome: 'loja' }];
  F.lista = [F.tarefa('a', { titulo: 'Pagamento por Pix', criada: agora - 100_000, atividade: 'parado', resposta: 'Pronto.', ...F.com([{ arquivo: 'src/checkout/Pix.tsx', mais: 84, menos: 0, novo: true }]) }), ...(cfg.vinda ? [F.tarefa('v', { titulo: 'Junte as novidades', vinda: 'refs/trama/novidades/b2', ...cfg.vinda })] : [])];
};
const abrir = async (nome, { est, vinda, gh, tema, ...o } = {}) => {
  const x = await abrirTela(nav, { onde: '/frota?dentro=p:/p/loja&ver=mapa', w: 1440, h: 900, reducedMotion: 'reduce', ...(est !== undefined && { montar: comRepo }), ...o, cfg: { loja: LOJA, est, vinda, gh, tema: tema ?? process.env.TEMA } }), { p } = x;
  const selo = p.locator('.tt-topo .nvd'), jan = p.locator('.nvd-pop');
  // numa janela comum a linha é apertada, e o selo mostra o ícone e o número: o texto inteiro está no nome dele, para quem ouve a tela
  const diz = async () => /^Repositório: (.*?)\. /.exec((await selo.getAttribute('aria-label')) ?? '')?.[1];
  return { ...x, selo, jan, diz, abre: async () => { await selo.click(); await jan.waitFor(); }, bt: (t) => jan.getByRole('button', { name: t }), muda: (f, a) => p.evaluate(f, a), chamou: x.chamadas,
    foto: async (f) => { if (pasta) { await espera(250); await p.screenshot({ path: `${pasta}/${nome}-${f}.png` }); } }, fecha: async () => { erros.push(...x.erros.map((e) => `${nome}: ${e}`)); await x.fecha(); } };
};

const CASOS = {
  /** A versão web: o projeto de exemplo tem novidades, e atualizar mostra como fica. */
  async web() {
    const { diz, jan, abre, bt, foto, fecha } = await abrir('web', { onde: '/frota?dentro=p:exemplo&ver=mapa' });
    igual(await diz(), '3 novidades', 'o selo na linha do projeto'); await foto('selo'); await abre(); const t = junto(await jan.innerText());
    ok(/^site Ramo main, olhado há 1 min/.test(t) && /Telas que mudam/.test(t) && /Trocas nova/.test(t) && /Relatório de vendas por dia/.test(t) && /3 versões novas, 6 arquivos mudam/.test(t), `a janelinha: ${t}`);
    ok(await jan.locator('.nvd-telas li').count() >= 4 && !(await bt('Ver no GitHub').count()), 'as telas que mudam, e nada de abrir um site que não existe'); await foto('aberta');
    await bt('Atualizar o projeto').click(); await ate(async () => await diz() === 'Atualizando…', 'diz que está atualizando'); await jan.getByText('Atualizado. 6 arquivos mudaram.').waitFor(); igual(await diz(), 'Em dia', 'e o selo sossega'); await foto('depois'); await fecha();
  },

  /** Do aviso ao projeto atualizado: o clique leva a versão que a pessoa viu, e o mapa é lido de novo. */
  async atualiza() {
    const x = await abrir('atualiza', { est: EST({ bibliotecas: ['package.json'] }) }), { p, selo, diz, jan, abre, bt, foto, fecha, chamou, muda } = x;
    igual(await diz(), '2 novidades', 'o selo'); ok(/2 versões novas em ana\/loja, ramo main/.test(await selo.getAttribute('title')), 'a dica diz de onde'); await abre(); await foto('aberta');
    const t = junto(await jan.innerText()); ok(/^loja Ramo main, olhado há 2 min/.test(t) && /As bibliotecas também/.test(t) && /Busca na lista de clientes Bia, há 14 min/.test(t), `diz quando olhou, quem fez e que as bibliotecas mudam: ${t}`);
    await muda(() => { const F = window.__f; F.demoraAtualizar = 400; F.aoAtualizar = (r) => { F.chegou(r, { quantas: 0, commits: [], arquivos: [], total: 0, jeito: 'em-dia', aqui: 'b2' }); return { ok: true, arquivos: 3, instalar: 'npm install' }; }; }); const lidas = (await chamou('sistema')).length;
    await bt('Atualizar o projeto').dblclick(); await ate(async () => await diz() === 'Atualizando…', 'diz que está atualizando'); await foto('atualizando'); await jan.getByText('Atualizado. 3 arquivos mudaram.').waitFor();
    igual(await chamou('atualizar'), [['/p/loja', 'b2', false]], 'um pedido só, com a versão que a pessoa viu'); await ate(async () => (await chamou('sistema')).length > lidas, 'o mapa e as telas são lidos de novo'); igual(await diz(), 'Em dia', 'o selo sossega'); await foto('depois');
    await bt('Instalar as bibliotecas').click(); await jan.waitFor({ state: 'detached' }); await ate(async () => (await chamou('term.start')).length === 1, 'abre o terminal'); igual(await chamou('term.start'), [['/p/loja', 'shell', 'bibliotecas']], 'na pasta do projeto, já instalando'); ok(await p.locator('.jn', { hasText: /loja/ }).count() > 0, 'numa janela com o nome do projeto'); await fecha();
  },

  /** O que não deu certo fica escrito na janelinha, e dá para tentar de novo. */
  async falha() {
    const { jan, abre, bt, diz, foto, fecha, muda, chamou } = await abrir('falha', { est: EST() }); await abre(); await muda(() => { window.__f.atualizarErro = 'Você mexeu em Lista.tsx agora há pouco. Olhe de novo.'; }); await bt('Atualizar o projeto').click();
    await jan.getByRole('alert').getByText(/Você mexeu em Lista\.tsx/).waitFor(); igual(await diz(), '2 novidades', 'nada mudou'); await foto('recusou'); await muda(() => { const F = window.__f; F.atualizarErro = ''; F.aoOlhar = (r) => { F.novidades[r].quando = Date.now(); }; F.demoraOlhar = 300; });
    await bt('Olhar agora').click(); await ate(async () => await bt('Olhando…').count() === 1, 'diz que está olhando'); await ate(async () => !(await jan.getByRole('alert').count()), 'a recusa sai'); await bt('Olhar agora').waitFor(); ok(/olhado agora/.test(await jan.innerText()), 'e diz que olhou agora'); igual((await chamou('novidades')).filter((a) => a[1]).length, 1, 'um pedido só'); await fecha();
  },

  /** Os dois lados mexeram no mesmo lugar: quem junta é um agente, na cópia dele. */
  async agente() {
    const x = await abrir('agente', { est: EST({ jeito: 'conflito', conflito: ['src/checkout/Checkout.tsx'], mexidos: ['src/checkout/Checkout.tsx'], minhas: 1 }) }), { p, jan, abre, bt, foto, fecha, chamou, diz, muda } = x; await abre();
    const t = junto(await jan.innerText()); ok(/Você e o repositório mexeram no mesmo lugar em Checkout\.tsx\. Um agente junta os dois numa cópia, e você aprova no fim\. Antes, o trama grava o que você mudou\./.test(t), `diz o que aconteceu e o que vai fazer: ${t}`); await foto('aberta');
    await bt('Gravar e pedir a um agente').click(); const nova = p.locator('.fr-nova'); await nova.waitFor(); igual(await chamou('prepararJuncao'), [['/p/loja', true]], 'grava o que é da pessoa antes'); igual(await jan.count(), 0, 'a janelinha dá lugar à tarefa');
    ok(/^Junte as novidades de ana\/loja/.test(await nova.getByLabel('O que você quer?').inputValue()), 'com o pedido escrito'); await nova.getByText(/A cópia já começa com as novidades/).waitFor(); await foto('tarefa');
    await nova.getByRole('button', { name: 'Começar' }).click(); await nova.waitFor({ state: 'detached' }); const c = await chamou('criar'); ok(c.length === 1 && c[0][0].juntar === 'refs/trama/novidades/b2' && c[0][0].root === '/p/loja', `a tarefa nasce com a versão que chegou: ${JSON.stringify(c)}`);
    // enquanto ele junta, o selo leva à tarefa
    await muda(() => { const F = window.__f; Object.assign(F.lista.at(-1), { vinda: 'refs/trama/novidades/b2', atividade: 'trabalhando' }); F.emitir(); }); await p.evaluate(() => { history.pushState({}, '', '/frota?dentro=p:/p/loja&ver=mapa'); dispatchEvent(new PopStateEvent('popstate')); }); await ate(async () => await diz() === 'Juntando…', 'o selo diz que um agente junta'); await fecha();
  },
  async juntando() {
    const { p, jan, abre, bt, foto, fecha, diz, muda } = await abrir('juntando', { est: EST({ jeito: 'conflito', conflito: ['src/checkout/Checkout.tsx'] }), vinda: { atividade: 'trabalhando' } }); igual(await diz(), 'Juntando…', 'o selo'); await abre(); ok(/O projeto só muda quando você aprovar/.test(await jan.innerText()), 'diz que o projeto não muda sozinho'); await foto('aberta');
    await muda(() => { const F = window.__f; F.lista.at(-1).atividade = 'parado'; F.emitir(); }); await ate(async () => await diz() === 'Pronto para juntar', 'terminou'); await bt('Ver e aprovar').click(); await jan.waitFor({ state: 'detached' }); await ate(async () => (await p.evaluate(() => new URLSearchParams(location.search).get('dentro'))) === 't:v', 'e leva à tarefa'); await fecha();
  },

  /** Cada situação diz uma coisa só, com o botão certo. */
  async situacoes() {
    const l = [
      ['em-dia', EST(EM_DIA), 'Em dia', /Nada novo por lá\. O projeto está na última versão\./, null],
      ['minhas', EST({ ...EM_DIA, minhas: 2 }), 'Em dia', /2 versões suas ainda não foram enviadas/, null],
      ['junta', EST({ jeito: 'junta', minhas: 1, soltos: 1 }), '2 novidades', /Você tem 1 versão sua que não foi enviada\. O trama junta com as de lá\. 1 arquivo que você mexeu continua como está\./, 'Atualizar o projeto'],
      ['gravar', EST({ jeito: 'reto', mexidos: ['src/clientes/Lista.tsx'] }), '2 novidades', /Você também mexeu em Lista\.tsx\. O trama grava o que é seu e junta os dois\./, 'Gravar o meu e atualizar'],
      ['fechado', EST({ ...EM_DIA, quando: 0, novo: '', fechado: true, erro: 'O repositório pede para entrar.' }), 'Sem acesso', /O repositório pede para entrar\./, 'Entrar e olhar'],
      ['sem-rede', EST({ ...EM_DIA, quando: 0, novo: '', semRede: true, erro: 'Sem internet.' }), 'Não olhou', /Sem internet\./, 'Olhar de novo'],
      ['so-aqui', EST({ ...EM_DIA, novo: '', sumiu: true, ramo: 'minha-ideia' }), 'Só aqui', /O ramo minha-ideia só existe neste computador/, null],
    ];
    const { p, selo, diz, jan, abre, bt, foto, fecha, muda } = await abrir('situacoes', { est: EST(EM_DIA) });
    for (const [nome, est, texto, fala, botao] of l) {
      await muda((e) => { window.__f.novidades['/p/loja'] = {}; window.__f.chegou('/p/loja', e); }, est); await ate(async () => await diz() === texto, `${nome}: o selo diz "${texto}"`); await abre(); const t = junto(await jan.innerText()); ok(fala.test(t), `${nome}: ${t}`);
      const cola = await jan.evaluate((e) => [...e.children].slice(1).filter((x, i) => x.getBoundingClientRect().top - e.children[i].getBoundingClientRect().bottom < (x.classList.contains('nvd-acoes') ? 2 : 12)).map((x) => x.className || x.tagName)); igual(cola, [], `${nome}: nada colado no que vem acima`);
      igual(await jan.locator('.nvd-faz').allInnerTexts().then((x) => x.map(junto)), botao ? [botao] : [], `${nome}: o botão`); if (botao) ok(await bt(botao).isEnabled(), `${nome}: dá para clicar`); await foto(nome); await p.keyboard.press('Escape'); await jan.waitFor({ state: 'detached' });
    }
    await muda(() => { window.__f.novidades['/p/loja'] = {}; window.__f.chegou('/p/loja', { tem: false }); }); await ate(async () => !(await selo.count()), 'projeto sem repositório: nenhum selo'); await fecha();
  },

  /** Os pull requests abertos, quando o GitHub está conectado. */
  async pedidos() {
    const pr = (number, title, checks, state = 'open') => ({ number, title, author: 'rafa', url: `https://github.com/ana/loja/pull/${number}`, state, updated: new Date(Date.now() - 40 * MIN).toISOString(), head: 'x', base: 'main', checks });
    const { jan, abre, foto, fecha, chamou } = await abrir('pedidos', { est: EST(EM_DIA), gh: [pr(12, 'Cupom de desconto', { total: 3, ok: 3, fail: 0, pend: 0 }), pr(11, 'Entrada com conta da empresa', { total: 3, ok: 1, fail: 2, pend: 0 }), pr(9, 'Já entrou', { total: 1, ok: 1, fail: 0, pend: 0 }, 'merged')] });
    await abre(); await jan.getByText('Pull requests abertos').waitFor(); igual(await jan.locator('.nvd-prs li').count(), 2, 'só os abertos'); ok(/Cupom de desconto #12, rafa, há 40 min\. Conferido\./.test(junto(await jan.locator('.nvd-prs').innerText())) && /A conferência falhou/.test(await jan.innerText()), 'com quem fez e a conferência'); igual(await chamou('prs'), [['ana', 'loja']], 'um pedido só ao GitHub'); await foto('aberta'); await fecha();
  },

  /** Só com o teclado, e fechando de todos os jeitos. */
  async teclado() {
    const { p, selo, jan, fecha } = await abrir('teclado', { est: EST() }), foco = () => p.evaluate(() => { const e = document.activeElement; return e?.className?.toString() + '|' + (e?.textContent ?? '').trim().slice(0, 40); });
    await selo.focus(); await p.keyboard.press('Enter'); await jan.waitFor(); ok(/nvd-pop/.test(await foco()), `o foco entra na janelinha: ${await foco()}`); igual(await selo.getAttribute('aria-expanded'), 'true', 'e o botão diz que está aberta');
    await p.keyboard.press('Tab'); ok(/Olhar agora/.test(await foco()), `primeiro, olhar: ${await foco()}`); await p.keyboard.press('Tab'); ok(/Atualizar o projeto/.test(await foco()), `depois, atualizar: ${await foco()}`);
    await p.keyboard.press('Escape'); await jan.waitFor({ state: 'detached' }); ok(/^float nvd/.test(await foco()), `Esc fecha e volta para o botão: ${await foco()}`); igual(await p.evaluate(() => new URLSearchParams(location.search).get('dentro')), 'p:/p/loja', 'e o projeto continua aberto');
    await selo.click(); await jan.waitFor(); await selo.click(); await jan.waitFor({ state: 'detached' }); ok(true, 'o botão fecha'); await selo.click(); await jan.waitFor(); await p.mouse.click(700, 700); await jan.waitFor({ state: 'detached' }); ok(true, 'tocar fora fecha'); await fecha();
  },

  /** A janelinha cabe inteira na janela, com muita coisa dentro e em qualquer largura; e a linha do projeto não quebra nem corta nada. */
  async larguras() {
    const muitos = EST({ quantas: 128, total: 390, commits: Array.from({ length: 40 }, (_, i) => ({ sha: `c${i}`, autor: 'Ana Beatriz de Albuquerque', quando: Date.now() - i * 60 * MIN, titulo: `Mudança número ${i} com um título bem comprido, que não cabe numa linha só da janelinha` })) });
    for (const [w, h] of [[1920, 1000], [1440, 900], [1280, 720], [1100, 720], [1024, 640], [900, 640], [760, 640]]) {
      const { p, selo, jan, abre, foto, fecha } = await abrir(`larguras-${w}`, { est: muitos, w, h }); await foto('linha'); igual(junto(await selo.innerText()), w >= 1600 ? '128 novidades' : '99+', `${w}: o que o selo mostra`);
      const l = await p.evaluate(() => { const t = document.querySelector('.tt-topo'), c = t.closest('.fr-livre, .fr-area').getBoundingClientRect(), b = [...t.children].filter((e) => !e.classList.contains('grow')).map((e) => { const r = e.getBoundingClientRect(); return { n: e.className.toString().slice(0, 40), x: r.left, d: r.right, y: r.top, f: r.bottom, corta: e.scrollWidth > e.clientWidth + 1 && !e.matches('.tt-onde, .tt-busca') }; }).filter((r) => r.d > r.x); return { c: { x: c.left, d: c.right }, b }; });
      const nome = await p.locator('.tt-onde > b').evaluate((e) => { const a = e.getBoundingClientRect(), b = e.closest('.tt-onde').getBoundingClientRect(); return a.width >= Math.min(e.scrollWidth, 38) - 1 && a.right <= b.right + 1; }); ok(nome, `${w}: o nome do projeto continua à vista`);
      const bate = l.b.flatMap((a, i) => l.b.slice(i + 1).filter((b) => a.x < b.d - 1 && b.x < a.d - 1 && a.y < b.f - 1 && b.y < a.f - 1).map((b) => `${a.n} em cima de ${b.n}`)), fora = l.b.filter((r) => r.x < l.c.x - 1 || r.d > l.c.d + 1).map((r) => r.n), corta = l.b.filter((r) => r.corta).map((r) => r.n);
      igual([bate, fora, corta], [[], [], []], `${w}: a linha do projeto, sem um em cima do outro, sem sair da tela e sem cortar`);
      await abre(); await espera(300); const j = await jan.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, d: r.right, f: r.bottom, w: innerWidth, h: innerHeight, lado: e.scrollWidth - e.clientWidth }; }); ok(j.x >= 0 && j.y >= 0 && j.d <= j.w && j.f <= j.h && j.lado <= 0, `${w}: a janelinha cabe: ${JSON.stringify(j)}`); ok(await selo.isVisible(), `${w}: o selo à vista`);
      const acha = await jan.getByRole('button', { name: 'Atualizar o projeto' }).evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.bottom <= innerHeight - 12 && (t === e || e.contains(t)); }); ok(acha, `${w}: o botão de atualizar está à vista sem rolar`); await foto('aberta'); await fecha();
    }
    for (const [w, nome] of [[1920, 'loja'], [1600, 'loja'], [1600, 'painel-de-vendas'], [1440, 'loja'], [1440, 'painel-de-vendas'], [1366, 'loja'], [1280, 'loja']]) { // tudo na mesma linha: abas, selo, proposta da IA, escolha do código e busca. O nome do projeto continua inteiro
      const { p, foto, fecha } = await abrir(`larguras-cheia-${w}-${nome}`, { onde: '/frota?dentro=p:exemplo&ver=telas', w, h: 900 }); await p.locator('.tt-topo > .tt-ir').waitFor(); await p.locator('.tt-topo > .tt-lente').waitFor(); await p.locator('.tt-onde > b').evaluate((e, n) => { e.textContent = n; }, nome); await espera(200); await foto('linha');
      const m = await p.evaluate(() => { const t = document.querySelector('.tt-topo'), b = [...t.children].filter((e) => !e.classList.contains('grow')).map((e) => { const r = e.getBoundingClientRect(); return [e.className.toString().slice(0, 20), Math.round(r.left), Math.round(r.right)]; }).sort((x, y) => x[1] - y[1]), e = document.querySelector('.tt-onde > b'), o = e.closest('.tt-onde').getBoundingClientRect(); return { bate: b.filter((r, k) => k && r[1] < b[k - 1][2] - 1), nome: e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= o.right + 1, sai: b.at(-1)[2] > t.getBoundingClientRect().right + 1, b }; });
      igual([m.bate, m.nome, m.sai], [[], true, false], `${w}, linha cheia, projeto "${nome}": o nome inteiro e nada em cima de nada ${JSON.stringify(m.b)}`); await fecha(); }
    { // sem cópia de agente não há o que escolher na linha, e sobra lugar: numa tela de notebook o selo diz por extenso
      const { p, selo, foto, fecha, muda } = await abrir('larguras-telas', { onde: '/frota?dentro=p:/p/loja&ver=telas', est: muitos, w: 1440, h: 900 }); await muda(() => { const F = window.__f; F.lista = []; F.emitir(); }); await p.locator('.tt-lente').waitFor({ state: 'detached' }); await foto('linha'); igual(junto(await selo.innerText()), '128 novidades', '1440, nas Telas: o selo por extenso');
      const l = await p.evaluate(() => { const t = document.querySelector('.tt-topo'), b = [...t.children].filter((e) => !e.classList.contains('grow')).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }).sort((x, y) => x[0] - y[0]); return b.every((r, k) => !k || r[0] >= b[k - 1][1] - 1); }); ok(l && await p.locator('.tt-onde > b').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), '1440, nas Telas: nada em cima de nada, e o nome do projeto inteiro'); await fecha(); }
  },

  /** No editor de telas, um botão pequeno com o número. */
  async editor() {
    const x = await abrir('editor', { est: EST(), onde: 'workspace' }), { p, foto, fecha } = x; await p.locator('.tt-projeto').getByRole('button', { name: 'Telas' }).first().click(); const c = p.locator('.jn .nvd-c'); await c.waitFor(); igual(junto(await c.innerText()), '2', 'só o número'); ok(/2 novidades/.test(await c.getAttribute('aria-label')), 'e o nome por extenso para quem ouve a tela'); await foto('barra'); const lidas = (await x.chamadas('sistema')).length; igual(lidas, 0, 'o projeto ainda não foi lido');
    await c.click(); await p.locator('.nvd-pop').waitFor(); await espera(250); const r = await p.locator('.nvd-pop').evaluate((e) => { const b = e.getBoundingClientRect(), t = (x, y) => e.contains(document.elementFromPoint(x, y)); return [t(b.left + 20, b.top + 12), t(b.right - 20, b.top + 12), t(b.left + 20, b.bottom - 12)]; }); igual(r, [true, true, true], 'a janelinha fica por cima da janela do editor'); await ate(async () => await p.locator('.nvd-telas li').count() === 3, 'lê o projeto para dizer quais telas mudam'); await foto('aberta'); await fecha();
  },

  /** O sino: conta uma vez cada versão, com o caminho para o projeto. */
  async sino() {
    const x = await abrirTela(nav, { onde: 'quadro', montar: comRepo, cfg: { loja: LOJA, est: EST() }, ls: { 'trama.frota.modo': 'quadro' } }), { p } = x; const conta = () => p.evaluate(() => window.__f.chamadas.filter((c) => c.nome === 'novidades').length);
    await ate(async () => (await conta()) > 0, 'olha sozinho pouco depois de abrir', 32_000); const aviso = p.locator('.av-card', { hasText: 'Novidades em loja' }); await aviso.waitFor(); ok(/2 versões novas no GitHub\. A mais recente: Busca na lista de clientes/.test(junto(await aviso.innerText())), `o aviso: ${junto(await aviso.innerText())}`); if (pasta) { await espera(900); await p.screenshot({ path: `${pasta}/sino-aviso.png` }); }
    igual(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('trama.novidades.avisei') || '{}'))), ['b2'], 'e lembra o que já contou'); await aviso.getByRole('button', { name: /^Abrir/ }).click(); await ate(async () => (await p.evaluate(() => new URLSearchParams(location.search).get('dentro'))) === 'p:/p/loja' && await p.locator('.tt-topo .nvd').count() === 1, 'tocar abre o projeto por dentro, com o selo à vista'); igual(await p.evaluate(() => new URLSearchParams(location.search).get('modo')), null, 'e o endereço fica limpo'); erros.push(...x.erros); await x.fecha();
  },
};

const nomes = qual === 'todos' ? Object.keys(CASOS) : [qual];
for (const c of nomes) { try { await CASOS[c](); } catch (e) { erros.push(`${c}: ${String(e?.message ?? e).split('\n').slice(0, 3).join(' | ')}`); } }
await nav.close();
if (erros.length) { console.log(`novidades-tela: ${erros.length} de ${n} falharam`); for (const e of erros) console.log('  ' + e); process.exit(1); }
console.log(`novidades-tela: ${n} conferências, tudo certo`);
