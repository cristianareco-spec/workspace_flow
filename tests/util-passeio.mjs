// Apoio dos testes do passeio dos novelos (0.42): olha a tela a cada quadro desenhado e conta quem aparece.
/** Instala na página: `corpo(id)` diz onde ele está agora; `amostras` guarda o que apareceu em cada quadro. */
export async function vigiar(p) {
  await p.evaluate(() => {
    const vis = (x) => { if (!x) return false; const r = x.getBoundingClientRect(), s = getComputedStyle(x); return r.width > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const conta = (sel) => [...document.querySelectorAll(sel + ' .nv-av')].filter(vis).length;
    const pes = (e) => { const m = e.style.transform.match(/translate3d\((-?[\d.]+)px, (-?[\d.]+)px/); return m ? [Number(m[1]), Number(m[2])] : null; };
    window.corpo = (id) => {
      const e = document.querySelector(`.ps-corpo[data-novelo="${id}"]`);
      if (!e) return null;
      const bicho = vis(e.querySelector('.ps-bicho')), bola = vis(e.querySelector('.ps-bola')), f = e.querySelector('.ps-fala').getBoundingClientRect(), no = e.dataset.no && document.querySelector(`.react-flow__node[data-id="${e.dataset.no}"]`)?.getBoundingClientRect();
      const fio = document.querySelectorAll('.ps-fio'), i = [...document.querySelectorAll('.ps-corpo')].indexOf(e);
      return {
        fase: e.dataset.fase, em: e.dataset.em, no: e.dataset.no, fora: 'fora' in e.dataset, tapado: 'tapado' in e.dataset, licenca: 'licenca' in e.dataset, fala: e.dataset.fala, lado: e.dataset.lado,
        texto: e.querySelector('.ps-frase').textContent, op: Number(getComputedStyle(e.querySelector('.ps-bicho')).opacity), bicho, bola, aparece: bicho || bola, pes: pes(e), falaAlt: Math.round(f.height), falaLarg: Math.round(f.width),
        fio: fio[i] ? vis(fio[i]) || fio[i].style.display !== 'none' : false, el: no ? [no.left, no.top, no.width, no.height] : null,
        casa: conta(`[data-casa="${id}"]`), mini: conta(`[data-mini-de="${id}"]`), aviso: conta(`[data-aviso-de="${id}"]:not([data-indo])`), humor: (e.querySelector('.ps-bicho .nv-av')?.getAttribute('class') ?? '').match(/h-(\w+)/)?.[1],
        lugarVago: !!document.querySelector(`[data-casa="${id}"].ps-vago`),
      };
    };
    window.amostras = [];
    const olha = () => { for (const e of document.querySelectorAll('.ps-corpo')) window.amostras.push({ t: Math.round(performance.now()), id: e.dataset.novelo, ...window.corpo(e.dataset.novelo) }); requestAnimationFrame(olha); };
    olha();
  });
}
export const corpo = (p, id = 'nz') => p.evaluate((id) => window.corpo(id), id);
/** Espera até o corpo ficar do jeito pedido: `f` recebe o que `corpo` devolve. */
export const ate = (p, f, id = 'nz', ms = 12000) => p.waitForFunction(([f, id]) => { const c = window.corpo(id); return new Function('c', `return (${f})(c)`)(c); }, [f.toString(), id], { timeout: ms, polling: 40 }).then(() => true, () => false);
export const colher = (p) => p.evaluate(() => window.amostras.splice(0));
/** Tamanho de cada card do quadro por dentro e por fora: o passeio não pode mudar nenhum. */
export const tamanhos = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.react-flow__node')].map((n) => [n.dataset.id, [n.offsetWidth, n.offsetHeight, ...[...n.querySelectorAll('.nv-el-hd, .nv-el-hd > *, .nv-el-ft')].flatMap((x) => [x.offsetLeft, x.offsetTop, x.offsetWidth, x.offsetHeight])].join(' ')])));
/** O que vale em qualquer instante: um corpo só de cada novelo, e a etiqueta nunca estica. */
export function sempre(ok, l, onde) {
  const dois = l.filter((x) => x.aparece && x.op > 0.5 && !x.tapado && x.casa + x.mini + x.aviso > 0);
  ok(!dois.length, `${onde}: nunca aparecem dois do mesmo novelo (${dois.length} de ${l.length} quadros; ${JSON.stringify(dois[0] ?? '')})`);
  const alta = Math.max(0, ...l.filter((x) => x.aparece).map((x) => x.falaAlt)), espremida = l.filter((x) => x.aparece && x.falaAlt > 34 && x.falaLarg < 60);
  ok(alta <= 96 && !espremida.length, `${onde}: a etiqueta nunca estica nem espreme a frase (altura máxima ${alta}, espremida em ${espremida.length})`);
}

/* ---------- Cenas prontas ---------- */
export const nota = (id, x, y, text, w = 220, h = 130) => ({ id, type: 'note', position: { x, y }, data: { text }, width: w, height: h });
export const cardDe = (novelo, x, y) => ({ id: 'c-' + novelo, type: 'novelo', position: { x, y }, data: { novelo }, width: 360, height: 460 });
/** Uma fase do pipe com `quantos` cards: `Cliente <fase>-<n>`. Com mais de seis, ela rola por dentro. */
export function fase(i, nome, quantos, x) {
  const W = 300, CW = 264, CH = 136, TOPO = 104, GAP = 16, agora = 1766400000000;
  return [
    { id: 'ph-' + i, type: 'pipe', position: { x, y: 0 }, width: W, height: Math.max(400, TOPO + quantos * (CH + GAP) + 64), data: { pipe: 'Comercial', pipeId: 'pp', fase: nome, cor: 'azul' } },
    ...Array.from({ length: quantos }, (_, j) => ({ id: `pc-${i}-${j}`, type: 'pipecard', parentId: 'ph-' + i, position: { x: (W - CW) / 2, y: TOPO + j * (CH + GAP) }, width: CW, height: CH, data: { title: `Cliente ${i}-${j}`, vals: {}, desde: agora, criado: agora } })),
  ];
}
/** O que a IA de mentira faz em cada volta. */
export const muda = (id, texto, mais = {}) => ({ usa: [['editar_elementos', { espaco_id: 'eq', mudancas: [{ id, texto }] }]], ...mais });
export const apaga = (...ids) => ({ usa: [['excluir_elementos', { espaco_id: 'eq', ids }]] });
export const le = () => ({ usa: [['ler_quadro', { espaco_id: 'eq' }]] });
/**
 * Conduz uma cena sem depender do relógio: cada volta da IA só acontece quando o teste solta.
 * `cena(nós, voltas)` troca o quadro e começa um trabalho com a primeira volta solta; `solta(k)` libera até a volta k; `limpa()` para tudo.
 */
export function diretor({ p, roteiro }) {
  const solta = (k) => p.evaluate((k) => { window.__ate = k; }, k);
  const quadro = (nodes, edges = []) => p.evaluate(([nodes, edges]) => window.S.getState().replaceBoard('eq', { nodes, edges }), [nodes, edges]);
  const voltas = async (l, ate = 1) => {
    await solta(ate);
    await roteiro({ toString: () => `async function (c) { const l = ${JSON.stringify(l)}, x = (Array.isArray(l) ? l : l[c.quem] ?? [])[c.volta - 1]; if (!x) return 'preso'; while (!(window.__ate >= c.volta)) await new Promise((r) => setTimeout(r, 25)); return x; }` });
  };
  const comeca = (novelo = 'nz', pedido = 'Organize o lançamento da loja') => p.evaluate(([novelo, pedido]) => window.N.comecar({ novelo, espaco: 'eq', pedido }), [novelo, pedido]);
  const limpa = async () => {
    // Parar demora um instante e deixa a entrega esperando: só depois disso dá para esvaziar a lista.
    const vivo = () => window.S.getState().trabalhos.some((t) => t.status === 'rodando' || t.status === 'esperando');
    await p.evaluate(() => { for (const t of window.S.getState().trabalhos) if (t.status === 'rodando' || t.status === 'esperando') window.N.pararTrabalho(t.id); });
    await p.waitForFunction(`!(${vivo})()`, null, { timeout: 6000 }).catch(() => {}); await p.waitForTimeout(120);
    await p.evaluate(() => window.S.setState({ trabalhos: [] }));
    await p.waitForFunction(() => !document.querySelector('.ps-corpo, .ag-ilha-lugar [data-aviso-de]'), null, { timeout: 9000 }).catch(() => {});
  };
  /** De fábrica, apagar é proibido: aqui ele pode, perguntando antes. */
  const podeApagar = (...ids) => p.evaluate((ids) => window.S.setState({ novelos: window.S.getState().novelos.map((n) => (ids.includes(n.id) ? { ...n, perm: { ...n.perm, apagar: 'perguntar' } } : n)) }), ids);
  const cena = async (nodes, l, { edges, novelo, ate } = {}) => { await limpa(); await quadro(nodes, edges); await p.waitForTimeout(450); await voltas(l, ate); return comeca(novelo); };
  return { solta, quadro, voltas, comeca, limpa, cena, podeApagar };
}
/** Sentado em algum elemento do quadro (ou neste). */
export const sentou = (p, no, id = 'nz', ms = 9000) => p.waitForFunction(([no, id]) => { const c = window.corpo(id); return c?.fase === 'sentado' && c.em === 'no' && (!no || c.no === no); }, [no, id], { timeout: ms, polling: 40 }).then(() => true, () => false);
/** Os retângulos na tela: do elemento, da fala dele e do anel (nada: não está aparecendo). */
export const caixas = (p, sel = '.x', id = 'nz') => p.evaluate(([sel, id]) => {
  const r = (e) => { if (!e || getComputedStyle(e).display === 'none') return null; const b = e.getBoundingClientRect(); return b.width || b.height ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; };
  const c = document.querySelector(`.ps-corpo[data-novelo="${id}"]`), i = [...document.querySelectorAll('.ps-corpo')].indexOf(c), anel = document.querySelectorAll('.ps-alvo')[i];
  return { el: r(document.querySelector(sel)), fala: c && r(c.querySelector('.ps-fala')), anel: r(anel), recorte: anel?.style.clipPath, ilha: r(document.querySelector('.ag-ilha-lugar')) };
}, [sel, id]);
/** Grava, a cada quadro desenhado, o que se vê: ele andando (`ele`) ou já desenhado no card, no aviso ou na pílula (`la`), o fio e a luz do elemento. `vistas(p)` devolve e esvazia. */
export async function filmar(p) {
  await p.evaluate(() => {
    window.vistas = [];
    const olha = () => {
      const c = window.corpo('nz'), f = document.querySelector('.ps-fio'), d = f && f.style.display !== 'none' && f.querySelector('path')?.getBoundingClientRect(), a = document.querySelector('.ps-alvo'), t = a?.querySelector('.ps-toque'), an = t?.getAnimations()[0];
      window.vistas.push({ t: performance.now(), ele: !!c?.aparece && c.op > 0.25, la: c?.fase === 'guardado' && c.casa + c.mini + c.aviso > 0, fase: c?.fase, em: c?.em, fio: d ? Math.round(Math.hypot(d.width, d.height)) : 0, luz: !!a && a.style.display !== 'none' && an?.playState === 'running', bola: !!c?.bola && c.op > 0.25 });
      requestAnimationFrame(olha);
    };
    olha();
  });
}
export const vistas = (p) => p.evaluate(() => window.vistas.splice(0));
