/** Refaz os prints mais antigos do guia (de antes da cara coral) com a tela de hoje: espaços e abas, aparência, vendas, CRM, pipes,
 *  calendário, cronograma, rede, gráficos, telas, automações, conversas, envio de arquivos e modelos de software. Uma função por foto,
 *  cada uma na sua janela: se uma falha, as outras seguem. No fim diz as que saíram e as que falharam (e sai com 1). Precisa do build
 *  em 4173 ou em BASE. A foto quadro-html não está aqui: a página exportada de hoje ainda é a da foto antiga.
 *   node tests/guia-antigas-0.44.mjs <pasta> [nomes…]      (sem nomes: todas) */
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ESTILOS_CARD } from '../src/data/estilosCard.ts';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs'), [pasta, ...quais] = process.argv.slice(2);
if (!pasta) { console.log('Uso: node tests/guia-antigas-0.44.mjs <pasta> [nomes…]'); process.exit(1); }

/* ---------- apoio ---------- */
const navegador = await chromium.launch(), abertas = [];
// O dia das fotos é sempre o mesmo, uma quarta comum de manhã: refazer amanhã não muda as datas, e nenhuma foto cai em feriado.
const quarta = () => { const D = Date, pula = new D(2026, 11, 16, 10, 20).getTime() - D.now(); window.Date = new Proxy(D, { construct: (d, a, n) => Reflect.construct(d, a.length ? a : [d.now() + pula], n), apply: (d) => new d(d.now() + pula).toString(), get: (d, k) => (k === 'now' ? () => d.now() + pula : Reflect.get(d, k)) }); };
const nav = { newContext: async (o) => { const c = await navegador.newContext(o); abertas.push(c); await c.addInitScript(quarta); return c; } };
const limpa = (p) => p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });
/** A demonstração do site numa janela nova, na tela dos espaços. */
const abre = async (w = 1600, h = 950, mais = {}) => { const { p } = await abrirTela(nav, { onde: '/', w, h, timezoneId: 'America/Sao_Paulo', ls: { 'trama-sem-corte': '1' }, ...mais }); p.setDefaultTimeout(9000); await limpa(p); return p; };
const janelaNova = async (p, area) => { await p.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); const d = p.getByRole('dialog', { name: 'Novo espaço' }); if (area) await d.locator('.ns-area', { hasText: area }).first().click(); return d; };
/** Cria um espaço a partir de um modelo, com um nome que cabe na aba. */
const cria = async (p, area, modelo, nome) => {
  const d = await janelaNova(p, area), b = modelo ? d.getByRole('button', { name: `Começar com ${modelo}`, exact: true }) : d.getByRole('button', { name: 'Começar em branco' });
  if (nome) await d.getByLabel('Nome do espaço').fill(nome);
  if (modelo && !(await b.isVisible())) await d.getByText('Ver exemplos prontos').click();
  await b.click(); if (modelo) await p.locator('.react-flow__node').first().waitFor(); await espera(1200);
};
const semAviso = (p) => p.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 12_000 });
const longe = async (p) => { const { width, height } = p.viewportSize(); await p.mouse.move(width - 3, height - 3); };
/** Um ponto do quadro sem nada em cima. */
const vazio = (p) => p.evaluate(() => { for (let y = 70; y < innerHeight - 90; y += 14) for (let x = innerWidth - 20; x > 20; x -= 26) if (document.elementFromPoint(x, y)?.classList.contains('react-flow__pane')) return { x, y }; return { x: innerWidth - 8, y: 60 }; });
/** Nada escolhido, painel Estrutura recolhido (se `painel` não pedir) e nenhum aviso na tela. */
const arruma = async (p, { painel = false } = {}) => {
  await p.keyboard.press('Escape'); if (!painel && await p.getByRole('button', { name: 'Recolher painel' }).count()) await p.getByRole('button', { name: 'Recolher painel' }).click();
  const v = await vazio(p); await p.mouse.click(v.x, v.y); await longe(p); await semAviso(p); await espera(300);
};
const zoom = (p) => p.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a);
/** Gira a roda do mouse, em pontos da tela: em foto de tamanho dobrado, o navegador divide o passo. */
const roda = async (p, x, y) => { const d = await p.evaluate(() => devicePixelRatio); await p.mouse.wheel(x * d, y * d); };
/** Enquadra os cards na parte livre da tela com os gestos de uma pessoa: Ctrl + roda aproxima, a roda anda. */
const enquadra = async (p, { sel = '.react-flow__node', x0 = 24, y0 = 68, x1, y1, max = 1 } = {}) => {
  const { width, height } = p.viewportSize(); x1 ??= width - 24; y1 ??= height - 82; await p.getByRole('button', { name: 'Ajustar à tela' }).click(); await espera(600);
  const mede = () => p.evaluate((sel) => { const r = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((b) => b.width), x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top)); return { x, y, w: Math.max(...r.map((b) => b.right)) - x, h: Math.max(...r.map((b) => b.bottom)) - y, }; }, sel);
  for (let i = 0; i < 3; i++) {
    let c = await mede(); const k = Math.min((x1 - x0) / c.w, (y1 - y0) / c.h, max / await zoom(p)), v = await vazio(p); await p.mouse.move(v.x, v.y);
    if (Math.abs(k - 1) > 0.004) { await p.keyboard.down('Control'); await roda(p, 0, -Math.log2(k) / 0.002); await p.keyboard.up('Control'); await espera(150); }
    c = await mede(); await roda(p, 2 * (c.x + c.w / 2 - (x0 + x1) / 2), 2 * (c.y + c.h / 2 - (y0 + y1) / 2)); await espera(150);
  }
  await longe(p); await espera(700); return mede();
};
/** A foto espera os avisos do canto saírem (menos quando o assunto é o aviso). */
const foto = async (p, nome, clip, { aviso = false } = {}) => { if (!aviso) await semAviso(p); await p.screenshot({ path: `${pasta}/${nome}.png`, ...(clip ? { clip } : {}) }); };
/** Recorte de `w` por `h` no centro de uma janela. */
const recorte = async (alvo, w, h) => { const b = await alvo.boundingBox(); return { x: b.x + (b.width - w) / 2, y: b.y + (b.height - h) / 2, width: w, height: h }; };
const no = (p, texto) => p.locator('.react-flow__node', { hasText: texto }).first();
/** O card com esse título exato, para nomes que também aparecem dentro de outro card. */
const exato = (p, titulo) => p.locator('.react-flow__node', { has: p.getByText(titulo, { exact: true }) }).first();
const seletor = (ids) => ids.map((i) => `[data-id="${i}"]`).join();
/** Afasta um card que nasce em cima do vizinho: escolhe e anda com Shift + seta até ter saído `quanto` do lugar. */
const afasta = async (p, quem, lado, quanto) => {
  const n = typeof quem === 'string' ? no(p, quem) : quem, a = await n.boundingBox(), k = await zoom(p); await n.click({ position: { x: 5, y: a.height * 0.12 } });
  for (let i = 0; i < 40; i++) { const b = await n.boundingBox(); if (Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / k > quanto - 1) break; await p.keyboard.press(`Shift+Arrow${lado}`); await espera(60); }
  await p.keyboard.press('Escape'); await espera(150); // solta o card antes que o painel de estilo abra por cima dos outros
};
/** Estica o card pela alça do canto. */
const estica = async (p, texto, dx, dy = 0) => {
  const n = no(p, texto), a = await n.boundingBox(); await n.click({ position: { x: 5, y: a.height * 0.12 } }); const h = await n.locator('.react-flow__resize-control.bottom.right').first().boundingBox(), k = await zoom(p), x = h.x + h.width / 2, y = h.y + h.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + (dx * k) / 2, y + (dy * k) / 2, { steps: 4 }); await p.mouse.move(x + dx * k, y + dy * k, { steps: 4 }); await p.mouse.up(); await p.keyboard.press('Escape'); await espera(200);
};
/** Leva o quadro até o card ficar com o canto em (x, y). */
const leva = async (p, n, x, y) => { const v = await vazio(p); await p.mouse.move(v.x, v.y); for (let i = 0; i < 3; i++) { const b = await n.boundingBox(); await roda(p, 2 * (b.x - x), 2 * (b.y - y)); await espera(200); } };
/** Volta para a tela dos espaços sem recarregar. */
const casa = async (p) => { await p.getByRole('link', { name: 'Espaços', exact: true }).first().click(); await p.locator('a.card.sp').first().waitFor(); await espera(400); };
/** Fecha e abre o espaço em 100%. Barras e linhas medem a largura ao nascer, já com o zoom do quadro: nascendo em 66%, ficam espremidas no card. */
const reabre = async (p, nome) => {
  await p.getByTitle('Voltar a 100%').click(); await espera(600); await p.keyboard.press('Control+a'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Escape'); await espera(700); // mexer grava a vista
  await casa(p); await p.locator('a.card.sp', { hasText: nome }).first().click(); await p.locator('.react-flow__node').first().waitFor(); await espera(1200);
};

/* ---------- as fotos ---------- */
/** O CRM de vendas. No modelo, dois cards do fluxo nascem em cima do "Meu dia de vendas" e os nomes das barras se encostam: a metade da direita anda para o lado e o gráfico estica. */
const crmDeVendas = async (p, nome) => { await cria(p, 'Vendas e criação', 'CRM de vendas', nome); await arruma(p); for (const t of ['Valor no funil', 'Valor por vendedor', 'Negócios por etapa', 'Valor por etapa', 'Meu dia de vendas', 'Follow-ups de hoje']) await afasta(p, t, 'Right', 90); await estica(p, 'Valor por etapa', 100); await reabre(p, nome); };
const pipes = async () => { const p = await abre(); await cria(p, 'Processos e pipes', 'Pipes ligados: vendas → implantação', 'Vendas e implantação'); await arruma(p); return p; };
/** Abre o pop-up de um card do pipe. */
const card = async (p, nome) => { await p.locator('.ppc', { hasText: nome }).first().dblclick(); const j = p.getByRole('dialog', { name: `Card ${nome}` }); await j.waitFor(); return j; };
const menuDaFase = async (p, fase, item) => { await p.locator('.pipe-el', { hasText: fase }).first().getByRole('button', { name: 'Configurar fase' }).click(); await p.getByRole('button', { name: item }).click(); };
const JIRA = `Summary,Issue key,Issue Type,Status,Assignee,Due Date,Labels,Labels,Story Points,Description
Login quebrado no Safari,APP-1,Bug,In Progress,Diego,20/Dec/26 10:00 AM,front,urgente,3,"Tela branca
no Safari"
Exportar PDF,APP-2,Story,Done,Elisa,,back,,5,
Ajustar cores do tema,APP-3,Task,To Do,,,front,,1,
Cache das imagens,APP-4,Task,In Progress,Diego,,,,2,
Tela de planos,APP-5,Story,To Do,Elisa,22/Dec/26 9:00 AM,front,,8,
`;
/** Direção de arte. No modelo, a persona e o "Hoje na criação" nascem em cima do vizinho, e as etiquetas PEÇAS e REVISÃO não cabem no vão. */
const direcaoDeArte = async (p, nome) => {
  await cria(p, 'Vendas e criação', 'Direção de arte e criação', nome); await arruma(p); await afasta(p, 'Camila, 29', 'Left', 40); await afasta(p, 'Hoje na criação', 'Down', 40);
  for (const t of ['Peças da campanha', 'Peças por status', 'Entregas']) await afasta(p, exato(p, t), 'Right', 30);
  for (const t of ['Hoje na criação', 'Revisão criativa']) await afasta(p, t, 'Right', 90); await arruma(p);
};

/** O espaço de exemplo que já vem com quadro. */
const exemplo = async (w, h) => { const p = await abre(w, h); await p.locator('a.card.sp', { hasText: 'Metalúrgica Ribeira' }).first().click(); await p.locator('.react-flow__node').first().waitFor(); await espera(1200); return p; };

/** Um fluxo do n8n, do jeito que ele copia: o lead chega, vai para a planilha e recebe as boas-vindas; sem telefone, avisa no Slack. */
const passo = (id, name, type, x, y, parameters, typeVersion) => ({ id, name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, y], parameters }), vai = (...l) => ({ main: l.map((node) => [{ node, type: 'main', index: 0 }]) });
const LEAD = {
  name: 'Lead do site', nodes: [passo('a', 'Novo lead', 'webhook', 0, 300, { httpMethod: 'POST', path: 'lead' }, 2), passo('b', 'Tem telefone?', 'if', 205, 300, {}, 2.2), passo('c', 'Salvar na planilha', 'googleSheets', 410, 200, { operation: 'append' }, 4.5), passo('d', 'Mandar boas-vindas', 'whatsApp', 615, 200, { operation: 'send', textBody: 'Oi! Recebemos seu contato.' }, 1), passo('e', 'Avisar no Slack', 'slack', 410, 400, { text: 'Lead sem telefone' }, 2.3)],
  connections: { 'Novo lead': vai('Tem telefone?'), 'Tem telefone?': vai('Salvar na planilha', 'Avisar no Slack'), 'Salvar na planilha': vai('Mandar boas-vindas') },
};
/** O n8n já ligado no app, com quatro execuções. Roda dentro da página, na ponte de mentira. */
const comN8n = (F, cfg) => {
  const url = 'https://suaempresa.app.n8n.cloud', em = (min, s = 0) => new Date(Date.now() - min * 60_000 + s * 1000).toISOString(), diz = (v) => () => Promise.resolve(v), fluxo = { ...cfg.fluxo, id: 'w1', active: true, url: `${url}/workflow/w1` };
  Object.assign(window.trama.n8n, { status: diz({ connected: true, url }), workflow: diz(fluxo), workflows: diz([{ id: 'w1', name: fluxo.name, active: true, updatedAt: em(50), tags: [], nodes: fluxo.nodes.length, types: fluxo.nodes.map((n) => n.type) }]), executions: diz([[4, 1.2, 'success'], [18, 0.9, 'success'], [42, 1.4, 'error'], [95, 1.1, 'success']].map(([m, s, status], i) => ({ id: String(40 - i), workflowId: 'w1', status, mode: 'webhook', startedAt: em(m), stoppedAt: em(m, s) }))) });
};

const FOTOS = {
  // Os dois processos inteiros, do Lead ao No ar, com a seta "cria card" ligando um no outro
  pipes: async () => { const p = await pipes(); await enquadra(p); await foto(p, 'pipes'); },

  // O pop-up grande: propriedades (com a fórmula Comissão), subtarefas, anotação com menção e a coluna da direita
  'pipe-card': async () => {
    const p = await pipes(), j = await card(p, 'Mercado Bom Preço'); await j.getByRole('radio', { name: 'Deu problema' }).click();
    await j.getByRole('button', { name: 'Adicionar propriedade' }).click(); await j.getByLabel('Nome da propriedade').first().fill('Comissão'); await j.locator('.ppm-tipos button', { hasText: 'Fórmula' }).click(); await j.getByRole('button', { name: 'Criar propriedade' }).click();
    await j.locator('.ppm-prop-nome button', { hasText: 'Comissão' }).click(); await j.getByLabel('Fórmula').fill('prop("Valor") * 0.1'); await j.getByLabel('Fórmula').blur(); await p.keyboard.press('Escape');
    for (const t of ['Urgente', 'Cliente novo']) { await j.locator('.ppm-prop', { hasText: 'Tags' }).getByRole('button', { name: /Escolher Tags/ }).click(); await j.getByLabel('Buscar ou criar em Tags').fill(t); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); await espera(200); }
    for (const t of ['Ligar para o gerente', 'Mandar proposta revisada']) { await j.getByLabel('Nova subtarefa').fill(t); await p.keyboard.press('Enter'); await espera(150); }
    await j.locator('.ppm-check input[type="checkbox"]').first().check(); await j.getByLabel('Anotações').fill('Não responde desde segunda. Combinar com @Larissa Prado na sexta.'); await j.getByLabel('Anotações').blur();
    if (!(await j.locator('.ppm-lado').count())) await j.getByRole('button', { name: 'Pop-up grande' }).click();
    await longe(p); await semAviso(p); await espera(500); await foto(p, 'pipe-card');
  },

  // A planilha do pipe Vendas, pelo menu da fase
  'pipe-tabela': async () => {
    const p = await pipes(); await menuDaFase(p, 'Lead', /Ver em tabela/);
    await p.getByRole('dialog', { name: 'Tabela do pipe Vendas' }).waitFor(); await longe(p); await espera(700); await foto(p, 'pipe-tabela');
  },

  // As três regras que o modelo já traz na fase Proposta
  'pipe-regras': async () => {
    const p = await pipes(); await p.locator('.pipe-el', { hasText: 'Proposta' }).first().locator('.pipe-regras').click();
    await p.getByRole('dialog', { name: 'Regras da fase Proposta' }).waitFor(); await longe(p); await espera(700); await foto(p, 'pipe-regras');
  },

  // Um CSV do Jira já lido: o papel de cada coluna, o destino e a prévia das fases
  'pipe-importar': async () => {
    const p = await pipes(); await menuDaFase(p, 'Lead', /Importar cards/); const j = p.getByRole('dialog', { name: 'Importar cards' });
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), j.getByRole('button', { name: /Arquivo CSV/ }).click()]); await fc.setFiles({ name: 'cards-do-jira.csv', mimeType: 'text/csv', buffer: Buffer.from(JIRA) });
    await j.locator('.ppi-origem').waitFor(); await j.getByRole('radio', { name: /Pipe novo no quadro/ }).check(); await j.getByLabel('Nome do pipe').fill('App mobile'); await j.getByLabel('Nome do pipe').blur(); await longe(p); await espera(700); await foto(p, 'pipe-importar');
  },

  // O calendário aberto no prazo de um card
  calendario: async () => {
    const p = await pipes(), j = await card(p, 'Pet Shop Amigo'); await j.getByRole('button', { name: /^Prazo:/ }).click();
    await p.getByRole('dialog', { name: 'Calendário: Prazo' }).waitFor(); await longe(p); await espera(700); await foto(p, 'calendario');
  },

  // A janela Novo espaço em Energia solar
  'novo-espaco': async () => {
    const p = await abre(), d = await janelaNova(p, 'Energia solar'); await d.locator('.ns-areas').evaluate((n) => { n.scrollTop = 0; }); await longe(p); await espera(700);
    await foto(p, 'novo-espaco', await recorte(d, 1080, 682));
  },

  // O assistente de marketing preenchido, com a prévia do funil
  'marketing-assistente': async () => {
    const p = await abre(1600, 950, { deviceScaleFactor: 10 / 9 }), d = await janelaNova(p, 'Marketing'); await d.getByRole('button', { name: 'Montar minha estratégia de marketing' }).click();
    await d.getByPlaceholder('Studio Fit').fill('Clínica Sorriso'); await d.getByPlaceholder('Plano mensal de treino').fill('Clareamento'); await d.getByPlaceholder('Adultos de 25 a 45 anos do bairro').fill('Adultos do bairro');
    await d.getByRole('radio', { name: 'Vender mais' }).click(); await d.getByRole('button', { name: 'TikTok' }).click();
    await d.locator('.ns-areas').evaluate((n) => { const a = [...n.querySelectorAll('.ns-area')].find((x) => /Vendas e criação/.test(x.textContent)); n.scrollTop += a.getBoundingClientRect().top - n.getBoundingClientRect().top - 8; }); await longe(p); await espera(700); await foto(p, 'marketing-assistente', await recorte(d, 1080, 680.4));
  },

  // Os modelos de Vendas e criação, inteiros na tela
  'crm-vendas': async () => { const p = await abre(1440, 900); await crmDeVendas(p, 'CRM de vendas'); await enquadra(p, { x0: 212 }); await foto(p, 'crm-vendas'); },
  'meu-dia': async () => { const p = await abre(1440, 900); await cria(p, 'Vendas e criação', 'Meu dia (tarefas, hábitos e calendário)', 'Meu dia'); await arruma(p); await enquadra(p, { x0: 212 }); await foto(p, 'meu-dia'); },
  'direcao-arte': async () => { const p = await abre(1440, 900); await direcaoDeArte(p, 'Campanha de verão'); await enquadra(p, { x0: 212 }); await foto(p, 'direcao-arte'); },
  'painel-operacao': async () => {
    const p = await abre(1440, 900); await cria(p, 'Vendas e criação', 'Painel de operação do plano', 'Plano comercial'); await arruma(p); await enquadra(p, { x0: 212 });
    await p.locator('.op-tile.bad').first().click({ force: true }); await p.locator('.op-card.bad').waitFor(); await longe(p); await espera(900); await foto(p, 'painel-operacao');
  },

  // Três espaços abertos, cada um na sua aba. A cor da bolinha é sorteada com o espaço: se repetir, fecha a aba e cria outro
  'abas-espacos': async () => {
    const p = await abre(1440, 900), cores = () => p.locator('.sp-tab-dot').evaluateAll((l) => l.map((i) => i.style.background)); await crmDeVendas(p, 'Vendas');
    for (const [modelo, nomes] of [['Direção de arte e criação', ['Criação', 'Campanha', 'Marca', 'Peças', 'Estúdio']], ['Meu dia (tarefas, hábitos e calendário)', ['Meu dia', 'Rotina', 'Agenda', 'Semana', 'Hábitos']]])
      for (const nome of nomes) { await casa(p); await cria(p, 'Vendas e criação', modelo, nome); const c = await cores(); if (new Set(c).size === c.length) break; await p.locator('.sp-tab.on .sp-tab-x').click(); await espera(600); }
    await p.locator('.sp-tab', { hasText: 'Vendas' }).click(); await espera(1500); await enquadra(p, { x0: 212 }); await foto(p, 'abas-espacos');
  },

  // A janela Configurar card, pelo botão direito: o painel de estilo de um lado, a janela do outro
  'configurar-card': async () => {
    const p = await abre(1440, 900); await direcaoDeArte(p, 'Campanha de verão'); await p.getByTitle('Voltar a 100%').click(); await espera(700); const c = no(p, 'Conceito criativo'); await leva(p, c, 700, 170);
    const b = await c.boundingBox(); await p.mouse.click(b.x + b.width - 16, b.y + b.height / 2, { button: 'right' }); await p.getByRole('menuitem', { name: /Configurar/ }).click();
    await p.locator('.cfgp-sec').first().waitFor(); await longe(p); await espera(900); await foto(p, 'configurar-card');
  },

  // O CRM vivo na tela Hoje, com os dados de exemplo
  crm: async () => {
    const p = await abre(); await cria(p, 'Projetos gerais', null, 'Vendas da loja'); await p.mouse.click(700, 380, { button: 'right' }); await p.getByRole('menuitem', { name: /Criar aqui/ }).click();
    await p.locator('.qmenu-busca').fill('CRM vivo'); await espera(300); await p.keyboard.press('Enter'); await p.locator('.crm-el').getByRole('button', { name: 'Abrir' }).click(); const j = p.getByRole('dialog', { name: 'CRM', exact: true });
    await j.getByRole('button', { name: 'Ver com dados de exemplo' }).click(); await j.getByRole('tab', { name: 'Hoje' }).click().catch(() => {}); await longe(p); await espera(900); await foto(p, 'crm');
  },

  // O quadro no Preto, com o painel Fundo e cores aberto e nenhum card embaixo dele
  aparencia: async () => {
    const p = await abre(); await cria(p, 'Vendas e criação', 'Meu dia (tarefas, hábitos e calendário)', 'Meu dia'); await arruma(p); await enquadra(p, { x0: 212, y0: 456 });
    await p.getByRole('button', { name: 'Fundo e cores' }).click(); await p.getByRole('radio', { name: 'Preto', exact: true }).click(); await longe(p); await espera(1200); await foto(p, 'aparencia');
  },

  // As cores só deste espaço: setas em verde e etapas em roxo
  'cores-espaco': async () => {
    const p = await exemplo(); await arruma(p); const fase = await p.locator('.react-flow__node-phase', { hasText: 'Treinamento' }).getAttribute('data-id'); await enquadra(p, { sel: `[data-id="${fase}"]`, x0: 300, x1: 1110, y0: 130, y1: 833 }); // o painel tapa só a última coluna
    await p.getByRole('button', { name: 'Fundo e cores' }).click();
    for (const [nome, cor] of [['Cor de Setas', '#16a34a'], ['Cor de Etapa', '#7c3aed']]) await p.getByLabel(nome).evaluate((e, cor) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, cor); for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); }, cor);
    await longe(p); await espera(900); await foto(p, 'cores-espaco');
  },

  // A visão Rede no Preto, com um ponto escolhido. Os pontos são desenho, não botões: varre a tela até achar cada um e escolhe pelo nome no painel
  rede: async () => {
    const p = await exemplo(); await p.getByRole('button', { name: 'Fundo e cores' }).click(); await p.getByRole('radio', { name: 'Preto', exact: true }).click(); await p.keyboard.press('Escape'); await espera(400);
    await p.getByRole('button', { name: 'Rede', exact: true }).click(); const cv = p.locator('canvas.rede-cv'); await cv.waitFor(); await espera(4000);
    const achados = await cv.evaluate((c) => { const l = []; for (let y = 130; y < innerHeight - 20; y += 8) for (let x = 230; x < innerWidth - 30; x += 8) { c.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true })); if (c.style.cursor === 'pointer') { const g = l.find((g) => g.some((q) => Math.abs(q.x - x) <= 8 && Math.abs(q.y - y) <= 8)); g ? g.push({ x, y }) : l.push([{ x, y }]); } } return l.map((g) => ({ x: g.reduce((t, q) => t + q.x, 0) / g.length, y: g.reduce((t, q) => t + q.y, 0) / g.length })); });
    let certo = false; for (const q of achados) { await p.mouse.click(q.x, q.y); await espera(60); if (await p.locator('.rede-painel-t', { hasText: 'Iniciar ordem de serviço' }).count()) { certo = true; break; } }
    if (!certo) throw new Error(`o ponto não apareceu entre os ${achados.length} da rede`); await longe(p); await espera(900); await foto(p, 'rede');
  },

  // O cronograma em duas colunas, com a principal à direita. As próximas fases abertas: cabe tudo na tela, até as pendências
  'cronograma-colunas': async () => {
    const p = await exemplo(); await p.getByRole('button', { name: 'Cronograma' }).first().click(); await p.getByRole('button', { name: 'À direita' }).click(); await espera(400);
    for (const f of ['Treinamento', 'Go-live', 'Hypercare']) await p.locator('.gantt-name', { hasText: f }).click();
    await longe(p); await espera(900); await foto(p, 'cronograma-colunas');
  },

  // Uma rosca nova ligada na base Chamados dos moradores: o fio DADOS no meio e o painel com a origem ao lado. A base vem copiada do modelo de condomínio, para o quadro ter só o assunto
  'graficos-quadro': async () => {
    const p = await abre(1440, 900), base = p.locator('.react-flow__node:has(.nt-box)').first(); await cria(p, 'Gestão de projetos', 'Gestão de condomínio', 'Modelo'); await arruma(p); await base.click({ position: { x: 40, y: 12 } }); await p.keyboard.press('Control+c'); await espera(500); await p.locator('.sp-tab.on .sp-tab-x').click();
    await cria(p, 'Gestão de projetos', null, 'Condomínio'); await p.mouse.click(480, 200); await p.keyboard.press('Control+v'); await base.waitFor(); await arruma(p); await base.click({ position: { x: 40, y: 12 } }); await espera(400);
    const b = await base.boundingBox(); await p.mouse.click(b.x + b.width + 26, b.y + b.height / 2); await p.locator('.qmenu .qm-i[data-k="w-rosca"]').first().click(); await espera(900); await p.keyboard.press('Escape'); const rosca = p.locator('.react-flow__node:has(.wg-rosca)').first(); await rosca.locator('.wg-empty').waitFor(); await arruma(p);
    const r = await rosca.boundingBox(); await rosca.click({ position: { x: 5, y: 20 } }); for (let i = 0; i < 20 && (await rosca.boundingBox()).x - r.x < 60 * await zoom(p); i++) { await p.keyboard.press('Shift+ArrowRight'); await espera(60); } await p.keyboard.press('Escape'); // mais vão, para o nome DADOS caber no fio
    await enquadra(p, { x0: 50, x1: 1124, y0: 180, y1: 600, max: 0.95 }); await rosca.getByRole('button', { name: 'Conectar dados' }).click(); await p.locator('.ds-chip', { hasText: 'Do quadro' }).click(); await p.locator('select[aria-label="Origem dos dados"]').waitFor(); await longe(p); await espera(1200);
    await p.evaluate(() => { for (let e = document.querySelector('.ds-chip'); e; e = e.parentElement) e.scrollLeft = 0; }); await foto(p, 'graficos-quadro'); // o clique do robô rola o painel de lado
  },

  // A base em tabela, com o detalhe da segunda linha aberto: só o card, em tamanho dobrado
  'notion-base': async () => {
    const p = await abre(1440, 900, { deviceScaleFactor: 2 }); await cria(p, 'Gestão de projetos', 'Gestão de condomínio', 'Condomínio'); await arruma(p); await afasta(p, 'Chamados dos moradores', 'Right', 120);
    await p.locator('.nt-seg button', { hasText: 'Tabela' }).click(); await p.locator('.nt-tabela tbody tr').nth(1).click(); await p.locator('.nt-detail').waitFor(); await arruma(p);
    await p.locator('.nt-tabela').first().evaluate((n) => { for (let e = n; e && !e.classList.contains('react-flow__node'); e = e.parentElement) e.scrollTop = 0; }); await espera(400); // o clique na linha rola a tabela
    await foto(p, 'notion-base', await recorte(p.locator('.react-flow__node:has(.nt-box)').first(), 440, 300));
  },

  // Os 16 estilos, um em cada card. O quadro é montado no que o navegador guardou: à mão seriam 16 cards iguais para criar um a um
  'estilos-card': async () => {
    const p = await abre(1500, 950, { deviceScaleFactor: 2 }); await cria(p, 'Processos e pipes', 'Pipes ligados: vendas → implantação', 'Estilos do card'); const espaco = new URL(p.url()).pathname.split('/').pop(), inicio = new URL('/', p.url()).href;
    await p.goto(inicio); await p.locator('a.card.sp').first().waitFor(); await espera(600); // fora do quadro, nada regrava por cima
    await p.evaluate(({ espaco, estilos }) => {
      dispatchEvent(new Event('trama:gravar')); const k = Object.keys(localStorage).find((x) => x.endsWith(':v1')), g = JSON.parse(localStorage.getItem(k)), q = g.state.boards[espaco], cores = ['azul', 'roxo', 'verde', 'rosa', 'laranja', 'amarelo']; q.edges = [];
      q.nodes = estilos.map((e, i) => ({ id: `estilo-${i}`, type: 'card', position: { x: (i % 4) * 330, y: Math.floor(i / 4) * 270 }, width: 290, height: 230, data: { title: e.nome, text: e.dica, icon: 'ideia', color: cores[i % 6], accent: e.id || undefined, status: 'Em andamento', statusColor: 'verde', tags: [{ t: 'Q1', c: 'cinza' }], tasks: [{ t: 'Revisar', done: true }, { t: 'Publicar' }], people: ['Ana', 'Bruno'], comments: 3 } }));
      localStorage.setItem(k, JSON.stringify(g));
    }, { espaco, estilos: ESTILOS_CARD.map(({ id, nome, dica }) => ({ id, nome, dica })) });
    await p.goto(inicio); await p.locator('a.card.sp', { hasText: 'Estilos do card' }).first().click(); await p.locator('.xcard').nth(15).waitFor(); await limpa(p); await espera(900); await arruma(p); await enquadra(p, { x0: 212 }); await foto(p, 'estilos-card');
  },

  // As oito telas do app, ligadas na ordem
  'dev-telas': async () => {
    const p = await abre(1440, 900); await cria(p, 'Dev e software', 'Fluxo de telas do app (wireframe)', 'App de pedidos'); await arruma(p); await enquadra(p, { x0: 242, x1: 1102, y0: 76, y1: 812 }); await foto(p, 'dev-telas', { x: 212, y: 52, width: 920, height: 770 });
  },

  // Um fluxo colado do n8n e, ligado nele, o card que liga, executa e mostra se deu certo. O card só vive no app: aqui, com a ponte de mentira
  'automacoes-n8n': async () => {
    const p = await abre(1600, 950, { montar: comN8n, cfg: { fluxo: LEAD } }); await cria(p, 'Automações', null, 'Lead do site'); await p.mouse.move(420, 260);
    await p.evaluate((t) => { const d = new DataTransfer(); d.setData('text/plain', t); dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true })); }, JSON.stringify(LEAD)); await p.locator('.au-step').nth(4).waitFor(); await espera(600); await arruma(p);
    const fim = no(p, 'Avisar no Slack'); await fim.click({ position: { x: 60, y: 60 } }); await espera(500); const b = await fim.boundingBox(); await p.mouse.click(b.x + b.width + 26, b.y + b.height / 2); await p.locator('.qmenu .qm-i[data-k="au-n8n"]').first().click(); await p.locator('.au-row').first().click(); await p.locator('.au-exr').nth(3).waitFor(); await arruma(p);
    await enquadra(p, { x0: 270, x1: 1290, y0: 200, y1: 566 }); await p.locator('.react-flow__node:has(.au-exr)').evaluate((n) => { for (const e of [n, ...n.querySelectorAll('*')]) { e.scrollTop = 0; e.scrollLeft = 0; } }); // o clique do robô rola o card uns pontos
    await foto(p, 'automacoes-n8n', { x: 250, y: 183, width: 1060, height: 400 });
  },

  // O painel Conversas no WhatsApp, ao lado dos cards de quem fala com os moradores. A base e a rotina saem do quadro: apareceriam em tiras em volta do painel. Em tamanho dobrado
  conversas: async () => {
    const p = await abre(1440, 900, { deviceScaleFactor: 2 }); await cria(p, 'Gestão de projetos', 'Gestão de condomínio', 'Condomínio'); await arruma(p);
    for (const t of ['Chamados dos moradores', 'Rotina do síndico']) { await no(p, t).click({ position: { x: 5, y: 12 } }); await p.keyboard.press('Delete'); await no(p, t).waitFor({ state: 'detached' }); }
    await no(p, 'Fornecedores').hover(); await longe(p); // apagar com o mouse em cima deixa os outros esmaecidos até ele passar por outro card
    const ids = []; for (const t of ['Portaria e segurança', 'Fornecedores', 'Comunicação com moradores']) ids.push(await exato(p, t).getAttribute('data-id')); await enquadra(p, { sel: seletor(ids), x0: 632, x1: 960, y0: 146, y1: 826, max: 1.1 });
    await p.getByRole('button', { name: /Conversas/ }).first().click(); await p.locator('.cv-com.on').waitFor(); await longe(p); await espera(1200); await foto(p, 'conversas', { x: 604, y: 52, width: 832, height: 842 });
  },

  // Um PDF solto no quadro: o arquivo no lugar e o cartão do canto já em Concluído
  transferencias: async () => {
    const p = await abre(); await cria(p, 'Gestão de projetos', 'Projeto de arquitetura (escritório)', 'Casa Lima'); await arruma(p); await afasta(p, 'Entregáveis', 'Right', 90); await arruma(p); await enquadra(p, { x0: 212 });
    const lista = await no(p, 'Documentos para a pref').boundingBox(), solto = await p.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(new File([new Uint8Array(2.5 * 1024 * 1024)], 'planta-de-situacao.pdf', { type: 'application/pdf' })); return d; });
    const onde = { clientX: lista.x + lista.width + 60, clientY: lista.y + 10, dataTransfer: solto, bubbles: true, cancelable: true }; for (const t of ['dragenter', 'dragover', 'drop']) await p.locator('.react-flow__pane').dispatchEvent(t, onde);
    await p.locator('.react-flow__node.selected', { hasText: 'planta-de-situacao.pdf' }).waitFor(); await p.locator('.transf-card.e-ok').waitFor(); await arruma(p); if (!(await p.locator('.transf-card.e-ok').count())) throw new Error('o cartão saiu antes da foto'); await foto(p, 'transferencias');
  },

  // As três primeiras partes da Central de desenvolvimento com IA, no tamanho que dá para ler. No modelo, Pull requests entra embaixo de Deploys, os SIM não cabem entre os passos e o fio "vira pedido" passa por trás da base e corta o título
  'modelos-software': async () => {
    const p = await abre(); await cria(p, 'Dev e software', 'Central de desenvolvimento com IA', 'Central de IA'); await arruma(p); const id = (n) => n.getAttribute('data-id'), fio = p.locator(`.react-flow__edge[aria-label="Edge from ${await id(exato(p, 'Bugs'))} to ${await id(exato(p, 'Pedido no Notion'))}"]`);
    const meio = await fio.locator('path').first().evaluate((c) => { const m = c.getScreenCTM(), t = c.getTotalLength(); for (let i = 0; i < t; i += 4) { const q = c.getPointAtLength(i).matrixTransform(m); if (document.elementFromPoint(q.x, q.y)?.closest('.react-flow__edge') === c.closest('.react-flow__edge')) return { x: q.x, y: q.y }; } return null; });
    if (!meio) throw new Error('o fio "vira pedido" não está à vista'); await p.mouse.click(meio.x, meio.y); await p.keyboard.press('Delete'); await fio.waitFor({ state: 'detached' });
    for (const [t, q] of [['Tarefas', 30], ['Deploys', 30], ['Pull request', 60], ['Revisão humana', 60], ['Staging + QA', 90], ['QA ok?', 90]]) await afasta(p, exato(p, t), 'Right', q); await afasta(p, p.locator('.react-flow__node-shape', { hasText: 'Produção' }), 'Right', 150); await arruma(p);
    const ids = await p.evaluate(() => { const l = [...document.querySelectorAll('.react-flow__node')], fim = l.find((n) => n.innerText.trim().startsWith('3 · Ao vivo')).getBoundingClientRect().top; return l.filter((n) => n.getBoundingClientRect().top < fim - 2).map((n) => n.dataset.id); });
    await enquadra(p, { sel: seletor(ids), x0: 212, y1: 851 }); await foto(p, 'modelos-software'); // a parte 3 fica fora da tela, e o título dela atrás da barra
  },
};

/* ---------- roda ---------- */
const nomes = quais.length ? quais : Object.keys(FOTOS), boas = [], ruins = [], t0 = Date.now();
for (const n of nomes) {
  try { if (!FOTOS[n]) throw new Error('não conheço essa foto'); await FOTOS[n](); boas.push(n); console.log(`${n}: ok (${((Date.now() - t0) / 1000).toFixed(0)}s)`); }
  catch (e) {
    const onde = join(tmpdir(), `guia-antigas-${n}.png`); await abertas[0]?.pages()[0]?.screenshot({ path: onde }).catch(() => {});
    ruins.push(n); console.log(`${n}: FALHOU · ${String(e.message ?? e).split('\n').slice(0, 3).join(' ')} · a tela na hora: ${onde}`);
  }
  for (const c of abertas.splice(0)) await c.close().catch(() => {});
}
await navegador.close();
console.log(`guia-antigas: ${boas.length} de ${nomes.length} fotos em ${((Date.now() - t0) / 1000).toFixed(0)}s${ruins.length ? ` · faltaram: ${ruins.join(', ')}` : ''}`);
process.exit(ruins.length ? 1 : 0);
