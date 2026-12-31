/**
 * O ícone de um site (0.47.1). Quem escolhe o endereço dele é a página, e ela pode apontar para qualquer lugar. Por isso ele é buscado numa
 * sessão vazia, sem os cookies da pessoa, e nenhuma ida, nem um desvio no meio do caminho, chega à rede da casa ou da empresa. A exceção é
 * a página que já está lá: o ícone do roteador aparece na aba do roteador.
 */
const { net, session } = require('electron');
const R = require('./navegador-inicio.cjs');
const { levaParaDentro, origemDe, web } = require('./endereco.cjs');

/** Uma página sem ícone pequeno tenta alguns, e desiste. Cada ícone aceita poucos desvios. */
const TENTA = 4, DESVIOS = 4, PRAZO = 8000;
/** Um pedido só, sem seguir desvio: devolve o ícone em texto, ou para onde o site mandou ir. */
const pede = (ses, url) => new Promise((ok) => {
  const q = net.request({ url, session: ses, credentials: 'omit', redirect: 'manual' }), partes = []; let n = 0;
  const fim = (r) => { clearTimeout(t); ok(r); try { q.abort(); } catch { /* já acabou */ } }, t = setTimeout(() => fim({}), PRAZO);
  q.on('redirect', (_s, _m, para) => fim({ para })); q.on('error', () => fim({}));
  q.on('response', (r) => {
    if (r.statusCode !== 200) { fim({}); return; }
    r.on('data', (p) => { n += p.length; if (n > R.MAX_ICONE) fim({}); else partes.push(p); }); r.on('error', () => fim({}));
    r.on('end', () => fim({ dado: R.iconeEmTexto([r.headers['content-type']].flat()[0], Buffer.concat(partes)) }));
  });
  q.end();
});
async function um(u, dona) {
  if (/^data:image\//i.test(u)) return u.length <= R.MAX_ICONE * 1.4 ? u : '';
  const ses = session.fromPartition('trama-icones', { cache: true });
  for (let i = 0; i <= DESVIOS && web(u); i++) {
    if (origemDe(u) !== dona && await levaParaDentro(ses, u)) return '';
    const r = await pede(ses, u); if (!r.para) return r.dado ?? ''; u = r.para;
  }
  return '';
}
/** O primeiro ícone que serve, já em texto. */
async function baixar(lista, pagina) { for (const u of lista.slice(0, TENTA)) { const dado = await um(String(u), origemDe(pagina)).catch(() => ''); if (dado) return dado; } return ''; }
module.exports = { baixar };
