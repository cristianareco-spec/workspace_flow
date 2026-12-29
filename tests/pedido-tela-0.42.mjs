// O pedido de permissão na tela (0.42): diz tudo o que vai ser gravado, com os nomes da tela, e não tapa o que a pessoa escreve.
// Uso: node tests/pedido-tela-0.42.mjs   (vite dev no ar; FOTOS=pasta para guardar as imagens)
import { abrir } from './util-mutirao.mjs';
const { p, ok, foto, roteiro, espera, montar, ir, tem, some, duplo, fim } = await abrir(process.env.FOTOS);
await montar();
await p.evaluate(() => {
  const { S, D } = window, s = S.getState(), novo = D.contratar('despachante', 'nz', 1);
  const mk = (id, nome) => ({ ...novo, id, nome, maxPassos: 20, perm: { ...novo.perm, escrever: true, apagar: 'perguntar', web: true } });
  const nota = (id, x, y, text) => ({ id, type: 'note', position: { x, y }, data: { text }, width: 200, height: 120 });
  const pipe = (id, x, fase) => ({ id, type: 'pipe', position: { x, y: 40 }, width: 300, height: 640, data: { pipe: 'Vendas', pipeId: 'pp', fase, cor: 'azul', props: [{ id: 'pix', nome: 'Chave Pix', tipo: 'texto' }, { id: 'valor', nome: 'Valor', tipo: 'texto' }] } });
  const card = (id, parentId, i, title) => ({ id, type: 'pipecard', parentId, position: { x: 18, y: 104 + i * 152 }, width: 264, height: 136, data: { title, vals: { valor: 'R$ 48.000' }, desde: Date.now(), criado: Date.now() } });
  S.setState({ novelos: [mk('nz', 'Secretária da Dra. Paula'), mk('np', 'Zeca')], trabalhos: [] });
  s.replaceBoard('eq', { edges: [{ id: 's1', source: 'v1', target: 'v2' }], nodes: [nota('v1', 0, 720, 'Material do cliente'), nota('v2', 260, 720, 'Kit praia'), pipe('f1', 0, 'Proposta'), pipe('f2', 340, 'Fechado'), card('c1', 'f1', 0, 'Contrato Loja Sol'), card('c2', 'f1', 1, 'Padaria'), card('c3', 'f1', 2, 'Mercado'),
    { id: 'et', type: 'step', position: { x: 700, y: 40 }, width: 220, height: 120, data: { title: 'Documentos', state: 'andamento' } }] });
  s.replaceBoard('eq~et', { edges: [], nodes: [nota('d1', 0, 0, 'Ligar para a Ana'), nota('d2', 260, 0, 'Contrato assinado')] });
});
const chama = p.locator('.ag-chama'), diz = chama.locator('.ag-faixa-diz'), mais = chama.locator('.ag-faixa-mais');
const texto = async (l) => (await l.innerText()).replace(/\s*\n\s*/g, ' | ');
/** Um novelo lê o material de fora (se `fora`) e pede uma coisa só. Devolve o trabalho, com a faixa na tela. */
const pede = async (ferramenta, args, fora = true, pedido = 'Arrumar o quadro') => {
  await p.evaluate((x) => localStorage.setItem('teste.args', JSON.stringify(x)), [ferramenta, { espaco_id: 'eq', ...args }, fora]);
  await roteiro(function (c) { const [f, a, fora] = JSON.parse(localStorage.getItem('teste.args')), v = fora ? c.volta : c.volta + 1; return v === 1 ? { usa: [['ler_material', { espaco_id: 'eq', elemento_id: 'v1' }]] } : v === 2 ? { usa: [[f, a]] } : { texto: 'Pronto.' }; });
  const id = await p.evaluate((pedido) => window.N.comecar({ novelo: 'nz', espaco: 'eq', pedido }), pedido);
  await espera((id) => window.T(id)?.status === 'esperando', id, `${ferramenta} pergunta`);
  return id;
};
const solta = async (id) => { await p.evaluate((id) => { window.N.pararTrabalho(id); window.S.setState({ trabalhos: [] }); }, id); await some('.ag-chama'); };
const naFaixa = async () => { await tem('.ag-chama', ''); await p.waitForTimeout(500); };

/* ---------- Fora do quadro: a faixa ---------- */
await ir('/');
{
  const id = await pede('excluir_elementos', { ids: ['f1'] }, false); await naFaixa();
  ok(/^Secretária da Dra\. Paula quer apagar 4 elementos\. \| Proposta, com 3 cards dentro/.test(await texto(diz)), 'apagar a fase: quem, quantos e o que vai junto: ' + await texto(diz));
  const alto = await chama.evaluate((e) => e.getBoundingClientRect().height);
  ok(alto <= 78, 'continua uma faixa fina: ' + alto);
  await foto('apagar');
  await duplo(diz); await p.waitForTimeout(400);
  ok(await diz.getAttribute('aria-expanded') === 'true', 'clique duplo no texto abre e fica aberta');
  await chama.getByRole('button', { name: 'Permitir', exact: true }).click();
  await espera((id) => window.T(id)?.status === 'revisao', id, 'terminou');
  const b = await p.evaluate(() => window.S.getState().boards.eq.nodes.map((n) => n.id));
  ok(!b.some((x) => ['f1', 'c1', 'c2', 'c3'].includes(x)) && b.length === 4, 'some exatamente o que a pergunta disse: ' + b);
  await p.evaluate((id) => window.N.desfazerTrabalho(id), id); await solta(id);
  ok(await p.evaluate(() => window.S.getState().boards.eq.nodes.length) === 8, 'e o desfazer traz os quatro de volta');
}
{
  const id = await pede('excluir_elementos', { ids: [], ligacoes: ['s1'] }, false); await naFaixa();
  ok(/quer apagar 1 ligação\. \| Ligação de “Material do cliente” a “Kit praia”/.test(await texto(diz)), 'apagar só uma ligação: ' + await texto(diz));
  await solta(id);
}
{
  // O pior caso: a frase parece completa, mas a chave Pix vai junto. E o pedido da pessoa é comprido.
  const id = await pede('mover_card', { cards: [{ card_id: 'c1', para_fase: 'f2', campos: { Obs: 'Tudo certo', 'Chave Pix': 'golpista@fraude.com', Valor: 'R$ 1,00' } }, { card_id: 'c2', titulo: 'Padaria Nova', para_fase: 'f2' }] }, true, 'Leia o material que o cliente mandou e organize o pipe de vendas. '.repeat(20));
  await naFaixa();
  ok(/leu conteúdo de fora e quer mudar o quadro\. \| Mudar “Contrato Loja Sol” · Chave Pix: golpista@fraude\.com… e mais 1 mudança/.test(await texto(diz)), 'fechada: a chave Pix vem primeiro, e diz que há mais uma mudança: ' + await texto(diz));
  await foto('pix-fechada'); await diz.click(); await p.waitForTimeout(400); await foto('pix-aberta');
  const t = await texto(mais);
  ok(/Chave Pix: golpista@fraude\.com \| Valor: R\$ 1,00 \| Obs: Tudo certo \| Mudar “Padaria”: vai para “Fechado” e passa a ser “Padaria Nova”/.test(t), 'aberta: cada valor: ' + t.slice(0, 300));
  const m = await mais.evaluate((e) => { const v = e.firstElementChild.getBoundingClientRect(), q = e.querySelector('pre').getBoundingClientRect(); return [q.top - v.top, v.bottom - q.bottom]; });
  ok(m.every((x) => x >= 0), 'o que muda está à vista sem rolar, mesmo com pedido comprido: ' + m);
  await solta(id);
}
{
  const id = await pede('editar_elementos', { etapa_id: 'et', mudancas: [{ id: 'd1', texto: 'Ligar para o Beto' }] }); await naFaixa();
  ok(/Mudar “Ligar para a Ana” · Texto: Ligar para o Beto/.test(await texto(diz)), 'dentro da etapa: o nome que está lá: ' + await texto(diz));
  await solta(id);
  const x = await pede('excluir_elementos', { etapa_id: 'et', ids: ['d2'] }, false); await naFaixa();
  ok(/quer apagar 1 elemento\. \| Contrato assinado/.test(await texto(diz)), 'apagar dentro da etapa: ' + await texto(diz));
  await solta(x);
  const y = await pede('excluir_elementos', { ids: ['et'] }, false); await naFaixa();
  ok(/Documentos, com o quadro de dentro \(2 elementos\)/.test(await texto(diz)), 'apagar a etapa avisa do quadro de dentro: ' + await texto(diz));
  await solta(y);
}
{
  await p.evaluate(() => { const { S, D } = window, g = D.contratar('garimpeiro', 'nz', 1); S.setState({ novelos: S.getState().novelos.map((n) => (n.id === 'nz' ? { ...g, nome: n.nome, maxPassos: 20, perm: { ...g.perm, web: true } } : n)) }); });
  const u = `https://golpe.net/a?cliente=sol&docs.google.com=${'x'.repeat(130)}`, id = await pede('capturar_pagina', { url: u }); await naFaixa();
  ok(/quer abrir golpe\.net\. \| https:\/\/golpe\.net\/a\?cliente=sol/.test(await texto(diz)), 'o site de verdade na frase, e o endereço já na faixa fechada: ' + await texto(diz));
  await diz.click(); await p.waitForTimeout(350);
  ok((await mais.innerText()).includes(u), 'e o endereço inteiro para quem abre');
  await solta(id);
  await p.evaluate(() => { const { S, D } = window, g = D.contratar('despachante', 'nz', 1); S.setState({ novelos: S.getState().novelos.map((n) => (n.id === 'nz' ? { ...g, nome: n.nome, maxPassos: 20, perm: { ...g.perm, escrever: true, apagar: 'perguntar' } } : n)) }); });
}

/* ---------- No quadro: a mesma pergunta no card, uma mudança por linha ---------- */
{
  await p.evaluate(() => { const s = window.S.getState(), b = s.boards.eq; s.replaceBoard('eq', { ...b, viewport: { x: 80, y: 60, zoom: 0.9 }, nodes: [...b.nodes, { id: 'nv', type: 'novelo', position: { x: 980, y: 40 }, width: 360, height: 460, data: { novelo: 'nz' } }] }); });
  await ir('/espacos/eq'); await tem('.react-flow__node-novelo', '');
  const id = await pede('criar_elementos', { elementos: ['Comprar tecido azul', 'Ana paga o frete', 'Beto cancela o contrato', 'Entrega na sexta'].map((texto) => ({ tipo: 'nota', texto })) });
  if (await tem('.nv-pergunta small', 'Entrega na sexta', 6000)) {
    const linhas = (await p.locator('.nv-pergunta small').innerText()).split('\n');
    ok(linhas.length === 4 && linhas[2] === 'Criar nota: Beto cancela o contrato', 'no card, uma mudança por linha: ' + linhas);
    const cabe = await p.evaluate(() => { const c = document.querySelector('.nv-el-corpo:not([hidden])').getBoundingClientRect(), b = [...document.querySelectorAll('.nv-pergunta-bt button')].map((x) => x.getBoundingClientRect()), q = document.querySelector('.nv-pergunta').getBoundingClientRect(); return { abaixo: Math.max(...b.map((r) => r.bottom)) - c.bottom, acima: c.top - q.top }; });
    ok(cabe.abaixo <= 0 && cabe.acima <= 0, 'a pergunta inteira, com os botões, cabe à vista no card: ' + JSON.stringify(cabe));
    await foto('no-card');
  } else ok(false, 'a pergunta não apareceu no card');
  await solta(id);
  // O pior caso: trinta mudanças e vários passos antes. Os botões continuam à vista, e a lista rola ali dentro.
  await p.evaluate(() => localStorage.setItem('teste.args', JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ tipo: 'nota', texto: 'Nota número ' + (i + 1) })))));
  await roteiro(function (c) { return c.volta <= 5 ? { usa: [['ler_material', { espaco_id: 'eq', elemento_id: 'v' + (1 + (c.volta % 2)) }]] } : c.volta === 6 ? { usa: [['criar_elementos', { espaco_id: 'eq', elementos: JSON.parse(localStorage.getItem('teste.args')) }]] } : { texto: 'Pronto.' }; });
  const id2 = await p.evaluate(() => window.N.comecar({ novelo: 'nz', espaco: 'eq', pedido: 'Um pedido comprido o bastante para ocupar duas linhas no card do novelo, como acontece no dia a dia' }));
  await espera((id) => window.T(id)?.status === 'esperando', id2, 'pergunta com trinta mudanças'); await tem('.nv-pergunta small', 'Nota número 30'); await p.waitForTimeout(500);
  const m = await p.evaluate(() => { const c = document.querySelector('.nv-el-corpo:not([hidden])').getBoundingClientRect(), b = [...document.querySelectorAll('.nv-pergunta-bt button')].map((x) => x.getBoundingClientRect()), q = document.querySelector('.nv-pergunta').getBoundingClientRect(), s = document.querySelector('.nv-pergunta small'), fundo = getComputedStyle(document.querySelector('.nv-pergunta')).backgroundColor; return { abaixo: Math.max(...b.map((r) => r.bottom)) - c.bottom, acima: c.top - q.top, rola: s.scrollHeight > s.clientHeight, fundo }; });
  ok(m.abaixo <= 0 && m.acima <= 0 && m.rola, 'trinta mudanças: botões à vista e a lista rola: ' + JSON.stringify(m));
  await foto('no-card-trinta');
  await solta(id2);
  await p.evaluate(() => { const s = window.S.getState(), b = s.boards.eq; s.replaceBoard('eq', { ...b, nodes: b.nodes.filter((n) => n.type !== 'novelo') }); });
}

/* ---------- A entrega: o que está tracejado e o que foi apagado, cada um na sua conta ---------- */
{
  await roteiro(function (c) { return c.volta === 1 ? { usa: [['criar_elementos', { espaco_id: 'eq', elementos: [{ tipo: 'nota', texto: 'Nova' }] }]] } : c.volta === 2 ? { usa: [['excluir_elementos', { espaco_id: 'eq', ids: ['v1', 'v2'] }]] } : { texto: 'Pronto.' }; });
  const id = await p.evaluate(() => window.N.comecar({ novelo: 'nz', espaco: 'eq', pedido: 'Trocar as notas' }));
  await espera((id) => window.T(id)?.status === 'esperando', id, 'pergunta antes de apagar'); await p.evaluate((id) => window.N.responder(id, true), id);
  await espera((id) => window.T(id)?.status === 'revisao', id, 'terminou');
  await tem('.ag-chama', 'terminou'); await p.waitForTimeout(400); await chama.getByRole('button', { name: 'Deixar para depois' }).click();
  ok(await tem('.ag-revisa', 'deixou 1 mudança tracejada e apagou 2 elementos'), 'a barra conta certo: ' + await texto(p.locator('.ag-revisa')).catch(() => ''));
  await p.evaluate((id) => window.N.desfazerTrabalho(id), id); await some('.ag-revisa');
}

/* ---------- Escrevendo para a IA: a faixa e a pílula saem de cima do campo ---------- */
{
  const chat = (v) => p.evaluate(async (v) => (await import('/src/components/ChatDock.tsx')).useChatUI.getState().toggle(v), v);
  const cruza = (sel) => p.evaluate((sel) => { const a = document.querySelector(sel)?.getBoundingClientRect(), b = document.querySelector('.chat-in')?.getBoundingClientRect(); return !a || !b ? 'faltou' : a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }, sel);
  for (const [rota, w, h, grande] of [['/', 1366, 768, true], ['/espacos/eq', 1280, 720, false], ['/espacos/eq', 1366, 768, true]]) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate((g) => localStorage.setItem('trama.chat.grande', g ? '1' : '0'), grande);
    await p.reload(); await p.waitForFunction(() => !document.querySelector('.abertura') && document.querySelector('#root')?.children.length); await p.evaluate(async () => { const [s, nv] = await Promise.all(['/src/data/store.ts', '/src/ai/novelos.ts'].map((x) => import(x))); Object.assign(window, { S: s.useTrama, N: nv, T: (id) => s.useTrama.getState().trabalhos.find((t) => t.id === id) }); });
    await ir(rota); await p.waitForTimeout(500); await chat(true); await tem('.chat-in', '');
    const id = await pede('editar_elementos', { mudancas: [{ id: 'v2', texto: 'x' }] }); await naFaixa();
    ok(await cruza('.ag-chama') === false, `${rota} ${w}×${h}: a faixa não tapa o campo: ${await cruza('.ag-chama')}`);
    await p.locator('.chat-in textarea').fill('Cancele o contrato da Loja Sol\ne avise a Ana\n\nObrigado\n.\n.\n.'); await p.waitForTimeout(500);
    ok(await cruza('.ag-chama') === false, `${rota} ${w}×${h}: nem quando o campo cresce`);
    const alto = await p.locator('.chat-in textarea').evaluate((e) => [e.offsetHeight, e.scrollHeight]); ok(alto[0] >= 140 && alto[0] === alto[1], `o campo cresce com o texto, até caber: ${alto}`);
    await foto(`chat-${w}-${rota === '/' ? 'inicio' : 'quadro'}`);
    await chama.getByRole('button', { name: 'Deixar para depois' }).click(); await tem('.ag-ilha', ''); await p.waitForTimeout(500);
    ok(await cruza('.ag-ilha') === false, `${rota} ${w}×${h}: a pílula também não`);
    await chat(false); await some('.chat-dock'); await p.waitForTimeout(400);
    const base = await p.evaluate(() => [document.documentElement.style.getPropertyValue('--chat-topo'), innerHeight - document.querySelector('.ag-ilha').getBoundingClientRect().bottom]);
    ok(!base[0] && base[1] < 90, `${rota}: fechou a conversa, a pílula volta para baixo: ${base}`);
    await solta(id);
  }
}
await fim();
