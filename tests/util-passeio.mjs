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
