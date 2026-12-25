// A IA cria, lê e muda um projeto de casa no quadro (0.41), pelas mesmas ferramentas do chat.
// Uso: npx vite --port 5199 & BASE=http://localhost:5199 node tests/casa-ia-tela-0.41.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:5199', erros = []; let n = 0; const ok = (c, m) => { if (c) n++; else erros.push(m); };
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(+process.env.ESPERA || 12000); page.on('pageerror', (e) => erros.push('app: ' + e.message));
await page.goto(base + '/'); await page.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.locator('.react-flow__pane').waitFor(); await page.waitForTimeout(900);
const r = await page.evaluate(async () => {
  const { runTool } = await import('/src/ai/tools.ts');
  const esp = (await runTool('listar_espacos', {})).output.tela_atual.espaco_id, ler = async () => (await runTool('ler_quadro', { espaco_id: esp })).output.elementos.find((e) => e.tipo === 'casa');
  await runTool('criar_elementos', { espaco_id: esp, elementos: [{ ref: 'a', tipo: 'casa', titulo: 'Casa do cliente', casa: { telhado: 'duas', comodos: [{ nome: 'Sala', x_m: 0, y_m: 3, largura_m: 6, fundo_m: 4 }, { nome: 'Quarto', x_m: 0, y_m: 0, largura_m: 3.5, fundo_m: 3 }, { nome: 'Banheiro', x_m: 3.5, y_m: 0, largura_m: 2.5, fundo_m: 3 }] } }] }, 'app');
  const antes = await ler();
  await runTool('editar_elementos', { espaco_id: esp, mudancas: [{ id: antes.id, casa: { padrao: 'alto' } }] }, 'app');
  return { antes, depois: await ler() };
});
ok(r.antes?.titulo === 'Casa do cliente' && r.antes.casa.pavimentos[0].comodos.length === 3, 'a casa não saiu com 3 cômodos: ' + JSON.stringify(r.antes).slice(0, 400));
ok(r.antes?.orcamento.total > 50000 && r.antes.orcamento.etapas.length > 6 && r.antes.orcamento.itens.length > 8, 'orçamento incompleto');
ok(r.depois?.orcamento.total > r.antes?.orcamento.total * 1.1 && r.depois.casa.pavimentos[0].comodos.length === 3 && r.depois.titulo === 'Casa do cliente', 'mudar o padrão não mudou o custo ou perdeu a casa');
await page.waitForTimeout(500);
const card = await page.locator('.cs-el .bs-total b').innerText(); ok(Math.abs(Number(card.replace(/[^\d]/g, '')) - r.depois.orcamento.total) < 2, 'o card mostra outro valor: ' + card + ' x ' + r.depois.orcamento.total);

/* A foto do card é do desenho: mudar de lugar, o nome ou a margem não tira a foto; mudar a casa tira. O que a pessoa ajustou no custo e no terreno fica. */
const caso = async (nome, f) => { try { await f(); } catch (e) { erros.push(`${nome}: ${String(e).slice(0, 300)}`); } };
await page.evaluate(async () => {
  const { runTool } = await import('/src/ai/tools.ts'), { useTrama } = await import('/src/data/store.ts'), { live } = await import('/src/ai/live.ts'), id = live.ui.spaceId, st = () => useTrama.getState();
  // O quadro aberto leva um instante para receber o que foi gravado por fora.
  const no = () => st().boards[id].nodes.find((n) => n.type === 'casa'), agora = async () => { await new Promise((r) => setTimeout(r, 200)); return structuredClone(no().data); };
  window.ia = { ler: async () => (await runTool('ler_quadro', { espaco_id: id })).output.elementos.find((e) => e.tipo === 'casa'), muda: async (m) => { await runTool('editar_elementos', { espaco_id: id, mudancas: [{ id: no().id, ...m }] }, 'app'); return agora(); },
    poe: (d) => { live.flush.get(id)?.(); const b = st().boards[id]; st().replaceBoard(id, { nodes: b.nodes.map((n) => (n.type === 'casa' ? { ...n, data: { ...n.data, ...d } } : n)), edges: b.edges }); return agora(); } };
});
await caso('foto e ajustes', async () => {
  const foto = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=', seus = { prices: { bloco14: 9.9 }, extras: [{ t: 'Poço', qty: 1, unit: 'un', price: 8000 }], lote: { x: -2, y: -3, w: 12, d: 25 }, rates: { USD: 5.11, EUR: 6.22 }, margin: 12 };
  const x = await page.evaluate(async ([foto, seus]) => {
    const { ia } = window, com = () => ia.poe({ preview: foto }), r = { d0: await ia.poe({ preview: foto, ...seus }) };
    r.lugar = await ia.muda({ x: 420, y: 260 }); r.nome = await ia.muda({ titulo: 'Casa da serra' }); r.margem = await ia.muda({ casa: { margem: 15 } }); r.comodo = await ia.muda({ casa: { mudar_comodos: [{ nome: 'Quarto', largura_m: 4 }] } });
    await com(); r.laje = await ia.muda({ casa: { telhado: 'laje' } }); await com(); r.planta = await ia.muda({ casa: { comodos: [{ nome: 'Sala', x_m: 0, y_m: 0, largura_m: 7, fundo_m: 5 }] } }); return r;
  }, [foto, seus]);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b), ajustes = (d, m) => Object.keys(seus).every((k) => igual(d[k], k === 'margin' ? m : seus[k]));
  ok(igual(x.lugar, x.d0), 'mudar o card de lugar mexeu na casa'); ok(x.nome.title === 'Casa da serra' && x.nome.preview === foto && igual(x.nome.niveis, x.d0.niveis), 'mudar só o nome tirou a foto ou mexeu no desenho');
  ok(x.margem.margin === 15 && x.margem.preview === foto, 'mudar só a margem tirou a foto'); ok(!x.comodo.preview && !igual(x.comodo.niveis, x.d0.niveis), 'mudou um cômodo e a foto antiga ficou'); ok(!x.laje.preview, 'mudou o telhado e a foto antiga ficou'); ok(!x.planta.preview, 'redesenhou e a foto antiga ficou');
  for (const [nome, d, m] of [['nome', x.nome, 12], ['margem', x.margem, 15], ['cômodo', x.comodo, 15], ['telhado', x.laje, 15], ['planta', x.planta, 15]]) ok(ajustes(d, m), `mudar ${nome} perdeu preço, item, terreno ou câmbio da pessoa: ` + JSON.stringify(Object.keys(seus).map((k) => d[k])).slice(0, 300));
});

/* O que não deu para fazer volta para a IA; nada feito não conta como editado. */
await caso('resposta honesta', async () => {
  const r = await page.evaluate(async () => {
    const { runTool } = await import('/src/ai/tools.ts'), { live } = await import('/src/ai/live.ts'), { useTrama } = await import('/src/data/store.ts'), id = live.ui.spaceId, no = () => useTrama.getState().boards[id].nodes.find((n) => n.type === 'casa'), pede = (casa) => runTool('editar_elementos', { espaco_id: id, mudancas: [{ id: no().id, casa }] }, 'app');
    return { nada: await pede({ mudar_comodos: [{ nome: 'Adega', largura_m: 3 }] }), meio: await pede({ margem: 14, mudar_comodos: [{ nome: 'Adega', largura_m: 3 }] }), tudo: await pede({ margem: 15 }), limpo: !JSON.stringify(no().data).includes('__naoDeu') };
  });
  ok(r.nada.output.editados === 0 && /Adega/.test(r.nada.output.nao_deu?.[0].motivos[0]) && /^Nada mudou; 1 pedido/.test(r.nada.summary), 'pedido impossível contou como feito: ' + JSON.stringify(r.nada)); ok(r.meio.output.editados === 1 && r.meio.output.nao_deu?.length === 1, 'pedido pela metade: ' + JSON.stringify(r.meio)); ok(r.tudo.output.editados === 1 && !r.tudo.output.nao_deu && r.limpo, 'sobrou marca no card: ' + JSON.stringify([r.tudo, r.limpo]));
});

/* Com o projeto aberto na tela, a IA alarga um cômodo: a planta e o total mudam ali, nada some e dá para desfazer. */
await caso('estúdio aberto', async () => {
  const num = (s) => Number(s.replace(/[^\d]/g, '')), total = async () => num(await page.locator('.cs-obra b').innerText()), conta = (s) => page.locator('.cs-svg ' + s).count();
  await page.evaluate(() => window.ia.muda({ casa: { modelo_casa: 'dois' } })); await page.waitForTimeout(400); await page.locator('.cs-el').getByRole('button', { name: 'Abrir projeto', exact: true }).click(); await page.locator('.v3d.cs .cs-svg').waitFor(); await page.waitForTimeout(400);
  const t0 = await total(), a0 = await conta('.cp-abg'), m0 = await conta('.cp-mov'), e0 = await page.evaluate(() => window.ia.ler());
  const e1 = await page.evaluate(async () => { await window.ia.muda({ casa: { mudar_comodos: [{ nome: 'Quarto 1', largura_m: 4, piso: 'vinilico' }] } }); return window.ia.ler(); }); await page.waitForTimeout(500);
  const q = (e) => e.casa.pavimentos[0].comodos.find((c) => c.nome === 'Quarto 1'), t1 = await total();
  ok(q(e0).largura_m !== 4 && q(e1)?.largura_m === 4 && q(e1).piso === 'vinilico', 'mudar_comodos não mudou o quarto: ' + JSON.stringify([q(e0), q(e1)])); ok(t1 !== t0 && Math.abs(t1 - e1.orcamento.total) < 2, `o total na tela não acompanhou: ${t0} → ${t1}, a IA leu ${e1.orcamento.total}`);
  ok(a0 > 0 && await conta('.cp-abg') === a0 && await conta('.cp-mov') === m0, `sumiu porta, janela ou móvel: ${a0} → ${await conta('.cp-abg')}, ${m0} → ${await conta('.cp-mov')}`);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300); ok(Math.abs(await total() - t0) < 2, `desfazer não voltou: ${t0} → ${await total()}`); await page.getByRole('button', { name: 'Fechar o projeto' }).click(); await page.locator('.v3d.cs').waitFor({ state: 'detached' });
});

/* A planta desenhada no quadro leva o piso de cada cômodo; grama e água são terreno. */
await caso('pisos do quadro', async () => {
  const r = await page.evaluate(async () => {
    const { casaDoQuadro } = await import('/src/screens/canvas/casaDoQuadro.ts'), { FLOORS } = await import('/src/data/types.ts'), { USOS } = await import('/src/data/casa.ts');
    const c = casaDoQuadro(FLOORS.map((floor, i) => ({ id: floor, type: 'room', position: { x: i * 200, y: 0 }, width: 200, height: 200, data: { name: floor === 'nenhum' ? 'Sala' : 'Sala ' + floor, floor } })), 'Pisos');
    return { pisos: Object.fromEntries(c.niveis[0].comodos.map((x) => [x.nome, x.piso])), sala: USOS.sala.piso, lote: !!c.lote };
  });
  const quer = { Sala: r.sala, 'Sala piso': 'ceramica', 'Sala madeira': 'laminado', 'Sala porcelanato': 'porcelanato', 'Sala marmore': 'marmore', 'Sala carpete': 'laminado', 'Sala cimento': 'cimento' };
  ok(r.lote && Object.keys(r.pisos).length === 7 && Object.entries(quer).every(([k, v]) => r.pisos[k] === v), 'piso do quadro trocado: ' + JSON.stringify(r.pisos));
});
await b.close(); console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-ia-tela: sem erros', `(${n} ok)`); process.exit(erros.length ? 1 : 0);
