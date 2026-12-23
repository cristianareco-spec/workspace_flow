// Equipe de novelos na tela (0.36): montar a equipe e o revisor no criador, o chefe mostra o plano, passa uma
// parte para o ajudante (que só recebe as ferramentas dos dois), o Fiscal confere e deixa o parecer no card,
// desfazer tudo desfaz também o que o ajudante fez, e a ficha conta passou/recebeu/conferiu.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/novelos-equipe-tela-0.36.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import { ateABarra } from './util-quadro.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1600, height: 950 }, deviceScaleFactor: out && !process.env.GUIA ? 2 : 1, reducedMotion: 'reduce' });
ctx.setDefaultTimeout(40000);
const foto = async (p, n) => { if (!out) return; await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${n}.png` }); };

const p0 = await ctx.newPage();
await p0.goto('http://localhost:4173/');
await p0.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p0.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p0.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click(); // 0.37: os exemplos ficam atrás do montador
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await p0.waitForTimeout(2000);
await p0.close();

const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 200)); });
await p.addInitScript(() => {
  const chave = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1'));
  const w = window;
  localStorage.setItem('trama.integrar.visto', '1');
  w.__chats = []; w.__turnos = {};
  const nada = () => () => {};
  const async0 = async () => undefined;
  const esp = () => JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(chave)).state.spaces[0].id;
  const resp = (text, calls = []) => ({ text, calls, note: '', raw: null, model: 'x', usage: { input: 300, output: 30 } });
  // Roteiro por novelo: quem fala é lido das instruções ("Você agora é X").
  const roteiro = (req) => {
    const quem = (req.sistemaExtra.match(/Você agora é ([^,]+),/) || [])[1];
    const i = (w.__turnos[quem] = (w.__turnos[quem] || 0) + 1);
    w.__chats.push({ quem, ferramentas: req.ferramentas, equipe: /## Sua equipe/.test(req.sistemaExtra), pedido: req.messages[0].text });
    if (w.__fase2) {
      if (quem === 'Zé') return w.__turnos[quem] % 2 ? resp('', [{ id: 'z' + i, name: 'criar_elementos', input: { espaco_id: esp(), elementos: [{ tipo: 'nota', texto: 'Segunda' }] } }]) : resp('Fiz a segunda.');
      if (quem === 'Lupa' && w.__segura) return new Promise((r) => { w.__solta = () => r(resp('APROVADO')); });
      if (quem === 'Lupa') return resp('Acho que está ok, mas AJUSTAR: falta a data.');
    }
    if (quem === 'Zé') {
      const pingo = (req.sistemaExtra.match(/Pingo \(novelo_id ([^)]+)\)/) || [])[1];
      if (i === 1) return resp('Vou planejar.', [{ id: 'a1', name: 'mostrar_plano', input: { passos: ['Ler o pipe', 'Pedir a nota ao Pingo', 'Deixar a minha nota'] } }, { id: 'a2', name: 'marcar_passo', input: { numero: 1 } }]);
      if (i === 2) return resp('', [{ id: 'a3', name: 'passar_para_novelo', input: { novelo_id: pingo, pedido: 'Crie uma nota com o resumo do pipe' } }]);
      if (i === 3) return resp('', [{ id: 'a4', name: 'marcar_passo', input: { numero: 2 } }, { id: 'a5', name: 'criar_elementos', input: { espaco_id: esp(), elementos: [{ tipo: 'nota', texto: 'Do Zé' }] } }, { id: 'a6', name: 'marcar_passo', input: { numero: 3 } }]);
      return resp('Relatório: Pingo fez o resumo e eu deixei uma nota.');
    }
    if (quem === 'Pingo') {
      if (i === 1) return resp('', [{ id: 'b1', name: 'criar_elementos', input: { espaco_id: esp(), elementos: [{ tipo: 'nota', texto: 'Do Pingo' }] } }, { id: 'b2', name: 'passar_para_novelo', input: { novelo_id: 'x', pedido: 'y' } }]);
      return resp('Fiz a nota do resumo.');
    }
    if (quem === 'Lupa') return resp('APROVADO\n- As duas notas cumprem o pedido.');
    return resp('?');
  };
  const fixo = {
    platform: 'linux',
    win: { theme: () => {} },
    state: {
      load: () => { const s = chave && (dispatchEvent(new Event('trama:gravar')), localStorage).getItem(chave); if (!s) return null; const o = JSON.parse(s); o.state.welcomed = true; return JSON.stringify(o); },
      save: (j) => { if (chave) localStorage.setItem(chave, j); },
      saveNow: (j) => { if (chave) localStorage.setItem(chave, j); }, // 0.40: o que o app grava ao sair da página
    },
    ai: {
      status: async () => ({ anthropic: true, openai: false, gemini: false, encrypted: true }),
      chat: async (req) => roteiro(req),
      onDelta: nada, abort: () => {}, models: async () => [], setKey: async () => true,
    },
    agents: { status: async () => [], limites: async () => ({}), onDelta: nada, abort: () => {}, run: async () => ({ text: '', tokens: 0 }) },
    mcp: { onCall: () => () => {}, installClaudeDesktop: async0 },
  };
  const prox = (base) => new Proxy(base, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^on[A-Z]/.test(k) ? nada : prox(async0)), apply: () => Promise.resolve(undefined) });
  w.trama = new Proxy(fixo, { get: (t, k) => (k in t ? (typeof t[k] === 'object' ? new Proxy(t[k], { get: (o, kk) => (kk in o ? o[kk] : /^on[A-Z]/.test(String(kk)) ? nada : async0) }) : t[k]) : prox(function () {})) });
});
await p.goto('http://localhost:4173/novelos');
await p.waitForSelector('.nv-oficios', { timeout: 8000 });

const criar = async (modelo, nome, extra) => {
  await p.getByRole('button', { name: `Usar o modelo ${modelo}` }).click();
  const j = p.getByRole('dialog', { name: 'Criar um novelo' });
  await j.getByLabel(/^Nome/).fill(nome);
  if (extra) await extra(j);
  await j.getByRole('button', { name: /Pronto/ }).click();
  if (nome === 'Zé') { r.pronto = await j.locator('.nv-cri-retrato').innerText(); await foto(p, 'equipe-02-pronto'); }
  await j.getByRole('button', { name: 'Criar novelo', exact: true }).click();
  await p.waitForTimeout(300);
};
await criar('Fiscal', 'Lupa');
await criar('Despachante', 'Pingo');
await criar('Despachante', 'Zé', async (j) => {
  await j.getByRole('button', { name: /Onde e quanto/ }).first().click();
  await j.getByRole('checkbox', { name: 'Pingo' }).check();
  ok(!(await j.getByRole('checkbox', { name: 'Lupa' }).count()), 'Fiscal não entra na equipe');
  await j.getByLabel('Revisor').selectOption({ label: 'Lupa' });
  await foto(p, 'equipe-01-criar');
});
ok(/Equipe: Pingo/.test(r.pronto) && /Revisor: Lupa/.test(r.pronto), 'pronto mostra equipe e revisor: ' + r.pronto);
const membroZe = p.locator('.nv-membro', { hasText: 'Zé' }).filter({ hasNot: p.locator('b', { hasText: 'Zé do' }) }).last();
r.membro = await membroZe.locator('.nv-membro-eq').innerText();
ok(/equipe de 1/.test(r.membro) && /revisor: Lupa/.test(r.membro), 'membro mostra equipe: ' + r.membro);

await membroZe.getByRole('button', { name: 'Chamar num espaço' }).click();
await p.locator('.nv-esp').first().click();
await p.waitForSelector('.nv-el', { timeout: 8000 });
await p.waitForTimeout(800);
// Conta no quadro guardado: na tela só existe o que aparece, e o número muda com o zoom.
const quantos = () => p.evaluate(() => { dispatchEvent(new Event('trama:gravar')); const k = Object.keys(localStorage).find((x) => x.endsWith(':v1')); return Object.values(JSON.parse(localStorage.getItem(k)).state.boards).reduce((n, q) => n + q.nodes.length, 0); });
const nos0 = await quantos();
const card = p.locator('.nv-el');
await card.getByLabel(/Pedido para/).fill('Resuma o pipe em notas');
await card.getByLabel(/Pedido para/).press('Enter');

await p.waitForSelector('.nv-el .nv-parecer.ok', { timeout: 15000 }).catch(async () => { console.log(JSON.stringify(await p.evaluate(() => ({ c: window.__chats.map((x) => x.quem), t: JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1')))).state.trabalhos.map((t) => ({ n: t.novelo, s: t.status, f: t.fiscal, pai: !!t.pai, par: t.parecer, r: t.resposta, ps: t.passos.map((x) => x.tipo + ':' + x.texto.slice(0, 80)) })) })))); });
const chats = await p.evaluate(() => window.__chats);
r.quem = chats.map((c) => c.quem).join(',');
const ze = chats.find((c) => c.quem === 'Zé'), pingo = chats.find((c) => c.quem === 'Pingo'), lupa = chats.find((c) => c.quem === 'Lupa');
ok(ze && ze.ferramentas.includes('passar_para_novelo') && ze.ferramentas.includes('mostrar_plano') && ze.equipe, 'chefe recebe equipe e plano');
ok(pingo && !pingo.ferramentas.includes('passar_para_novelo') && pingo.ferramentas.every((f) => ze.ferramentas.includes(f)), 'ajudante só com ferramentas dos dois: ' + pingo?.ferramentas);
ok(lupa && !lupa.ferramentas.includes('criar_elementos') && /Do Pingo/.test(lupa.pedido) && /Do Zé/.test(lupa.pedido), 'Fiscal só lê e vê as mudanças dos dois');
r.nos1 = await quantos();
ok(r.nos1 === nos0 + 2, `duas notas criadas: ${nos0} → ${r.nos1}`);
r.plano = await card.locator('.nv-plano').textContent(); // de longe (0.40) o card esconde os textos miúdos, que continuam lá
ok(/3\/3/.test(r.plano) && /Pedir a nota ao Pingo/.test(r.plano), 'plano completo: ' + r.plano.replace(/\s+/g, ' '));
r.ajudante = await card.locator('.nv-ajud').innerText();
ok(/Pingo/.test(r.ajudante), 'ajudante no card: ' + r.ajudante.replace(/\s+/g, ' '));
r.parecer = await card.locator('.nv-parecer').textContent();
ok(/lupa/i.test(r.parecer) && /cumprem/.test(r.parecer), 'parecer no card: ' + r.parecer.replace(/\s+/g, ' '));
const ts = await p.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); return JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state.trabalhos; });
const pingoTb = ts.find((t) => t.pai && !t.fiscal && t.passos.some((x) => x.ferramenta === 'passar_para_novelo'));
ok(pingoTb && pingoTb.passos.some((x) => x.tipo === 'negado'), 'ajudante sem equipe não passa adiante');
const barra = await ateABarra(p);
r.barra = barra.texto.replace(/\s+/g, ' ');
ok((await p.locator('.ag-revisa').count()) === 1 && /Zé deixou 2 mudanças/.test(r.barra) && /1 ajudante/.test(r.barra), 'uma barra por entrega: ' + r.barra);
await barra.voltar();
await foto(p, 'equipe-03-card');
if (process.env.GUIA) { // o print da Ajuda chega perto do card, e o quadro volta para onde estava
  const c = await card.boundingBox(); await p.mouse.move(c.x + c.width / 2, c.y); await p.keyboard.down('Control'); for (let i = 0; i < 12 && (await card.boundingBox()).width < 330; i++) { await p.mouse.wheel(0, -60); await p.waitForTimeout(60); } await p.keyboard.up('Control');
  await p.mouse.move(5, 500); await foto(p, 'equipe-06-perto'); await p.getByRole('button', { name: 'Ajustar à tela' }).click(); await p.waitForTimeout(600);
}
if (process.env.DBG) console.log(JSON.stringify(await p.evaluate(() => { const st = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1')))).state; const tb = st.trabalhos.find((t) => t.pai && !t.fiscal); const [k, q] = Object.entries(tb.reg)[0]; const [id, m] = Object.entries(q.nos)[0]; const agora = st.boards[k].nodes.find((n) => n.id === id); return { k, depois: m.depois, agora }; })));
await card.getByRole('button', { name: 'Desfazer tudo' }).click();
await p.waitForTimeout(600);
r.nos2 = await quantos();
if (process.env.DBG) console.log('APOS', JSON.stringify(await p.evaluate(() => JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((k) => k.endsWith(':v1')))).state.trabalhos.map((t) => ({ id: t.id, pai: t.pai, ini: t.inicio, s: t.status, f: t.fiscal, reg: Object.values(t.reg).map((q) => Object.keys(q.nos)) }))))); r.notas = await p.locator('.react-flow__node', { hasText: /Do (Zé|Pingo)/ }).allInnerTexts(); r.toast = await p.locator('body').innerText().then((t) => (t.match(/Desfeito[^\n]*|Trabalho desfeito/) || [''])[0]);
ok(r.nos2 === nos0, `desfazer tirou as duas notas: ${r.nos2}`);

// Segundo trabalho: o Fiscal não abre com APROVADO claro, então pede ajuste; quem aprova é você.
await p.evaluate(() => { window.__fase2 = true; window.__turnos = {}; });
await card.getByLabel(/Pedido para/).fill('Mais uma nota');
await card.getByLabel(/Pedido para/).press('Enter');
await p.waitForSelector('.nv-el .nv-parecer.ajustar', { timeout: 15000 });
r.parecer2 = await card.locator('.nv-parecer').innerText();
ok(/ajust/i.test(r.parecer2), 'sem APROVADO claro vira ajuste: ' + r.parecer2.replace(/\s+/g, ' '));
ok(await card.getByRole('button', { name: 'Aprovar' }).isEnabled(), 'você ainda pode aprovar');
await foto(p, 'equipe-05-ajustar');
await card.getByRole('button', { name: 'Aprovar' }).click();
await p.waitForTimeout(400);
ok(await card.locator('.nv-st.st-aprovado').count() >= 1, 'aprovado por você');
r.segunda = await p.locator('.react-flow__node', { hasText: 'Segunda' }).count(); r.nosF = await quantos(); ok(r.nosF === nos0 + 1, 'a nota fica: ' + r.segunda + ' / ' + r.nosF);

// Terceiro: desfazer enquanto o Fiscal ainda confere (não pode travar nem mentir no aviso).
await p.evaluate(() => { window.__turnos = {}; window.__segura = true; });
const nos3 = await quantos();
await card.getByLabel(/Pedido para/).fill('Outra nota');
await card.getByLabel(/Pedido para/).press('Enter');
await p.waitForSelector('.nv-el .nv-parecer.conf', { timeout: 15000 });
await card.getByRole('button', { name: 'Desfazer tudo' }).click();
await p.waitForTimeout(500);
r.toast3 = await p.locator('body').innerText().then((t) => (t.match(/Trabalho desfeito|Não deu para desfazer/) || [''])[0]);
ok(r.toast3 === 'Trabalho desfeito', 'desfaz mesmo com o Fiscal conferindo: ' + r.toast3);
ok(await quantos() === nos3, 'a nota saiu');
await p.evaluate(() => window.__solta?.());
await p.waitForTimeout(500);
ok(await card.locator('.nv-st.st-desfeito').count() >= 1, 'continua desfeito depois que o Fiscal responde');
ok(!(await card.locator('.nv-parecer.ok').count()), 'parecer tardio não aparece como aprovado');

await p.goto('http://localhost:4173/novelos');
await p.waitForSelector('.nv-membro');
const fichaDe = async (nome) => (await p.locator('.nv-membro', { has: p.locator('b', { hasText: new RegExp(`^${nome}$`) }) }).locator('.nv-ficha2').innerText()).replace(/\s+/g, ' ');
r.fZe = await fichaDe('Zé'); r.fPingo = await fichaDe('Pingo'); r.fLupa = await fichaDe('Lupa');
ok(/Passou 1/i.test(r.fZe) && /Fiscal ok 1/i.test(r.fZe) && /Ajustes 1/i.test(r.fZe), 'ficha do Zé: ' + r.fZe);
ok(/Recebeu 1/i.test(r.fPingo), 'ficha do Pingo: ' + r.fPingo);
ok(/Conferiu 3/i.test(r.fLupa), 'ficha da Lupa: ' + r.fLupa);
await foto(p, 'equipe-04-fichas');

console.log(JSON.stringify(r));
await b.close();
if (erros.length) { console.log(erros.map((e) => '- ' + e).join('\n')); process.exit(1); }
console.log('novelos-equipe-tela: sem erros');
