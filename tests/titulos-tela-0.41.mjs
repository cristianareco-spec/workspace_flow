// Regra do dono na tela (0.41): cada título com conteúdo embaixo aparece com a marca dele, e a marca dá para enxergar.
// Percorre a Frota e as telas do app no claro e no escuro, mede o contraste da marca (mínimo 3:1, WCAG) e se o título cabe.
// Uso: npm run build && npx vite preview --port 4173 & node tests/titulos-tela-0.41.mjs [pasta para fotos] [frota ou app]
// Com VER=1 ele lista, em cada vista, os títulos que achou e o contraste de cada marca.
import { createRequire } from 'node:module';
const { chromium, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const base = process.env.BASE || 'http://localhost:4173', [pasta, parte] = process.argv.slice(2), erros = [], ok = (c, m) => { if (!c) erros.push(m); };
// Sem o 3D dos novelos: numa máquina sem placa de vídeo ele prende a tela por segundos, e aqui só os títulos importam.
const b = await chromium.launch({ args: ['--disable-3d-apis'] }); let vistos = 0;
/** Marca própria, maior que a do Titulo (os motivos estão em titulos-0.41.mjs): de onde olhar e qual é a marca. */
const PROPRIA = [['.bo-hd', '.bo-tg'], ['.paper h3', 'span'], ['.guia-hero', '.guia-ic'], ['.jt-passo', '.jt-no']];
const medir = (p, dentro) => p.evaluate(([dentro, PROPRIA]) => {
  const cor = (s) => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = s; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const sobre = (a, f) => [0, 1, 2].map((i) => a[i] * a[3] + f[i] * (1 - a[3])), fundo = (el) => { const l = []; for (let e = el; e; e = e.parentElement) l.push(cor(getComputedStyle(e).backgroundColor)); return l.reverse().reduce((f, a) => sobre(a, f), [255, 255, 255]); };
  const luz = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, razao = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const visivel = (x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden'; }, contra = (tinta, f) => razao(sobre(cor(tinta), f), f), r = [];
  // o traço fica antes do texto: a caixa que corta o que passa dela (como a da nota) não pode comer o traço
  const cortado = (t, s) => { const c = t.getBoundingClientRect(), z = c.width / t.offsetWidth, x = c.left + (parseFloat(s.left) + parseFloat(s.marginLeft)) * z; for (let e = t.parentElement; e; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible' && x < e.getBoundingClientRect().left + e.clientLeft * z - 0.5) return true; return false; };
  for (const t of document.querySelectorAll(`${dentro} :is(.page-hd h1, h2, h3, h4, dt, legend)`)) {
    if (!visivel(t)) continue;
    const caixa = t.closest('.tit, .pg-tit'), par = PROPRIA.find(([onde]) => t.closest(onde)), linha = caixa ?? t, nome = t.textContent.trim().slice(0, 30);
    if (linha.clientWidth && linha.scrollWidth > linha.clientWidth + 1) r.push({ nome, sai: true });
    // texto da IA ou da pessoa: a marca é o traço ao lado
    if (t.closest('.md')) { const s = getComputedStyle(t, '::before'); r.push(parseFloat(s.width) >= 3 && parseFloat(s.height) >= 8 && !cortado(t, s) ? { nome, contraste: contra(s.backgroundColor, fundo(t)) } : { nome, falta: true }); continue; }
    const m = caixa ? caixa.querySelector('.tit-m') : t.matches('.rot') ? t.querySelector('svg') : par && t.closest(par[0]).querySelector(par[1]);
    if (!m || !visivel(m)) { r.push({ nome, falta: true }); continue; }
    const tinta = m.matches('svg, em, span:not(.tit-m)') ? m : m.querySelector('svg, img'); if (!tinta) { r.push({ nome, falta: true }); continue; }
    // logo de agente e emblema de plano trazem a própria cor: só os ícones de traço e as etiquetas são medidos
    r.push({ nome, contraste: tinta.matches('.ic, em, span') ? contra(getComputedStyle(tinta).color, fundo(m)) : null });
  }
  return r;
}, [dentro, PROPRIA]);
/** Mede a vista que está aberta, ou só a janela `dentro`. `minimo`: quantos títulos ela mostra no mínimo, para o teste não passar com a tela vazia. */
const conferir = (p, tema) => async (vista, minimo, dentro = 'body') => {
  const l = await medir(p, dentro); vistos += l.length; ok(l.length >= minimo, `${tema}, ${vista}: só ${l.length} títulos na tela`);
  for (const x of l) { if (x.falta) erros.push(`${tema}, ${vista}: “${x.nome}” sem marca`); else if (x.sai) erros.push(`${tema}, ${vista}: “${x.nome}” não cabe no lugar dele`); else if (x.contraste !== null && x.contraste < 3) erros.push(`${tema}, ${vista}: “${x.nome}” com ícone apagado (${x.contraste.toFixed(1)}:1)`); }
  if (process.env.VER) console.log(tema, vista, l.length, minimo, l.map((x) => x.nome + (x.contraste ? ' ' + x.contraste.toFixed(1) : '')).join(' | '));
  if (pasta) await p.screenshot({ path: `${pasta}/tit-${tema}-${vista.replace(/\W+/g, '-')}.png`, timeout: 15000, animations: 'disabled' });
};
const parado = (p) => p.addStyleTag({ content: '*, *::before { transition: none !important }' });

/** A demonstração do site: as páginas e as vistas da Frota. */
async function frota(tema) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.setDefaultTimeout(6000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await p.goto(base + '/'); await p.waitForTimeout(900); await p.keyboard.press('Escape'); await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema); await parado(p); const ver = conferir(p, tema);
  for (const n of ['Espaços', 'Trilhas', 'Materiais', 'Novelos', 'Pessoas', 'Ajuda', 'Ajustes', 'Frota']) { await p.locator('.sb-item', { hasText: n }).first().click(); await p.locator('.page-hd .pg-tit').waitFor(); await p.waitForTimeout(450); await ver(n, n === 'Frota' ? 5 : 1); }
  await p.locator('.fr-col .fr-cartao').last().click(); await p.locator('.fr-painel').waitFor(); await p.waitForTimeout(400); await ver('painel', 10); await p.keyboard.press('Escape');
  await p.getByRole('tab', { name: 'Workspace' }).click(); await p.locator('.tt-projeto').waitFor(); await p.waitForTimeout(2600); await ver('teia', 2);
  await p.locator('.tt-tarefa .fr-cartao .fr-titulo').first().click(); await p.locator('.tt-aberto').waitFor(); await p.waitForTimeout(700); await ver('aberta aqui', 6);
  await p.locator('.tt-aberto button[aria-label="Ver por dentro"]').click(); await p.locator('.dt-passo').first().waitFor(); await p.waitForTimeout(2200); await ver('tarefa por dentro', 4);
  await p.locator('.dt-passo').nth(1).click(); await p.locator('.jn').waitFor(); await p.waitForTimeout(500); await ver('passo', 6);
  await p.goBack(); await p.locator('.tt-projeto').waitFor(); while (await p.locator('.jn').count()) { const n = await p.locator('.jn').count(); await p.locator('.jn [aria-label="Fechar janela"]').last().click(); await p.waitForFunction((k) => document.querySelectorAll('.jn').length < k, n); }
  await p.locator('.tt-projeto').getByRole('button', { name: 'Ver por dentro' }).click(); await p.locator('.dt-num').waitFor(); await p.waitForTimeout(2200); await ver('projeto por dentro', 5);
}

/* ---------- As telas do app, num espaço com um pouco de cada coisa ---------- */
const DIA = 864e5, T = Date.now(), dia = (n) => new Date(T + n * DIA).toLocaleDateString('sv'), TEXTO = '# Abertura da loja\nO plano tem três partes.\n\n### Quem ajuda\n- Ana\n- Beto', ERP = 'https://erp.exemplo.com.br';
const no = (id, type, x, y, width, height, data, mais) => ({ id, type, position: { x, y }, width, height, data, ...mais }), liga = (source, target) => ({ id: source + target, source, target, sourceHandle: 'r', targetHandle: 'l', type: 'flow', data: {} });
const props = [{ id: 'quem', nome: 'Responsáveis', tipo: 'pessoa' }, { id: 'prazo', nome: 'Prazo', tipo: 'data' }, { id: 'valor', nome: 'Valor', tipo: 'moeda' }];
const regras = [{ id: 'r1', quando: 'entrar', acao: { k: 'valor', prop: 'prazo', dias: 3 } }, { id: 'r2', quando: 'sair', acao: { k: 'avisar', pessoas: ['EU'] } }];
const fase = (id, x, nome) => no(id, 'pipe', x, 0, 320, 420, { pipe: 'Vendas', pipeId: 'v1', fase: nome, cor: 'azul', props, regras });
const card = (id, y, title, extra) => no(id, 'pipecard', 16, y, 288, 110, { title, desde: T - 2 * DIA, criado: T - 9 * DIA, vals: { quem: ['EU'], prazo: dia(3), valor: 9800 }, ...extra }, { parentId: 'f1' });
const etapas = [{ id: 'e1', nome: 'Contato', prob: 20 }, { id: 'e2', nome: 'Proposta', prob: 60 }], negocio = (nome, x) => ({ id: nome, nome, valor: 1000, etapa: 'e1', criado: T - 9 * DIA, mexido: T - DIA, etapaEm: T - 9 * DIA, ...x });
const negocios = [negocio('Padaria', { prox: 'Ligar', quando: dia(-1) }), negocio('Mercado', { etapa: 'e2', prox: 'Mandar proposta', quando: dia(1) }), negocio('Oficina', { st: 'ganho', fechado: T - DIA, origem: 'Indicação' }), negocio('Escola', { st: 'perdido', fechado: T - DIA, motivo: 'Preço', origem: 'Site' })];
// Um sistema da empresa lido duas vezes: o manual sai da leitura de hoje, e o boletim, da diferença para a antiga.
const FOTO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700"><rect width="1000" height="700" fill="#fff"/></svg>');
const tela = (id, em, itens) => ({ id, title: id, url: `${ERP}/${id.toLowerCase()}`, mapa: { em, foto: FOTO, fw: 1000, fh: 700, itens: itens.map(([nome, tipo, regiao], i) => ({ id: id + i, nome, tipo, regiao, texto: `O que ${nome} faz.`, x: 0.3, y: 0.1 + i * 0.1, w: 0.08, h: 0.05 })) } });
const web = {
  title: 'ERP da loja', sistema: 'ERP da loja', active: 0, vw: 1280, vh: 720, bol: {}, base: { em: T - 30 * DIA, telas: [tela('Clientes', T - 30 * DIA, [['Novo cliente', 'botao', 'conteudo']])] },
  telas: [tela('Clientes', T, [['Painel', 'link', 'menu'], ['Buscar', 'campo', 'topo'], ['Ativos', 'aba', 'abas'], ['Cadastrar cliente', 'botao', 'conteudo'], ['Nome', 'campo', 'formulario'], ['Salvar', 'botao', 'janela'], ['Sair', 'link', 'rodape']]), tela('Estoque', T, [['Entrada', 'botao', 'conteudo']])],
  treinos: [{ id: 't1', quem: 'Ana', aba: 'a1', em: T, seg: 95, passos: 1, certos: 1, erros: 0, pulados: 0, ajuda: 0, modo: 'guiado' }],
  tabs: [{ id: 'a1', title: 'Clientes', url: ERP + '/clientes', novos: [], notes: [{ id: 'n1', title: 'Cadastrar cliente', target: 'Cadastrar cliente', ref: 'Cadastrar cliente', text: 'Abre a ficha.', x: 0.8, y: 0.1, side: 'left' }] }],
};
const nt = { id: 'b1', title: 'Clientes', url: '', at: T, props: [['Negócio', 'title'], ['Valor', 'number'], ['Responsável', 'people'], ['Data de entrega', 'date'], ['Site', 'url'], ['Pago', 'checkbox'], ['Observação', 'rich_text']].map(([name, type]) => ({ name, type })), rows: [{ id: 'r1', url: '', cells: { Negócio: 'Padaria Sol', Valor: '4800', Responsável: 'Ana', 'Data de entrega': '12/01/2027', Site: 'https://exemplo.com.br', Pago: 'Não', Observação: 'Pediu desconto' } }] };
const etapa = (id, n, x, title, done) => no(id, 'step', x, 760, 280, 150, { n, title, minutes: 15, body: TEXTO, status: 'pending', attachments: [], done });
const novelo = (id, nome, x) => ({ id, nome, oficio: 'proprio', motor: 'auto', espacos: [], perm: { escrever: true, apagar: 'perguntar', web: true, codigo: 'nunca' }, maxPassos: 20, maxTokens: 400000, criadoEm: T, avatar: { pelo: 'laranja', comprimento: 2, olhos: 'redondos', acessorio: 'oculos', topete: 'liso', bochecha: true, bicho: 'novelo', forma: 'bola', textura: 'pelucia', sobrancelha: 'doce', barriga: false }, ...x });
const cfg = {
  spaces: [{ id: 'e1', name: 'Loja nova', kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 }],
  boards: { e1: { viewport: { x: 260, y: 60, zoom: 0.5 }, edges: [liga('f1', 'f2'), liga('c1', 'c2')], nodes: [
    fase('f1', 0, 'Contato'), fase('f2', 340, 'Proposta'), card('c2', 200, 'Padaria Sol'),
    card('c1', 70, 'Mercado Bom Preço', { check: [{ t: 'Ligar para o cliente', done: true }, { t: 'Mandar proposta', done: false }], notas: 'Pediu desconto.', hist: [{ fase: 'Triagem', de: T - 9 * DIA, ate: T - 2 * DIA }, { fase: 'Contato', de: T - 2 * DIA }] }),
    ...['amarelo', 'laranja', 'rosa', 'roxo', 'azul', 'verde', 'cinza', 'branco'].map((color, i) => no('nota' + i, 'note', 690 + (i % 4) * 200, Math.floor(i / 4) * 160, 190, 150, { text: TEXTO, color, align: i % 3 ? 'left' : 'center' })),
    no('k1', 'crm', 0, 440, 420, 300, { title: 'Vendas', meta: 5000, vista: 'hoje', etapas, negocios }), no('k2', 'crm', 430, 440, 420, 300, { title: 'Vazio', etapas, negocios: [] }),
    no('w1', 'web', 880, 330, 440, 320, web), no('nt', 'dev', 880, 660, 620, 420, { kind: 'notion', title: 'Clientes', ntView: 'tabela', nt }), no('d1', 'doc', 0, 760, 280, 130, { title: 'Manual do executor.pdf', pages: 14, linked: '11 a 13' }), etapa('s1', '01', 290, 'Abertura', true), etapa('s2', '02', 580, 'Preparar o balcão'),
  ] } },
  estado: { novelos: [novelo('nv1', 'Bolota', { funcao: 'Cuidar do pipe', equipe: ['nv2'] }), novelo('nv2', 'Faro')], chats: { e1: [{ role: 'user', text: 'Monte o plano', at: T }, { role: 'assistant', text: TEXTO, at: T }] }, activity: [{ who: 'EU', label: 'Ana', what: 'criou', obj: 'Loja nova', where: 'ESPAÇOS', when: '10:20' }] },
};
const montar = (F, cfg) => {
  const o = JSON.parse(window.trama.state.load()), L = window.trama.live, N = window.trama.notion; Object.assign(o.state, cfg.estado); const s = JSON.stringify(o); window.trama.state.load = () => s;
  window.trama.app.importFile = () => Promise.resolve('Título,Status,Valor\nTroca do balcão,A fazer,1200\nLetreiro,Fazendo,3400\n');
  N.status = () => Promise.resolve({ token: true, user: 'Ana', workspace: 'Loja' }); N.databases = () => Promise.resolve([{ id: 'b1', title: 'Clientes' }]);
  L.read = () => Promise.resolve({ itens: [{ tipo: 'botao', rotulo: 'Cadastrar cliente', x: 10, y: 10, w: 80, h: 30 }] }); L.find = () => Promise.resolve({ largura: 1280, altura: 720, foco: '', caixas: [{ x: 1040, y: 80, w: 190, h: 40 }] });
};
/** As telas do app, no claro com folga (1440×900) e no escuro com a janela pequena (1024×640). */
async function app(tema) {
  const [w, h] = tema === 'dark' ? [1024, 640] : [1440, 900], t = await abrirTela(b, { montar, onde: '/ajustes', w, h, cfg: { ...cfg, tema }, reducedMotion: 'reduce' }), { p } = t, ver = conferir(p, tema); await parado(p);
  const ir = (u) => p.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, u), evento = (n, d) => p.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [n, d]);
  const clica = (s, texto) => p.locator(s, texto ? { hasText: texto } : {}).first().click(), abre = (s) => p.locator(s).first().waitFor(), some = (s) => p.locator(s).first().waitFor({ state: 'detached' }), pausa = () => p.waitForTimeout(200);
  for (const s of await p.locator('.cfg-nav button').allInnerTexts()) { await clica('.cfg-nav button', s); await pausa(); await ver('Ajustes, ' + s, 2); }

  await ir('/novelos'); await abre('.nv-pg'); await ver('Novelos', 11);
  await p.getByRole('button', { name: /^Criar novelo$/i }).first().click(); await abre('.nv-cri'); await ver('criar novelo', 1, '.nv-jan'); await p.locator('.nv-rapido-campos input').first().fill('Zé do Pipe');
  for (const [n, minimo] of [['Aparência', 9], ['Quem é', 1], ['Poderes', 4], ['Onde e quanto', 5], ['Pronto', 4]]) {
    const e = p.locator('.nv-etapas button', { hasText: n }); for (let i = 0; i < 6 && await e.isDisabled(); i++) await clica('.nv-jan-pe button', 'Continuar');
    await e.click(); await pausa(); if (n === 'Poderes') { await clica('.nv-poder:not(.on)', 'Apagar'); await pausa(); } await ver('criar novelo, ' + n, minimo, '.nv-jan');
  }
  await clica('.nv-jan-hd button'); await some('.nv-jan'); await p.getByRole('button', { name: 'Personalizar' }).first().click(); await abre('.nv-cri'); await ver('ficha do novelo', 1, '.nv-jan'); await clica('.nv-jan-hd button'); await some('.nv-jan');

  await ir('/'); await p.getByText('Atividade recente').waitFor(); await ver('Espaços', 2);
  await ir('/espacos/e1'); await abre('.note'); await p.waitForTimeout(500); await ver('notas', 16, '.note');
  await evento('trama:pipecard', { id: 'c1' }); await abre('.ppm'); await pausa(); await ver('card do pipe', 6, '.ppm'); await p.keyboard.press('Escape'); await some('.ppm');
  await evento('trama:pipejanela', { k: 'regras', id: 'f1' }); await abre('.ppr'); await ver('regras do pipe', 3, '.ppm'); await p.keyboard.press('Escape'); await some('.ppm');
  await evento('trama:pipejanela', { k: 'importar', id: 'f1' }); await abre('.ppi'); await clica('.ppi-origens button', 'Notion conectado'); await abre('.ppi-bases'); await ver('pipe, bases do Notion', 7, '.ppm');
  await clica('.ppi-origens button', 'Arquivo CSV'); await abre('.ppi-origem'); await ver('pipe, planilha', 3, '.ppm'); await p.keyboard.press('Escape'); await some('.ppm');
  const fechaCrm = async () => { await clica('.crm-top button[aria-label="Fechar o CRM"]'); await some('.crm-st'); };
  await evento('trama:crm', { id: 'k1' }); await abre('.crm-hoje'); await ver('CRM, Hoje', 2, '.crm-st'); await clica('.crm-tabs button', 'Números'); await abre('.crm-num'); await ver('CRM, Números', 5, '.crm-st'); await fechaCrm();
  await evento('trama:crm', { id: 'k2' }); await abre('.crm-vazio'); await ver('CRM vazio', 1, '.crm-st'); await fechaCrm();
  await p.locator('.react-flow__node[data-id="nt"] tbody tr').first().dispatchEvent('click'); await abre('.nt-detail'); await ver('linha do Notion', 6, '.nt-detail');
  await p.locator('.react-flow__node[data-id="d1"]').dblclick(); await abre('.paper'); await clica('[data-page="12"]'); await p.waitForTimeout(300); await ver('documento', 2, '.paper'); await p.keyboard.press('Escape'); await some('.paper');
  await p.keyboard.press('Control+j'); await abre('.chat-text .md'); await ver('conversa', 2, '.chat-text'); await p.keyboard.press('Control+j'); await some('.chat-text');
  await p.locator('.web-el .web-shot').dispatchEvent('dblclick'); await abre('.live');
  await p.evaluate((u) => { const v = document.querySelector('webview'); Object.assign(v, { getWebContentsId: () => 7, getURL: () => u, canGoBack: () => false, canGoForward: () => false }); v.dispatchEvent(new Event('dom-ready')); v.dispatchEvent(new Event('did-stop-loading')); }, ERP + '/clientes');
  await clica('.live-bar button', 'Ler tela'); await abre('.live-items'); await ver('sistema ao vivo', 3, '.live'); await clica('.live-hd button', 'Treinar'); await abre('.tr-col'); await ver('sistema ao vivo, treino', 2, '.live'); await clica('.live-hd button', 'Explicar');
  await clica('.live-bar button', 'Manual ('); await abre('.ms'); await ver('manual do sistema', 7, '.ms'); await clica('.ms button[aria-label="Fechar o manual"]');
  await clica('.live-bol'); await abre('.bo'); await clica('.bo-telas button', 'Clientes'); await pausa(); await ver('boletim', 3, '.bo');
  await ir('/'); await p.getByText('Atividade recente').waitFor(); await ir('/espacos/e1'); await p.getByRole('button', { name: 'Trilha', exact: true }).or(p.getByRole('tab', { name: 'Trilha' })).first().click(); await abre('.trail-card'); await pausa(); await ver('trilha', 3, '.trail-card');
  erros.push(...t.erros.map((e) => `${tema}: ${e}`)); await t.fecha();
}
for (const f of [frota, app]) if (!parte || parte === f.name) await Promise.all(['light', 'dark'].map(f));
await b.close(); console.log(JSON.stringify({ titulos: vistos, erros }, null, 1)); process.exit(erros.length ? 1 : 0);
