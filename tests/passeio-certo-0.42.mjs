// Novelos andando (0.42): vão ao aviso certo, só ao que existe, e nunca são mais de quatro na tela.
// node tests/passeio-certo-0.42.mjs [pasta das fotos]
import { abrir } from './util-mutirao.mjs';
import { apaga, ate, cardDe, colher, corpo, diretor, le, muda, nota, sentou, vigiar } from './util-passeio.mjs';
const { p, ok, foto, roteiro, espera, montar, ir, tem, chamar, fim } = await abrir(process.argv[2], { movimento: 'no-preference' });
// Um computador lento: o card demora a avisar que a pergunta já está à vista. Nesse meio tempo o aviso nasce e some, sem aparecer.
await p.addInitScript(() => {
  const De = window.IntersectionObserver;
  // `__trava`: a tela vai travar; o recado só é entregue um instante depois de ela voltar.
  window.IntersectionObserver = class extends De { constructor(f, o) { super((l, eu) => { const entrega = () => (window.__trava ? setTimeout(entrega, 60) : f(l, eu)); return window.__lento ? setTimeout(entrega, window.__lento) : entrega(); }, o); } };
});
await montar();
const d = diretor({ p, roteiro }); await d.podeApagar('nz', 'np');
const NOTAS = [nota('v1', 60, 60, 'Preço do frete'), nota('v2', 60, 330, 'Fotos da loja'), nota('v3', 420, 60, 'Quem atende')];
const T = (id) => p.evaluate((id) => window.T(id), id), status = (id, s) => espera(new Function('id', `return window.T(id)?.status === '${s}'`), id, s);
await d.quadro([...NOTAS, cardDe('nz', 800, 60)]); await ir('/espacos/eq'); await tem('.nv-el', ''); await p.waitForTimeout(900); await vigiar(p);
const viagens = async () => { const l = (await colher(p)).filter((x) => x.id === 'nz' && x.fase === 'rolando'); return [...new Set(l.map((x) => x.em))]; };

/* 1. A entrega A ainda espera o seu "Aprovar" e ele já trabalha no pedido B: quem fala de B é o card, não o aviso de A. */
const A = await d.cena([...NOTAS, cardDe('nz', 800, 60)], [muda('v1', 'Preço novo'), { texto: 'Pronto A.' }], { ate: 2 });
ok(await status(A, 'revisao') && await ate(p, (c) => !c, 'nz', 9000), 'A entregue, ele em casa');
await colher(p); await d.voltas([muda('v3', 'Ana'), apaga('v2'), { texto: 'Pronto B.' }]);
const B = await d.comeca('nz', 'Apague as fotos');
ok(await tem('.ag-revisa', 'Zé'), 'o card já mostra B, e a barra de A continua esperando você');
ok(await sentou(p, 'v3'), 'B: vai ao que mudou');
ok(await p.evaluate(() => { const l = window.amostras.filter((x) => x.fase === 'rolando' && x.em === 'no'), c = document.querySelector('[data-casa="nz"]').getBoundingClientRect(); return l.length > 0 && l[0].pes[0] > c.left - 40 && l[0].pes[1] < c.bottom + 60; }), 'saindo do card, e não do aviso de A');
await d.solta(2);
ok(await status(B, 'esperando') && await tem('.nv-pergunta', ''), 'a pergunta de B está no card');
ok(await ate(p, (c) => c?.em === 'casa' && c.fase === 'guardado', 'nz', 5000), 'e é para lá que ele vai');
await foto('certo-1'); await p.waitForTimeout(500);
let v = await viagens();
ok(!v.includes('aviso'), `nunca corre para o "Aprovar" de outro trabalho (${v})`);
await p.evaluate((id) => window.N.responder(id, true), B); await d.solta(3);
ok(await status(B, 'revisao') && await ate(p, (c) => !c, 'nz', 9000), 'B entregue');

/* 2. Pergunta com o card à vista, em computador lento: o aviso que nasce e some não chama ninguém. */
await p.evaluate(() => { window.__lento = 170; });
for (let k = 0; k < 2; k++) {
  const id = await d.cena([...NOTAS, cardDe('nz', 800, 60)], [muda('v1', 'Preço ' + k), apaga('v2')]);
  ok(await sentou(p, 'v1'), 'mudou'); await p.waitForTimeout(140 * k); await colher(p); await d.solta(2);
  ok(await status(id, 'esperando') && await ate(p, (c) => c?.em === 'casa' && c.fase === 'guardado', 'nz', 6000), 'perguntou: volta ao card');
  v = await viagens(); ok(!v.includes('aviso'), `não corre para um aviso que não existe (${k}: ${v})`);
}
// A tela trava bem na hora da pergunta (é quando a pelúcia muda de cara), antes ou depois de o card desenhar. Nem assim o aviso aparece, e o tempo travado não conta como "o aviso ficou".
for (const quando of ['antes', 'depois']) {
  const id = await d.cena([...NOTAS, cardDe('nz', 800, 60)], [muda('v1', 'Preço travado ' + quando), apaga('v2')]);
  ok(await sentou(p, 'v1'), 'travada: mudou'); await colher(p);
  await p.evaluate(([id, quando]) => {
    window.travou = 0; window.apareceu = 0; window.__trava = true;
    const trava = () => { if (window.travou) return; window.travou = 1; const t = performance.now(); while (performance.now() - t < 650); setTimeout(() => { window.__trava = false; }, 40); }, fim = performance.now() + 7000;
    const larga = window.S.subscribe((s) => { if (s.trabalhos.find((t) => t.id === id)?.status === 'esperando') { larga(); if (quando === 'antes') trava(); } });
    const olha = () => {
      if (quando === 'depois' && document.querySelector('.nv-pergunta')) trava();
      for (const x of document.querySelectorAll('.ag-ilha-lugar > *')) window.apareceu = Math.max(window.apareceu, Number(getComputedStyle(x).opacity));
      if (performance.now() < fim) requestAnimationFrame(olha);
    };
    olha();
  }, [id, quando]);
  await d.solta(2);
  ok(await status(id, 'esperando') && await ate(p, (c) => c?.em === 'casa' && c.fase === 'guardado', 'nz', 6000) && await p.evaluate(() => window.travou === 1), `${quando}: travou e voltou ao card`);
  v = await viagens(); ok(!v.includes('aviso'), `${quando}: tela travada, não corre para o aviso (${v})`);
  ok(await p.evaluate(() => window.apareceu < 0.05), `${quando}: o aviso nem chega a aparecer (${await p.evaluate(() => window.apareceu)})`);
}
// Longe do card, o aviso fica: aí sim ele vai.
await d.cena(NOTAS, [muda('v1', 'Preço'), apaga('v2')]);
ok(await sentou(p, 'v1'), 'sem card: mudou'); await d.solta(2);
ok(await ate(p, (c) => c?.em === 'aviso' && c.fase === 'rolando', 'nz', 5000) && await ate(p, (c) => c?.fase === 'guardado' && c.aviso === 1, 'nz', 5000), 'sem o card à vista, corre até o aviso e fala com você de lá');
await p.evaluate(() => { window.__lento = 0; });

/* 3. Numa turma, o aviso fala da entrega inteira: quem lidera e fez a última parte vai até ele. */
await d.limpa(); await d.quadro(NOTAS); await p.waitForTimeout(400); await d.solta(2);
await roteiro(async function (c) {
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Mudar o preço', pedido: 'PRECO: mude a nota', novelo_id: 'nz' }] }]] } : { texto: 'Plano entregue.' };
  if (c.volta === 1) return { espera: 300, usa: [['editar_elementos', { espaco_id: 'eq', mudancas: [{ id: 'v3', texto: 'Ana' }] }]] };
  await new Promise((r) => setTimeout(r, 1500)); return { texto: 'Pronto.' };
});
const m = await chamar({ participantes: ['nz'] });
ok(await status(m, 'esperando'), 'plano pronto'); await p.evaluate((id) => window.N.responder(id, true), m);
ok(await sentou(p, 'v3'), 'a parte dele: vai ao que mudou'); await colher(p);
ok(await espera((id) => window.T(id)?.mutirao.fase === 'fim', m, 'entrega') && await ate(p, (c) => !c, 'nz', 9000), 'turma terminou');
v = await viagens(); ok(v.includes('aviso'), `e ele leva a entrega até o aviso (${v})`);

/* 4. Seis trabalhando, um passo de cada vez: nunca mais de quatro na tela, e ninguém é mandado para casa no meio do trabalho. */
await d.limpa();
const NOMES = ['nz', 'np', 'x0', 'x1', 'x2', 'x3'];
await p.evaluate(({ nodes }) => {
  const { S, D } = window, s = S.getState();
  S.setState({ novelos: [...s.novelos, ...['Bia', 'Lia', 'Teo', 'Caju'].map((nome, i) => ({ ...D.contratar('despachante', 'x' + i, 1), nome, maxPassos: 20 }))] });
  s.replaceBoard('eq', { nodes, edges: [] });
}, { nodes: [...NOMES.map((_, i) => nota('s' + i, 60 + (i % 3) * 300, 60 + Math.floor(i / 3) * 200, 'Nota ' + i)), ...NOMES.map((id, i) => ({ ...cardDe(id, 60 + i * 250, 560), width: 240, height: 260 }))] });
await p.waitForTimeout(700);
const r = await p.evaluate(async (ids) => {
  const { S } = window, dorme = (ms) => new Promise((x) => setTimeout(x, ms)), muda = (id, f) => S.setState({ trabalhos: S.getState().trabalhos.map((t) => (t.id === id ? f(t) : t)) });
  S.setState({ trabalhos: ids.map((novelo, i) => ({ id: 'j' + i, novelo, espaco: 'eq', pedido: 'P' + i, status: 'rodando', inicio: Date.now() + i, passos: [], usados: { passos: 0, tokens: 0 }, reg: {} })) });
  let vivo = true, maior = 0; const cortes = [], onde = {};
  const olha = () => { if (!vivo) return; const l = [...document.querySelectorAll('.ps-corpo')].map((e) => [e.dataset.novelo, window.corpo(e.dataset.novelo)]).filter((x) => x[1]?.aparece); maior = Math.max(maior, l.length); for (const [id, c] of l) { if (c.fase === 'rolando' && c.em === 'casa' && onde[id] !== 'casa') { const t = S.getState().trabalhos.find((x) => x.novelo === id), foi = Date.now() - (t.passos.at(-1)?.at ?? 0); if (foi < 6500) cortes.push([id, foi]); } onde[id] = c.em; } requestAnimationFrame(olha); };
  olha();
  for (let k = 0; k < 30; k++) { const i = k % ids.length; muda('j' + i, (x) => ({ ...x, passos: [...x.passos, { at: Date.now(), tipo: 'ferramenta', texto: 'Mudou ' + k, ferramenta: 'editar_elementos', alvo: { quadro: 'eq', nos: ['s' + i], fez: 'mudou' } }] })); await dorme(400); }
  vivo = false; return { maior, cortes };
}, NOMES);
await foto('certo-seis');
ok(r.maior === 4, `seis trabalhando: no máximo quatro na tela a qualquer instante (${r.maior})`);
ok(!r.cortes.length, `ninguém volta para casa logo depois de mexer em algo só porque outro mexeu (${JSON.stringify(r.cortes.slice(0, 4))})`);
await fim();
