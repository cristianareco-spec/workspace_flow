// A conversa com a IA e o Workspace da Frota na mesma tela (0.41): ela abre espaço em vez de cobrir. Confere, com cliques
// de verdade, que o cartão, a barra de comando e o zoom ficam livres ao lado dela em três tamanhos de janela, que tudo
// volta ao lugar quando ela fecha e que a câmera nunca anda enquanto a pessoa arrasta, segura o botão ou escreve num cartão.
// Usa a ponte de mentira (tests/apoio/ponte-tela.cjs). Uso: npm run build && npx vite preview --port 4173 & node tests/frota-conversa-0.41.mjs [caso ...]
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const erros = [], ok = (c, m) => { if (!c) erros.push(m); };
const JANELAS = [[1440, 900], [1180, 760], [1024, 640]]; // a última é a menor janela do app
const nav = await chromium.launch(), abrir = async (o) => { const x = await abrirTela(nav, o); return { ...x, fecha: async () => { erros.push(...x.erros); await x.fecha(); } }; };
const MINIMO = 320, TEMPO = 1150; // a conversa assenta (340 ms), o quadro anda (menos de meio segundo) e os botões voltam a valer
/** Quatro de cada vez: a máquina de teste é pequena, e medir com ela engasgada mede outra coisa. */
const aosPoucos = async (l, f) => { const fila = [...l]; await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = fila.shift());) await f(x); })); };

const tres = (F) => { const n = Date.now(); F.lista = [
  F.tarefa('a', { titulo: 'Pagamento por Pix', criada: n - 900000, atividade: 'permissao', antes: 'trabalhando', permissao: F.pedido('p1', 'npm install frete'), ...F.com(F.arqs(3, 'pix/')) }),
  F.tarefa('b', { titulo: 'Tela de login', criada: n - 800000, atividade: 'parado', resposta: 'Pronto.', ...F.com(F.arqs(3, 'login/')), passos: ['voce', 'leu', 'editou', 'terminou'].map((tipo, i) => ({ n: i + 1, tipo, alvo: i % 3 ? 'src/login/Login.tsx' : '', em: n - 60000 + i * 1000, fim: n - 59500 + i * 1000, ok: true })) }),
  F.tarefa('c', { titulo: 'Relatório mensal', criada: n - 700000, ...F.com(F.arqs(2, 'rel/')) }),
]; };
/** A maior faixa do quadro que a conversa deixou livre. Estreita demais, vale o quadro inteiro: ela só flutua por cima. */
const faixa = (p, de = '.fr-area') => p.evaluate(([min, de]) => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; };
  const A = de ? r(document.querySelector(de)) : { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, c = document.querySelector('.chat-dock'); if (!c) return { ...A, cabe: true };
  const C = r(c), e = { ...A, right: Math.min(A.right, C.left) }, d = { ...A, left: Math.max(A.left, C.right) }, m = e.right - e.left >= d.right - d.left ? e : d;
  return m.right - m.left >= min ? { ...m, cabe: true } : { ...A, cabe: false };
}, [MINIMO, de]);
const zoom = (p) => p.evaluate(() => Number((/scale\(([\d.]+)\)/.exec(document.querySelector('.fr-ws .react-flow__viewport')?.style.transform ?? '') ?? [])[1]));
/** Vazio se a peça está inteira dentro da área e nada passa por cima dela (nos cantos e no meio). */
const livre = (p, area, seletor, texto = '') => p.evaluate(([A, s, t]) => {
  const e = [...document.querySelectorAll(s)].find((x) => (!t || x.innerText.includes(t)) && x.getBoundingClientRect().width), nome = t || s; if (!e) return `${nome} não está na tela`;
  const r = e.getBoundingClientRect(); if (r.left < A.left - 1 || r.right > A.right + 1 || r.top < A.top - 1 || r.bottom > A.bottom + 1) return `${nome} saiu da área livre: ${[r.left, r.top, r.right, r.bottom].map(Math.round)} em ${[A.left, A.top, A.right, A.bottom].map(Math.round)}`;
  const X = Math.min(20, r.width / 4), Y = Math.min(16, r.height / 4); // perto dos cantos, sem cair na curva deles
  const dono = e.closest('.react-flow__node') ?? e; // a barrinha de abrir fica na beira do próprio cartão
  for (const [x, y] of [[(r.left + r.right) / 2, (r.top + r.bottom) / 2], [r.left + X, r.top + Y], [r.right - X, r.top + Y], [r.left + X, r.bottom - Y], [r.right - X, r.bottom - Y]]) { const q = document.elementFromPoint(x, y); if (!dono.contains(q)) return `${nome} está coberto em ${Math.round(x)},${Math.round(y)} por ${q?.closest('[class]')?.className}`; }
  return '';
}, [area, seletor, texto]);
/** O mesmo, com a peça ainda a caminho: a máquina de teste engasga, então espera até um segundo e meio por ela. */
const cabe = async (p, area, ...x) => { for (let i = 0; ; i++) { const m = await livre(p, area, ...x); if (!m || i > 14) return m; await espera(100); } };
const onde = (p, seletor, texto = '') => p.evaluate(([s, t]) => { const e = [...document.querySelectorAll(s)].find((x) => !t || x.innerText.includes(t)), r = e?.getBoundingClientRect(); return r ? [r.x, r.y, r.width, r.height] : null; }, [seletor, texto]);
const igual = (a, b, folga = 2) => !!a && !!b && a.every((x, i) => Math.abs(x - b[i]) <= folga), diz = (x) => JSON.stringify(x?.map(Math.round) ?? null);
/** Um ponto do quadro sem nada em cima, longe das bordas: dali dá para arrastar. */
const vazio = (p) => p.evaluate(() => { const r = document.querySelector('.fr-ws').getBoundingClientRect(); for (let y = r.top + 70; y < r.bottom - 200; y += 12) for (let x = r.left + 200; x < r.left + 520; x += 12) if ([[0, 0], [14, 0], [-14, 0], [0, 10], [0, -10]].every(([a, b]) => document.elementFromPoint(x + a, y + b)?.classList.contains('react-flow__pane'))) return [x, y]; throw new Error('o quadro não tem lugar vazio'); });
/** Clique de verdade, no meio da peça, sem o Playwright esperar nem rolar nada. */
const clicar = async (p, l) => { const b = await l.boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
/** Mede só depois de parar de andar: com o computador ocupado, a animação acaba mais tarde do que o tempo dela. */
const parou = async (p, sel) => { let antes = ''; for (let i = 0; i < 40; i++) { const agora = JSON.stringify(await onde(p, sel)); if (agora === antes) return; antes = agora; await espera(90); } };
const conversa = async (p, ms = TEMPO) => { await p.keyboard.press('Control+j'); await espera(ms); };
const paraEsquerda = async (p) => { const b = await p.locator('.chat-hd').boundingBox(); await p.mouse.move(b.x + 90, b.y + 20); await p.mouse.down(); await p.mouse.move(b.x - 200, b.y, { steps: 5 }); await p.mouse.move(20, b.y - 60, { steps: 5 }); await p.mouse.up(); await espera(TEMPO); };
const CARTAO = ['.react-flow__node-tarefa .fr-cartao', 'Pagamento por Pix'], no = (p, t) => p.locator('.react-flow__node', { hasText: t }).first();
/** A IA responde propondo tarefas, pelo caminho de verdade: a conversa roda a ferramenta. */
const iaPropoe = (p, l) => p.evaluate((l) => { let ja = false; const r = (x) => ({ note: '', raw: null, model: 'x', usage: {}, text: '', calls: [], ...x }); window.trama.ai.chat = async () => { await new Promise((f) => setTimeout(f, 300)); if (ja) return r({ text: 'Propus as tarefas.' }); ja = true; return r({ calls: [{ id: 'c1', name: 'propor_tarefa_frota', input: { projeto: 'loja', tarefas: l } }] }); }; }, l.map((t) => ({ titulo: t, pedido: `${t}, sem mexer no resto da loja e com um teste para cada regra nova.` })));
/** Cartões à vista, na faixa livre e acima da barra, com um aviso por cima. */
const tampados = async (p, quais = '') => { const A = await faixa(p); return p.evaluate(([A, quais]) => {
  const r = (e) => e.getBoundingClientRect(), avisos = [...document.querySelectorAll('.tt-avisos button')].map((e) => [e.innerText, r(e)]), pe = r(document.querySelector('.fr-comando')).top;
  return [...document.querySelectorAll(`.react-flow__node${quais}`)].flatMap((n) => { const c = r(n), x = (c.left + c.right) / 2, y = (c.top + c.bottom) / 2; if (!c.width || x < A.left || x > A.right || y < A.top || y > pe) return []; return avisos.filter(([, a]) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1).map(([t]) => `"${t}" tampa ${n.innerText.split('\n').slice(0, 2).join(' ')}`); });
}, [A, quais]); };
const pedir = async (p, texto = 'Divida em tarefas') => { await p.locator('.chat-in textarea').fill(texto); await p.locator('.chat-in textarea').press('Enter'); };

const CASOS = {
  /** O pedido do dono: em qualquer janela, a conversa e o Workspace se usam juntos. */
  async tamanhos() {
    const l = JANELAS.flatMap(([w, h]) => ['pequena', 'expandida', 'esquerda', 'esquerda expandida'].map((jeito) => ({ w, h, jeito })));
    let abriram = 0;
    await aosPoucos(l, async ({ w, h, jeito }) => {
      const nome = `${w}×${h}, conversa ${jeito}`, { p, chamadas, fecha } = await abrir({ montar: tres, onde: 'workspace', w, h, ls: jeito === 'expandida' ? { 'trama.chat.grande': '1' } : {} });
      const pecas = [['.tt-zoom'], ['.fr-comando'], ['.tt-onde'], ['.tt-ir'], CARTAO], antes = await Promise.all(pecas.map((x) => onde(p, ...x)));
      await conversa(p); if (/esquerda/.test(jeito)) await paraEsquerda(p); if (/esquerda expandida/.test(jeito)) { await p.getByRole('button', { name: 'Expandir a janela' }).click(); await espera(TEMPO); }
      const A = await faixa(p);
      if (!A.cabe) { for (const [i, x] of pecas.entries()) { const d = await onde(p, ...x); ok(igual(antes[i], d), `${nome}: não há espaço, e mesmo assim ${x.at(-1)} foi de ${diz(antes[i])} para ${diz(d)}`); } await fecha(); return; }
      abriram++;
      for (const x of [...pecas, ['.fr-comando .btn', 'Dividir'], ['.fr-comando .btn.p'], ['.tt-zoom .btn'], ['.tt-zoom [aria-label="Ver tudo"]'], ['.fr-perm .btn.p']]) { const m = await cabe(p, A, ...x); ok(!m, `${nome}: ${m}`); }
      ok(await zoom(p) >= 0.53, `${nome}: o cartão ficou pequeno demais para ler (${Math.round(await zoom(p) * 100)}%)`);
      const v = () => p.locator('.tt-zoom .mono').innerText(), v0 = await v(); await clicar(p, p.getByRole('button', { name: 'Aumentar zoom' })); await espera(400); ok(parseInt(await v()) > parseInt(v0), `${nome}: o botão de zoom não respondeu ao clique`); await clicar(p, p.getByRole('button', { name: 'Diminuir zoom' })); await espera(400);
      { const m = await cabe(p, A, ...CARTAO); ok(!m, `${nome}, depois de usar o zoom: ${m}`); }
      await clicar(p, no(p, 'Pagamento por Pix').getByRole('button', { name: 'Permitir', exact: true })); await espera(200); ok((await chamadas('responder')).length === 1, `${nome}: "Permitir" não respondeu ao clique`);
      await clicar(p, p.locator('.fr-comando textarea')); await p.keyboard.type('Trocar o rodapé'); await clicar(p, p.getByRole('button', { name: 'Começar', exact: true })); await espera(250); const c = await chamadas('criar'); ok(c.length === 1 && c[0][0].pedido === 'Trocar o rodapé', `${nome}: "Começar" não respondeu ao clique`);
      await clicar(p, p.locator('.chat-in textarea')); await p.keyboard.type('Oi'); await p.keyboard.press('Enter'); await espera(400); ok((await chamadas('ai.chat')).length === 1, `${nome}: a conversa não respondeu`);
      await fecha();
    });
    ok(abriram === 9, `a conversa devia abrir espaço em 9 das 12 situações, e abriu em ${abriram}`);
  },

  /** O cartão que a pessoa olhava continua à vista com a conversa aberta, e volta exatamente para onde estava depois. */
  async volta() {
    const puxa = (dx, dy) => async (p) => { const [x, y] = await vazio(p); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await p.mouse.move(x + dx, y + dy, { steps: 4 }); await p.mouse.up(); await espera(200); };
    await aosPoucos([
      ['câmera sem mexer', async () => {}, 'Pagamento por Pix'],
      ['depois de arrastar o quadro', puxa(60, 30), ''],
      ['depois de "Ver quem espera você"', async (p) => { await p.locator('.tt-ir').click(); await espera(700); }, 'Pagamento por Pix'],
      ['com a tarefa aberta no quadro', async (p) => { await no(p, 'Relatório mensal').locator('.fr-titulo').click(); await espera(900); }, 'Relatório mensal'],
      // a barra estreita: o mesmo texto ocupa mais linhas, e nenhuma pode ficar escondida
      ['com um pedido longo na barra', async (p) => { await p.locator('.fr-comando textarea').fill('Na tela de pagamento, some o frete antes de mostrar o total e avise quando o cupom já venceu.'); }, 'Pagamento por Pix', { w: 1024, h: 640 }],
      // a pessoa abriu a tarefa e depois empurrou o quadro: a câmera é dela, e mesmo assim a tarefa não some embaixo da conversa
      ['com a tarefa aberta na beira direita', async (p) => { await no(p, 'Relatório mensal').locator('.fr-titulo').click(); await espera(900); await puxa(330, 0)(p); }, 'Relatório mensal'],
    ], async ([nome, faz, quem, janela]) => {
      const { p, fecha } = await abrir({ montar: tres, onde: 'workspace', ...janela }); await faz(p);
      const tela = () => p.evaluate(() => document.querySelector('.fr-ws .react-flow__viewport').style.transform.match(/-?[\d.]+/g).map(Number)), a = await tela(); await conversa(p); const A = await faixa(p);
      ok(!igual(a, await tela(), 1), `${nome}: a conversa abriu e o quadro ficou parado`);
      if (quem) { const x = await cabe(p, A, '.react-flow__node-tarefa > *', quem); ok(!x, `${nome}: ${x}`); }
      const sobra = () => p.evaluate(() => { const c = document.querySelector('.fr-comando textarea'); return [c.scrollHeight - c.clientHeight, c.clientHeight]; }), [escondido, alto] = await sobra(); ok(escondido <= 1, `${nome}: ao lado da conversa, ${escondido} px do pedido ficaram escondidos na barra`);
      await conversa(p); const d = await tela(); ok(igual(a.slice(0, 2), d.slice(0, 2)) && Math.abs(a[2] - d[2]) < 0.005, `${nome}: fechou a conversa e o quadro ficou em ${d}, estava em ${a}`);
      const [resto, baixo] = await sobra(); ok(resto <= 1 && baixo <= alto, `${nome}: fechou a conversa e a barra ficou com ${baixo} px de texto`);
      for (const s of ['.fr-comando', '.tt-zoom', '.tt-ir']) { const r = await onde(p, s), fora = r && r[0] + r[2] > 1441; ok(r && !fora, `${nome}: ${s} não voltou`); }
      await fecha();
    });
  },

  /** A câmera nunca anda com o botão do mouse apertado, no meio de um arrasto nem enquanto a pessoa escreve num cartão. */
  async segura() {
    const lugar = (p) => onde(p, ...CARTAO), abre = (o = {}) => abrir({ montar: tres, onde: 'workspace', ...o });
    await aosPoucos([
      async () => { // com o quadro na mão
        const { p, fecha } = await abre(), [x0, y0] = await vazio(p); await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x0 + 40, y0 + 10, { steps: 4 }); await espera(250); const a = await lugar(p); await conversa(p); ok(igual(a, await lugar(p), 1), 'a conversa abriu e o quadro andou embaixo da mão da pessoa');
        await p.mouse.move(x0 + 50, y0 + 10, { steps: 2 }); await espera(250); const b = await lugar(p); await p.mouse.up(); await espera(TEMPO); ok(igual(b, await lugar(p), 1), 'a pessoa soltou o quadro onde queria e ele andou sozinho'); const x = await cabe(p, await faixa(p), '.fr-comando'); ok(!x, `soltou o quadro e a barra não abriu espaço: ${x}`); await fecha();
      },
      async () => { // com um cartão na mão
        const { p, fecha } = await abre(), c = await no(p, 'Relatório mensal').locator('header').boundingBox(); await p.mouse.move(c.x + 60, c.y + 4); await p.mouse.down(); await p.mouse.move(c.x + 80, c.y + 40, { steps: 5 }); await espera(250); /* o cartão alcança o cursor */ const a = await lugar(p), m = await onde(p, CARTAO[0], 'Relatório mensal'); await conversa(p);
        ok(igual(a, await lugar(p), 1) && igual(m, await onde(p, CARTAO[0], 'Relatório mensal'), 1), 'com um cartão na mão, a conversa abriu e o quadro andou'); await p.mouse.up(); await espera(TEMPO); ok(igual(m, await onde(p, CARTAO[0], 'Relatório mensal'), 1), 'a pessoa soltou o cartão e ele foi parar em outro lugar'); await fecha();
      },
      async () => { // escrevendo num cartão: sem IA ligada, a conversa abre e o cursor continua no campo
        const { p, fecha } = await abre({ cfg: { semIA: true } }); await no(p, 'Tela de login').locator('.fr-titulo').click(); await espera(900); const campo = p.locator('.tt-aberto textarea'); await campo.click(); await p.keyboard.type('Troque a cor'); const a = await onde(p, '.tt-aberto'); await conversa(p, 500); await p.keyboard.type(' do botão'); await espera(700);
        ok(igual(a, await onde(p, '.tt-aberto'), 1), `a pessoa escrevia no cartão e ele andou de ${diz(a)} para ${diz(await onde(p, '.tt-aberto'))}`); ok(await campo.inputValue() === 'Troque a cor do botão', 'o que a pessoa escrevia se perdeu'); await conversa(p); ok(igual(a, await onde(p, '.tt-aberto'), 1), 'fechou a conversa e o cartão em que a pessoa escrevia andou'); await fecha();
      },
      async () => { // arrastando a própria conversa: o quadro espera ela parar
        const { p, fecha } = await abre(); await conversa(p); const a = await lugar(p), z = await onde(p, '.fr-comando'), b = await p.locator('.chat-hd').boundingBox(); await p.mouse.move(b.x + 90, b.y + 20); await p.mouse.down(); await p.mouse.move(400, 300, { steps: 6 }); await espera(700);
        ok(igual(a, await lugar(p), 1) && igual(z, await onde(p, '.fr-comando'), 1), 'o quadro andou enquanto a pessoa arrastava a conversa'); await p.mouse.move(20, 200, { steps: 6 }); await p.mouse.up(); await espera(TEMPO); const x = await cabe(p, await faixa(p), ...CARTAO); ok(!x, `a pessoa soltou a conversa na esquerda: ${x}`); await fecha();
      },
      async () => { // a pessoa pega o quadro no meio do caminho: ele para na hora
        const { p, fecha } = await abre(), v = await vazio(p); await p.keyboard.press('Control+j'); await espera(420); await p.mouse.move(...v); await p.mouse.down(); await espera(60); const a = await lugar(p); await espera(500); ok(igual(a, await lugar(p), 1), 'a pessoa segurou o quadro e ele continuou andando'); await p.mouse.up(); await fecha();
      },
    ], (f) => f());
  },

  /** Clique duplo devagar em "Dividir com a IA": a barra anda para o lado e o segundo clique não pode cair em "Começar". */
  async duplo() {
    await aosPoucos([330, 380, 430, 480, 540, 620], async (ms) => {
      const { p, chamadas, fecha } = await abrir({ montar: tres, onde: 'workspace', cfg: { semIA: true } }); await p.locator('.fr-comando textarea').fill('Loja completa'); const b = await p.getByRole('button', { name: 'Dividir com a IA' }).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      await p.mouse.click(x, y); await espera(ms); await p.mouse.click(x, y); await espera(300); ok((await chamadas('criar')).length === 0, `o segundo clique (${ms} ms) começou uma tarefa sem a pessoa querer`); await fecha();
    });
  },

  /** Quem pediu menos movimento vê as coisas já no lugar novo, sem nada andar. */
  async quieto() {
    const filma = (p, s, t) => p.evaluate(async ([s, t]) => { const l = new Set(), t0 = performance.now(); while (performance.now() - t0 < 1300) { await new Promise(requestAnimationFrame); const e = [...document.querySelectorAll(s)].find((x) => !t || x.innerText.includes(t)); if (e) { const r = e.getBoundingClientRect(); l.add([r.x, r.y, r.width].map(Math.round).join('/')); } } return [...l]; }, [s, t]);
    await aosPoucos([['menos movimento', { reducedMotion: 'reduce' }], ['modo leve', { ls: { 'trama-leve': 'sempre' } }]].flatMap((x) => ['workspace', 'quadro'].map((o) => [...x, o])), async ([nome, o, tela]) => {
      const { p, fecha } = await abrir({ montar: tres, onde: tela, ...o });
      if (tela === 'quadro') { await p.locator('.fr-cartao', { hasText: 'Tela de login' }).locator('.fr-titulo').click(); await espera(400); }
      const pecas = tela === 'quadro' ? [['.fr-painel']] : [CARTAO, ['.fr-comando'], ['.tt-zoom'], ['.tt-ir']];
      for (const vez of ['abrir', 'fechar']) { const f = Promise.all(pecas.map((x) => filma(p, ...x))); await p.keyboard.press('Control+j'); for (const [i, v] of (await f).entries()) ok(v.length <= 2, `${nome}: ao ${vez} a conversa, ${pecas[i].at(-1)} passou por ${v.length} lugares`); }
      if (tela === 'workspace') for (const b of ['Aumentar zoom', 'Ver tudo']) { const f = filma(p, ...CARTAO); await p.getByRole('button', { name: b }).click(); const v = await f; ok(v.length <= 2, `${nome}: "${b}" andou por ${v.length} lugares`); }
      await fecha();
    });
  },

  /** Janelas: as novas nascem ao lado da conversa, e as abertas saem de baixo dela e voltam depois. */
  async janelas() {
    const { p, fecha } = await abrir({ montar: tres, onde: 'workspace' }), jan = p.locator('.jn'), emJanela = async (t) => { await no(p, t).hover(); await no(p, t).getByRole('button', { name: 'Abrir numa janela' }).first().click(); await espera(500); };
    await emJanela('Relatório mensal'); const a = await onde(p, '.jn'); await conversa(p); let A = await faixa(p), x = await cabe(p, A, '.jn', 'Relatório mensal'); ok(!x, `a janela que já estava aberta: ${x}`);
    await conversa(p); ok(igual(a, await onde(p, '.jn')), `fechou a conversa e a janela ficou em ${diz(await onde(p, '.jn'))}, estava em ${diz(a)}`);
    await jan.getByRole('button', { name: 'Fechar janela' }).click(); await espera(300); await conversa(p); A = await faixa(p); await emJanela('Pagamento por Pix'); x = await cabe(p, A, '.jn', 'Pagamento por Pix'); ok(!x, `janela nova com a conversa aberta: ${x}`);
    await clicar(p, jan.getByRole('button', { name: 'Tela cheia' })); await espera(300); x = await cabe(p, A, '.jn', 'Pagamento por Pix'); ok(!x, `tela cheia com a conversa aberta: ${x}`); const b = await onde(p, '.jn'); ok(b[2] > A.right - A.left - 4, `tela cheia ocupou ${Math.round(b[2])} de ${Math.round(A.right - A.left)} px`);
    await clicar(p, jan.getByRole('button', { name: 'Fechar janela' })); ok(await jan.waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false), 'o X da janela não respondeu ao lado da conversa'); await fecha();
  },

  /** A IA propõe: a câmera traz as propostas e o projeto delas. Se a pessoa está usando o quadro, um botão espera por ela. */
  async propostas() {
    const pronta = (F) => { F.lista = [F.tarefa('b', { titulo: 'Tela de login', atividade: 'parado', resposta: 'Pronto.', ...F.com(F.arqs(3, 'login/')) }), F.tarefa('c', { titulo: 'Relatório mensal', ...F.com(F.arqs(2, 'rel/')) })]; }, T = ['Aviso de estoque', 'Cupom de desconto', 'Frete por região'];
    const todas = async (p, nome) => { const A = await faixa(p); for (const t of T) { const x = await cabe(p, A, '.react-flow__node-proposta .fr-cartao', t); ok(!x, `${nome}: ${x}`); } const x = await cabe(p, A, '.react-flow__node-projeto > *'); ok(!x, `${nome}: ${x}`); };
    await aosPoucos([
      ...[[1440, 900], [1280, 720]].map(([w, h]) => async () => { const { p, fecha } = await abrir({ montar: pronta, onde: 'workspace', w, h }); await iaPropoe(p, T); await conversa(p); await pedir(p); await p.getByText('Propus as tarefas').waitFor(); await espera(TEMPO); await todas(p, `a IA propôs em ${w} px`); ok(await p.getByRole('button', { name: /propostas? da IA/ }).count() === 0, 'com as propostas já à vista, o botão que leva até elas sobra'); await fecha(); }),
      // alguém espera uma decisão e o cursor está no quadro: o "Permitir" não foge, e o botão leva quando a pessoa quiser
      async () => {
        const { p, fecha } = await abrir({ montar: tres, onde: 'workspace' }); await iaPropoe(p, T); await conversa(p); await p.locator('.chat-in textarea').fill('Divida em tarefas'); const b = await onde(p, ...CARTAO); await p.mouse.move(b[0] + 40, b[1] + 40); await p.keyboard.press('Enter'); await p.getByText('Propus as tarefas').waitFor(); await espera(TEMPO);
        ok(igual(b, await onde(p, ...CARTAO), 3), `a pessoa ia responder a uma permissão e o cartão andou de ${diz(b)} para ${diz(await onde(p, ...CARTAO))}`); const v = p.getByRole('button', { name: 'Ver as 3 propostas da IA' }); ok(await v.count() === 1, 'a câmera ficou parada e ninguém avisou das propostas'); if (await v.count()) { await clicar(p, v); await espera(900); await todas(p, 'pelo botão'); } await fecha();
      },
      // na menor janela não cabem todas ao lado da conversa: o botão conta as que ficaram de fora, troca de lado e não tampa nenhuma
      ...[[T, 2, 'Ver a outra proposta da IA', 'Ver as outras 2 propostas da IA'], [[...T, 'Busca no catálogo', 'Avaliações'], 3, 'Ver as outras 2 propostas da IA', 'Ver as outras 3 propostas da IA']].map(([l, cabem, ida, volta]) => async () => {
        const { p, fecha } = await abrir({ montar: pronta, onde: 'workspace', w: 1024, h: 640 }); await iaPropoe(p, l); await conversa(p); await pedir(p); await p.getByText('Propus as tarefas').waitFor(); await espera(TEMPO + 700);
        const vistas = async () => { const A = await faixa(p), v = []; for (const t of l) if (!await livre(p, A, '.react-flow__node-proposta .fr-cartao', t)) v.push(t); return v; }, a = await vistas(), outras = l.filter((t) => !a.includes(t)); ok(a.length === cabem, `na menor janela, das ${l.length} propostas, à vista: ${a.join(', ') || 'nenhuma'}`);
        for (const [nome, quais] of [[ida, outras], [volta, a]]) { const b = p.getByRole('button', { name: nome }); if (await b.count() !== 1) { erros.push(`faltou o botão "${nome}"`); break; } await clicar(p, b); await espera(TEMPO + 700); const d = await vistas(); ok(quais.every((t) => d.includes(t)), `"${nome}" mostrou ${d.join(', ') || 'nenhuma'}`); }
        await conversa(p, TEMPO + 700); await todas(p, 'fechou a conversa na menor janela'); ok(await p.getByRole('button', { name: /propostas? da IA/ }).count() === 0, 'todas à vista, e o botão ficou'); await fecha();
      }),
    ], (f) => f());
  },

  /** O aviso que aparece no alto do quadro não tampa o cartão que a câmera escolheu mostrar: o lugar dele já estava guardado. */
  async avisos() {
    const l = ['Aviso de estoque', 'Cupom de desconto', 'Frete por região'], ve = async (p, nome, quais) => { const t = await tampados(p, quais); ok(!t.length, `${nome}: ${t.join('; ')}`); };
    await aosPoucos([
      ...JANELAS.map(([w, h]) => async () => { const { p, fecha } = await abrir({ onde: 'workspace', w, h }); await conversa(p, TEMPO + 700); await ve(p, `no site, em ${w} px, com a proposta de exemplo`); await fecha(); }),
      ...[[1180, 760], [1024, 640]].map(([w, h]) => async () => {
        const { p, fecha } = await abrir({ montar: tres, onde: 'workspace', w, h }); await iaPropoe(p, l); await conversa(p); await pedir(p); await p.getByText('Propus as tarefas').waitFor(); await espera(TEMPO + 700); await ve(p, `chegaram as propostas em ${w} px`, '-proposta');
        await clicar(p, p.getByRole('button', { name: /Ver quem espera você/ })); await espera(TEMPO + 700); await ve(p, `foi até quem espera em ${w} px`, '[data-id="t:a"]'); const x = await cabe(p, await faixa(p), '.react-flow__node-tarefa .fr-cartao', 'Pagamento por Pix'); ok(!x, `foi até quem espera em ${w} px: ${x}`); await fecha();
      }),
    ], (f) => f());
  },

  /** Dentro de uma tarefa ou de um projeto, a proposta que chegou avisa e leva de volta à teia. */
  async dentro() {
    const T = ['Aviso de estoque', 'Cupom de desconto'];
    await aosPoucos([['/frota?dentro=t:b', 1440, 900], ['/frota?dentro=p:/p/loja', 1180, 760], ['/frota?dentro=t:b', 1024, 640], ['/frota?dentro=p:/p/loja', 1024, 640]], async ([u, w, h]) => {
      const { p, fecha } = await abrir({ montar: tres, onde: u, w, h }), b = p.getByRole('button', { name: 'Ver as 2 propostas da IA' }); ok(await p.getByRole('button', { name: /propostas? da IA/ }).count() === 0, `${u}: sem proposta, o botão não devia existir`);
      await iaPropoe(p, T); await conversa(p); await pedir(p); await p.getByText('Propus as tarefas').waitFor(); await espera(400); const A = await faixa(p); for (const s of [['.tt-avisos button', 'propostas da IA'], ['.tt-onde'], ['.fr-comando'], ['.tt-zoom']]) { const x = await cabe(p, A, ...s); ok(!x, `${u} em ${w} px: ${x}`); } await espera(900); { const t = await tampados(p); ok(!t.length, `${u} em ${w} px: ${t.join('; ')}`); }
      await clicar(p, b); await espera(1500); ok(!/dentro=/.test(p.url()), `${u}: o botão não voltou à teia`); const A2 = await faixa(p), x = await Promise.all(T.map((t) => cabe(p, A2, '.react-flow__node-proposta .fr-cartao', t))), faltou = x.filter(Boolean); /* na menor janela uma de cada vez, e o botão conta a outra */ ok(w > 1024 ? !faltou.length : faltou.length < T.length && (!faltou.length || await p.getByRole('button', { name: 'Ver a outra proposta da IA' }).count() === 1), `${u} em ${w} px, de volta à teia: ${faltou.join('; ')}`); await fecha();
    });
    const { p, fecha } = await abrir({ onde: '/frota?dentro=p:exemplo' }); ok(await p.getByRole('button', { name: 'Ver a proposta da IA' }).count() === 1, 'no site, com uma proposta só, o botão fala no singular'); await fecha();
  },

  /** No Quadro, a conversa (por "Conferir com a IA" ou pelo atalho) abre por cima do painel da tarefa: os dois precisam caber, com todos os botões. */
  async painel() {
    await aosPoucos(JANELAS.flatMap((j) => ['Tela de login', 'Relatório mensal'].map((t) => [...j, t])), async ([w, h, t]) => {
      const { p, fecha } = await abrir({ montar: tres, w, h }), nome = `painel de "${t}" em ${w} px`; await p.locator('.fr-cartao', { hasText: t }).locator('.fr-titulo').click(); await espera(600); const a = await onde(p, '.fr-painel');
      const confere = p.locator('.fr-painel').getByRole('button', { name: /Conferir com a IA/ }); if (await confere.count()) { await confere.click(); await espera(TEMPO); } else await conversa(p); await parou(p, '.fr-painel'); const A = await faixa(p, ''); for (const s of [['.fr-painel'], ['.fr-painel [aria-label="Fechar"]'], ['.fr-painel h2'], ['.fr-painel [role="tab"]', 'Mudanças']]) { const x = await cabe(p, A, ...s); ok(!x, `${nome}: ${x}`); }
      const r = await onde(p, '.fr-painel'); ok(r[2] >= 320, `${nome}: o painel ficou com ${Math.round(r[2])} px`); await clicar(p, p.locator('.fr-painel').getByRole('tab', { name: /Mudanças/ })); await espera(200); ok(await p.locator('.fr-painel .fr-arqs').count() === 1, `${nome}: a aba não respondeu ao clique`);
      // ou para na beira do menu, ou cobre o menu inteiro: nunca corta os nomes de lá no meio; no terminal também, que é mais largo
      for (const aba of ['Terminal', 'Resumo']) { await clicar(p, p.locator('.fr-painel').getByRole('tab', { name: aba })); await espera(500); const [x] = await onde(p, '.fr-painel'), m = await onde(p, '.sb'), sobra = m[0] + m[2] - x; ok(sobra <= 1 || x <= 1, `${nome}: em "${aba}" ele cortou o menu no meio, cobrindo ${Math.round(sobra)} px`); }
      const tampados = await p.evaluate(() => [...document.querySelectorAll('.fr-painel button')].filter((b) => { if (!b.getBoundingClientRect().width) return false; b.scrollIntoView({ block: 'nearest' }); /* o painel rola quando a janela é baixa */ const r = b.getBoundingClientRect(); return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).map((b) => b.innerText || b.ariaLabel)); ok(!tampados.length, `${nome}: botões tampados: ${tampados.join(', ')}`);
      await p.keyboard.press('Control+j'); await espera(TEMPO); ok(igual(a, await onde(p, '.fr-painel')), `${nome}: fechou a conversa e o painel ficou em ${diz(await onde(p, '.fr-painel'))}, estava em ${diz(a)}`); await fecha();
    });
  },
  /** No Quadro, cada coluna pode ser vista inteira ao lado da conversa, sem ficar embaixo dela. */
  async quadro() {
    await aosPoucos([[1440, 900], [1280, 720], [1024, 640]], async ([w, h]) => {
      const { p, fecha } = await abrir({ onde: 'quadro', w, h }), nome = `Quadro em ${w}×${h}`; await p.locator('.fr-col').nth(3).waitFor(); await espera(500);
      const tapadas = () => p.evaluate(async () => {
        const q = document.querySelector('.fr-quadro'), c = document.querySelector('.chat-dock')?.getBoundingClientRect(), r = [];
        for (const col of q.children) { col.scrollIntoView({ inline: 'nearest', block: 'nearest' }); q.scrollLeft = Math.min(q.scrollLeft + Math.max(0, col.getBoundingClientRect().right - (c ? c.left : innerWidth) + 1), q.scrollWidth); await new Promise((x) => setTimeout(x, 40)); const b = col.getBoundingClientRect(); if (c && b.right > c.left + 1 && b.left < c.right - 1) r.push(col.getAttribute('aria-label')); }
        q.scrollLeft = 0; return r;
      });
      const antes = await p.evaluate(() => [...document.querySelectorAll('.fr-col')].map((e) => Math.round(e.getBoundingClientRect().width)));
      await conversa(p); if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/quadro-conversa-${w}.png` });
      ok((await tapadas()).length === 0, `${nome}: colunas embaixo da conversa: ${await tapadas()}`); await p.keyboard.press('Control+j'); await espera(TEMPO);
      const depois = await p.evaluate(() => [...document.querySelectorAll('.fr-col')].map((e) => Math.round(e.getBoundingClientRect().width))); ok(antes.join() === depois.join(), `${nome}: fechou a conversa e as colunas ficaram com ${depois}, eram ${antes}`); await fecha();
    });
  },
};

const quais = process.argv.slice(2).filter((x) => x in CASOS), t0 = Date.now();
for (const n of quais.length ? quais : Object.keys(CASOS)) try { await CASOS[n](); } catch (e) { erros.push(`${n}: ${String(e.message ?? e).split('\n').slice(0, 3).join(' | ')}`); }
await nav.close(); console.log(JSON.stringify({ erros, casos: quais.length || Object.keys(CASOS).length, segundos: Math.round((Date.now() - t0) / 1000) }, null, 1)); process.exit(erros.length ? 1 : 0);
