/**
 * Um ouvinte de rede por sessão, com muitos assinantes (0.47.1).
 *
 * O Electron guarda só o último `webRequest.on…` de cada evento: quem chega apaga a trava de quem estava, e quem sai com `null` apaga a
 * de todos, em silêncio. Aqui cada trava entra e sai sem mexer nas outras. Quem decide devolve `{ cancel }`, ou nada quando o pedido não é
 * com ela. Um "não" vence qualquer "sim", e a trava que quebra fecha em vez de abrir.
 * Os cabeçalhos do pedido (`onBeforeSendHeaders`) não passam por aqui, porque quem os muda precisa ser um só: electron/identity.cjs nas
 * sessões de páginas, e electron/rede.cjs na sessão dos conectores, que é só dele.
 */
const DECIDE = 'onBeforeRequest', OUVE = new Set(['onBeforeRedirect', 'onSendHeaders', 'onResponseStarted', 'onCompleted', 'onErrorOccurred']);
const salas = new WeakMap();

/** Assina um evento da sessão. Devolve a função que tira só esta assinatura. */
function assina(ses, evento, faz) {
  if (evento !== DECIDE && !OUVE.has(evento)) throw new Error(`Evento sem repartidor: ${evento}`);
  let sala = salas.get(ses); if (!sala) { sala = new Map(); salas.set(ses, sala); }
  let lista = sala.get(evento); if (!lista) { lista = new Set(); sala.set(evento, lista); }
  const eu = { faz }; lista.add(eu);
  if (lista.size === 1) {
    if (evento === DECIDE) ses.webRequest.onBeforeRequest((d, responde) => { void Promise.all([...lista].map(async (a) => a.faz(d))).then((r) => responde({ cancel: r.some((x) => x?.cancel) }), () => responde({ cancel: true })); });
    else ses.webRequest[evento]((d) => { for (const a of [...lista]) try { a.faz(d); } catch { /* quem só ouve não segura os outros */ } });
  }
  return () => { if (lista.delete(eu) && !lista.size) ses.webRequest[evento](null); };
}
module.exports = { assina };
